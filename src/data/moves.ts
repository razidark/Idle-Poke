import { AilmentType, ElementType } from '../types';

export type MoveCategory = 'physical' | 'special' | 'status';

export type MoveVfxStyle =
  | 'tackle'
  | 'quick_dash'
  | 'slash'
  | 'karate_chop'
  | 'cross_chop'
  | 'bite'
  | 'crunch'
  | 'ember'
  | 'flamethrower'
  | 'fire_blast'
  | 'flare_blitz'
  | 'water_gun'
  | 'bubble_beam'
  | 'surf'
  | 'hydro_pump'
  | 'vine_whip'
  | 'razor_leaf'
  | 'giga_drain'
  | 'solar_beam'
  | 'thunder_shock'
  | 'thunderbolt'
  | 'thunder'
  | 'volt_tackle'
  | 'ice_beam'
  | 'blizzard'
  | 'gust'
  | 'peck'
  | 'wing_attack'
  | 'poison_sting'
  | 'sludge_bomb'
  | 'toxic'
  | 'bug_bite'
  | 'pin_missile'
  | 'x_scissor'
  | 'rock_throw'
  | 'rock_slide'
  | 'earthquake'
  | 'dig'
  | 'psychic'
  | 'confusion'
  | 'hypnosis'
  | 'shadow_ball'
  | 'lick'
  | 'dragon_claw'
  | 'outrage'
  | 'metal_claw'
  | 'iron_tail'
  | 'fairy_wind'
  | 'moonblast'
  | 'hyper_beam'
  | 'double_edge'
  | 'buff_aura'
  | 'debuff_pulse';

export interface Move {
  id: string;
  name: string;
  type: ElementType;
  category: MoveCategory;
  power: number;
  accuracy: number;
  pp: number;
  desc: string;
  vfxStyle: MoveVfxStyle;
  critStage?: number;
  hits?: [number, number];
  drainPct?: number;
  recoilPct?: number;
  priority?: number;
  statusEffect?: {
    type: AilmentType | 'flinch';
    chance: number;
  };
  statChange?: {
    target: 'self' | 'enemy';
    stat: 'atk' | 'def' | 'both';
    stages: number;
    chance: number;
  };
}

export const MOVES: Record<string, Move> = {
  // NORMAL BASIC & STATUS FOUNDATIONS
  growl: {
    id: 'growl',
    name: 'Growl',
    type: 'Normal',
    category: 'status',
    power: 0,
    accuracy: 100,
    pp: 40,
    desc: 'Rosmado amigável mas intimidador que reduz o Ataque do oponente.',
    vfxStyle: 'debuff_pulse',
    statChange: { target: 'enemy', stat: 'atk', stages: -1, chance: 1.0 }
  },
  leer: {
    id: 'leer',
    name: 'Leer',
    type: 'Normal',
    category: 'status',
    power: 0,
    accuracy: 100,
    pp: 30,
    desc: 'Olhar malicioso que reduz a Defesa do oponente.',
    vfxStyle: 'debuff_pulse',
    statChange: { target: 'enemy', stat: 'def', stages: -1, chance: 1.0 }
  },
  tail_whip: {
    id: 'tail_whip',
    name: 'Tail Whip',
    type: 'Normal',
    category: 'status',
    power: 0,
    accuracy: 100,
    pp: 30,
    desc: 'Balança a cauda para distrair o oponente e reduzir sua Defesa.',
    vfxStyle: 'debuff_pulse',
    statChange: { target: 'enemy', stat: 'def', stages: -1, chance: 1.0 }
  },
  harden: {
    id: 'harden',
    name: 'Harden',
    type: 'Normal',
    category: 'status',
    power: 0,
    accuracy: 100,
    pp: 30,
    desc: 'Rigidifica o corpo do usuário para aumentar sua Defesa.',
    vfxStyle: 'buff_aura',
    statChange: { target: 'self', stat: 'def', stages: 1, chance: 1.0 }
  },
  sand_attack: {
    id: 'sand_attack',
    name: 'Sand-Attack',
    type: 'Ground',
    category: 'status',
    power: 0,
    accuracy: 100,
    pp: 15,
    desc: 'Joga areia nos olhos do oponente para reduzir sua precisão.',
    vfxStyle: 'debuff_pulse',
    statChange: { target: 'enemy', stat: 'def', stages: -1, chance: 1.0 }
  },
  pound: {
    id: 'pound',
    name: 'Pound',
    type: 'Normal',
    category: 'physical',
    power: 40,
    accuracy: 100,
    pp: 35,
    desc: 'Golpeia o oponente com as patas dianteiras ou cauda.',
    vfxStyle: 'tackle'
  },
  tackle: {
    id: 'tackle',
    name: 'Tackle',
    type: 'Normal',
    category: 'physical',
    power: 40,
    accuracy: 100,
    pp: 35,
    desc: 'Investida física direta contra o oponente.',
    vfxStyle: 'tackle'
  },
  scratch: {
    id: 'scratch',
    name: 'Scratch',
    type: 'Normal',
    category: 'physical',
    power: 40,
    accuracy: 100,
    pp: 35,
    desc: 'Arranhão rápido com garras afiadas.',
    vfxStyle: 'slash'
  },
  quick_attack: {
    id: 'quick_attack',
    name: 'Quick Attack',
    type: 'Normal',
    category: 'physical',
    power: 45,
    accuracy: 100,
    pp: 30,
    priority: 1,
    desc: 'Ataque veloz com prioridade que fere antes da reação.',
    vfxStyle: 'quick_dash'
  },
  slash: {
    id: 'slash',
    name: 'Slash',
    type: 'Normal',
    category: 'physical',
    power: 70,
    accuracy: 100,
    pp: 20,
    critStage: 2,
    desc: 'Corte profundo com altíssima taxa de golpe crítico.',
    vfxStyle: 'slash'
  },
  double_edge: {
    id: 'double_edge',
    name: 'Double-Edge',
    type: 'Normal',
    category: 'physical',
    power: 115,
    accuracy: 95,
    pp: 15,
    recoilPct: 0.25,
    desc: 'Colisão brutal que causa 25% de dano de recuo no usuário.',
    vfxStyle: 'double_edge'
  },
  hyper_beam: {
    id: 'hyper_beam',
    name: 'Hyper Beam',
    type: 'Normal',
    category: 'special',
    power: 150,
    accuracy: 90,
    pp: 5,
    recoilPct: 0.15,
    desc: 'Feixe devastador supremo. Causa 15% de sobrecarga de recuo.',
    vfxStyle: 'hyper_beam'
  },
  swords_dance: {
    id: 'swords_dance',
    name: 'Swords Dance',
    type: 'Normal',
    category: 'status',
    power: 0,
    accuracy: 100,
    pp: 20,
    statChange: { target: 'self', stat: 'atk', stages: 2, chance: 1 },
    desc: 'Dança frenética que eleva muito o Ataque (+2 estágios).',
    vfxStyle: 'buff_aura'
  },

  // FIRE
  ember: {
    id: 'ember',
    name: 'Ember',
    type: 'Fire',
    category: 'special',
    power: 45,
    accuracy: 100,
    pp: 25,
    statusEffect: { type: 'burn', chance: 0.15 },
    desc: 'Dispara brasas incandescentes. 15% de chance de Queimar.',
    vfxStyle: 'ember'
  },
  flamethrower: {
    id: 'flamethrower',
    name: 'Flamethrower',
    type: 'Fire',
    category: 'special',
    power: 90,
    accuracy: 100,
    pp: 15,
    statusEffect: { type: 'burn', chance: 0.2 },
    desc: 'Jato contínuo de chamas intensas. 20% de chance de Queimar.',
    vfxStyle: 'flamethrower'
  },
  fire_blast: {
    id: 'fire_blast',
    name: 'Fire Blast',
    type: 'Fire',
    category: 'special',
    power: 115,
    accuracy: 85,
    pp: 5,
    statusEffect: { type: 'burn', chance: 0.25 },
    desc: 'Explosão em forma de estrela (大). 25% de chance de Queimar.',
    vfxStyle: 'fire_blast'
  },
  flare_blitz: {
    id: 'flare_blitz',
    name: 'Flare Blitz',
    type: 'Fire',
    category: 'physical',
    power: 120,
    accuracy: 95,
    pp: 10,
    recoilPct: 0.25,
    statusEffect: { type: 'burn', chance: 0.2 },
    desc: 'Investida envolta em fogo. 25% recuo e 20% chance de Queimar.',
    vfxStyle: 'flare_blitz'
  },

  // WATER
  water_gun: {
    id: 'water_gun',
    name: 'Water Gun',
    type: 'Water',
    category: 'special',
    power: 45,
    accuracy: 100,
    pp: 25,
    desc: 'Disparo rápido de jato de água sob pressão.',
    vfxStyle: 'water_gun'
  },
  bubble_beam: {
    id: 'bubble_beam',
    name: 'Bubble Beam',
    type: 'Water',
    category: 'special',
    power: 65,
    accuracy: 100,
    pp: 20,
    statChange: { target: 'enemy', stat: 'def', stages: -1, chance: 0.2 },
    desc: 'Rajada de bolhas explosivas. 20% de chance de reduzir Defesa.',
    vfxStyle: 'bubble_beam'
  },
  surf: {
    id: 'surf',
    name: 'Surf',
    type: 'Water',
    category: 'special',
    power: 90,
    accuracy: 100,
    pp: 15,
    desc: 'Onda colossal que varre toda a arena de batalha.',
    vfxStyle: 'surf'
  },
  hydro_pump: {
    id: 'hydro_pump',
    name: 'Hydro Pump',
    type: 'Water',
    category: 'special',
    power: 115,
    accuracy: 85,
    pp: 5,
    desc: 'Canhão hidráulico duplo de altíssima pressão.',
    vfxStyle: 'hydro_pump'
  },
  crabhammer: {
    id: 'crabhammer',
    name: 'Crabhammer',
    type: 'Water',
    category: 'physical',
    power: 95,
    accuracy: 90,
    pp: 10,
    critStage: 2,
    desc: 'Golpe esmagador de pinça com altíssima chance de Crítico.',
    vfxStyle: 'karate_chop'
  },

  // GRASS
  vine_whip: {
    id: 'vine_whip',
    name: 'Vine Whip',
    type: 'Grass',
    category: 'physical',
    power: 45,
    accuracy: 100,
    pp: 25,
    desc: 'Chicotadas precisas com cipós flexíveis.',
    vfxStyle: 'vine_whip'
  },
  razor_leaf: {
    id: 'razor_leaf',
    name: 'Razor Leaf',
    type: 'Grass',
    category: 'physical',
    power: 60,
    accuracy: 95,
    pp: 25,
    critStage: 2,
    desc: 'Tempestade de folhas cortantes. Alta taxa de Crítico.',
    vfxStyle: 'razor_leaf'
  },
  giga_drain: {
    id: 'giga_drain',
    name: 'Giga Drain',
    type: 'Grass',
    category: 'special',
    power: 75,
    accuracy: 100,
    pp: 10,
    drainPct: 0.5,
    desc: 'Suga a energia vital do alvo e restaura 50% do dano em HP.',
    vfxStyle: 'giga_drain'
  },
  solar_beam: {
    id: 'solar_beam',
    name: 'Solar Beam',
    type: 'Grass',
    category: 'special',
    power: 125,
    accuracy: 95,
    pp: 10,
    desc: 'Absorve luz solar e dispara um raio esmeralda concentrado.',
    vfxStyle: 'solar_beam'
  },

  // ELECTRIC
  thunder_shock: {
    id: 'thunder_shock',
    name: 'Thunder Shock',
    type: 'Electric',
    category: 'special',
    power: 45,
    accuracy: 100,
    pp: 30,
    statusEffect: { type: 'paralyze', chance: 0.15 },
    desc: 'Descarga elétrica rápida. 15% de chance de Paralisar.',
    vfxStyle: 'thunder_shock'
  },
  thundershock: {
    id: 'thundershock',
    name: 'Thunder Shock',
    type: 'Electric',
    category: 'special',
    power: 45,
    accuracy: 100,
    pp: 30,
    statusEffect: { type: 'paralyze', chance: 0.15 },
    desc: 'Descarga elétrica rápida. 15% de chance de Paralisar.',
    vfxStyle: 'thunder_shock'
  },
  thunderbolt: {
    id: 'thunderbolt',
    name: 'Thunderbolt',
    type: 'Electric',
    category: 'special',
    power: 90,
    accuracy: 100,
    pp: 15,
    statusEffect: { type: 'paralyze', chance: 0.2 },
    desc: 'Relâmpago fulminante. 20% de chance de Paralisar.',
    vfxStyle: 'thunderbolt'
  },
  thunder: {
    id: 'thunder',
    name: 'Thunder',
    type: 'Electric',
    category: 'special',
    power: 115,
    accuracy: 75,
    pp: 10,
    statusEffect: { type: 'paralyze', chance: 0.35 },
    desc: 'Trovão celestial devastador. 35% de chance de Paralisar.',
    vfxStyle: 'thunder'
  },
  volt_tackle: {
    id: 'volt_tackle',
    name: 'Volt Tackle',
    type: 'Electric',
    category: 'physical',
    power: 120,
    accuracy: 95,
    pp: 10,
    recoilPct: 0.25,
    statusEffect: { type: 'paralyze', chance: 0.2 },
    desc: 'Investida supersônica elétrica. 25% recuo e 20% Paralisia.',
    vfxStyle: 'volt_tackle'
  },

  // ICE
  ice_beam: {
    id: 'ice_beam',
    name: 'Ice Beam',
    type: 'Ice',
    category: 'special',
    power: 90,
    accuracy: 100,
    pp: 10,
    statusEffect: { type: 'freeze', chance: 0.2 },
    desc: 'Raio glacial em ziguezague. 20% de chance de Congelar.',
    vfxStyle: 'ice_beam'
  },
  blizzard: {
    id: 'blizzard',
    name: 'Blizzard',
    type: 'Ice',
    category: 'special',
    power: 115,
    accuracy: 75,
    pp: 5,
    statusEffect: { type: 'freeze', chance: 0.25 },
    desc: 'Nevasca ártica cortante. 25% de chance de Congelar.',
    vfxStyle: 'blizzard'
  },

  // FIGHTING
  karate_chop: {
    id: 'karate_chop',
    name: 'Karate Chop',
    type: 'Fighting',
    category: 'physical',
    power: 55,
    accuracy: 100,
    pp: 25,
    critStage: 2,
    desc: 'Golpe marcial preciso com alta chance de Crítico.',
    vfxStyle: 'karate_chop'
  },
  brick_break: {
    id: 'brick_break',
    name: 'Brick Break',
    type: 'Fighting',
    category: 'physical',
    power: 75,
    accuracy: 100,
    pp: 15,
    statChange: { target: 'enemy', stat: 'def', stages: -1, chance: 0.35 },
    desc: 'Quebra barreiras e tem 35% de chance de reduzir a Defesa.',
    vfxStyle: 'karate_chop'
  },
  cross_chop: {
    id: 'cross_chop',
    name: 'Cross Chop',
    type: 'Fighting',
    category: 'physical',
    power: 100,
    accuracy: 85,
    pp: 5,
    critStage: 2,
    desc: 'Golpe duplo em X com taxa massiva de Crítico.',
    vfxStyle: 'cross_chop'
  },

  // POISON
  poison_sting: {
    id: 'poison_sting',
    name: 'Poison Sting',
    type: 'Poison',
    category: 'physical',
    power: 35,
    accuracy: 100,
    pp: 35,
    statusEffect: { type: 'poison', chance: 0.35 },
    desc: 'Ferrões tóxicos rápidos. 35% de chance de Envenenar.',
    vfxStyle: 'poison_sting'
  },
  sludge_bomb: {
    id: 'sludge_bomb',
    name: 'Sludge Bomb',
    type: 'Poison',
    category: 'special',
    power: 90,
    accuracy: 100,
    pp: 10,
    statusEffect: { type: 'poison', chance: 0.35 },
    desc: 'Esferas ácidas explosivas. 35% de chance de Envenenar.',
    vfxStyle: 'sludge_bomb'
  },
  toxic: {
    id: 'toxic',
    name: 'Toxic',
    type: 'Poison',
    category: 'status',
    power: 0,
    accuracy: 95,
    pp: 10,
    statusEffect: { type: 'poison', chance: 1 },
    desc: 'Toxina potente que Envenena o alvo continuamente.',
    vfxStyle: 'toxic'
  },

  // GROUND
  dig: {
    id: 'dig',
    name: 'Dig',
    type: 'Ground',
    category: 'physical',
    power: 80,
    accuracy: 100,
    pp: 10,
    desc: 'Escava o subsolo e ataca por baixo da guarda inimiga.',
    vfxStyle: 'dig'
  },
  earthquake: {
    id: 'earthquake',
    name: 'Earthquake',
    type: 'Ground',
    category: 'physical',
    power: 100,
    accuracy: 100,
    pp: 10,
    desc: 'Terremoto tectônico que estilhaça o chão da arena.',
    vfxStyle: 'earthquake'
  },

  // FLYING
  gust: {
    id: 'gust',
    name: 'Gust',
    type: 'Flying',
    category: 'special',
    power: 45,
    accuracy: 100,
    pp: 35,
    desc: 'Cria um redemoinho cortante contra o adversário.',
    vfxStyle: 'gust'
  },
  peck: {
    id: 'peck',
    name: 'Peck',
    type: 'Flying',
    category: 'physical',
    power: 40,
    accuracy: 100,
    pp: 35,
    critStage: 1,
    desc: 'Bicada veloz com leve bônus de acerto Crítico.',
    vfxStyle: 'peck'
  },
  wing_attack: {
    id: 'wing_attack',
    name: 'Wing Attack',
    type: 'Flying',
    category: 'physical',
    power: 65,
    accuracy: 100,
    pp: 35,
    desc: 'Asas energizadas cortam o ar em velocidade máxima.',
    vfxStyle: 'wing_attack'
  },

  // PSYCHIC
  confusion: {
    id: 'confusion',
    name: 'Confusion',
    type: 'Psychic',
    category: 'special',
    power: 50,
    accuracy: 100,
    pp: 25,
    statusEffect: { type: 'flinch', chance: 0.2 },
    desc: 'Onda telecinética. 20% de chance de fazer o inimigo hesitar.',
    vfxStyle: 'confusion'
  },
  psychic: {
    id: 'psychic',
    name: 'Psychic',
    type: 'Psychic',
    category: 'special',
    power: 90,
    accuracy: 100,
    pp: 10,
    statChange: { target: 'enemy', stat: 'def', stages: -1, chance: 0.25 },
    desc: 'Poder psíquico esmagador. 25% de chance de reduzir Defesa.',
    vfxStyle: 'psychic'
  },
  hypnosis: {
    id: 'hypnosis',
    name: 'Hypnosis',
    type: 'Psychic',
    category: 'status',
    power: 0,
    accuracy: 80,
    pp: 20,
    statusEffect: { type: 'sleep', chance: 1 },
    desc: 'Ondas hipnóticas que colocam o alvo para Dormir.',
    vfxStyle: 'hypnosis'
  },
  calm_mind: {
    id: 'calm_mind',
    name: 'Calm Mind',
    type: 'Psychic',
    category: 'status',
    power: 0,
    accuracy: 100,
    pp: 20,
    statChange: { target: 'self', stat: 'both', stages: 1, chance: 1 },
    desc: 'Foco mental que eleva Ataque e Defesa (+1 estágio cada).',
    vfxStyle: 'buff_aura'
  },

  // BUG
  bug_bite: {
    id: 'bug_bite',
    name: 'Bug Bite',
    type: 'Bug',
    category: 'physical',
    power: 60,
    accuracy: 100,
    pp: 20,
    drainPct: 0.25,
    desc: 'Mordida voraz que absorve 25% do dano causado como HP.',
    vfxStyle: 'bug_bite'
  },
  pin_missile: {
    id: 'pin_missile',
    name: 'Pin Missile',
    type: 'Bug',
    category: 'physical',
    power: 28,
    accuracy: 95,
    pp: 20,
    hits: [2, 5],
    desc: 'Dispara de 2 a 5 agulhas consecutivas no mesmo turno.',
    vfxStyle: 'pin_missile'
  },
  x_scissor: {
    id: 'x_scissor',
    name: 'X-Scissor',
    type: 'Bug',
    category: 'physical',
    power: 80,
    accuracy: 100,
    pp: 15,
    critStage: 1,
    desc: 'Corte cruzado em tesoura com bônus de Crítico.',
    vfxStyle: 'x_scissor'
  },

  // ROCK
  rock_throw: {
    id: 'rock_throw',
    name: 'Rock Throw',
    type: 'Rock',
    category: 'physical',
    power: 55,
    accuracy: 95,
    pp: 15,
    desc: 'Arremessa rochas pesadas do alto sobre o oponente.',
    vfxStyle: 'rock_throw'
  },
  rock_slide: {
    id: 'rock_slide',
    name: 'Rock Slide',
    type: 'Rock',
    category: 'physical',
    power: 75,
    accuracy: 90,
    pp: 10,
    statusEffect: { type: 'flinch', chance: 0.3 },
    desc: 'Deslizamento de pedregulhos. 30% de chance de Hesitar.',
    vfxStyle: 'rock_slide'
  },

  // GHOST
  lick: {
    id: 'lick',
    name: 'Lick',
    type: 'Ghost',
    category: 'physical',
    power: 35,
    accuracy: 100,
    pp: 30,
    statusEffect: { type: 'paralyze', chance: 0.3 },
    desc: 'Lambida espectral gelada. 30% de chance de Paralisar.',
    vfxStyle: 'lick'
  },
  shadow_ball: {
    id: 'shadow_ball',
    name: 'Shadow Ball',
    type: 'Ghost',
    category: 'special',
    power: 85,
    accuracy: 100,
    pp: 15,
    statChange: { target: 'enemy', stat: 'def', stages: -1, chance: 0.25 },
    desc: 'Esfera sombria que tem 25% de chance de reduzir a Defesa.',
    vfxStyle: 'shadow_ball'
  },

  // DRAGON
  dragon_claw: {
    id: 'dragon_claw',
    name: 'Dragon Claw',
    type: 'Dragon',
    category: 'physical',
    power: 85,
    accuracy: 100,
    pp: 15,
    critStage: 1,
    desc: 'Garras dracônicas cortantes com taxa elevada de Crítico.',
    vfxStyle: 'dragon_claw'
  },
  outrage: {
    id: 'outrage',
    name: 'Outrage',
    type: 'Dragon',
    category: 'physical',
    power: 120,
    accuracy: 100,
    pp: 10,
    recoilPct: 0.15,
    desc: 'Fúria dracônica avassaladora com 15% de exaustão por recuo.',
    vfxStyle: 'outrage'
  },

  // STEEL
  metal_claw: {
    id: 'metal_claw',
    name: 'Metal Claw',
    type: 'Steel',
    category: 'physical',
    power: 55,
    accuracy: 95,
    pp: 35,
    statChange: { target: 'self', stat: 'atk', stages: 1, chance: 0.3 },
    desc: 'Garras metálicas. 30% de chance de aumentar o próprio Ataque.',
    vfxStyle: 'metal_claw'
  },
  iron_tail: {
    id: 'iron_tail',
    name: 'Iron Tail',
    type: 'Steel',
    category: 'physical',
    power: 100,
    accuracy: 85,
    pp: 15,
    statChange: { target: 'enemy', stat: 'def', stages: -1, chance: 0.3 },
    desc: 'Impacto de cauda de aço. 30% de chance de reduzir Defesa.',
    vfxStyle: 'iron_tail'
  },
  iron_defense: {
    id: 'iron_defense',
    name: 'Iron Defense',
    type: 'Steel',
    category: 'status',
    power: 0,
    accuracy: 100,
    pp: 15,
    statChange: { target: 'self', stat: 'def', stages: 2, chance: 1 },
    desc: 'Endurece a armadura corporal elevando muito a Defesa (+2).',
    vfxStyle: 'buff_aura'
  },

  // FAIRY
  fairy_wind: {
    id: 'fairy_wind',
    name: 'Fairy Wind',
    type: 'Fairy',
    category: 'special',
    power: 45,
    accuracy: 100,
    pp: 30,
    statChange: { target: 'self', stat: 'atk', stages: 1, chance: 0.2 },
    desc: 'Brisa encantada. 20% de chance de elevar o Ataque.',
    vfxStyle: 'fairy_wind'
  },
  moonblast: {
    id: 'moonblast',
    name: 'Moonblast',
    type: 'Fairy',
    category: 'special',
    power: 95,
    accuracy: 100,
    pp: 15,
    statChange: { target: 'enemy', stat: 'atk', stages: -1, chance: 0.3 },
    desc: 'Invoca o poder lunar. 30% de chance de reduzir Ataque inimigo.',
    vfxStyle: 'moonblast'
  },

  // DARK
  bite: {
    id: 'bite',
    name: 'Bite',
    type: 'Dark',
    category: 'physical',
    power: 60,
    accuracy: 100,
    pp: 25,
    statusEffect: { type: 'flinch', chance: 0.3 },
    desc: 'Mordida feroz. 30% de chance de fazer o oponente hesitar.',
    vfxStyle: 'bite'
  },
  crunch: {
    id: 'crunch',
    name: 'Crunch',
    type: 'Dark',
    category: 'physical',
    power: 85,
    accuracy: 100,
    pp: 15,
    statChange: { target: 'enemy', stat: 'def', stages: -1, chance: 0.25 },
    desc: 'Presas sombrias esmagadoras. 25% de chance de reduzir Defesa.',
    vfxStyle: 'crunch'
  },
  night_slash: {
    id: 'night_slash',
    name: 'Night Slash',
    type: 'Dark',
    category: 'physical',
    power: 75,
    accuracy: 100,
    pp: 15,
    critStage: 2,
    desc: 'Corte sombrio relâmpago com altíssima taxa de Crítico.',
    vfxStyle: 'cross_chop'
  }
};

export const getMovesForType = (type: ElementType): string[] => {
  return Object.values(MOVES)
    .filter(m => m.type === type && m.id !== 'thundershock')
    .map(m => m.id);
};

export const getMoveEffectBadges = (move: Move): { label: string; colorClass: string }[] => {
  const badges: { label: string; colorClass: string }[] = [];

  if (move.category === 'status') {
    badges.push({ label: '✨ Suporte', colorClass: 'text-fuchsia-300 bg-fuchsia-950/80 border-fuchsia-500/40' });
  }
  if (move.hits) {
    badges.push({
      label: `🎯 ${move.hits[0]}-${move.hits[1]}x Hits`,
      colorClass: 'text-lime-300 bg-lime-950/80 border-lime-500/40'
    });
  }
  if (move.drainPct) {
    badges.push({
      label: `💚 +${Math.round(move.drainPct * 100)}% Dreno`,
      colorClass: 'text-emerald-300 bg-emerald-950/80 border-emerald-500/40'
    });
  }
  if (move.recoilPct) {
    badges.push({
      label: `💥 ${Math.round(move.recoilPct * 100)}% Recuo`,
      colorClass: 'text-rose-300 bg-rose-950/80 border-rose-500/40'
    });
  }
  if (move.critStage && move.critStage >= 1) {
    badges.push({
      label: '⚡ Crítico+',
      colorClass: 'text-amber-300 bg-amber-950/80 border-amber-500/40'
    });
  }
  if (move.priority && move.priority > 0) {
    badges.push({
      label: '💨 Veloz',
      colorClass: 'text-sky-300 bg-sky-950/80 border-sky-500/40'
    });
  }
  if (move.statusEffect) {
    const pct = Math.round(move.statusEffect.chance * 100);
    const map: Record<string, { icon: string; cls: string }> = {
      burn: { icon: '🔥 Queimar', cls: 'text-orange-300 bg-orange-950/80 border-orange-500/40' },
      paralyze: { icon: '⚡ Paralisia', cls: 'text-yellow-300 bg-yellow-950/80 border-yellow-500/40' },
      poison: { icon: '☠️ Veneno', cls: 'text-purple-300 bg-purple-950/80 border-purple-500/40' },
      freeze: { icon: '❄️ Congelar', cls: 'text-cyan-300 bg-cyan-950/80 border-cyan-500/40' },
      sleep: { icon: '💤 Sono', cls: 'text-indigo-300 bg-indigo-950/80 border-indigo-500/40' },
      flinch: { icon: '💫 Hesitar', cls: 'text-amber-200 bg-zinc-900/90 border-amber-400/40' }
    };
    const meta = map[move.statusEffect.type];
    if (meta) {
      badges.push({ label: pct >= 100 ? meta.icon : `${pct}% ${meta.icon}`, colorClass: meta.cls });
    }
  }
  if (move.statChange) {
    const pct = Math.round(move.statChange.chance * 100);
    const arrow = move.statChange.stages > 0 ? `+${move.statChange.stages}` : `${move.statChange.stages}`;
    const statLabel =
      move.statChange.stat === 'atk' ? '⚔️ATQ' : move.statChange.stat === 'def' ? '🛡️DEF' : '⚔️🛡️';
    const who = move.statChange.target === 'self' ? '' : 'Inimigo ';
    badges.push({
      label: pct >= 100 ? `${who}${arrow} ${statLabel}` : `${pct}% ${who}${arrow} ${statLabel}`,
      colorClass:
        move.statChange.target === 'self'
          ? 'text-cyan-300 bg-cyan-950/80 border-cyan-500/40'
          : 'text-pink-300 bg-pink-950/80 border-pink-500/40'
    });
  }

  return badges;
};
