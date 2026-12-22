export type ElementType = 'Normal' | 'Fire' | 'Water' | 'Grass' | 'Electric' | 'Bug' | 'Flying' | 'Rock' | 'Ground' | 'Psychic' | 'Poison' | 'Ghost' | 'Ice' | 'Dragon' | 'Fighting' | 'Fairy' | 'Steel' | 'Dark';

export interface BasePokemon {
  id: number;
  name: string;
  types: ElementType[];
  baseHp: number;
  baseAttack: number;
  baseDefense: number;
  evolutionLevel?: number;
  evolutionItem?: 'fireStone' | 'waterStone' | 'thunderStone' | 'leafStone' | 'moonStone';
  evolvesTo?: number;
  altEvolutions?: { item: 'fireStone' | 'waterStone' | 'thunderStone' | 'leafStone' | 'moonStone', evolvesTo: number }[];
  catchRate: number; // 0-255
  learnset?: { level: number; moveId: string }[];
}

export type AilmentType = 'burn' | 'paralyze' | 'poison' | 'freeze' | 'sleep';

export type PokemonNatureId =
  | 'adamant'
  | 'brave'
  | 'jolly'
  | 'modest'
  | 'timid'
  | 'bold'
  | 'impish'
  | 'calm'
  | 'careful'
  | 'relaxed'
  | 'lonely'
  | 'naughty'
  | 'hardy'
  | 'serious'
  | 'quirky';

export interface PokemonIVs {
  hp: number; // 0-31
  atk: number; // 0-31
  def: number; // 0-31
}

export type HeldItemId =
  | 'leftovers'
  | 'lifeOrb'
  | 'choiceBand'
  | 'focusSash'
  | 'luckyEggHeld'
  | 'amuletCoin'
  | 'eviolite';

export interface PokemonInstance {
  uid: string;
  pokemonId: number;
  name: string;
  level: number;
  currentHp: number;
  maxHp: number;
  attack: number;
  defense: number;
  xp: number;
  xpToNextLevel: number;
  isShiny: boolean;
  status: 'healthy' | 'fainted';
  ailment?: AilmentType;
  ailmentTurns?: number;
  statStages?: {
    atk?: number;
    def?: number;
  };
  moves?: string[];
  movePp?: Record<string, number>;
  selectedMove?: string;
  prestigeLevel?: number; // ★ Prestige stars (+25% stats per star)
  isBred?: boolean; // 🧬 Hatched from Daycare Egg (+15% DNA bonus)
  nature?: PokemonNatureId;
  ivs?: PokemonIVs;
  ability?: string;
  heldItem?: HeldItemId | null;
}

export interface EggInstance {
  id: string;
  pokemonId?: number;
  tier?: 'common' | 'rare' | 'elemental' | 'legendary';
  name: string;
  stepsRemaining?: number;
  currentSteps?: number;
  maxSteps: number;
  possiblePokemonIds?: number[];
  shinyChance?: number;
  shinyChanceMultiplier?: number;
  prestigeBonus?: number;
}

export interface TrainerMastery {
  points: number;
  totalEarned: number;
  critRank: number;
  attackRank: number;
  lifestealRank: number;
  expRank: number;
  shinyRank: number;
  catchRank: number;
  goldRank: number;
  hatcheryRank?: number;
  hatchSpeedRank?: number;
}

export interface VipPass {
  active: boolean;
  tier: 'free' | 'vip';
  level: number;
  xp: number;
  claimedMilestones: number[];
  purchasedAt?: number;
  expiresAt?: number;
}

export interface GameStats {
  totalKills: number;
  totalCatches: number;
  totalShinies?: number;
  totalShinyCatches?: number;
  totalEggsHatched?: number;
  eggsHatched?: number;
  totalPrestiges?: number;
}

export interface RouteConfig {
  number: number;
  name: string;
  type?: 'route' | 'gym' | 'event' | 'raid';
  recommendedLevel: number;
  encounterPool: { pokemonId: number; weight: number }[];
  unlocked?: boolean;
  killsRequired?: number; // kills required on previous route to unlock this one
  background?: string;
  bgUrl?: string;
  regionName?: string;
  cityHub?: string;
  badgeReward?: string;
  leaderName?: string;
  leaderTitle?: string;
  landmarkName?: string;
  landmarkDesc?: string;
}

export interface Inventory {
  pokeDollars: number;
  pokeBall: number;
  greatBall: number;
  ultraBall: number;
  masterBall?: number;
  rareCandy?: number;
  potion: number;
  fireStone: number;
  waterStone: number;
  thunderStone: number;
  leafStone: number;
  moonStone: number;
  clickMultiplier: number;
  attackMultiplier: number;
  expMultiplier: number;
  heldItems?: Partial<Record<HeldItemId, number>>;
}

export interface ActiveTimedBoost {
  id: string;
  name: string;
  icon: string;
  multiplier: number;
  remainingSeconds: number;
  totalSeconds: number;
  type: 'exp' | 'attack' | 'click' | 'catch';
}

export type BallType = 'pokeBall' | 'greatBall' | 'ultraBall' | 'masterBall';
export type FallbackStrategy = 'superior' | 'inferior' | 'none';

export interface CatchSettings {
  enabled: boolean;
  catchUncaught: boolean;
  catchShiny: boolean;
  catchDuplicates: boolean;
  uncaughtBall: BallType;
  shinyBall: BallType;
  duplicateBall: BallType;
  fallbackStrategy: FallbackStrategy;
}

export type WeatherType =
  | 'Clear'
  | 'Sunny'
  | 'Rain'
  | 'Thunderstorm'
  | 'Sandstorm'
  | 'Hail'
  | 'Fog'
  | 'Windy';

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export type OverworldPhase =
  | 'exploring'
  | 'encounter_alert'
  | 'battle'
  | 'healing'
  | 'route_travel';

export interface LastCombatAction {
  id: number;
  timestamp: number;
  actorName: string;
  moveId: string;
  moveName: string;
  moveType: ElementType;
  damage: number;
  isCrit: boolean;
  effectiveness: number;
  weatherMult: number;
  missed?: boolean;
  skippedReason?: AilmentType;
  multiHitCount?: number;
  healAmount?: number;
  recoilDamage?: number;
  statusApplied?: AilmentType | 'flinch';
  statChangeText?: string;
  enemyActorName?: string;
  enemyMoveId?: string;
  enemyMoveName?: string;
  enemyMoveType?: ElementType;
  enemyDamage?: number;
  enemyIsCrit?: boolean;
  enemyMissed?: boolean;
  enemySkippedReason?: AilmentType | 'flinch';
  enemyMultiHitCount?: number;
  enemyHealAmount?: number;
  enemyRecoilDamage?: number;
  enemyStatusApplied?: AilmentType;
  enemyStatChangeText?: string;
  enemyChipDamage?: number;
  playerChipDamage?: number;
  playerNarrative?: string[];
  enemyNarrative?: string[];
  endNarrative?: string[];
}

export interface LastCatchAttempt {
  id: number;
  timestamp: number;
  pokemonId: number;
  pokemonName: string;
  level: number;
  isShiny: boolean;
  ballUsed: BallType;
  success: boolean;
  shakes: 1 | 2 | 3;
  isManual?: boolean;
}

export interface ActiveTrainerDuel {
  trainerName: string;
  teamIds: number[];
  currentIndex: number;
  rewardDollars: number;
}

export interface GameState {
  party: PokemonInstance[];
  pc: PokemonInstance[];
  inventory: Inventory;
  currentRoute: number;
  currentWeather?: WeatherType;
  weatherTimer?: number;
  lastCombatAction?: LastCombatAction | null;
  lastCatchAttempt?: LastCatchAttempt | null;
  activePokemonIndex: number;
  enemy: PokemonInstance | null;
  activeTrainerDuel?: ActiveTrainerDuel | null;
  logs: string[];
  settings: {
    catchMode: 'All' | 'Uncaught' | 'Shiny' | 'None';
    catchSettings?: CatchSettings;
    catchFilterVersion?: number;
    darkMode: boolean;
    useBall: BallType;
    uncaughtBall?: BallType;
    shinyBall?: BallType;
    gameSpeed: number;
    showLogs?: boolean;
    expShare?: boolean;
    hudScale?: number;
    pixelSmoothing?: 'pixelated' | 'bilinear' | '2xsai';
    motionBlurIntensity?: 'off' | 'low' | 'medium' | 'high';
    crtEffect?: 'off' | 'light' | 'heavy';
    vignetteEffect?: boolean;
    opponentScale?: number;
    opponentBrightness?: number;
    playerScale?: number;
    playerBrightness?: number;
    soundEnabled?: boolean;
    bgmEnabled?: boolean;
    masterVolume?: number;
    battleMode?: 'active' | 'wait';
    weatherParticles?: boolean;
    weatherAnimations?: boolean; // WeatherEngine dynamic weather toggle
    screenShake?: boolean;
    shinyAura?: boolean;
    showEffectiveness?: boolean;
    arena3DMode?: boolean;
    arena3D2Mode?: boolean;
    cameraPreset3D?: CameraPreset3D;
    uiLayoutMode?: 'immersive' | 'classic';
    timeOfDayMode?: 'real' | TimeOfDay;
    moveAnimations?: boolean;
    autoHeal?: boolean;
    autoAdvanceRoute?: boolean;
    autoAdvanceRequiresCaught?: boolean;
    autoAdvanceRequiresShiny?: boolean;
    worldExploreMode?: boolean;
    autoWalkOverworld?: boolean;
  };
  pokedex: number[]; 
  caught: number[];
  shinyCaught?: number[];
  badges?: string[];
  routeKills: Record<number, number>; // Kills on each route
  healCooldown: number;
  timedBoosts?: ActiveTimedBoost[];
  eggs?: EggInstance[];
  mastery?: TrainerMastery;
  stats?: GameStats;
  claimedAchievements?: string[];
  achievements?: string[];
  vipPass?: VipPass;
  lastPlayedAt?: number;
}

export interface OfflineProgressReport {
  elapsedSeconds: number;
  routeName: string;
  kills: number;
  dollarsEarned: number;
  xpPerPokemon: number;
  levelsGained: number;
  evolvedNames: string[];
}

export type CameraPreset3D =
  | 'cinematic'
  | 'shoulder'
  | 'broadcast'
  | 'duel'
  | 'drone'
  | 'closeup_enemy'
  | 'aerial';

