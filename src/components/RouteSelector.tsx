import React, { useState, useMemo } from 'react';
import { useGameContext } from '../store/GameContext';
import { ROUTES, POKEMON_DB } from '../data/pokemon';
import { getSprite } from '../utils/helpers';
import {
  getWeatherInfo,
  getRoutePrimaryWeather,
  rollRouteWeather,
  getNextWeatherDurationSeconds,
  getAtmosphericTelemetry,
  getSpeciesEcologyTag,
  getRealTimeOfDay,
  getRegionForRoute
} from '../engine/weather';
import { getBgmTrackForRoute, BGM_TRACK_NAMES, playButtonSound } from '../utils/audio';
import { MapPin, Lock, Swords, CheckCircle2, Search, X, Compass, Music, Sparkles } from 'lucide-react';
// @ts-ignore
import mapBg from '../assets/images/kanto_map_pixel_art_1784148808871.jpg';

const MAP_NODES: Record<number, { x: number; y: number }> = {
  1: { x: 24, y: 74 },   // Pallet Town & Rota 1
  2: { x: 20, y: 60 },   // Rota 22 & Rota 2
  3: { x: 24, y: 46 },   // Floresta de Viridian
  4: { x: 24, y: 26 },   // Pewter Gym (Brock)
  5: { x: 35, y: 26 },   // Rota 3
  6: { x: 46, y: 22 },   // Mt. Moon
  7: { x: 60, y: 16 },   // Rota 4, 24 & Ponte Pepita
  8: { x: 60, y: 26 },   // Cerulean Gym (Misty)
  9: { x: 60, y: 38 },   // Rota 5 & 6
  10: { x: 60, y: 66 },  // Porto de Vermilion & S.S. Anne
  11: { x: 68, y: 62 },  // Caverna de Diglett & Rota 11
  12: { x: 60, y: 58 },  // Vermilion Gym (Lt. Surge)
  13: { x: 78, y: 28 },  // Rota 9, 10 & Rock Tunnel
  14: { x: 80, y: 46 },  // Torre Pokémon de Lavender
  15: { x: 52, y: 46 },  // Rota 7, 8 & Mansão Celadon
  16: { x: 44, y: 48 },  // Cassino Rocket & Esconderijo
  17: { x: 46, y: 42 },  // Celadon Gym (Erika)
  18: { x: 60, y: 44 },  // Dojo & Silph Co. (+1 Master Ball)
  19: { x: 64, y: 44 },  // Saffron Gym (Sabrina)
  20: { x: 42, y: 68 },  // Rota 12 & Ciclovia (Snorlax)
  21: { x: 62, y: 78 },  // Zona do Safári de Fuchsia
  22: { x: 62, y: 84 },  // Fuchsia Gym (Koga)
  23: { x: 84, y: 24 },  // Usina Elétrica (Zapdos)
  24: { x: 42, y: 88 },  // Rotas Marítimas 19-21
  25: { x: 50, y: 90 },  // Ilhas Espuma do Mar (Articuno)
  26: { x: 24, y: 86 },  // Mansão Pokémon & Lab. de Fósseis
  27: { x: 24, y: 92 },  // Cinnabar Gym (Blaine)
  28: { x: 24, y: 56 },  // Viridian Gym (Giovanni + Master Ball)
  29: { x: 13, y: 38 },  // Estrada da Vitória (Moltres)
  30: { x: 13, y: 20 },  // Planalto Índigo (Elite Four + Master Ball)
  31: { x: 76, y: 82 },  // Raid Lendária: Aves de Kanto
  32: { x: 55, y: 12 },  // Raid Cerulean Cave & Santuário Mítico (Mewtwo & Mew)
};

const MAP_CONNECTIONS: { from: number; to: number; kind: 'land' | 'sea' | 'raid' }[] = [
  { from: 1, to: 2, kind: 'land' },
  { from: 2, to: 3, kind: 'land' },
  { from: 3, to: 4, kind: 'land' },
  { from: 4, to: 5, kind: 'land' },
  { from: 5, to: 6, kind: 'land' },
  { from: 6, to: 7, kind: 'land' },
  { from: 7, to: 8, kind: 'land' },
  { from: 8, to: 9, kind: 'land' },
  { from: 9, to: 10, kind: 'land' },
  { from: 10, to: 11, kind: 'land' },
  { from: 10, to: 12, kind: 'land' },
  { from: 8, to: 13, kind: 'land' },
  { from: 13, to: 14, kind: 'land' },
  { from: 14, to: 15, kind: 'land' },
  { from: 15, to: 16, kind: 'land' },
  { from: 15, to: 17, kind: 'land' },
  { from: 15, to: 18, kind: 'land' },
  { from: 18, to: 19, kind: 'land' },
  { from: 15, to: 20, kind: 'land' },
  { from: 20, to: 21, kind: 'land' },
  { from: 21, to: 22, kind: 'land' },
  { from: 13, to: 23, kind: 'sea' },
  { from: 22, to: 24, kind: 'sea' },
  { from: 24, to: 25, kind: 'sea' },
  { from: 25, to: 26, kind: 'sea' },
  { from: 26, to: 27, kind: 'land' },
  { from: 26, to: 1, kind: 'sea' },
  { from: 2, to: 28, kind: 'land' },
  { from: 28, to: 29, kind: 'land' },
  { from: 29, to: 30, kind: 'land' },
  { from: 25, to: 31, kind: 'raid' },
  { from: 7, to: 32, kind: 'raid' }
];

const LEGENDARY_IDS = new Set([144, 145, 146, 149, 150, 151]);
const MASTER_BALL_ZONES = new Set([18, 28, 30, 31, 32]);

interface RouteSelectorProps {
  onShowToast?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
  onRouteSelected?: () => void;
}

export const RouteSelector: React.FC<RouteSelectorProps> = ({ onShowToast, onRouteSelected }) => {
  const { state, dispatch } = useGameContext();
  const [viewMode, setViewMode] = useState<'LIST' | 'MAP'>('LIST');
  const [zoneFilter, setZoneFilter] = useState<'ALL' | 'ROUTES' | 'GYMS' | 'RAIDS' | 'UNCAUGHT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedMapRouteId, setInspectedMapRouteId] = useState<number>(state.currentRoute);

  const isRouteUnlocked = (routeId: number): boolean => {
    if (routeId === 1) return true;
    const prevKills = state.routeKills?.[routeId - 1] || 0;
    return prevKills >= 10;
  };

  const allRoutes = useMemo(() => Object.values(ROUTES).sort((a, b) => a.number - b.number), []);

  const highestUnlockedRoute = useMemo(() => {
    let highest = 1;
    for (const r of allRoutes) {
      if (isRouteUnlocked(r.number)) highest = r.number;
    }
    return highest;
  }, [allRoutes, state.routeKills]);

  const currentTimeOfDay = getRealTimeOfDay(state.settings.timeOfDayMode);

  const handleSelectRoute = (routeId: number) => {
    if (!isRouteUnlocked(routeId)) {
      onShowToast?.(`🔒 Zona bloqueada! Derrote 10 Pokémon na Zona #${routeId - 1} para desbloquear.`, 'warn');
      return;
    }
    if (state.currentRoute === routeId) return;

    playButtonSound();
    const newWeather = rollRouteWeather(routeId, currentTimeOfDay, state.currentWeather);
    const wInfo = getWeatherInfo(newWeather, routeId, currentTimeOfDay);
    const tele = getAtmosphericTelemetry(routeId, newWeather, currentTimeOfDay);

    dispatch(prev => ({
      ...prev,
      currentRoute: routeId,
      currentWeather: newWeather,
      weatherTimer: getNextWeatherDurationSeconds(routeId),
      enemy: null,
      logs: [
        `${wInfo.icon} Clima em ${ROUTES[routeId].name}: ${wInfo.name} (${tele.temperatureC}°C • Umidade ${tele.humidityPct}% • ${tele.trendLabel})`,
        `📍 Viajou para ${ROUTES[routeId].name} (${ROUTES[routeId].cityHub || 'Kanto'})!`,
        ...prev.logs
      ].slice(0, 50)
    }));

    onShowToast?.(`📍 Viajou para ${ROUTES[routeId].name} (${wInfo.icon} ${wInfo.name} • ${tele.temperatureC}°C)`, 'success');
    if (onRouteSelected) onRouteSelected();
  };

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, '');

    return allRoutes.filter(r => {
      if (zoneFilter === 'ROUTES' && r.type !== 'route') return false;
      if (zoneFilter === 'GYMS' && r.type !== 'gym' && r.type !== 'event') return false;
      if (zoneFilter === 'RAIDS' && r.type !== 'raid') return false;
      if (zoneFilter === 'UNCAUGHT') {
        const hasUncaught = r.encounterPool.some(enc => !state.caught.includes(enc.pokemonId));
        if (!hasUncaught) return false;
      }

      if (q) {
        const matchesZoneName =
          r.name.toLowerCase().includes(q) ||
          String(r.number) === q ||
          (r.cityHub && r.cityHub.toLowerCase().includes(q)) ||
          (r.leaderName && r.leaderName.toLowerCase().includes(q)) ||
          (r.landmarkName && r.landmarkName.toLowerCase().includes(q));
        const matchesPokemon = r.encounterPool.some(enc => {
          const pok = POKEMON_DB[enc.pokemonId];
          return (
            pok?.name.toLowerCase().includes(q) ||
            String(enc.pokemonId) === q ||
            String(enc.pokemonId).padStart(3, '0') === q
          );
        });
        return matchesZoneName || matchesPokemon;
      }

      return true;
    });
  }, [allRoutes, zoneFilter, searchQuery, state.caught]);

  return (
    <div className="flex flex-col h-full bg-zinc-950/80 rounded-xl border border-zinc-800 overflow-hidden shadow-xl">
      
      {/* Header, Search & View Switcher */}
      <div className="flex flex-col gap-2 p-2.5 sm:p-3 bg-zinc-900 border-b border-zinc-800 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <MapPin size={16} className="text-red-500 shrink-0" />
            <span className="font-bold text-xs sm:text-sm text-zinc-100 uppercase tracking-wider">
              Atlas de Kanto • 32 Zonas (151 Pokémon)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {state.currentRoute < highestUnlockedRoute && (
              <button
                onClick={() => handleSelectRoute(highestUnlockedRoute)}
                className="px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/60 text-emerald-300 text-[10px] font-extrabold flex items-center gap-1 transition cursor-pointer"
                title={`Avançar diretamente para a Zona #${highestUnlockedRoute}: ${ROUTES[highestUnlockedRoute]?.name}`}
              >
                <Compass size={12} />
                <span>Ir p/ Zona #{highestUnlockedRoute}</span>
              </button>
            )}

            <div className="flex bg-zinc-950 rounded-lg p-0.5 border border-zinc-800 text-[10px] font-bold">
              <button
                onClick={() => setViewMode('LIST')}
                className={`px-2.5 py-1 rounded transition cursor-pointer ${
                  viewMode === 'LIST' ? 'bg-zinc-800 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Lista ({filteredRoutes.length})
              </button>
              <button
                onClick={() => setViewMode('MAP')}
                className={`px-2.5 py-1 rounded transition cursor-pointer ${
                  viewMode === 'MAP' ? 'bg-zinc-800 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Mapa 2D
              </button>
            </div>
          </div>
        </div>

        {/* Search & Zone Category Filters */}
        {viewMode === 'LIST' && (
          <div className="flex flex-col sm:flex-row gap-1.5">
            <div className="relative flex-1">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Buscar zona ou onde capturar um Pokémon (ex: Charmander, Dratini, Mewtwo)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-8 pr-7 py-1 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-red-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 shrink-0">
              {[
                { id: 'ALL', label: '🗺️ Todas' },
                { id: 'UNCAUGHT', label: '🎯 Faltam' },
                { id: 'ROUTES', label: '🌿 Rotas' },
                { id: 'GYMS', label: '👑 Ginásios' },
                { id: 'RAIDS', label: '⚡ Raids' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setZoneFilter(tab.id as any)}
                  className={`px-2 py-1 rounded-md text-[10px] font-extrabold whitespace-nowrap border transition cursor-pointer ${
                    zoneFilter === tab.id
                      ? 'bg-red-600/25 border-red-500 text-red-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-2 sm:p-3">
        {viewMode === 'LIST' ? (
          filteredRoutes.length === 0 ? (
            <div className="text-center py-8 text-zinc-500 text-xs italic">
              Nenhuma zona encontrada para "{searchQuery}".
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredRoutes.map((route) => {
                const unlocked = isRouteUnlocked(route.number);
                const isActive = state.currentRoute === route.number;
                const kills = state.routeKills?.[route.number] || 0;
                const isGym = route.type === 'gym';
                const isRaid = route.type === 'raid';
                const isEvent = route.type === 'event';
                const hasMasterBallDrop = MASTER_BALL_ZONES.has(route.number);
                const badgeEarned = route.badgeReward && (state.badges || []).includes(route.badgeReward);

                const routeWeather = isActive
                  ? getWeatherInfo(state.currentWeather, route.number, currentTimeOfDay)
                  : getWeatherInfo(getRoutePrimaryWeather(route.number), route.number, currentTimeOfDay);
                const climateBiome = getRegionForRoute(route.number);

                const trackId = getBgmTrackForRoute(route.number, route.type);
                const trackName = BGM_TRACK_NAMES[trackId];

                const caughtInZone = route.encounterPool.filter(enc => state.caught.includes(enc.pokemonId)).length;
                const totalInZone = route.encounterPool.length;
                const isZoneComplete = caughtInZone === totalInZone;

                return (
                  <div
                    key={route.number}
                    onClick={() => handleSelectRoute(route.number)}
                    className={`p-2.5 rounded-xl border transition shadow-sm flex flex-col gap-2 cursor-pointer relative overflow-hidden ${
                      isActive
                        ? 'bg-gradient-to-r from-red-950/45 via-zinc-900 to-zinc-900 border-red-600 ring-1 ring-red-500/30 shadow-[0_0_16px_rgba(239,68,68,0.18)]'
                        : unlocked
                        ? 'bg-zinc-900/90 hover:bg-zinc-850 border-zinc-800 hover:border-zinc-700'
                        : 'bg-zinc-950/60 border-zinc-900 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg border flex items-center justify-center text-xs shrink-0 font-mono font-extrabold ${
                            isActive
                              ? 'bg-red-600 border-red-400 text-white'
                              : isRaid
                              ? 'bg-purple-950 border-purple-500/60 text-purple-300'
                              : isGym
                              ? 'bg-amber-950 border-amber-500/60 text-amber-300'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                          }`}
                        >
                          {isRaid ? '⚡' : isGym ? '👑' : isEvent ? '🏢' : route.number}
                        </div>

                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`font-extrabold text-xs sm:text-sm truncate ${isActive ? 'text-amber-300' : 'text-zinc-100'}`}>
                              {route.name}
                            </span>
                            {isActive && (
                              <span className="bg-red-600 text-white text-[8px] font-black px-1.5 py-0.2 rounded uppercase">
                                Aqui
                              </span>
                            )}
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.2 rounded border flex items-center gap-0.5 ${routeWeather.badgeClass}`}
                              title={routeWeather.description}
                            >
                              <span>{routeWeather.icon}</span>
                              <span>{routeWeather.name}</span>
                            </span>
                          </div>

                          {/* City Hub & Regional Climate Biome Row */}
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[9px] font-bold text-cyan-300/90">
                            {route.cityHub && (
                              <span className="px-1.5 py-0.2 rounded bg-cyan-950/70 border border-cyan-500/40">
                                🏙️ {route.cityHub}
                              </span>
                            )}
                            <span
                              className="px-1.5 py-0.2 rounded bg-zinc-950 border border-zinc-800 text-zinc-300"
                              title={climateBiome.description}
                            >
                              {climateBiome.icon} {route.regionName || climateBiome.name}
                            </span>
                            {route.leaderName && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-950/70 border border-amber-500/40 text-amber-200">
                                👑 {route.leaderName}
                              </span>
                            )}
                          </div>

                          {/* Sub-row: Recommended Level, Zone Pokedex, Song & Special Rewards */}
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[10px] font-mono text-zinc-400">
                            <span className="font-bold text-zinc-300">Lv.{route.recommendedLevel}</span>
                            <span>•</span>
                            <span className={isZoneComplete ? 'text-emerald-400 font-bold flex items-center gap-0.5' : 'text-amber-300/90'}>
                              {isZoneComplete && <CheckCircle2 size={10} />}
                              Dex: {caughtInZone}/{totalInZone}
                            </span>
                            <span>•</span>
                            <span className="text-[9px] text-zinc-400 flex items-center gap-0.5 truncate" title={`Trilha sonora: ${trackName}`}>
                              <Music size={9} className="text-amber-400 shrink-0" />
                              <span className="truncate">{trackName}</span>
                            </span>
                          </div>

                          {/* Iconic Kanto Landmark Info */}
                          {route.landmarkName && (
                            <div
                              className="mt-1 text-[9px] text-zinc-400 bg-zinc-950/80 border border-zinc-800/80 rounded px-1.5 py-0.5 truncate"
                              title={route.landmarkDesc}
                            >
                              <b className="text-amber-300">🏛️ {route.landmarkName}:</b> {route.landmarkDesc}
                            </div>
                          )}

                          {/* Reward Badges (Gym Badge or Master Ball Drop) */}
                          {(route.badgeReward || hasMasterBallDrop) && (
                            <div className="flex items-center gap-1 mt-1 flex-wrap">
                              {route.badgeReward && (
                                <span
                                  className={`text-[8px] font-extrabold px-1.5 py-0.2 rounded border ${
                                    badgeEarned
                                      ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                                      : 'bg-amber-950/70 border-amber-500/50 text-amber-300'
                                  }`}
                                >
                                  🏆 Insígnia {route.badgeReward} {badgeEarned ? '✓' : '(10/10)'}
                                </span>
                              )}
                              {hasMasterBallDrop && (
                                <span className="text-[8px] font-extrabold px-1.5 py-0.2 rounded bg-purple-950/80 border border-purple-500/50 text-purple-200 flex items-center gap-0.5">
                                  <Sparkles size={8} />
                                  <span>Drop Master Ball 🟣</span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {unlocked ? (
                          <div
                            className={`flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                              kills >= 10
                                ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
                                : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                            }`}
                          >
                            <Swords size={10} className={kills >= 10 ? 'text-emerald-400' : 'text-red-400'} />
                            <span>{kills}/10</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                            <Lock size={10} />
                            <span>Zona #{route.number - 1}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Wild Encounters Preview with Spawn Weight & Legendary/Caught Highlight */}
                    {unlocked && (
                      <div className="flex items-center gap-1.5 pt-1.5 border-t border-zinc-800/60 overflow-x-auto">
                        <span className="text-[9px] font-bold text-zinc-500 uppercase shrink-0">Selvagens:</span>
                        {route.encounterPool.map((enc) => {
                          const caught = state.caught.includes(enc.pokemonId);
                          const seen = state.pokedex.includes(enc.pokemonId);
                          const pok = POKEMON_DB[enc.pokemonId];
                          const isWeatherFavored = pok?.types.some(t => routeWeather.boostedTypes.includes(t));
                          const isLegendary = LEGENDARY_IDS.has(enc.pokemonId);
                          const matchesSearch =
                            searchQuery.trim().length > 0 &&
                            pok?.name.toLowerCase().includes(searchQuery.trim().toLowerCase());

                          return (
                            <div
                              key={enc.pokemonId}
                              className={`relative w-8 h-8 rounded-lg bg-zinc-950 border flex flex-col items-center justify-center shrink-0 transition ${
                                matchesSearch
                                  ? 'border-amber-400 ring-2 ring-amber-400/60 bg-amber-950/40 scale-105'
                                  : isLegendary
                                  ? 'border-purple-500/80 bg-purple-950/30'
                                  : caught
                                  ? 'border-emerald-600/60'
                                  : seen
                                  ? 'border-zinc-700'
                                  : 'border-zinc-850'
                              } ${isWeatherFavored ? 'ring-1 ring-amber-400/50' : ''}`}
                              title={`#${enc.pokemonId} ${pok?.name || 'Desconhecido'} • Chance Base: ${enc.weight}% (${caught ? 'Capturado ✓' : seen ? 'Visto' : 'Não capturado'})${isWeatherFavored ? ` • +120% Encontro (${routeWeather.name})` : ''}`}
                            >
                              <img
                                src={getSprite(enc.pokemonId)}
                                alt={pok?.name || 'Pokemon'}
                                className={`w-6 h-6 object-contain pixelated ${
                                  caught ? '' : seen ? 'filter brightness-75' : 'filter brightness-0 opacity-45'
                                }`}
                              />
                              <span className="text-[7px] font-mono text-zinc-400 leading-none -mt-0.5">
                                {enc.weight}%
                              </span>
                              {caught && (
                                <img
                                  src="/sprites/items/poke-ball.png"
                                  alt="Ball"
                                  className="absolute -top-1 -right-1 w-2.5 h-2.5 pixelated"
                                />
                              )}
                              {isWeatherFavored && (
                                <span className="absolute -top-1 -left-1 text-[8px]" title="Favorecido pelo Clima">
                                  {routeWeather.icon}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* Interactive Kanto Map 2D View with Connected Roads, Sea Lanes & Live Zone Inspector */
          (() => {
            const inspectedRoute = ROUTES[inspectedMapRouteId] || ROUTES[state.currentRoute] || ROUTES[1];
            const inspectedUnlocked = isRouteUnlocked(inspectedRoute.number);
            const inspectedIsActive = state.currentRoute === inspectedRoute.number;
            const inspectedWeather = inspectedIsActive
              ? getWeatherInfo(state.currentWeather, inspectedRoute.number, currentTimeOfDay)
              : getWeatherInfo(getRoutePrimaryWeather(inspectedRoute.number, currentTimeOfDay), inspectedRoute.number, currentTimeOfDay);
            const inspectedTele = getAtmosphericTelemetry(inspectedRoute.number, inspectedWeather.id, currentTimeOfDay);
            const inspectedRegion = getRegionForRoute(inspectedRoute.number);
            const inspectedKills = state.routeKills?.[inspectedRoute.number] || 0;

            return (
              <div className="flex flex-col items-center gap-2.5">
                <div className="relative w-full aspect-[16/10] max-h-[360px] rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 shadow-2xl">
                  <img
                    src={mapBg}
                    alt="Mapa de Kanto"
                    className="w-full h-full object-cover filter brightness-[0.82] contrast-[1.06]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/65 via-transparent to-zinc-950/35 pointer-events-none" />

                  {/* SVG Kanto Road, Sea & Sanctuary Network */}
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none z-[5]">
                    {MAP_CONNECTIONS.map((conn, idx) => {
                      const a = MAP_NODES[conn.from];
                      const b = MAP_NODES[conn.to];
                      if (!a || !b) return null;
                      const bothUnlocked = isRouteUnlocked(conn.from) && isRouteUnlocked(conn.to);
                      const stroke =
                        conn.kind === 'raid'
                          ? 'rgba(192, 132, 252, 0.7)'
                          : conn.kind === 'sea'
                          ? 'rgba(56, 189, 248, 0.7)'
                          : 'rgba(251, 191, 36, 0.72)';
                      return (
                        <line
                          key={idx}
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={bothUnlocked ? stroke : 'rgba(113, 113, 122, 0.35)'}
                          strokeWidth={bothUnlocked ? '0.65' : '0.4'}
                          strokeDasharray={conn.kind === 'sea' ? '1.6 1.2' : conn.kind === 'raid' ? '0.9 0.9' : undefined}
                        />
                      );
                    })}
                  </svg>

                  {/* Legend Pill */}
                  <div className="absolute top-2 left-2 z-20 flex items-center gap-2 px-2 py-1 rounded-lg bg-zinc-950/85 border border-zinc-800 text-[9px] font-bold text-zinc-300 backdrop-blur-sm">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> Atual</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Rota</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-400" /> Raid</span>
                  </div>

                  {allRoutes.map((route) => {
                    const node = MAP_NODES[route.number] || { x: 50, y: 50 };
                    const unlocked = isRouteUnlocked(route.number);
                    const isActive = state.currentRoute === route.number;
                    const isInspected = inspectedRoute.number === route.number;

                    return (
                      <button
                        key={route.number}
                        onMouseEnter={() => setInspectedMapRouteId(route.number)}
                        onClick={() => {
                          setInspectedMapRouteId(route.number);
                          if (unlocked && isInspected) {
                            handleSelectRoute(route.number);
                          }
                        }}
                        style={{ left: `${node.x}%`, top: `${node.y}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all z-10 flex items-center justify-center cursor-pointer ${
                          isActive
                            ? 'w-6 h-6 bg-red-600 border-2 border-white text-white font-extrabold text-[10px] shadow-[0_0_14px_rgba(239,68,68,0.95)] scale-115'
                            : isInspected
                            ? 'w-6 h-6 bg-cyan-400 border-2 border-white text-zinc-950 font-black text-[10px] shadow-[0_0_14px_rgba(34,211,238,0.9)] scale-115'
                            : unlocked
                            ? route.type === 'raid'
                              ? 'w-5 h-5 bg-purple-500 border border-zinc-950 text-white font-bold text-[9px] hover:scale-120'
                              : 'w-5 h-5 bg-amber-500 border border-zinc-900 text-black font-bold text-[9px] hover:scale-120'
                            : 'w-4 h-4 bg-zinc-700/80 border border-zinc-900 text-zinc-400 text-[8px] opacity-65'
                        }`}
                        title={`${route.name} (${unlocked ? 'Clique para inspecionar / viajar' : 'Bloqueado'})`}
                      >
                        {route.type === 'gym' ? '👑' : route.type === 'raid' ? '⚡' : route.number}
                      </button>
                    );
                  })}
                </div>

                {/* Live Selected / Hovered Zone Telemetry & Ecological Inspector */}
                <div className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 p-3 space-y-2.5 text-left">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-700 text-amber-300">
                          #{inspectedRoute.number}
                        </span>
                        <h4 className="font-black text-xs sm:text-sm text-white truncate">{inspectedRoute.name}</h4>
                        <span className="text-[10px] font-mono text-zinc-400">Lv.{inspectedRoute.recommendedLevel}</span>
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span className="text-cyan-300 font-bold">{inspectedRegion.icon} {inspectedRegion.name}</span>
                        <span>•</span>
                        <span>{inspectedTele.altitudeLabel}</span>
                        <span>•</span>
                        <span className="text-amber-300 font-mono font-bold">
                          {inspectedWeather.icon} {inspectedWeather.name} ({inspectedTele.temperatureC}°C · {inspectedTele.humidityPct}% UR · {inspectedTele.windKmh} km/h)
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => inspectedUnlocked && handleSelectRoute(inspectedRoute.number)}
                      disabled={!inspectedUnlocked || inspectedIsActive}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black transition shrink-0 cursor-pointer ${
                        inspectedIsActive
                          ? 'bg-emerald-950 border border-emerald-500/50 text-emerald-300 cursor-default'
                          : inspectedUnlocked
                          ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-md'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      {inspectedIsActive ? '📍 Local Atual' : inspectedUnlocked ? '🧭 Viajar Agora' : `🔒 Requer Zona #${inspectedRoute.number - 1}`}
                    </button>
                  </div>

                  {inspectedRoute.landmarkDesc && (
                    <p className="text-[11px] text-zinc-300 leading-snug bg-zinc-950/75 border border-zinc-800/80 rounded-lg px-2.5 py-1.5">
                      <strong className="text-amber-300">{inspectedRoute.landmarkName}:</strong> {inspectedRoute.landmarkDesc}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-zinc-800/70">
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <span className="text-[9px] font-bold uppercase text-zinc-500 shrink-0">Fauna Nativa:</span>
                      {inspectedRoute.encounterPool.map(enc => {
                        const pok = POKEMON_DB[enc.pokemonId];
                        const eco = getSpeciesEcologyTag(enc.pokemonId);
                        const caught = state.caught.includes(enc.pokemonId);
                        return (
                          <div
                            key={enc.pokemonId}
                            className={`relative w-8 h-8 rounded-lg bg-zinc-950 border flex items-center justify-center shrink-0 ${
                              caught ? 'border-emerald-600/60' : 'border-zinc-800'
                            }`}
                            title={`${pok?.name || '#' + enc.pokemonId} • ${eco.icon} ${eco.label} • Base ${enc.weight}%`}
                          >
                            <img src={getSprite(enc.pokemonId)} alt={pok?.name || 'Pokemon'} className="w-6 h-6 object-contain pixelated" />
                            <span className="absolute -bottom-1 -right-0.5 text-[8px]">{eco.icon}</span>
                          </div>
                        );
                      })}
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400">
                      Progresso: <strong className={inspectedKills >= 10 ? 'text-emerald-400' : 'text-amber-300'}>{inspectedKills}/10</strong>
                    </span>
                  </div>
                </div>
              </div>
            );
          })()
        )}
      </div>

    </div>
  );
};
