import { memo, useMemo, useState } from 'react';
import { deckCoverId, validateDeck, sectionCount } from '../core/deck';
import { getGame } from '../games/registry';
import { fitToRuleset, rulesFor, type CardIndex, type ImportResult } from '../games/types';
import { forGame, groupDecks, type Deck, type Group } from '../store/model';
import { newId, useStore } from '../store/store';
import { GameShell } from './common';
import { confirmDelete, dialogs } from './dialog';
import { promptNewGroup } from './groups';
import { Dropdown } from './Dropdown';
import { DecksExportDialog } from './DecksExportDialog';
import { ImportDialog, type ImportChoice } from './ImportDialog';
import { download } from './download';
import { Openable } from './Openable';

const DeckTile = memo(function DeckTile({
  deck,
  gameId,
  index,
  groups,
}: {
  deck: Deck;
  gameId: string;
  index: CardIndex;
  groups: Group[];
}) {
  const game = getGame(gameId);
  const { navigate, deleteDeck, saveDeck } = useStore.getState();
  const rules = useMemo(() => rulesFor(game, deck.ruleset), [game, deck.ruleset]);
  const report = useMemo(
    () =>
      validateDeck(
        deck.sections,
        rules.sections,
        rules.copyLimit,
        rules.validate?.(deck.sections, index),
        index,
      ),
    [deck.sections, rules, index],
  );
  const first = useMemo(
    () => deckCoverId(deck.sections, deck.coverId, game, index, rules),
    [deck.sections, deck.coverId, game, index, rules],
  );
  const cover = first ? index.byId.get(first)?.imageUrl : undefined;
  const fmt = game.formats[0];

  return (
    <Openable
      className="deck-tile"
      aria-label={`Open ${deck.name}`}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/deck', deck.id)}
      onOpen={() => navigate({ name: 'builder', game: gameId, deckId: deck.id })}
    >
      <div className="cover" style={cover ? { backgroundImage: `url(${cover})` } : undefined} />
      <div className="body">
        <b>{deck.name}</b>
        <div className="row">
          <span className="muted">
            {rules.sections.map((s) => sectionCount(deck.sections, s.id)).join(' / ')}
          </span>
          <span
            className={report.valid ? 'badge-ok' : 'badge-bad'}
            title={[...Object.values(report.sectionIssues), ...report.ruleIssues].join('\n')}
          >
            {report.valid ? 'valid' : 'invalid'}
          </span>
          <div className="grow" />
          <span className="hint">{new Date(deck.updatedAt).toLocaleDateString()}</span>
        </div>
        <div className="row">
          <button
            className="primary"
            onClick={() => navigate({ name: 'builder', game: gameId, deckId: deck.id })}
          >
            Edit
          </button>
          <div className="grow" />
          <Dropdown label="⋯" align="right">
            {(close) => (
              <>
                <button
                  onClick={() => {
                    close();
                    saveDeck({
                      ...structuredClone(deck),
                      id: newId(),
                      name: `${deck.name} (copy)`,
                    });
                  }}
                >
                  Duplicate
                </button>
                {fmt && (
                  <button
                    onClick={() => {
                      close();
                      void download(
                        `${deck.name}.${fmt.extension}`,
                        fmt.export(deck.sections, index),
                      );
                    }}
                  >
                    Export {fmt.extension.toUpperCase()}
                  </button>
                )}
                <select
                  value={deck.groupId ?? ''}
                  onChange={(e) => {
                    close();
                    saveDeck({ ...deck, groupId: e.target.value || null });
                  }}
                  aria-label="Move to group"
                >
                  <option value="">No group</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <button
                  className="danger"
                  onClick={async () => {
                    close();
                    if (
                      await confirmDelete(
                        'Delete deck',
                        `Delete "${deck.name}"? This cannot be undone.`,
                      )
                    )
                      deleteDeck(deck.id);
                  }}
                >
                  Delete
                </button>
              </>
            )}
          </Dropdown>
        </div>
      </div>
    </Openable>
  );
});

function DeckGrid({
  decks,
  gameId,
  index,
  groups,
}: {
  decks: Deck[];
  gameId: string;
  index: CardIndex;
  groups: Group[];
}) {
  if (!decks.length) return <p className="muted">No decks here yet.</p>;
  return (
    <div className="deck-grid">
      {decks.map((d) => (
        <DeckTile key={d.id} deck={d} gameId={gameId} index={index} groups={groups} />
      ))}
    </div>
  );
}

export function Decks({ gameId }: { gameId: string }) {
  const game = getGame(gameId);
  const allDecks = useStore((s) => s.data.decks);
  const allGroups = useStore((s) => s.data.groups);
  const { navigate, renameGroup, deleteGroup, saveDeck, moveGroup, shiftGroup } =
    useStore.getState();
  const [over, setOver] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const groups = useMemo(() => forGame(allGroups, gameId), [allGroups, gameId]);
  const decks = useMemo(() => forGame(allDecks, gameId), [allDecks, gameId]);
  const buckets = useMemo(() => groupDecks(groups, decks), [groups, decks]);

  const drop = (e: React.DragEvent, groupId: string | null) => {
    e.preventDefault();
    setOver(null);
    const movedGroup = e.dataTransfer.getData('text/group');
    if (movedGroup) {
      if (groupId) moveGroup(movedGroup, groupId);
      return;
    }
    const deck = decks.find((d) => d.id === e.dataTransfer.getData('text/deck'));
    if (deck && deck.groupId !== groupId) saveDeck({ ...deck, groupId });
  };
  const target = (id: string | null) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(id ?? '__none');
    },
    onDragLeave: () => setOver(null),
    onDrop: (e: React.DragEvent) => drop(e, id),
  });

  return (
    <GameShell gameId={gameId} active="decks">
      {(cards) => {
        const index = cards.index;
        const onImport = async (result: ImportResult, choice: ImportChoice) => {
          setImporting(false);
          const game = getGame(gameId);
          const rules = rulesFor(game, choice.ruleset);
          const sections = fitToRuleset(result.sections, rules);
          saveDeck({
            id: newId(),
            game: gameId,
            name: choice.name || 'Imported deck',
            groupId: choice.groupId,
            ruleset: rules.id,
            coverId: deckCoverId(sections, undefined, game, index, rules),
            sections,
            updatedAt: Date.now(),
          });
          if (result.unknown.length) {
            await dialogs.alert({
              title: 'Imported with warnings',
              message: `${result.unknown.length} entries were not recognised and skipped:\n${result.unknown.slice(0, 8).join('\n')}`,
            });
          }
        };
        return (
          <div className="page">
            <div className="row" style={{ marginBottom: 20 }}>
              <div>
                <h1>Decks</h1>
                {groups.length > 0 && (
                  <div className="hint" style={{ marginTop: 4 }}>
                    Tip: drag a deck onto a group to move it, or a group by its ⋮⋮ handle to
                    reorder.
                  </div>
                )}
              </div>
              <div className="grow" />
              <button onClick={() => setImporting(true)}>Import…</button>
              <button onClick={() => setExporting(true)}>Export…</button>
              <button onClick={() => void promptNewGroup(gameId)}>+ New group</button>
              <button
                className="primary"
                onClick={() => navigate({ name: 'builder', game: gameId, deckId: null })}
              >
                + New deck
              </button>
            </div>
            {groups.length === 0 ? (
              <DeckGrid decks={decks} gameId={gameId} index={index} groups={groups} />
            ) : (
              <>
                {buckets.map(({ group: g, decks: bucketDecks }) =>
                  g ? (
                    <div
                      key={g.id}
                      className={`group-panel ${over === g.id ? 'over' : ''}`}
                      {...target(g.id)}
                    >
                      <div className="group-head">
                        <span
                          className="drag-handle"
                          draggable
                          title="Drag to move the group"
                          aria-hidden="true"
                          onDragStart={(e) => e.dataTransfer.setData('text/group', g.id)}
                        >
                          ⋮⋮
                        </span>
                        <h2>{g.name}</h2>
                        <span className="muted">{bucketDecks.length} decks</span>
                        <div className="grow" />
                        <button
                          className="ghost"
                          aria-label={`Move ${g.name} up`}
                          disabled={groups[0]?.id === g.id}
                          onClick={() => shiftGroup(g.id, -1)}
                        >
                          ▲
                        </button>
                        <button
                          className="ghost"
                          aria-label={`Move ${g.name} down`}
                          disabled={groups.at(-1)?.id === g.id}
                          onClick={() => shiftGroup(g.id, 1)}
                        >
                          ▼
                        </button>
                        <button
                          className="ghost"
                          onClick={async () => {
                            const n = await dialogs.prompt({
                              title: 'Rename group',
                              label: 'Group name',
                              defaultValue: g.name,
                              confirmLabel: 'Rename',
                            });
                            if (n) renameGroup(g.id, n);
                          }}
                        >
                          Rename
                        </button>
                        <button
                          className="ghost danger"
                          onClick={async () => {
                            if (
                              await confirmDelete(
                                'Delete group',
                                `Delete group "${g.name}"? Its decks are kept and become ungrouped.`,
                              )
                            )
                              deleteGroup(g.id);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                      <DeckGrid decks={bucketDecks} gameId={gameId} index={index} groups={groups} />
                    </div>
                  ) : (
                    <div
                      key="__none"
                      className={`group-panel ${over === '__none' ? 'over' : ''}`}
                      style={{ borderLeftColor: 'var(--muted)' }}
                      {...target(null)}
                    >
                      <div className="group-head">
                        <h2>Ungrouped</h2>
                      </div>
                      <DeckGrid decks={bucketDecks} gameId={gameId} index={index} groups={groups} />
                    </div>
                  ),
                )}
              </>
            )}
            {exporting && (
              <DecksExportDialog
                game={game}
                index={index}
                decks={decks}
                groups={groups}
                onClose={() => setExporting(false)}
              />
            )}
            {importing && (
              <ImportDialog
                game={game}
                index={index}
                onClose={() => setImporting(false)}
                onImport={(r, c) => void onImport(r, c)}
              />
            )}
          </div>
        );
      }}
    </GameShell>
  );
}
