import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buyListCsvName,
  computeBuyList,
  computeSurplusList,
  rowsOfTab,
  summarize,
  surplusToCsv,
  toCsv,
  type BuyTab,
} from '../core/buylist';
import { cardTotals } from '../core/deck';
import { groupCount, hasOwnCount, plannedDecks, withGroupCount } from '../core/needs';
import { searchRows } from '../games/search';
import { getGame } from '../games/registry';
import { compareText } from '../core/sort';
import { hasRarities, labelOf, rarityOrder } from '../games/types';
import { forGame, groupDecks, toBuildMode, type Deck } from '../store/model';
import { selectScenario, useStore, type CardsState } from '../store/store';
import { CardThumb, GameShell, RarityBadge } from './common';
import { download } from './download';
import { OpenIcon } from './icons';
import { Pager } from './Pager';
import { pageCountOf } from './pagination';
import { SettingsBox, usePageSize, useRowScaleStyle } from './SettingsBox';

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

const NONE = {};

export function BuyListInner({ gameId, cardsState }: { gameId: string; cardsState: CardsState }) {
  const game = getGame(gameId);
  const rarities = hasRarities(game);
  const { cards, index } = cardsState;
  const allDecks = useStore((s) => s.data.decks);
  const allGroups = useStore((s) => s.data.groups);
  const owned = useStore((s) => s.data.owned[gameId]) ?? NONE;
  const targets = useStore((s) => s.data.targets[gameId]) ?? NONE;
  const scenario = useStore((s) => selectScenario(s.data, gameId));
  const { setScenario, openInCollection } = useStore.getState();
  const decks = useMemo(() => forGame(allDecks, gameId), [allDecks, gameId]);
  const groups = useMemo(() => forGame(allGroups, gameId), [allGroups, gameId]);
  const disabled = useMemo(() => new Set(scenario.disabledDeckIds), [scenario.disabledDeckIds]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<BuyTab>('missing');
  const [query, setQuery] = useState('');
  const rowScale = useRowScaleStyle('buylist');
  const pageSize = usePageSize('buylist');
  const [page, setPage] = useState(0);

  const setDecksEnabled = (ids: string[], on: boolean) => {
    const next = new Set(disabled);
    for (const id of ids) {
      if (on) next.delete(id);
      else next.add(id);
    }
    setScenario(gameId, { disabledDeckIds: [...next] });
  };

  const order = useMemo(() => rarityOrder(game), [game]);
  const { rows, surplusRows } = useMemo(() => {
    const enabled = decks.filter((d) => !disabled.has(d.id));
    const input = {
      decks: enabled.map((d) => ({
        id: d.id,
        name: d.name,
        groupId: d.groupId,
        cards: Object.fromEntries(cardTotals(d.sections)),
      })),
      mode: toBuildMode(scenario),
      owned,
      targets,
      rarityOrder: order,
      defaultTarget: game.defaultTarget,
    };
    // Sorted by what the screen shows: the name and variant, not the card id.
    const byLabel = (a: { cardId: string }, b: { cardId: string }) =>
      compareText(labelOf(index, a.cardId), labelOf(index, b.cardId));
    return {
      rows: computeBuyList(input).sort(byLabel),
      surplusRows: computeSurplusList(input).sort(byLabel),
    };
  }, [decks, scenario, disabled, owned, targets, game, order, index]);

  const summary = useMemo(() => summarize(rows), [rows]);
  const shown = useMemo(
    () => (tab === 'surplus' ? [] : searchRows(cards, rowsOfTab(rows, tab), query)),
    [cards, rows, tab, query],
  );
  const shownSurplus = useMemo(
    () => (tab === 'surplus' ? searchRows(cards, surplusRows, query) : []),
    [cards, surplusRows, tab, query],
  );
  const total = tab === 'surplus' ? shownSurplus.length : shown.length;
  const pageCount = pageCountOf(total, pageSize);
  const currentPage = Math.min(page, pageCount - 1);
  const pageRows = <T,>(list: T[]) =>
    list.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  // Another tab, search, scenario or page size starts again from the first page.
  useEffect(() => {
    setPage(0);
  }, [tab, query, scenario, pageSize]);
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
  const setGroupCount = (groupId: string, count: number | undefined) => {
    setScenario(gameId, {
      groupCounts: withGroupCount(scenario.groupCounts, scenario.n, groupId, count),
    });
  };
  const enabledPerGroup = new Map<string | null, number>();
  for (const d of decks) {
    if (!disabled.has(d.id)) {
      const key = groups.length ? d.groupId : null;
      enabledPerGroup.set(key, (enabledPerGroup.get(key) ?? 0) + 1);
    }
  }
  const treeGroups = groupDecks(groups, decks)
    .filter((b) => b.group || b.decks.length > 0)
    .map((b) => ({
      id: b.group?.id ?? '__none',
      name: b.group?.name ?? 'Ungrouped',
      decks: b.decks,
    }));

  const rarityCounts = (counts: Record<string, number>) =>
    order
      .filter((c) => counts[c])
      .map((c) => (
        <span key={c} className="row">
          <RarityBadge game={game} code={c} /> ×{counts[c]}
        </span>
      ));

  const openButton = (cardId: string) => (
    <td className="narrow">
      <button
        className="ghost"
        aria-label={`Open ${labelOf(index, cardId)} in the collection`}
        title="Open in collection"
        onClick={() => openInCollection(gameId, cardId)}
      >
        <OpenIcon />
      </button>
    </td>
  );

  const named = <T extends { cardId: string }>(r: T): T => ({
    ...r,
    cardId: index.byId.get(r.cardId)?.name ?? r.cardId,
  });

  return (
    <div className="page wide">
      <h1 style={{ marginBottom: 16 }}>Buy List</h1>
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
            {scenario.mode === 'perGroup' && groups.length > 0 && (
              <span className="hint">
                {plannedDecks(enabledPerGroup, scenario.n, scenario.groupCounts)} decks in total. N
                applies to every group; set a number next to a group below to override it (0 skips
                the group).
              </span>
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
                    {scenario.mode === 'perGroup' && (
                      <>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={groupCount(scenario.n, scenario.groupCounts, g.id)}
                          style={{ width: 56 }}
                          aria-label={`Decks to build in ${g.name}`}
                          title="Decks to build in this group"
                          onChange={(e) => {
                            const value = e.target.valueAsNumber;
                            if (Number.isInteger(value) && value >= 0) setGroupCount(g.id, value);
                          }}
                        />
                        <button
                          className="ghost"
                          aria-label={`Use N for ${g.name}`}
                          title="Use the global N"
                          disabled={!hasOwnCount(scenario.n, scenario.groupCounts, g.id)}
                          onClick={() => setGroupCount(g.id, undefined)}
                        >
                          ↺
                        </button>
                      </>
                    )}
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
          <SettingsBox screen="buylist" />
        </div>

        <div className="box">
          <div style={{ marginBottom: 12 }}>
            <span className="stat">
              <b>{summary.neededCopies}</b>copies needed
            </span>
            <span className="stat">
              <b>{summary.missingCopies}</b>copies to buy ({summary.missingCards} cards)
            </span>
            {rarities && (
              <span className="stat">
                <b>{summary.upgradeCopies}</b>copies to upgrade ({summary.upgradeCards} cards)
              </span>
            )}
          </div>
          <div className="row" style={{ marginBottom: 8 }}>
            {(
              [
                ['missing', 'Missing'],
                ...(rarities ? [['upgrade', 'Upgrade'] as const] : []),
                ['complete', 'Complete'],
                ['surplus', 'Surplus'],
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
                void download(
                  buyListCsvName(tab),
                  tab === 'surplus'
                    ? surplusToCsv(surplusRows.map(named), order, rarities)
                    : toCsv(rowsOfTab(rows, tab).map(named), rarities),
                  'text/csv',
                )
              }
            >
              Export CSV
            </button>
          </div>
          <div className="row" style={{ marginBottom: 8 }}>
            <input
              className="grow"
              type="search"
              placeholder="Search this list…"
              aria-label="Search this list"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && <button onClick={() => setQuery('')}>Clear</button>}
          </div>
          {shown.length + shownSurplus.length === 0 ? (
            <p className="muted">{query.trim() ? 'No card matches.' : 'Nothing in this list.'}</p>
          ) : tab === 'surplus' ? (
            <table className="rows-scaled" style={rowScale}>
              <thead>
                <tr>
                  <th />
                  <th>Card</th>
                  <th>Need</th>
                  <th>Own</th>
                  <th>{rarities ? 'To sell' : 'Surplus'}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pageRows(shownSurplus).map((r) => (
                  <tr key={r.cardId}>
                    <td>
                      <CardThumb card={index.byId.get(r.cardId)} />
                    </td>
                    <td>{labelOf(index, r.cardId)}</td>
                    <td>{r.need}</td>
                    <td>{r.owned}</td>
                    <td>{rarities ? rarityCounts(r.byRarity) : <b>{r.surplus}</b>}</td>
                    {openButton(r.cardId)}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="rows-scaled" style={rowScale}>
              <thead>
                <tr>
                  <th />
                  <th>Card</th>
                  <th>Need</th>
                  <th>Own</th>
                  <th>Missing</th>
                  {rarities && (
                    <>
                      <th>Target</th>
                      <th>Below target</th>
                    </>
                  )}
                  <th />
                </tr>
              </thead>
              <tbody>
                {pageRows(shown).map((r) => (
                  <tr key={r.cardId}>
                    <td>
                      <CardThumb card={index.byId.get(r.cardId)} />
                    </td>
                    <td>
                      <span className="tip">
                        {labelOf(index, r.cardId)}
                        <span className="tt">
                          <span>Used in:</span>
                          {r.usedIn.map((name, i) => (
                            <span key={i}>- {name}</span>
                          ))}
                        </span>
                      </span>
                    </td>
                    <td>{r.need}</td>
                    <td>{r.owned}</td>
                    <td>{r.missing > 0 ? <b className="error">{r.missing}</b> : '–'}</td>
                    {rarities && (
                      <>
                        <td>
                          <RarityBadge game={game} code={r.target} />
                        </td>
                        <td>{r.belowTarget > 0 ? rarityCounts(r.belowTargetDetail) : '–'}</td>
                      </>
                    )}
                    {openButton(r.cardId)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager page={currentPage} pageCount={pageCount} onChange={setPage} />
        </div>
      </div>
    </div>
  );
}
