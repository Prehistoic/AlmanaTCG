import { useEffect, useMemo, useRef, useState } from 'react';
import { computeBuyList, summarize, toCsv, type BuyRow } from '../core/buylist';
import { getGame } from '../games/registry';
import { deckCardTotals, toBuildMode, type Deck } from '../store/model';
import { selectScenario, useStore, type CardsState } from '../store/store';
import { CardThumb, GameShell, RarityBadge } from './common';
import { download } from './download';

export function BuyList({ gameId }: { gameId: string }) {
  return (
    <GameShell gameId={gameId} active="buylist">
      {(cards) => <BuyListInner gameId={gameId} cardsState={cards} />}
    </GameShell>
  );
}

function TriCheck({
  state,
  onChange,
}: {
  state: 'all' | 'some' | 'none';
  onChange(on: boolean): void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = state === 'some';
  }, [state]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={state === 'all'}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}

type Tab = 'missing' | 'upgrade' | 'complete';

function BuyListInner({ gameId, cardsState }: { gameId: string; cardsState: CardsState }) {
  const game = getGame(gameId);
  const { index } = cardsState;
  const data = useStore((s) => s.data);
  const { setScenario } = useStore.getState();
  const scenario = selectScenario(data, gameId);
  const decks = useMemo(() => data.decks.filter((d) => d.game === gameId), [data.decks, gameId]);
  const groups = data.groups.filter((g) => g.game === gameId);
  const disabled = new Set(scenario.disabledDeckIds);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<Tab>('missing');

  const setDecksEnabled = (ids: string[], on: boolean) => {
    const next = new Set(disabled);
    for (const id of ids) {
      if (on) next.delete(id);
      else next.add(id);
    }
    setScenario(gameId, { disabledDeckIds: [...next] });
  };

  const rows = useMemo(() => {
    const enabled = decks.filter((d) => !disabled.has(d.id));
    return computeBuyList({
      decks: enabled.map((d) => ({
        id: d.id,
        name: d.name,
        groupId: d.groupId,
        cards: deckCardTotals(d),
      })),
      mode: toBuildMode(scenario),
      owned: data.owned[gameId] ?? {},
      targets: data.targets[gameId] ?? {},
      rarityOrder: game.rarities.map((r) => r.code),
      defaultTarget: game.defaultTarget,
    });
  }, [
    decks,
    scenario.mode,
    scenario.n,
    scenario.disabledDeckIds,
    data.owned,
    data.targets,
    gameId,
  ]);

  const summary = summarize(rows);
  const shown = rows.filter((r) =>
    tab === 'missing'
      ? r.missing > 0
      : tab === 'upgrade'
        ? r.belowTarget > 0
        : r.missing === 0 && r.belowTarget === 0,
  );
  const stateOf = (list: Deck[]): 'all' | 'some' | 'none' => {
    const on = list.filter((d) => !disabled.has(d.id)).length;
    return on === 0 ? 'none' : on === list.length ? 'all' : 'some';
  };

  const deckRow = (d: Deck) => (
    <label key={d.id} className="row">
      <input
        type="checkbox"
        checked={!disabled.has(d.id)}
        onChange={(e) => setDecksEnabled([d.id], e.target.checked)}
      />{' '}
      {d.name}
    </label>
  );
  const treeGroups = [
    ...groups.map((g) => ({
      id: g.id,
      name: g.name,
      decks: decks.filter((d) => d.groupId === g.id),
    })),
    ...(groups.length
      ? [{ id: '__none', name: 'Ungrouped', decks: decks.filter((d) => !d.groupId) }]
      : []),
  ].filter((g) => g.decks.length > 0 || g.id !== '__none');

  const tooltip = (r: BuyRow) =>
    `Own below ${r.target}: ` +
    Object.entries(r.belowTargetDetail)
      .map(([c, n]) => `${n}× ${c}`)
      .join(', ') +
    ` → upgrade ${r.belowTarget} to ${r.target} or better`;

  return (
    <div className="page">
      <h1 style={{ marginBottom: 16 }}>Buy list</h1>
      <div className="split" style={{ gridTemplateColumns: '360px minmax(0, 1fr)' }}>
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="box" style={{ display: 'grid', gap: 8 }}>
            <h3>Build mode</h3>
            {(
              [
                ['all', 'All decks at once'],
                ['any', 'Any N decks at once'],
                ['perGroup', 'N decks per group at once'],
              ] as const
            ).map(([m, label]) => (
              <label key={m} className="row">
                <input
                  type="radio"
                  checked={scenario.mode === m}
                  onChange={() => setScenario(gameId, { mode: m })}
                />{' '}
                {label}
              </label>
            ))}
            {scenario.mode !== 'all' && (
              <label className="row">
                N ={' '}
                <input
                  type="number"
                  min={1}
                  value={scenario.n}
                  style={{ width: 70 }}
                  onChange={(e) =>
                    setScenario(gameId, { n: Math.max(1, Math.floor(Number(e.target.value)) || 1) })
                  }
                />
              </label>
            )}
            {scenario.mode === 'perGroup' && groups.length === 0 && (
              <span className="hint">No groups defined: all decks count as one group.</span>
            )}
          </div>
          <div className="box">
            <div className="row" style={{ marginBottom: 8 }}>
              <h3 className="grow">Decks to include</h3>
              <button
                onClick={() =>
                  setDecksEnabled(
                    decks.map((d) => d.id),
                    true,
                  )
                }
              >
                All
              </button>
              <button
                onClick={() =>
                  setDecksEnabled(
                    decks.map((d) => d.id),
                    false,
                  )
                }
              >
                None
              </button>
            </div>
            {decks.length === 0 && <p className="muted">No decks yet.</p>}
            {groups.length === 0 ? (
              <div style={{ display: 'grid', gap: 4 }}>{decks.map(deckRow)}</div>
            ) : (
              treeGroups.map((g) => (
                <div key={g.id} className="tree-group">
                  <div className="tree-head">
                    <TriCheck
                      state={g.decks.length ? stateOf(g.decks) : 'none'}
                      onChange={(on) =>
                        setDecksEnabled(
                          g.decks.map((d) => d.id),
                          on,
                        )
                      }
                    />
                    <b className="grow">{g.name}</b>
                    <span className="muted">
                      {g.decks.filter((d) => !disabled.has(d.id)).length}/{g.decks.length}
                    </span>
                    <button
                      className="ghost"
                      onClick={() => setOpen({ ...open, [g.id]: !open[g.id] })}
                      aria-label="Expand group"
                    >
                      {open[g.id] ? '▾' : '▸'}
                    </button>
                  </div>
                  {open[g.id] && <div className="tree-decks">{g.decks.map(deckRow)}</div>}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="box">
          <div style={{ marginBottom: 12 }}>
            <span className="stat">
              <b>{summary.missingCopies}</b>copies to buy ({summary.missingCards} cards)
            </span>
            <span className="stat">
              <b>{summary.upgradeCopies}</b>copies to upgrade ({summary.upgradeCards} cards)
            </span>
          </div>
          <div className="row" style={{ marginBottom: 8 }}>
            {(
              [
                ['missing', 'Missing'],
                ['upgrade', 'Upgrade'],
                ['complete', 'Complete'],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                className={`tab ${tab === t ? 'active' : ''}`}
                onClick={() => setTab(t)}
              >
                {label}
              </button>
            ))}
            <div className="grow" />
            <button
              onClick={() =>
                download(
                  'buy-list.csv',
                  toCsv(rows.filter((r) => r.missing > 0 || r.belowTarget > 0)),
                  'text/csv',
                )
              }
            >
              Export CSV
            </button>
          </div>
          {shown.length === 0 ? (
            <p className="muted">Nothing in this list.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th />
                  <th>Card</th>
                  <th>Need</th>
                  <th>Own</th>
                  <th>Missing</th>
                  <th>Target</th>
                  <th>Below target</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.cardId}>
                    <td>
                      <CardThumb card={index.byId.get(r.cardId)} />
                    </td>
                    <td>
                      <span className="tip">
                        {r.cardId}
                        <span className="tt">Used in: {r.usedIn.join(', ')}</span>
                      </span>
                    </td>
                    <td>{r.need}</td>
                    <td>{r.owned}</td>
                    <td>{r.missing > 0 ? <b className="error">{r.missing}</b> : '–'}</td>
                    <td>
                      <RarityBadge game={game} code={r.target} />
                    </td>
                    <td>
                      {r.belowTarget > 0 ? (
                        <span className="tip">
                          {r.belowTarget}
                          <span className="tt">{tooltip(r)}</span>
                        </span>
                      ) : (
                        '–'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
