import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { copiesOf, sectionCount, validateDeck } from '../core/deck';
import { getGame } from '../games/registry';
import type { Card, DeckSections, ImportResult } from '../games/types';
import { newId, useStore, type CardsState } from '../store/store';
import { GameShell, RarityBadge } from './common';
import { download } from './download';
import { dialogs } from './dialog';
import { Dropdown } from './Dropdown';
import { ImportDialog } from './ImportDialog';
import { filterOptions, searchCards, subtypeOptions } from '../games/search';

const PAGE = 120;
const CATEGORY_ORDER = ['Monster', 'Spell', 'Trap'];

const CARD_GAP = 8;
const CARD_RATIO = 86 / 59;

/**
 * One row of cards. Card size matches the wrapped grid used for the main deck; when the cards do not
 * fit, each one is laid partly over the one before it instead of wrapping.
 */
function OverlapRow({ items }: { items: ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Same sizing rule as the .deck-cards grid: at most 10 columns, at least 96px wide.
  const minWidth = Math.max(96, (width - 9 * CARD_GAP) / 10);
  const columns = Math.max(1, Math.floor((width + CARD_GAP) / (minWidth + CARD_GAP)));
  const cardWidth = width > 0 ? (width - CARD_GAP * (columns - 1)) / columns : minWidth;
  const count = items.length;
  const fits = count * cardWidth + (count - 1) * CARD_GAP <= width;
  const step = fits || count < 2 ? cardWidth + CARD_GAP : (width - cardWidth) / (count - 1);

  return (
    <div ref={ref} className="cards-row" style={{ height: Math.round(cardWidth * CARD_RATIO) + 4 }}>
      {items.map((item, i) => (
        <div
          key={i}
          className="row-item"
          style={{ width: cardWidth, marginLeft: i === 0 ? 0 : step - cardWidth }}
        >
          {item}
        </div>
      ))}
    </div>
  );
}

function CardTile(props: {
  card: Card;
  qty: number;
  limit: number;
  selected?: boolean;
  onAdd(): void;
  onRemove(): void;
  onHover(): void;
  onDragStart?(e: React.DragEvent): void;
  onShiftAdd?(): void;
}) {
  const { card, qty, selected } = props;
  return (
    <div
      className={`ct ${selected ? 'sel' : ''}`}
      data-card={card.id}
      title={card.name}
      draggable={!!props.onDragStart}
      onDragStart={props.onDragStart}
      onMouseEnter={props.onHover}
      onClick={(e) => (e.shiftKey && props.onShiftAdd ? props.onShiftAdd() : props.onAdd())}
      onContextMenu={(e) => {
        e.preventDefault();
        props.onRemove();
      }}
    >
      <img src={card.imageUrl} alt={card.name} loading="lazy" />
      {qty > 0 && <span className={`qty ${qty >= props.limit ? 'full' : ''}`}>{qty}</span>}
    </div>
  );
}

export function DeckBuilder({ gameId, deckId }: { gameId: string; deckId: string | null }) {
  return (
    <GameShell gameId={gameId} active="builder">
      {(cards) => <Builder gameId={gameId} deckId={deckId} cardsState={cards} />}
    </GameShell>
  );
}

function Builder({
  gameId,
  deckId,
  cardsState,
}: {
  gameId: string;
  deckId: string | null;
  cardsState: CardsState;
}) {
  const game = getGame(gameId);
  const { cards, index } = cardsState;
  const stored = useStore((s) => s.data.decks.find((d) => d.id === deckId));
  const allGroups = useStore((s) => s.data.groups);
  const groups = useMemo(() => allGroups.filter((g) => g.game === gameId), [allGroups, gameId]);
  const owned = useStore((s) => s.data.owned[gameId]);
  const targets = useStore((s) => s.data.targets[gameId]);
  const { saveDeck, navigate, addGroup } = useStore.getState();

  const [id] = useState(() => stored?.id ?? newId());
  const [name, setName] = useState(stored?.name ?? '');
  const [groupId, setGroupId] = useState<string | null>(stored?.groupId ?? null);
  const [sections, setSections] = useState<DeckSections>(() =>
    structuredClone(stored?.sections ?? {}),
  );
  const [dirty, setDirty] = useState(false);
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [shown, setShown] = useState(PAGE);
  const [cursor, setCursor] = useState<number | null>(null);
  const [preview, setPreview] = useState<Card | null>(null);
  const [msg, setMsg] = useState('');
  const [dropOver, setDropOver] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [importing, setImporting] = useState(false);
  const searching = q.trim() !== '' || Object.values(filters).some((v) => v.trim() !== '');
  const results = useMemo(
    () => (searching ? searchCards(cards, q, true, filters) : []),
    [cards, q, filters, searching],
  );
  const subtypes = useMemo(
    () => (filters.category ? subtypeOptions(cards, filters.category) : []),
    [cards, filters.category],
  );
  const options = useMemo(
    () =>
      filterOptions(
        cards,
        game.filters.map((f) => f.key),
      ),
    [cards, game],
  );
  const report = validateDeck(sections, game.sections, game.copyLimit);
  const visible = results.slice(0, shown);

  const edit = (next: DeckSections) => {
    setSections(next);
    setDirty(true);
  };

  const add = (card: Card, section = card.section) => {
    const def = game.sections.find((s) => s.id === section);
    if (!def) return;
    if (copiesOf(sections, card.id) >= game.copyLimit)
      return setMsg(`${card.name}: limit is ${game.copyLimit} copies`);
    if (sectionCount(sections, section) >= def.max)
      return setMsg(`${def.label} is full (${def.max})`);
    setMsg('');
    edit({
      ...sections,
      [section]: { ...sections[section], [card.id]: (sections[section]?.[card.id] ?? 0) + 1 },
    });
  };

  const remove = (card: Card, section?: string) => {
    const from =
      section ??
      [card.section, ...game.sections.map((s) => s.id)].find(
        (s) => (sections[s]?.[card.id] ?? 0) > 0,
      );
    if (!from) return;
    const next = { ...sections[from] };
    if ((next[card.id] ?? 0) <= 1) delete next[card.id];
    else next[card.id] -= 1;
    setMsg('');
    edit({ ...sections, [from]: next });
  };

  const save = () => {
    saveDeck({
      id,
      game: gameId,
      name: name.trim() || 'New deck',
      groupId,
      sections,
      updatedAt: Date.now(),
    });
    setDirty(false);
    setMsg('Saved');
  };

  const close = () => {
    if (!dirty) return navigate({ name: 'decks', game: gameId });
    void dialogs
      .confirm({
        title: 'Unsaved changes',
        message: 'This deck has changes that were not saved. Leave without saving?',
        confirmLabel: 'Discard changes',
        danger: true,
      })
      .then((ok) => ok && navigate({ name: 'decks', game: gameId }));
  };

  // Keyboard shortcuts
  const keyState = useRef({ visible, cursor, add, remove, save });
  useEffect(() => {
    keyState.current = { visible, cursor, add, remove, save };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyState.current;
      if (document.querySelector('.modal-overlay')) return;
      const el = e.target as HTMLElement;
      const typing =
        el instanceof HTMLInputElement ||
        el instanceof HTMLSelectElement ||
        el instanceof HTMLTextAreaElement;
      const inSearch = el === searchRef.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        k.save();
        return;
      }
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (typing && !inSearch) return;
      const cols = gridRef.current
        ? getComputedStyle(gridRef.current).gridTemplateColumns.split(' ').length
        : 1;
      const move = (d: number) => {
        e.preventDefault();
        setCursor((c) => Math.max(0, Math.min(k.visible.length - 1, (c ?? -1) + d)));
      };
      const current = k.visible[k.cursor ?? 0];
      if (e.key === 'ArrowDown') move(cols);
      else if (e.key === 'ArrowUp') move(-cols);
      else if (!inSearch && e.key === 'ArrowRight') move(1);
      else if (!inSearch && e.key === 'ArrowLeft') move(-1);
      else if (e.key === 'Enter' && current && (inSearch || el === document.body)) {
        e.preventDefault();
        k.add(current);
      } else if (!typing && (e.key === '+' || e.key === '=') && k.cursor !== null && current)
        k.add(current);
      else if (!typing && (e.key === '-' || e.key === '_') && k.cursor !== null && current)
        k.remove(current);
      else if (e.key === 'Escape' && inSearch) searchRef.current?.blur();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (cursor === null) return;
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const ownedTotal = (c: Card) => Object.values(owned?.[c.id] ?? {}).reduce((n, v) => n + v, 0);
  const sortedSection = (sid: string): Card[] =>
    Object.keys(sections[sid] ?? {})
      .map((cid) => index.byId.get(cid))
      .filter((c): c is Card => !!c)
      .sort(
        (a, b) =>
          CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
          a.name.localeCompare(b.name),
      );

  const onImport = async (result: ImportResult, suggestedName?: string) => {
    setImporting(false);
    if (Object.keys(sections).length) {
      const ok = await dialogs.confirm({
        title: 'Replace deck contents',
        message: 'The imported deck replaces the cards currently in this deck.',
        confirmLabel: 'Replace',
        danger: true,
      });
      if (!ok) return;
    }
    edit(result.sections);
    if (!name.trim() && suggestedName) setName(suggestedName);
    setMsg(
      result.unknown.length
        ? `Imported; ${result.unknown.length} unknown entries skipped`
        : 'Imported',
    );
  };

  const dropOn = (e: React.DragEvent, section: string) => {
    e.preventDefault();
    setDropOver(null);
    const card = index.byId.get(e.dataTransfer.getData('text/card'));
    if (card) add(card, section);
  };

  const target = preview ? (targets?.[preview.id] ?? game.defaultTarget) : '';

  return (
    <div className="builder">
      {/* DECK (left) */}
      <div className="col">
        <div className="box">
          <div className="row">
            <input
              className="grow"
              value={name}
              placeholder="New deck"
              aria-label="Deck name"
              onChange={(e) => {
                setName(e.target.value);
                setDirty(true);
              }}
            />
            <select
              value={groupId ?? ''}
              aria-label="Group"
              onChange={(e) => {
                const value = e.target.value;
                if (value === '__new') {
                  void dialogs.prompt({ title: 'New group', label: 'Group name' }).then((n) => {
                    if (n) {
                      setGroupId(addGroup(gameId, n));
                      setDirty(true);
                    }
                  });
                  return;
                }
                setGroupId(value || null);
                setDirty(true);
              }}
            >
              <option value="">No group</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
              <option value="__new">+ New group…</option>
            </select>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" onClick={save} disabled={!dirty}>
              {dirty ? 'Save (Ctrl+S)' : 'Saved'}
            </button>
            <button onClick={() => setImporting(true)}>Import…</button>
            <Dropdown label="Export ▾">
              {(closeMenu) =>
                game.formats.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      closeMenu();
                      download(
                        `${name.trim() || 'deck'}.${f.extension}`,
                        f.export(sections, index),
                      );
                    }}
                  >
                    {f.label}
                  </button>
                ))
              }
            </Dropdown>
            <div className="grow" />
            <span className="msg">{msg}</span>
            <button onClick={close}>Close</button>
          </div>
        </div>
        <div className="box scroll grow deck-sections">
          {game.sections.map((s) => {
            const issue = report.sectionIssues[s.id];
            const list = sortedSection(s.id);
            return (
              <div
                key={s.id}
                className={`drop sec-${s.id} ${dropOver === s.id ? 'over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropOver(s.id);
                }}
                onDragLeave={() => setDropOver(null)}
                onDrop={(e) => dropOn(e, s.id)}
              >
                <div className="section-head">
                  <span>
                    {s.label}{' '}
                    <span className="muted">
                      {report.counts[s.id]} / {s.min === 0 ? `max ${s.max}` : `${s.min}–${s.max}`}
                    </span>
                  </span>
                  {issue && <span className="badge-bad">{issue}</span>}
                </div>
                {(() => {
                  const tiles = list.map((c) => (
                    <CardTile
                      key={c.id}
                      card={c}
                      qty={sections[s.id][c.id]}
                      limit={game.copyLimit}
                      onAdd={() => add(c, s.id)}
                      onRemove={() => remove(c, s.id)}
                      onHover={() => setPreview(c)}
                    />
                  ));
                  if (list.length === 0) {
                    return (
                      <div className="cards deck-cards">
                        <span className="hint">Click or drag cards here</span>
                      </div>
                    );
                  }
                  return s.singleRow ? (
                    <OverlapRow items={tiles} />
                  ) : (
                    <div className="cards deck-cards">{tiles}</div>
                  );
                })()}
              </div>
            );
          })}
          {report.overLimit.length > 0 && (
            <p className="error">Over the copy limit: {report.overLimit.join(', ')}</p>
          )}
        </div>
      </div>

      {/* SEARCH (right) */}
      <div className="col">
        <div className="box filter-box">
          <div className="filters">
            <input
              ref={searchRef}
              className="wide"
              placeholder="Search cards…"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setCursor(null);
                setShown(PAGE);
              }}
            />
            {game.filters.map((f, i) => {
              const gated = i > 0 && !filters[game.filters[0].key];
              const change = (value: string) => {
                setFilters(i === 0 ? { [f.key]: value } : { ...filters, [f.key]: value });
                setCursor(null);
                setShown(PAGE);
              };
              const field =
                f.kind === 'text' ? (
                  <input
                    aria-label={f.label}
                    placeholder="any"
                    disabled={gated}
                    value={filters[f.key] ?? ''}
                    onChange={(e) => change(e.target.value)}
                  />
                ) : (
                  <select
                    aria-label={f.label}
                    value={filters[f.key] ?? ''}
                    disabled={gated}
                    onChange={(e) => change(e.target.value)}
                  >
                    <option value="">(All)</option>
                    {(options[f.key] ?? []).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                );
              return (
                <Fragment key={f.key}>
                  <label className={`field ${i === 0 ? 'span3' : 'span2'}`}>
                    <span>{f.label}</span>
                    {field}
                  </label>
                  {i === 0 && (
                    <label className="field span3">
                      <span>Subcategory</span>
                      <select
                        aria-label="Subcategory"
                        value={filters.subtype ?? ''}
                        disabled={!filters.category}
                        onChange={(e) => {
                          setFilters({ ...filters, subtype: e.target.value });
                          setCursor(null);
                          setShown(PAGE);
                        }}
                      >
                        <option value="">(All)</option>
                        {subtypes.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </Fragment>
              );
            })}
          </div>
          <div className="filter-actions">
            <button
              className="primary"
              onClick={() => {
                setCursor(null);
                setShown(PAGE);
                if (!q) searchRef.current?.focus();
              }}
            >
              Search
            </button>
            <button
              onClick={() => {
                setQ('');
                setFilters({});
                setCursor(null);
                setShown(PAGE);
              }}
            >
              Reset
            </button>
          </div>
        </div>
        <div className="box scroll grow">
          <div className="section-head">
            <span>Results {searching && <span className="muted">{results.length}</span>}</span>
          </div>
          <div className="cards" ref={gridRef}>
            {visible.map((c, i) => (
              <div key={c.id} data-index={i}>
                <CardTile
                  card={c}
                  qty={copiesOf(sections, c.id)}
                  limit={game.copyLimit}
                  selected={i === cursor}
                  onAdd={() => add(c)}
                  onRemove={() => add(c)}
                  onShiftAdd={() =>
                    add(c, game.sections.find((s) => s.id === 'side') ? 'side' : c.section)
                  }
                  onHover={() => setPreview(c)}
                  onDragStart={(e) => e.dataTransfer.setData('text/card', c.id)}
                />
              </div>
            ))}
          </div>
          {results.length > shown && (
            <button style={{ marginTop: 10 }} onClick={() => setShown(shown + PAGE)}>
              Show more
            </button>
          )}
          {!searching && (
            <p className="muted">Type a name or card text, or pick a filter, to see cards.</p>
          )}
          {searching && results.length === 0 && <p className="muted">No card matches.</p>}
        </div>
        <div className="box preview">
          {preview ? (
            <>
              <img src={preview.imageUrl} alt="" />
              <div>
                <b>{preview.name}</b> <span className="muted">· {preview.typeLine}</span>
                <div className="row" style={{ margin: '4px 0' }}>
                  <span>
                    Owned: <b>{ownedTotal(preview)}</b>
                  </span>
                  <span>
                    Target: <RarityBadge game={game} code={target} />
                  </span>
                  <span className="muted">Limit {game.copyLimit}</span>
                </div>
                <div className="hint" style={{ whiteSpace: 'pre-wrap' }}>
                  {preview.text}
                </div>
              </div>
            </>
          ) : (
            <span className="hint">Hover a card to preview it.</span>
          )}
        </div>
      </div>
      {importing && (
        <ImportDialog
          game={game}
          index={index}
          onClose={() => setImporting(false)}
          onImport={(r, n) => void onImport(r, n)}
        />
      )}
    </div>
  );
}
