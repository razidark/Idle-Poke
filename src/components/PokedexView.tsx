import React, { useState, useMemo } from 'react';
import { useGameContext } from '../store/GameContext';
import { POKEMON_DB, ROUTES } from '../data/pokemon';
import { getSprite, get3DHomeModel, handleSpriteError } from '../utils/helpers';
import { getTypeColor } from '../utils/colors';
import { Search, Sparkles, Box, MapPin, Lock, ArrowUpDown, Filter, X } from 'lucide-react';
import { BasePokemon, ElementType } from '../types';
import { rollRouteWeather, getNextWeatherDurationSeconds, getRealTimeOfDay, getWeatherInfo } from '../engine/weather';
import { playButtonSound, playPokemonCry } from '../utils/audio';

interface PokedexViewProps {
  onShowToast?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

type DexSortOption = 'id_asc' | 'id_desc' | 'power_desc' | 'attack_desc' | 'catch_asc' | 'name_asc';

const ALL_TYPES: ElementType[] = [
  'Normal',
  'Fire',
  'Water',
  'Grass',
  'Electric',
  'Ice',
  'Fighting',
  'Poison',
  'Ground',
  'Flying',
  'Psychic',
  'Bug',
  'Rock',
  'Ghost',
  'Dragon',
  'Steel',
  'Fairy',
  'Dark'
];

export const PokedexView: React.FC<PokedexViewProps> = ({ onShowToast }) => {
  const { state, dispatch } = useGameContext();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'CAUGHT' | 'SEEN' | 'MISSING'>('ALL');
  const [typeFilter, setTypeFilter] = useState<ElementType | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<DexSortOption>('id_asc');
  const [dexMode, setDexMode] = useState<'normal' | 'shiny'>('normal');
  const [use3DPreview, setUse3DPreview] = useState(false);
  const [selectedPok, setSelectedPok] = useState<BasePokemon | null>(null);

  const allPokemon = useMemo(() => Object.values(POKEMON_DB).sort((a, b) => a.id - b.id), []);
  const shinyCaughtList = state.shinyCaught || [];
  const caughtCount = dexMode === 'shiny' ? shinyCaughtList.length : state.caught.length;
  const progressPercent = Math.round((caughtCount / 151) * 100);

  // Map evolved species to their pre-evolution if they only come from evolution
  const preEvolutionMap = useMemo(() => {
    const map: Record<number, { fromId: number; method: string }> = {};
    for (const p of allPokemon) {
      if (p.evolvesTo) {
        map[p.evolvesTo] = {
          fromId: p.id,
          method: p.evolutionLevel ? `Nv. ${p.evolutionLevel}` : p.evolutionItem ? `Pedra (${p.evolutionItem})` : 'Evolução'
        };
      }
      if (p.altEvolutions) {
        for (const alt of p.altEvolutions) {
          map[alt.evolvesTo] = {
            fromId: p.id,
            method: `Pedra (${alt.item})`
          };
        }
      }
    }
    return map;
  }, [allPokemon]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#/, '');

    const list = allPokemon.filter(p => {
      const isCaught = dexMode === 'shiny' ? shinyCaughtList.includes(p.id) : state.caught.includes(p.id);
      const isSeen = state.pokedex.includes(p.id);

      if (filter === 'CAUGHT' && !isCaught) return false;
      if (filter === 'SEEN' && !isSeen) return false;
      if (filter === 'MISSING' && isCaught) return false;

      if (typeFilter !== 'ALL' && !p.types.includes(typeFilter)) return false;

      if (q) {
        const matchName = p.name.toLowerCase().includes(q);
        const matchNum =
          p.id.toString() === q ||
          p.id.toString().padStart(3, '0').includes(q);
        return matchName || matchNum;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'id_asc') return a.id - b.id;
      if (sortBy === 'id_desc') return b.id - a.id;
      if (sortBy === 'power_desc') {
        const powA = a.baseHp + a.baseAttack + a.baseDefense;
        const powB = b.baseHp + b.baseAttack + b.baseDefense;
        return powB - powA || a.id - b.id;
      }
      if (sortBy === 'attack_desc') return b.baseAttack - a.baseAttack || a.id - b.id;
      if (sortBy === 'catch_asc') return a.catchRate - b.catchRate || a.id - b.id;
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      return a.id - b.id;
    });
  }, [allPokemon, dexMode, shinyCaughtList, state.caught, state.pokedex, filter, typeFilter, search, sortBy]);

  return (
    <div className="flex flex-col h-full bg-zinc-950/80 rounded-xl border border-zinc-800 overflow-hidden shadow-xl">
      
      {/* Header & Stats */}
      <div className="p-2.5 sm:p-3 bg-zinc-900 border-b border-zinc-800 flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="text-base">{dexMode === 'shiny' ? '✨' : '📖'}</span>
            <span className="font-bold text-xs sm:text-sm text-zinc-100 uppercase tracking-wider">
              {dexMode === 'shiny' ? 'Shiny Pokédex de Kanto' : 'Enciclopédia Pokédex (151)'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Normal vs Shiny Dex Switch */}
            <div className="flex bg-zinc-950 p-0.5 rounded-lg border border-zinc-800 text-[10px] font-bold">
              <button
                onClick={() => setDexMode('normal')}
                className={`px-2 py-0.5 rounded transition cursor-pointer ${
                  dexMode === 'normal' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Normal ({state.caught.length}/151)
              </button>
              <button
                onClick={() => setDexMode('shiny')}
                className={`px-2 py-0.5 rounded transition flex items-center gap-1 cursor-pointer ${
                  dexMode === 'shiny' ? 'bg-amber-500 text-black font-extrabold' : 'text-amber-300/80 hover:text-amber-200'
                }`}
              >
                <Sparkles size={10} />
                <span>Shiny ({shinyCaughtList.length}/151)</span>
              </button>
            </div>

            <button
              onClick={() => setUse3DPreview(!use3DPreview)}
              className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                use3DPreview
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
              title="Alternar modelos 3D na Pokédex"
            >
              <Box size={11} />
              <span>3D</span>
            </button>
          </div>
        </div>

        {/* Completion Progress Bar */}
        <div className="w-full bg-zinc-950 h-2 rounded-full overflow-hidden border border-zinc-800 relative">
          <div
            className={`h-full transition-all duration-500 ${
              dexMode === 'shiny'
                ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400'
                : 'bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Row 1: Search & Status Filter Buttons */}
        <div className="flex flex-col sm:flex-row gap-1.5 pt-0.5">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Buscar Pokémon por nome ou #Nº (ex: 006, Mew)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-8 pr-7 py-1 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-red-500"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="flex bg-zinc-950 rounded-lg p-0.5 border border-zinc-800 text-[10px] font-bold shrink-0">
            {(['ALL', 'CAUGHT', 'MISSING'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-2 py-1 rounded transition cursor-pointer ${
                  filter === f ? 'bg-zinc-800 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {f === 'ALL' ? 'Todos' : f === 'CAUGHT' ? 'Capturados' : 'Faltando'}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Type Filter + Sort By */}
        <div className="flex items-center justify-between gap-2 flex-wrap text-[10px]">
          <div className="flex items-center gap-1.5">
            <Filter size={11} className="text-zinc-400" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ElementType | 'ALL')}
              className="bg-zinc-950 border border-zinc-800 rounded px-2 py-0.5 text-[10px] font-bold text-zinc-200 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Todos os Tipos</option>
              {ALL_TYPES.map(t => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <ArrowUpDown size={11} className="text-blue-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as DexSortOption)}
              className="bg-zinc-950 border border-zinc-800 rounded px-2 py-0.5 text-[10px] font-bold text-zinc-200 focus:outline-none cursor-pointer"
            >
              <option value="id_asc"># Nº Pokédex (001-151)</option>
              <option value="id_desc"># Nº Pokédex (151-001)</option>
              <option value="power_desc">⚔️ Maior Status Base</option>
              <option value="attack_desc">💥 Maior Ataque Base</option>
              <option value="catch_asc">👑 Mais Raros Primeiro</option>
              <option value="name_asc">🔤 Nome (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Grid of Pokemon */}
      <div className="flex-1 overflow-y-auto p-2 sm:p-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {filteredAndSorted.map(p => {
            const isNormalCaught = state.caught.includes(p.id);
            const isShinyCaught = shinyCaughtList.includes(p.id);
            const isCaught = dexMode === 'shiny' ? isShinyCaught : isNormalCaught;
            const isSeen = state.pokedex.includes(p.id);

            return (
              <div
                key={p.id}
                onClick={() => {
                  playButtonSound();
                  playPokemonCry(p.id, { isShiny: dexMode === 'shiny' });
                  setSelectedPok(p);
                }}
                title={`Clique para ver detalhes e onde capturar #${String(p.id).padStart(3, '0')} ${p.name}`}
                className={`p-2 rounded-xl border transition shadow-sm flex flex-col items-center gap-1 relative cursor-pointer ${
                  isCaught
                    ? dexMode === 'shiny'
                      ? 'bg-amber-950/25 hover:bg-amber-950/40 border-amber-500/50'
                      : 'bg-zinc-900/90 hover:bg-zinc-850 border-zinc-800 hover:border-zinc-700'
                    : isSeen
                    ? 'bg-zinc-950/80 hover:bg-zinc-900 border-zinc-850 hover:border-zinc-700'
                    : 'bg-zinc-950/50 hover:bg-zinc-900/70 border-zinc-900 hover:border-zinc-800 opacity-65'
                }`}
              >
                {/* Number Badge */}
                <span className="absolute top-1 left-2 font-mono text-[9px] text-zinc-500 font-bold">
                  #{p.id.toString().padStart(3, '0')}
                </span>

                {/* Caught Pokeball / Shiny indicator */}
                <div className="absolute top-1 right-2 flex items-center gap-1">
                  {isShinyCaught && (
                    <span className="text-[10px]" title="Shiny Capturado!">✨</span>
                  )}
                  {isNormalCaught && (
                    <img
                      src="/sprites/items/poke-ball.png"
                      alt="Caught"
                      className="w-3.5 h-3.5 pixelated"
                      title="Capturado!"
                    />
                  )}
                </div>

                {/* Sprite */}
                <div className="w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center my-1">
                  <img
                    src={
                      use3DPreview
                        ? get3DHomeModel(p.id, dexMode === 'shiny')
                        : getSprite(p.id, dexMode === 'shiny')
                    }
                    referrerPolicy="no-referrer"
                    onError={(e) => handleSpriteError(e.currentTarget, p.id, dexMode === 'shiny', false, use3DPreview)}
                    alt={p.name}
                    className={`w-20 h-20 sm:w-24 sm:h-24 object-contain ${use3DPreview ? '' : 'pixelated'} ${
                      isCaught ? '' : isSeen ? 'filter brightness-65' : 'filter brightness-40 opacity-60'
                    }`}
                  />
                </div>

                {/* Name & Types */}
                <span className="font-bold text-xs text-zinc-200 truncate max-w-full">
                  {p.name}
                </span>

                <div className="flex gap-1 mt-0.5">
                  {p.types.map(t => (
                    <span key={t} className={`text-[8px] font-bold px-1.5 py-0.2 rounded ${getTypeColor(t)}`}>
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Pokemon Modal (Works for ALL 151 Pokémon — shows stats, evolutions & Kanto habitat!) */}
      {selectedPok && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#18181b] border-2 border-zinc-700 rounded-xl max-w-sm w-full p-4 sm:p-5 shadow-2xl flex flex-col gap-3 text-zinc-100 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-zinc-400 font-bold">
                  #{selectedPok.id.toString().padStart(3, '0')}
                </span>
                <h3 className="font-extrabold text-base text-zinc-100">{selectedPok.name}</h3>
                {state.caught.includes(selectedPok.id) && (
                  <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-950 border border-emerald-500/50 text-emerald-300">
                    Capturado ✓
                  </span>
                )}
                {shinyCaughtList.includes(selectedPok.id) && <span className="text-xs">✨</span>}
              </div>
              <button
                onClick={() => setSelectedPok(null)}
                className="text-zinc-500 hover:text-white text-base cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 py-2.5 px-2 bg-zinc-950 rounded-lg border border-zinc-800">
              <div className="flex flex-col items-center">
                <span className="text-[9px] text-zinc-500 font-bold uppercase mb-1">Normal</span>
                <img
                  src={use3DPreview ? get3DHomeModel(selectedPok.id, false) : getSprite(selectedPok.id, false)}
                  alt={selectedPok.name}
                  referrerPolicy="no-referrer"
                  onError={(e) => handleSpriteError(e.currentTarget, selectedPok.id, false, false, use3DPreview)}
                  className={`w-24 h-24 sm:w-28 sm:h-28 object-contain ${use3DPreview ? '' : 'pixelated'}`}
                />
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[9px] text-amber-400 font-bold uppercase mb-1">Shiny ✨</span>
                <img
                  src={use3DPreview ? get3DHomeModel(selectedPok.id, true) : getSprite(selectedPok.id, true)}
                  alt={`${selectedPok.name} Shiny`}
                  referrerPolicy="no-referrer"
                  onError={(e) => handleSpriteError(e.currentTarget, selectedPok.id, true, false, use3DPreview)}
                  className={`w-24 h-24 sm:w-28 sm:h-28 object-contain ${use3DPreview ? '' : 'pixelated'}`}
                />
              </div>
            </div>

            {/* Types */}
            <div className="flex gap-1.5 justify-center">
              {selectedPok.types.map(t => (
                <span key={t} className={`text-xs font-bold px-2.5 py-0.5 rounded shadow ${getTypeColor(t)}`}>
                  {t}
                </span>
              ))}
            </div>

            {/* Base Stats */}
            <div className="bg-zinc-900 p-2.5 rounded-lg border border-zinc-800 flex flex-col gap-1 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-zinc-400">HP Base:</span>
                <span className="font-bold text-emerald-400">{selectedPok.baseHp}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Ataque Base:</span>
                <span className="font-bold text-red-400">{selectedPok.baseAttack}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Defesa Base:</span>
                <span className="font-bold text-blue-400">{selectedPok.baseDefense}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Taxa de Captura:</span>
                <span className="font-bold text-amber-400">{selectedPok.catchRate} / 255</span>
              </div>
              {preEvolutionMap[selectedPok.id] && (
                <div className="flex justify-between border-t border-zinc-800 pt-1 mt-0.5">
                  <span className="text-zinc-400">Evolui de:</span>
                  <span className="font-bold text-cyan-300">
                    {POKEMON_DB[preEvolutionMap[selectedPok.id].fromId]?.name} ({preEvolutionMap[selectedPok.id].method})
                  </span>
                </div>
              )}
              {selectedPok.evolvesTo && (
                <div className="flex justify-between border-t border-zinc-800 pt-1 mt-0.5">
                  <span className="text-zinc-400">Evolui para:</span>
                  <span className="font-bold text-purple-400">
                    {POKEMON_DB[selectedPok.evolvesTo]?.name}{' '}
                    {selectedPok.evolutionLevel ? `(Nv. ${selectedPok.evolutionLevel})` : '(Pedra)'}
                  </span>
                </div>
              )}
            </div>

            {/* Habitat in Kanto (Where to Catch) */}
            <div className="bg-zinc-900 p-2.5 rounded-lg border border-zinc-800 flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                <MapPin size={12} />
                <span>Onde Encontrar Selvagem em Kanto:</span>
              </div>
              <div className="flex flex-col gap-1 max-h-32 overflow-y-auto pr-1">
                {(() => {
                  const zones = Object.values(ROUTES).filter(r =>
                    r.encounterPool.some(e => e.pokemonId === selectedPok.id)
                  );
                  if (zones.length === 0) {
                    const pre = preEvolutionMap[selectedPok.id];
                    return (
                      <div className="text-[11px] text-zinc-400 py-1">
                        {pre
                          ? `Obtido evoluindo ${POKEMON_DB[pre.fromId]?.name} (${pre.method}).`
                          : 'Raro / Evolução.'}
                      </div>
                    );
                  }
                  return zones.map(r => {
                    const unlocked = r.number === 1 || (state.routeKills?.[r.number - 1] || 0) >= 10;
                    const isCurrent = state.currentRoute === r.number;
                    const enc = r.encounterPool.find(e => e.pokemonId === selectedPok.id);
                    return (
                      <div
                        key={r.number}
                        className="flex items-center justify-between gap-2 bg-zinc-950 px-2 py-1.5 rounded border border-zinc-800 text-[10px]"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-zinc-200 truncate block">
                            #{r.number} {r.name}
                          </span>
                          <span className="text-zinc-400 font-mono text-[9px]">
                            Lv.{r.recommendedLevel} • Chance: {enc?.weight || 10}%
                          </span>
                        </div>
                        {unlocked ? (
                          <button
                            onClick={() => {
                              playButtonSound();
                              const tod = getRealTimeOfDay();
                              const newWeather = rollRouteWeather(r.number, tod, state.currentWeather);
                              const wInfo = getWeatherInfo(newWeather, r.number, tod);
                              dispatch(prev => ({
                                ...prev,
                                currentRoute: r.number,
                                currentWeather: newWeather,
                                weatherTimer: getNextWeatherDurationSeconds(r.number),
                                enemy: null,
                                logs: [
                                  `📍 Viajou pela Pokédex para ${r.name} (${wInfo.icon} ${wInfo.name})!`,
                                  ...prev.logs
                                ].slice(0, 50)
                              }));
                              onShowToast?.(`📍 Viajou para ${r.name}!`, 'success');
                              setSelectedPok(null);
                            }}
                            disabled={isCurrent}
                            className={`px-2 py-1 rounded font-extrabold shrink-0 transition cursor-pointer ${
                              isCurrent
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-700/60'
                                : 'bg-red-600 hover:bg-red-500 text-white'
                            }`}
                          >
                            {isCurrent ? 'Na Zona' : '📍 Viajar'}
                          </button>
                        ) : (
                          <span className="text-zinc-500 flex items-center gap-0.5 shrink-0 font-mono">
                            <Lock size={10} /> Zona #{r.number - 1}
                          </span>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            <button
              onClick={() => setSelectedPok(null)}
              className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold rounded-lg transition cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
