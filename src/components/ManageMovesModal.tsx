import React, { useState } from 'react';
import { PokemonInstance } from '../types';
import { MOVES, Move, getMoveEffectBadges } from '../data/moves';
import { POKEMON_DB } from '../data/pokemon';
import { getTypeColor } from '../utils/colors';

interface Props {
  pokemon: PokemonInstance;
  onClose: () => void;
  onSave: (moves: string[]) => void;
}

const getCategoryBadge = (cat: Move['category']) => {
  if (cat === 'physical') {
    return { label: '⚔️ Físico', cls: 'text-orange-300 bg-orange-950/80 border-orange-500/40' };
  }
  if (cat === 'special') {
    return { label: '✨ Especial', cls: 'text-sky-300 bg-sky-950/80 border-sky-500/40' };
  }
  return { label: '💫 Status', cls: 'text-fuchsia-300 bg-fuchsia-950/80 border-fuchsia-500/40' };
};

export const ManageMovesModal: React.FC<Props> = ({ pokemon, onClose, onSave }) => {
  const [currentMoves, setCurrentMoves] = useState<string[]>(pokemon.moves || []);
  const base = POKEMON_DB[pokemon.pokemonId];
  const allAvailableMoves = Array.from(
    new Set([
      'tackle',
      'scratch',
      ...(pokemon.moves || []),
      ...(base.learnset ? base.learnset.filter(l => l.level <= pokemon.level).map(l => l.moveId) : [])
    ])
  ).filter(m => !!MOVES[m]);

  const handleAdd = (moveId: string) => {
    if (currentMoves.length < 4 && !currentMoves.includes(moveId)) {
      setCurrentMoves([...currentMoves, moveId]);
    }
  };

  const handleRemove = (moveId: string) => {
    if (currentMoves.length <= 1) return;
    setCurrentMoves(currentMoves.filter(m => m !== moveId));
  };

  const handleMoveUp = (index: number) => {
    if (index > 0) {
      const newMoves = [...currentMoves];
      [newMoves[index - 1], newMoves[index]] = [newMoves[index], newMoves[index - 1]];
      setCurrentMoves(newMoves);
    }
  };

  const handleMoveDown = (index: number) => {
    if (index < currentMoves.length - 1) {
      const newMoves = [...currentMoves];
      [newMoves[index + 1], newMoves[index]] = [newMoves[index], newMoves[index + 1]];
      setCurrentMoves(newMoves);
    }
  };

  const scoreMove = (moveId: string) => {
    const move = MOVES[moveId];
    if (!move) return 0;
    const isStab = base.types.includes(move.type);
    const hitAvg = move.hits ? (move.hits[0] + move.hits[1]) / 2 : 1;
    let score = move.power * hitAvg * (isStab ? 1.5 : 1) * (move.accuracy / 100);
    if (move.drainPct) score += 20;
    if (move.priority && move.priority > 0) score += 10;
    if (move.critStage && move.critStage > 0) score += 12;
    if (move.statusEffect) score += move.statusEffect.chance * 25;
    if (move.statChange) score += move.statChange.chance * 28;
    if (move.category === 'status') score += 38;
    return score;
  };

  const handleOptimize = () => {
    const sorted = [...allAvailableMoves].sort((a, b) => scoreMove(b) - scoreMove(a)).slice(0, 4);
    setCurrentMoves(sorted);
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-[#18181b] border-2 border-zinc-700 rounded-xl w-full max-w-xl flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center px-4 py-3 border-b border-zinc-800 bg-zinc-900">
          <div>
            <h2 className="text-white font-black text-base sm:text-lg tracking-tight">Gerenciar Golpes</h2>
            <p className="text-[11px] font-mono text-zinc-400">
              {pokemon.name} — Nv. {pokemon.level} ({base.types.join(' / ')})
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 transition cursor-pointer font-bold"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-4 flex flex-col gap-5 max-h-[72vh] overflow-y-auto custom-scrollbar">
          {/* Equipped Moves */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <span className="text-[11px] font-black text-zinc-300 uppercase tracking-wider">
                Golpes Equipados ({currentMoves.length}/4)
              </span>
              <span className="text-[10px] font-mono text-zinc-500">Mínimo 1 golpe</span>
            </div>

            {currentMoves.length === 0 && (
              <div className="text-sm text-zinc-500 italic p-3 bg-zinc-900 rounded-lg border border-zinc-800">
                Nenhum golpe equipado
              </div>
            )}

            {currentMoves.map((moveId, idx) => {
              const move = MOVES[moveId];
              if (!move) return null;
              const cat = getCategoryBadge(move.category);
              const badges = getMoveEffectBadges(move);
              const isStab = base.types.includes(move.type);

              return (
                <div
                  key={moveId}
                  className="p-2.5 rounded-lg border border-zinc-700/80 bg-zinc-900/90 flex flex-col gap-1.5"
                >
                  <div className="flex justify-between items-center gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <span
                        className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded text-white ${getTypeColor(move.type)}`}
                      >
                        {move.type}
                      </span>
                      <span className="font-black text-white text-sm truncate">{move.name}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${cat.cls}`}>
                        {cat.label}
                      </span>
                      {isStab && move.power > 0 && (
                        <span className="text-[9px] font-mono font-black px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          STAB
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleMoveUp(idx)}
                        disabled={idx === 0}
                        className="bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-white px-2 py-1 rounded text-xs cursor-pointer"
                        title="Mover para cima"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() => handleMoveDown(idx)}
                        disabled={idx === currentMoves.length - 1}
                        className="bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-white px-2 py-1 rounded text-xs cursor-pointer"
                        title="Mover para baixo"
                      >
                        ↓
                      </button>
                      <button
                        onClick={() => handleRemove(moveId)}
                        disabled={currentMoves.length <= 1}
                        className="bg-zinc-800 hover:bg-red-900/70 disabled:opacity-30 text-white px-2 py-1 rounded text-xs ml-0.5 cursor-pointer"
                        title="Desequipar golpe"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                    <span>{move.desc}</span>
                    <span className="shrink-0 text-zinc-300 font-bold">
                      POD {move.power || '—'} · PREC {move.accuracy}% · PP {move.pp}
                    </span>
                  </div>
                  {badges.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {badges.map((b, bi) => (
                        <span
                          key={bi}
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${b.colorClass}`}
                        >
                          {b.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Available Moves */}
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-black text-zinc-300 uppercase tracking-wider">
              Golpes Aprendidos ({allAvailableMoves.length})
            </span>

            {allAvailableMoves.map(moveId => {
              const move = MOVES[moveId];
              if (!move) return null;
              const isEquipped = currentMoves.includes(moveId);
              const cat = getCategoryBadge(move.category);
              const badges = getMoveEffectBadges(move);
              const isStab = base.types.includes(move.type);

              return (
                <div
                  key={moveId}
                  onClick={() => !isEquipped && currentMoves.length < 4 && handleAdd(moveId)}
                  className={`p-2.5 rounded-lg border transition flex flex-col gap-1 ${
                    isEquipped
                      ? 'border-zinc-800 opacity-55 bg-zinc-950/60'
                      : currentMoves.length >= 4
                      ? 'border-zinc-800 bg-zinc-900/50 cursor-not-allowed opacity-75'
                      : 'border-zinc-700/70 bg-zinc-900/70 hover:bg-zinc-800/90 hover:border-zinc-500 cursor-pointer'
                  }`}
                >
                  <div className="flex justify-between items-center gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <span
                        className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded text-white ${getTypeColor(move.type)}`}
                      >
                        {move.type}
                      </span>
                      <span className="font-bold text-zinc-100 text-sm">{move.name}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${cat.cls}`}>
                        {cat.label}
                      </span>
                      {isStab && move.power > 0 && (
                        <span className="text-[9px] font-mono font-black px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          STAB
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-[11px] font-mono text-zinc-300">
                        POD {move.power || '—'} · {move.accuracy}%
                      </span>
                      {isEquipped ? (
                        <span className="text-emerald-400 font-black text-sm">✓</span>
                      ) : (
                        <span className="text-cyan-400 font-black text-sm">+</span>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-snug">{move.desc}</p>
                  {badges.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {badges.map((b, bi) => (
                        <span
                          key={bi}
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${b.colorClass}`}
                        >
                          {b.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center px-4 py-3 border-t border-zinc-800 bg-zinc-900">
          <div className="flex gap-3 items-center">
            <button
              onClick={handleOptimize}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
            >
              ⚡ Otimizar Golpes
            </button>
            <button
              onClick={() => setCurrentMoves(pokemon.moves || [])}
              className="text-zinc-400 hover:text-zinc-200 text-xs font-bold transition cursor-pointer"
            >
              Resetar
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-bold text-zinc-400 hover:text-white transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={() => onSave(currentMoves)}
              disabled={currentMoves.length === 0}
              className="px-4 py-1.5 text-xs bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 font-black rounded-lg transition cursor-pointer"
            >
              Salvar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
