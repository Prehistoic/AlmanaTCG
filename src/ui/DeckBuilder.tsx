import {
  memo,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  cardLimit,
  cardTotals,
  limitGroup,
  limitTotals,
  coverAfterAdd,
  deckCoverId,
  sectionCount,
  sumQty,
  validateDeck,
} from '../core/deck';
import { sortCards } from '../core/sort';
import { deckCopies } from '../core/deckToCollection';
import { getGame } from '../games/registry';
import {
  cardLabel,
  fitToRuleset,
  hasRarities,
  rulesFor,
  type Card,
  type DeckSections,
  type GameModule,
  type ImportResult,
  type SectionDef,
} from '../games/types';
import { newId, useStore, type CardsState } from '../store/store';
import { thumbnailUrl } from './imageSources';
import { CardImage } from './CardImage';
import { GameShell, RarityBadge } from './common';
import { download } from './download';
import { confirmDanger, confirmDelete, dialogs, Modal } from './dialog';
import { GroupSelect } from './GroupSelect';
import { Select } from './Select';
import { Dropdown } from './Dropdown';
import { FilterFields } from './FilterFields';
import { Pager } from './Pager';
import { ImportDialog, type ImportChoice } from './ImportDialog';
import { hasActiveFilters, searchCards } from '../games/search';
import { adjacentDeck, deckOrder, forGame } from '../store/model';
import { promptNewGroup } from './groups';

const PAGE = 28;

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

interface TileActions {
  add(card: Card, section?: string): void;
  remove(card: Card, section?: string): void;
  hover(card: Card): void;
  /** Opens the card information dialog. */
  inspect(card: Card): void;
  cover(card: Card): void;
}

/**
 * A card in the deck (`section` set: click shows the card, right-click removes a copy) or in the
 * results (click adds, shift-click adds to `shiftSection`, draggable).
 */
const CardTile = memo(function CardTile(props: {
  card: Card;
  qty: number;
  /** Copies counted against the limit when several cards share it (default: `qty`). */
  used?: number;
  limit: number;
  actions: TileActions;
  section?: string;
  shiftSection?: string;
  selected?: boolean;
  cover?: boolean;
  /** Clicking chooses the deck image instead of adding a copy. */
  pickCover?: boolean;
  draggable?: boolean;
}) {
  const { card, qty, selected, section, actions } = props;
  const [tipAt, setTipAt] = useState<DOMRect | null>(null);
  return (
    <div
      className={`ct ${selected ? 'sel' : ''} ${props.pickCover ? 'pick' : ''}`}
      data-card={card.id}
      draggable={props.draggable}
      onDragStart={
        props.draggable ? (e) => e.dataTransfer.setData('text/card', card.id) : undefined
      }
      onMouseEnter={(e) => {
        actions.hover(card);
        setTipAt(e.currentTarget.getBoundingClientRect());
      }}
      onMouseLeave={() => setTipAt(null)}
      onClick={(e) => {
        if (props.pickCover) actions.cover(card);
        else if (section) actions.inspect(card);
        else actions.add(card, e.shiftKey ? props.shiftSection : undefined);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        if (section) actions.remove(card, section);
        else actions.add(card);
      }}
    >
      <CardImage card={card} />
      {props.cover && (
        <span className="cover-badge" title="Deck image">
          ★
        </span>
      )}
      {qty > 0 && (
        <span className={`qty ${(props.used ?? qty) >= props.limit ? 'full' : ''}`}>{qty}</span>
      )}
      {tipAt && <NameTip name={cardLabel(card)} anchor={tipAt} />}
    </div>
  );
});

/** The picture of a card with its name, type, ownership, copy limit and text. */
function CardInfo({
  card,
  game,
  copyLimit,
  owned,
  target,
}: {
  card: Card;
  game: GameModule;
  copyLimit: number;
  owned: number;
  target: string;
}) {
  return (
    <>
      <CardImage card={card} alt="" full />
      <div>
        <b>{cardLabel(card)}</b> <span className="muted">· {card.typeLine}</span>
        <div className="row" style={{ margin: '4px 0' }}>
          <span>
            Owned: <b>{owned}</b>
          </span>
          {hasRarities(game) && (
            <span>
              Target: <RarityBadge game={game} code={target} />
            </span>
          )}
          <span className="muted">Limit {cardLimit(card, copyLimit)}</span>
        </div>
        <div className="hint" style={{ whiteSpace: 'pre-wrap' }}>
          {card.text}
        </div>
      </div>
    </>
  );
}

/** The card name under a tile, kept inside the window however long it is or near which edge. */
function NameTip({ name, anchor }: { name: string; anchor: DOMRect }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const margin = 8;
    const left = Math.min(
      Math.max(margin, anchor.left + anchor.width / 2 - width / 2),
      window.innerWidth - width - margin,
    );
    const below = anchor.bottom + 6;
    const top = below + height > window.innerHeight - margin ? anchor.top - height - 6 : below;
    setPos({ left, top });
  }, [anchor, name]);
  return (
    <span
      ref={ref}
      className="name-tip"
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}
    >
      {name}
    </span>
  );
}

export function DeckBuilder({ gameId, deckId }: { gameId: string; deckId: string | null }) {
  return (
    <GameShell gameId={gameId} active="builder">
      {(cards) => <DeckBuilderInner gameId={gameId} deckId={deckId} cardsState={cards} />}
    </GameShell>
  );
}

/** Remounts the builder on demand: a new deck keeps the same route, so "New deck" must reset it. */
export function DeckBuilderInner({
  gameId,
  deckId,
  cardsState,
}: {
  gameId: string;
  deckId: string | null;
  cardsState: CardsState;
}) {
  const [session, setSession] = useState(0);
  return (
    <Builder
      key={session}
      gameId={gameId}
      deckId={deckId}
      cardsState={cardsState}
      restart={() => setSession((n) => n + 1)}
    />
  );
}

function Builder({
  gameId,
  deckId,
  cardsState,
  restart,
}: {
  gameId: string;
  deckId: string | null;
  cardsState: CardsState;
  restart: () => void;
}) {
  const game = getGame(gameId);
  const { cards, index } = cardsState;
  const stored = useStore((s) => s.data.decks.find((d) => d.id === deckId));
  const allGroups = useStore((s) => s.data.groups);
  const groups = useMemo(() => forGame(allGroups, gameId), [allGroups, gameId]);
  const allDecks = useStore((s) => s.data.decks);
  const owned = useStore((s) => s.data.owned[gameId]);
  const targets = useStore((s) => s.data.targets[gameId]);
  const { saveDeck, deleteDeck, navigate } = useStore.getState();

  const [id] = useState(() => stored?.id ?? newId());
  const saved = useStore((s) => s.data.decks.some((d) => d.id === id));
  const [name, setName] = useState(stored?.name ?? '');
  const [groupId, setGroupId] = useState<string | null>(stored?.groupId ?? null);
  const [sections, setSections] = useState<DeckSections>(() =>
    structuredClone(stored?.sections ?? {}),
  );
  const [rulesetId, setRulesetId] = useState<string>(() => rulesFor(game, stored?.ruleset).id);
  const rules = useMemo(() => rulesFor(game, rulesetId), [game, rulesetId]);
  // The deck image is the first card put in the deck until another one is chosen.
  const [coverId, setCoverId] = useState<string | undefined>(
    () =>
      stored?.coverId ??
      (stored
        ? deckCoverId(stored.sections, undefined, game, index, rulesFor(game, stored.ruleset))
        : undefined),
  );
  const [pickingCover, setPickingCover] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [cursor, setCursor] = useState<number | null>(null);
  const [preview, setPreview] = useState<Card | null>(null);
  const [inspected, setInspected] = useState<Card | null>(null);
  const [msg, setMsg] = useState('');
  const [dropOver, setDropOver] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [importing, setImporting] = useState(false);
  const searching = q.trim() !== '' || hasActiveFilters(filters);
  const deferredQ = useDeferredValue(q);
  const results = useMemo(
    () => (searching ? searchCards(cards, deferredQ, true, filters) : []),
    [cards, deferredQ, filters, searching],
  );
  const report = useMemo(
    () =>
      validateDeck(
        sections,
        rules.sections,
        rules.copyLimit,
        rules.validate?.(sections, index),
        index,
      ),
    [sections, rules, index],
  );
  const totals = useMemo(() => cardTotals(sections), [sections]);
  const limitUsed = useMemo(() => limitTotals(sections, index), [sections, index]);
  const usedOf = (card: Card): number => limitUsed.get(limitGroup(card, card.id)) ?? 0;
  const pageCount = Math.max(1, Math.ceil(results.length / PAGE));
  const currentPage = Math.min(page, pageCount - 1);
  // Load the pictures of the next page while this one is read, so turning the page is instant.
  useEffect(() => {
    const next = results.slice((currentPage + 1) * PAGE, (currentPage + 2) * PAGE);
    const loading = next.flatMap((c) => {
      if (!c.imageUrl) return [];
      const img = new Image();
      img.decoding = 'async';
      img.src = thumbnailUrl(c.imageUrl);
      return [img];
    });
    return () => loading.forEach((img) => (img.src = ''));
  }, [results, currentPage]);
  // Keep the stored page valid when the results shrink, so they do not jump back later.
  useEffect(() => {
    if (page > pageCount - 1) setPage(pageCount - 1);
  }, [page, pageCount]);
  const visible = useMemo(
    () => results.slice(currentPage * PAGE, (currentPage + 1) * PAGE),
    [results, currentPage],
  );

  const edit = (next: DeckSections) => {
    setSections(next);
    setDirty(true);
  };

  const add = (card: Card, section = card.section) => {
    const def =
      rules.sections.find((s) => s.id === section) ??
      rules.sections.find((s) => s.id === card.section);
    if (!def) return;
    const limit = cardLimit(card, rules.copyLimit);
    if (usedOf(card) >= limit) return setMsg(`${card.name}: limit is ${limit} copies`);
    if (sectionCount(sections, def.id) >= def.max)
      return setMsg(`${def.label} is full (${def.max})`);
    setMsg('');
    // The first card of a deck becomes its image; after that only the Deck image button changes it.
    setCoverId(coverAfterAdd(sections, coverId, card.id));
    edit({
      ...sections,
      [def.id]: { ...sections[def.id], [card.id]: (sections[def.id]?.[card.id] ?? 0) + 1 },
    });
  };

  /** Searches for the card by name, so that another copy is one click away, and closes the dialog. */
  const searchForCopies = (card: Card) => {
    setInspected(null);
    setQ(card.name);
    setFilters({});
    setCursor(null);
    setPage(0);
    setTimeout(() => searchRef.current?.focus(), 0);
  };

  const remove = (card: Card, section?: string) => {
    const from =
      section ??
      [card.section, ...rules.sections.map((s) => s.id)].find(
        (s) => (sections[s]?.[card.id] ?? 0) > 0,
      );
    if (!from) return;
    const next = { ...sections[from] };
    if ((next[card.id] ?? 0) <= 1) delete next[card.id];
    else next[card.id] -= 1;
    setMsg('');
    edit({ ...sections, [from]: next });
  };

  const changeRuleset = (id: string) => {
    if (id === rules.id) return;
    const next = rulesFor(game, id);
    setRulesetId(next.id);
    edit(fitToRuleset(sections, next));
    setMsg('');
  };

  const save = () => {
    saveDeck({
      id,
      game: gameId,
      name: name.trim() || 'New deck',
      groupId,
      coverId,
      ruleset: rules.id,
      sections,
      updatedAt: Date.now(),
    });
    setDirty(false);
    setMsg('Saved');
  };

  const clearDeck = async () => {
    if (totals.size === 0) return;
    const ok = await confirmDanger('Clear deck', 'Remove every card from this deck?', 'Clear');
    if (!ok) return;
    setSections({});
    setCoverId(undefined);
    setPickingCover(false);
    setDirty(true);
    setMsg('');
  };

  const addToCollection = async () => {
    const plan = deckCopies(totals, (cardId) => targets?.[cardId] ?? game.defaultTarget);
    if (plan.copies === 0) return;
    const ok = await dialogs.confirm({
      title: 'Add to collection',
      message:
        `Add the ${plan.copies} ${plan.copies === 1 ? 'copy' : 'copies'} of this deck ` +
        `(${plan.cards} different ${plan.cards === 1 ? 'card' : 'cards'}) to your collection?\n\n` +
        'They are added to the copies you already own, even if you added this deck before.',
      confirmLabel: 'Add',
    });
    if (!ok) return;
    useStore.getState().addOwnedEntries(gameId, plan.entries);
    setMsg(`Added ${plan.copies} ${plan.copies === 1 ? 'copy' : 'copies'} to the collection`);
  };

  const removeDeck = async () => {
    const ok = await confirmDelete(
      'Delete deck',
      `Delete "${name.trim() || 'New deck'}"? This cannot be undone.`,
    );
    if (!ok) return;
    deleteDeck(id);
    navigate({ name: 'decks', game: gameId });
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

  const order = useMemo(
    () => deckOrder(groups, forGame(allDecks, gameId)),
    [groups, allDecks, gameId],
  );
  const neighbour = (step: -1 | 1) => adjacentDeck(order, id, step);
  const openDeck = (target: string | null | undefined) => {
    if (target === undefined) return;
    const go = () => {
      navigate({ name: 'builder', game: gameId, deckId: target });
      if (target === deckId) restart();
    };
    if (!dirty) return go();
    void dialogs
      .confirm({
        title: 'Unsaved changes',
        message: 'This deck has changes that were not saved. Leave without saving?',
        confirmLabel: 'Discard changes',
        danger: true,
      })
      .then((ok) => ok && go());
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
      const columns = () =>
        gridRef.current
          ? getComputedStyle(gridRef.current).gridTemplateColumns.split(' ').length
          : 1;
      const move = (d: number) => {
        e.preventDefault();
        setCursor((c) => Math.max(0, Math.min(k.visible.length - 1, (c ?? -1) + d)));
      };
      const current = k.visible[k.cursor ?? 0];
      if (e.key === 'ArrowDown') move(columns());
      else if (e.key === 'ArrowUp') move(-columns());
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

  const ownedTotal = (c: Card) => sumQty(owned?.[c.id] ?? {});
  const targetOf = (c: Card) => targets?.[c.id] ?? game.defaultTarget;
  const sorted = useMemo(() => {
    return Object.fromEntries(
      rules.sections.map((s) => [
        s.id,
        sortCards(
          Object.keys(sections[s.id] ?? {})
            .map((cid) => index.byId.get(cid))
            .filter((c): c is Card => !!c),
          game.categoryOrder,
        ),
      ]),
    );
  }, [sections, index, game, rules]);
  const cover = useMemo(
    () => deckCoverId(sections, coverId, game, index, rules),
    [sections, coverId, game, index, rules],
  );
  const actions = useMemo<TileActions>(
    () => ({
      add: (c, s) => keyState.current.add(c, s),
      remove: (c, s) => keyState.current.remove(c, s),
      hover: setPreview,
      inspect: setInspected,
      cover: (c) => {
        setCoverId(c.id);
        setPickingCover(false);
        setDirty(true);
      },
    }),
    [],
  );

  const onImport = async (result: ImportResult, choice: ImportChoice) => {
    setImporting(false);
    if (Object.keys(sections).length) {
      const ok = await confirmDanger(
        'Replace deck contents',
        'The imported deck replaces the cards currently in this deck.',
        'Replace',
      );
      if (!ok) return;
    }
    const next = rulesFor(game, choice.ruleset);
    const imported = fitToRuleset(result.sections, next);
    setRulesetId(next.id);
    edit(imported);
    setCoverId(deckCoverId(imported, undefined, game, index, next));
    if (choice.name) setName(choice.name);
    setGroupId(choice.groupId);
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

  const renderSection = (s: SectionDef) => {
    const issue = report.sectionIssues[s.id];
    const list = sorted[s.id];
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
              used={c.limitKey ? usedOf(c) : undefined}
              limit={cardLimit(c, rules.copyLimit)}
              section={s.id}
              cover={c.id === cover}
              pickCover={pickingCover}
              actions={actions}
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
  };

  // Sections marked `withNext` share a row with the section that follows them.
  const sectionRows = rules.sections.reduce<SectionDef[][]>((rows, s, i) => {
    const previous = rules.sections[i - 1];
    if (previous?.withNext) rows[rows.length - 1].push(s);
    else rows.push([s]);
    return rows;
  }, []);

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
            {game.rulesets && (
              <Select
                ariaLabel="Format"
                value={rules.id}
                onChange={changeRuleset}
                options={game.rulesets.map((r) => ({ value: r.id, label: r.label }))}
              />
            )}
            <GroupSelect
              groups={groups}
              value={groupId}
              onChange={(id) => {
                setGroupId(id);
                setDirty(true);
              }}
              onNew={() =>
                void promptNewGroup(gameId).then((id) => {
                  if (id) {
                    setGroupId(id);
                    setDirty(true);
                  }
                })
              }
            />
          </div>
          <div className="row toolbar">
            <button className="new-deck" onClick={() => openDeck(null)}>
              New deck
            </button>
            <button className="primary" onClick={save} disabled={!dirty}>
              {dirty ? 'Save (Ctrl+S)' : 'Saved'}
            </button>
            <span className="vsep" />
            <button onClick={() => setImporting(true)}>Import…</button>
            <Dropdown label="Export ▾">
              {(closeMenu) =>
                game.formats.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      closeMenu();
                      const text = f.export(sections, index);
                      if (!f.clipboard) {
                        void download(`${name.trim() || 'deck'}.${f.extension}`, text);
                        return;
                      }
                      navigator.clipboard.writeText(text).then(
                        () => setMsg(`${f.label} copied`),
                        () => setMsg('Could not copy to the clipboard'),
                      );
                    }}
                  >
                    {f.label}
                  </button>
                ))
              }
            </Dropdown>
            <button onClick={() => void addToCollection()} disabled={totals.size === 0}>
              Add to collection
            </button>
            <span className="vsep" />
            <button
              className={`deck-image ${pickingCover ? 'active' : ''}`}
              disabled={totals.size === 0}
              onClick={() => setPickingCover(!pickingCover)}
            >
              {pickingCover ? 'Click a card… (cancel)' : '★ Deck image'}
            </button>
            <span className="vsep" />
            <button onClick={() => void clearDeck()} disabled={totals.size === 0}>
              Clear
            </button>
            <button className="danger-fill" disabled={!saved} onClick={() => void removeDeck()}>
              Delete
            </button>
            <div className="grow" />
            <span className="msg">{msg}</span>
            <button
              aria-label="Previous deck"
              title="Previous deck"
              disabled={!neighbour(-1)}
              onClick={() => openDeck(neighbour(-1))}
            >
              ◀
            </button>
            <button
              aria-label="Next deck"
              title="Next deck"
              disabled={!neighbour(1)}
              onClick={() => openDeck(neighbour(1))}
            >
              ▶
            </button>
            <button onClick={close}>Close</button>
          </div>
        </div>
        <div className="box scroll grow deck-sections">
          {sectionRows.map((row) => {
            const drops = row.map(renderSection);
            return row.length > 1 ? (
              <div key={row[0].id} className="deck-pair">
                {drops}
              </div>
            ) : (
              drops[0]
            );
          })}
          {report.overLimit.length > 0 && (
            <p className="error">Over the copy limit: {report.overLimit.join(', ')}</p>
          )}
          {report.ruleIssues.map((issue) => (
            <p key={issue} className="error">
              {issue}
            </p>
          ))}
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
                setPage(0);
              }}
            />
            <FilterFields
              game={game}
              cards={cards}
              filters={filters}
              onChange={(next) => {
                setFilters(next);
                setCursor(null);
                setPage(0);
              }}
            />
          </div>
          <div className="filter-actions">
            <button
              className="primary"
              onClick={() => {
                setCursor(null);
                setPage(0);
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
                setPage(0);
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
                  qty={totals.get(c.id) ?? 0}
                  used={c.limitKey ? usedOf(c) : undefined}
                  limit={cardLimit(c, rules.copyLimit)}
                  selected={i === cursor}
                  shiftSection={rules.sideSection}
                  draggable
                  actions={actions}
                />
              </div>
            ))}
          </div>
          <Pager
            page={currentPage}
            pageCount={pageCount}
            onChange={(p) => {
              setPage(p);
              setCursor(null);
              gridRef.current?.scrollIntoView({ block: 'start' });
            }}
          />
          {!searching && (
            <p className="muted">Type a name or card text, or pick a filter, to see cards.</p>
          )}
          {searching && results.length === 0 && <p className="muted">No card matches.</p>}
        </div>
        <div className="box preview">
          {preview ? (
            <CardInfo
              card={preview}
              game={game}
              copyLimit={rules.copyLimit}
              owned={ownedTotal(preview)}
              target={targetOf(preview)}
            />
          ) : (
            <span className="hint">Hover a card to preview it.</span>
          )}
        </div>
      </div>
      {inspected && (
        <Modal title="Card information" onClose={() => setInspected(null)} width={640}>
          <div className="card-dialog">
            <CardInfo
              card={inspected}
              game={game}
              copyLimit={rules.copyLimit}
              owned={ownedTotal(inspected)}
              target={targetOf(inspected)}
            />
          </div>
          <div className="modal-actions">
            <button className="primary" onClick={() => searchForCopies(inspected)}>
              Add copies
            </button>
            <button onClick={() => setInspected(null)}>Close</button>
          </div>
        </Modal>
      )}
      {importing && (
        <ImportDialog
          game={game}
          index={index}
          defaultName={name}
          defaultGroupId={groupId}
          defaultRuleset={rules.id}
          onClose={() => setImporting(false)}
          onImport={(r, c) => void onImport(r, c)}
        />
      )}
    </div>
  );
}
