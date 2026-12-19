import { useMemo, useState } from 'react';
import { computeCardStatus } from '../core/rarity';
import { getGame } from '../games/registry';
import type { Card } from '../games/types';
import { useStore, type CardsState } from '../store/store';
import { CardThumb, GameShell, RarityBadge } from './common';
import { matchesFilters, searchCards } from '../games/search';
import { FilterFields } from './FilterFields';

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
  const owned = useStore((s) => s.data.owned[gameId]) ?? {};
  const targets = useStore((s) => s.data.targets[gameId]) ?? {};
  const lastRarity = useStore((s) => s.data.lastRarity[gameId]);
  const { setOwned, setTarget, setLastRarity } = useStore.getState();
  const order = game.rarities.map((r) => r.code);

  const [rarity, setRarity] = useState(lastRarity ?? game.defaultTarget);
  const [addQ, setAddQ] = useState('');
  const [text, setText] = useState('');
  const [rarityFilter, setRarityFilter] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [belowOnly, setBelowOnly] = useState(false);
  const [flash, setFlash] = useState('');

  const addResults = useMemo(
    () => (addQ.trim() ? searchCards(cards, addQ, false, {}).slice(0, 8) : []),
    [cards, addQ],
  );
  const addCopy = (card: Card) => {
    const current = owned[card.id]?.[rarity] ?? 0;
    setOwned(gameId, card.id, rarity, current + 1);
    setLastRarity(gameId, rarity);
    setFlash(`+1 ${card.name} (${rarity}) → ${current + 1}`);
  };

  const rows = useMemo(() => {
    const t = text.trim().toLowerCase();
    const cardFiltered = Object.values(filters).some((v) => v.trim() !== '');
    return Object.entries(owned)
      .map(([id, byRarity]) => {
        const card = index.byId.get(id);
        const total = Object.values(byRarity).reduce((n, v) => n + v, 0);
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
      .sort((a, b) => a.id.localeCompare(b.id));
  }, [owned, targets, index, text, filters, rarityFilter, belowOnly, game]);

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
                  <th>Owned</th>
                  <th>Total</th>
                  <th>Target</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <CardThumb card={r.card} />
                    </td>
                    <td>
                      {r.id}
                      {r.below > 0 && (
                        <span
                          className="badge-bad"
                          style={{ marginLeft: 8 }}
                          title="Copies below target rarity"
                        >
                          {r.below} below target
                        </span>
                      )}
                    </td>
                    <td>
                      {order
                        .filter((c) => r.byRarity[c])
                        .map((c) => (
                          <span key={c} className="chip">
                            <button
                              onClick={() => setOwned(gameId, r.id, c, r.byRarity[c] - 1)}
                              aria-label={`remove ${c}`}
                            >
                              −
                            </button>
                            <RarityBadge game={game} code={c} /> ×{r.byRarity[c]}
                            <button
                              onClick={() => setOwned(gameId, r.id, c, r.byRarity[c] + 1)}
                              aria-label={`add ${c}`}
                            >
                              +
                            </button>
                          </span>
                        ))}
                    </td>
                    <td>{r.total}</td>
                    <td>
                      <select
                        value={r.target}
                        onChange={(e) => setTarget(gameId, r.id, e.target.value)}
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
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <div className="box" style={{ display: 'grid', gap: 8 }}>
            <h3>Add cards</h3>
            <div className="rarity-rows">
              {(game.rarityRows ?? [game.rarities.map((r) => r.code)]).map((row, i) => (
                <div key={i} className="rarity-row">
                  {row.map((code) => (
                    <button
                      key={code}
                      type="button"
                      className={`pill ${rarity === code ? 'on' : ''}`}
                      onClick={() => setRarity(code)}
                      title={game.rarities.find((r) => r.code === code)?.name}
                    >
                      <RarityBadge game={game} code={code} />
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <input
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
            <hr className="sep" />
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
