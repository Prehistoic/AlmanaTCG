import { useState } from 'react';
import { validateDeck, sectionCount } from '../core/deck';
import { getGame } from '../games/registry';
import { buildIndex, type CardIndex, type ImportResult } from '../games/types';
import type { Deck } from '../store/model';
import { newId, useStore } from '../store/store';
import { GameShell } from './common';
import { dialogs } from './dialog';
import { Dropdown } from './Dropdown';
import { ImportDialog } from './ImportDialog';
import { download } from './download';

function DeckTile({ deck, gameId, index }: { deck: Deck; gameId: string; index: CardIndex }) {
  const game = getGame(gameId);
  const { navigate, deleteDeck, saveDeck } = useStore.getState();
  const groups = useStore((s) => s.data.groups).filter((g) => g.game === gameId);
  const report = validateDeck(deck.sections, game.sections, game.copyLimit);
  const first = Object.keys(deck.sections.main ?? deck.sections[game.sections[0]?.id] ?? {})[0];
  const cover = first ? index.byId.get(first)?.imageUrl : undefined;
  const fmt = game.formats[0];

  return (
    <div
      className="deck-tile"
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/deck', deck.id)}
    >
      <div className="cover" style={cover ? { backgroundImage: `url(${cover})` } : undefined} />
      <div className="body">
        <b>{deck.name}</b>
        <div className="row">
          <span className="muted">
            {game.sections.map((s) => sectionCount(deck.sections, s.id)).join(' / ')}
          </span>
          <span
            className={report.valid ? 'badge-ok' : 'badge-bad'}
            title={Object.values(report.sectionIssues).join('\n')}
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
                      download(`${deck.name}.${fmt.extension}`, fmt.export(deck.sections, index));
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
                      await dialogs.confirm({
                        title: 'Delete deck',
                        message: `Delete "${deck.name}"? This cannot be undone.`,
                        confirmLabel: 'Delete',
                        danger: true,
                      })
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
    </div>
  );
}

function DeckGrid({ decks, gameId, index }: { decks: Deck[]; gameId: string; index: CardIndex }) {
  if (!decks.length) return <p className="muted">No decks here yet.</p>;
  return (
    <div className="deck-grid">
      {decks.map((d) => (
        <DeckTile key={d.id} deck={d} gameId={gameId} index={index} />
      ))}
    </div>
  );
}

export function Decks({ gameId }: { gameId: string }) {
  const game = getGame(gameId);
  const data = useStore((s) => s.data);
  const { navigate, addGroup, renameGroup, deleteGroup, saveDeck } = useStore.getState();
  const [over, setOver] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const groups = data.groups.filter((g) => g.game === gameId);
  const decks = data.decks.filter((d) => d.game === gameId);

  const drop = (e: React.DragEvent, groupId: string | null) => {
    e.preventDefault();
    setOver(null);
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
        const index = cards.index.byId.size ? cards.index : buildIndex(cards.cards);
        const onImport = async (result: ImportResult, suggestedName?: string) => {
          setImporting(false);
          saveDeck({
            id: newId(),
            game: gameId,
            name: suggestedName || 'Imported deck',
            groupId: null,
            sections: result.sections,
            updatedAt: Date.now(),
          });
          if (result.unknown.length) {
            await dialogs.alert({
              title: 'Imported with warnings',
              message: `${result.unknown.length} entries were not recognised and skipped:\n${result.unknown.slice(0, 8).join('\n')}`,
            });
          }
        };
        const newGroup = async () => {
          const name = await dialogs.prompt({ title: 'New group', label: 'Group name' });
          if (name) addGroup(gameId, name);
        };
        return (
          <div className="page">
            <div className="row" style={{ marginBottom: 20 }}>
              <div>
                <h1>Decks</h1>
                {groups.length > 0 && (
                  <div className="hint" style={{ marginTop: 4 }}>
                    Tip: drag a deck onto a group to move it.
                  </div>
                )}
              </div>
              <div className="grow" />
              <button onClick={() => setImporting(true)}>Import…</button>
              <button onClick={() => void newGroup()}>+ New group</button>
              <button
                className="primary"
                onClick={() => navigate({ name: 'builder', game: gameId, deckId: null })}
              >
                + New deck
              </button>
            </div>
            {groups.length === 0 ? (
              <DeckGrid decks={decks} gameId={gameId} index={index} />
            ) : (
              <>
                {groups.map((g) => (
                  <div
                    key={g.id}
                    className={`group-panel ${over === g.id ? 'over' : ''}`}
                    {...target(g.id)}
                  >
                    <div className="group-head">
                      <h2>{g.name}</h2>
                      <span className="muted">
                        {decks.filter((d) => d.groupId === g.id).length} decks
                      </span>
                      <div className="grow" />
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
                            await dialogs.confirm({
                              title: 'Delete group',
                              message: `Delete group "${g.name}"? Its decks are kept and become ungrouped.`,
                              confirmLabel: 'Delete',
                              danger: true,
                            })
                          )
                            deleteGroup(g.id);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                    <DeckGrid
                      decks={decks.filter((d) => d.groupId === g.id)}
                      gameId={gameId}
                      index={index}
                    />
                  </div>
                ))}
                <div
                  className={`group-panel ${over === '__none' ? 'over' : ''}`}
                  style={{ borderLeftColor: 'var(--muted)' }}
                  {...target(null)}
                >
                  <div className="group-head">
                    <h2>Ungrouped</h2>
                  </div>
                  <DeckGrid decks={decks.filter((d) => !d.groupId)} gameId={gameId} index={index} />
                </div>
              </>
            )}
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
      }}
    </GameShell>
  );
}
