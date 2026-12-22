import React, { useState } from 'react';
import { useGameContext } from '../store/GameContext';
import { ScrollText, Trash2 } from 'lucide-react';

type LogFilter = 'ALL' | 'CATCH' | 'SPECIAL' | 'COMBAT';

export const CombatLog: React.FC = () => {
  const { state, dispatch } = useGameContext();
  const [filter, setFilter] = useState<LogFilter>('ALL');

  const handleClear = () => {
    dispatch(prev => ({ ...prev, logs: ['Registro de batalha limpo.'] }));
  };

  const filteredLogs = state.logs.filter(log => {
    if (filter === 'ALL') return true;
    const isCatchRelated =
      log.includes('Gotcha') ||
      log.includes('Capturado') ||
      log.includes('escapou') ||
      log.includes('Filtro de Captura') ||
      log.includes('broke free');
    const isSpecial =
      log.includes('★') ||
      log.includes('✨') ||
      log.includes('SHINY') ||
      log.includes('MASTER BALL') ||
      log.includes('Badge') ||
      log.includes('evoluiu') ||
      log.includes('evolved');

    if (filter === 'CATCH') return isCatchRelated;
    if (filter === 'SPECIAL') return isSpecial;
    if (filter === 'COMBAT') return !isCatchRelated;
    return true;
  });

  return (
    <div className="flex flex-col h-full bg-zinc-950/80 rounded-xl border border-zinc-800 overflow-hidden shadow-xl">
      <div className="p-2 sm:p-2.5 bg-zinc-900 border-b border-zinc-800 flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ScrollText size={15} className="text-purple-400" />
            <span className="font-bold text-xs sm:text-sm text-zinc-100 uppercase tracking-wider">
              Registro de Batalha & Capturas
            </span>
          </div>
          <button
            onClick={handleClear}
            className="text-[10px] text-zinc-400 hover:text-zinc-200 flex items-center gap-1 transition cursor-pointer px-2 py-0.5 rounded bg-zinc-800/80 hover:bg-zinc-800"
            title="Limpar logs"
          >
            <Trash2 size={11} />
            <span>Limpar</span>
          </button>
        </div>

        {/* Log Category Filter Tabs */}
        <div className="flex items-center gap-1 flex-wrap">
          <button
            onClick={() => setFilter('ALL')}
            className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
              filter === 'ALL' ? 'bg-purple-600 text-white' : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Todos ({state.logs.length})
          </button>
          <button
            onClick={() => setFilter('CATCH')}
            className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
              filter === 'CATCH' ? 'bg-emerald-600 text-white' : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            🎯 Capturas
          </button>
          <button
            onClick={() => setFilter('SPECIAL')}
            className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
              filter === 'SPECIAL' ? 'bg-amber-500 text-black' : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            ✨ Eventos & Drops
          </button>
          <button
            onClick={() => setFilter('COMBAT')}
            className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
              filter === 'COMBAT' ? 'bg-blue-600 text-white' : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            ⚔️ Combate
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 sm:p-3 space-y-1.5 font-mono text-[11px]">
        {filteredLogs.length === 0 ? (
          <div className="text-center py-6 text-zinc-500 text-xs italic">
            Nenhum registro nesta categoria ainda.
          </div>
        ) : (
          filteredLogs.map((log, idx) => {
            const isCritical = log.includes('CRÍTICO') || log.includes('critical');
            const isSuperEffective = log.includes('SUPER EFETIVO') || log.includes('super effective');
            const isFainted = log.includes('fainted') || log.includes('desmai');
            const isCaught = log.includes('Gotcha') || log.includes('Capturado');
            const isEscape = log.includes('escapou') || log.includes('broke free');
            const isBadge = log.includes('★') || log.includes('MASTER BALL') || log.includes('SHINY');
            const isHeal = log.includes('Centro Pokémon') || log.includes('recuperad') || log.includes('Poção');

            const colorClass = isCaught
              ? 'text-emerald-300 font-bold bg-emerald-950/40 border-l-2 border-emerald-400 pl-2 py-1 rounded-r'
              : isBadge
              ? 'text-amber-300 font-bold bg-amber-950/35 border-l-2 border-amber-400 pl-2 py-1 rounded-r'
              : isEscape
              ? 'text-orange-300 font-bold bg-orange-950/30 border-l-2 border-orange-400 pl-2 py-0.5 rounded-r'
              : isHeal
              ? 'text-rose-300 font-bold bg-rose-950/30 border-l-2 border-rose-400 pl-2 py-0.5 rounded-r'
              : isCritical
              ? 'text-amber-400 font-bold'
              : isSuperEffective
              ? 'text-cyan-400 font-bold'
              : isFainted
              ? 'text-rose-400'
              : 'text-zinc-300';

            return (
              <div key={idx} className={`leading-relaxed break-words ${colorClass}`}>
                {log}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
