import { ElementType, TimeOfDay } from '../types';

export type WeatherType =
  | 'Clear'
  | 'Sunny'
  | 'Rain'
  | 'Thunderstorm'
  | 'Sandstorm'
  | 'Hail'
  | 'Fog'
  | 'Windy';

export interface TimeOfDayInfo {
  id: TimeOfDay;
  name: string;
  shortName: string;
  icon: string;
  hoursLabel: string;
  description: string;
  boostedTypes: ElementType[];
  shinyBonus: number;
  expBonus: number;
  badgeClass: string;
}

export const TIME_OF_DAY_DB: Record<TimeOfDay, TimeOfDayInfo> = {
  dawn: {
    id: 'dawn',
    name: 'Amanhecer Dourado',
    shortName: 'Amanhecer',
    icon: '🌅',
    hoursLabel: '05:00 - 07:59',
    description: 'Orvalho matinal sobre Kanto! +15% EXP em batalha e +20% poder em golpes Fada, Planta e Voador.',
    boostedTypes: ['Fairy', 'Grass', 'Flying'],
    shinyBonus: 1.15,
    expBonus: 1.15,
    badgeClass: 'bg-rose-950/85 border-amber-400/60 text-amber-200'
  },
  day: {
    id: 'day',
    name: 'Dia Ensolarado',
    shortName: 'Dia',
    icon: '☀️',
    hoursLabel: '08:00 - 16:59',
    description: 'Pleno dia em Kanto! +15% PokéDollars e +20% poder em golpes Fogo, Normal e Elétrico.',
    boostedTypes: ['Fire', 'Normal', 'Electric'],
    shinyBonus: 1.0,
    expBonus: 1.1,
    badgeClass: 'bg-sky-950/85 border-sky-400/60 text-sky-200'
  },
  dusk: {
    id: 'dusk',
    name: 'Entardecer Crepuscular',
    shortName: 'Entardecer',
    icon: '🌇',
    hoursLabel: '17:00 - 19:29',
    description: 'Horizonte alaranjado dramático! +15% Taxa de Captura e +20% poder em golpes Dragão, Pedra e Lutador.',
    boostedTypes: ['Dragon', 'Rock', 'Fighting'],
    shinyBonus: 1.2,
    expBonus: 1.15,
    badgeClass: 'bg-orange-950/85 border-orange-400/70 text-orange-200'
  },
  night: {
    id: 'night',
    name: 'Noite Estrelada',
    shortName: 'Noite',
    icon: '🌙',
    hoursLabel: '19:30 - 04:59',
    description: 'Céu estrelado e holofotes acesos! 1.35x Chance Shiny Noturna e +25% poder em golpes Fantasma, Psíquico, Veneno e Gelo.',
    boostedTypes: ['Ghost', 'Psychic', 'Poison', 'Ice'],
    shinyBonus: 1.35,
    expBonus: 1.15,
    badgeClass: 'bg-indigo-950/90 border-indigo-400/70 text-indigo-200'
  }
};

export const getRealTimeOfDay = (_overrideMode?: 'real' | TimeOfDay): TimeOfDay => {
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes();
  const totalMinutes = h * 60 + m;

  if (totalMinutes >= 300 && totalMinutes < 480) return 'dawn';   // 05:00 - 07:59
  if (totalMinutes >= 480 && totalMinutes < 1020) return 'day';   // 08:00 - 16:59
  if (totalMinutes >= 1020 && totalMinutes < 1170) return 'dusk'; // 17:00 - 19:29
  return 'night';                                                 // 19:30 - 04:59
};

export const getTimeOfDayInfo = (_overrideMode?: 'real' | TimeOfDay): TimeOfDayInfo => {
  const tod = getRealTimeOfDay();
  return TIME_OF_DAY_DB[tod];
};

export const getFormattedRealClock = (): string => {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

export interface KantoClimateRegion {
  id: string;
  name: string;
  icon: string;
  climateType: string;
  routes: number[];
  description: string;
}

export const KANTO_CLIMATE_REGIONS: KantoClimateRegion[] = [
  {
    id: 'pallet_viridian',
    name: 'Vale Pastoral de Pallet & Viridian',
    icon: '🌱',
    climateType: 'Temperado Continental',
    routes: [1, 2, 28],
    description: 'Planícies verdes com brisas suaves de dia e sereno fresco ao anoitecer.'
  },
  {
    id: 'pewter_mtmoon',
    name: 'Cordilheira de Pewter & Floresta Viridian',
    icon: '⛰️',
    climateType: 'Subalpino & Floresta Úmida',
    routes: [3, 4, 5, 6],
    description: 'Copa densa na Floresta de Viridian e correntes minerais rochosas no Mt. Moon.'
  },
  {
    id: 'cerulean_cape',
    name: 'Cabo Costeiro de Cerulean',
    icon: '🌊',
    climateType: 'Marítimo Atlântico',
    routes: [7, 8, 32],
    description: 'Frentes úmidas oceânicas vindas do Cabo de Cerulean e rios cristalinos.'
  },
  {
    id: 'vermilion_bay',
    name: 'Baía Portuária de Vermilion',
    icon: '⚓',
    climateType: 'Portuário & Tempestades Elétricas',
    routes: [9, 10, 11, 12],
    description: 'Brisa marítima do Porto S.S. Anne alternando com frentes elétricas costeiras.'
  },
  {
    id: 'lavender_rock',
    name: 'Desfiladeiro & Vale Místico de Lavender',
    icon: '🌫️',
    climateType: 'Nebuloso Espiritual & Montanhoso',
    routes: [13, 14, 23],
    description: 'Névoa espiritual constante na Torre de Lavender e alta tensão na Usina Elétrica.'
  },
  {
    id: 'celadon_saffron',
    name: 'Bacia Metropolitana Celadon & Saffron',
    icon: '🏙️',
    climateType: 'Microclima Urbano Central',
    routes: [15, 16, 17, 18, 19, 20],
    description: 'Céu amplo nas avenidas de Celadon e Saffron com ventos fortes na Ciclovia.'
  },
  {
    id: 'fuchsia_safari',
    name: 'Reserva Tropical de Fuchsia & Safári',
    icon: '🌴',
    climateType: 'Tropical Úmido de Monções',
    routes: [21, 22],
    description: 'Bioma exótico quente e úmido que abriga a vida selvagem rara da Safari Zone.'
  },
  {
    id: 'cinnabar_indigo',
    name: 'Arquipélago Vulcânico & Planalto Índigo',
    icon: '🌋',
    climateType: 'Extremo Vulcânico, Glacial & Alpino',
    routes: [24, 25, 26, 27, 29, 30, 31],
    description: 'Contraste extremo entre o gelo das Ilhas Seafoam, o calor de Cinnabar e o topo da Liga.'
  }
];

export const getRegionForRoute = (routeId: number): KantoClimateRegion => {
  return (
    KANTO_CLIMATE_REGIONS.find(r => r.routes.includes(routeId)) ||
    KANTO_CLIMATE_REGIONS[0]
  );
};

export interface WeatherInfo {
  id: WeatherType;
  name: string;
  icon: string;
  description: string;
  boostedTypes: ElementType[];
  secondaryBoostedTypes: ElementType[];
  weakenedTypes: ElementType[];
  shinyMultiplier: number;
  chipDamageTypesExempt?: ElementType[];
  badgeClass: string;
  ambientGlowClass: string;
}

export const WEATHER_DB: Record<WeatherType, WeatherInfo> = {
  Clear: {
    id: 'Clear',
    name: 'Céu Limpo',
    icon: '🌤️',
    description: 'Brisa agradável de Kanto. Golpes Normais e Lutadores ganham +20% de poder.',
    boostedTypes: ['Normal', 'Fighting'],
    secondaryBoostedTypes: ['Grass', 'Fairy'],
    weakenedTypes: [],
    shinyMultiplier: 1.0,
    badgeClass: 'bg-sky-950/80 border-sky-500/50 text-sky-200',
    ambientGlowClass: 'from-amber-300/10 via-sky-500/5 to-transparent'
  },
  Sunny: {
    id: 'Sunny',
    name: 'Sol Intenso',
    icon: '☀️',
    description: 'Calor escaldante! Golpes de Fogo (+50%) e Planta (+25%) fortalecidos. Água e Gelo (-25%). Mais encontros de Fogo/Planta.',
    boostedTypes: ['Fire'],
    secondaryBoostedTypes: ['Grass', 'Ground'],
    weakenedTypes: ['Water', 'Ice'],
    shinyMultiplier: 1.25,
    badgeClass: 'bg-amber-950/85 border-amber-500/70 text-amber-200',
    ambientGlowClass: 'from-orange-500/20 via-amber-500/10 to-transparent'
  },
  Rain: {
    id: 'Rain',
    name: 'Chuva Torrencial',
    icon: '🌧️',
    description: 'Chuva forte! Golpes de Água (+50%) e Elétrico (+25%) fortalecidos. Fogo (-25%). Atrai Pokémon de Água.',
    boostedTypes: ['Water'],
    secondaryBoostedTypes: ['Electric', 'Bug'],
    weakenedTypes: ['Fire'],
    shinyMultiplier: 1.25,
    badgeClass: 'bg-blue-950/85 border-cyan-500/70 text-cyan-200',
    ambientGlowClass: 'from-blue-600/20 via-cyan-900/15 to-transparent'
  },
  Thunderstorm: {
    id: 'Thunderstorm',
    name: 'Tempestade Elétrica',
    icon: '⛈️',
    description: 'Raios cortam o céu! Golpes Elétricos (+50%), Água (+25%) e Dragão (+25%) fortalecidos. Chance Shiny 1.5x!',
    boostedTypes: ['Electric'],
    secondaryBoostedTypes: ['Water', 'Dragon', 'Steel'],
    weakenedTypes: ['Fire'],
    shinyMultiplier: 1.5,
    badgeClass: 'bg-yellow-950/85 border-yellow-400/80 text-yellow-200',
    ambientGlowClass: 'from-yellow-400/20 via-indigo-900/25 to-transparent'
  },
  Sandstorm: {
    id: 'Sandstorm',
    name: 'Tempestade de Areia',
    icon: '🌪️',
    description: 'Areia cortante! Golpes Pedra, Terra e Aço (+40%) fortalecidos. Causa dano residual de areia por turno.',
    boostedTypes: ['Rock', 'Ground'],
    secondaryBoostedTypes: ['Steel'],
    weakenedTypes: ['Flying', 'Fire'],
    shinyMultiplier: 1.35,
    chipDamageTypesExempt: ['Rock', 'Ground', 'Steel'],
    badgeClass: 'bg-stone-900/90 border-amber-600/70 text-amber-300',
    ambientGlowClass: 'from-amber-700/25 via-stone-800/20 to-transparent'
  },
  Hail: {
    id: 'Hail',
    name: 'Nevasca Ártica',
    icon: '❄️',
    description: 'Frio congelante! Golpes de Gelo (+50%) fortalecidos. Planta e Voador (-25%). Chance Shiny 1.5x!',
    boostedTypes: ['Ice'],
    secondaryBoostedTypes: ['Water', 'Psychic'],
    weakenedTypes: ['Grass', 'Flying'],
    shinyMultiplier: 1.5,
    chipDamageTypesExempt: ['Ice', 'Steel'],
    badgeClass: 'bg-cyan-950/90 border-cyan-300/80 text-cyan-100',
    ambientGlowClass: 'from-cyan-300/20 via-blue-950/15 to-transparent'
  },
  Fog: {
    id: 'Fog',
    name: 'Neblina Mística',
    icon: '🌫️',
    description: 'Névoa espiritual densa! Golpes Fantasma, Psíquico, Veneno e Fada (+40%) fortalecidos. Atrai Pokémon raros!',
    boostedTypes: ['Ghost', 'Psychic'],
    secondaryBoostedTypes: ['Poison', 'Fairy'],
    weakenedTypes: ['Normal'],
    shinyMultiplier: 1.4,
    badgeClass: 'bg-purple-950/85 border-purple-400/70 text-purple-200',
    ambientGlowClass: 'from-purple-600/20 via-fuchsia-950/15 to-transparent'
  },
  Windy: {
    id: 'Windy',
    name: 'Ventos de Vendaval',
    icon: '🍃',
    description: 'Correntes aéreas intensas! Golpes Voador e Dragão (+45%) e Inseto (+25%) fortalecidos. Pedra (-20%).',
    boostedTypes: ['Flying', 'Dragon'],
    secondaryBoostedTypes: ['Bug', 'Grass'],
    weakenedTypes: ['Rock'],
    shinyMultiplier: 1.25,
    badgeClass: 'bg-emerald-950/85 border-emerald-400/70 text-emerald-200',
    ambientGlowClass: 'from-emerald-500/15 via-teal-900/10 to-transparent'
  }
};

// Base Regional Weather Pool per Route in Kanto (32 Authentic Zones)
export const ROUTE_WEATHER_POOLS: Record<number, { weather: WeatherType; weight: number }[]> = {
  1: [{ weather: 'Clear', weight: 45 }, { weather: 'Sunny', weight: 35 }, { weather: 'Windy', weight: 20 }],
  2: [{ weather: 'Windy', weight: 40 }, { weather: 'Clear', weight: 40 }, { weather: 'Rain', weight: 20 }],
  3: [{ weather: 'Rain', weight: 35 }, { weather: 'Fog', weight: 35 }, { weather: 'Clear', weight: 30 }],
  4: [{ weather: 'Sandstorm', weight: 60 }, { weather: 'Clear', weight: 40 }],
  5: [{ weather: 'Sunny', weight: 40 }, { weather: 'Windy', weight: 30 }, { weather: 'Clear', weight: 30 }],
  6: [{ weather: 'Fog', weight: 45 }, { weather: 'Sandstorm', weight: 35 }, { weather: 'Clear', weight: 20 }],
  7: [{ weather: 'Clear', weight: 40 }, { weather: 'Sunny', weight: 35 }, { weather: 'Rain', weight: 25 }],
  8: [{ weather: 'Rain', weight: 60 }, { weather: 'Thunderstorm', weight: 25 }, { weather: 'Clear', weight: 15 }],
  9: [{ weather: 'Sunny', weight: 40 }, { weather: 'Clear', weight: 35 }, { weather: 'Windy', weight: 25 }],
  10: [{ weather: 'Rain', weight: 40 }, { weather: 'Windy', weight: 30 }, { weather: 'Clear', weight: 30 }],
  11: [{ weather: 'Sandstorm', weight: 55 }, { weather: 'Fog', weight: 30 }, { weather: 'Clear', weight: 15 }],
  12: [{ weather: 'Thunderstorm', weight: 65 }, { weather: 'Rain', weight: 20 }, { weather: 'Clear', weight: 15 }],
  13: [{ weather: 'Sandstorm', weight: 55 }, { weather: 'Fog', weight: 30 }, { weather: 'Clear', weight: 15 }],
  14: [{ weather: 'Fog', weight: 70 }, { weather: 'Thunderstorm', weight: 15 }, { weather: 'Clear', weight: 15 }],
  15: [{ weather: 'Clear', weight: 45 }, { weather: 'Sunny', weight: 35 }, { weather: 'Rain', weight: 20 }],
  16: [{ weather: 'Fog', weight: 45 }, { weather: 'Thunderstorm', weight: 30 }, { weather: 'Clear', weight: 25 }],
  17: [{ weather: 'Sunny', weight: 50 }, { weather: 'Rain', weight: 30 }, { weather: 'Clear', weight: 20 }],
  18: [{ weather: 'Clear', weight: 60 }, { weather: 'Fog', weight: 40 }],
  19: [{ weather: 'Fog', weight: 65 }, { weather: 'Hail', weight: 20 }, { weather: 'Clear', weight: 15 }],
  20: [{ weather: 'Windy', weight: 50 }, { weather: 'Clear', weight: 50 }],
  21: [{ weather: 'Sunny', weight: 35 }, { weather: 'Rain', weight: 30 }, { weather: 'Clear', weight: 35 }],
  22: [{ weather: 'Fog', weight: 65 }, { weather: 'Rain', weight: 20 }, { weather: 'Clear', weight: 15 }],
  23: [{ weather: 'Thunderstorm', weight: 65 }, { weather: 'Rain', weight: 20 }, { weather: 'Clear', weight: 15 }],
  24: [{ weather: 'Rain', weight: 50 }, { weather: 'Thunderstorm', weight: 25 }, { weather: 'Clear', weight: 25 }],
  25: [{ weather: 'Hail', weight: 65 }, { weather: 'Rain', weight: 20 }, { weather: 'Clear', weight: 15 }],
  26: [{ weather: 'Sunny', weight: 50 }, { weather: 'Fog', weight: 35 }, { weather: 'Clear', weight: 15 }],
  27: [{ weather: 'Sunny', weight: 75 }, { weather: 'Sandstorm', weight: 15 }, { weather: 'Clear', weight: 10 }],
  28: [{ weather: 'Sandstorm', weight: 70 }, { weather: 'Sunny', weight: 20 }, { weather: 'Clear', weight: 10 }],
  29: [{ weather: 'Sandstorm', weight: 45 }, { weather: 'Sunny', weight: 30 }, { weather: 'Clear', weight: 25 }],
  30: [{ weather: 'Hail', weight: 30 }, { weather: 'Thunderstorm', weight: 30 }, { weather: 'Sunny', weight: 25 }, { weather: 'Clear', weight: 15 }],
  31: [{ weather: 'Hail', weight: 30 }, { weather: 'Thunderstorm', weight: 30 }, { weather: 'Sunny', weight: 25 }, { weather: 'Clear', weight: 15 }],
  32: [{ weather: 'Fog', weight: 45 }, { weather: 'Thunderstorm', weight: 40 }, { weather: 'Clear', weight: 15 }]
};

/**
 * Dynamically adjusts the route's weather probability table based on the active Time of Day
 * and Regional Biome (e.g. Night replaces intense Sun with Starry Clear / Night Fog; Dawn boosts mist/dew).
 */
export const getDynamicRouteWeatherPool = (
  routeId: number,
  timeOfDay: TimeOfDay = getRealTimeOfDay()
): { weather: WeatherType; weight: number }[] => {
  const basePool = ROUTE_WEATHER_POOLS[routeId] || [{ weather: 'Clear', weight: 100 }];
  const adjustedMap = new Map<WeatherType, number>();

  for (const entry of basePool) {
    let wType = entry.weather;
    let weight = entry.weight;

    if (timeOfDay === 'night') {
      // At night, Intense Sun converts into Starry Clear Sky or Night Mist (except inside volcanic Cinnabar Gym)
      if (wType === 'Sunny' && routeId !== 27) {
        wType = routeId === 14 || routeId === 3 || routeId === 26 ? 'Fog' : 'Clear';
      } else if (wType === 'Fog') {
        weight = Math.round(weight * 1.45);
      } else if (wType === 'Thunderstorm' || wType === 'Hail') {
        weight = Math.round(weight * 1.25);
      }
    } else if (timeOfDay === 'dawn') {
      if (wType === 'Fog' || wType === 'Clear') {
        weight = Math.round(weight * 1.35);
      } else if (wType === 'Sunny') {
        weight = Math.round(weight * 0.7);
      }
    } else if (timeOfDay === 'day') {
      if (wType === 'Sunny') {
        weight = Math.round(weight * 1.4);
      }
    } else if (timeOfDay === 'dusk') {
      if (wType === 'Windy' || wType === 'Thunderstorm' || wType === 'Sandstorm') {
        weight = Math.round(weight * 1.3);
      }
    }

    adjustedMap.set(wType, (adjustedMap.get(wType) || 0) + weight);
  }

  // Normalize weights to sum to 100%
  const entries = Array.from(adjustedMap.entries());
  const sum = entries.reduce((acc, [, val]) => acc + val, 0) || 100;
  return entries.map(([weather, val]) => ({
    weather,
    weight: Math.max(5, Math.round((val / sum) * 100))
  }));
};

export const getRoutePrimaryWeather = (routeId: number, timeOfDay?: TimeOfDay): WeatherType => {
  const pool = getDynamicRouteWeatherPool(routeId, timeOfDay);
  if (!pool || pool.length === 0) return 'Clear';
  return pool[0].weather;
};

export interface AtmosphericTelemetry {
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  pressureHpa: number;
  trendLabel: string;
  ecologyLabel: string;
  ecologyIcon: string;
  altitudeLabel: string;
}

export const NOCTURNAL_SPECIES_IDS = new Set<number>([
  23, 24, // Ekans, Arbok
  35, 36, // Clefairy, Clefable
  39, 40, // Jigglypuff, Wigglytuff
  41, 42, // Zubat, Golbat
  43, 44, 45, // Oddish line
  48, 49, // Venonat, Venomoth
  52, 53, // Meowth, Persian
  92, 93, 94, // Gastly, Haunter, Gengar
  96, 97, // Drowzee, Hypno
  104, 105, // Cubone, Marowak
  109, 110, // Koffing, Weezing
  150 // Mewtwo
]);

export const DIURNAL_SPECIES_IDS = new Set<number>([
  1, 2, 3, // Bulbasaur line
  4, 5, 6, // Charmander line
  10, 12, // Caterpie, Butterfree
  16, 17, 18, // Pidgey line
  21, 22, // Spearow, Fearow
  25, 26, // Pikachu, Raichu
  58, 59, // Growlithe, Arcanine
  77, 78, // Ponyta, Rapidash
  84, 85, // Doduo, Dodrio
  123, // Scyther
  128 // Tauros
]);

export const getSpeciesEcologyTag = (pokemonId: number): { id: 'nocturnal' | 'diurnal' | 'any'; label: string; icon: string } => {
  if (NOCTURNAL_SPECIES_IDS.has(pokemonId)) {
    return { id: 'nocturnal', label: 'Hábito Noturno', icon: '🌙' };
  }
  if (DIURNAL_SPECIES_IDS.has(pokemonId)) {
    return { id: 'diurnal', label: 'Hábito Diurno', icon: '☀️' };
  }
  return { id: 'any', label: 'Ativo o Dia Todo', icon: '🌗' };
};

// Realistic Markov adjacency: weather transitions smoothly along plausible atmospheric states
const WEATHER_TRANSITION_AFFINITY: Record<WeatherType, WeatherType[]> = {
  Clear: ['Clear', 'Sunny', 'Windy', 'Fog'],
  Sunny: ['Sunny', 'Clear', 'Windy', 'Sandstorm'],
  Windy: ['Windy', 'Clear', 'Rain', 'Sandstorm', 'Fog'],
  Rain: ['Rain', 'Thunderstorm', 'Fog', 'Windy', 'Clear'],
  Thunderstorm: ['Thunderstorm', 'Rain', 'Windy', 'Fog'],
  Fog: ['Fog', 'Clear', 'Rain', 'Windy'],
  Sandstorm: ['Sandstorm', 'Windy', 'Sunny', 'Clear'],
  Hail: ['Hail', 'Fog', 'Windy', 'Rain', 'Clear']
};

export const rollRouteWeather = (
  routeId: number,
  timeOfDay?: TimeOfDay,
  previousWeather?: WeatherType
): WeatherType => {
  const tod = timeOfDay || getRealTimeOfDay();
  const pool = getDynamicRouteWeatherPool(routeId, tod);
  const affinities = previousWeather ? WEATHER_TRANSITION_AFFINITY[previousWeather] : null;

  // Weight transitions smoothly: staying or shifting to an adjacent weather state is far more realistic
  const weighted = pool.map(item => {
    let w = item.weight;
    if (previousWeather) {
      if (item.weather === previousWeather) {
        w = Math.round(w * 1.45);
      } else if (affinities && affinities.includes(item.weather)) {
        w = Math.round(w * 1.25);
      } else {
        w = Math.max(2, Math.round(w * 0.35));
      }
    }
    return { weather: item.weather, weight: w };
  });

  const total = weighted.reduce((acc, item) => acc + item.weight, 0);
  let r = Math.random() * total;
  for (const item of weighted) {
    if (r < item.weight) return item.weather;
    r -= item.weight;
  }
  return weighted[0]?.weather || 'Clear';
};

export const getNextWeatherDurationSeconds = (routeId: number): number => {
  // Realistic weather front persistence: 2 to 4 minutes (indoor/subterranean zones stay stable longer)
  const isStableMicroclimate = [4, 6, 8, 11, 12, 13, 17, 18, 19, 22, 27, 28, 32].includes(routeId);
  const minSec = isStableMicroclimate ? 160 : 110;
  const spread = isStableMicroclimate ? 110 : 120;
  return minSec + Math.floor(Math.random() * spread);
};

export const getAtmosphericTelemetry = (
  routeId: number,
  weather?: WeatherType,
  timeOfDay?: TimeOfDay
): AtmosphericTelemetry => {
  const tod = timeOfDay || getRealTimeOfDay();
  const w = weather || getRoutePrimaryWeather(routeId, tod);

  // Regional base temperature (°C)
  let baseTemp = 22;
  let baseHumidity = 56;
  let baseWind = 11;
  let altitudeLabel = 'Planície • 45m';

  if (routeId === 25) {
    baseTemp = -2; baseHumidity = 78; baseWind = 26; altitudeLabel = 'Gruta Glacial • 12m';
  } else if (routeId === 26 || routeId === 27) {
    baseTemp = 34; baseHumidity = 42; baseWind = 16; altitudeLabel = 'Ilha Vulcânica • 185m';
  } else if (routeId === 29 || routeId === 30) {
    baseTemp = 12; baseHumidity = 48; baseWind = 24; altitudeLabel = 'Planalto Alpino • 1.240m';
  } else if (routeId === 6 || routeId === 11 || routeId === 13 || routeId === 32) {
    baseTemp = 15; baseHumidity = 72; baseWind = 5; altitudeLabel = 'Subterrâneo • -60m';
  } else if (routeId === 3) {
    baseTemp = 19; baseHumidity = 80; baseWind = 8; altitudeLabel = 'Floresta Densa • 110m';
  } else if (routeId === 14) {
    baseTemp = 14; baseHumidity = 76; baseWind = 9; altitudeLabel = 'Colina Nebulosa • 210m';
  } else if (routeId === 7 || routeId === 8 || routeId === 10 || routeId === 24) {
    baseTemp = 23; baseHumidity = 74; baseWind = 20; altitudeLabel = 'Zona Costeira • 8m';
  } else if (routeId === 21 || routeId === 22) {
    baseTemp = 28; baseHumidity = 82; baseWind = 14; altitudeLabel = 'Reserva Tropical • 30m';
  } else if (routeId === 23) {
    baseTemp = 21; baseHumidity = 60; baseWind = 19; altitudeLabel = 'Complexo Industrial • 65m';
  } else if (routeId === 15 || routeId === 16 || routeId === 17 || routeId === 18 || routeId === 19) {
    baseTemp = 24; baseHumidity = 54; baseWind = 12; altitudeLabel = 'Metrópole Central • 90m';
  } else if (routeId === 31) {
    baseTemp = 16; baseHumidity = 66; baseWind = 34; altitudeLabel = 'Santuário Elemental • 640m';
  }

  // Time-of-day diurnal thermal curve
  const todTempDelta = tod === 'day' ? 4 : tod === 'dusk' ? 0 : tod === 'dawn' ? -4 : -6;
  const todHumDelta = tod === 'dawn' ? 12 : tod === 'night' ? 9 : tod === 'day' ? -8 : 2;

  // Weather thermal / wind / pressure modifiers
  const weatherTempDelta: Record<WeatherType, number> = {
    Clear: 0, Sunny: 5, Rain: -3, Thunderstorm: -4, Sandstorm: 3, Hail: -8, Fog: -2, Windy: -2
  };
  const weatherHumDelta: Record<WeatherType, number> = {
    Clear: -4, Sunny: -16, Rain: 26, Thunderstorm: 30, Sandstorm: -28, Hail: 14, Fog: 24, Windy: -6
  };
  const weatherWindDelta: Record<WeatherType, number> = {
    Clear: 0, Sunny: -2, Rain: 10, Thunderstorm: 24, Sandstorm: 28, Hail: 18, Fog: -5, Windy: 26
  };
  const weatherPressure: Record<WeatherType, number> = {
    Clear: 1018, Sunny: 1022, Rain: 1006, Thunderstorm: 996, Sandstorm: 1004, Hail: 1001, Fog: 1013, Windy: 1009
  };
  const weatherTrend: Record<WeatherType, string> = {
    Clear: 'Pressão estável • Céu aberto',
    Sunny: 'Alta pressão • Radiação solar intensa',
    Rain: 'Frente úmida ativa • Precipitação contínua',
    Thunderstorm: 'Baixa pressão • Descargas elétricas na região',
    Sandstorm: 'Ventos secos • Partículas minerais em suspensão',
    Hail: 'Massa polar • Congelamento atmosférico',
    Fog: 'Inversão térmica • Visibilidade reduzida',
    Windy: 'Correntes de jato • Rajadas intensas'
  };

  const temperatureC = Math.round(baseTemp + todTempDelta + weatherTempDelta[w]);
  const humidityPct = Math.max(15, Math.min(99, Math.round(baseHumidity + todHumDelta + weatherHumDelta[w])));
  const windKmh = Math.max(2, Math.round(baseWind + weatherWindDelta[w]));

  const ecology =
    tod === 'night'
      ? { label: 'Fauna Noturna Ativa (+65% encontro)', icon: '🌙' }
      : tod === 'dusk'
      ? { label: 'Transição Crepuscular (Fauna Mista)', icon: '🌇' }
      : tod === 'dawn'
      ? { label: 'Despertar Matinal (+35% Diurnos)', icon: '🌅' }
      : { label: 'Fauna Diurna Ativa (+45% encontro)', icon: '☀️' };

  return {
    temperatureC,
    humidityPct,
    windKmh,
    pressureHpa: weatherPressure[w],
    trendLabel: weatherTrend[w],
    ecologyLabel: ecology.label,
    ecologyIcon: ecology.icon,
    altitudeLabel
  };
};

export const getWeatherInfo = (weather?: WeatherType, routeId = 1, timeOfDay?: TimeOfDay): WeatherInfo => {
  const tod = timeOfDay || getRealTimeOfDay();
  const resolved = weather || getRoutePrimaryWeather(routeId, tod);
  const base = WEATHER_DB[resolved] || WEATHER_DB.Clear;
  if (resolved === 'Clear' && tod === 'night') {
    return {
      ...base,
      name: 'Céu Estrelado',
      icon: '🌌',
      description: 'Noite limpa e estrelada em Kanto! Golpes Noturnos/Fantasma/Psíquico e Normais fortalecidos.'
    };
  }
  if (resolved === 'Clear' && tod === 'dawn') {
    return {
      ...base,
      name: 'Alvorada Serena',
      icon: '🌅',
      description: 'Brisa fresca do amanhecer em Kanto! Golpes Normais, Lutadores e Voadores fortalecidos.'
    };
  }
  if (resolved === 'Clear' && tod === 'dusk') {
    return {
      ...base,
      name: 'Céu Crepuscular',
      icon: '🌇',
      description: 'Pôr do sol dourado sobre Kanto! Golpes Normais, Lutadores e Dragão fortalecidos.'
    };
  }
  return base;
};

export const getWeatherMoveMultiplier = (
  weather: WeatherType | undefined,
  moveType: ElementType,
  routeId = 1,
  timeOfDay?: TimeOfDay
): number => {
  const tod = timeOfDay || getRealTimeOfDay();
  const info = getWeatherInfo(weather, routeId, tod);
  const todInfo = TIME_OF_DAY_DB[tod];
  let mult = 1.0;

  if (info.boostedTypes.includes(moveType)) {
    mult = info.id === 'Clear' ? 1.2 : 1.5;
  } else if (info.secondaryBoostedTypes.includes(moveType)) {
    mult = 1.25;
  } else if (info.weakenedTypes.includes(moveType)) {
    mult = 0.75;
  }

  // Time-of-day elemental resonance bonus (+15% extra if move matches active time of day)
  if (todInfo.boostedTypes.includes(moveType)) {
    mult = Number((mult * 1.15).toFixed(2));
  }

  return mult;
};

export const getWeatherEncounterWeightMultiplier = (
  weather: WeatherType | undefined,
  pokemonTypes: ElementType[],
  routeId = 1,
  timeOfDay?: TimeOfDay,
  pokemonId?: number
): number => {
  const tod = timeOfDay || getRealTimeOfDay();
  const info = getWeatherInfo(weather, routeId, tod);
  const todInfo = TIME_OF_DAY_DB[tod];
  let weight = 1.0;

  if (pokemonTypes.some(t => info.boostedTypes.includes(t))) {
    weight = 2.1;
  } else if (pokemonTypes.some(t => info.secondaryBoostedTypes.includes(t))) {
    weight = 1.45;
  } else if (pokemonTypes.some(t => info.weakenedTypes.includes(t))) {
    weight = 0.72;
  }

  // Nocturnal / Diurnal ecological spawn realism
  if (pokemonId !== undefined) {
    if (NOCTURNAL_SPECIES_IDS.has(pokemonId)) {
      if (tod === 'night') weight *= 1.65;
      else if (tod === 'dusk') weight *= 1.3;
      else if (tod === 'day') weight *= 0.65;
    } else if (DIURNAL_SPECIES_IDS.has(pokemonId)) {
      if (tod === 'day') weight *= 1.45;
      else if (tod === 'dawn') weight *= 1.35;
      else if (tod === 'night') weight *= 0.7;
    }
  }

  // Time-of-day elemental resonance
  if (pokemonTypes.some(t => todInfo.boostedTypes.includes(t))) {
    weight *= 1.25;
  }

  return weight;
};
