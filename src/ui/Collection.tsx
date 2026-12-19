import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { sumQty } from '../core/deck';
import { computeCardStatus } from '../core/rarity';
import { compareText } from '../core/sort';
import { getGame } from '../games/registry';
import { rarityDef, rarityOrder, type Card, type GameModule } from '../games/types';
import { useStore, type CardsState } from '../store/store';
import { CardThumb, GameShell, RarityBadge } from './common';
import { hasActiveFilters, matchesFilters, searchCards } from '../games/search';
import { FilterFields } from './FilterFields';

const NONE = {};

const OwnedRow = memo(function OwnedRow({
  game,
  order,
  id,
  card,
  byRarity,
  total,
  target,
  below,
  onPick,
}: {
  game: GameModule;
  order: string[];
  id: string;
  card: Card | undefined;
  byRarity: Record<string, number>;
  total: number;
  target: string;
  below: number;
  onPick(name: string): void;
}) {
  const { setOwned, setTarget } = useStore.getState();
  return (
    <tr>
      <td>
        <CardThumb card={card} />
      </td>
      <td>
        <span
          className="card-link"
          title="Add another copy of this card"
          onClick={() => onPick(id)}
        >
          {id}
        </span>
        {below > 0 && (
          <span className="badge-bad" style={{ marginLeft: 8 }} title="Copies below target rarity">
            {below} below target
          </span>
        )}
      </td>
      <td className="narrow">
        <div className="chips">
          {order
            .filter((c) => byRarity[c])
            .map((c) => (
              <span key={c} className="chip">
                <button
                  onClick={() => setOwned(game.id, id, c, byRarity[c] - 1)}
                  aria-label={`remove ${c}`}
                >
                  −
                </button>
                <RarityBadge game={game} code={c} /> ×{byRarity[c]}
                <button
                  onClick={() => setOwned(game.id, id, c, byRarity[c] + 1)}
                  aria-label={`add ${c}`}
                >
                  +
                </button>
              </span>
            ))}
        </div>
      </td>
      <td className="narrow">{total}</td>
      <td className="narrow">
        <select
          value={target}
          onChange={(e) => setTarget(game.id, id, e.target.value)}
          aria-label="Target rarity"
        >
          {game.rarities.map((x) => (
            <option key={x.code} value={x.code}>
              {x.code}
            </option>
          ))}
        </select>
      </td>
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

function CollectionInner({ gameId, cardsState }: { gameId: string; cardsState: CardsState }) {
  const game = getGame(gameId);
  const { cards, index } = cardsState;
  const owned = useStore((s) => s.data.owned[gameId]) ?? NONE;
  const targets = useStore((s) => s.data.targets[gameId]) ?? NONE;
  const { setOwned } = useStore.getState();
  const order = useMemo(() => rarityOrder(game), [game]);

  const [rarity, setRarity] = useState(order[0]);
  const [addQ, setAddQ] = useState('');
  const [text, setText] = useState('');
  const [rarityFilter, setRarityFilter] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [belowOnly, setBelowOnly] = useState(false);
  const [flash, setFlash] = useState('');

  const addInput = useRef<HTMLInputElement>(null);
  /** Puts a card of the list into the add box, so another rarity of it can be added. */
  const pickCard = useCallback((name: string) => {
    setAddQ(name);
    addInput.current?.focus();
    addInput.current?.select();
  }, []);

  const addResults = useMemo(
    () => (addQ.trim() ? searchCards(cards, addQ, false, {}).slice(0, 8) : []),
    [cards, addQ],
  );
  const addCopy = (card: Card) => {
    const current = owned[card.id]?.[rarity] ?? 0;
    setOwned(gameId, card.id, rarity, current + 1);
    setFlash(`+1 ${card.name} (${rarity}) → ${current + 1}`);
  };

  const rows = useMemo(() => {
    const t = text.trim().toLowerCase();
    const cardFiltered = hasActiveFilters(filters);
    return Object.entries(owned)
      .map(([id, byRarity]) => {
        const card = index.byId.get(id);
        const total = sumQty(byRarity);
        const target = targets[id] ?? game.defaultTarget;
        const below = computeCardStatus(total, byRarity, target, order).belowTarget;
        return { id, card, byRarity, total, target, below };
      })
      .filter(
        (r) =>
          (!t || r.id.toLowerCase().includes(t)) &&
          (!cardFiltered || (r.card !== undefined && matchesFilters(r.card, filters))) &&
          (!rarityFilter || (r.byRarity[rarityFilter] ?? 0) > 0) &&
          (!belowOnly || r.below > 0),
      )
      .sort((a, b) => compareText(a.id, b.id));
  }, [owned, targets, index, text, filters, rarityFilter, belowOnly, game, order]);

  const totalCopies = rows.reduce((n, r) => n + r.total, 0);

  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 16 }}>
        <h1>Collection</h1>
        <span className="muted">
          {rows.length} cards · {totalCopies} copies
        </span>
      </div>
      <div className="split">
        <div className="box">
          {rows.length === 0 ? (
            <p className="muted">
              Nothing here yet. Use “Add cards” on the right to record the cards you own.
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th />
                  <th>Card</th>
                  <th className="narrow">Owned</th>
                  <th className="narrow">Total</th>
                  <th className="narrow">Target</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <OwnedRow
                    key={r.id}
                    game={game}
                    order={order}
                    id={r.id}
                    card={r.card}
                    byRarity={r.byRarity}
                    total={r.total}
                    target={r.target}
                    below={r.below}
                    onPick={pickCard}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <div className="box" style={{ display: 'grid', gap: 8 }}>
            <h3>Add cards</h3>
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
            <input
              ref={addInput}
              className="add-search"
              placeholder="Search a card, Enter adds the first"
              value={addQ}
              onChange={(e) => setAddQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && addResults[0]) addCopy(addResults[0]);
              }}
            />
            {addResults.map((c) => (
              <div key={c.id} className="row">
                <CardThumb card={c} />
                <span className="grow">
                  {c.name}
                  {(owned[c.id]?.[rarity] ?? 0) > 0 && (
                    <span className="muted">
                      {' '}
                      · have {owned[c.id][rarity]} {rarity}
                    </span>
                  )}
                </span>
                <button className="primary" onClick={() => addCopy(c)}>
                  +1 {rarity}
                </button>
              </div>
            ))}
            <span className="msg">{flash}</span>
          </div>
          <div className="box filters-box">
            <h3>Filters</h3>
            <div className="filters compact">
              <input
                className="wide"
                placeholder="Name contains…"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <FilterFields game={game} cards={cards} filters={filters} onChange={setFilters} />
            </div>
            <hr className="sep" />
            <select
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value)}
              aria-label="Rarity filter"
            >
              <option value="">Any rarity</option>
              {game.rarities.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.code} – {r.name}
                </option>
              ))}
            </select>
            <label className="row">
              <input
                type="checkbox"
                checked={belowOnly}
                onChange={(e) => setBelowOnly(e.target.checked)}
              />{' '}
              Only cards below target rarity
            </label>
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
        </div>
      </div>
    </div>
  );
}
