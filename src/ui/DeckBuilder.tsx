import { useEffect, useMemo, useRef, useState } from 'react';
import { copiesOf, sectionCount, validateDeck } from '../core/deck';
import { getGame } from '../games/registry';
import type { Card, DeckSections } from '../games/types';
import { newId, useStore, type CardsState } from '../store/store';
import { GameShell, RarityBadge } from './common';
import { download } from './download';
import { filterOptions, searchCards } from '../games/search';

const PAGE = 120;
const CATEGORY_ORDER = ['Monster', 'Spell', 'Trap'];

function CardTile(props: {
  card: Card; qty: number; selected?: boolean;
  onAdd(): void; onRemove(): void; onHover(): void; onDragStart?(e: React.DragEvent): void; onShiftAdd?(): void;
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
      onContextMenu={(e) => { e.preventDefault(); props.onRemove(); }}
    >
      <img src={card.imageUrl} alt={card.name} loading="lazy" />
      {qty > 0 && <span className={`qty ${qty >= card.limit ? 'full' : ''}`}>{qty}</span>}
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

function Builder({ gameId, deckId, cardsState }: { gameId: string; deckId: string | null; cardsState: CardsState }) {
  const game = getGame(gameId);
  const { cards, index } = cardsState;
  const stored = useStore((s) => s.data.decks.find((d) => d.id === deckId));
  const allGroups = useStore((s) => s.data.groups);
  const groups = useMemo(() => allGroups.filter((g) => g.game === gameId), [allGroups, gameId]);
  const owned = useStore((s) => s.data.owned[gameId]);
  const targets = useStore((s) => s.data.targets[gameId]);
  const { saveDeck, navigate, addGroup } = useStore.getState();

  const [id] = useState(() => stored?.id ?? newId());
  const [name, setName] = useState(stored?.name ?? 'New deck');
  const [groupId, setGroupId] = useState<string | null>(stored?.groupId ?? null);
  const [sections, setSections] = useState<DeckSections>(() => structuredClone(stored?.sections ?? {}));
  const [dirty, setDirty] = useState(false);
  const [q, setQ] = useState('');
  const [inText, setInText] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [shown, setShown] = useState(PAGE);
  const [cursor, setCursor] = useState(0);
  const [preview, setPreview] = useState<Card | null>(null);
  const [msg, setMsg] = useState('');
  const [dropOver, setDropOver] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchCards(cards, q, inText, filters), [cards, q, inText, filters]);
  const options = useMemo(() => filterOptions(cards, game.filters.map((f) => f.key)), [cards, game]);
  const report = validateDeck(sections, game.sections, index.byId);
  const visible = results.slice(0, shown);

  const edit = (next: DeckSections) => { setSections(next); setDirty(true); };

  const add = (card: Card, section = card.section) => {
    const def = game.sections.find((s) => s.id === section);
    if (!def) return;
    if (copiesOf(sections, card.id) >= card.limit) return setMsg(`${card.name}: limit is ${card.limit} cop${card.limit === 1 ? 'y' : 'ies'}`);
    if (sectionCount(sections, section) >= def.max) return setMsg(`${def.label} is full (${def.max})`);
    setMsg('');
    edit({ ...sections, [section]: { ...sections[section], [card.id]: (sections[section]?.[card.id] ?? 0) + 1 } });
  };

  const remove = (card: Card, section?: string) => {
    const from = section ?? [card.section, ...game.sections.map((s) => s.id)].find((s) => (sections[s]?.[card.id] ?? 0) > 0);
    if (!from) return;
    const next = { ...sections[from] };
    if ((next[card.id] ?? 0) <= 1) delete next[card.id];
    else next[card.id] -= 1;
    setMsg('');
    edit({ ...sections, [from]: next });
  };

  const save = () => {
    if (!name.trim()) return setMsg('Give the deck a name first');
    saveDeck({ id, game: gameId, name: name.trim(), groupId, sections, updatedAt: Date.now() });
    setDirty(false);
    setMsg('Saved');
  };

  const close = () => {
    if (!dirty || confirm('Discard unsaved changes?')) navigate({ name: 'decks', game: gameId });
  };

  // Keyboard shortcuts
  const keyState = useRef({ visible, cursor, add, remove, save });
  useEffect(() => {
    keyState.current = { visible, cursor, add, remove, save };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyState.current;
      const el = e.target as HTMLElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;
      const inSearch = el === searchRef.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); k.save(); return; }
      if (e.key === '/' && !typing) { e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); return; }
      if (typing && !inSearch) return;
      const cols = gridRef.current ? getComputedStyle(gridRef.current).gridTemplateColumns.split(' ').length : 1;
      const move = (d: number) => { e.preventDefault(); setCursor((c) => Math.max(0, Math.min(k.visible.length - 1, c + d))); };
      const current = k.visible[k.cursor];
      if (e.key === 'ArrowDown') move(cols);
      else if (e.key === 'ArrowUp') move(-cols);
      else if (!inSearch && e.key === 'ArrowRight') move(1);
      else if (!inSearch && e.key === 'ArrowLeft') move(-1);
      else if (e.key === 'Enter' && current) { e.preventDefault(); k.add(current); }
      else if (!typing && (e.key === '+' || e.key === '=') && current) k.add(current);
      else if (!typing && (e.key === '-' || e.key === '_') && current) k.remove(current);
      else if (e.key === 'Escape' && inSearch) searchRef.current?.blur();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

    useEffect(() => {
    gridRef.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const ownedTotal = (c: Card) => Object.values(owned?.[c.id] ?? {}).reduce((n, v) => n + v, 0);
  const sortedSection = (sid: string): Card[] =>
    Object.keys(sections[sid] ?? {})
      .map((cid) => index.byId.get(cid))
      .filter((c): c is Card => !!c)
      .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.name.localeCompare(b.name));

  const importFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    const fmt = game.formats.find((f) => f.extension === ext) ?? game.formats[game.formats.length - 1];
    const result = fmt.import(await file.text(), index);
    if (!Object.keys(result.sections).length) return setMsg('Nothing could be imported from this file');
    if (Object.keys(sections).length && !confirm('Replace the current deck contents with the imported deck?')) return;
    edit(result.sections);
    if (name === 'New deck') setName(file.name.replace(/\.[^.]+$/, ''));
    setMsg(result.unknown.length ? `Imported; ${result.unknown.length} unknown entries skipped` : 'Imported');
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
            <input className="grow" value={name} aria-label="Deck name" onChange={(e) => { setName(e.target.value); setDirty(true); }} />
            <select
              value={groupId ?? ''}
              aria-label="Group"
              onChange={(e) => {
                if (e.target.value === '__new') {
                  const n = prompt('New group name');
                  if (n?.trim()) setGroupId(addGroup(gameId, n.trim()));
                } else setGroupId(e.target.value || null);
                setDirty(true);
              }}
            >
              <option value="">No group</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              <option value="__new">+ New group…</option>
            </select>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" onClick={save} disabled={!dirty}>{dirty ? 'Save (Ctrl+S)' : 'Saved'}</button>
            <button onClick={() => fileRef.current?.click()}>Import…</button>
            <input ref={fileRef} type="file" accept=".ydk,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
            <details className="menu">
              <summary>Export ▾</summary>
              <div className="pop">
                {game.formats.map((f) => (
                  <button key={f.id} onClick={() => download(`${name || 'deck'}.${f.extension}`, f.export(sections, index))}>{f.label}</button>
                ))}
              </div>
            </details>
            <div className="grow" />
            <span className="msg">{msg}</span>
            <button onClick={close}>Close</button>
          </div>
        </div>
        <div className="box scroll grow">
          {game.sections.map((s) => {
            const issue = report.sectionIssues[s.id];
            const list = sortedSection(s.id);
            return (
              <div key={s.id} className={`drop ${dropOver === s.id ? 'over' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDropOver(s.id); }} onDragLeave={() => setDropOver(null)} onDrop={(e) => dropOn(e, s.id)}>
                <div className="section-head">
                  <span>{s.label} <span className="muted">{report.counts[s.id]} / {s.min === 0 ? `max ${s.max}` : `${s.min}–${s.max}`}</span></span>
                  {issue && <span className="badge-bad">{issue}</span>}
                </div>
                <div className="cards">
                  {list.map((c) => (
                    <CardTile key={c.id} card={c} qty={sections[s.id][c.id]}
                      onAdd={() => add(c, s.id)} onRemove={() => remove(c, s.id)} onHover={() => setPreview(c)} />
                  ))}
                  {list.length === 0 && <span className="hint">Click or drag cards here</span>}
                </div>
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
        <div className="box">
          <div className="filters">
            <input ref={searchRef} className="wide" placeholder="Search cards…  ( / )" value={q} onChange={(e) => { setQ(e.target.value); setCursor(0); setShown(PAGE); }} />
            {game.filters.map((f) => (
              <select key={f.key} aria-label={f.label} value={filters[f.key] ?? ''} onChange={(e) => { setFilters({ ...filters, [f.key]: e.target.value }); setCursor(0); setShown(PAGE); }}>
                <option value="">{f.label}: any</option>
                {(options[f.key] ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ))}
            <label className="row hint"><input type="checkbox" checked={inText} onChange={(e) => setInText(e.target.checked)} /> Search card text</label>
            <button className="ghost" onClick={() => { setQ(''); setFilters({}); setCursor(0); }}>Reset</button>
          </div>
        </div>
        <div className="box scroll grow">
          <div className="section-head">
            <span>Results <span className="muted">{results.length}</span></span>
            <span className="hint">click +1 · right-click −1 · shift-click → side · drag to deck</span>
          </div>
          <div className="cards" ref={gridRef}>
            {visible.map((c, i) => (
              <div key={c.id} data-index={i}>
                <CardTile card={c} qty={copiesOf(sections, c.id)} selected={i === cursor}
                  onAdd={() => { setCursor(i); add(c); }} onRemove={() => remove(c)}
                  onShiftAdd={() => add(c, game.sections.find((s) => s.id === 'side') ? 'side' : c.section)}
                  onHover={() => setPreview(c)} onDragStart={(e) => e.dataTransfer.setData('text/card', c.id)} />
              </div>
            ))}
          </div>
          {results.length > shown && <button style={{ marginTop: 10 }} onClick={() => setShown(shown + PAGE)}>Show more</button>}
          {results.length === 0 && <p className="muted">No card matches.</p>}
        </div>
        <div className="box preview">
          {preview ? (
            <>
              <img src={preview.imageUrl} alt="" />
              <div>
                <b>{preview.name}</b> <span className="muted">· {preview.typeLine}</span>
                <div className="row" style={{ margin: '4px 0' }}>
                  <span>Owned: <b>{ownedTotal(preview)}</b></span>
                  <span>Target: <RarityBadge game={game} code={target} /></span>
                  <span className="muted">Limit {preview.limit}</span>
                </div>
                <div className="hint" style={{ whiteSpace: 'pre-wrap' }}>{preview.text}</div>
              </div>
            </>
          ) : <span className="hint">Hover a card to preview it. Keys: ↑↓←→ move · Enter/+ add · − remove · / search · Ctrl+S save</span>}
        </div>
      </div>
    </div>
  );
}
