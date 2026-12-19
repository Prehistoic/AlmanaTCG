import { useRef, useState } from 'react';
import { validateDeck, sectionCount } from '../core/deck';
import { getGame } from '../games/registry';
import { buildIndex, type CardIndex } from '../games/types';
import type { Deck } from '../store/model';
import { newId, useStore } from '../store/store';
import { GameShell } from './common';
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
    <div className="deck-tile" draggable onDragStart={(e) => e.dataTransfer.setData('text/deck', deck.id)}>
      <div className="cover" style={cover ? { backgroundImage: `url(${cover})` } : undefined} />
      <div className="body">
        <b>{deck.name}</b>
        <div className="row">
          <span className="muted">{game.sections.map((s) => sectionCount(deck.sections, s.id)).join(' / ')}</span>
          <span className={report.valid ? 'badge-ok' : 'badge-bad'} title={Object.values(report.sectionIssues).join('\n')}>
            {report.valid ? 'valid' : 'invalid'}
          </span>
          <div className="grow" />
          <span className="hint">{new Date(deck.updatedAt).toLocaleDateString()}</span>
        </div>
        <div className="row">
          <button className="primary" onClick={() => navigate({ name: 'builder', game: gameId, deckId: deck.id })}>Edit</button>
          <div className="grow" />
          <details className="menu">
            <summary>⋯</summary>
            <div className="pop">
              <button onClick={() => saveDeck({ ...structuredClone(deck), id: newId(), name: `${deck.name} (copy)` })}>Duplicate</button>
              {fmt && (
                <button onClick={() => download(`${deck.name}.${fmt.extension}`, fmt.export(deck.sections, index))}>
                  Export {fmt.extension.toUpperCase()}
                </button>
              )}
              <select
                value={deck.groupId ?? ''}
                onChange={(e) => saveDeck({ ...deck, groupId: e.target.value || null })}
                aria-label="Move to group"
              >
                <option value="">No group</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
              <button className="danger" onClick={() => confirm(`Delete "${deck.name}"?`) && deleteDeck(deck.id)}>Delete</button>
            </div>
          </details>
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
  const fileRef = useRef<HTMLInputElement>(null);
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
        const importFile = async (file: File) => {
          const ext = file.name.split('.').pop()?.toLowerCase();
          const fmt = game.formats.find((f) => f.extension === ext) ?? game.formats[game.formats.length - 1];
          const result = fmt.import(await file.text(), index);
          if (!Object.keys(result.sections).length) return alert('No cards could be imported from this file.');
          if (result.unknown.length) alert(`Imported with ${result.unknown.length} unknown entries:\n${result.unknown.slice(0, 10).join('\n')}`);
          const deck: Deck = { id: newId(), game: gameId, name: file.name.replace(/\.[^.]+$/, ''), groupId: null, sections: result.sections, updatedAt: Date.now() };
          saveDeck(deck);
        };
        return (
          <div className="page">
            <div className="row" style={{ marginBottom: 20 }}>
              <h1>Decks</h1>
              <div className="grow" />
              <button onClick={() => fileRef.current?.click()}>Import…</button>
              <input ref={fileRef} type="file" accept=".ydk,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
              <button onClick={() => { const n = prompt('Group name (e.g. "2025", "Edison format")'); if (n?.trim()) addGroup(gameId, n.trim()); }}>+ New group</button>
              <button className="primary" onClick={() => navigate({ name: 'builder', game: gameId, deckId: null })}>+ New deck</button>
            </div>
            {groups.length === 0 ? (
              <DeckGrid decks={decks} gameId={gameId} index={index} />
            ) : (
              <>
                {groups.map((g) => (
                  <div key={g.id} className={`group-panel ${over === g.id ? 'over' : ''}`} {...target(g.id)}>
                    <div className="group-head">
                      <h2>{g.name}</h2>
                      <span className="muted">{decks.filter((d) => d.groupId === g.id).length} decks</span>
                      <div className="grow" />
                      <button className="ghost" onClick={() => { const n = prompt('Rename group', g.name); if (n?.trim()) renameGroup(g.id, n.trim()); }}>Rename</button>
                      <button className="ghost danger" onClick={() => confirm(`Delete group "${g.name}"? Its decks are kept.`) && deleteGroup(g.id)}>Delete</button>
                    </div>
                    <DeckGrid decks={decks.filter((d) => d.groupId === g.id)} gameId={gameId} index={index} />
                  </div>
                ))}
                <div className={`group-panel ${over === '__none' ? 'over' : ''}`} style={{ borderLeftColor: 'var(--muted)' }} {...target(null)}>
                  <div className="group-head"><h2>Ungrouped</h2></div>
                  <DeckGrid decks={decks.filter((d) => !d.groupId)} gameId={gameId} index={index} />
                </div>
              </>
            )}
            <p className="hint" style={{ marginTop: 12 }}>Tip: drag a deck onto a group to move it.</p>
          </div>
        );
      }}
    </GameShell>
  );
}
