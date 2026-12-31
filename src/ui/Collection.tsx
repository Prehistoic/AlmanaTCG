import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { sumQty } from '../core/deck';
import { computeCardStatus } from '../core/rarity';
import { compareText } from '../core/sort';
import { getGame } from '../games/registry';
import {
  cardLabel,
  hasRarities,
  labelOf,
  rarityDef,
  rarityOrder,
  type Card,
  type GameModule,
} from '../games/types';
import { useStore, type CardsState } from '../store/store';
import { CardThumb, GameShell, RarityBadge } from './common';
import { filterMatcher, hasActiveFilters, searchCards } from '../games/search';
import { FilterFields } from './FilterFields';
import { Select } from './Select';
import { confirmDanger } from './dialog';
import { CollectionImportDialog } from './CollectionImportDialog';
import { CollectionExportDialog } from './CollectionExportDialog';
import { Pager } from './Pager';
import { SettingsBox, usePageSize, useRowScaleStyle } from './SettingsBox';
import { pageCountOf, pageOfIndex } from './pagination';

const NONE = {};
const ADD_RESULTS = 60;

export const OwnedRow = memo(function OwnedRow({
  game,
  order,
  id,
  card,
  label,
  byRarity,
  total,
  target,
  highlighted,
  revealKey,
  onChanged,
  onPick,
}: {
  game: GameModule;
  order: string[];
  id: string;
  card: Card | undefined;
  /** What the row shows for the card: its name and variant, or the id of a card no longer listed. */
  label: string;
  byRarity: Record<string, number>;
  total: number;
  target: string;
  /** The row of the card changed last. */
  highlighted: boolean;
  /** Not 0: scroll the row into view, each time the value changes. */
  revealKey: number;
  onChanged(id: string): void;
  onPick(name: string): void;
}) {
  const { setOwned, setTarget } = useStore.getState();
  const rarities = hasRarities(game);
  const row = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (revealKey) row.current?.scrollIntoView({ block: 'nearest' });
  }, [revealKey]);
  const setCopies = (code: string, qty: number) => {
    setOwned(game.id, id, code, qty);
    onChanged(id);
  };
  return (
    <tr ref={row} className={highlighted ? 'last-changed' : undefined}>
      <td className="narrow">
        <CardThumb card={card} />
      </td>
      <td>
        <span
          className="card-link"
          title="Add another copy of this card"
          onClick={() => onPick(card ? [card.name, card.variant].filter(Boolean).join(' ') : id)}
        >
          {label}
        </span>
      </td>
      <td>
        <div className="chips">
          {order
            .filter((c) => byRarity[c])
            .map((c) => (
              <span key={c} className="chip">
                <button onClick={() => setCopies(c, byRarity[c] - 1)} aria-label={`remove ${c}`}>
                  −
                </button>
                {rarities && <RarityBadge game={game} code={c} />} ×{byRarity[c]}
                <button onClick={() => setCopies(c, byRarity[c] + 1)} aria-label={`add ${c}`}>
                  +
                </button>
              </span>
            ))}
        </div>
      </td>
      <td className="narrow">{total}</td>
      {rarities && (
        <td className="narrow">
          <Select
            inline
            value={target}
            onChange={(code) => {
              setTarget(game.id, id, code);
              onChanged(id);
            }}
            ariaLabel="Target rarity"
            options={game.rarities.map((x) => ({ value: x.code, label: x.code }))}
          />
        </td>
      )}
    </tr>
  );
});

export function Collection({ gameId }: { gameId: string }) {
  return (
    <GameShell gameId={gameId} active="collection">
      {(cards) => <CollectionInner gameId={gameId} cardsState={cards} />}
    </GameShell>
  );
}

export function CollectionInner({
  gameId,
  cardsState,
}: {
  gameId: string;
  cardsState: CardsState;
}) {
  const game = getGame(gameId);
  const { cards, index } = cardsState;
  const owned = useStore((s) => s.data.owned[gameId]) ?? NONE;
  const targets = useStore((s) => s.data.targets[gameId]) ?? NONE;
  const rowScale = useRowScaleStyle('collection');
  const pageSize = usePageSize('collection');
  const { addCopy, clearCollection, takeCollectionRequest } = useStore.getState();
  const order = useMemo(() => rarityOrder(game), [game]);
  const rarities = hasRarities(game);

  const [rarity, setRarity] = useState(order[0]);
  const [addQ, setAddQ] = useState('');
  const query = useDeferredValue(addQ);
  const [text, setText] = useState('');
  const [rarityFilter, setRarityFilter] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [belowOnly, setBelowOnly] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  /** The card changed last; `reveal` is a new number for each card added, which scrolls to it. */
  const [last, setLast] = useState<{ id: string; reveal: number }>();
  const revealCount = useRef(0);
  const [page, setPage] = useState(0);
  const markChanged = useCallback((id: string) => setLast({ id, reveal: 0 }), []);

  const addInput = useRef<HTMLInputElement>(null);
  /** Puts a card of the list into the add box, so another rarity of it can be added. */
  const pickCard = useCallback((name: string) => {
    setAddQ(name);
    addInput.current?.focus();
    addInput.current?.select();
  }, []);

  // Opened from the Buy list: show the row of the card if owned, else search it to add it.
  useEffect(() => {
    const id = takeCollectionRequest(gameId);
    if (!id) return;
    if (sumQty(owned[id] ?? {}) > 0) {
      setLast({ id, reveal: ++revealCount.current });
      return;
    }
    const card = index.byId.get(id);
    pickCard(card ? [card.name, card.variant].filter(Boolean).join(' ') : id);
  }, [gameId, owned, index, pickCard, takeCollectionRequest]);

  const addResults = useMemo(
    () => (query.trim() ? searchCards(cards, query, false, {}).slice(0, ADD_RESULTS) : []),
    [cards, query],
  );
  const addResultsEl = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (addResultsEl.current) addResultsEl.current.scrollTop = 0;
  }, [query]);
  const addOne = (card: Card) => {
    addCopy(gameId, card.id, rarity);
    setLast({ id: card.id, reveal: ++revealCount.current });
  };

  const rows = useMemo(() => {
    const t = text.trim().toLowerCase();
    const cardFiltered = hasActiveFilters(filters);
    const matches = filterMatcher(filters);
    return Object.entries(owned)
      .map(([id, byRarity]) => {
        const card = index.byId.get(id);
        const total = sumQty(byRarity);
        const target = targets[id] ?? game.defaultTarget;
        const below = computeCardStatus(total, byRarity, target, order).belowTarget;
        return { id, card, label: labelOf(index, id), byRarity, total, target, below };
      })
      .filter(
        (r) =>
          (!t || r.label.toLowerCase().includes(t)) &&
          (!cardFiltered || (r.card !== undefined && matches(r.card))) &&
          (!rarityFilter || (r.byRarity[rarityFilter] ?? 0) > 0) &&
          (!belowOnly || r.below > 0),
      )
      .sort((a, b) => compareText(a.label, b.label));
  }, [owned, targets, index, text, filters, rarityFilter, belowOnly, game, order]);

  const totalCopies = rows.reduce((n, r) => n + r.total, 0);

  const deleteCollection = async () => {
    const entries = Object.values(owned);
    const copies = entries.reduce((n, byRarity) => n + sumQty(byRarity), 0);
    const ok = await confirmDanger(
      'Delete collection',
      `Delete the whole ${game.name} collection: ${entries.length} cards, ${copies} copies? This cannot be undone.`,
      'Delete',
    );
    if (ok) clearCollection(gameId);
  };

  const pageCount = pageCountOf(rows.length, pageSize);
  const currentPage = Math.min(page, pageCount - 1);
  const visibleRows = useMemo(
    () => rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize),
    [rows, currentPage, pageSize],
  );

  // Another filter or page size starts again from the first page.
  useEffect(() => {
    setPage(0);
  }, [text, filters, rarityFilter, belowOnly, pageSize]);

  // A card just added is shown: go to the page that holds its row, which then scrolls to it.
  const shownReveal = useRef(0);
  useEffect(() => {
    if (!last?.reveal || shownReveal.current === last.reveal) return;
    const at = rows.findIndex((r) => r.id === last.id);
    if (at < 0) return;
    shownReveal.current = last.reveal;
    setPage(pageOfIndex(at, pageSize));
  }, [last, rows, pageSize]);

  return (
    <div className="page wide">
      <div className="row" style={{ marginBottom: 16 }}>
        <h1>Collection</h1>
        <span className="muted">
          {rows.length} cards · {totalCopies} copies
        </span>
        <div className="grow" />
        <button onClick={() => setImporting(true)}>Import CSV…</button>
        <button onClick={() => setExporting(true)}>Export CSV…</button>
        <button
          className="danger-fill"
          disabled={Object.keys(owned).length === 0}
          onClick={() => void deleteCollection()}
        >
          Delete collection
        </button>
      </div>
      {importing && (
        <CollectionImportDialog
          game={game}
          cards={cards}
          index={index}
          onClose={() => setImporting(false)}
        />
      )}
      {exporting && (
        <CollectionExportDialog
          game={game}
          index={index}
          owned={owned}
          targets={targets}
          onClose={() => setExporting(false)}
        />
      )}
      <div className="split3">
        <div className="side-col">
          <div className="box filters-box">
            <h3>Filters</h3>
            <div className="filters compact">
              <input
                className="wide"
                placeholder="Name contains…"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <FilterFields
                compact
                game={game}
                cards={cards}
                filters={filters}
                onChange={setFilters}
              />
            </div>
            {rarities && (
              <>
                <hr className="sep" />
                <Select
                  value={rarityFilter}
                  onChange={setRarityFilter}
                  ariaLabel="Rarity filter"
                  options={[
                    { value: '', label: 'Any rarity' },
                    ...game.rarities.map((r) => ({
                      value: r.code,
                      label: `${r.code} – ${r.name}`,
                    })),
                  ]}
                />
                <label className="row">
                  <input
                    type="checkbox"
                    checked={belowOnly}
                    onChange={(e) => setBelowOnly(e.target.checked)}
                  />{' '}
                  Only cards below target rarity
                </label>
              </>
            )}
            <button
              className="reset-filters"
              onClick={() => {
                setText('');
                setFilters({});
                setRarityFilter('');
                setBelowOnly(false);
              }}
            >
              Reset filters
            </button>
          </div>
          <SettingsBox screen="collection" />
        </div>

        <div className="box">
          {rows.length === 0 ? (
            <p className="muted">
              Nothing here yet. Use “Add cards” on the right to record the cards you own.
            </p>
          ) : (
            <table className="rows-scaled" style={rowScale}>
              <thead>
                <tr>
                  <th className="narrow" />
                  <th className="name-col">Card</th>
                  <th>Owned</th>
                  <th className="narrow">Total</th>
                  {rarities && <th className="narrow">Target</th>}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((r) => (
                  <OwnedRow
                    key={r.id}
                    game={game}
                    order={order}
                    id={r.id}
                    card={r.card}
                    label={r.label}
                    byRarity={r.byRarity}
                    total={r.total}
                    target={r.target}
                    highlighted={last?.id === r.id}
                    revealKey={last?.id === r.id ? last.reveal : 0}
                    onChanged={markChanged}
                    onPick={pickCard}
                  />
                ))}
              </tbody>
            </table>
          )}
          <Pager page={currentPage} pageCount={pageCount} onChange={setPage} />
        </div>

        <div className="side-col add-col">
          <div className="box add-box">
            <h3>Add cards</h3>
            {rarities && (
              <div className="rarity-rows">
                {(game.rarityRows ?? [order]).map((row, i) => (
                  <div key={i} className="rarity-row">
                    {row.map((code) => (
                      <button
                        key={code}
                        type="button"
                        className={`pill ${rarity === code ? 'on' : ''}`}
                        onClick={() => setRarity(code)}
                        title={rarityDef(game, code)?.name}
                      >
                        <RarityBadge game={game} code={code} />
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
            <input
              ref={addInput}
              className="add-search"
              placeholder="Search a card…"
              value={addQ}
              onChange={(e) => setAddQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && addResults[0]) addOne(addResults[0]);
              }}
            />
            <div className="add-results" ref={addResultsEl}>
              {addResults.map((c) => (
                <div key={c.id} className="row">
                  <CardThumb card={c} />
                  <span className="grow">{cardLabel(c)}</span>
                  <button className="primary" onClick={() => addOne(c)}>
                    +1 {rarity}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
