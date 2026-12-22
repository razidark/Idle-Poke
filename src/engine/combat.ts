import { GameState, PokemonInstance, BallType, CatchSettings, WeatherType, Inventory, FallbackStrategy, TimeOfDay, AilmentType, PokemonIVs, PokemonNatureId } from '../types';
import { POKEMON_DB, ROUTES } from '../data/pokemon';
import { getMovesForType, MOVES, Move } from '../data/moves';
import {
  NATURES,
  ABILITIES,
  rollRandomNature,
  rollPokemonIVs,
  resolveAbilityForSpecies
} from '../data/rpgSystems';
import { getMultiplier, getStabMultiplier } from './typeChart';
import {
  getWeatherInfo,
  getWeatherMoveMultiplier,
  getWeatherEncounterWeightMultiplier,
  rollRouteWeather,
  getNextWeatherDurationSeconds,
  getAtmosphericTelemetry,
  getRoutePrimaryWeather,
  getRealTimeOfDay,
  TIME_OF_DAY_DB
} from './weather';

export const getEffectiveCatchSettings = (state: GameState): CatchSettings => {
  const cs = state.settings?.catchSettings;
  const isV2 = state.settings?.catchFilterVersion === 2;

  return {
    enabled: cs ? cs.enabled !== false : state.settings?.catchMode !== 'None',
    catchUncaught: cs ? cs.catchUncaught !== false : true,
    catchShiny: cs ? cs.catchShiny !== false : true,
    // Never default catchDuplicates to true from legacy v1 saves unless explicitly set in v2
    catchDuplicates: isV2 && cs ? Boolean(cs.catchDuplicates) : false,
    uncaughtBall: cs?.uncaughtBall || state.settings?.uncaughtBall || 'greatBall',
    shinyBall: cs?.shinyBall || state.settings?.shinyBall || 'ultraBall',
    duplicateBall: cs?.duplicateBall || state.settings?.useBall || 'pokeBall',
    fallbackStrategy: cs?.fallbackStrategy || 'superior'
  };
};

export const isSpeciesAlreadyCaught = (state: GameState, pokemonId: number): boolean => {
  const targetId = Number(pokemonId);
  if ((state.caught || []).some(id => Number(id) === targetId)) return true;
  if ((state.party || []).some(p => Number(p.pokemonId) === targetId)) return true;
  if ((state.pc || []).some(p => Number(p.pokemonId) === targetId)) return true;
  return false;
};

export const LEGENDARY_IDS = [144, 145, 146, 150, 151];

export const getPokemonPowerScore = (p: PokemonInstance): number => {
  return (
    p.level * 120 +
    p.attack * 2 +
    p.defense * 2 +
    p.maxHp +
    (p.isShiny ? 25000 : 0) +
    (p.prestigeLevel || 0) * 5000 +
    (p.isBred ? 1500 : 0)
  );
};

export const getWeakerDuplicatesToRelease = (
  party: PokemonInstance[],
  pc: PokemonInstance[]
): {
  weakerDuplicates: PokemonInstance[];
  rewardDollars: number;
  rewardCandies: number;
  upgradablePartyCount: number;
} => {
  const allOwned = [...party, ...pc];
  const speciesCount: Record<number, number> = {};
  const bestUidPerSpecies: Record<number, string> = {};

  for (const p of allOwned) {
    speciesCount[p.pokemonId] = (speciesCount[p.pokemonId] || 0) + 1;
    const currentBestUid = bestUidPerSpecies[p.pokemonId];
    if (!currentBestUid) {
      bestUidPerSpecies[p.pokemonId] = p.uid;
    } else {
      const prevBest = allOwned.find(x => x.uid === currentBestUid);
      if (prevBest && getPokemonPowerScore(p) > getPokemonPowerScore(prevBest)) {
        bestUidPerSpecies[p.pokemonId] = p.uid;
      }
    }
  }

  // Count how many party members have a strictly stronger duplicate sitting in the PC
  let upgradablePartyCount = 0;
  for (const partyPok of party) {
    const bestUid = bestUidPerSpecies[partyPok.pokemonId];
    if (bestUid && bestUid !== partyPok.uid && pc.some(pcPok => pcPok.uid === bestUid)) {
      upgradablePartyCount++;
    }
  }

  // Weaker duplicates in PC (or if the strongest copy is in PC and a weaker copy is in Party, we still keep at least 1 copy per species and never delete Shinies or Prestiged Pokémon)
  const partySpeciesSet = new Set(party.map(p => p.pokemonId));
  const keptPcBestUidPerSpecies: Record<number, string> = {};

  for (const p of pc) {
    if (partySpeciesSet.has(p.pokemonId)) continue; // Already have 1 in party
    const curUid = keptPcBestUidPerSpecies[p.pokemonId];
    if (!curUid) {
      keptPcBestUidPerSpecies[p.pokemonId] = p.uid;
    } else {
      const prev = pc.find(x => x.uid === curUid);
      if (prev && getPokemonPowerScore(p) > getPokemonPowerScore(prev)) {
        keptPcBestUidPerSpecies[p.pokemonId] = p.uid;
      }
    }
  }

  const weakerDuplicates = pc.filter(p => {
    if (p.isShiny) return false;
    if (p.prestigeLevel && p.prestigeLevel > 0) return false;
    if (p.isBred) return false;
    if ((speciesCount[p.pokemonId] || 0) <= 1) return false;
    // If species is in party, any non-shiny/non-prestige copy in PC that isn't stronger than party is a weaker duplicate (and if we auto-promote, the weaker one goes to PC and gets released!)
    if (partySpeciesSet.has(p.pokemonId)) {
      return true;
    }
    return keptPcBestUidPerSpecies[p.pokemonId] !== p.uid;
  });

  const rewardDollars = weakerDuplicates.reduce((sum, p) => sum + 250 + p.level * 15, 0);
  const rewardCandies = Math.floor(weakerDuplicates.length / 5);

  return {
    weakerDuplicates,
    rewardDollars,
    rewardCandies,
    upgradablePartyCount
  };
};

export const promoteStrongestAndCleanWeakerDuplicates = (
  party: PokemonInstance[],
  pc: PokemonInstance[]
): {
  nextParty: PokemonInstance[];
  nextPc: PokemonInstance[];
  releasedCount: number;
  promotedCount: number;
  rewardDollars: number;
  rewardCandies: number;
} => {
  let workingParty = [...party];
  let workingPc = [...pc];
  let promotedCount = 0;

  // Step 1: If a species in Party has a stronger copy in PC, swap them so Party always holds the strongest copy!
  workingParty = workingParty.map(partyPok => {
    const sameSpeciesInPc = workingPc.filter(p => p.pokemonId === partyPok.pokemonId);
    if (sameSpeciesInPc.length === 0) return partyPok;
    let bestCandidate = partyPok;
    for (const cand of sameSpeciesInPc) {
      if (getPokemonPowerScore(cand) > getPokemonPowerScore(bestCandidate)) {
        bestCandidate = cand;
      }
    }
    if (bestCandidate.uid !== partyPok.uid) {
      promotedCount++;
      const pcIdx = workingPc.findIndex(p => p.uid === bestCandidate.uid);
      if (pcIdx !== -1) {
        workingPc[pcIdx] = partyPok;
      }
      return bestCandidate;
    }
    return partyPok;
  });

  // Step 2: Now remove all weaker duplicates from workingPc
  const { weakerDuplicates, rewardDollars, rewardCandies } = getWeakerDuplicatesToRelease(
    workingParty,
    workingPc
  );
  const removeUids = new Set(weakerDuplicates.map(p => p.uid));
  const finalPc = workingPc.filter(p => !removeUids.has(p.uid));

  return {
    nextParty: workingParty,
    nextPc: finalPc,
    releasedCount: removeUids.size,
    promotedCount,
    rewardDollars,
    rewardCandies
  };
};

export const resolveBallToUse = (
  inventory: Inventory,
  preferredBall: BallType,
  fallbackStrategy: FallbackStrategy
): BallType | null => {
  if (preferredBall === 'masterBall') {
    if ((inventory.masterBall || 0) > 0) return 'masterBall';
    if (fallbackStrategy !== 'none') {
      if ((inventory.ultraBall || 0) > 0) return 'ultraBall';
      if ((inventory.greatBall || 0) > 0) return 'greatBall';
      if ((inventory.pokeBall || 0) > 0) return 'pokeBall';
    }
    return null;
  }

  const ballLadder: BallType[] = ['pokeBall', 'greatBall', 'ultraBall'];
  if ((inventory[preferredBall] || 0) > 0) {
    return preferredBall;
  }
  if (fallbackStrategy === 'superior') {
    const currIdx = ballLadder.indexOf(preferredBall);
    for (let i = currIdx + 1; i < ballLadder.length; i++) {
      if ((inventory[ballLadder[i]] || 0) > 0) {
        return ballLadder[i];
      }
    }
    // If no higher tier ball is available, fall back to lower normal balls instead of silently failing
    for (let i = currIdx - 1; i >= 0; i--) {
      if ((inventory[ballLadder[i]] || 0) > 0) {
        return ballLadder[i];
      }
    }
  } else if (fallbackStrategy === 'inferior') {
    const currIdx = ballLadder.indexOf(preferredBall);
    for (let i = currIdx - 1; i >= 0; i--) {
      if ((inventory[ballLadder[i]] || 0) > 0) {
        return ballLadder[i];
      }
    }
    for (let i = currIdx + 1; i < ballLadder.length; i++) {
      if ((inventory[ballLadder[i]] || 0) > 0) {
        return ballLadder[i];
      }
    }
  }
  return null;
};

export const evaluateCatchDecision = (
  state: GameState,
  enemy: PokemonInstance
): {
  shouldCatch: boolean;
  reason: 'shiny' | 'uncaught' | 'duplicate' | 'disabled' | 'duplicate_blocked' | 'uncaught_blocked' | 'shiny_blocked';
  preferredBall: BallType;
  isAlreadyCaught: boolean;
} => {
  const catchSettings = getEffectiveCatchSettings(state);
  const isAlreadyCaught = isSpeciesAlreadyCaught(state, enemy.pokemonId);
  const isLegendary = LEGENDARY_IDS.includes(Number(enemy.pokemonId));
  const hasMasterBall = (state.inventory?.masterBall || 0) > 0;

  if (!catchSettings.enabled) {
    return {
      shouldCatch: false,
      reason: 'disabled',
      preferredBall: 'pokeBall',
      isAlreadyCaught
    };
  }

  // 1. Shiny check has highest priority
  if (enemy.isShiny) {
    if (catchSettings.catchShiny) {
      return {
        shouldCatch: true,
        reason: 'shiny',
        preferredBall: isLegendary && hasMasterBall ? 'masterBall' : (catchSettings.shinyBall || 'ultraBall'),
        isAlreadyCaught
      };
    }
    return {
      shouldCatch: false,
      reason: 'shiny_blocked',
      preferredBall: catchSettings.shinyBall || 'ultraBall',
      isAlreadyCaught
    };
  }

  // 2. Uncaught (New species) vs Duplicate (Already caught species)
  if (!isAlreadyCaught) {
    if (catchSettings.catchUncaught) {
      return {
        shouldCatch: true,
        reason: 'uncaught',
        preferredBall: isLegendary && hasMasterBall ? 'masterBall' : (catchSettings.uncaughtBall || 'greatBall'),
        isAlreadyCaught: false
      };
    }
    return {
      shouldCatch: false,
      reason: 'uncaught_blocked',
      preferredBall: catchSettings.uncaughtBall || 'greatBall',
      isAlreadyCaught: false
    };
  } else {
    if (catchSettings.catchDuplicates) {
      return {
        shouldCatch: true,
        reason: 'duplicate',
        preferredBall: isLegendary && hasMasterBall ? 'masterBall' : (catchSettings.duplicateBall || 'pokeBall'),
        isAlreadyCaught: true
      };
    }
    return {
      shouldCatch: false,
      reason: 'duplicate_blocked',
      preferredBall: catchSettings.duplicateBall || 'pokeBall',
      isAlreadyCaught: true
    };
  }
};

export const buildFullMovePp = (moves?: string[]): Record<string, number> => {
  const ppMap: Record<string, number> = {};
  for (const mId of moves && moves.length > 0 ? moves : ['tackle']) {
    const m = MOVES[mId] || MOVES['tackle'];
    ppMap[mId] = m ? m.pp : 35;
  }
  return ppMap;
};

export const getMoveCurrentPp = (pok: PokemonInstance, moveId: string): number => {
  const maxPp = MOVES[moveId]?.pp ?? 35;
  if (!pok.movePp || typeof pok.movePp[moveId] !== 'number') {
    return maxPp;
  }
  return Math.max(0, pok.movePp[moveId]);
};

export const restorePokemonFull = (pok: PokemonInstance): PokemonInstance => {
  const moves = pok.moves && pok.moves.length > 0 ? pok.moves : ['tackle'];
  return {
    ...pok,
    currentHp: pok.maxHp,
    status: 'healthy',
    ailment: undefined,
    ailmentTurns: undefined,
    statStages: undefined,
    movePp: buildFullMovePp(moves),
    selectedMove: pok.selectedMove && moves.includes(pok.selectedMove) ? pok.selectedMove : moves[0]
  };
};

export const computePokemonStats = (
  pokemonId: number,
  level: number,
  isShiny: boolean,
  nature?: PokemonNatureId,
  ivs?: PokemonIVs,
  prestigeLevel = 0,
  isBred = false
): { maxHp: number; attack: number; defense: number } => {
  const base = POKEMON_DB[pokemonId] || POKEMON_DB[4];
  const shinyMult = isShiny ? 1.35 : 1.0;
  const prestigeMult = 1 + Math.max(0, prestigeLevel) * 0.25;
  const bredMult = isBred ? 1.15 : 1.0;
  const nat = nature && NATURES[nature] ? NATURES[nature] : NATURES.hardy;
  const ivHp = ivs?.hp ?? 15;
  const ivAtk = ivs?.atk ?? 15;
  const ivDef = ivs?.def ?? 15;

  // IVs scale stats cleanly up to +22% at 31 IV
  const ivHpMult = 0.94 + (ivHp / 31) * 0.28;
  const ivAtkMult = 0.94 + (ivAtk / 31) * 0.28;
  const ivDefMult = 0.94 + (ivDef / 31) * 0.28;

  const growth = (1 + level * 0.1) * shinyMult * prestigeMult * bredMult;
  return {
    maxHp: Math.max(10, Math.floor(base.baseHp * growth * nat.hpMult * ivHpMult)),
    attack: Math.max(5, Math.floor(base.baseAttack * growth * nat.atkMult * ivAtkMult)),
    defense: Math.max(5, Math.floor(base.baseDefense * growth * nat.defMult * ivDefMult))
  };
};

export const generatePokemon = (
  id: number,
  level: number,
  forceShiny = false,
  shinyChanceMultiplier = 1.0
): PokemonInstance => {
  const base = POKEMON_DB[id];
  const isShiny = forceShiny || Math.random() < 0.015 * shinyChanceMultiplier; // 1.5% base shiny chance * weather multiplier
  const isLegendary = LEGENDARY_IDS.includes(id);
  const nature = rollRandomNature();
  const ivs = rollPokemonIVs(isLegendary ? 'legendary' : isShiny ? 'shiny' : 'wild');
  const ability = resolveAbilityForSpecies(id, base.types);
  const { maxHp, attack, defense } = computePokemonStats(id, level, isShiny, nature, ivs, 0, false);

  // Assign up to 4 moves based on type
  const availableMoves = [...getMovesForType(base.types[0]), ...(base.types[1] ? getMovesForType(base.types[1]) : [])];
  // fallback to tackle if none
  if (availableMoves.length === 0) availableMoves.push('tackle');
  // pick up to 4 distinct
  const moves = Array.from(new Set(availableMoves)).sort(() => Math.random() - 0.5).slice(0, 4);

  return {
    uid: Math.random().toString(36).substring(2, 11),
    pokemonId: id,
    name: base.name,
    level,
    currentHp: maxHp,
    maxHp,
    attack,
    defense,
    xp: 0,
    xpToNextLevel: level * 100,
    isShiny,
    status: 'healthy',
    moves,
    movePp: buildFullMovePp(moves),
    selectedMove: moves[0],
    nature,
    ivs,
    ability,
    heldItem: null
  };
};

export const checkLevelUpAndEvolve = (pok: PokemonInstance, logs: string[]): PokemonInstance => {
  let p = { ...pok };
  
  while (p.xp >= p.xpToNextLevel) {
    p.level += 1;
    p.xp -= p.xpToNextLevel;
    p.xpToNextLevel = Math.floor(p.xpToNextLevel * 1.2);
    
    let currentBase = POKEMON_DB[p.pokemonId];
    if (!currentBase) break;
    
    const stats = computePokemonStats(p.pokemonId, p.level, p.isShiny, p.nature, p.ivs, p.prestigeLevel || 0, Boolean(p.isBred));
    p.maxHp = stats.maxHp;
    p.attack = stats.attack;
    p.defense = stats.defense;
    p.currentHp = p.maxHp;
    p.ailment = undefined;
    p.ailmentTurns = undefined;
    p.movePp = buildFullMovePp(p.moves);
    logs.unshift(`✨ ${p.name} subiu para o nível ${p.level}!`);
    playLevelUpSound();

    // Check newly unlocked learnset moves at this level
    if (currentBase.learnset) {
      const unlockedAtLevel = currentBase.learnset.filter(l => l.level === p.level && MOVES[l.moveId]);
      for (const entry of unlockedAtLevel) {
        const curMoves = p.moves ? [...p.moves] : ['tackle'];
        if (!curMoves.includes(entry.moveId)) {
          const learnedMove = MOVES[entry.moveId];
          if (curMoves.length < 4) {
            curMoves.push(entry.moveId);
            p.moves = curMoves;
            p.movePp = { ...(p.movePp || {}), [entry.moveId]: learnedMove.pp };
            logs.unshift(`📖 ${p.name} aprendeu o golpe ${learnedMove.name}!`);
          } else {
            logs.unshift(`💡 ${p.name} pode aprender ${learnedMove.name} no menu ✎ Golpes!`);
          }
        }
      }
    }
    
    // Check Evolution
    if (currentBase.evolutionLevel && p.level >= currentBase.evolutionLevel && currentBase.evolvesTo) {
      const evData = POKEMON_DB[currentBase.evolvesTo];
      if (evData) {
        logs.unshift(`🌟 O quê?! ${p.name} evoluiu para ${evData.name}!`);
        p.pokemonId = evData.id;
        p.name = evData.name;
        p.ability = resolveAbilityForSpecies(evData.id, evData.types);
        const evStats = computePokemonStats(evData.id, p.level, p.isShiny, p.nature, p.ivs, p.prestigeLevel || 0, Boolean(p.isBred));
        p.maxHp = evStats.maxHp;
        p.attack = evStats.attack;
        p.defense = evStats.defense;
        p.currentHp = p.maxHp;
        p.movePp = buildFullMovePp(p.moves);
        playPokemonCry(evData.id, { pan: -0.25, force: true });
      }
    }
  }
  return p;
};

export const spawnEnemy = (
  routeId: number,
  weather?: WeatherType,
  shinyBonusRank: number = 0,
  timeOfDayMode?: 'real' | TimeOfDay,
  isVip: boolean = false
): PokemonInstance => {
  const route = ROUTES[routeId];
  const tod = getRealTimeOfDay(timeOfDayMode);
  const todInfo = TIME_OF_DAY_DB[tod];
  const weatherInfo = getWeatherInfo(weather, routeId, tod);
  const pool = route.encounterPool.map(enc => {
    const base = POKEMON_DB[enc.pokemonId];
    const wMult = base ? getWeatherEncounterWeightMultiplier(weatherInfo.id, base.types, routeId, tod, enc.pokemonId) : 1.0;
    return {
      ...enc,
      effectiveWeight: enc.weight * wMult
    };
  });
  const totalWeight = pool.reduce((sum, e) => sum + e.effectiveWeight, 0);
  let random = Math.random() * totalWeight;
  let selectedId = pool[0].pokemonId;
  for (const encounter of pool) {
    if (random < encounter.effectiveWeight) {
      selectedId = encounter.pokemonId;
      break;
    }
    random -= encounter.effectiveWeight;
  }
  const selectedBase = POKEMON_DB[selectedId];
  const isWeatherBoosted = selectedBase && selectedBase.types.some(t => weatherInfo.boostedTypes.includes(t));
  // Enemy level varies around recommended level (+1 bonus if weather-favored!)
  const variance = Math.floor(Math.random() * 3) - 1 + (isWeatherBoosted ? 1 : 0);
  const level = Math.max(1, route.recommendedLevel + variance);
  const vipShinyMult = isVip ? 1.5 : 1.0;
  const totalShinyMult = weatherInfo.shinyMultiplier * todInfo.shinyBonus * (1 + shinyBonusRank * 0.5) * vipShinyMult;
  return generatePokemon(selectedId, level, false, totalShinyMult);
};

import {
  playHitSound,
  playFaintSound,
  playCatchSound,
  playLevelUpSound,
  playElementalMoveSound,
  playShinySparkleSound,
  playEggHatchSound,
  playPokemonCry,
  playAbilityTriggerSound
} from '../utils/audio';

export const GYM_BADGES: Record<number, { name: string; icon: string; leader: string }> = {
  4: { name: 'Boulder Badge', icon: '🪨', leader: 'Brock' },
  8: { name: 'Cascade Badge', icon: '💧', leader: 'Misty' },
  12: { name: 'Thunder Badge', icon: '⚡', leader: 'Lt. Surge' },
  17: { name: 'Rainbow Badge', icon: '🌈', leader: 'Erika' },
  18: { name: 'Silph Co. Honor', icon: '🏢', leader: 'Presidente da Silph Co.' },
  19: { name: 'Marsh Badge', icon: '🔮', leader: 'Sabrina' },
  22: { name: 'Soul Badge', icon: '💜', leader: 'Koga' },
  27: { name: 'Volcano Badge', icon: '🌋', leader: 'Blaine' },
  28: { name: 'Earth Badge', icon: '🌍', leader: 'Giovanni' },
  30: { name: 'Champion Trophy', icon: '🏆', leader: 'Elite Four & Campeão' },
};

export const TOTAL_GAME_STAGES = 32;

export interface StageInfo {
  number: number;
  name: string;
  type: 'route' | 'gym' | 'event' | 'raid';
  isUnlocked: boolean;
  isCleared: boolean;
  kills: number;
  requiredKills: number;
  badgeReward?: string;
  leaderName?: string;
  landmarkName?: string;
}

export const getStageInfo = (routeId: number, state: GameState): StageInfo => {
  const route = ROUTES[routeId];
  const kills = state.routeKills?.[routeId] || 0;
  const isUnlocked = routeId === 1 || (state.routeKills?.[routeId - 1] || 0) >= 10;
  const reqKills = (route?.type === 'gym' || route?.type === 'raid') ? 1 : 10;
  const isCleared = kills >= reqKills || kills > 0;
  return {
    number: routeId,
    name: route?.name || `Zona #${routeId}`,
    type: (route?.type || 'route') as 'route' | 'gym' | 'event' | 'raid',
    isUnlocked,
    isCleared,
    kills,
    requiredKills: reqKills,
    badgeReward: route?.badgeReward,
    leaderName: route?.leaderName,
    landmarkName: route?.landmarkName
  };
};

export interface GameStagesProgress {
  totalStages: number;
  clearedCount: number;
  isAllCleared: boolean;
  clearedStages: number[];
  pendingStages: number[];
  hasChampionBadge: boolean;
  progressPercent: number;
  stages: StageInfo[];
  clearedGyms: number;
  totalGyms: number;
  clearedRaids: number;
  totalRaids: number;
  clearedRoutes: number;
  totalRoutes: number;
}

export const getGameStagesProgress = (state: GameState): GameStagesProgress => {
  const allRouteIds = Object.keys(ROUTES).map(Number).sort((a, b) => a - b);
  const totalStages = allRouteIds.length || TOTAL_GAME_STAGES;
  const stages = allRouteIds.map(id => getStageInfo(id, state));
  const clearedStages = stages.filter(s => s.isCleared).map(s => s.number);
  const pendingStages = stages.filter(s => !s.isCleared).map(s => s.number);
  const clearedCount = clearedStages.length;
  const isAllCleared = clearedCount >= totalStages && pendingStages.length === 0;
  const progressPercent = Math.min(100, Math.round((clearedCount / totalStages) * 100));
  const hasChampionBadge = Boolean((state.badges || []).includes('Champion Trophy'));

  const gymStages = stages.filter(s => s.type === 'gym');
  const raidStages = stages.filter(s => s.type === 'raid');
  const routeStages = stages.filter(s => s.type === 'route' || s.type === 'event');

  return {
    totalStages,
    clearedCount,
    isAllCleared,
    clearedStages,
    pendingStages,
    hasChampionBadge,
    progressPercent,
    stages,
    clearedGyms: gymStages.filter(s => s.isCleared).length,
    totalGyms: gymStages.length,
    clearedRaids: raidStages.filter(s => s.isCleared).length,
    totalRaids: raidStages.length,
    clearedRoutes: routeStages.filter(s => s.isCleared).length,
    totalRoutes: routeStages.length
  };
};

export const isAllStagesCleared = (state: GameState): boolean => {
  return getGameStagesProgress(state).isAllCleared;
};

export const INITIAL_STATE: GameState = {
  party: [generatePokemon(4, 5)], // Charmander lvl 5
  pc: [],
  inventory: { pokeDollars: 100, pokeBall: 15, greatBall: 0, ultraBall: 0, masterBall: 1, rareCandy: 0, potion: 3, fireStone: 0, waterStone: 0, thunderStone: 0, leafStone: 0, moonStone: 0, clickMultiplier: 1, attackMultiplier: 1, expMultiplier: 1 },
  currentRoute: 1,
  currentWeather: rollRouteWeather(1),
  weatherTimer: getNextWeatherDurationSeconds(1),
  lastCombatAction: null,
  activePokemonIndex: 0,
  enemy: null,
  logs: ['🎒 Bem-vindo a Kanto! Explore a Rota 1 em Pallet e derrote Pokémon selvagens para iniciar sua jornada.'],
  settings: { 
    catchMode: 'Uncaught',
    catchFilterVersion: 2,
    catchSettings: {
      enabled: true,
      catchUncaught: true,
      catchShiny: true,
      catchDuplicates: false,
      uncaughtBall: 'pokeBall',
      shinyBall: 'ultraBall',
      duplicateBall: 'pokeBall',
      fallbackStrategy: 'inferior'
    },
    darkMode: true, 
    useBall: 'pokeBall', 
    uncaughtBall: 'pokeBall',
    shinyBall: 'ultraBall',
    gameSpeed: 1, 
    showLogs: true, 
    expShare: true, 
    hudScale: 1.0,
    pixelSmoothing: 'pixelated',
    motionBlurIntensity: 'medium',
    crtEffect: 'off',
    vignetteEffect: true,
    opponentScale: 0.90,
    opponentBrightness: 0.85,
    playerScale: 1.15,
    playerBrightness: 0.95,
    soundEnabled: true,
    battleMode: 'active',
    weatherParticles: true,
    weatherAnimations: true,
    screenShake: true,
    shinyAura: true,
    showEffectiveness: true,
    arena3DMode: true,
    arena3D2Mode: true,
    cameraPreset3D: 'cinematic',
    uiLayoutMode: 'immersive',
    moveAnimations: true,
    autoHeal: true,
    autoAdvanceRoute: false,
    autoAdvanceRequiresCaught: false,
    autoAdvanceRequiresShiny: false,
    worldExploreMode: true,
    autoWalkOverworld: true
  },
  pokedex: [4],
  caught: [4],
  badges: [],
  routeKills: {},
  healCooldown: 0,
  timedBoosts: [],
  vipPass: {
    active: false,
    tier: 'free',
    level: 1,
    xp: 0,
    claimedMilestones: []
  }
};

export const isRoute100PercentCaught = (routeNumber: number, caughtList: number[] = []): boolean => {
  const route = ROUTES[routeNumber];
  if (!route || !route.encounterPool || route.encounterPool.length === 0) return true;
  const caughtSet = new Set((caughtList || []).map(Number));
  return route.encounterPool.every(e => caughtSet.has(e.pokemonId));
};

export const isRoute100PercentShiny = (
  routeNumber: number,
  party: PokemonInstance[] = [],
  pc: PokemonInstance[] = [],
  shinyCaughtList: number[] = []
): boolean => {
  const route = ROUTES[routeNumber];
  if (!route || !route.encounterPool || route.encounterPool.length === 0) return true;
  const shinySet = new Set<number>((shinyCaughtList || []).map(Number));
  for (const p of [...party, ...pc]) {
    if (p.isShiny) shinySet.add(p.pokemonId);
  }
  return route.encounterPool.every(e => shinySet.has(e.pokemonId));
};

export const getRouteCompletionStats = (
  routeNumber: number,
  caughtList: number[] = [],
  party: PokemonInstance[] = [],
  pc: PokemonInstance[] = [],
  shinyCaughtList: number[] = []
) => {
  const route = ROUTES[routeNumber];
  if (!route || !route.encounterPool || route.encounterPool.length === 0) {
    return {
      totalSpecies: 0,
      caughtSpecies: 0,
      shinySpecies: 0,
      is100Caught: true,
      is100Shiny: true,
      missingSpeciesNames: []
    };
  }
  const caughtSet = new Set((caughtList || []).map(Number));
  const shinySet = new Set<number>((shinyCaughtList || []).map(Number));
  for (const p of [...party, ...pc]) {
    if (p.isShiny) shinySet.add(p.pokemonId);
  }

  const totalSpecies = route.encounterPool.length;
  const caughtSpecies = route.encounterPool.filter(e => caughtSet.has(e.pokemonId)).length;
  const shinySpecies = route.encounterPool.filter(e => shinySet.has(e.pokemonId)).length;
  const missingSpeciesNames = route.encounterPool
    .filter(e => !caughtSet.has(e.pokemonId))
    .map(e => POKEMON_DB[e.pokemonId]?.name || `#${e.pokemonId}`);

  return {
    totalSpecies,
    caughtSpecies,
    shinySpecies,
    is100Caught: caughtSpecies === totalSpecies,
    is100Shiny: shinySpecies === totalSpecies,
    missingSpeciesNames
  };
};

export const tryAutoAdvanceRoute = (
  state: GameState,
  logs?: string[]
): { state: GameState; advanced: boolean; nextRouteId: number | null } => {
  if (!state.settings?.autoAdvanceRoute) {
    return { state, advanced: false, nextRouteId: null };
  }
  const routeId = state.currentRoute;
  const kills = state.routeKills?.[routeId] || 0;
  if (kills < 10 || routeId >= 32 || !ROUTES[routeId + 1]) {
    return { state, advanced: false, nextRouteId: null };
  }

  const req100Caught = Boolean(state.settings.autoAdvanceRequiresCaught);
  const req100Shiny = Boolean(state.settings.autoAdvanceRequiresShiny);

  const is100Caught = !req100Caught || isRoute100PercentCaught(routeId, state.caught);
  const is100Shiny =
    !req100Shiny || isRoute100PercentShiny(routeId, state.party, state.pc, state.shinyCaught);

  if (!is100Caught || !is100Shiny) {
    return { state, advanced: false, nextRouteId: null };
  }

  const nextRouteId = routeId + 1;
  const tod = getRealTimeOfDay(state.settings.timeOfDayMode);
  const nextWeather = rollRouteWeather(nextRouteId, tod, state.currentWeather);
  const wInfo = getWeatherInfo(nextWeather, nextRouteId, tod);
  const tele = getAtmosphericTelemetry(nextRouteId, nextWeather, tod);
  const completionTag = req100Shiny
    ? ' (100% Shinies & Capturas!)'
    : req100Caught
    ? ' (100% Capturado!)'
    : '';
  const msg = `🚀 Auto-Avançar: Meta concluída${completionTag}! Chegou na Zona #${nextRouteId}: ${ROUTES[nextRouteId].name} (${wInfo.icon} ${wInfo.name} • ${tele.temperatureC}°C)!`;

  if (logs) {
    logs.unshift(msg);
  }

  return {
    advanced: true,
    nextRouteId,
    state: {
      ...state,
      currentRoute: nextRouteId,
      currentWeather: nextWeather,
      weatherTimer: getNextWeatherDurationSeconds(nextRouteId),
      ...(logs ? {} : { logs: [msg, ...(state.logs || [])].slice(0, 50) })
    }
  };
};

export const getTurnCooldownMs = (gameSpeed?: number): number => {
  if (gameSpeed === 3) return 850; // 3x Champion Turbo Speed
  if (gameSpeed === 2) return 1400; // 2x Fast Speed (Available to all trainers)
  return 2600; // 1x Crisp Standard Speed
};

const STAT_STAGE_MULTIPLIERS = [0.55, 0.67, 0.80, 1.0, 1.25, 1.50, 1.75];

const getStatStageMultiplier = (stages: number = 0): number => {
  const clamped = Math.max(-3, Math.min(3, Math.round(stages)));
  return STAT_STAGE_MULTIPLIERS[clamped + 3];
};

const getEffectiveAccuracy = (
  move: { id: string; accuracy?: number; category: string },
  weatherId: WeatherType,
  attackerPokemonId: number
): number => {
  let baseAcc = move.accuracy ?? 100;
  const attackerTypes = POKEMON_DB[attackerPokemonId]?.types || [];
  if (weatherId === 'Sandstorm') {
    const isExempt = attackerTypes.some(t => ['Rock', 'Ground', 'Steel'].includes(t));
    if (!isExempt && move.category !== 'status') {
      baseAcc = Math.round(baseAcc * 0.90);
    }
  } else if ((weatherId === 'Rain' || weatherId === 'Thunderstorm') && (move.id === 'thunder' || move.id === 'hurricane')) {
    baseAcc = 100;
  } else if (weatherId === 'Hail' && move.id === 'blizzard') {
    baseAcc = 100;
  } else if (weatherId === 'Sunny' && move.id === 'thunder') {
    baseAcc = 50;
  } else if (weatherId === 'Sunny' && move.id === 'solar_beam') {
    baseAcc = 100;
  }
  return baseAcc;
};

const tryApplyAilment = (
  target: PokemonInstance,
  ailment: AilmentType,
  moveType: string
): { applied: boolean; thawed: boolean } => {
  if (target.ailment === 'freeze' && moveType === 'Fire') {
    target.ailment = undefined;
    target.ailmentTurns = undefined;
    return { applied: false, thawed: true };
  }
  if (target.ailment) {
    return { applied: false, thawed: false };
  }
  const targetTypes = POKEMON_DB[target.pokemonId]?.types || [];
  if (ailment === 'burn' && targetTypes.includes('Fire')) return { applied: false, thawed: false };
  if (ailment === 'paralyze' && targetTypes.includes('Electric')) return { applied: false, thawed: false };
  if (ailment === 'poison' && (targetTypes.includes('Poison') || targetTypes.includes('Steel'))) {
    return { applied: false, thawed: false };
  }
  if (ailment === 'freeze' && targetTypes.includes('Ice')) return { applied: false, thawed: false };

  target.ailment = ailment;
  target.ailmentTurns = ailment === 'sleep' || ailment === 'freeze' ? 1 + Math.floor(Math.random() * 2) : 0;
  return { applied: true, thawed: false };
};

const getAilmentAppliedNarrative = (targetName: string, ailment: AilmentType): string => {
  switch (ailment) {
    case 'burn':
      return `🔥 ${targetName} sofreu queimaduras!`;
    case 'paralyze':
      return `⚡ ${targetName} ficou paralisado! Pode não conseguir atacar!`;
    case 'poison':
      return `☠️ ${targetName} foi envenenado!`;
    case 'freeze':
      return `❄️ ${targetName} foi congelado sólido!`;
    case 'sleep':
      return `💤 ${targetName} caiu no sono!`;
  }
};

const applyStatChangeTo = (
  target: PokemonInstance,
  stat: 'atk' | 'def' | 'both',
  stages: number
): { badgeText: string | undefined; narrative: string | undefined } => {
  const cur = { ...(target.statStages || {}) };
  const prevAtk = cur.atk || 0;
  const prevDef = cur.def || 0;

  let changed = false;
  if (stat === 'atk' || stat === 'both') {
    const nextAtk = Math.max(-3, Math.min(3, prevAtk + stages));
    if (nextAtk !== prevAtk) changed = true;
    cur.atk = nextAtk;
  }
  if (stat === 'def' || stat === 'both') {
    const nextDef = Math.max(-3, Math.min(3, prevDef + stages));
    if (nextDef !== prevDef) changed = true;
    cur.def = nextDef;
  }

  target.statStages = cur;
  if (!changed) {
    const limitWord = stages > 0 ? 'não pode subir mais' : 'não pode cair mais';
    return {
      badgeText: undefined,
      narrative: `${stat === 'def' ? 'A Defesa' : stat === 'atk' ? 'O Ataque' : 'Os atributos'} de ${target.name} ${limitWord}!`
    };
  }

  const arrow = stages > 0 ? `+${stages}` : `${stages}`;
  const statTag = stat === 'atk' ? 'ATQ' : stat === 'def' ? 'DEF' : 'ATQ/DEF';
  const badgeText = `${arrow} ${statTag}`;
  const actionWord = stages >= 2 ? 'subiu drasticamente' : stages > 0 ? 'subiu' : stages <= -2 ? 'caiu drasticamente' : 'caiu';
  const statDesc = stat === 'atk' ? 'O Ataque' : stat === 'def' ? 'A Defesa' : 'Ataque e Defesa';
  return {
    badgeText,
    narrative: `${stages > 0 ? '📈' : '📉'} ${statDesc} de ${target.name} ${actionWord}! (${badgeText})`
  };
};

const checkPreTurnAilment = (
  pok: PokemonInstance
): { blocked: boolean; reason?: AilmentType; narrative?: string } => {
  if (!pok.ailment) return { blocked: false };

  if (pok.ailment === 'sleep') {
    const rem = (pok.ailmentTurns ?? 1) - 1;
    if (rem > 0) {
      pok.ailmentTurns = rem;
      return {
        blocked: true,
        reason: 'sleep',
        narrative: `💤 ${pok.name} está dormindo profundamente...`
      };
    }
    pok.ailment = undefined;
    pok.ailmentTurns = undefined;
    return {
      blocked: false,
      narrative: `☀️ ${pok.name} acordou!`
    };
  }

  if (pok.ailment === 'freeze') {
    const rem = (pok.ailmentTurns ?? 1) - 1;
    if (rem <= 0 || Math.random() < 0.35) {
      pok.ailment = undefined;
      pok.ailmentTurns = undefined;
      return {
        blocked: false,
        narrative: `🔥 ${pok.name} se soltou do gelo e descongelou!`
      };
    }
    pok.ailmentTurns = rem;
    return {
      blocked: true,
      reason: 'freeze',
      narrative: `❄️ ${pok.name} está congelado sólido!`
    };
  }

  if (pok.ailment === 'paralyze') {
    if (Math.random() < 0.25) {
      return {
        blocked: true,
        reason: 'paralyze',
        narrative: `⚡ ${pok.name} está paralisado! Não conseguiu se mover!`
      };
    }
  }

  return { blocked: false };
};

export const executeCombatRound = (state: GameState, chosenMoveId?: string): GameState => {
  const activePokemon = state.party[state.activePokemonIndex];
  if (!activePokemon || activePokemon.status === 'fainted' || !state.enemy) {
    return state;
  }

  // Enforce strict turn-based cooldown so attacks can never be spammed
  const now = Date.now();
  const cooldownMs = getTurnCooldownMs(state.settings.gameSpeed);
  if (
    state.lastCombatAction?.timestamp &&
    now - state.lastCombatAction.timestamp < cooldownMs - 50
  ) {
    return state;
  }

  let nextState = { ...state, inventory: { ...state.inventory }, settings: { ...state.settings } };
  nextState.party = [...state.party];
  nextState.pc = [...state.pc];
  nextState.caught = [...state.caught];
  nextState.pokedex = [...state.pokedex];
  nextState.timedBoosts = state.timedBoosts ? [...state.timedBoosts] : [];
  
  let enemy: PokemonInstance = { ...state.enemy, statStages: state.enemy.statStages ? { ...state.enemy.statStages } : undefined };
  let playerPok: PokemonInstance = { ...activePokemon, statStages: activePokemon.statStages ? { ...activePokemon.statStages } : undefined };
  let logs = [...state.logs];

  const playerNarrative: string[] = [];
  const enemyNarrative: string[] = [];
  const endNarrative: string[] = [];

  const tod = getRealTimeOfDay(state.settings.timeOfDayMode);
  const todInfo = TIME_OF_DAY_DB[tod];
  const weatherInfo = getWeatherInfo(state.currentWeather, state.currentRoute, tod);
  const mastery = state.mastery || {
    points: 0,
    totalEarned: 0,
    critRank: 0,
    attackRank: 0,
    lifestealRank: 0,
    expRank: 0,
    shinyRank: 0,
    catchRank: 0,
    goldRank: 0,
    hatcheryRank: 0
  };
  nextState.shinyCaught = Array.isArray(state.shinyCaught) ? [...state.shinyCaught] : [];
  nextState.stats = {
    totalKills: state.stats?.totalKills || 0,
    totalCatches: state.stats?.totalCatches || 0,
    totalShinies: state.stats?.totalShinies || 0,
    totalEggsHatched: state.stats?.totalEggsHatched || 0,
    totalPrestiges: state.stats?.totalPrestiges || 0
  };

  // Boost multipliers
  const timedAtk = (state.timedBoosts || []).filter(b => b.type === 'attack').reduce((acc, b) => acc * b.multiplier, 1);
  const masteryAtkMult = 1 + (mastery.attackRank || 0) * 0.15;
  const totalAttackMultiplier = (state.inventory.attackMultiplier || 1) * timedAtk * masteryAtkMult;

  const timedExp = (state.timedBoosts || []).filter(b => b.type === 'exp').reduce((acc, b) => acc * b.multiplier, 1);
  const masteryExpMult = 1 + (mastery.expRank || 0) * 0.20;
  const totalExpMultiplier = (state.inventory.expMultiplier || 1) * timedExp * masteryExpMult * todInfo.expBonus;

  const pokMoves = playerPok.moves && playerPok.moves.length > 0 ? playerPok.moves : ['tackle'];
  const currentPpMap: Record<string, number> = {
    ...buildFullMovePp(pokMoves),
    ...(playerPok.movePp || {})
  };

  let targetMoveId = chosenMoveId && pokMoves.includes(chosenMoveId)
    ? chosenMoveId
    : playerPok.selectedMove && pokMoves.includes(playerPok.selectedMove)
    ? playerPok.selectedMove
    : pokMoves[0];

  if ((currentPpMap[targetMoveId] ?? (MOVES[targetMoveId]?.pp || 35)) <= 0) {
    const fallbackMoveId = pokMoves.find(mId => (currentPpMap[mId] ?? (MOVES[mId]?.pp || 35)) > 0);
    if (fallbackMoveId) {
      const oldMoveName = MOVES[targetMoveId]?.name || targetMoveId;
      const newMoveName = MOVES[fallbackMoveId]?.name || fallbackMoveId;
      logs.unshift(`⚠️ PP de ${oldMoveName} acabou! Alternando para ${newMoveName}!`);
      targetMoveId = fallbackMoveId;
    } else if (state.settings.autoHeal !== false) {
      nextState.party = nextState.party.map(restorePokemonFull);
      nextState.healCooldown = 3;
      logs.unshift(`🏥 Auto-Cura: PP dos golpes esgotado! Restaurando equipe no Centro Pokémon...`);
      nextState.logs = logs.slice(0, 50);
      return nextState;
    }
  }

  playerPok.selectedMove = targetMoveId;
  const pSelectedMove: Move = MOVES[targetMoveId] || MOVES['tackle'];
  const pType = pSelectedMove.type;
  const pMoveName = pSelectedMove.name;

  // Player Pre-turn Ailment Check
  const pPreCheck = checkPreTurnAilment(playerPok);
  if (pPreCheck.narrative) {
    playerNarrative.push(pPreCheck.narrative);
    logs.unshift(pPreCheck.narrative);
  }

  let pDamage = 0;
  let pCrit = false;
  let pMultiplier = 1;
  let pWeatherMult = 1;
  let pMissed = false;
  let pHitsCount = 1;
  let pHealAmount = 0;
  let pRecoilDamage = 0;
  let pStatusApplied: AilmentType | 'flinch' | undefined;
  let pStatChangeText: string | undefined;
  let enemyFlinched = false;

  if (!pPreCheck.blocked) {
    currentPpMap[targetMoveId] = Math.max(0, (currentPpMap[targetMoveId] ?? pSelectedMove.pp) - 1);
    playerPok.movePp = currentPpMap;

    const useLine = `${playerPok.name} usou ${pMoveName}!`;
    playerNarrative.push(useLine);
    logs.unshift(`${useLine} (PP: ${currentPpMap[targetMoveId]}/${pSelectedMove.pp})`);

    const pAccuracy = getEffectiveAccuracy(pSelectedMove, weatherInfo.id, playerPok.pokemonId);
    if (Math.random() * 100 > pAccuracy) {
      pMissed = true;
      const missMsg = `Mas o ataque de ${playerPok.name} errou o alvo!`;
      playerNarrative.push(missMsg);
      logs.unshift(missMsg);
    } else if (pSelectedMove.category === 'status' || pSelectedMove.power === 0) {
      playElementalMoveSound(pType, false, false);
      if (pSelectedMove.statusEffect && pSelectedMove.statusEffect.type !== 'flinch') {
        if (Math.random() <= pSelectedMove.statusEffect.chance) {
          const ailRes = tryApplyAilment(enemy, pSelectedMove.statusEffect.type, pType);
          if (ailRes.applied) {
            pStatusApplied = pSelectedMove.statusEffect.type;
            const msg = getAilmentAppliedNarrative(enemy.name, pSelectedMove.statusEffect.type);
            playerNarrative.push(msg);
            logs.unshift(msg);
          } else {
            const failMsg = `Não afetou ${enemy.name}!`;
            playerNarrative.push(failMsg);
            logs.unshift(failMsg);
          }
        }
      }
      if (pSelectedMove.statChange && Math.random() <= pSelectedMove.statChange.chance) {
        const scTarget = pSelectedMove.statChange.target === 'self' ? playerPok : enemy;
        const scRes = applyStatChangeTo(scTarget, pSelectedMove.statChange.stat, pSelectedMove.statChange.stages);
        pStatChangeText = scRes.badgeText;
        if (scRes.narrative) {
          playerNarrative.push(scRes.narrative);
          logs.unshift(scRes.narrative);
        }
      }
    } else {
      pMultiplier = getMultiplier(pType, POKEMON_DB[enemy.pokemonId]?.types || []);
      let pStab = getStabMultiplier(pType, POKEMON_DB[playerPok.pokemonId]?.types || []);
      pWeatherMult = getWeatherMoveMultiplier(weatherInfo.id, pType, state.currentRoute);

      // Active Offensive Abilities & Held Items
      const pAbility = playerPok.ability || resolveAbilityForSpecies(playerPok.pokemonId, POKEMON_DB[playerPok.pokemonId]?.types || []);
      const hpRatio = playerPok.currentHp / Math.max(1, playerPok.maxHp);
      let abilityOffMult = 1.0;
      let abilityCritBonus = 0;

      if (pAbility === 'adaptability' && pStab > 1) {
        pStab = 1.45;
      } else if (pAbility === 'blaze' && pType === 'Fire' && hpRatio < 0.40) {
        abilityOffMult *= 1.45;
        logs.unshift(`🔥 Habilidade Blaze ativada! Poder de Fogo +45%!`);
      } else if (pAbility === 'torrent' && pType === 'Water' && hpRatio < 0.40) {
        abilityOffMult *= 1.45;
        logs.unshift(`💧 Habilidade Torrent ativada! Poder de Água +45%!`);
      } else if (pAbility === 'overgrow' && pType === 'Grass' && hpRatio < 0.40) {
        abilityOffMult *= 1.45;
        logs.unshift(`🌿 Habilidade Overgrow ativada! Poder de Planta +45%!`);
      } else if (pAbility === 'swarm' && pType === 'Bug' && hpRatio < 0.45) {
        abilityOffMult *= 1.40;
      } else if (pAbility === 'technician' && pSelectedMove.power <= 60) {
        abilityOffMult *= 1.35;
      } else if (pAbility === 'guts' && playerPok.ailment) {
        abilityOffMult *= 1.45;
      } else if (pAbility === 'flashFire' && pType === 'Fire') {
        abilityOffMult *= 1.15;
      } else if (pAbility === 'pressure') {
        abilityOffMult *= 1.12;
        abilityCritBonus = 0.10;
      }

      const heldOffMult =
        playerPok.heldItem === 'choiceBand'
          ? 1.35
          : playerPok.heldItem === 'lifeOrb'
          ? 1.30
          : 1.0;

      const atkStageMult = getStatStageMultiplier(playerPok.statStages?.atk || 0);
      const defStageMult = getStatStageMultiplier(enemy.statStages?.def || 0);
      const burnPenalty = playerPok.ailment === 'burn' && pSelectedMove.category === 'physical' && pAbility !== 'guts' ? 0.75 : 1.0;

      const baseCrit = 0.125 + abilityCritBonus + (mastery.critRank || 0) * 0.04 + (pSelectedMove.critStage || 0) * 0.15;
      pHitsCount = pSelectedMove.hits
        ? pSelectedMove.hits[0] + Math.floor(Math.random() * (pSelectedMove.hits[1] - pSelectedMove.hits[0] + 1))
        : 1;

      if (pMultiplier === 0) {
        pDamage = 0;
      } else {
        let totalDmg = 0;
        for (let h = 0; h < pHitsCount; h++) {
          const hitCrit = Math.random() < baseCrit;
          if (hitCrit) pCrit = true;
          const singleDmg = Math.max(
            1,
            Math.floor(
              ((playerPok.attack * atkStageMult * totalAttackMultiplier * burnPenalty * abilityOffMult * heldOffMult) / Math.max(0.5, defStageMult)) *
                (pSelectedMove.power / 40) *
                0.5 *
                pMultiplier *
                pStab *
                pWeatherMult *
                (hitCrit ? 1.5 : 1) *
                (0.85 + Math.random() * 0.3)
            )
          );
          totalDmg += singleDmg;
        }
        pDamage = totalDmg;
      }

      // Life Orb recoil
      if (playerPok.heldItem === 'lifeOrb' && pDamage > 0 && playerPok.currentHp > 1) {
        const orbRecoil = Math.min(playerPok.currentHp - 1, Math.max(1, Math.floor(playerPok.maxHp * 0.07)));
        playerPok.currentHp -= orbRecoil;
        pRecoilDamage += orbRecoil;
      }

      enemy.currentHp = Math.max(0, enemy.currentHp - pDamage);
      playElementalMoveSound(pType, pMultiplier > 1, pCrit);

      if (pMultiplier === 0) {
        const immMsg = `Não teve efeito contra ${enemy.name}! (Imunidade 0x)`;
        playerNarrative.push(immMsg);
        logs.unshift(immMsg);
      } else {
        if (pCrit) {
          playerNarrative.push('Golpe crítico!');
          logs.unshift('💥 Golpe crítico!');
        }
        if (pMultiplier >= 2) {
          playerNarrative.push(`É super efetivo! (${pMultiplier}x)`);
          logs.unshift(`⚡ É super efetivo! (${pMultiplier}x)`);
        } else if (pMultiplier < 1) {
          playerNarrative.push(`Não é muito efetivo... (${pMultiplier}x)`);
          logs.unshift(`🔻 Não é muito efetivo... (${pMultiplier}x)`);
        }
        if (pWeatherMult > 1) {
          logs.unshift(`${weatherInfo.icon} O clima (${weatherInfo.name}) fortaleceu ${pMoveName} (+${Math.round((pWeatherMult - 1) * 100)}%)!`);
        } else if (pWeatherMult < 1) {
          logs.unshift(`${weatherInfo.icon} O clima (${weatherInfo.name}) enfraqueceu ${pMoveName} (-25%)...`);
        }
        if (pStab > 1) {
          logs.unshift(`✨ STAB Elemental (+50% bônus de tipo ${pType})!`);
        }
        if (pHitsCount > 1) {
          const multiMsg = `Acertou ${pHitsCount} vezes!`;
          playerNarrative.push(multiMsg);
          logs.unshift(`🎯 ${multiMsg}`);
        }
        const dmgMsg = `${enemy.name} sofreu ${pDamage} de dano!`;
        playerNarrative.push(dmgMsg);
        logs.unshift(`(${dmgMsg})`);
      }

      // Drain & Lifesteal Mastery
      const drainPct = (pSelectedMove.drainPct || 0) + (mastery.lifestealRank || 0) * 0.06;
      if (drainPct > 0 && playerPok.currentHp < playerPok.maxHp && pDamage > 0) {
        const healAmt = Math.max(1, Math.floor(pDamage * drainPct));
        const actualHeal = Math.min(playerPok.maxHp - playerPok.currentHp, healAmt);
        playerPok.currentHp = Math.min(playerPok.maxHp, playerPok.currentHp + healAmt);
        if (actualHeal > 0) {
          pHealAmount = actualHeal;
          if (pSelectedMove.drainPct) {
            const drainMsg = `${playerPok.name} absorveu energia e recuperou +${actualHeal} HP!`;
            playerNarrative.push(drainMsg);
            logs.unshift(`💚 ${drainMsg}`);
          }
        }
      }

      // Recoil
      if (pSelectedMove.recoilPct && pDamage > 0 && playerPok.currentHp > 1) {
        const recoil = Math.min(playerPok.currentHp - 1, Math.max(1, Math.floor(pDamage * pSelectedMove.recoilPct)));
        if (recoil > 0) {
          playerPok.currentHp -= recoil;
          pRecoilDamage = recoil;
          const recMsg = `${playerPok.name} sofreu ${recoil} de dano por recuo!`;
          playerNarrative.push(recMsg);
          logs.unshift(`💢 ${recMsg}`);
        }
      }

      // Secondary Status / Flinch
      if (enemy.currentHp > 0 && pMultiplier > 0 && pSelectedMove.statusEffect) {
        if (Math.random() <= pSelectedMove.statusEffect.chance) {
          if (pSelectedMove.statusEffect.type === 'flinch') {
            enemyFlinched = true;
            pStatusApplied = 'flinch';
            playerNarrative.push(`${enemy.name} ficou abalado!`);
          } else {
            const ailRes = tryApplyAilment(enemy, pSelectedMove.statusEffect.type, pType);
            if (ailRes.thawed) {
              const thawMsg = `🔥 O calor do ataque descongelou ${enemy.name}!`;
              playerNarrative.push(thawMsg);
              logs.unshift(thawMsg);
            } else if (ailRes.applied) {
              pStatusApplied = pSelectedMove.statusEffect.type;
              const ailMsg = getAilmentAppliedNarrative(enemy.name, pSelectedMove.statusEffect.type);
              playerNarrative.push(ailMsg);
              logs.unshift(ailMsg);
            }
          }
        }
      } else if (enemy.currentHp > 0 && enemy.ailment === 'freeze' && pType === 'Fire') {
        enemy.ailment = undefined;
        enemy.ailmentTurns = undefined;
        const thawMsg = `🔥 O golpe de Fogo descongelou ${enemy.name}!`;
        playerNarrative.push(thawMsg);
        logs.unshift(thawMsg);
      }

      // Secondary Stat Change
      if (pMultiplier > 0 && pSelectedMove.statChange && Math.random() <= pSelectedMove.statChange.chance) {
        const scTarget = pSelectedMove.statChange.target === 'self' ? playerPok : enemy;
        if (scTarget === enemy && enemy.currentHp <= 0) {
          // Skip enemy debuff if already fainted
        } else {
          const scRes = applyStatChangeTo(scTarget, pSelectedMove.statChange.stat, pSelectedMove.statChange.stages);
          pStatChangeText = scRes.badgeText;
          if (scRes.narrative) {
            playerNarrative.push(scRes.narrative);
            logs.unshift(scRes.narrative);
          }
        }
      }
    }
  }

  nextState.lastCombatAction = {
    id: now + Math.random(),
    timestamp: now,
    actorName: playerPok.name,
    moveId: pSelectedMove.id,
    moveName: pMoveName,
    moveType: pType,
    damage: pDamage,
    isCrit: pCrit,
    effectiveness: pMultiplier,
    weatherMult: pWeatherMult,
    missed: pMissed,
    skippedReason: pPreCheck.blocked ? pPreCheck.reason : undefined,
    multiHitCount: pHitsCount > 1 ? pHitsCount : undefined,
    healAmount: pHealAmount > 0 ? pHealAmount : undefined,
    recoilDamage: pRecoilDamage > 0 ? pRecoilDamage : undefined,
    statusApplied: pStatusApplied,
    statChangeText: pStatChangeText,
    playerNarrative
  };

  // Advance Daycare Eggs on every combat turn!
  if (Array.isArray(state.eggs) && state.eggs.length > 0) {
    const stepGain = 1 + (mastery.hatchSpeedRank || mastery.hatcheryRank || 0);
    const remainingEggs = [];
    for (const egg of state.eggs) {
      const prevRem =
        egg.stepsRemaining !== undefined
          ? egg.stepsRemaining
          : Math.max(0, egg.maxSteps - (egg.currentSteps || 0));
      const nextRem = prevRem - stepGain;
      if (nextRem <= 0) {
        const hatchedId = egg.pokemonId || (egg.possiblePokemonIds && egg.possiblePokemonIds[0]) || 1;
        const shinyMult = (egg.shinyChanceMultiplier || 4) * (1 + (mastery.shinyRank || 0) * 0.5);
        const hatchedPok = generatePokemon(hatchedId, 5, false, shinyMult);
        const pBonus = egg.prestigeBonus || 1;
        hatchedPok.isBred = true;
        hatchedPok.prestigeLevel = pBonus;
        const statMult = 1 + pBonus * 0.25;
        hatchedPok.maxHp = Math.floor(hatchedPok.maxHp * statMult);
        hatchedPok.currentHp = hatchedPok.maxHp;
        hatchedPok.attack = Math.floor(hatchedPok.attack * statMult);
        hatchedPok.defense = Math.floor(hatchedPok.defense * statMult);

        if (nextState.party.length < 6) {
          nextState.party.push(hatchedPok);
        } else {
          nextState.pc.push(hatchedPok);
        }
        if (!nextState.caught.includes(hatchedId)) nextState.caught.push(hatchedId);
        if (!nextState.pokedex.includes(hatchedId)) nextState.pokedex.push(hatchedId);
        if (hatchedPok.isShiny && !nextState.shinyCaught.includes(hatchedId)) {
          nextState.shinyCaught.push(hatchedId);
          nextState.stats.totalShinies = (nextState.stats.totalShinies || 0) + 1;
        }
        nextState.stats.totalEggsHatched = (nextState.stats.totalEggsHatched || 0) + 1;
        nextState.stats.eggsHatched = (nextState.stats.eggsHatched || 0) + 1;
        playEggHatchSound();
        const eggMsg = `🥚 O Ovo de ${hatchedPok.name} chocou! Nasceu ${hatchedPok.isShiny ? '✨ SHINY ' : ''}${hatchedPok.name} (+${pBonus}⭐)!`;
        logs.unshift(eggMsg);
        endNarrative.push(eggMsg);
      } else {
        remainingEggs.push({
          ...egg,
          stepsRemaining: nextRem,
          currentSteps: egg.maxSteps - nextRem
        });
      }
    }
    nextState.eggs = remainingEggs;
  }

  if (enemy.currentHp <= 0) {
    playFaintSound();
    const faintMsg = `${enemy.name} selvagem foi derrotado!`;
    logs.unshift(faintMsg);
    endNarrative.push(faintMsg);
    nextState.stats.totalKills += 1;

    // Reset temporary player battle stat stages after encounter victory
    playerPok.statStages = undefined;

    let updatedMastery = nextState.mastery || { ...mastery };
    if (nextState.stats.totalKills > 0 && nextState.stats.totalKills % 25 === 0) {
      updatedMastery = {
        ...updatedMastery,
        points: (updatedMastery.points || 0) + 1,
        totalEarned: (updatedMastery.totalEarned || 0) + 1
      };
      nextState.mastery = updatedMastery;
      logs.unshift(`🎖️ MARCO DE COMBATE (${nextState.stats.totalKills} Vitórias): Você ganhou +1 Ponto de Maestria (MP)!`);
    }
    
    if (GYM_BADGES[state.currentRoute]) {
      const badgeData = GYM_BADGES[state.currentRoute];
      if (!nextState.badges) nextState.badges = [];
      if (!nextState.badges.includes(badgeData.name)) {
        nextState.badges = [...nextState.badges, badgeData.name];
        updatedMastery = {
          ...updatedMastery,
          points: (updatedMastery.points || 0) + 2,
          totalEarned: (updatedMastery.totalEarned || 0) + 2
        };
        nextState.mastery = updatedMastery;
        if (state.currentRoute === 18 || state.currentRoute === 28 || state.currentRoute === 30) {
          nextState.inventory = {
            ...nextState.inventory,
            masterBall: (nextState.inventory.masterBall || 0) + 1
          };
          logs.unshift(`🟣 RECOMPENSA SUPREMA (${badgeData.leader}): Você ganhou +1 MASTER BALL!`);
        }
        const badgeMsg = `★ Você venceu ${badgeData.leader} e conquistou ${badgeData.icon} ${badgeData.name}!`;
        logs.unshift(badgeMsg);
        endNarrative.push(badgeMsg);
      }
    }

    const currentRouteConfig = ROUTES[state.currentRoute];
    if ((currentRouteConfig?.type === 'raid' || currentRouteConfig?.type === 'gym') && Math.random() < 0.05) {
      nextState.inventory = {
        ...nextState.inventory,
        masterBall: (nextState.inventory.masterBall || 0) + 1
      };
      logs.unshift(`🟣 DROP LENDÁRIO! ${enemy.name} deixou cair +1 MASTER BALL!`);
    }

    if (!nextState.routeKills) nextState.routeKills = {};
    nextState.routeKills = { ...nextState.routeKills };
    nextState.routeKills[state.currentRoute] = (nextState.routeKills[state.currentRoute] || 0) + 1;

    const stagesProgress = getGameStagesProgress(nextState);
    if (stagesProgress.isAllCleared && !nextState.vipPass?.active) {
      nextState.vipPass = {
        ...(nextState.vipPass || { level: 1, xp: 0, claimedMilestones: [] }),
        active: true,
        tier: 'vip',
        purchasedAt: Date.now()
      };
      nextState.settings = {
        ...nextState.settings,
        gameSpeed: 3
      };
      playLevelUpSound();
      logs.unshift(`👑🏆 PARABÉNS SUPREMO! Você zerou todas as ${stagesProgress.totalStages} fases do jogo e conquistou o STATUS PREMIUM VITALÍCIO!`);
    }
    
    const catchSettings = getEffectiveCatchSettings(state);
    const decision = evaluateCatchDecision(state, enemy);
    const { shouldCatch, preferredBall, reason } = decision;

    if (!shouldCatch) {
      if (reason === 'duplicate_blocked') {
        logs.unshift(`🚫 Filtro de Captura: ${enemy.name} ignorado (Repetido / Já capturado).`);
      } else if (reason === 'uncaught_blocked') {
        logs.unshift(`🚫 Filtro de Captura: ${enemy.name} ignorado (Apenas Shinies ativo).`);
      }
    } else {
      const ballToUse = resolveBallToUse(nextState.inventory, preferredBall, catchSettings.fallbackStrategy);
      const ballNames: Record<BallType, string> = {
        pokeBall: 'Poké Ball',
        greatBall: 'Great Ball',
        ultraBall: 'Ultra Ball',
        masterBall: 'Master Ball'
      };

      if (!ballToUse) {
        if ((nextState.inventory[preferredBall] || 0) <= 0) {
          logs.unshift(`Sem ${ballNames[preferredBall]}s em estoque!`);
        }
      } else {
        if (ballToUse !== preferredBall) {
          logs.unshift(`Sem ${ballNames[preferredBall]}s! Usando ${ballNames[ballToUse]}.`);
        }

        nextState.inventory[ballToUse] = Math.max(0, (nextState.inventory[ballToUse] || 0) - 1);
        const catchRate = POKEMON_DB[enemy.pokemonId].catchRate;
        const masteryCatchMult = 1 + (mastery.catchRank || 0) * 0.15;
        const ballMult = ballToUse === 'ultraBall' ? 2.0 : ballToUse === 'greatBall' ? 1.5 : 0.8;
        const threshold = catchRate * ballMult * masteryCatchMult;
        const roll = Math.random() * 255;
        const isSuccess = ballToUse === 'masterBall' ? true : roll < threshold;

        const shakes: 1 | 2 | 3 = isSuccess
          ? 3
          : roll < threshold * 1.45
          ? 3
          : roll < threshold * 2.1
          ? 2
          : 1;

        nextState.lastCatchAttempt = {
          id: Date.now() + Math.random(),
          timestamp: Date.now(),
          pokemonId: enemy.pokemonId,
          pokemonName: enemy.name,
          level: enemy.level,
          isShiny: enemy.isShiny,
          ballUsed: ballToUse,
          success: isSuccess,
          shakes,
          isManual: false
        };

        if (isSuccess) {
          playPokemonCry(enemy.pokemonId, { pan: 0, volume: 0.28 });
          const capMsg = `★ Gotcha! ${enemy.name} foi capturado com ${ballNames[ballToUse]}!`;
          logs.unshift(capMsg);
          const newCatch = restorePokemonFull({ ...enemy, currentHp: enemy.maxHp, status: 'healthy' as const });
          if (nextState.party.length < 6) {
            nextState.party.push(newCatch);
          } else {
            nextState.pc.push(newCatch);
          }
          const pid = Number(enemy.pokemonId);
          if (!nextState.caught.includes(pid)) {
            nextState.caught.push(pid);
          }
          if (enemy.isShiny && !nextState.shinyCaught.includes(pid)) {
            nextState.shinyCaught.push(pid);
            nextState.stats.totalShinies = (nextState.stats.totalShinies || 0) + 1;
          }
          nextState.stats.totalCatches += 1;
        } else {
          const escapeMsg =
            shakes === 3
              ? `Aargh! Quase pegou! ${enemy.name} escapou no 3º giro!`
              : shakes === 2
              ? `Quase! ${enemy.name} escapou no 2º giro!`
              : `Oh não! O ${enemy.name} selvagem escapou no 1º giro!`;
          logs.unshift(escapeMsg);
        }
      }
    }

    const isVip = Boolean(state.vipPass?.active);
    const vipExpMult = isVip ? 1.35 : 1.0;
    const vipGoldMult = isVip ? 1.50 : 1.0;
    const heldExpMult = playerPok.heldItem === 'luckyEggHeld' ? 1.50 : 1.0;
    const heldGoldMult = playerPok.heldItem === 'amuletCoin' ? 1.50 : 1.0;

    const xpGain = Math.floor(((POKEMON_DB[enemy.pokemonId].baseHp * enemy.level) / 4) * totalExpMultiplier * vipExpMult * heldExpMult);
    const masteryGoldMult = 1 + (mastery.goldRank || 0) * 0.25;
    const moneyGain = Math.floor(enemy.level * 15 * masteryGoldMult * vipGoldMult * heldGoldMult);
    
    playerPok.xp += xpGain;
    nextState.inventory.pokeDollars += moneyGain;
    const rewardMsg = `${playerPok.name} ganhou +${xpGain} EXP e ₽${moneyGain}!`;
    logs.unshift(rewardMsg);
    endNarrative.push(rewardMsg);

    if (nextState.vipPass) {
      const currentPass = { ...nextState.vipPass };
      const passXpGain = isVip ? 30 : 20;
      let newPassXp = (currentPass.xp || 0) + passXpGain;
      let newPassLevel = currentPass.level || 1;
      const xpNeeded = 100;
      while (newPassXp >= xpNeeded && newPassLevel < 20) {
        newPassXp -= xpNeeded;
        newPassLevel += 1;
        logs.unshift(`🎟️ PASSE DE BATALHA: Você alcançou o Nível ${newPassLevel}!`);
      }
      nextState.vipPass = {
        ...currentPass,
        level: newPassLevel,
        xp: newPassXp
      };
    }

    playerPok = checkLevelUpAndEvolve(playerPok, logs);

    if (state.settings.expShare !== false) {
      const benchedXp = Math.max(1, Math.floor(xpGain * 0.5));
      let benchedEarned = false;
      nextState.party = nextState.party.map((pok, idx) => {
        if (idx === state.activePokemonIndex) return playerPok;
        benchedEarned = true;
        let benchedPok = { ...pok };
        benchedPok.xp += benchedXp;
        return checkLevelUpAndEvolve(benchedPok, logs);
      });
      if (benchedEarned) {
        logs.unshift(`Equipe reserva recebeu +${benchedXp} EXP compartilhado!`);
      }
      playerPok = nextState.party[state.activePokemonIndex];
    } else {
      nextState.party[state.activePokemonIndex] = playerPok;
    }

    for (const pok of [...nextState.party, ...nextState.pc]) {
      const pid = Number(pok.pokemonId);
      if (!nextState.caught.includes(pid)) {
        nextState.caught.push(pid);
      }
      if (!nextState.pokedex.includes(pid)) {
        nextState.pokedex.push(pid);
      }
      if (pok.isShiny && !nextState.shinyCaught.includes(pid)) {
        nextState.shinyCaught.push(pid);
      }
    }

    if (!nextState.pokedex.includes(Number(enemy.pokemonId))) {
      nextState.pokedex.push(Number(enemy.pokemonId));
    }

    const advResult = tryAutoAdvanceRoute(nextState, logs);
    nextState = advResult.state;

    if (nextState.activeTrainerDuel) {
      const duel = nextState.activeTrainerDuel;
      const nextIdx = duel.currentIndex + 1;
      if (nextIdx < duel.teamIds.length) {
        const nextId = duel.teamIds[nextIdx];
        const routeCfg = ROUTES[nextState.currentRoute] || ROUTES[1];
        const nextLvl = Math.max(2, routeCfg.recommendedLevel + (nextIdx === duel.teamIds.length - 1 ? 1 : 0));
        const nextPok = generatePokemon(nextId, nextLvl, false, 1);
        playPokemonCry(nextPok.pokemonId, { pan: 0.32, volume: 0.22 });
        nextState.enemy = nextPok;
        nextState.activeTrainerDuel = { ...duel, currentIndex: nextIdx };
        logs.unshift(`⚡ ${duel.trainerName} enviou ${nextPok.name} (Nv.${nextPok.level})!`);
      } else {
        nextState.enemy = null;
        nextState.activeTrainerDuel = null;
        nextState.inventory = {
          ...nextState.inventory,
          pokeDollars: nextState.inventory.pokeDollars + duel.rewardDollars
        };
        logs.unshift(`🏆 Vitória no Duelo contra ${duel.trainerName}! (+₽${duel.rewardDollars.toLocaleString()} de prêmio!)`);
      }
    } else if (nextState.lastCatchAttempt && nextState.lastCatchAttempt.id !== state.lastCatchAttempt?.id) {
      nextState.enemy = null;
    } else if (state.settings.battleMode === 'wait') {
      const nextEnemy = spawnEnemy(
        nextState.currentRoute,
        nextState.currentWeather,
        nextState.mastery?.shinyRank || 0,
        state.settings.timeOfDayMode,
        Boolean(nextState.vipPass?.active)
      );
      nextState.enemy = nextEnemy;
      logs.unshift(`Um ${nextEnemy.name} selvagem apareceu! (Modo Espera: Escolha seu golpe)`);
    } else {
      nextState.enemy = null; 
    }

    nextState.lastCombatAction = {
      ...nextState.lastCombatAction!,
      endNarrative
    };
    nextState.logs = logs.slice(0, 50);
    return nextState;
  }

  // Enemy attacks back
  let eSelectedMove: Move = enemy.moves && enemy.moves.length > 0 
    ? MOVES[enemy.moves[Math.floor(Math.random() * enemy.moves.length)]] 
    : MOVES['tackle'];
  if (!eSelectedMove) eSelectedMove = MOVES['tackle'];
  const eType = eSelectedMove.type;
  const eMoveName = eSelectedMove.name;

  let eDamage = 0;
  let eCrit = false;
  let eMissed = false;
  let eSkippedReason: AilmentType | 'flinch' | undefined;
  let eHitsCount = 1;
  let eHealAmount = 0;
  let eRecoilDamage = 0;
  let eStatusApplied: AilmentType | undefined;
  let eStatChangeText: string | undefined;

  if (enemyFlinched) {
    eSkippedReason = 'flinch';
    const flinchMsg = `💫 ${enemy.name} hesitou e não conseguiu atacar!`;
    enemyNarrative.push(flinchMsg);
    logs.unshift(flinchMsg);
  } else {
    const ePreCheck = checkPreTurnAilment(enemy);
    if (ePreCheck.narrative) {
      enemyNarrative.push(ePreCheck.narrative);
      logs.unshift(ePreCheck.narrative);
    }
    if (ePreCheck.blocked) {
      eSkippedReason = ePreCheck.reason;
    } else {
      const eUseMsg = `${enemy.name} selvagem usou ${eMoveName}!`;
      enemyNarrative.push(eUseMsg);
      logs.unshift(eUseMsg);

      const eAcc = getEffectiveAccuracy(eSelectedMove, weatherInfo.id, enemy.pokemonId);
      if (Math.random() * 100 > eAcc) {
        eMissed = true;
        const missMsg = `Mas o ataque de ${enemy.name} errou o alvo!`;
        enemyNarrative.push(missMsg);
        logs.unshift(missMsg);
      } else if (eSelectedMove.category === 'status' || eSelectedMove.power === 0) {
        if (eSelectedMove.statusEffect && eSelectedMove.statusEffect.type !== 'flinch') {
          if (Math.random() <= eSelectedMove.statusEffect.chance) {
            const ailRes = tryApplyAilment(playerPok, eSelectedMove.statusEffect.type, eType);
            if (ailRes.applied) {
              eStatusApplied = eSelectedMove.statusEffect.type;
              const msg = getAilmentAppliedNarrative(playerPok.name, eSelectedMove.statusEffect.type);
              enemyNarrative.push(msg);
              logs.unshift(msg);
            } else {
              const noEff = `Não afetou ${playerPok.name}!`;
              enemyNarrative.push(noEff);
              logs.unshift(noEff);
            }
          }
        }
        if (eSelectedMove.statChange && Math.random() <= eSelectedMove.statChange.chance) {
          const scTarget = eSelectedMove.statChange.target === 'self' ? enemy : playerPok;
          const scRes = applyStatChangeTo(scTarget, eSelectedMove.statChange.stat, eSelectedMove.statChange.stages);
          eStatChangeText = scRes.badgeText;
          if (scRes.narrative) {
            enemyNarrative.push(scRes.narrative);
            logs.unshift(scRes.narrative);
          }
        }
      } else {
        let eMultiplier = getMultiplier(eType, POKEMON_DB[playerPok.pokemonId]?.types || []);
        const eStab = getStabMultiplier(eType, POKEMON_DB[enemy.pokemonId]?.types || []);
        const eWeatherMult = getWeatherMoveMultiplier(weatherInfo.id, eType, state.currentRoute);

        // Player Defensive Abilities & Held Items
        const pDefAbility = playerPok.ability || resolveAbilityForSpecies(playerPok.pokemonId, POKEMON_DB[playerPok.pokemonId]?.types || []);
        let defDmgMult = 1.0;
        let absorbedHit = false;

        if (pDefAbility === 'levitate' && eType === 'Ground') {
          eMultiplier = 0;
          logs.unshift(`👻 Levitate tornou ${playerPok.name} imune ao golpe Terra!`);
        } else if (pDefAbility === 'flashFire' && eType === 'Fire') {
          eMultiplier = 0;
          playAbilityTriggerSound();
          logs.unshift(`☄️ Flash Fire absorveu o golpe de Fogo inimigo!`);
        } else if (
          (pDefAbility === 'waterAbsorb' && eType === 'Water') ||
          (pDefAbility === 'voltAbsorb' && eType === 'Electric')
        ) {
          absorbedHit = true;
          eMultiplier = 0;
          const absHeal = Math.max(1, Math.floor(playerPok.maxHp * 0.18));
          playerPok.currentHp = Math.min(playerPok.maxHp, playerPok.currentHp + absHeal);
          playAbilityTriggerSound();
          const absMsg = `${ABILITIES[pDefAbility]?.icon || '✨'} ${ABILITIES[pDefAbility]?.name} absorveu ${eMoveName} e curou +${absHeal} HP!`;
          enemyNarrative.push(absMsg);
          logs.unshift(absMsg);
        } else if (pDefAbility === 'thickFat' && (eType === 'Fire' || eType === 'Ice')) {
          defDmgMult *= 0.5;
        } else if (pDefAbility === 'intimidate') {
          defDmgMult *= 0.85;
        }

        const canStillEvolve = Boolean(POKEMON_DB[playerPok.pokemonId]?.evolvesTo || POKEMON_DB[playerPok.pokemonId]?.altEvolutions?.length);
        if (playerPok.heldItem === 'eviolite' && canStillEvolve) {
          defDmgMult *= 0.68;
        }

        const eAtkStage = getStatStageMultiplier(enemy.statStages?.atk || 0);
        const pDefStage = getStatStageMultiplier(playerPok.statStages?.def || 0);
        const eBurnPenalty = enemy.ailment === 'burn' && eSelectedMove.category === 'physical' ? 0.75 : 1.0;

        const eBaseCrit = 0.125 + (eSelectedMove.critStage || 0) * 0.15;
        eHitsCount = eSelectedMove.hits
          ? eSelectedMove.hits[0] + Math.floor(Math.random() * (eSelectedMove.hits[1] - eSelectedMove.hits[0] + 1))
          : 1;

        if (eMultiplier === 0 || absorbedHit) {
          eDamage = 0;
        } else {
          let totalEDmg = 0;
          for (let h = 0; h < eHitsCount; h++) {
            const hitCrit = Math.random() < eBaseCrit;
            if (hitCrit) eCrit = true;
            const singleDmg = Math.max(
              1,
              Math.floor(
                ((enemy.attack * eAtkStage * eBurnPenalty * defDmgMult) / Math.max(0.5, pDefStage)) *
                  (eSelectedMove.power / 40) *
                  0.5 *
                  eMultiplier *
                  eStab *
                  eWeatherMult *
                  (hitCrit ? 1.5 : 1) *
                  (0.85 + Math.random() * 0.3)
              )
            );
            totalEDmg += singleDmg;
          }
          eDamage = totalEDmg;
        }

        const prevPlayerHp = playerPok.currentHp;
        playerPok.currentHp = Math.max(0, playerPok.currentHp - eDamage);

        // Sturdy or Focus Sash lethal blow survival
        if (playerPok.currentHp === 0 && eDamage > 0) {
          const hpBeforeRatio = prevPlayerHp / Math.max(1, playerPok.maxHp);
          if (pDefAbility === 'sturdy' && hpBeforeRatio >= 0.80) {
            playerPok.currentHp = 1;
            playAbilityTriggerSound();
            const sturdyMsg = `🪨 Sturdy! ${playerPok.name} resistiu ao golpe fatal com 1 HP!`;
            enemyNarrative.push(sturdyMsg);
            logs.unshift(sturdyMsg);
          } else if (playerPok.heldItem === 'focusSash' && hpBeforeRatio >= 0.75) {
            playerPok.currentHp = 1;
            playAbilityTriggerSound();
            const sashMsg = `🎗️ Focus Sash! ${playerPok.name} aguentou firme com 1 HP!`;
            enemyNarrative.push(sashMsg);
            logs.unshift(sashMsg);
          }
        }

        // Static contact paralyze chance
        if (eDamage > 0 && pDefAbility === 'static' && !enemy.ailment && Math.random() < 0.20) {
          const statRes = tryApplyAilment(enemy, 'paralyze', 'Electric');
          if (statRes.applied) {
            playAbilityTriggerSound();
            logs.unshift(`⚡ Static de ${playerPok.name} paralisou ${enemy.name}!`);
          }
        }

        if (eMultiplier === 0) {
          const imm = `Não teve efeito contra ${playerPok.name}! (Imunidade 0x)`;
          enemyNarrative.push(imm);
          logs.unshift(imm);
        } else {
          if (eCrit) {
            enemyNarrative.push('Golpe crítico!');
            logs.unshift('💥 Golpe crítico!');
          }
          if (eMultiplier >= 2) {
            enemyNarrative.push(`É super efetivo! (${eMultiplier}x)`);
            logs.unshift(`⚡ É super efetivo! (${eMultiplier}x)`);
          } else if (eMultiplier < 1) {
            enemyNarrative.push(`Não é muito efetivo... (${eMultiplier}x)`);
            logs.unshift(`🔻 Não é muito efetivo... (${eMultiplier}x)`);
          }
          if (eHitsCount > 1) {
            const multiMsg = `Acertou ${eHitsCount} vezes!`;
            enemyNarrative.push(multiMsg);
            logs.unshift(multiMsg);
          }
          const eDmgMsg = `${playerPok.name} sofreu ${eDamage} de dano!`;
          enemyNarrative.push(eDmgMsg);
          logs.unshift(`(${eDmgMsg})`);
        }

        // Enemy Drain
        if (eSelectedMove.drainPct && enemy.currentHp < enemy.maxHp && eDamage > 0) {
          const healAmt = Math.max(1, Math.floor(eDamage * eSelectedMove.drainPct));
          const actualHeal = Math.min(enemy.maxHp - enemy.currentHp, healAmt);
          enemy.currentHp = Math.min(enemy.maxHp, enemy.currentHp + healAmt);
          if (actualHeal > 0) {
            eHealAmount = actualHeal;
            const dMsg = `${enemy.name} drenou +${actualHeal} HP!`;
            enemyNarrative.push(dMsg);
            logs.unshift(`💚 ${dMsg}`);
          }
        }

        // Enemy Recoil
        if (eSelectedMove.recoilPct && eDamage > 0 && enemy.currentHp > 1) {
          const rec = Math.min(enemy.currentHp - 1, Math.max(1, Math.floor(eDamage * eSelectedMove.recoilPct)));
          if (rec > 0) {
            enemy.currentHp -= rec;
            eRecoilDamage = rec;
            const rMsg = `${enemy.name} sofreu ${rec} de recuo!`;
            enemyNarrative.push(rMsg);
            logs.unshift(`💢 ${rMsg}`);
          }
        }

        // Secondary Ailment on Player
        if (playerPok.currentHp > 0 && eMultiplier > 0 && eSelectedMove.statusEffect && eSelectedMove.statusEffect.type !== 'flinch') {
          if (Math.random() <= eSelectedMove.statusEffect.chance) {
            const ailRes = tryApplyAilment(playerPok, eSelectedMove.statusEffect.type, eType);
            if (ailRes.thawed) {
              const tMsg = `🔥 ${playerPok.name} descongelou com o ataque de Fogo!`;
              enemyNarrative.push(tMsg);
              logs.unshift(tMsg);
            } else if (ailRes.applied) {
              eStatusApplied = eSelectedMove.statusEffect.type;
              const aMsg = getAilmentAppliedNarrative(playerPok.name, eSelectedMove.statusEffect.type);
              enemyNarrative.push(aMsg);
              logs.unshift(aMsg);
            }
          }
        } else if (playerPok.currentHp > 0 && playerPok.ailment === 'freeze' && eType === 'Fire') {
          playerPok.ailment = undefined;
          playerPok.ailmentTurns = undefined;
          const tMsg = `🔥 ${playerPok.name} descongelou!`;
          enemyNarrative.push(tMsg);
          logs.unshift(tMsg);
        }

        // Secondary Stat Change
        if (eMultiplier > 0 && eSelectedMove.statChange && Math.random() <= eSelectedMove.statChange.chance) {
          const scTarget = eSelectedMove.statChange.target === 'self' ? enemy : playerPok;
          if (!(scTarget === playerPok && playerPok.currentHp <= 0)) {
            const scRes = applyStatChangeTo(scTarget, eSelectedMove.statChange.stat, eSelectedMove.statChange.stages);
            eStatChangeText = scRes.badgeText;
            if (scRes.narrative) {
              enemyNarrative.push(scRes.narrative);
              logs.unshift(scRes.narrative);
            }
          }
        }
      }
    }
  }

  // End-of-turn Burn / Poison & Weather Chip Damage
  let enemyChipDamage = 0;
  let playerChipDamage = 0;

  if (enemy.currentHp > 1 && (enemy.ailment === 'burn' || enemy.ailment === 'poison')) {
    const pct = enemy.ailment === 'burn' ? 1 / 16 : 1 / 12;
    const chip = Math.min(enemy.currentHp - 1, Math.max(1, Math.floor(enemy.maxHp * pct)));
    if (chip > 0) {
      enemy.currentHp -= chip;
      enemyChipDamage += chip;
      const msg = enemy.ailment === 'burn'
        ? `🔥 ${enemy.name} sofreu ${chip} de dano pela queimadura!`
        : `☠️ ${enemy.name} sofreu ${chip} de dano pelo veneno!`;
      endNarrative.push(msg);
      logs.unshift(msg);
    }
  }

  if (playerPok.currentHp > 0 && (playerPok.ailment === 'burn' || playerPok.ailment === 'poison')) {
    const pct = playerPok.ailment === 'burn' ? 1 / 16 : 1 / 12;
    const chip = Math.max(1, Math.floor(playerPok.maxHp * pct));
    playerPok.currentHp = Math.max(0, playerPok.currentHp - chip);
    playerChipDamage += chip;
    const msg = playerPok.ailment === 'burn'
      ? `🔥 ${playerPok.name} sofreu ${chip} de dano pela queimadura!`
      : `☠️ ${playerPok.name} sofreu ${chip} de dano pelo veneno!`;
    endNarrative.push(msg);
    logs.unshift(msg);
  }

  if (weatherInfo.chipDamageTypesExempt && playerPok.currentHp > 0 && enemy.currentHp > 0) {
    const playerTypes = POKEMON_DB[playerPok.pokemonId]?.types || [];
    const enemyTypes = POKEMON_DB[enemy.pokemonId]?.types || [];
    const playerExempt = playerTypes.some(t => weatherInfo.chipDamageTypesExempt?.includes(t));
    const enemyExempt = enemyTypes.some(t => weatherInfo.chipDamageTypesExempt?.includes(t));

    if (!enemyExempt && enemy.currentHp > 1) {
      const chip = Math.min(enemy.currentHp - 1, Math.max(1, Math.floor(enemy.maxHp * 0.04)));
      enemy.currentHp -= chip;
      enemyChipDamage += chip;
      const msg = `${weatherInfo.icon} ${enemy.name} sofreu ${chip} de dano por ${weatherInfo.name}!`;
      endNarrative.push(msg);
      logs.unshift(msg);
    }
    if (!playerExempt && playerPok.currentHp > 0) {
      const chip = Math.max(1, Math.floor(playerPok.maxHp * 0.04));
      playerPok.currentHp = Math.max(0, playerPok.currentHp - chip);
      playerChipDamage += chip;
      const msg = `${weatherInfo.icon} ${playerPok.name} sofreu ${chip} de dano por ${weatherInfo.name}!`;
      endNarrative.push(msg);
      logs.unshift(msg);
    }
  }

  // Leftovers Held Item End-of-Turn Regen
  if (playerPok.currentHp > 0 && playerPok.currentHp < playerPok.maxHp && playerPok.heldItem === 'leftovers') {
    const regen = Math.max(1, Math.floor(playerPok.maxHp * 0.07));
    const actual = Math.min(playerPok.maxHp - playerPok.currentHp, regen);
    if (actual > 0) {
      playerPok.currentHp += actual;
      const msg = `🍎 Leftovers recuperou +${actual} HP de ${playerPok.name}!`;
      endNarrative.push(msg);
      logs.unshift(msg);
    }
  }

  if (playerPok.currentHp <= 0) {
    playerPok.currentHp = 0;
    playerPok.status = 'fainted';
    playerPok.ailment = undefined;
    playerPok.ailmentTurns = undefined;
    playerPok.statStages = undefined;
    const fMsg = `${playerPok.name} desmaiou!`;
    endNarrative.push(fMsg);
    logs.unshift(fMsg);
  }

  nextState.party[state.activePokemonIndex] = playerPok;

  if (playerPok.status === 'fainted') {
    const nextHealthyIdx = nextState.party.findIndex(p => p.status === 'healthy' && p.currentHp > 0);
    if (nextHealthyIdx !== -1) {
      nextState.activePokemonIndex = nextHealthyIdx;
      const switchMsg = `Vai, ${nextState.party[nextHealthyIdx].name}!`;
      endNarrative.push(switchMsg);
      logs.unshift(switchMsg);
    } else if (state.settings.autoHeal !== false) {
      nextState.party = nextState.party.map(restorePokemonFull);
      nextState.activePokemonIndex = 0;
      nextState.healCooldown = 3;
      const healMsg = `🏥 Auto-Cura: Todos desmaiaram! Curando equipe no Centro Pokémon...`;
      endNarrative.push(healMsg);
      logs.unshift(healMsg);
    } else {
      const warnMsg = `⚠️ Todos os Pokémon desmaiaram! Cure sua equipe no Centro Pokémon.`;
      endNarrative.push(warnMsg);
      logs.unshift(warnMsg);
    }
  }

  nextState.lastCombatAction = {
    ...nextState.lastCombatAction!,
    enemyActorName: enemy.name,
    enemyMoveId: eSelectedMove.id,
    enemyMoveName: eMoveName,
    enemyMoveType: eType,
    enemyDamage: eDamage,
    enemyIsCrit: eCrit,
    enemyMissed: eMissed,
    enemySkippedReason: eSkippedReason,
    enemyMultiHitCount: eHitsCount > 1 ? eHitsCount : undefined,
    enemyHealAmount: eHealAmount > 0 ? eHealAmount : undefined,
    enemyRecoilDamage: eRecoilDamage > 0 ? eRecoilDamage : undefined,
    enemyStatusApplied: eStatusApplied,
    enemyStatChangeText: eStatChangeText,
    enemyChipDamage: enemyChipDamage > 0 ? enemyChipDamage : undefined,
    playerChipDamage: playerChipDamage > 0 ? playerChipDamage : undefined,
    enemyNarrative,
    endNarrative
  };

  nextState.enemy = enemy;
  nextState.logs = logs.slice(0, 50);

  return nextState;
};

/**
 * 1-second real-time ticker for timed boosts (Ovo da Sorte, X-Ataque, etc.),
 * dynamic regional weather countdown, and Pokémon Center recovery cooldown.
 * Kept separate from processTick so slowing combat to 1x (3.6s) never slows down timers!
 */
export const tickRealTimeTimers = (state: GameState): GameState => {
  let changed = false;
  let boostLogs: string[] = [];

  // 1. Timed Boosters (1s per real second)
  let currentTimedBoosts = state.timedBoosts || [];
  if (currentTimedBoosts.length > 0) {
    changed = true;
    const nextBoosts = [];
    for (const b of currentTimedBoosts) {
      const nextRemaining = b.remainingSeconds - 1;
      if (nextRemaining > 0) {
        nextBoosts.push({ ...b, remainingSeconds: nextRemaining });
      } else {
        boostLogs.push(`⏳ O efeito de "${b.name}" expirou!`);
      }
    }
    currentTimedBoosts = nextBoosts;
  }

  // 2. Organic Regional Weather Front Simulation (Location + Time of Day + Markov Randomness)
  const activeTod = getRealTimeOfDay(state.settings.timeOfDayMode);
  let currentWeather: WeatherType = state.currentWeather || getRoutePrimaryWeather(state.currentRoute, activeTod);
  if (activeTod === 'night' && currentWeather === 'Sunny' && state.currentRoute !== 27) {
    currentWeather = rollRouteWeather(state.currentRoute, activeTod, currentWeather);
    changed = true;
  }
  let weatherTimer = (state.weatherTimer ?? getNextWeatherDurationSeconds(state.currentRoute)) - 1;
  changed = true;
  if (weatherTimer <= 0) {
    const nextWeather = rollRouteWeather(state.currentRoute, activeTod, currentWeather);
    weatherTimer = getNextWeatherDurationSeconds(state.currentRoute);
    if (nextWeather !== currentWeather) {
      currentWeather = nextWeather;
      const wInfo = getWeatherInfo(currentWeather, state.currentRoute, activeTod);
      const tele = getAtmosphericTelemetry(state.currentRoute, currentWeather, activeTod);
      boostLogs.push(`${wInfo.icon} Frente climática em ${ROUTES[state.currentRoute]?.name || 'Kanto'}: ${wInfo.name} (${tele.temperatureC}°C • ${tele.trendLabel}).`);
    }
  }

  // 3. Pokémon Center Healing Cooldown (1s per real second)
  let healCooldown = state.healCooldown;
  let nextParty = state.party;
  let nextActiveIdx = state.activePokemonIndex;
  if (healCooldown > 0) {
    healCooldown -= 1;
    if (healCooldown === 0) {
      nextParty = state.party.map(restorePokemonFull);
      nextActiveIdx = 0;
      boostLogs.push('🏥 Equipe 100% recuperada (HP, PP e Status) no Centro Pokémon!');
    }
  }

  if (!changed && healCooldown === state.healCooldown && boostLogs.length === 0) {
    return state;
  }

  return {
    ...state,
    party: nextParty,
    activePokemonIndex: nextActiveIdx,
    healCooldown,
    currentWeather,
    weatherTimer,
    timedBoosts: currentTimedBoosts,
    logs: boostLogs.length > 0 ? [...boostLogs, ...state.logs].slice(0, 50) : state.logs
  };
};

let lastExploreHoldTimestamp = 0;
let interiorPauseActive = false;

export const setOverworldInteriorActive = (active: boolean) => {
  interiorPauseActive = active;
  if (active) {
    lastExploreHoldTimestamp = 0;
  }
};

export const spawnOverworldEncounter = (
  state: GameState,
  forcedPokemonId?: number,
  forceShiny?: boolean,
  trainerChallengeName?: string
): GameState => {
  lastExploreHoldTimestamp = 0;
  if (state.enemy) return state;

  const preSpawnAdv = tryAutoAdvanceRoute(state);
  const activeState = preSpawnAdv.state;
  const route = ROUTES[activeState.currentRoute] || ROUTES[1];

  let newEnemy: PokemonInstance;
  if (forcedPokemonId && POKEMON_DB[forcedPokemonId]) {
    const tod = getRealTimeOfDay(activeState.settings.timeOfDayMode);
    const todInfo = TIME_OF_DAY_DB[tod];
    const weatherInfo = getWeatherInfo(activeState.currentWeather, activeState.currentRoute, tod);
    const variance = Math.floor(Math.random() * 3) - 1;
    const level = Math.max(1, route.recommendedLevel + variance);
    const vipShinyMult = activeState.vipPass?.active ? 1.5 : 1.0;
    const totalShinyMult =
      weatherInfo.shinyMultiplier *
      todInfo.shinyBonus *
      (1 + (activeState.mastery?.shinyRank || 0) * 0.5) *
      vipShinyMult;
    newEnemy = generatePokemon(forcedPokemonId, level, Boolean(forceShiny), totalShinyMult);
  } else {
    newEnemy = spawnEnemy(
      activeState.currentRoute,
      activeState.currentWeather,
      activeState.mastery?.shinyRank || 0,
      activeState.settings.timeOfDayMode,
      Boolean(activeState.vipPass?.active)
    );
  }

  if (newEnemy.isShiny) {
    playShinySparkleSound();
  }
  playPokemonCry(newEnemy.pokemonId, { pan: 0.32, volume: 0.2 });

  const isGymOrRaid = route.type === 'gym' || route.type === 'raid';
  return {
    ...activeState,
    enemy: newEnemy,
    logs: [
      newEnemy.isShiny
        ? `✨ UM ${newEnemy.name.toUpperCase()} SHINY SELVAGEM SALTOU DA GRAMA ALTA! ✨`
        : trainerChallengeName
        ? `⚡ ${trainerChallengeName} lançou ${newEnemy.name} (Nv.${newEnemy.level}) para o duelo!`
        : isGymOrRaid
        ? `🏟️ Desafio na Arena: ${newEnemy.name} (Nv.${newEnemy.level}) entrou em combate!`
        : `🌿 Um ${newEnemy.name} selvagem (Nv.${newEnemy.level}) surgiu na grama alta!`,
      ...activeState.logs
    ].slice(0, 50)
  };
};

export const spawnTrainerDuel = (
  state: GameState,
  trainerName: string,
  teamIds: number[],
  rewardDollars: number
): GameState => {
  lastExploreHoldTimestamp = 0;
  if (state.enemy || !teamIds || teamIds.length === 0) return state;

  const route = ROUTES[state.currentRoute] || ROUTES[1];
  const firstId = teamIds[0];
  const level = Math.max(2, route.recommendedLevel + (teamIds.length > 1 ? 0 : 1));
  const firstPok = generatePokemon(firstId, level, false, 1);
  playPokemonCry(firstPok.pokemonId, { pan: 0.32, volume: 0.22 });

  return {
    ...state,
    enemy: firstPok,
    activeTrainerDuel: {
      trainerName,
      teamIds,
      currentIndex: 0,
      rewardDollars
    },
    logs: [
      `⚔️ DUELO DE TREINADOR! ${trainerName} lançou ${firstPok.name} (Nv.${firstPok.level})!`,
      ...state.logs
    ].slice(0, 50)
  };
};

export const incrementOverworldEggSteps = (state: GameState, steps: number): GameState => {
  if (!Array.isArray(state.eggs) || state.eggs.length === 0 || steps <= 0) {
    return state;
  }
  const mastery = state.mastery || {
    points: 0,
    totalEarned: 0,
    critRank: 0,
    attackRank: 0,
    lifestealRank: 0,
    expRank: 0,
    shinyRank: 0,
    catchRank: 0,
    goldRank: 0
  };
  const stepGain = steps * (1 + (mastery.hatchSpeedRank || mastery.hatcheryRank || 0));
  const remainingEggs = [];
  const nextParty = [...state.party];
  const nextPc = [...state.pc];
  const nextPokedex = new Set(state.pokedex);
  const nextCaught = new Set(state.caught);
  const nextShinyCaught = new Set(state.shinyCaught || []);
  const newLogs: string[] = [];
  let hatchedCount = 0;

  for (const egg of state.eggs) {
    const prevRem =
      egg.stepsRemaining !== undefined
        ? egg.stepsRemaining
        : Math.max(0, egg.maxSteps - (egg.currentSteps || 0));
    const nextRem = prevRem - stepGain;
    if (nextRem <= 0) {
      const pool = egg.possiblePokemonIds && egg.possiblePokemonIds.length > 0 ? egg.possiblePokemonIds : [egg.pokemonId || 133];
      const chosenId = pool[Math.floor(Math.random() * pool.length)];
      const pBonus = egg.prestigeBonus || 1;
      const hatchedPok = generatePokemon(
        chosenId,
        5,
        false,
        (egg.shinyChanceMultiplier || 4) * (1 + (mastery.shinyRank || 0) * 0.5)
      );
      hatchedPok.isBred = true;
      hatchedPok.prestigeLevel = pBonus;
      const boosted = computePokemonStats(
        hatchedPok.pokemonId,
        hatchedPok.level,
        hatchedPok.isShiny,
        hatchedPok.nature,
        hatchedPok.ivs,
        pBonus,
        true
      );
      hatchedPok.maxHp = boosted.maxHp;
      hatchedPok.currentHp = boosted.maxHp;
      hatchedPok.attack = boosted.attack;
      hatchedPok.defense = boosted.defense;

      if (nextParty.length < 6) {
        nextParty.push(hatchedPok);
      } else {
        nextPc.push(hatchedPok);
      }
      nextPokedex.add(hatchedPok.pokemonId);
      nextCaught.add(hatchedPok.pokemonId);
      if (hatchedPok.isShiny) nextShinyCaught.add(hatchedPok.pokemonId);
      hatchedCount++;
      playEggHatchSound();
      newLogs.unshift(
        `🥚 Caminhando em Kanto, o Ovo de ${hatchedPok.name} chocou! Nasceu ${hatchedPok.isShiny ? '✨ SHINY ' : ''}${hatchedPok.name} (+${pBonus}⭐)!`
      );
    } else {
      remainingEggs.push({
        ...egg,
        stepsRemaining: nextRem,
        currentSteps: egg.maxSteps - nextRem
      });
    }
  }

  return {
    ...state,
    party: nextParty,
    pc: nextPc,
    pokedex: Array.from(nextPokedex),
    caught: Array.from(nextCaught),
    shinyCaught: Array.from(nextShinyCaught),
    eggs: remainingEggs,
    stats: hatchedCount > 0
      ? {
          totalKills: state.stats?.totalKills || 0,
          totalCatches: state.stats?.totalCatches || 0,
          totalShinies: (state.stats?.totalShinies || 0),
          totalShinyCatches: state.stats?.totalShinyCatches || 0,
          totalEggsHatched: (state.stats?.totalEggsHatched || 0) + hatchedCount,
          eggsHatched: (state.stats?.eggsHatched || 0) + hatchedCount,
          totalPrestiges: state.stats?.totalPrestiges || 0
        }
      : state.stats,
    logs: newLogs.length > 0 ? [...newLogs, ...state.logs].slice(0, 50) : state.logs
  };
};

export const processTick = (state: GameState): GameState => {
  if (state.healCooldown > 0) {
    lastExploreHoldTimestamp = 0;
    return state;
  }

  const allFainted = state.party.every(p => p.status === 'fainted' || p.currentHp <= 0);
  if (allFainted) {
    lastExploreHoldTimestamp = 0;
    if (state.settings.autoHeal !== false) {
      const healedParty = state.party.map(restorePokemonFull);
      return {
        ...state,
        party: healedParty,
        activePokemonIndex: 0,
        healCooldown: 3,
        logs: ['🏥 Auto-Cura (Centro Pokémon): Curando toda a equipe automaticamente...', ...state.logs].slice(0, 50)
      };
    }
    return state;
  }

  const activePokemon = state.party[state.activePokemonIndex];
  if (!activePokemon || activePokemon.status === 'fainted' || activePokemon.currentHp <= 0) {
    const nextIdx = state.party.findIndex(p => p.status === 'healthy' && p.currentHp > 0);
    if (nextIdx !== -1) {
      return {
        ...state,
        activePokemonIndex: nextIdx,
        logs: [`Vai, ${state.party[nextIdx].name}!`, ...state.logs].slice(0, 50)
      };
    }
  }

  // If a dramatic PokéBall capture sequence is actively playing, wait for it to finish before spawning/acting!
  if (state.lastCatchAttempt) {
    const speed = state.settings?.gameSpeed || 1;
    const catchAnimDurationMs = speed === 3 ? 1350 : speed === 2 ? 1850 : 2600;
    if (Date.now() - state.lastCatchAttempt.timestamp < catchAnimDurationMs) {
      return state;
    }
  }

  if (!state.enemy) {
    // Pause wild encounters while Trainer is safely inside a 3D Pokémon Center or PokéMart interior!
    if (interiorPauseActive) {
      return state;
    }
    // In Living Kanto Overworld mode, let the 3D Trainer walk into tall grass / gym door to trigger encounters!
    if (state.settings.worldExploreMode !== false) {
      // If manual exploration is active (Auto-Walk OFF), never force-spawn encounters until trainer steps in grass
      if (state.settings.autoWalkOverworld === false) {
        return state;
      }
      const now = Date.now();
      const isTabHidden = typeof document !== 'undefined' && document.hidden;
      if (lastExploreHoldTimestamp === 0) {
        lastExploreHoldTimestamp = now;
        if (!isTabHidden) return state;
      }
      // Background-safe fallback: if tab is hidden or > 7.5s elapsed, auto-spawn so idle farming never stalls
      if (!isTabHidden && now - lastExploreHoldTimestamp < 7500) {
        return state;
      }
    }
    return spawnOverworldEncounter(state);
  }

  lastExploreHoldTimestamp = 0;

  if (state.settings.battleMode === 'wait') {
    return state;
  }

  return executeCombatRound(state);
};

export const computeOfflineProgress = (
  state: GameState,
  elapsedSeconds: number
): { nextState: GameState; report: import('../types').OfflineProgressReport | null } => {
  const MIN_OFFLINE_SECONDS = 60;
  const MAX_OFFLINE_SECONDS = 8 * 3600; // Cap at 8 hours
  if (elapsedSeconds < MIN_OFFLINE_SECONDS || !state.party || state.party.length === 0) {
    return { nextState: state, report: null };
  }

  const clampedSeconds = Math.min(elapsedSeconds, MAX_OFFLINE_SECONDS);
  const route = ROUTES[state.currentRoute] || ROUTES[1];
  const avgPartyLevel = state.party.reduce((sum, p) => sum + p.level, 0) / state.party.length;
  const powerRatio = Math.max(0.35, Math.min(2.0, avgPartyLevel / Math.max(1, route.recommendedLevel)));

  // Conservative offline farming cadence (~1 kill every 10-20s adjusted by power & speed)
  const speedFactor = state.settings?.gameSpeed === 3 ? 1.5 : state.settings?.gameSpeed === 2 ? 1.25 : 1.0;
  const secondsPerKill = Math.max(6, 16 / (powerRatio * speedFactor));
  const kills = Math.max(1, Math.floor(clampedSeconds / secondsPerKill));

  const goldMasteryMult = 1 + (state.mastery?.goldRank || 0) * 0.08;
  const expMasteryMult = 1 + (state.mastery?.expRank || 0) * 0.08;
  const vipGoldMult = state.vipPass?.active ? 1.5 : 1.0;
  const vipExpMult = state.vipPass?.active ? 1.35 : 1.0;

  const dollarsPerKill = Math.max(12, Math.round((18 + route.recommendedLevel * 6) * goldMasteryMult * vipGoldMult));
  const dollarsEarned = kills * dollarsPerKill;

  const baseXpPerKill = Math.max(10, Math.round((16 + route.recommendedLevel * 8) * (state.inventory?.expMultiplier || 1) * expMasteryMult * vipExpMult));
  const xpPerPokemon = Math.round((kills * baseXpPerKill) / Math.max(1, state.party.length) * 0.75);

  const evoLogs: string[] = [];
  let levelsGained = 0;
  const evolvedNames: string[] = [];

  const nextParty = state.party.map((pok) => {
    const beforeLevel = pok.level;
    const beforeName = pok.name;
    const updated = checkLevelUpAndEvolve({ ...pok, xp: pok.xp + xpPerPokemon }, evoLogs);
    levelsGained += Math.max(0, updated.level - beforeLevel);
    if (updated.name !== beforeName) {
      evolvedNames.push(`${beforeName} → ${updated.name}`);
    }
    return updated;
  });

  const nextRouteKills = {
    ...(state.routeKills || {}),
    [state.currentRoute]: (state.routeKills?.[state.currentRoute] || 0) + kills
  };

  const nextStats = {
    ...(state.stats || { totalKills: 0, totalCatches: 0 }),
    totalKills: (state.stats?.totalKills || 0) + kills
  };

  const minsAway = Math.floor(clampedSeconds / 60);
  const summaryLog = `🌙 Progresso Offline (${minsAway} min): +${kills} vitórias, +₽${dollarsEarned.toLocaleString()}, +${xpPerPokemon.toLocaleString()} XP/Pokémon!`;

  return {
    nextState: {
      ...state,
      party: nextParty,
      inventory: {
        ...state.inventory,
        pokeDollars: (state.inventory?.pokeDollars || 0) + dollarsEarned
      },
      routeKills: nextRouteKills,
      stats: nextStats,
      logs: [summaryLog, ...evoLogs, ...(state.logs || [])].slice(0, 50)
    },
    report: {
      elapsedSeconds: clampedSeconds,
      routeName: route.name,
      kills,
      dollarsEarned,
      xpPerPokemon,
      levelsGained,
      evolvedNames
    }
  };
};
