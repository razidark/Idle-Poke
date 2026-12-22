import { ElementType, HeldItemId, PokemonIVs, PokemonNatureId } from '../types';

export interface NatureConfig {
  id: PokemonNatureId;
  name: string;
  atkMult: number;
  defMult: number;
  hpMult: number;
  summary: string;
}

export const NATURES: Record<PokemonNatureId, NatureConfig> = {
  adamant: { id: 'adamant', name: 'Adamant', atkMult: 1.12, defMult: 0.94, hpMult: 1.0, summary: '+12% ATK / -6% DEF' },
  brave: { id: 'brave', name: 'Brave', atkMult: 1.10, defMult: 1.0, hpMult: 0.95, summary: '+10% ATK / -5% HP' },
  jolly: { id: 'jolly', name: 'Jolly', atkMult: 1.08, defMult: 1.0, hpMult: 1.0, summary: '+8% ATK (Ágil)' },
  modest: { id: 'modest', name: 'Modest', atkMult: 1.12, defMult: 0.95, hpMult: 1.0, summary: '+12% ATK / -5% DEF' },
  timid: { id: 'timid', name: 'Timid', atkMult: 1.06, defMult: 1.04, hpMult: 0.96, summary: '+6% ATK / +4% DEF / -4% HP' },
  bold: { id: 'bold', name: 'Bold', atkMult: 0.94, defMult: 1.12, hpMult: 1.02, summary: '+12% DEF / +2% HP / -6% ATK' },
  impish: { id: 'impish', name: 'Impish', atkMult: 0.95, defMult: 1.12, hpMult: 1.0, summary: '+12% DEF / -5% ATK' },
  calm: { id: 'calm', name: 'Calm', atkMult: 0.95, defMult: 1.08, hpMult: 1.06, summary: '+8% DEF / +6% HP / -5% ATK' },
  careful: { id: 'careful', name: 'Careful', atkMult: 0.96, defMult: 1.06, hpMult: 1.08, summary: '+8% HP / +6% DEF / -4% ATK' },
  relaxed: { id: 'relaxed', name: 'Relaxed', atkMult: 1.0, defMult: 1.08, hpMult: 1.04, summary: '+8% DEF / +4% HP' },
  lonely: { id: 'lonely', name: 'Lonely', atkMult: 1.10, defMult: 0.92, hpMult: 1.03, summary: '+10% ATK / +3% HP / -8% DEF' },
  naughty: { id: 'naughty', name: 'Naughty', atkMult: 1.14, defMult: 0.92, hpMult: 0.96, summary: '+14% ATK / -8% DEF / -4% HP' },
  hardy: { id: 'hardy', name: 'Hardy', atkMult: 1.02, defMult: 1.02, hpMult: 1.02, summary: 'Equilibrado (+2% Todos)' },
  serious: { id: 'serious', name: 'Serious', atkMult: 1.02, defMult: 1.02, hpMult: 1.02, summary: 'Equilibrado (+2% Todos)' },
  quirky: { id: 'quirky', name: 'Quirky', atkMult: 1.03, defMult: 1.01, hpMult: 1.02, summary: 'Equilibrado (+3% ATK)' }
};

export const NATURE_IDS = Object.keys(NATURES) as PokemonNatureId[];

export function rollRandomNature(): PokemonNatureId {
  return NATURE_IDS[Math.floor(Math.random() * NATURE_IDS.length)];
}

export function rollPokemonIVs(tier: 'wild' | 'shiny' | 'bred' | 'legendary' = 'wild'): PokemonIVs {
  const minVal =
    tier === 'legendary' ? 24 : tier === 'shiny' ? 22 : tier === 'bred' ? 20 : 4;
  const roll = () => minVal + Math.floor(Math.random() * (32 - minVal));
  return {
    hp: roll(),
    atk: roll(),
    def: roll()
  };
}

export function getIvPercentage(ivs?: PokemonIVs): number {
  if (!ivs) return 50;
  return Math.round(((ivs.hp + ivs.atk + ivs.def) / 93) * 100);
}

export function getIvGrade(ivs?: PokemonIVs): { label: string; colorClass: string } {
  const pct = getIvPercentage(ivs);
  if (pct >= 92) return { label: 'S+', colorClass: 'text-amber-300 border-amber-400/60 bg-amber-500/15' };
  if (pct >= 80) return { label: 'S', colorClass: 'text-purple-300 border-purple-400/60 bg-purple-500/15' };
  if (pct >= 65) return { label: 'A', colorClass: 'text-cyan-300 border-cyan-400/50 bg-cyan-500/15' };
  if (pct >= 45) return { label: 'B', colorClass: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/10' };
  return { label: 'C', colorClass: 'text-zinc-400 border-zinc-600/50 bg-zinc-800/40' };
}

export interface AbilityConfig {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export const ABILITIES: Record<string, AbilityConfig> = {
  blaze: {
    id: 'blaze',
    name: 'Blaze',
    icon: '🔥',
    description: '+45% de dano com golpes de Fogo quando estiver abaixo de 40% de HP.'
  },
  torrent: {
    id: 'torrent',
    name: 'Torrent',
    icon: '💧',
    description: '+45% de dano com golpes de Água quando estiver abaixo de 40% de HP.'
  },
  overgrow: {
    id: 'overgrow',
    name: 'Overgrow',
    icon: '🌿',
    description: '+45% de dano com golpes de Planta quando estiver abaixo de 40% de HP.'
  },
  swarm: {
    id: 'swarm',
    name: 'Swarm',
    icon: '🐞',
    description: '+40% de dano com golpes de Inseto quando estiver abaixo de 45% de HP.'
  },
  static: {
    id: 'static',
    name: 'Static',
    icon: '⚡',
    description: '20% de chance de paralisar o inimigo ao sofrer um ataque.'
  },
  intimidate: {
    id: 'intimidate',
    name: 'Intimidate',
    icon: '🦁',
    description: 'Reduz o dano recebido dos golpes inimigos em 15%.'
  },
  sturdy: {
    id: 'sturdy',
    name: 'Sturdy',
    icon: '🪨',
    description: 'Resiste a um golpe fatal com 1 HP se estiver acima de 80% de HP.'
  },
  technician: {
    id: 'technician',
    name: 'Technician',
    icon: '⚙️',
    description: '+35% de poder em golpes com força base de 60 ou menos.'
  },
  guts: {
    id: 'guts',
    name: 'Guts',
    icon: '💪',
    description: '+45% de Ataque quando estiver afetado por qualquer status negativo.'
  },
  levitate: {
    id: 'levitate',
    name: 'Levitate',
    icon: '👻',
    description: 'Imunidade total a golpes do tipo Terra (Ground).'
  },
  waterAbsorb: {
    id: 'waterAbsorb',
    name: 'Water Absorb',
    icon: '🌊',
    description: 'Absorve golpes de Água e recupera 18% do HP máximo.'
  },
  voltAbsorb: {
    id: 'voltAbsorb',
    name: 'Volt Absorb',
    icon: '🔋',
    description: 'Absorve golpes Elétricos e recupera 18% do HP máximo.'
  },
  flashFire: {
    id: 'flashFire',
    name: 'Flash Fire',
    icon: '☄️',
    description: 'Imune a Fogo e fortalece ataques próprios em +15%.'
  },
  thickFat: {
    id: 'thickFat',
    name: 'Thick Fat',
    icon: '🛡️',
    description: 'Reduz dano recebido de Fogo e Gelo pela metade (50%).'
  },
  pressure: {
    id: 'pressure',
    name: 'Pressure',
    icon: '👑',
    description: 'Aura Lendária: +12% de Ataque e +10% de chance Crítica.'
  },
  adaptability: {
    id: 'adaptability',
    name: 'Adaptability',
    icon: '✨',
    description: 'Bônus STAB (mesmo tipo) aumentado para 1.45x!'
  }
};

export function resolveAbilityForSpecies(pokemonId: number, types: ElementType[]): string {
  // Iconic Kanto signature abilities
  if ([4, 5, 6].includes(pokemonId)) return 'blaze';
  if ([7, 8, 9].includes(pokemonId)) return 'torrent';
  if ([1, 2, 3].includes(pokemonId)) return 'overgrow';
  if ([144, 145, 146, 150, 151].includes(pokemonId)) return 'pressure';
  if ([92, 93, 94, 109, 110].includes(pokemonId)) return 'levitate';
  if ([58, 59, 130, 23, 24].includes(pokemonId)) return 'intimidate';
  if ([74, 75, 76, 95, 81, 82].includes(pokemonId)) return 'sturdy';
  if ([134, 60, 61, 62, 131].includes(pokemonId)) return 'waterAbsorb';
  if ([135].includes(pokemonId)) return 'voltAbsorb';
  if ([37, 38, 77, 78, 136].includes(pokemonId)) return 'flashFire';
  if ([143, 86, 87].includes(pokemonId)) return 'thickFat';
  if ([66, 67, 68, 19, 20].includes(pokemonId)) return 'guts';
  if ([52, 53, 123, 133].includes(pokemonId)) return 'technician';

  const primary = types[0] || 'Normal';
  if (primary === 'Electric') return 'static';
  if (primary === 'Fire') return 'blaze';
  if (primary === 'Water') return 'torrent';
  if (primary === 'Grass') return 'overgrow';
  if (primary === 'Bug') return 'swarm';
  if (primary === 'Rock' || primary === 'Ground' || primary === 'Steel') return 'sturdy';
  if (primary === 'Ghost') return 'levitate';
  if (primary === 'Fighting') return 'guts';
  if (primary === 'Dragon') return 'intimidate';
  return 'adaptability';
}

export interface HeldItemConfig {
  id: HeldItemId;
  name: string;
  cost: number;
  iconSlug: string;
  emoji: string;
  shortTag: string;
  description: string;
}

export const HELD_ITEMS: Record<HeldItemId, HeldItemConfig> = {
  leftovers: {
    id: 'leftovers',
    name: 'Leftovers',
    cost: 4500,
    iconSlug: 'leftovers',
    emoji: '🍎',
    shortTag: '+7% HP/turno',
    description: 'Regenera 7% do HP máximo ao final de cada turno de batalha.'
  },
  lifeOrb: {
    id: 'lifeOrb',
    name: 'Life Orb',
    cost: 6500,
    iconSlug: 'life-orb',
    emoji: '🔮',
    shortTag: '+30% Dano',
    description: 'Aumenta o dano de todos os golpes em +30%, custando 7% do HP máximo ao atacar.'
  },
  choiceBand: {
    id: 'choiceBand',
    name: 'Choice Band',
    cost: 6000,
    iconSlug: 'choice-band',
    emoji: '🥋',
    shortTag: '+35% ATK',
    description: 'Potencializa o Ataque do portador em +35% durante os combates.'
  },
  focusSash: {
    id: 'focusSash',
    name: 'Focus Sash',
    cost: 4000,
    iconSlug: 'focus-sash',
    emoji: '🎗️',
    shortTag: 'Sobrevive 1 HP',
    description: 'Se o portador estiver com mais de 75% de HP, resiste a um golpe fatal com 1 HP!'
  },
  luckyEggHeld: {
    id: 'luckyEggHeld',
    name: 'Lucky Egg (Equip)',
    cost: 7500,
    iconSlug: 'lucky-egg',
    emoji: '🥚',
    shortTag: '+50% EXP',
    description: 'O Pokémon equipado recebe +50% de experiência bônus em todas as vitórias.'
  },
  amuletCoin: {
    id: 'amuletCoin',
    name: 'Amulet Coin',
    cost: 7000,
    iconSlug: 'amulet-coin',
    emoji: '🪙',
    shortTag: '+50% Ouro',
    description: 'Aumenta em +50% os PokéDollars ganhos quando o portador derrota um inimigo.'
  },
  eviolite: {
    id: 'eviolite',
    name: 'Eviolite',
    cost: 5000,
    iconSlug: 'eviolite',
    emoji: '💎',
    shortTag: '+35% DEF',
    description: 'Aumenta a Defesa em +35% para Pokémon que ainda podem evoluir.'
  }
};

export const HELD_ITEM_LIST = Object.values(HELD_ITEMS);
