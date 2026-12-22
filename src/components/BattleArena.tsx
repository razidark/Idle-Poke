import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useGameContext } from '../store/GameContext';
import { POKEMON_DB, ROUTES } from '../data/pokemon';
import { MOVES, getMoveEffectBadges } from '../data/moves';
import { getRouteVisualTheme } from '../data/routeThemes';
import {
  executeCombatRound,
  getEffectiveCatchSettings,
  evaluateCatchDecision,
  isSpeciesAlreadyCaught,
  resolveBallToUse,
  getMoveCurrentPp,
  restorePokemonFull,
  getTurnCooldownMs,
  getWeakerDuplicatesToRelease,
  promoteStrongestAndCleanWeakerDuplicates,
  getRouteCompletionStats,
  getGameStagesProgress,
  tryAutoAdvanceRoute,
  spawnOverworldEncounter,
  spawnTrainerDuel,
  incrementOverworldEggSteps,
  setOverworldInteriorActive
} from '../engine/combat';
import { getSpriteUrl, getSprite, getPixelSprite, get3DHomeModel, handleSpriteError } from '../utils/helpers';
import { getTypeColor } from '../utils/colors';
import { ManageMovesModal } from './ManageMovesModal';
import { CatchSettingsModal } from './CatchSettingsModal';
import { VipPassModal } from './VipPassModal';
import {
  playCatchSound,
  playHealSound,
  playBallThrowSound,
  playBallOpenAbsorbSound,
  playBallBounceSound,
  playBallWobbleSound,
  playBallClickLockSound,
  playBallBreakFreeSound,
  playButtonSound,
  playLevelUpSound,
  playPokemonCry,
  playMoveImpactFeedback,
  playBossEncounterAlert,
  playBikeBellSound,
  playDialogueBlipSound,
  playDoorSlideSound,
  getBgmTrackForRoute,
  setBgmTrack,
  BGM_TRACK_NAMES
} from '../utils/audio';
import { AilmentType, BallType, CameraPreset3D, TimeOfDay } from '../types';
import { WeatherEngine } from './WeatherEngine';
import { MoveEffectsOverlay, ActiveMoveFX } from './MoveEffectsOverlay';
import { BattleStage3D, Pokemon3DOrientation } from './BattleStage3D';
import { BattleStage2D, FieldForageReward } from './BattleStage2D';
import { OverworldStage3D, OverworldTrainerPos } from './OverworldStage3D';
import { InteriorStage3D, InteriorKind } from './InteriorStage3D';
import { PokemonCenterStation } from './PokemonCenterStation';
import { getMultiplier } from '../engine/typeChart';
import {
  getWeatherInfo,
  getWeatherMoveMultiplier,
  rollRouteWeather,
  getNextWeatherDurationSeconds,
  getAtmosphericTelemetry,
  TIME_OF_DAY_DB,
  getTimeOfDayInfo,
  getFormattedRealClock,
  getRegionForRoute,
  getDynamicRouteWeatherPool
} from '../engine/weather';

const CAMERA_PRESETS_3D: { id: CameraPreset3D; label: string; shortLabel: string; icon: string; desc: string }[] = [
  { id: 'cinematic', label: 'Diretor Dinâmico (Auto-Cut)', shortLabel: 'Diretor Auto', icon: '🎬', desc: 'Cortes automáticos de câmera estilo console' },
  { id: 'shoulder', label: '3ª Pessoa (Ombro do Treinador)', shortLabel: '3ª Pessoa', icon: '🎮', desc: 'Visão moderna atrás do seu Pokémon' },
  { id: 'broadcast', label: 'Estádio N64 (Transmissão TV)', shortLabel: 'Estádio N64', icon: '📺', desc: 'Ângulo clássico do Pokémon Stadium' },
  { id: 'duel', label: 'Confronto Lateral (Duelo Vs.)', shortLabel: 'Duelo Lateral', icon: '⚔️', desc: 'Perfil dramático frente a frente' },
  { id: 'drone', label: 'Drone Orbital 360°', shortLabel: 'Drone 360°', icon: '🛸', desc: 'Giro panorâmico contínuo pela arena' },
  { id: 'closeup_enemy', label: 'Foco no Selvagem (Zoom)', shortLabel: 'Zoom Oponente', icon: '🔍', desc: 'Close-up detalhado no Pokémon selvagem' },
  { id: 'aerial', label: 'Visão Tática Aérea', shortLabel: 'Visão Aérea', icon: '🦅', desc: 'Panorama superior completo do coliseu' }
];

const AILMENT_BADGE_META: Record<AilmentType, { label: string; icon: string; cls: string }> = {
  burn: { label: 'QUE', icon: '🔥', cls: 'bg-orange-950/95 border-orange-500 text-orange-300' },
  paralyze: { label: 'PAR', icon: '⚡', cls: 'bg-yellow-950/95 border-yellow-400 text-yellow-300' },
  poison: { label: 'ENV', icon: '☠️', cls: 'bg-purple-950/95 border-purple-500 text-purple-300' },
  freeze: { label: 'CON', icon: '❄️', cls: 'bg-cyan-950/95 border-cyan-400 text-cyan-200' },
  sleep: { label: 'SON', icon: '💤', cls: 'bg-indigo-950/95 border-indigo-400 text-indigo-200' }
};

const getRetroBattleBgUrl = (_routeType: string, bgUrl: string, routeNumber: number): string => {
  return getRouteVisualTheme(routeNumber).bgSlug || bgUrl || 'bg-01-pallet-meadow.jpg';
};

const RenderBattlePlatform = ({
  routeNumber,
  isBack,
  is3D,
  is3D2
}: {
  routeNumber: number;
  isBack: boolean;
  is3D?: boolean;
  is3D2?: boolean;
}) => {
  const theme = getRouteVisualTheme(routeNumber);
  const isGym = theme.horizonFeature === 'indigo_colosseum' || theme.horizonFeature === 'pewter_museum' || theme.horizonFeature === 'cerulean_pool' || theme.horizonFeature === 'surge_bunker' || theme.horizonFeature === 'erika_greenhouse' || theme.horizonFeature === 'sabrina_astral' || theme.horizonFeature === 'fuchsia_dojo' || theme.horizonFeature === 'blaine_caldera' || theme.horizonFeature === 'giovanni_citadel';
  const isCaveOrCrystal = [6, 11, 13, 29, 31, 32].includes(routeNumber);

  // In 3D 2 GLB mode, real Three.js pedestals + soft PCF directional shadows ground the Pokémon directly
  if (is3D2) {
    return null;
  }

  if (is3D) {
    return (
      <div
        className={`absolute left-1/2 -translate-x-1/2 pointer-events-none rounded-[50%] flex items-center justify-center ${
          isBack
            ? 'w-28 h-6 sm:w-36 sm:h-7 -bottom-1.5'
            : 'w-24 h-5 sm:w-28 sm:h-6 -bottom-1'
        }`}
        style={{
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.18) 55%, transparent 80%)'
        }}
      />
    );
  }

  return (
    <div
      className={`absolute bottom-0 left-1/2 -translate-x-1/2 pointer-events-none rounded-[50%] border-b-[4px] sm:border-b-[6px] shadow-2xl transition-all duration-500 ${
        isBack
          ? 'w-36 h-12 sm:w-50 sm:h-16 md:w-58 md:h-19 -bottom-2.5 sm:-bottom-3.5'
          : 'w-28 h-9 sm:w-42 sm:h-13 md:w-46 md:h-15 -bottom-2 sm:-bottom-2.5'
      }`}
      style={{
        background: `linear-gradient(to bottom, ${theme.ground2D[0]}, ${theme.ground2D[1]}, ${theme.ground2D[2]})`,
        borderColor: theme.accentHex,
        boxShadow: '0 14px 28px rgba(0,0,0,0.9), inset 0 2px 8px rgba(255,255,255,0.4)'
      }}
    >
      <div className="absolute inset-1.5 rounded-[50%] border-2 border-white/40 pointer-events-none" />
      <div className="absolute inset-3 rounded-[50%] border border-black/40 bg-white/15 pointer-events-none flex items-center justify-center">
        {isGym && (
          <div
            className="w-8 h-3 rounded-[50%] border"
            style={{ borderColor: theme.accentHex, backgroundColor: `${theme.accentHex}33` }}
          />
        )}
      </div>

      {!theme.isIndoor && !isCaveOrCrystal && (
        <div className="absolute -top-1.5 inset-x-6 flex justify-between pointer-events-none opacity-90">
          <span className="w-1.5 h-2.5 rounded-t-xs rotate-[-12deg]" style={{ backgroundColor: theme.accentHex }} />
          <span className="w-1.5 h-3 rounded-t-xs" style={{ backgroundColor: theme.secondaryAccentHex }} />
          <span className="w-1.5 h-2.5 rounded-t-xs rotate-[14deg]" style={{ backgroundColor: theme.accentHex }} />
        </div>
      )}
      {isCaveOrCrystal && (
        <div className="absolute -top-2 inset-x-7 flex justify-between pointer-events-none">
          <span className="w-2 h-3 rotate-[-15deg]" style={{ backgroundColor: theme.accentHex }} />
          <span className="w-2 h-3.5 rotate-[15deg]" style={{ backgroundColor: theme.secondaryAccentHex }} />
        </div>
      )}
    </div>
  );
};

interface BattleArenaProps {
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
  onOpenManageMoves?: () => void;
  onOpenStatusPanel?: () => void;
  onOpenShop?: () => void;
  onOpenParty?: () => void;
  stageSize?: 'compact' | 'normal' | 'large' | 'fullscreen';
}

export const BattleArena: React.FC<BattleArenaProps> = ({ onShowToast, onOpenStatusPanel, onOpenShop, onOpenParty, stageSize = 'normal' }) => {
  const { state, dispatch } = useGameContext();
  const player = state.party[state.activePokemonIndex];
  const enemy = state.enemy;
  const currentRoute = ROUTES[state.currentRoute] || ROUTES[1];
  const timeInfo = getTimeOfDayInfo();
  const climateRegion = getRegionForRoute(state.currentRoute);
  const weatherInfo = getWeatherInfo(state.currentWeather, state.currentRoute, timeInfo.id);
  const telemetry = getAtmosphericTelemetry(state.currentRoute, weatherInfo.id, timeInfo.id);
  const catchSettings = getEffectiveCatchSettings(state);
  const is3D = Boolean(state.settings.arena3DMode);
  const is3D2 = is3D && Boolean(state.settings.arena3D2Mode);
  const worldExploreMode = state.settings.worldExploreMode !== false;
  const autoWalkOverworld = state.settings.autoWalkOverworld !== false;
  const autoHealOn = state.settings.autoHeal !== false;
  const gameSpeed = state.settings.gameSpeed || 1;
  const turnCooldownDurationMs = getTurnCooldownMs(gameSpeed);
  const isFullscreen = stageSize === 'fullscreen';
  const [liveClock, setLiveClock] = useState<string>(() => getFormattedRealClock());
  const prevRouteRef = useRef<number>(state.currentRoute);
  const trainerPosRef = useRef<OverworldTrainerPos | null>(null);
  const [overworldStatus, setOverworldStatus] = useState<{ text: string; charge: number }>({
    text: '🌿 Explorando a rota...',
    charge: 0
  });
  const [collectedWorldItems, setCollectedWorldItems] = useState<Record<number, number[]>>({});
  const [encounterTransition, setEncounterTransition] = useState<{
    active: boolean;
    variant: 'blinds' | 'iris' | 'curtain' | 'diamond' | 'boss';
  } | null>(null);
  const [postBattleHold, setPostBattleHold] = useState(false);
  const [bikeActive, setBikeActive] = useState(false);
  const [activeInterior, setActiveInterior] = useState<InteriorKind | null>(null);
  const [autoHealInterior, setAutoHealInterior] = useState(false);
  const [pendingClinicVisit, setPendingClinicVisit] = useState(false);
  const [doorFade, setDoorFade] = useState(false);
  const prevClinicHealRef = useRef<number>(state.healCooldown);
  const [claimedGiftZones, setClaimedGiftZones] = useState<number[]>([]);
  const [activeNpcDialogue, setActiveNpcDialogue] = useState<{
    speaker: string;
    icon: string;
    role: string;
    text: string;
    challengePokemonId?: number;
    canClaimGift?: boolean;
  } | null>(null);
  const prevHadEnemyRef = useRef<boolean>(Boolean(enemy));
  const [zoneBanner, setZoneBanner] = useState<{
    id: number;
    name: string;
    region: string;
    icon: string;
    altitude: string;
    weatherText: string;
  } | null>(null);

  useEffect(() => {
    if (prevRouteRef.current !== state.currentRoute) {
      prevRouteRef.current = state.currentRoute;
      const r = ROUTES[state.currentRoute] || ROUTES[1];
      const reg = getRegionForRoute(state.currentRoute);
      const tod = getTimeOfDayInfo();
      const w = getWeatherInfo(state.currentWeather, state.currentRoute, tod.id);
      const tele = getAtmosphericTelemetry(state.currentRoute, w.id, tod.id);
      setZoneBanner({
        id: Date.now(),
        name: r.name,
        region: `${reg.name}${r.cityHub ? ` • ${r.cityHub}` : ''}`,
        icon: reg.icon,
        altitude: tele.altitudeLabel,
        weatherText: `${w.icon} ${w.name} • ${tele.temperatureC}°C • ${tele.humidityPct}% UR`
      });
      const timer = setTimeout(() => setZoneBanner(null), 3200);
      return () => clearTimeout(timer);
    }
  }, [state.currentRoute, state.currentWeather]);
  const [orient3D, setOrient3D] = useState<Pokemon3DOrientation>({
    playerShowBack: true,
    enemyShowBack: false,
    playerFlipX: 1,
    enemyFlipX: 1
  });

  // Preload both Front and Back 3D models for active Player and Enemy so 360° camera rotation swaps sprites with zero latency
  useEffect(() => {
    if (!is3D) return;
    if (player) {
      const imgFront = new Image();
      imgFront.src = getSpriteUrl(player.pokemonId, player.isShiny, false, true);
      const imgBack = new Image();
      imgBack.src = getSpriteUrl(player.pokemonId, player.isShiny, true, true);
    }
    if (enemy) {
      const imgFront = new Image();
      imgFront.src = getSpriteUrl(enemy.pokemonId, enemy.isShiny, false, true);
      const imgBack = new Image();
      imgBack.src = getSpriteUrl(enemy.pokemonId, enemy.isShiny, true, true);
    }
  }, [is3D, player?.pokemonId, player?.isShiny, enemy?.pokemonId, enemy?.isShiny]);

  useEffect(() => {
    const id = setInterval(() => {
      setLiveClock(getFormattedRealClock());
    }, 10000);
    return () => clearInterval(id);
  }, []);

  const [floatingTexts, setFloatingTexts] = useState<{ id: number; text: string; x: number; y: number; color?: string }[]>([]);
  const [animState, setAnimState] = useState<'idle' | 'attack' | 'hit' | 'catch'>('idle');
  const [activeMoveFX, setActiveMoveFX] = useState<ActiveMoveFX | null>(null);
  const [showMovesModal, setShowMovesModal] = useState(false);
  const [showCatchModal, setShowCatchModal] = useState(false);
  const [showVipModal, setShowVipModal] = useState(false);
  const [showWeatherPopover, setShowWeatherPopover] = useState(false);
  const [showCameraDropdown, setShowCameraDropdown] = useState(false);
  const [showTacticsDropdown, setShowTacticsDropdown] = useState(false);
  const [showQuickPartyDropdown, setShowQuickPartyDropdown] = useState(false);
  const [showBallDropdown, setShowBallDropdown] = useState(false);
  const [isHudCollapsed, setIsHudCollapsed] = useState(false);
  const [focusCombo2D, setFocusCombo2D] = useState<number>(0);
  const [orbitResetTick, setOrbitResetTick] = useState<number>(0);
  const [isCameraOrbited, setIsCameraOrbited] = useState<boolean>(false);
  const [endTurnHold, setEndTurnHold] = useState<boolean>(false);

  const cameraPreset3D: CameraPreset3D = state.settings.cameraPreset3D || 'cinematic';
  const setCameraPreset3D = (preset: CameraPreset3D) => {
    playButtonSound();
    dispatch(prev => ({
      ...prev,
      settings: { ...prev.settings, cameraPreset3D: preset, arena3DMode: true }
    }));
    const found = CAMERA_PRESETS_3D.find(c => c.id === preset);
    if (found) {
      onShowToast(`${found.icon} Câmera 3D: ${found.label}`, 'info');
    }
  };

  const cycleCameraPreset3D = (dir: 1 | -1) => {
    const idx = CAMERA_PRESETS_3D.findIndex(c => c.id === cameraPreset3D);
    const cur = idx === -1 ? 0 : idx;
    const nextIdx = (cur + dir + CAMERA_PRESETS_3D.length) % CAMERA_PRESETS_3D.length;
    setCameraPreset3D(CAMERA_PRESETS_3D[nextIdx].id);
  };

  // Real-time Turn Cooldown Tracker (prevents any button spam and shows RPG turn gauge)
  const [remainingCooldownMs, setRemainingCooldownMs] = useState<number>(0);

  // Flash hooks & screen shake
  const [playerFlash, setPlayerFlash] = useState(false);
  const [enemyFlash, setEnemyFlash] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const lastActionIdRef = useRef<number | null>(null);
  const lastCatchIdRef = useRef<number | null>(state.lastCatchAttempt?.id || null);
  const prevHealCooldownRef = useRef<number>(state.healCooldown);
  const prevEnemyUidRef = useRef<string | null>(enemy?.uid || null);
  const prevEnemyFaintUidRef = useRef<string | null>(null);

  // High-Tension Multi-Stage PokéBall Capture Sequence State
  const [captureSeq, setCaptureSeq] = useState<{
    id: number;
    pokemonId: number;
    pokemonName: string;
    level: number;
    isShiny: boolean;
    ballUsed: BallType;
    success: boolean;
    totalShakes: 1 | 2 | 3;
    currentShake: number;
    stage: 'throw' | 'absorb' | 'bounce' | 'pause' | 'shake' | 'locked' | 'caught' | 'escaped';
  } | null>(null);

  // Real-time 40ms ticker to update remaining Turn Cooldown bar
  useEffect(() => {
    const updateCooldown = () => {
      const lastTs = Math.max(
        state.lastCombatAction?.timestamp || 0,
        state.lastCatchAttempt?.timestamp || 0
      );
      if (!lastTs) {
        setRemainingCooldownMs(0);
        return;
      }
      const elapsed = Date.now() - lastTs;
      const rem = Math.max(0, turnCooldownDurationMs - elapsed);
      setRemainingCooldownMs(rem);
    };
    updateCooldown();
    const timer = setInterval(updateCooldown, 40);
    return () => clearInterval(timer);
  }, [state.lastCombatAction?.timestamp, state.lastCatchAttempt?.timestamp, turnCooldownDurationMs]);

  const isTurnOnCooldown = remainingCooldownMs > 0 || Boolean(captureSeq);
  const turnReadyPercent = Math.min(
    100,
    Math.max(0, ((turnCooldownDurationMs - remainingCooldownMs) / turnCooldownDurationMs) * 100)
  );

  const completionStats = getRouteCompletionStats(
    state.currentRoute,
    state.caught,
    state.party,
    state.pc,
    state.shinyCaught
  );

  // Play Pokémon Center jingle if auto-heal triggers on party faint or PP out
  useEffect(() => {
    if (prevHealCooldownRef.current === 0 && state.healCooldown > 0) {
      playHealSound(state.party.length || 3);
    }
    prevHealCooldownRef.current = state.healCooldown;
  }, [state.healCooldown, state.party.length]);

  // Play distinctive Pokémon Cry (+ Boss Alert on Gym/Raid) on new wild encounter, and Faint Cry on KO
  useEffect(() => {
    if (!enemy) return;
    if (enemy.uid !== prevEnemyUidRef.current && enemy.currentHp > 0) {
      prevEnemyUidRef.current = enemy.uid;
      playPokemonCry(enemy.pokemonId, { isEnemy: true, isShiny: enemy.isShiny });
      if (currentRoute.type === 'gym' || currentRoute.type === 'raid') {
        playBossEncounterAlert();
      }
    } else if (enemy.currentHp <= 0 && prevEnemyFaintUidRef.current !== enemy.uid) {
      prevEnemyFaintUidRef.current = enemy.uid;
      playPokemonCry(enemy.pokemonId, { isEnemy: true, isFaint: true });
    }
  }, [enemy?.uid, enemy?.currentHp, enemy?.pokemonId, enemy?.isShiny, currentRoute.type]);

  // Authentic Game Boy / Pokémon Stadium Multi-Stage PokéBall Capture Tension Choreography!
  useEffect(() => {
    const attempt = state.lastCatchAttempt;
    if (!attempt || attempt.id === lastCatchIdRef.current) return;
    lastCatchIdRef.current = attempt.id;

    const tScale = gameSpeed === 3 ? 0.5 : gameSpeed === 2 ? 0.72 : 1.0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    // Stage 1: Throw Arc from Player to Wild Pokémon
    setAnimState('catch');
    playBallThrowSound();
    setCaptureSeq({
      id: attempt.id,
      pokemonId: attempt.pokemonId,
      pokemonName: attempt.pokemonName,
      level: attempt.level,
      isShiny: attempt.isShiny,
      ballUsed: attempt.ballUsed,
      success: attempt.success,
      totalShakes: attempt.shakes,
      currentShake: 0,
      stage: 'throw'
    });

    // Stage 2: Ball opens & absorbs Pokémon with laser beam
    timers.push(
      setTimeout(() => {
        playBallOpenAbsorbSound();
        setCaptureSeq(prev => (prev ? { ...prev, stage: 'absorb' } : null));
      }, Math.floor(280 * tScale))
    );

    // Stage 3: Ball drops to pedestal and bounces twice
    timers.push(
      setTimeout(() => {
        playBallBounceSound(1);
        setCaptureSeq(prev => (prev ? { ...prev, stage: 'bounce' } : null));
      }, Math.floor(600 * tScale))
    );
    timers.push(
      setTimeout(() => {
        playBallBounceSound(2);
      }, Math.floor(780 * tScale))
    );

    // Stage 4: Dramatic Shake 1
    timers.push(
      setTimeout(() => {
        playBallWobbleSound(1);
        setCaptureSeq(prev => (prev ? { ...prev, stage: 'shake', currentShake: 1 } : null));
      }, Math.floor(1040 * tScale))
    );
    timers.push(
      setTimeout(() => {
        setCaptureSeq(prev => (prev ? { ...prev, stage: 'pause' } : null));
      }, Math.floor(1310 * tScale))
    );

    // Dramatic Shake 2 (if shakes >= 2)
    if (attempt.shakes >= 2) {
      timers.push(
        setTimeout(() => {
          playBallWobbleSound(2);
          setCaptureSeq(prev => (prev ? { ...prev, stage: 'shake', currentShake: 2 } : null));
        }, Math.floor(1560 * tScale))
      );
      timers.push(
        setTimeout(() => {
          setCaptureSeq(prev => (prev ? { ...prev, stage: 'pause' } : null));
        }, Math.floor(1830 * tScale))
      );
    }

    // Dramatic Shake 3 (if shakes >= 3)
    if (attempt.shakes >= 3) {
      timers.push(
        setTimeout(() => {
          playBallWobbleSound(3);
          setCaptureSeq(prev => (prev ? { ...prev, stage: 'shake', currentShake: 3 } : null));
        }, Math.floor(2080 * tScale))
      );
      timers.push(
        setTimeout(() => {
          setCaptureSeq(prev => (prev ? { ...prev, stage: 'pause' } : null));
        }, Math.floor(2350 * tScale))
      );
    }

    // Stage 5: Final Resolution (Click-Lock + Gotcha! OR Break Free!)
    const outcomeDelay = Math.floor(
      (attempt.shakes === 3 ? 2540 : attempt.shakes === 2 ? 1980 : 1460) * tScale
    );

    if (attempt.success) {
      timers.push(
        setTimeout(() => {
          playBallClickLockSound();
          setCaptureSeq(prev => (prev ? { ...prev, stage: 'locked' } : null));
        }, outcomeDelay)
      );
      timers.push(
        setTimeout(() => {
          playCatchSound();
          setCaptureSeq(prev => (prev ? { ...prev, stage: 'caught' } : null));
        }, outcomeDelay + Math.floor(220 * tScale))
      );
      timers.push(
        setTimeout(() => {
          setCaptureSeq(null);
          setAnimState('idle');
        }, outcomeDelay + Math.floor(860 * tScale))
      );
    } else {
      timers.push(
        setTimeout(() => {
          playBallBreakFreeSound();
          setCaptureSeq(prev => (prev ? { ...prev, stage: 'escaped' } : null));
        }, outcomeDelay)
      );
      timers.push(
        setTimeout(() => {
          setCaptureSeq(null);
          setAnimState('idle');
        }, outcomeDelay + Math.floor(660 * tScale))
      );
    }

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [state.lastCatchAttempt, gameSpeed]);

  // Synchronized two-phase attack & counterattack animation choreography
  useEffect(() => {
    const action = state.lastCombatAction;
    if (!action || action.id === lastActionIdRef.current) return;
    lastActionIdRef.current = action.id;

    // Always reset any previous flashes before starting new turn choreography
    setPlayerFlash(false);
    setEnemyFlash(false);
    setIsShaking(false);

    // Scale animation phase durations proportionally to 1x / 2x / 3x
    const phase1Duration = gameSpeed === 3 ? 380 : gameSpeed === 2 ? 620 : 950;
    const phase2Duration = gameSpeed === 3 ? 380 : gameSpeed === 2 ? 620 : 950;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const spawnFloat = (delay: number, text: string, x: number, y: number, color: string) => {
      const fid = Date.now() + Math.random();
      timers.push(
        setTimeout(() => {
          setFloatingTexts(prev => [...prev.slice(-5), { id: fid, text, x, y, color }]);
          setTimeout(() => {
            setFloatingTexts(prev => prev.filter(t => t.id !== fid));
          }, 900);
        }, delay)
      );
    };

    // Phase 1: Player attacks Enemy
    setEndTurnHold(false);
    setAnimState('attack');
    if (state.settings.moveAnimations !== false) {
      const pMoveObj = MOVES[action.moveId];
      setActiveMoveFX({
        id: action.id,
        attacker: 'player',
        actorName: action.actorName,
        moveId: action.moveId,
        moveName: action.moveName,
        moveType: action.moveType,
        vfxStyle: action.vfxStyle || pMoveObj?.vfxStyle,
        isCrit: action.isCrit,
        effectiveness: action.effectiveness,
        weatherMult: action.weatherMult,
        missed: action.missed,
        multiHitCount: action.multiHitCount,
        healAmount: action.healAmount,
        recoilDamage: action.recoilDamage,
        statusApplied: action.statusApplied,
        statChangeText: action.statChangeText
      });
    }

    if (action.missed) {
      spawnFloat(Math.floor(phase1Duration * 0.45), '💨 ERROU!', 218, 52, 'text-zinc-300');
    } else if (action.damage > 0) {
      spawnFloat(
        Math.floor(phase1Duration * 0.5),
        `${action.isCrit ? '💥 CRIT! ' : action.effectiveness >= 2 ? '⚡ ' : ''}-${action.damage}${
          action.multiHitCount && action.multiHitCount > 1 ? ` (${action.multiHitCount}x)` : ''
        }`,
        220,
        55,
        action.isCrit
          ? 'text-amber-300 scale-110'
          : action.effectiveness > 1
          ? 'text-emerald-300'
          : 'text-rose-400'
      );
    }

    if (action.healAmount && action.healAmount > 0) {
      spawnFloat(Math.floor(phase1Duration * 0.68), `+${action.healAmount} HP 💚`, 72, 118, 'text-emerald-300');
    }
    if (action.recoilDamage && action.recoilDamage > 0) {
      spawnFloat(Math.floor(phase1Duration * 0.72), `-${action.recoilDamage} Recuo 💢`, 76, 136, 'text-orange-300');
    }
    if (action.statusApplied) {
      const aMeta = AILMENT_BADGE_META[action.statusApplied as AilmentType];
      spawnFloat(
        Math.floor(phase1Duration * 0.65),
        aMeta ? `${aMeta.icon} ${aMeta.label}!` : '💫 HESITOU!',
        228,
        74,
        'text-amber-200'
      );
    }

    // Enemy hit flash & spatial effectiveness feedback timed to projectile impact
    timers.push(
      setTimeout(() => {
        if (!action.missed) {
          setEnemyFlash(true);
          if (action.damage > 0) {
            playMoveImpactFeedback(action.effectiveness, action.isCrit, true);
          }
          if (state.settings.screenShake !== false) {
            setIsShaking(true);
            timers.push(setTimeout(() => setIsShaking(false), 150));
          }
          timers.push(setTimeout(() => setEnemyFlash(false), 130));
        }
      }, Math.floor(phase1Duration * 0.5))
    );

    // Phase 2: Enemy counterattacks Player (if enemy acted or tried to act)
    timers.push(
      setTimeout(() => {
        if (action.enemyMoveName && action.enemyMoveType && action.enemyActorName) {
          setAnimState('hit');
          if (state.settings.moveAnimations !== false) {
            const eMoveObj = action.enemyMoveId ? MOVES[action.enemyMoveId] : undefined;
            setActiveMoveFX({
              id: action.id + 0.1,
              attacker: 'enemy',
              actorName: action.enemyActorName,
              moveId: action.enemyMoveId,
              moveName: action.enemyMoveName,
              moveType: action.enemyMoveType,
              vfxStyle: action.enemyVfxStyle || eMoveObj?.vfxStyle,
              isCrit: action.enemyIsCrit,
              missed: action.enemyMissed,
              statusApplied: action.enemyStatusApplied,
              statChangeText: action.enemyStatChangeText
            });
          }

          if (action.enemyMissed) {
            spawnFloat(Math.floor(phase2Duration * 0.45), '💨 ESQUIVOU!', 75, 118, 'text-cyan-300');
          } else if (action.enemyDamage && action.enemyDamage > 0) {
            spawnFloat(
              Math.floor(phase2Duration * 0.5),
              `${action.enemyIsCrit ? '💥 CRIT! ' : ''}-${action.enemyDamage}`,
              75,
              118,
              action.enemyIsCrit ? 'text-amber-300 scale-110' : 'text-rose-400'
            );
          }

          timers.push(
            setTimeout(() => {
              if (!action.enemyMissed && (action.enemyDamage || 0) > 0) {
                setPlayerFlash(true);
                playMoveImpactFeedback(1, action.enemyIsCrit, false);
                if (state.settings.screenShake !== false) {
                  setIsShaking(true);
                  timers.push(setTimeout(() => setIsShaking(false), 150));
                }
                timers.push(setTimeout(() => setPlayerFlash(false), 130));
              }
            }, Math.floor(phase2Duration * 0.5))
          );

          timers.push(
            setTimeout(() => {
              setAnimState('idle');
              setActiveMoveFX(null);
              if (action.endNarrative && action.endNarrative.length > 0) {
                setEndTurnHold(true);
                timers.push(setTimeout(() => setEndTurnHold(false), gameSpeed === 3 ? 320 : gameSpeed === 2 ? 520 : 850));
              }
            }, phase2Duration)
          );
        } else {
          setAnimState('idle');
          setActiveMoveFX(null);
          if (action.endNarrative && action.endNarrative.length > 0) {
            setEndTurnHold(true);
            timers.push(setTimeout(() => setEndTurnHold(false), gameSpeed === 3 ? 320 : gameSpeed === 2 ? 520 : 850));
          }
        }
      }, phase1Duration)
    );

    return () => {
      timers.forEach(clearTimeout);
      setPlayerFlash(false);
      setEnemyFlash(false);
      setIsShaking(false);
    };
  }, [state.lastCombatAction, state.settings.moveAnimations, state.settings.screenShake, gameSpeed]);

  const toggleBattleMode = () => {
    playButtonSound();
    const isWait = state.settings.battleMode === 'wait';
    const nextMode = isWait ? 'active' : 'wait';
    dispatch(prev => ({
      ...prev,
      settings: { ...prev.settings, battleMode: nextMode }
    }));
    onShowToast(
      nextMode === 'wait'
        ? '⏳ Modo Espera (Por Turnos) Ativado: Escolha o golpe a cada turno!'
        : '⚡ Modo Ativo (Auto) Ativado: Combate automático por turnos!',
      'info'
    );
  };

  const toggle3DMode = () => {
    playButtonSound();
    const next3D = !is3D;
    dispatch(prev => ({
      ...prev,
      settings: { ...prev.settings, arena3DMode: next3D }
    }));
    onShowToast(
      next3D
        ? '🧊 Estádio 3D WebGL & Modelos 3D Ativados!'
        : '🖼️ Arena Clássica 2D Pixel Art Ativada!',
      'info'
    );
  };

  const cycleSpeed = () => {
    playButtonSound();
    const isVip = Boolean(state.vipPass?.active);
    const maxSpeed = isVip ? 3 : 2;
    const next = gameSpeed >= maxSpeed ? 1 : gameSpeed + 1;
    const cdSec = (getTurnCooldownMs(next) / 1000).toFixed(2);
    dispatch(prev => ({
      ...prev,
      settings: { ...prev.settings, gameSpeed: next }
    }));
    onShowToast(`⚡ Velocidade: ${next}x (Turno: ${cdSec}s)${next === 3 ? ' 👑 [Turbo Campeão]' : next === 2 ? ' [Rápido]' : ''}`, 'info');
  };

  const toggleAutoHeal = () => {
    playButtonSound();
    const nextVal = !autoHealOn;
    dispatch(prev => {
      const allFainted = prev.party.every(p => p.status === 'fainted' || p.currentHp <= 0);
      if (nextVal && allFainted && prev.healCooldown === 0) {
        playHealSound(prev.party.length || 3);
        return {
          ...prev,
          healCooldown: 3,
          activePokemonIndex: 0,
          party: prev.party.map(restorePokemonFull),
          settings: { ...prev.settings, autoHeal: nextVal },
          logs: ['🏥 Auto-Cura ativada! Curando equipe no Centro Pokémon...', ...prev.logs].slice(0, 50)
        };
      }
      return {
        ...prev,
        settings: { ...prev.settings, autoHeal: nextVal }
      };
    });
    onShowToast(
      nextVal
        ? '🏥 Auto-Cura ATIVADA: Usa o Centro Pokémon automaticamente quando todos desmaiarem!'
        : '⏸️ Auto-Cura DESATIVADA: Clique em Centro Pokémon manualmente quando precisar.',
      nextVal ? 'success' : 'info'
    );
  };

  const autoAdvanceOn = Boolean(state.settings.autoAdvanceRoute);
  const req100Caught = Boolean(state.settings.autoAdvanceRequiresCaught);
  const req100Shiny = Boolean(state.settings.autoAdvanceRequiresShiny);

  const toggleAutoAdvanceRoute = () => {
    playButtonSound();
    const nextVal = !autoAdvanceOn;
    const previewAdv = nextVal
      ? tryAutoAdvanceRoute({
          ...state,
          settings: { ...state.settings, autoAdvanceRoute: true }
        })
      : null;

    dispatch(prev => {
      const updated = {
        ...prev,
        settings: { ...prev.settings, autoAdvanceRoute: nextVal }
      };
      if (!nextVal) return updated;
      const adv = tryAutoAdvanceRoute(updated);
      return adv.advanced ? { ...adv.state, enemy: null } : updated;
    });

    if (previewAdv?.advanced && previewAdv.nextRouteId) {
      onShowToast(
        `🚀 Auto-Rota ATIVADO! Meta já concluída — avançando para ${ROUTES[previewAdv.nextRouteId]?.name}!`,
        'success'
      );
    } else {
      onShowToast(
        nextVal
          ? '🚀 Auto-Avançar Zona ATIVADO: Avança automaticamente ao atingir as metas da rota!'
          : '⏸️ Auto-Avançar Zona DESATIVADO: Você permanece farmando na rota atual.',
        nextVal ? 'success' : 'info'
      );
    }
  };

  const toggleAutoAdvanceRequiresCaught = () => {
    playButtonSound();
    const nextVal = !req100Caught;
    dispatch(prev => {
      const updated = {
        ...prev,
        settings: {
          ...prev.settings,
          autoAdvanceRequiresCaught: nextVal,
          autoAdvanceRoute: nextVal ? true : prev.settings.autoAdvanceRoute
        }
      };
      if (updated.settings.autoAdvanceRoute) {
        const adv = tryAutoAdvanceRoute(updated);
        if (adv.advanced) return { ...adv.state, enemy: null };
      }
      return updated;
    });
    onShowToast(
      nextVal
        ? '🎯 Auto-Avanço 100% Capturas ATIVADO: Apenas avança após capturar todas as espécies da rota!'
        : 'Auto-Avanço 100% Capturas DESATIVADO.',
      nextVal ? 'success' : 'info'
    );
  };

  const toggleAutoAdvanceRequiresShiny = () => {
    playButtonSound();
    const nextVal = !req100Shiny;
    dispatch(prev => {
      const updated = {
        ...prev,
        settings: {
          ...prev.settings,
          autoAdvanceRequiresShiny: nextVal,
          autoAdvanceRoute: nextVal ? true : prev.settings.autoAdvanceRoute
        }
      };
      if (updated.settings.autoAdvanceRoute) {
        const adv = tryAutoAdvanceRoute(updated);
        if (adv.advanced) return { ...adv.state, enemy: null };
      }
      return updated;
    });
    onShowToast(
      nextVal
        ? '✨ Meta Completionist ATIVADA: Apenas avança após capturar um Shiny de cada espécie da rota!'
        : 'Meta Completionist de Shinies DESATIVADA.',
      nextVal ? 'success' : 'info'
    );
  };

  const handleManualCenterHeal = () => {
    if (state.healCooldown > 0) return;
    playHealSound(state.party.length || 3);
    dispatch(prev => ({
      ...prev,
      healCooldown: 4,
      activePokemonIndex: 0,
      party: prev.party.map(restorePokemonFull),
      logs: ['🏥 Bem-vindo ao Centro Pokémon! Restaurando HP e PP de toda a sua equipe...', ...prev.logs].slice(0, 50)
    }));
    onShowToast('🏥 Centro Pokémon: Restaurando HP e PP da equipe! ♪ Ding-ding-ding-ding-ding! ♪', 'success');
  };

  const handleCollectFieldHotspot = (reward: FieldForageReward) => {
    setFocusCombo2D(prev => Math.min(10, prev + 1));
    dispatch(prev => {
      const nextParty = [...prev.party];
      const activePok = nextParty[prev.activePokemonIndex];
      if (activePok && activePok.currentHp > 0 && reward.healActivePct > 0) {
        const healAmt = Math.max(1, Math.round((activePok.maxHp * reward.healActivePct) / 100));
        nextParty[prev.activePokemonIndex] = {
          ...activePok,
          currentHp: Math.min(activePok.maxHp, activePok.currentHp + healAmt)
        };
      }
      return {
        ...prev,
        party: nextParty,
        inventory: {
          ...prev.inventory,
          pokeDollars: prev.inventory.pokeDollars + reward.pokeDollars,
          rareCandy: (prev.inventory.rareCandy || 0) + reward.rareCandy,
          greatBall: (prev.inventory.greatBall || 0) + reward.greatBall
        },
        logs: [
          `🌿 Exploração 2D: Encontrou ${reward.icon} ${reward.label} no cenário!`,
          ...prev.logs
        ].slice(0, 50)
      };
    });
    onShowToast(`${reward.icon} Exploração 2D: ${reward.label}!`, 'success');
  };

  // Turn-based Enemy Click (Never bypasses turn cooldown! Builds 2D Focus Combo when ready!)
  const handleEnemyClick = () => {
    if (!enemy || enemy.currentHp <= 0 || !player || player.status === 'fainted') return;
    if (isTurnOnCooldown) {
      return; // Strictly respect turn cooldown!
    }
    const nextCombo = Math.min(10, focusCombo2D + 1);
    setFocusCombo2D(nextCombo);
    const timedClickMult = (state.timedBoosts || [])
      .filter(b => b.type === 'click')
      .reduce((acc, b) => acc * b.multiplier, 1);
    const totalClickMult = (state.inventory.clickMultiplier || 1) * timedClickMult;
    const comboBonusDollars = Math.round(nextCombo * 25 * Math.max(1, timedClickMult));
    dispatch(prev => {
      const nextState = executeCombatRound(prev);
      let updatedEnemy = nextState.enemy;
      if (updatedEnemy && updatedEnemy.currentHp > 1 && totalClickMult > 1) {
        const extraClickDmg = Math.max(1, Math.floor(player.attack * 0.12 * (totalClickMult - 1)));
        updatedEnemy = {
          ...updatedEnemy,
          currentHp: Math.max(1, updatedEnemy.currentHp - extraClickDmg)
        };
      }
      return {
        ...nextState,
        enemy: updatedEnemy,
        inventory: {
          ...nextState.inventory,
          pokeDollars: nextState.inventory.pokeDollars + comboBonusDollars
        }
      };
    });
  };

  // Selecting / Using a Move in the 4-Move Grid (Strictly respects Turn Cooldown!)
  const handleUseMove = (moveId: string) => {
    if (!player) return;
    const move = MOVES[moveId] || MOVES['tackle'];
    const currentPp = getMoveCurrentPp(player, moveId);

    if (currentPp <= 0) {
      onShowToast(`⚠️ Sem PP restante para ${move.name}! Cure no Centro Pokémon para restaurar PP.`, 'warn');
      return;
    }

    // 1. Always lock this move as the active Pokémon's selectedMove so Auto Mode keeps repeating it!
    dispatch(prev => {
      const nextParty = [...prev.party];
      const activePok = nextParty[prev.activePokemonIndex];
      if (!activePok) return prev;
      nextParty[prev.activePokemonIndex] = {
        ...activePok,
        selectedMove: moveId
      };
      return {
        ...prev,
        party: nextParty
      };
    });

    // 2. If Turn Cooldown is still active, do NOT execute an immediate extra attack!
    if (isTurnOnCooldown) {
      if (state.settings.battleMode !== 'wait') {
        onShowToast(
          `🔁 Golpe alterado para ${move.name}! Será usado no próximo turno (${(remainingCooldownMs / 1000).toFixed(1)}s).`,
          'info'
        );
      }
      return;
    }

    // 3. Turn is ready (remainingCooldownMs === 0): execute the turn now!
    if (enemy && enemy.currentHp > 0 && player.status !== 'fainted') {
      dispatch(prev => executeCombatRound(prev, moveId));
    }
  };

  // Manual throw any PokéBall or Master Ball
  const handleManualCatch = (forcedBall?: BallType) => {
    if (!enemy || enemy.currentHp <= 0 || isTurnOnCooldown) return;
    if (forcedBall && (state.inventory[forcedBall] || 0) <= 0) {
      onShowToast(`Você não tem ${forcedBall === 'masterBall' ? 'Master Balls' : 'essa Pokébola'} em estoque! Compre no PokéMart.`, 'warn');
      return;
    }
    const decision = evaluateCatchDecision(state, enemy);
    const preferredBall = forcedBall || decision.preferredBall || state.settings.useBall || 'pokeBall';
    const ballToUse = forcedBall
      ? forcedBall
      : resolveBallToUse(state.inventory, preferredBall, catchSettings.fallbackStrategy);

    if (!ballToUse) {
      onShowToast(`Você está sem Pokébolas disponíveis! Compre na Loja.`, 'warn');
      return;
    }
    setShowBallDropdown(false);

    dispatch(prev => {
      if (!prev.enemy) return prev;
      const inv = { ...prev.inventory, [ballToUse]: Math.max(0, (prev.inventory[ballToUse] || 0) - 1) };
      const catchRate = POKEMON_DB[prev.enemy.pokemonId].catchRate;
      const masteryCatchMult = 1 + (prev.mastery?.catchRank || 0) * 0.15;
      // Lower HP increases manual catch probability just like in the real games!
      const hpFactor = 1 + (1 - prev.enemy.currentHp / prev.enemy.maxHp) * 0.85;
      const multiplier = ballToUse === 'ultraBall' ? 2.0 : ballToUse === 'greatBall' ? 1.5 : 0.85;
      const threshold = catchRate * multiplier * masteryCatchMult * hpFactor;
      const roll = Math.random() * 255;
      const success = ballToUse === 'masterBall' ? true : roll < threshold;

      const shakes: 1 | 2 | 3 = success
        ? 3
        : roll < threshold * 1.45
        ? 3
        : roll < threshold * 2.1
        ? 2
        : 1;

      const attemptObj = {
        id: Date.now() + Math.random(),
        timestamp: Date.now(),
        pokemonId: prev.enemy.pokemonId,
        pokemonName: prev.enemy.name,
        level: prev.enemy.level,
        isShiny: prev.enemy.isShiny,
        ballUsed: ballToUse,
        success,
        shakes,
        isManual: true
      };

      if (success) {
        const caughtPok = restorePokemonFull({
          ...prev.enemy,
          currentHp: prev.enemy.maxHp,
          status: 'healthy' as const
        });
        const newParty = [...prev.party];
        const newPc = [...prev.pc];
        if (newParty.length < 6) newParty.push(caughtPok);
        else newPc.push(caughtPok);

        const pid = Number(prev.enemy.pokemonId);
        const newCaught = prev.caught.includes(pid) ? prev.caught : [...prev.caught, pid];
        const newDex = prev.pokedex.includes(pid) ? prev.pokedex : [...prev.pokedex, pid];
        const newShinyCaught =
          prev.enemy.isShiny && !(prev.shinyCaught || []).includes(pid)
            ? [...(prev.shinyCaught || []), pid]
            : prev.shinyCaught || [];

        return {
          ...prev,
          inventory: inv,
          party: newParty,
          pc: newPc,
          caught: newCaught,
          pokedex: newDex,
          shinyCaught: newShinyCaught,
          lastCatchAttempt: attemptObj,
          enemy: null,
          logs: [
            `★ Gotcha! Capturado manualmente com ${ballToUse === 'masterBall' ? '🟣 MASTER BALL (100%)' : 'Pokébola'}: ${prev.enemy.name}!`,
            ...prev.logs
          ].slice(0, 50)
        };
      } else {
        const escapeMsg =
          shakes === 3
            ? `Aargh! Quase pegou! ${prev.enemy.name} escapou no 3º giro!`
            : shakes === 2
            ? `Quase! Parecia que ${prev.enemy.name} tinha sido capturado (escapou no 2º giro)!`
            : `Oh não! O ${prev.enemy.name} selvagem escapou no 1º giro!`;
        return {
          ...prev,
          inventory: inv,
          lastCatchAttempt: attemptObj,
          logs: [escapeMsg, ...prev.logs].slice(0, 50)
        };
      }
    });
  };

  const opponentScale = state.settings.opponentScale ?? 0.90;
  const playerScale = state.settings.playerScale ?? 1.15;
  const opponentBrightness = state.settings.opponentBrightness ?? 0.92;
  const playerBrightness = state.settings.playerBrightness ?? 0.98;
  const isCaught = enemy ? isSpeciesAlreadyCaught(state, enemy.pokemonId) : false;
  const enemyCatchDecision = enemy ? evaluateCatchDecision(state, enemy) : null;
  const allPartyFainted = state.party.every(p => p.status === 'fainted' || p.currentHp <= 0);
  const activeTrackId =
    state.healCooldown > 0
      ? 'center'
      : getBgmTrackForRoute(state.currentRoute, currentRoute.type);
  const activeTrackName = BGM_TRACK_NAMES[activeTrackId];

  // Moves list & currently locked auto-move of active player
  const activeMoves = player?.moves && player.moves.length > 0 ? player.moves : ['tackle'];
  const currentSelectedMoveId =
    player?.selectedMove && activeMoves.includes(player.selectedMove)
      ? player.selectedMove
      : activeMoves[0];

  const killsRequired = 10;
  const routeKills = state.routeKills?.[state.currentRoute] || 0;
  const routeProgressPercent = Math.min(100, (routeKills / killsRequired) * 100);
  const routeWeatherPool = getDynamicRouteWeatherPool(state.currentRoute, timeInfo.id);
  const duplicateCleanInfo = getWeakerDuplicatesToRelease(state.party, state.pc);

  const handleCleanWeakerDuplicates = () => {
    const res = promoteStrongestAndCleanWeakerDuplicates(state.party, state.pc);
    if (res.releasedCount === 0 && res.promotedCount === 0) {
      onShowToast('Nenhum Pokémon repetido mais fraco encontrado no PC Box!', 'info');
      return;
    }
    playLevelUpSound();
    dispatch(prev => {
      const r = promoteStrongestAndCleanWeakerDuplicates(prev.party, prev.pc);
      return {
        ...prev,
        party: r.nextParty,
        pc: r.nextPc,
        inventory: {
          ...prev.inventory,
          pokeDollars: prev.inventory.pokeDollars + r.rewardDollars,
          rareCandy: (prev.inventory.rareCandy || 0) + r.rewardCandies
        },
        logs: [
          `🧹 Removidos ${r.releasedCount} Pokémon repetidos mais fracos (+₽${r.rewardDollars.toLocaleString()}${r.rewardCandies > 0 ? ` • +${r.rewardCandies} Doce Raro` : ''})!`,
          ...prev.logs
        ].slice(0, 50)
      };
    });
    onShowToast(
      `🧹 ${res.releasedCount} repetidos mais fracos removidos! +₽${res.rewardDollars.toLocaleString()}${res.rewardCandies > 0 ? ` e +${res.rewardCandies} Doce Raro` : ''}!`,
      'success'
    );
  };

  const stageHeightClass =
    stageSize === 'fullscreen'
      ? 'flex-1 h-full min-h-[340px]'
      : stageSize === 'compact'
      ? 'h-[185px] sm:h-[220px] lg:h-[255px] xl:h-[280px]'
      : stageSize === 'large'
      ? 'h-[295px] sm:h-[370px] md:h-[430px] lg:h-[480px] xl:h-[540px]'
      : 'h-[225px] sm:h-[275px] md:h-[315px] lg:h-[350px] xl:h-[405px]';

  const currentCamObj = CAMERA_PRESETS_3D.find(c => c.id === cameraPreset3D) || CAMERA_PRESETS_3D[0];

  // Pokémon Stadium N64 Dynamic Live Announcer Commentary
  const stadiumCommentary = (() => {
    if (state.healCooldown > 0) {
      return '🎙️ CENTRO POKÉMON: ENFERMEIRA JOY & CHANSEY RESTAURANDO TODA A SUA EQUIPE!';
    }
    if (captureSeq) {
      if (captureSeq.stage === 'throw' || captureSeq.stage === 'absorb') {
        return `🎙️ POKÉBOLA LANÇADA EM ${captureSeq.pokemonName.toUpperCase()}! SERÁ QUE VAI ENTRAR?!`;
      }
      if (captureSeq.stage === 'bounce' || captureSeq.stage === 'shake' || captureSeq.stage === 'pause') {
        return `🎙️ ${captureSeq.currentShake || 1}º GIRO... QUE TENSÃO NO ESTÁDIO! SEGURA A RESPIRAÇÃO!`;
      }
      if (captureSeq.stage === 'locked' || captureSeq.stage === 'caught') {
        return `🎙️ GOTCHA!! ${captureSeq.pokemonName.toUpperCase()} FOI CAPTURADO COM SUCESSO!`;
      }
      if (captureSeq.stage === 'escaped') {
        return `🎙️ AARGH! ${captureSeq.pokemonName.toUpperCase()} ESCAPOU NO ${captureSeq.totalShakes}º GIRO! POR MUITO POUCO!`;
      }
    }
    if (enemy?.isShiny) {
      return `🎙️ INACREDITÁVEL! UM ${enemy.name.toUpperCase()} SHINY RARO BRILHA NO COLISEU!`;
    }
    const act = state.lastCombatAction;
    if (act) {
      if (act.isCrit && act.effectiveness >= 2) {
        return `🎙️ GOLPE CRÍTICO E SUPER EFETIVO DE ${act.actorName.toUpperCase()}! QUE IMPACTO!`;
      }
      if (act.isCrit) {
        return `🎙️ NOSSA! ${act.actorName.toUpperCase()} ACERTOU UM GOLPE CRÍTICO DEVASTADOR!`;
      }
      if (act.effectiveness >= 2) {
        return `🎙️ DIRETO NO PONTO FRACO! ${act.moveName.toUpperCase()} É SUPER EFETIVO!`;
      }
      if (act.effectiveness > 0 && act.effectiveness < 1) {
        return `🎙️ ${act.moveName.toUpperCase()} NÃO FOI MUITO EFETIVO... A DISPUTA SEGUE ACIRRADA!`;
      }
      if (enemy && enemy.currentHp > 0 && enemy.currentHp / enemy.maxHp < 0.25) {
        return `🎙️ ${enemy.name.toUpperCase()} ESTÁ POR UM FIO! É A HORA DECISIVA!`;
      }
      return `🎙️ ${act.actorName.toUpperCase()} ATACA COM ${act.moveName.toUpperCase()}! QUE BATALHA INTENSA!`;
    }
    return `🎙️ BEM-VINDO AO POKÉMON STADIUM EM ${currentRoute.name.toUpperCase()}!`;
  })();

  // Authentic Classic Pokémon RPG Live Battle Description Box (Step-by-step PT-BR narration)
  const battleNarrationLines: [string, string] = (() => {
    if (state.healCooldown > 0) {
      return [
        '🏥 Enfermeira Joy está tratando sua equipe no Centro Pokémon...',
        `Restaurando HP, PP e condições de status! (${state.healCooldown}s)`
      ];
    }
    if (captureSeq) {
      if (captureSeq.stage === 'throw') {
        return [
          `Você lançou uma ${captureSeq.ballUsed === 'masterBall' ? 'Master Ball' : captureSeq.ballUsed === 'ultraBall' ? 'Ultra Ball' : captureSeq.ballUsed === 'greatBall' ? 'Great Ball' : 'Pokébola'}!`,
          `Tentando capturar ${captureSeq.pokemonName} selvagem...`
        ];
      }
      if (captureSeq.stage === 'absorb') {
        return [
          `${captureSeq.pokemonName} selvagem foi absorvido para dentro da esfera!`,
          'Feche os olhos e torça...'
        ];
      }
      if (captureSeq.stage === 'bounce' || captureSeq.stage === 'shake' || captureSeq.stage === 'pause') {
        return [
          `A esfera balança... (${captureSeq.currentShake || 1} de ${captureSeq.totalShakes} giros)`,
          'Quase lá! Vai travar?!'
        ];
      }
      if (captureSeq.stage === 'locked' || captureSeq.stage === 'caught') {
        return [
          `★ Gotcha! ${captureSeq.pokemonName} (Nv.${captureSeq.level}) foi capturado!`,
          'Os dados foram registrados na sua Pokédex.'
        ];
      }
      return [
        `Droga! ${captureSeq.pokemonName} quebrou a esfera e escapou!`,
        'Por muito pouco! Tente enfraquecê-lo ainda mais!'
      ];
    }

    const act = state.lastCombatAction;
    if (animState === 'attack' && act?.playerNarrative && act.playerNarrative.length > 0) {
      return [
        act.playerNarrative[0],
        act.playerNarrative.slice(1).join(' · ') || 'Executando movimento!'
      ];
    }
    if (animState === 'hit' && act?.enemyNarrative && act.enemyNarrative.length > 0) {
      return [
        act.enemyNarrative[0],
        act.enemyNarrative.slice(1).join(' · ') || `${act.enemyActorName || 'Oponente'} contra-ataca!`
      ];
    }
    if (endTurnHold && act?.endNarrative && act.endNarrative.length > 0) {
      return [
        act.endNarrative[0],
        act.endNarrative.slice(1).join(' · ') || 'Preparando próximo turno...'
      ];
    }
    if (enemy && enemy.currentHp > 0) {
      const condNote = player?.ailment
        ? ` (${AILMENT_BADGE_META[player.ailment].icon} ${AILMENT_BADGE_META[player.ailment].label})`
        : '';
      const activeMoveName = MOVES[currentSelectedMoveId]?.name || 'Atacar';
      return [
        enemy.isShiny
          ? `✨ Um ${enemy.name} SHINY selvagem (Nv.${enemy.level}) surgiu em ${currentRoute.name}!`
          : `🌿 Um ${enemy.name} selvagem (Nv.${enemy.level}) apareceu em ${currentRoute.name}!`,
        `O que ${player?.name || 'seu Pokémon'}${condNote} fará? (${activeMoveName} pronto)`
      ];
    }
    return [
      `🧭 Explorando ${currentRoute.name}...`,
      'Procurando o próximo adversário selvagem na área!'
    ];
  })();

  // Determine active target displayed on the Top-Right pedestal (either live enemy OR Pokémon currently inside captureSeq!)
  const displayedEnemy = enemy
    ? enemy
    : captureSeq
    ? {
        pokemonId: captureSeq.pokemonId,
        name: captureSeq.pokemonName,
        level: captureSeq.level,
        isShiny: captureSeq.isShiny,
        currentHp: 0,
        maxHp: 100
      }
    : null;

  // Brief post-battle settle hold before smoothly returning from Battle Stadium to the Living 3D Overworld
  useEffect(() => {
    const hasEnemyNow = Boolean(displayedEnemy);
    if (prevHadEnemyRef.current && !hasEnemyNow && worldExploreMode) {
      setPostBattleHold(true);
      const t = setTimeout(() => setPostBattleHold(false), 450);
      prevHadEnemyRef.current = hasEnemyNow;
      return () => clearTimeout(t);
    }
    prevHadEnemyRef.current = hasEnemyNow;
  }, [displayedEnemy, worldExploreMode]);

  const isOverworldActive = worldExploreMode && !displayedEnemy && !postBattleHold;
  const isInteriorActive = isOverworldActive && activeInterior !== null;

  // Keep combat.ts aware when Trainer is safely inside a 3D Pokémon Center or PokéMart interior
  useEffect(() => {
    setOverworldInteriorActive(isInteriorActive);
    return () => setOverworldInteriorActive(false);
  }, [isInteriorActive]);

  // Dynamic Pokémon BGM Switcher: Combat Music (Wild / Trainer Duel / Gym Boss) vs Overworld / Interior Music!
  useEffect(() => {
    if (state.healCooldown > 0 || activeInterior === 'pokecenter') {
      setBgmTrack('center');
      return;
    }
    if (activeInterior === 'pokemart') {
      setBgmTrack('mart');
      return;
    }
    if (displayedEnemy) {
      if (state.activeTrainerDuel) {
        setBgmTrack('trainer_battle');
      } else if (currentRoute.type === 'gym' || currentRoute.type === 'raid') {
        setBgmTrack('boss_battle');
      } else {
        setBgmTrack('wild_battle');
      }
      return;
    }
    setBgmTrack(getBgmTrackForRoute(state.currentRoute, currentRoute.type));
  }, [
    state.healCooldown,
    activeInterior,
    displayedEnemy,
    state.activeTrainerDuel,
    state.currentRoute,
    currentRoute.type
  ]);

  // Close interior automatically if user switches routes or switches to direct Arena mode
  useEffect(() => {
    setActiveInterior(null);
    setAutoHealInterior(false);
    setPendingClinicVisit(false);
  }, [state.currentRoute, worldExploreMode]);

  // Whenever healCooldown begins in World Mode, guide the Trainer all the way to the Pokémon Center door reliably!
  useEffect(() => {
    if (prevClinicHealRef.current === 0 && state.healCooldown > 0 && worldExploreMode && activeInterior === null) {
      setPendingClinicVisit(true);
    }
    prevClinicHealRef.current = state.healCooldown;
  }, [state.healCooldown, worldExploreMode, activeInterior]);

  const enterInterior = (kind: InteriorKind, isAutoHeal = false) => {
    playDoorSlideSound();
    setActiveNpcDialogue(null);
    setDoorFade(true);
    setTimeout(() => {
      setAutoHealInterior(isAutoHeal);
      setActiveInterior(kind);
    }, 150);
    setTimeout(() => setDoorFade(false), 380);
  };

  const exitInterior = () => {
    setDoorFade(true);
    setTimeout(() => {
      setActiveInterior(null);
      setAutoHealInterior(false);
    }, 140);
    setTimeout(() => setDoorFade(false), 360);
  };
  const canAutoAdvanceNow =
    Boolean(state.settings.autoAdvanceRoute) &&
    state.currentRoute < 32 &&
    tryAutoAdvanceRoute(state).advanced;

  const handleOverworldTriggerEncounter = (
    forcedPokemonId?: number,
    forceShiny?: boolean,
    trainerChallengeName?: string
  ) => {
    const isBossOrSpecial =
      currentRoute.type === 'gym' ||
      currentRoute.type === 'raid' ||
      Boolean(forceShiny) ||
      Boolean(trainerChallengeName);
    const variants: ('blinds' | 'iris' | 'curtain' | 'diamond')[] = ['blinds', 'iris', 'curtain', 'diamond'];
    const variant = isBossOrSpecial
      ? 'boss'
      : variants[Math.floor(Math.random() * variants.length)];

    setEncounterTransition({ active: true, variant });
    setTimeout(() => {
      dispatch(prev => spawnOverworldEncounter(prev, forcedPokemonId, forceShiny, trainerChallengeName));
    }, 240);
    setTimeout(() => setEncounterTransition(null), 580);
  };

  const handleOverworldStep = () => {
    if ((state.eggs?.length || 0) > 0) {
      dispatch(prev => incrementOverworldEggSteps(prev, 1));
    }
  };

  const handleCollectWorldItem = (itemIndex: number) => {
    const curRouteId = state.currentRoute;
    setCollectedWorldItems(prev => {
      const existing = prev[curRouteId] || [];
      if (existing.includes(itemIndex)) return prev;
      return { ...prev, [curRouteId]: [...existing, itemIndex] };
    });
    const bonusDollars = 45 + curRouteId * 18;
    const givePotion = (itemIndex + curRouteId) % 3 === 0;
    dispatch(prev => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        pokeDollars: prev.inventory.pokeDollars + bonusDollars,
        pokeBall: prev.inventory.pokeBall + (givePotion ? 0 : 1),
        potion: prev.inventory.potion + (givePotion ? 1 : 0)
      },
      logs: [
        `🔴 Item encontrado no mapa: +₽${bonusDollars} e +1 ${givePotion ? 'Poção' : 'PokéBola'}!`,
        ...prev.logs
      ].slice(0, 50)
    }));
    onShowToast(
      `🔴 Item de Rota encontrado! +₽${bonusDollars} e +1 ${givePotion ? 'Poção' : 'PokéBola'}!`,
      'success'
    );
  };

  const handleOverworldAdvanceRoute = () => {
    if (state.currentRoute >= 32 || routeKills < 10) return;
    playButtonSound();
    const nextId = state.currentRoute + 1;
    const newW = rollRouteWeather(nextId, timeInfo.id, state.currentWeather);
    trainerPosRef.current = null;
    dispatch(prev => ({
      ...prev,
      currentRoute: nextId,
      currentWeather: newW,
      weatherTimer: getNextWeatherDurationSeconds(nextId),
      enemy: null,
      logs: [`🚩 Atravessou o portão rumo a ${ROUTES[nextId]?.name}!`, ...prev.logs].slice(0, 50)
    }));
    onShowToast(`🚩 Chegou em ${ROUTES[nextId]?.name}!`, 'success');
  };

  const toggleWorldExploreMode = (nextWorld: boolean) => {
    playButtonSound();
    dispatch(prev => ({
      ...prev,
      settings: { ...prev.settings, worldExploreMode: nextWorld }
    }));
    onShowToast(
      nextWorld
        ? '🗺️ Modo Mundo Vivo 3D Ativado: Treinador e Pokémon caminham pelo mapa de Kanto!'
        : '⚔️ Modo Arena Direta Ativado: Combates contínuos direto no estádio!',
      'info'
    );
  };

  const toggleAutoWalkOverworld = () => {
    playButtonSound();
    const next = !autoWalkOverworld;
    dispatch(prev => ({
      ...prev,
      settings: { ...prev.settings, autoWalkOverworld: next }
    }));
    onShowToast(
      next
        ? '🚶 Auto-Caminhada ATIVADA: Seu Treinador explora, busca grama alta e avança sozinho!'
        : '🎮 Exploração Manual ATIVADA: Use WASD/Setas ou clique no mapa para caminhar livremente!',
      'info'
    );
  };

  const toggleBicycle = () => {
    playBikeBellSound();
    setBikeActive(prev => {
      const next = !prev;
      onShowToast(
        next
          ? '🚲 Bicicleta de Kanto Montada! (+48% velocidade de exploração!)'
          : '👟 Desceu da Bicicleta — caminhando a pé!',
        'info'
      );
      return next;
    });
  };

  // Hotkey "C" to mount/dismount the 3D Kanto Bicycle while exploring the Overworld!
  useEffect(() => {
    if (!isOverworldActive) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'c' || e.key === 'C') {
        playBikeBellSound();
        setBikeActive(prev => !prev);
      } else if (e.key === 'Escape' && activeNpcDialogue) {
        setActiveNpcDialogue(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOverworldActive, activeNpcDialogue]);

  const getBallSpriteUrl = (ball: BallType) => {
    if (ball === 'masterBall') return '/sprites/items/master-ball.png';
    if (ball === 'ultraBall') return '/sprites/items/ultra-ball.png';
    if (ball === 'greatBall') return '/sprites/items/great-ball.png';
    return '/sprites/items/poke-ball.png';
  };

  return (
    <div className={`flex flex-col w-full gap-1.5 ${isFullscreen ? 'h-full flex-1 min-h-0' : 'shrink-0'}`}>
      
      {/* The Battle Arena Box (Supports 2D Classic & Real-Time Three.js N64 3D Stadium) */}
      <div 
        className={`relative w-full rounded-xl border border-zinc-800/90 shadow-[0_14px_38px_rgba(0,0,0,0.9)] overflow-hidden bg-zinc-950 select-none ${stageHeightClass} transition-all duration-300 ${
          isShaking ? 'animate-screen-shake' : ''
        } ${is3D ? 'ring-1 ring-cyan-500/40' : 'ring-1 ring-amber-500/20'}`}
      >
        {/* Background: 3D Interior (Pokémon Center / PokéMart) OR Living Kanto 3D Overworld OR Battle Stadium */}
        {isInteriorActive && activeInterior ? (
          <InteriorStage3D
            kind={activeInterior}
            cityHub={currentRoute.cityHub}
            routeName={currentRoute.name}
            partyCount={state.party.length || 3}
            playerPokemonId={player?.pokemonId || 4}
            playerIsShiny={Boolean(player?.isShiny)}
            isHealing={state.healCooldown > 0}
            autoWalk={autoWalkOverworld}
            autoHealSession={autoHealInterior}
            onStartHeal={() => {
              dispatch(prev => ({
                ...prev,
                healCooldown: Math.max(prev.healCooldown, 3),
                activePokemonIndex:
                  prev.party[prev.activePokemonIndex]?.status === 'fainted' ? 0 : prev.activePokemonIndex,
                party: prev.party.map(restorePokemonFull),
                logs: ['🏥 Enfermeira Joy & Chansey restauraram 100% do HP e PP da sua equipe!', ...prev.logs].slice(0, 50)
              }));
              onShowToast('🏥 Enfermeira Joy restaurou 100% da sua equipe no Centro Pokémon!', 'success');
            }}
            onFinishHealAndExit={() => {
              dispatch(prev => ({
                ...prev,
                healCooldown: 0,
                party: prev.party.map(restorePokemonFull)
              }));
              exitInterior();
            }}
            onExitToOverworld={() => {
              if (state.healCooldown > 0) {
                dispatch(prev => ({ ...prev, healCooldown: 0 }));
              }
              exitInterior();
            }}
            onOpenShop={() => {
              onOpenShop?.();
            }}
            onOpenPartyPc={() => {
              onOpenParty?.();
            }}
          />
        ) : isOverworldActive ? (
          <OverworldStage3D
            routeNumber={state.currentRoute}
            routeType={currentRoute.type || 'route'}
            weather={weatherInfo.id}
            timeOfDay={timeInfo.id}
            gameSpeed={gameSpeed}
            autoWalk={autoWalkOverworld}
            bikeActive={bikeActive}
            isHealing={state.healCooldown > 0 || pendingClinicVisit}
            shouldAutoAdvance={canAutoAdvanceNow}
            canAdvanceManually={state.currentRoute < 32 && routeKills >= 10}
            playerPokemonId={player?.pokemonId || 4}
            playerIsShiny={Boolean(player?.isShiny)}
            caughtSpeciesIds={state.caught}
            collectedItemIndices={collectedWorldItems[state.currentRoute] || []}
            initialTrainerPos={trainerPosRef.current}
            onSaveTrainerPos={(pos) => {
              trainerPosRef.current = pos;
            }}
            onStatusUpdate={(text, charge) => setOverworldStatus({ text, charge })}
            onStepTaken={handleOverworldStep}
            onTriggerEncounter={handleOverworldTriggerEncounter}
            onCollectWorldItem={handleCollectWorldItem}
            onAdvanceRoute={handleOverworldAdvanceRoute}
            onInteractNpc={(npc) => {
              playDialogueBlipSound();
              const icon =
                npc.role === 'professor'
                  ? '👨‍🔬'
                  : npc.role === 'gym_leader'
                  ? '🏆'
                  : npc.role === 'rocket'
                  ? '🚀'
                  : npc.role === 'rival'
                  ? '⚡'
                  : '🧢';
              setActiveNpcDialogue({
                speaker: npc.name,
                icon,
                role: npc.role,
                text: npc.dialogue,
                challengePokemonId: npc.challengePokemonId,
                canClaimGift: npc.role === 'professor' && !claimedGiftZones.includes(state.currentRoute)
              });
            }}
            onClickLab={() => {
              playDialogueBlipSound();
              const caughtCnt = state.caught.length;
              const shinyCnt = state.shinyCaught?.length || 0;
              setActiveNpcDialogue({
                speaker: state.currentRoute === 1 ? 'Laboratório do Prof. Carvalho' : 'Laboratório de Fósseis de Cinnabar',
                icon: '🔬',
                role: 'professor',
                text: `Registro Oficial de Kanto: ${caughtCnt}/151 espécies capturadas (${Math.round((caughtCnt / 151) * 100)}% da Pokédex), ${(state.badges || []).length}/8 insígnias e ${shinyCnt} Shinies registrados. Continue explorando cada bioma!`,
                canClaimGift: !claimedGiftZones.includes(state.currentRoute)
              });
            }}
            onDexNavSpeciesClick={(specId) => {
              playButtonSound();
              const sp = POKEMON_DB[specId];
              const caughtFlag = state.caught.includes(specId);
              onShowToast(
                `📡 DexNav — ${sp?.name || `#${specId}`} (${(sp?.types || []).join('/')}) • ${
                  caughtFlag ? '✅ Já capturado na Pokédex!' : '🔍 Ainda não capturado — explore a grama alta!'
                }`,
                caughtFlag ? 'success' : 'info'
              );
            }}
            onPetPartner={() => {
              const pName = player?.name || 'Seu Pokémon';
              onShowToast(`❤️ ${pName} adorou o carinho e está super animado para explorar Kanto!`, 'success');
            }}
            onClickPokeCenter={() => {
              enterInterior('pokecenter', false);
            }}
            onEnterPokeCenterDoor={() => {
              if (state.healCooldown > 0 || pendingClinicVisit) {
                setPendingClinicVisit(false);
                enterInterior('pokecenter', true);
              }
            }}
            onClickPokeMart={() => {
              enterInterior('pokemart', false);
            }}
          />
        ) : is3D ? (
          <BattleStage3D
            routeNumber={state.currentRoute}
            routeType={currentRoute.type || 'route'}
            weather={weatherInfo.id}
            timeOfDay={timeInfo.id}
            animState={animState}
            cameraPreset={cameraPreset3D}
            isHealing={state.healCooldown > 0}
            partyCount={state.party.length || 3}
            attackPhase={animState === 'attack' ? 'player' : animState === 'hit' ? 'enemy' : 'idle'}
            attackType={activeMoveFX?.moveType || 'Normal'}
            attackMoveId={activeMoveFX?.moveId}
            attackVfxStyle={activeMoveFX?.vfxStyle}
            playerElementType={(player && POKEMON_DB[player.pokemonId]?.types[0]) || 'Normal'}
            enemyElementType={(displayedEnemy && POKEMON_DB[displayedEnemy.pokemonId]?.types[0]) || 'Normal'}
            playerIsShiny={Boolean(player?.isShiny)}
            enemyIsShiny={Boolean(displayedEnemy?.isShiny)}
            isBossEncounter={currentRoute.type === 'gym' || currentRoute.type === 'raid'}
            catchingPhase={
              captureSeq
                ? captureSeq.stage === 'throw' || captureSeq.stage === 'absorb'
                  ? 'throw'
                  : captureSeq.stage === 'bounce' ||
                    captureSeq.stage === 'shake' ||
                    captureSeq.stage === 'pause'
                  ? 'shake'
                  : captureSeq.stage === 'locked' || captureSeq.stage === 'caught'
                  ? 'caught'
                  : 'escaped'
                : 'none'
            }
            ballType={captureSeq?.ballUsed || 'pokeBall'}
            catchSuccess={captureSeq?.success ?? true}
            shakeCount={captureSeq?.currentShake || 0}
            orbitResetTick={orbitResetTick}
            onOrbitActiveChange={setIsCameraOrbited}
            onOrientationChange={setOrient3D}
            use3DGlbModels={is3D2}
            playerPokemonId={player?.pokemonId}
            enemyPokemonId={displayedEnemy?.pokemonId}
            playerFainted={Boolean(player && player.currentHp <= 0)}
            enemyFainted={Boolean(displayedEnemy && displayedEnemy.currentHp <= 0)}
            hideEnemyForCatch={Boolean(
              captureSeq && captureSeq.stage !== 'throw' && captureSeq.stage !== 'escaped'
            )}
          />
        ) : (
          /* ENHANCED PROCEDURAL 2D PIXEL-ART DIORAMA & INTERACTIVE FIELD STAGE */
          <BattleStage2D
            routeNumber={state.currentRoute}
            routeType={currentRoute.type || 'route'}
            weather={weatherInfo.id}
            timeOfDay={timeInfo.id}
            animState={animState}
            onCollectFieldHotspot={handleCollectFieldHotspot}
          />
        )}

        {/* Dynamic Atmospheric WeatherEngine (Snow, Intense Sun, Sandstorm, Rain, Fog, Wind) */}
        <WeatherEngine 
          routeNumber={state.currentRoute} 
          routeType={currentRoute.type || 'route'}
          weather={weatherInfo.id}
          timeOfDay={timeInfo.id}
          enabled={state.settings.weatherAnimations !== false && state.settings.weatherParticles !== false} 
        />

        {/* Elemental Move Animations & Projectiles Overlay */}
        <MoveEffectsOverlay
          activeFX={activeMoveFX}
          enabled={state.settings.moveAnimations !== false}
          durationMs={gameSpeed === 3 ? 360 : gameSpeed === 2 ? 560 : 900}
        />

        {/* Vignette Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/35 pointer-events-none" />

        {/* Top-Center: Compact Unified Arena Control Strip (Climate/Forecast, 3D Camera Director, Quick Tactics) */}
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center pointer-events-none">
          <div className="hud-glass-panel border border-zinc-700/85 rounded-full px-2 py-0.5 flex items-center gap-1.5 shadow-xl pointer-events-auto">
            {/* Prev Zone Button */}
            {state.currentRoute > 1 && (
              <button
                onClick={() => {
                  playButtonSound();
                  const prevId = state.currentRoute - 1;
                  const newW = rollRouteWeather(prevId, timeInfo.id, state.currentWeather);
                  dispatch(prev => ({
                    ...prev,
                    currentRoute: prevId,
                    currentWeather: newW,
                    weatherTimer: getNextWeatherDurationSeconds(prevId),
                    enemy: null
                  }));
                  onShowToast(`📍 Voltou para ${ROUTES[prevId]?.name}!`, 'info');
                }}
                className="px-1.5 py-0.5 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-white text-[10px] transition cursor-pointer"
                title={`Voltar para Zona #${state.currentRoute - 1}: ${ROUTES[state.currentRoute - 1]?.name}`}
              >
                ◀
              </button>
            )}

            {/* Read-Only Meteorological Station & Solar Cycle Forecast Button */}
            <button
              onClick={() => {
                setShowWeatherPopover(prev => !prev);
                setShowCameraDropdown(false);
                setShowTacticsDropdown(false);
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-zinc-800/80 text-[10px] font-bold text-zinc-100 transition cursor-pointer"
              title={`Estação Meteorológica (${climateRegion.name}): ${weatherInfo.name} • ${telemetry.temperatureC}°C • Clima 100% natural e automático`}
            >
              <span className="text-xs leading-none">{weatherInfo.icon}</span>
              <span className="hidden sm:inline text-amber-200">{weatherInfo.name}</span>
              <span className="font-mono text-[9px] text-cyan-300 tabular-nums">{telemetry.temperatureC}°C</span>
              <span className="font-mono text-[9px] text-zinc-400 tabular-nums hidden md:inline">▾</span>
            </button>

            {/* Next Zone Button (if unlocked) */}
            {state.currentRoute < 32 && routeKills >= 10 && (
              <button
                onClick={() => {
                  playButtonSound();
                  const nextId = state.currentRoute + 1;
                  const newW = rollRouteWeather(nextId, timeInfo.id, state.currentWeather);
                  dispatch(prev => ({
                    ...prev,
                    currentRoute: nextId,
                    currentWeather: newW,
                    weatherTimer: getNextWeatherDurationSeconds(nextId),
                    enemy: null
                  }));
                  onShowToast(`📍 Avançou para ${ROUTES[nextId]?.name}!`, 'success');
                }}
                className="px-1.5 py-0.5 rounded-full bg-emerald-600/30 hover:bg-emerald-600/60 text-emerald-300 text-[10px] font-bold transition cursor-pointer"
                title={`Avançar para Zona #${state.currentRoute + 1}: ${ROUTES[state.currentRoute + 1]?.name}`}
              >
                ▶
              </button>
            )}

            <span className="text-zinc-700 text-[10px] select-none">|</span>

            {/* Living Kanto Overworld vs Direct Battle Stadium Switcher */}
            <div className="flex items-center gap-0.5 bg-zinc-900/90 border border-zinc-800 rounded-full p-0.5">
              <button
                onClick={() => toggleWorldExploreMode(true)}
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold cursor-pointer transition whitespace-nowrap ${
                  worldExploreMode
                    ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/70'
                    : 'text-zinc-400 hover:text-emerald-200 hover:bg-zinc-800'
                }`}
                title="Mundo Vivo 3D: Treinador e Pokémon caminham pelo mapa, grama alta, rios e ginásios"
              >
                🗺️ Mundo
              </button>
              <button
                onClick={() => toggleWorldExploreMode(false)}
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold cursor-pointer transition whitespace-nowrap ${
                  !worldExploreMode
                    ? 'bg-rose-500/30 text-rose-200 border border-rose-400/70'
                    : 'text-zinc-400 hover:text-rose-200 hover:bg-zinc-800'
                }`}
                title="Arena Direta: Combates contínuos sem caminhada no mapa"
              >
                ⚔️ Arena
              </button>
            </div>

            {/* Direct 1-Tap 2D / 3D / 3D 2 Mode Switcher */}
            <div className="flex items-center gap-0.5 bg-zinc-900/90 border border-zinc-800 rounded-full p-0.5">
              <button
                onClick={() => {
                  playButtonSound();
                  dispatch(prev => ({
                    ...prev,
                    settings: { ...prev.settings, arena3DMode: false, arena3D2Mode: false }
                  }));
                  onShowToast('🖼️ Modo 2D Clássico Pixel Art Ativado!', 'info');
                }}
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold cursor-pointer transition ${
                  !is3D
                    ? 'bg-amber-500/30 text-amber-200 border border-amber-400/60'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
                title="Arena Clássica 2D Pixel Art"
              >
                2D
              </button>
              <button
                onClick={() => {
                  playButtonSound();
                  dispatch(prev => ({
                    ...prev,
                    settings: { ...prev.settings, arena3DMode: true, arena3D2Mode: false }
                  }));
                  onShowToast('🌐 Modo 3D Stadium Clássico Ativado!', 'info');
                }}
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold cursor-pointer transition ${
                  is3D && !is3D2
                    ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/60'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
                title="Estádio 3D WebGL com Sprites Animados"
              >
                3D
              </button>
              <button
                onClick={() => {
                  playButtonSound();
                  dispatch(prev => ({
                    ...prev,
                    settings: { ...prev.settings, arena3DMode: true, arena3D2Mode: true }
                  }));
                  onShowToast('🧊 Modo 3D 2 (Modelos 3D GLB Reais) Ativado!', 'success');
                }}
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold cursor-pointer transition whitespace-nowrap ${
                  is3D2
                    ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/70 shadow-xs'
                    : 'text-zinc-400 hover:text-emerald-200 hover:bg-zinc-800'
                }`}
                title="Estádio 3D 2 com Modelos Poligonais 3D (.glb) Reais 360°"
              >
                🧊 3D 2
              </button>
            </div>

            {/* Multi-Camera 3D Director Controls (Available when in 3D Mode) */}
            {is3D && (
              <div className="relative flex items-center gap-0.5">
                <button
                  onClick={() => cycleCameraPreset3D(-1)}
                  className="px-1 py-0.5 rounded-full hover:bg-zinc-800 text-cyan-400 hover:text-cyan-200 text-[9px] font-bold cursor-pointer transition"
                  title="Ângulo de Câmera 3D Anterior"
                >
                  ‹
                </button>
                <button
                  onClick={() => {
                    playButtonSound();
                    setShowCameraDropdown(prev => !prev);
                    setShowWeatherPopover(false);
                    setShowTacticsDropdown(false);
                  }}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-full hover:bg-zinc-800/80 text-[10px] font-bold text-cyan-300 cursor-pointer transition whitespace-nowrap"
                  title="Selecionar Ângulo de Câmera 3D (Arraste a arena para girar, scroll para zoom)"
                >
                  <span>{currentCamObj.icon}</span>
                  <span className="hidden md:inline">{currentCamObj.shortLabel}</span>
                  <span className="text-[8px] opacity-80">▾</span>
                </button>
                <button
                  onClick={() => cycleCameraPreset3D(1)}
                  className="px-1 py-0.5 rounded-full hover:bg-zinc-800 text-cyan-400 hover:text-cyan-200 text-[9px] font-bold cursor-pointer transition"
                  title="Próximo Ângulo de Câmera 3D"
                >
                  ›
                </button>
                {isCameraOrbited && (
                  <button
                    onClick={() => {
                      playButtonSound();
                      setOrbitResetTick(t => t + 1);
                    }}
                    className="ml-0.5 px-1.5 py-0.5 rounded-full bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/60 text-cyan-200 text-[9px] font-extrabold cursor-pointer transition whitespace-nowrap"
                    title="Resetar órbita manual da câmera (ou clique duplo na arena)"
                  >
                    ↺ Reset
                  </button>
                )}

              {showCameraDropdown && (
                <div className="absolute top-7 left-1/2 -translate-x-1/2 z-50 w-64 sm:w-72 bg-zinc-950/98 border border-zinc-700 rounded-xl p-2 shadow-2xl text-left animate-fade-in">
                  <div className="flex items-center justify-between px-2 py-1 border-b border-zinc-800 mb-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                      🎥 Câmeras 3D & Modo 2D
                    </span>
                    <button
                      onClick={() => setShowCameraDropdown(false)}
                      className="text-[10px] text-zinc-400 hover:text-white px-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Classic 2D Pixel Art Option */}
                  <button
                    onClick={() => {
                      playButtonSound();
                      dispatch(prev => ({
                        ...prev,
                        settings: { ...prev.settings, arena3DMode: false, arena3D2Mode: false }
                      }));
                      onShowToast('🖼️ Arena Clássica 2D Pixel Art Ativada!', 'info');
                      setShowCameraDropdown(false);
                    }}
                    className={`w-full px-2.5 py-1.5 mb-1.5 rounded-lg text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                      !is3D
                        ? 'bg-amber-500/25 border border-amber-400/80 text-amber-100'
                        : 'bg-zinc-900/80 hover:bg-zinc-900 text-zinc-300 border border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm shrink-0">🖼️</span>
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold truncate">Modo 2D Clássico (Pixel Art)</div>
                        <div className="text-[9px] text-zinc-400 truncate">Cenário retrô 2D e sprites animados GBA/DS</div>
                      </div>
                    </div>
                    {!is3D && <span className="text-[9px] font-mono font-bold text-amber-300 shrink-0">ATIVO</span>}
                  </button>

                  {/* 3D 2 True GLB Polygonal Models Toggle */}
                  <button
                    onClick={() => {
                      playButtonSound();
                      const next3D2 = !is3D2;
                      dispatch(prev => ({
                        ...prev,
                        settings: { ...prev.settings, arena3DMode: true, arena3D2Mode: next3D2 }
                      }));
                      onShowToast(
                        next3D2
                          ? '🧊 Modo 3D 2 (Modelos GLB Reais 360°) Ativado!'
                          : '🌐 Modo 3D Clássico (Sprites 3D) Ativado!',
                        'info'
                      );
                      setShowCameraDropdown(false);
                    }}
                    className={`w-full px-2.5 py-1.5 mb-1.5 rounded-lg text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                      is3D2
                        ? 'bg-emerald-500/25 border border-emerald-400/80 text-emerald-100'
                        : 'bg-zinc-900/80 hover:bg-zinc-900 text-zinc-300 border border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm shrink-0">🧊</span>
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold truncate">Modo 3D 2 (Modelos GLB Reais)</div>
                        <div className="text-[9px] text-zinc-400 truncate">Modelos 3D poligonais reais com animação 360°</div>
                      </div>
                    </div>
                    {is3D2 && <span className="text-[9px] font-mono font-bold text-emerald-300 shrink-0">ATIVO</span>}
                  </button>

                  <div className="text-[9px] font-extrabold uppercase tracking-wider text-zinc-500 px-2 py-0.5">
                    Câmeras do Estádio 3D WebGL
                  </div>

                  <div className="space-y-1">
                    {CAMERA_PRESETS_3D.map(cam => {
                      const active = is3D && cameraPreset3D === cam.id;
                      return (
                        <button
                          key={cam.id}
                          onClick={() => {
                            setCameraPreset3D(cam.id);
                            setShowCameraDropdown(false);
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-lg text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                            active
                              ? 'bg-cyan-600/25 border border-cyan-400/70 text-white'
                              : 'hover:bg-zinc-900 text-zinc-300 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm shrink-0">{cam.icon}</span>
                            <div className="min-w-0">
                              <div className="text-[11px] font-extrabold truncate">{cam.label}</div>
                              <div className="text-[9px] text-zinc-400 truncate">{cam.desc}</div>
                            </div>
                          </div>
                          {active && <span className="text-[9px] font-mono font-bold text-cyan-300 shrink-0">ATIVO</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            )}

            <span className="text-zinc-700 text-[10px] select-none">|</span>

            {/* Tactical & Auto-Pilot Dropdown Button */}
            <div className="relative">
              <button
                onClick={() => {
                  playButtonSound();
                  setShowTacticsDropdown(prev => !prev);
                  setShowCameraDropdown(false);
                  setShowWeatherPopover(false);
                }}
                className="flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-zinc-800/80 text-zinc-200 text-[10px] font-bold cursor-pointer transition"
                title="Menu Rápido de Tática, Velocidade, Auto-Rota e Limpeza de Repetidos"
              >
                <span>⚙️</span>
                <span className="hidden sm:inline">Tática</span>
                <span className="text-[8px] opacity-80">▾</span>
              </button>

              {showTacticsDropdown && (
                <div className="absolute top-7 right-0 sm:left-1/2 sm:-translate-x-1/2 z-50 w-64 sm:w-72 bg-zinc-950/98 border border-zinc-700 rounded-xl p-2.5 shadow-2xl text-left space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                      ⚙️ Controle Tático de Batalha
                    </span>
                    <button
                      onClick={() => setShowTacticsDropdown(false)}
                      className="text-[10px] text-zinc-400 hover:text-white px-1"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Speed selector */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 font-bold text-[11px]">⚡ Velocidade do Turno:</span>
                    <div className="flex gap-1">
                      {[1, 2, 3].map(spd => {
                        const isVipSpeed = spd === 3;
                        const isVip = Boolean(state.vipPass?.active);
                        return (
                          <button
                            key={spd}
                            onClick={() => {
                              playButtonSound();
                              if (isVipSpeed && !isVip) {
                                setShowVipModal(true);
                                const prog = getGameStagesProgress(state);
                                onShowToast(`👑 A velocidade 3x Turbo é exclusiva para Campeões! Termine todas as ${prog.totalStages} fases para desbloquear (${prog.clearedCount}/${prog.totalStages} concluídas).`, 'warn');
                                return;
                              }
                              dispatch(prev => ({ ...prev, settings: { ...prev.settings, gameSpeed: spd } }));
                            }}
                            className={`px-2.5 py-0.5 rounded font-mono text-[10px] font-extrabold cursor-pointer flex items-center gap-0.5 ${
                              gameSpeed === spd
                                ? isVipSpeed
                                  ? 'bg-amber-400 text-black shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                                  : spd === 2
                                  ? 'bg-emerald-400 text-black'
                                  : 'bg-cyan-500 text-black'
                                : isVipSpeed && !isVip
                                ? 'bg-zinc-900/60 text-amber-400/60 hover:text-amber-300 border border-amber-500/30'
                                : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                            }`}
                            title={isVipSpeed ? '3x Turbo Campeão (0.85s)' : spd === 2 ? '2x Rápido (1.4s)' : '1x Padrão (2.6s)'}
                          >
                            <span>{spd}x</span>
                            {isVipSpeed && <span className="text-[9px]">👑</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Combat Mode */}
                  <button
                    onClick={toggleBattleMode}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-[11px] font-bold text-zinc-200 cursor-pointer"
                  >
                    <span>⚔️ Modo de Combate</span>
                    <span className={state.settings.battleMode === 'wait' ? 'text-amber-300' : 'text-emerald-400'}>
                      {state.settings.battleMode === 'wait' ? '⏳ Por Turno' : '⚡ Automático'}
                    </span>
                  </button>

                  {/* Auto-Advance Route */}
                  <button
                    onClick={toggleAutoAdvanceRoute}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-[11px] font-bold text-zinc-200 cursor-pointer"
                  >
                    <span>🚀 Auto-Avançar Zona (10 Vitórias)</span>
                    <span className={autoAdvanceOn ? 'text-emerald-400 font-extrabold' : 'text-zinc-500'}>
                      {autoAdvanceOn ? 'ATIVADO' : 'OFF'}
                    </span>
                  </button>

                  {/* Auto-Advance only with 100% Caught */}
                  <button
                    onClick={toggleAutoAdvanceRequiresCaught}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-[11px] font-bold text-zinc-200 cursor-pointer"
                  >
                    <span>🎯 Avançar Só c/ 100% Capturado</span>
                    <span className={req100Caught ? 'text-amber-400 font-extrabold' : 'text-zinc-500'}>
                      {req100Caught ? `${completionStats.caughtSpecies}/${completionStats.totalSpecies} (${Math.round((completionStats.caughtSpecies / (completionStats.totalSpecies || 1)) * 100)}%)` : 'OFF'}
                    </span>
                  </button>

                  {/* Auto-Advance only with 100% Shiny (Completionist) */}
                  <button
                    onClick={toggleAutoAdvanceRequiresShiny}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-[11px] font-bold text-zinc-200 cursor-pointer"
                  >
                    <span>✨ Meta Completionist (100% Shinies)</span>
                    <span className={req100Shiny ? 'text-fuchsia-400 font-extrabold' : 'text-zinc-500'}>
                      {req100Shiny ? `${completionStats.shinySpecies}/${completionStats.totalSpecies} Shinies` : 'OFF'}
                    </span>
                  </button>

                  {/* Auto-Heal */}
                  <button
                    onClick={toggleAutoHeal}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-[11px] font-bold text-zinc-200 cursor-pointer"
                  >
                    <span>🏥 Auto-Cura Centro Pokémon</span>
                    <span className={autoHealOn ? 'text-emerald-400 font-extrabold' : 'text-zinc-500'}>
                      {autoHealOn ? 'ATIVADO' : 'OFF'}
                    </span>
                  </button>

                  {/* Open Catch Filter Modal */}
                  <button
                    onClick={() => {
                      setShowTacticsDropdown(false);
                      setShowCatchModal(true);
                    }}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 flex items-center justify-between text-[11px] font-extrabold text-amber-200 cursor-pointer"
                  >
                    <span>🎯 Filtro de Captura</span>
                    <span className="underline">Configurar ▸</span>
                  </button>

                  {/* 1-Click Clean Weaker Duplicates */}
                  <button
                    onClick={() => {
                      setShowTacticsDropdown(false);
                      handleCleanWeakerDuplicates();
                    }}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 flex items-center justify-between text-[11px] font-extrabold text-emerald-200 cursor-pointer"
                  >
                    <span>🧹 Limpar Repetidos Mais Fracos</span>
                    <span className="font-mono text-[10px] text-amber-300">
                      {duplicateCleanInfo.weakerDuplicates.length > 0
                        ? `${duplicateCleanInfo.weakerDuplicates.length} (+₽${duplicateCleanInfo.rewardDollars.toLocaleString()})`
                        : '0'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Active Timed Boosters Live Timer Strip (e.g. Ovo da Sorte, X-Ataque, Incenso) */}
        {(state.timedBoosts || []).length > 0 && (
          <div className="absolute top-10 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-1.5 pointer-events-none max-w-[92%]">
            {(state.timedBoosts || []).map(boost => {
              const mins = Math.floor(boost.remainingSeconds / 60);
              const secs = boost.remainingSeconds % 60;
              const timeStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
              const pct = Math.max(0, Math.min(100, (boost.remainingSeconds / (boost.totalSeconds || 300)) * 100));
              const shortTitle = boost.name.split(' (')[0];
              const bonusPct = Math.round((boost.multiplier - 1) * 100);
              const bonusTag =
                boost.type === 'exp'
                  ? `+${bonusPct}% EXP`
                  : boost.type === 'attack'
                  ? `+${bonusPct}% ATK`
                  : boost.type === 'click'
                  ? `+${bonusPct}% Clique`
                  : `${boost.multiplier}x`;

              return (
                <button
                  key={boost.id}
                  type="button"
                  onClick={() => {
                    playButtonSound();
                    onOpenStatusPanel?.();
                  }}
                  className="relative overflow-hidden hud-glass-panel border border-purple-400/60 hover:border-purple-300 rounded-lg px-2 py-0.5 flex items-center gap-1.5 text-[10px] shadow-md pointer-events-auto cursor-pointer transition active:scale-95"
                  title={`${boost.name}: ${bonusTag} ativo (${timeStr} restantes). Clique para abrir o Painel de Status.`}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-purple-500/25 pointer-events-none transition-all duration-1000"
                    style={{ width: `${pct}%` }}
                  />
                  <span className="relative z-10 text-xs leading-none">{boost.icon || '🌟'}</span>
                  <span className="relative z-10 font-bold text-purple-100">{shortTitle}</span>
                  <span className="relative z-10 text-[9px] font-bold text-emerald-300">{bonusTag}</span>
                  <span className="relative z-10 font-mono font-extrabold text-amber-300 tabular-nums">
                    ⏳ {timeStr}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Cinematic Pokémon RPG Route Entry Curtain Banner */}
        {zoneBanner && (
          <motion.div
            key={zoneBanner.id}
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="absolute top-12 left-1/2 -translate-x-1/2 z-30 pointer-events-none w-[90%] max-w-md"
          >
            <div className="bg-zinc-950/92 border-y-2 border-x border-amber-400/60 rounded-xl px-4 py-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.85)] backdrop-blur-md text-center">
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber-300/90 font-bold">
                {zoneBanner.icon} {zoneBanner.region}
              </div>
              <div className="text-sm sm:text-base font-black text-white tracking-tight mt-0.5 truncate">
                {zoneBanner.name}
              </div>
              <div className="text-[10px] font-mono text-zinc-300 mt-0.5 flex items-center justify-center gap-2 flex-wrap">
                <span className="text-cyan-300">{zoneBanner.altitude}</span>
                <span className="text-zinc-600">•</span>
                <span className="text-amber-200">{zoneBanner.weatherText}</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* World Climate System, Real-Time Clock & Kanto Meteorological Station Popover */}
        {showWeatherPopover && (
          <div className="absolute top-9 left-1/2 -translate-x-1/2 z-40 w-80 sm:w-96 max-h-[82%] overflow-y-auto bg-zinc-950/98 border border-zinc-700 rounded-xl p-3 shadow-2xl text-xs animate-fade-in space-y-2.5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-lg">{weatherInfo.icon}</span>
                <div>
                  <h4 className="font-extrabold text-zinc-100 text-xs flex items-center gap-1.5">
                    <span>{weatherInfo.name}</span>
                    <span className={`px-1.5 py-0.2 rounded text-[9px] border ${timeInfo.badgeClass}`}>
                      {timeInfo.icon} {timeInfo.name} ({liveClock})
                    </span>
                  </h4>
                  <span className="text-[10px] text-zinc-400">
                    🔒 Clima Natural • Próxima frente atmosférica em {Math.floor((state.weatherTimer ?? 120) / 60)}m {(state.weatherTimer ?? 120) % 60}s
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowWeatherPopover(false)}
                className="text-zinc-400 hover:text-white px-1.5 py-0.5 rounded bg-zinc-900 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Live Atmospheric Telemetry (Temperature, Humidity, Wind, Pressure & Fauna Ecology) */}
            <div className="grid grid-cols-4 gap-1.5 text-center">
              <div className="p-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800">
                <div className="text-[8px] uppercase font-bold text-zinc-500">Temp.</div>
                <div className="text-xs font-mono font-black text-amber-300">{telemetry.temperatureC}°C</div>
              </div>
              <div className="p-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800">
                <div className="text-[8px] uppercase font-bold text-zinc-500">Umidade</div>
                <div className="text-xs font-mono font-black text-cyan-300">{telemetry.humidityPct}%</div>
              </div>
              <div className="p-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800">
                <div className="text-[8px] uppercase font-bold text-zinc-500">Vento</div>
                <div className="text-xs font-mono font-black text-emerald-300">{telemetry.windKmh} km/h</div>
              </div>
              <div className="p-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800">
                <div className="text-[8px] uppercase font-bold text-zinc-500">Pressão</div>
                <div className="text-xs font-mono font-black text-indigo-300">{telemetry.pressureHpa}</div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800 text-[10px]">
              <span className="text-zinc-300 truncate">{telemetry.trendLabel}</span>
              <span className="text-cyan-300 font-bold shrink-0">{telemetry.ecologyIcon} {telemetry.ecologyLabel}</span>
            </div>

            {/* Real-Time Clock & Read-Only Solar Cycle Schedule (Strictly Locked to System Clock) */}
            <div className="p-2.5 rounded-lg bg-zinc-900/90 border border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                  🕒 Ciclo Solar Oficial (Horário Real)
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/50 text-emerald-300 font-bold">
                  🔒 Sincronizado ({liveClock})
                </span>
              </div>
              <p className="text-[10px] text-zinc-300 leading-snug">
                {timeInfo.description}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 pt-0.5">
                {(['dawn', 'day', 'dusk', 'night'] as TimeOfDay[]).map(period => {
                  const pInfo = TIME_OF_DAY_DB[period];
                  const isCurrent = timeInfo.id === period;
                  return (
                    <div
                      key={period}
                      className={`py-1.5 px-1.5 rounded-lg text-[9px] border flex flex-col items-center text-center select-none ${
                        isCurrent
                          ? 'bg-cyan-950/80 border-cyan-400 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.25)] font-extrabold'
                          : 'bg-zinc-950/80 border-zinc-800/80 text-zinc-500 font-bold opacity-75'
                      }`}
                    >
                      <span className="text-xs leading-none mb-0.5">{pInfo.icon}</span>
                      <span className="truncate max-w-full">{pInfo.shortName}</span>
                      <span className="font-mono text-[8px] opacity-80">{pInfo.hoursLabel}</span>
                      {isCurrent && (
                        <span className="mt-0.5 text-[7px] px-1 rounded bg-cyan-400/20 text-cyan-300 font-mono uppercase">
                          Ativo
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Regional Biome & Landmark Card */}
            <div className="p-2 rounded-lg bg-zinc-900/90 border border-zinc-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold text-amber-300">
                  {climateRegion.icon} {climateRegion.name}
                </span>
                <span className="text-[9px] font-mono text-zinc-400">{climateRegion.climateType}</span>
              </div>
              <p className="text-[10px] text-zinc-400 leading-snug">{climateRegion.description}</p>
              {currentRoute.landmarkName && (
                <div className="pt-1 mt-1 border-t border-zinc-800/80 text-[10px] text-cyan-200">
                  <b>🏛️ Marco Local ({currentRoute.cityHub}):</b> {currentRoute.landmarkName} —{' '}
                  <span className="text-zinc-400">{currentRoute.landmarkDesc}</span>
                </div>
              )}
            </div>

            {/* Weather Description & Elemental Modifiers */}
            <div className="space-y-1.5">
              <p className="text-[10px] text-zinc-300 leading-relaxed">{weatherInfo.description}</p>

              {weatherInfo.boostedTypes.length > 0 && (
                <div className="flex items-center flex-wrap gap-1">
                  <span className="text-[10px] font-bold text-emerald-400">▲ Clima (+50% Dano / +120% Spawn):</span>
                  {weatherInfo.boostedTypes.map(t => (
                    <span key={t} className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${getTypeColor(t)}`}>
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {timeInfo.boostedTypes.length > 0 && (
                <div className="flex items-center flex-wrap gap-1">
                  <span className="text-[10px] font-bold text-cyan-400">
                    ▲ {timeInfo.icon} {timeInfo.name} (+15% Dano / +85% Spawn):
                  </span>
                  {timeInfo.boostedTypes.map(t => (
                    <span key={t} className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${getTypeColor(t)}`}>
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {weatherInfo.weakenedTypes.length > 0 && (
                <div className="flex items-center flex-wrap gap-1">
                  <span className="text-[10px] font-bold text-rose-400">▼ Golpes -25%:</span>
                  {weatherInfo.weakenedTypes.map(t => (
                    <span key={t} className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${getTypeColor(t)}`}>
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Dynamic Route Climate Probabilities for current Time of Day (Read-only Forecast) */}
            <div className="border-t border-zinc-800 pt-2">
              <span className="text-[10px] font-bold text-zinc-400 block mb-1">
                Probabilidades Climáticas em {currentRoute.name} ({timeInfo.icon} {timeInfo.shortName}):
              </span>
              <div className="flex flex-wrap gap-1">
                {routeWeatherPool.map(entry => {
                  const w = getWeatherInfo(entry.weather, state.currentRoute, timeInfo.id);
                  const active = w.id === weatherInfo.id;
                  return (
                    <span
                      key={w.id}
                      className={`text-[9px] px-1.5 py-0.5 rounded border flex items-center gap-1 select-none ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      <span>{w.icon}</span>
                      <span>{w.name}</span>
                      <span className="opacity-70">({entry.weight}%)</span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Party Fainted Overlay (Shown when Auto-Heal is OFF and all Pokémon fainted) */}
        {allPartyFainted && state.healCooldown === 0 && (
          <div className="absolute inset-0 z-40 bg-zinc-950/90 flex flex-col items-center justify-center p-4 text-center animate-fade-in">
            <div className="bg-zinc-900 border-2 border-rose-500/80 rounded-2xl p-4 sm:p-5 max-w-sm w-full shadow-2xl flex flex-col items-center gap-3">
              <span className="text-3xl">🏥</span>
              <div>
                <h3 className="font-black text-sm sm:text-base text-white uppercase tracking-wider">
                  Todos os Pokémons Desmaiaram!
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Cure sua equipe no Centro Pokémon ou ative a <b>Auto-Cura</b> para recuperar automaticamente.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 w-full">
                <button
                  onClick={handleManualCenterHeal}
                  className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-extrabold text-xs shadow-lg cursor-pointer transition active:scale-95"
                >
                  🏥 Curar no Centro Pokémon
                </button>
                <button
                  onClick={toggleAutoHeal}
                  className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-lg cursor-pointer transition active:scale-95"
                >
                  🔄 Ativar Auto-Cura
                </button>
              </div>
            </div>
          </div>
        )}

        {/* REDESIGNED POKÉMON CENTER INTERIOR & NURSE JOY BIO-RESTORATION POD (Arena Mode; in World Mode the Trainer heals right at the 3D Pokémon Center!) */}
        {state.healCooldown > 0 && !isOverworldActive && (
          <PokemonCenterStation
            party={state.party}
            healCooldown={state.healCooldown}
            cityHub={currentRoute.cityHub}
            routeName={currentRoute.name}
            is3D={is3D}
            autoHealOn={autoHealOn}
            onToggleAutoHeal={toggleAutoHeal}
            onReplayHeal={() =>
              dispatch(prev => ({
                ...prev,
                healCooldown: Math.max(prev.healCooldown, 4),
                party: prev.party.map(restorePokemonFull)
              }))
            }
            onReturnToBattle={() =>
              dispatch(prev => ({
                ...prev,
                healCooldown: 0,
                party: prev.party.map(restorePokemonFull)
              }))
            }
          />
        )}

        {/* Floating Damage Numbers */}
        {floatingTexts.map(t => (
          <div
            key={t.id}
            className={`absolute font-extrabold text-sm sm:text-base animate-float-up pointer-events-none z-30 font-mono drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${t.color || 'text-red-400'}`}
            style={{ left: `${t.x}px`, top: `${t.y}px` }}
          >
            {t.text}
          </div>
        ))}

        {/* ENEMY SECTION (Top-Right Platform & Top-Left HUD — Also stays visible during High-Tension Capture Sequence!) */}
        {displayedEnemy && (
          <>
            {/* Enemy HUD Card (Top-Left - Broadcast Console Plate with 10-Segment HP Bar) */}
            <div className="absolute top-11 sm:top-3.5 left-2 sm:left-3.5 z-20 max-w-[158px] sm:max-w-[215px] md:max-w-[240px] w-full">
              <div className="hud-glass-panel border border-zinc-700/85 p-2 sm:p-2.5 rounded-xl relative overflow-hidden">
                {/* Top Broadcast Accent Strip */}
                <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-rose-500 via-amber-400 to-fuchsia-500 opacity-90" />

                {/* Active Trainer Duel Banner + Remaining PokéBall Roster */}
                {state.activeTrainerDuel && (
                  <div className="flex items-center justify-between gap-1.5 mb-1 pb-1 border-b border-zinc-800/90">
                    <span className="text-[9px] font-black uppercase tracking-wider text-amber-300 truncate">
                      ⚔️ {state.activeTrainerDuel.trainerName}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0" title="Pokémons restantes do Treinador">
                      {state.activeTrainerDuel.teamIds.map((_, idx) => {
                        const defeated = idx < state.activeTrainerDuel!.currentIndex;
                        const active = idx === state.activeTrainerDuel!.currentIndex;
                        return (
                          <span
                            key={idx}
                            className={`w-2.5 h-2.5 rounded-full border ${
                              defeated
                                ? 'bg-zinc-800 border-zinc-600 opacity-45'
                                : active
                                ? 'bg-rose-500 border-amber-300 animate-pulse'
                                : 'bg-red-600 border-white/80'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between mb-1.5 gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isSpeciesAlreadyCaught(state, displayedEnemy.pokemonId) && (
                      <img 
                        src="/sprites/items/poke-ball.png" 
                        alt="Caught" 
                        className="w-3.5 h-3.5 shrink-0 pixelated drop-shadow" 
                        title="Espécie já capturada!"
                      />
                    )}
                    <span className="font-extrabold text-[10px] sm:text-xs text-white tracking-tight truncate uppercase">
                      {displayedEnemy.name}
                    </span>
                    {displayedEnemy.isShiny && (
                      <span className="text-[10px] text-amber-300 shrink-0 drop-shadow-[0_0_6px_rgba(251,191,36,0.8)]">✨</span>
                    )}
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded bg-zinc-900/90 border border-zinc-700/80 text-amber-300 shrink-0 tabular-nums">
                    Lv.{displayedEnemy.level}
                  </span>
                </div>

                {/* Segmented Broadcast HP Bar */}
                <div className="w-full bg-zinc-950 h-2 sm:h-2.5 rounded-full overflow-hidden border border-zinc-800 shadow-inner mb-1.5 relative">
                  <div 
                    className={`h-full transition-all duration-300 ${
                      ((displayedEnemy.currentHp / displayedEnemy.maxHp) * 100) > 50 
                        ? 'bg-gradient-to-r from-emerald-600 to-emerald-400' 
                        : ((displayedEnemy.currentHp / displayedEnemy.maxHp) * 100) > 20 
                        ? 'bg-gradient-to-r from-amber-600 to-amber-400' 
                        : 'bg-gradient-to-r from-rose-700 to-rose-500'
                    }`}
                    style={{ width: `${Math.max(0, (displayedEnemy.currentHp / displayedEnemy.maxHp) * 100)}%` }}
                  />
                  <div className="absolute inset-0 hp-segments-overlay pointer-events-none" />
                </div>

                {/* HP numbers & Types */}
                <div className="flex justify-between items-center text-[8px] sm:text-[9px] font-mono text-zinc-300 tabular-nums">
                  <div className="flex items-center gap-1">
                    <span className="text-[8px] font-extrabold text-zinc-500">HP</span>
                    {(POKEMON_DB[displayedEnemy.pokemonId]?.types || []).map(t => (
                      <span key={t} className={`text-[7px] sm:text-[8px] px-1.5 py-0.2 rounded font-extrabold shadow-xs ${getTypeColor(t)}`}>
                        {t}
                      </span>
                    ))}
                  </div>
                  <span className="font-bold text-zinc-200">
                    {Math.floor(displayedEnemy.currentHp)} <span className="text-zinc-500">/</span> {displayedEnemy.maxHp}
                  </span>
                </div>

                {/* Enemy Ailment & Stat Stages Badges */}
                {enemy && (enemy.ailment || (enemy.statStages && (enemy.statStages.atk !== 0 || enemy.statStages.def !== 0))) && (
                  <div className="flex flex-wrap items-center gap-1 mt-1">
                    {enemy.ailment && (
                      <span className={`text-[8px] font-mono font-black px-1.5 py-0.2 rounded border ${AILMENT_BADGE_META[enemy.ailment].cls}`}>
                        {AILMENT_BADGE_META[enemy.ailment].icon} {AILMENT_BADGE_META[enemy.ailment].label}
                      </span>
                    )}
                    {enemy.statStages?.atk ? (
                      <span className={`text-[8px] font-mono font-bold px-1 rounded border ${enemy.statStages.atk > 0 ? 'bg-cyan-950/90 border-cyan-500 text-cyan-300' : 'bg-rose-950/90 border-rose-500 text-rose-300'}`}>
                        ATQ {enemy.statStages.atk > 0 ? `+${enemy.statStages.atk}` : enemy.statStages.atk}
                      </span>
                    ) : null}
                    {enemy.statStages?.def ? (
                      <span className={`text-[8px] font-mono font-bold px-1 rounded border ${enemy.statStages.def > 0 ? 'bg-emerald-950/90 border-emerald-500 text-emerald-300' : 'bg-orange-950/90 border-orange-500 text-orange-300'}`}>
                        DEF {enemy.statStages.def > 0 ? `+${enemy.statStages.def}` : enemy.statStages.def}
                      </span>
                    ) : null}
                  </div>
                )}

                {/* Live Tactical Effectiveness Advisor + Capture Filter Status on Enemy HUD */}
                {(() => {
                  const enemyTypes = POKEMON_DB[displayedEnemy.pokemonId]?.types || [];
                  const curMove = MOVES[currentSelectedMoveId] || MOVES['tackle'];
                  const curEff = enemyTypes.length > 0 ? getMultiplier(curMove.type, enemyTypes) : 1;
                  const bestAltMoveId = activeMoves.find(mId => {
                    const m = MOVES[mId];
                    return m && enemyTypes.length > 0 && getMultiplier(m.type, enemyTypes) >= 2 && mId !== currentSelectedMoveId;
                  });
                  const bestAltMove = bestAltMoveId ? MOVES[bestAltMoveId] : null;

                  if (curEff < 2 && bestAltMove && bestAltMoveId) {
                    return (
                      <button
                        onClick={() => handleUseMove(bestAltMoveId)}
                        className="mt-1.5 w-full py-0.5 px-1.5 rounded-md bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/80 text-amber-200 text-[9px] font-extrabold flex items-center justify-between transition cursor-pointer shadow-[0_0_10px_rgba(251,191,36,0.22)]"
                        title={`Trocar para ${bestAltMove.name} (Super Efetivo contra ${displayedEnemy.name}!)`}
                      >
                        <span className="truncate">💡 Dica: {bestAltMove.name} é 2x!</span>
                        <span className="underline ml-1 shrink-0">Trocar</span>
                      </button>
                    );
                  }
                  if (curEff >= 2) {
                    return (
                      <div className="mt-1.5 w-full py-0.5 px-1.5 rounded-md bg-emerald-950/85 border border-emerald-500/50 text-emerald-300 text-[8px] sm:text-[9px] font-extrabold flex items-center justify-between">
                        <span className="truncate">⚡ {curMove.name}: {curEff}x Super Efetivo</span>
                      </div>
                    );
                  }
                  return null;
                })()}

                {enemyCatchDecision && (
                  <button
                    onClick={() => setShowCatchModal(true)}
                    className={`mt-1.5 w-full py-0.5 px-1.5 rounded-md text-[8px] sm:text-[9px] font-extrabold flex items-center justify-between border transition cursor-pointer ${
                      enemyCatchDecision.shouldCatch
                        ? enemyCatchDecision.reason === 'shiny'
                          ? 'bg-purple-950/90 border-purple-500/60 text-purple-200'
                          : enemyCatchDecision.reason === 'uncaught'
                          ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-300'
                          : 'bg-blue-950/90 border-blue-500/60 text-blue-200'
                        : 'bg-zinc-900/90 border-zinc-700/80 text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Clique para ajustar o Filtro de Captura"
                  >
                    <span className="truncate">
                      {enemyCatchDecision.shouldCatch
                        ? enemyCatchDecision.reason === 'shiny'
                          ? '✨ Filtro: Capturar Shiny'
                          : enemyCatchDecision.reason === 'uncaught'
                          ? '🎯 Filtro: Capturar Novo'
                          : '📦 Filtro: Capturar Repetido'
                        : enemyCatchDecision.reason === 'duplicate_blocked'
                        ? '🚫 Repetido (Ignorado)'
                        : '⏸️ Filtro: Não Capturar'}
                    </span>
                    <span className="underline ml-1 opacity-80 shrink-0">Filtro</span>
                  </button>
                )}
              </div>
            </div>

            {/* Enemy Sprite, Ground Platform & High-Tension PokéBall Capture Choreography (Tracks 3D Pedestal in 3D Mode!) */}
            <div
              className={
                is3D
                  ? 'absolute flex flex-col items-center pointer-events-auto'
                  : isFullscreen
                  ? 'absolute top-[18%] right-3 sm:top-[18%] sm:right-[18%] lg:right-[24%] z-10 flex flex-col items-center scale-105 sm:scale-125 lg:scale-135 origin-bottom'
                  : 'absolute top-9 right-4 sm:top-8 sm:right-12 md:right-20 z-10 flex flex-col items-center'
              }
              style={
                is3D
                  ? {
                      left: 'var(--e3d-x, 70%)',
                      top: 'var(--e3d-y, 34%)',
                      transform: 'translate(-50%, -84%) scale(var(--e3d-scale, 1))',
                      zIndex: 'var(--e3d-z, 12)' as any
                    }
                  : undefined
              }
            >
              <div 
                className={`relative ${
                  isFullscreen ? 'w-26 h-26 sm:w-32 sm:h-32 md:w-40 md:h-40' : 'w-22 h-22 sm:w-28 sm:h-28 md:w-32 md:h-32'
                } flex items-end justify-center transition-transform touch-manipulation cursor-pointer select-none ${
                  isTurnOnCooldown ? 'cursor-not-allowed opacity-90' : 'hover:scale-105 active:scale-95'
                }`}
                onClick={handleEnemyClick}
                title={
                  isTurnOnCooldown
                    ? `Turno em recarga (${(remainingCooldownMs / 1000).toFixed(1)}s)`
                    : 'Clique para executar o ataque do turno!'
                }
              >
                {/* Platform Base */}
                <RenderBattlePlatform routeNumber={state.currentRoute} isBack={false} is3D={is3D} is3D2={is3D2} />

                {/* Shiny Pokémon Soft Golden Aura */}
                {displayedEnemy.isShiny && state.settings.shinyAura !== false && !captureSeq && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-15">
                    <div
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-full opacity-60 blur-md"
                      style={{ background: 'radial-gradient(circle, rgba(251,191,36,0.35) 0%, rgba(251,191,36,0.08) 55%, transparent 75%)' }}
                    />
                    <span className="absolute -top-1 -right-1 text-sm animate-shiny-sparkle select-none">✨</span>
                    <span className="absolute -bottom-1 -left-1 text-xs animate-shiny-sparkle select-none" style={{ animationDelay: '0.8s' }}>⭐</span>
                    <span className="absolute top-1/2 -left-2 text-xs animate-shiny-sparkle select-none" style={{ animationDelay: '1.4s' }}>✨</span>
                  </div>
                )}

                {/* Laser Absorption Beam during captureSeq.stage === 'absorb' */}
                {captureSeq?.stage === 'absorb' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div
                      className={`w-16 h-16 sm:w-20 sm:h-20 border-4 animate-ping ${
                        captureSeq.ballUsed === 'masterBall' ? 'border-purple-400 bg-purple-500/45' : 'border-rose-400 bg-rose-500/45'
                      }`}
                    />
                  </div>
                )}

                {/* 360° Volumetric 3D Enemy Pokémon Rig (Dynamically turns Front/Back & Left/Right to face Player from any 360° camera angle!) */}
                <div
                  className="w-full h-full flex items-end justify-center pointer-events-none z-10 relative"
                  style={
                    is3D
                      ? {
                          transformStyle: 'preserve-3d',
                          transform:
                            'perspective(520px) rotateY(var(--e3d-rot-y, 0deg)) scaleX(var(--e3d-flip-x, 1))'
                        }
                      : undefined
                  }
                >
                  {/* Gen-5 Ground Shadow Reflection in 2D Mode Only */}
                  {!is3D && !captureSeq && displayedEnemy.currentHp > 0 && (
                    <img
                      src={getSpriteUrl(displayedEnemy.pokemonId, displayedEnemy.isShiny, false, false)}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-contain pixelated pointer-events-none brightness-0 opacity-30"
                      style={{
                        transformOrigin: 'bottom center',
                        transform: `translateY(5px) scale(${opponentScale}) scaleY(-0.28) skewX(-18deg)`,
                        imageRendering: 'pixelated'
                      }}
                      onError={e => handleSpriteError(e.currentTarget, displayedEnemy.pokemonId, displayedEnemy.isShiny, false, false)}
                    />
                  )}

                  {!is3D2 && (
                    <motion.img
                      key={`enemy-${displayedEnemy.pokemonId}-${displayedEnemy.isShiny}-${is3D ? '3d' : '2d'}-${is3D && orient3D.enemyShowBack ? 'back' : 'front'}`}
                      src={getSpriteUrl(
                        displayedEnemy.pokemonId,
                        displayedEnemy.isShiny,
                        is3D ? orient3D.enemyShowBack : false,
                        is3D
                      )}
                      alt={displayedEnemy.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-contain pointer-events-none z-10 transition-filter duration-100 ${
                        is3D ? 'sprite-3d-rim' : 'pixelated pixel-sprite-outline'
                      } ${
                        captureSeq?.stage === 'absorb'
                          ? 'brightness-200 sepia saturate-200 hue-rotate-[-45deg] drop-shadow-[0_0_22px_rgba(244,63,94,1)]'
                          : enemyFlash
                          ? 'brightness-175 saturate-150 drop-shadow-[0_0_16px_rgba(255,255,255,0.95)]'
                          : ''
                      }`}
                      draggable={false}
                      onError={e => handleSpriteError(
                        e.currentTarget,
                        displayedEnemy.pokemonId,
                        displayedEnemy.isShiny,
                        is3D ? orient3D.enemyShowBack : false,
                        is3D
                      )}
                      animate={
                        captureSeq
                          ? captureSeq.stage === 'throw'
                            ? { y: 0, scale: opponentScale, opacity: 1, rotate: 0 }
                            : captureSeq.stage === 'absorb'
                            ? { y: -22, scale: 0.05, opacity: 0, rotate: 180 }
                            : captureSeq.stage === 'escaped'
                            ? {
                                y: [10, -8, 0],
                                scale: [0.1, opponentScale * 1.15, opponentScale],
                                opacity: 1,
                                rotate: 0
                              }
                            : { y: 0, scale: 0, opacity: 0, rotate: 0 }
                          : displayedEnemy.currentHp <= 0
                          ? { y: 90, opacity: 0 }
                          : animState === 'hit'
                          ? { x: [0, -18, 0], y: [0, 8, 0], scale: opponentScale, opacity: 1 }
                          : enemyFlash
                          ? { x: [0, -8, 8, -8, 8, 0], scale: opponentScale, y: 0, opacity: 1 }
                          : { y: [0, -4, 0], scale: opponentScale, opacity: 1 }
                      }
                      initial={{ scale: opponentScale, y: 0, opacity: 1 }}
                      transition={{
                        duration:
                          captureSeq?.stage === 'absorb'
                            ? 0.32
                            : captureSeq?.stage === 'escaped'
                            ? 0.35
                            : 0.25
                      }}
                      style={{
                        transformOrigin: 'bottom center',
                        imageRendering: is3D ? 'auto' : 'pixelated',
                        filter:
                          captureSeq?.stage === 'absorb' || enemyFlash
                            ? undefined
                            : `brightness(${opponentBrightness})`
                      }}
                    />
                  )}
                </div>

                {/* Attack Slash & Hit Impact Flash */}
                {enemyFlash && !captureSeq && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-25">
                    <div className="w-16 h-1 sm:w-20 bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_12px_#ffffff] animate-slash" />
                  </div>
                )}

                {/* HIGH-TENSION POKÉBALL CAPTURE CHOREOGRAPHY OVERLAY (Throw -> Absorb -> Bounce -> 1-2-3 Shakes -> Click/Gotcha or Break Free!) */}
                {captureSeq && (
                  <div className="absolute inset-0 flex flex-col items-center justify-end pb-2 pointer-events-none z-30">
                    {/* Live Tension Meter & Status Banner Above the PokéBall */}
                    <div className="mb-1.5 flex flex-col items-center">
                      {(captureSeq.stage === 'bounce' ||
                        captureSeq.stage === 'shake' ||
                        captureSeq.stage === 'pause') && (
                        <div className="px-2 py-0.5 rounded-full bg-zinc-950/95 border border-amber-400/80 shadow-[0_0_15px_rgba(251,191,36,0.5)] flex items-center gap-1.5">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3].map(idx => (
                              <span
                                key={idx}
                                className={`w-2 h-2 rounded-full transition-all duration-150 ${
                                  captureSeq.currentShake >= idx
                                    ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24] scale-125'
                                    : 'bg-zinc-700'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[9px] font-mono font-extrabold text-amber-300 uppercase">
                            {captureSeq.currentShake === 0
                              ? 'Capturando...'
                              : `${captureSeq.currentShake}º Giro...`}
                          </span>
                        </div>
                      )}

                      {(captureSeq.stage === 'locked' || captureSeq.stage === 'caught') && (
                        <div className="px-2.5 py-0.5 rounded-full bg-emerald-950/95 border-2 border-amber-400 text-amber-300 font-black text-[10px] shadow-[0_0_20px_rgba(16,185,129,0.85)] animate-bounce whitespace-nowrap">
                          ★ GOTCHA! CAPTURADO! ★
                        </div>
                      )}

                      {captureSeq.stage === 'escaped' && (
                        <div className="px-2.5 py-0.5 rounded-full bg-rose-950/95 border-2 border-rose-500 text-rose-200 font-black text-[10px] shadow-[0_0_20px_rgba(244,63,94,0.85)] whitespace-nowrap">
                          💥 ESCAPOU NO {captureSeq.totalShakes}º GIRO!
                        </div>
                      )}
                    </div>

                    {/* Lock-In Golden Stars Burst (When 3rd Shake Locks!) */}
                    {(captureSeq.stage === 'locked' || captureSeq.stage === 'caught') && (
                      <div className="relative flex items-center justify-center">
                        <span className="absolute -top-7 -left-6 text-amber-300 text-sm animate-bounce drop-shadow-[0_0_8px_#fbbf24]">
                          ★
                        </span>
                        <span className="absolute -top-9 text-yellow-200 text-base animate-bounce drop-shadow-[0_0_10px_#fef08a]">
                          ✨
                        </span>
                        <span className="absolute -top-7 -right-6 text-amber-300 text-sm animate-bounce drop-shadow-[0_0_8px_#fbbf24]">
                          ★
                        </span>
                      </div>
                    )}

                    {/* Break-Free Crisp Pixel Explosion Flash */}
                    {captureSeq.stage === 'escaped' && (
                      <div className="w-14 h-14 border-4 border-white bg-white/75 animate-ping absolute" />
                    )}

                    {/* Animated PokéBall Sprite with Authentic Throw, Bounce, 1-2-3 Tilt & Lock-In */}
                    {captureSeq.stage !== 'escaped' && (
                      <motion.div
                        key={`ball-${captureSeq.id}-${captureSeq.stage}-${captureSeq.currentShake}`}
                        className="relative flex items-center justify-center"
                        initial={
                          captureSeq.stage === 'throw'
                            ? { x: -165, y: 85, scale: 0.55, rotate: -360 }
                            : captureSeq.stage === 'absorb'
                            ? { x: 0, y: -26, scale: 1.2, rotate: 0 }
                            : captureSeq.stage === 'bounce'
                            ? { x: 0, y: -26, scale: 1.0, rotate: 0 }
                            : { x: 0, y: 0, scale: 1.0, rotate: 0 }
                        }
                        animate={
                          captureSeq.stage === 'throw'
                            ? { x: 0, y: -26, scale: 1.1, rotate: 360 }
                            : captureSeq.stage === 'absorb'
                            ? { x: 0, y: -26, scale: [1.25, 1.05], rotate: [0, -12, 12, 0] }
                            : captureSeq.stage === 'bounce'
                            ? { x: 0, y: [-26, 0, -14, 0, -6, 0], scale: 1.0, rotate: 0 }
                            : captureSeq.stage === 'shake'
                            ? {
                                x:
                                  captureSeq.currentShake % 2 === 1
                                    ? [0, -8, 4, 0]
                                    : [0, 8, -4, 0],
                                rotate:
                                  captureSeq.currentShake % 2 === 1
                                    ? [0, -32, 12, 0]
                                    : [0, 32, -12, 0],
                                y: 0,
                                scale: [1.0, 1.08, 1.0]
                              }
                            : captureSeq.stage === 'locked' || captureSeq.stage === 'caught'
                            ? { x: 0, y: 0, scale: [1.12, 0.96, 1.0], rotate: 0 }
                            : { x: 0, y: 0, scale: 1.0, rotate: 0 }
                        }
                        transition={{
                          duration:
                            captureSeq.stage === 'throw'
                              ? 0.28
                              : captureSeq.stage === 'bounce'
                              ? 0.38
                              : captureSeq.stage === 'shake'
                              ? 0.26
                              : 0.22,
                          ease: 'easeInOut'
                        }}
                      >
                        {/* Crisp Pixel Tension LED Center Pulse during Shakes */}
                        {(captureSeq.stage === 'shake' || captureSeq.stage === 'pause') && (
                          <div className="absolute w-3 h-3 border border-white bg-rose-500 animate-ping z-20" />
                        )}
                        <img
                          src={getBallSpriteUrl(captureSeq.ballUsed)}
                          alt={captureSeq.ballUsed}
                          className={`w-9 h-9 sm:w-11 sm:h-11 pixelated select-none transition-all ${
                            captureSeq.stage === 'locked' || captureSeq.stage === 'caught'
                              ? 'brightness-75 contrast-125 drop-shadow-[0_0_14px_rgba(251,191,36,0.95)]'
                              : 'drop-shadow-[0_6px_10px_rgba(0,0,0,0.85)]'
                          }`}
                        />
                      </motion.div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Authentic Rotating Pokémon RPG Encounter Transitions & Building Door Fade */}
        {encounterTransition?.active && (
          <div className="absolute inset-0 z-50 pointer-events-none overflow-hidden">
            {/* Variant 1: Classic FireRed Horizontal Venetian Blinds */}
            {encounterTransition.variant === 'blinds' && (
              <div className="w-full h-full flex flex-col">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ x: idx % 2 === 0 ? '-100%' : '100%' }}
                    animate={{ x: ['0%', '0%', idx % 2 === 0 ? '100%' : '-100%'] }}
                    transition={{ duration: 0.56, times: [0, 0.45, 1], ease: 'easeInOut' }}
                    className="flex-1 bg-zinc-950 border-y border-white/10"
                  />
                ))}
              </div>
            )}

            {/* Variant 2: Expanding PokéBall Iris Wipe */}
            {encounterTransition.variant === 'iris' && (
              <motion.div
                initial={{ scale: 0, opacity: 0.95 }}
                animate={{ scale: [0, 2.6, 0], opacity: [0.95, 1, 0] }}
                transition={{ duration: 0.56, ease: 'easeInOut' }}
                className="w-full h-full flex items-center justify-center"
              >
                <div className="w-96 h-96 rounded-full bg-zinc-950 border-[14px] border-red-600 shadow-[0_0_80px_rgba(239,68,68,0.85)]" />
              </motion.div>
            )}

            {/* Variant 3: Gen 3 Double-Flash + Vertical Curtain Split */}
            {encounterTransition.variant === 'curtain' && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.9, 0, 0.95, 0] }}
                  transition={{ duration: 0.32 }}
                  className="absolute inset-0 bg-white"
                />
                <motion.div
                  initial={{ y: '-100%' }}
                  animate={{ y: ['-100%', '0%', '-100%'] }}
                  transition={{ duration: 0.55, ease: 'easeInOut' }}
                  className="absolute inset-x-0 top-0 h-1/2 bg-zinc-950 border-b-2 border-cyan-400"
                />
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: ['100%', '0%', '100%'] }}
                  transition={{ duration: 0.55, ease: 'easeInOut' }}
                  className="absolute inset-x-0 bottom-0 h-1/2 bg-zinc-950 border-t-2 border-cyan-400"
                />
              </>
            )}

            {/* Variant 4: Diagonal Diamond Wipe */}
            {encounterTransition.variant === 'diamond' && (
              <motion.div
                initial={{ scale: 0, rotate: 45, opacity: 1 }}
                animate={{ scale: [0, 2.8, 0], rotate: 45, opacity: [1, 1, 0] }}
                transition={{ duration: 0.56, ease: 'easeInOut' }}
                className="w-full h-full bg-zinc-950 border-4 border-emerald-400"
              />
            )}

            {/* Variant 5: Gym / Boss / Shiny Dramatic Golden-Crimson Flash */}
            {encounterTransition.variant === 'boss' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.95, 0.2, 1, 0] }}
                transition={{ duration: 0.56 }}
                className="w-full h-full bg-gradient-to-br from-amber-300 via-white to-rose-500"
              />
            )}
          </div>
        )}
        {doorFade && (
          <div className="absolute inset-0 z-50 pointer-events-none bg-black/85 transition-opacity duration-200" />
        )}

        {/* Living Overworld Explorer HUD Bar (Shown while Trainer & Partner Pokémon are walking outdoors in Kanto!) */}
        {isOverworldActive && !isInteriorActive && (
          <div className="absolute bottom-11 left-1/2 -translate-x-1/2 z-25 pointer-events-auto max-w-[94%] w-fit">
            <div className="hud-glass-panel border border-emerald-500/45 rounded-2xl px-3 py-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.75)] flex flex-wrap items-center justify-center gap-2 text-[10px] sm:text-xs">
              <div className="flex flex-col min-w-[155px] sm:min-w-[205px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-emerald-200 truncate">
                    {state.healCooldown > 0
                      ? `🏥 Curando no Centro Pokémon (${state.healCooldown}s)...`
                      : overworldStatus.text}
                  </span>
                  <span className="font-mono text-[9px] text-amber-300 font-bold shrink-0">
                    {routeKills}/{killsRequired}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800 mt-1">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 via-lime-400 to-amber-300 transition-all duration-150"
                    style={{ width: `${state.healCooldown > 0 ? 100 : overworldStatus.charge}%` }}
                  />
                </div>
              </div>

              <button
                onClick={toggleAutoWalkOverworld}
                className={`px-2 py-1 rounded-lg border text-[10px] font-extrabold transition cursor-pointer active:scale-95 whitespace-nowrap ${
                  autoWalkOverworld
                    ? 'bg-emerald-600/30 border-emerald-400/70 text-emerald-200 hover:bg-emerald-600/45'
                    : 'bg-amber-600/30 border-amber-400/70 text-amber-200 hover:bg-amber-600/45'
                }`}
                title="Alternar caminhada automática vs controle manual (WASD / Setas / Clique no mapa)"
              >
                {autoWalkOverworld ? '🚶 Auto ON' : '🎮 Manual'}
              </button>

              <button
                onClick={toggleBicycle}
                className={`px-2 py-1 rounded-lg border text-[10px] font-extrabold transition cursor-pointer active:scale-95 whitespace-nowrap ${
                  bikeActive
                    ? 'bg-sky-500/35 border-sky-400/80 text-sky-100 shadow-xs'
                    : 'bg-zinc-900/85 border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-800'
                }`}
                title="Montar/Descer da Bicicleta de Kanto (+48% velocidade • Tecla C)"
              >
                🚲 {bikeActive ? 'Bike ON' : 'Bike'}
              </button>

              <button
                onClick={() => enterInterior('pokecenter', false)}
                className="px-2 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-900/90 border border-rose-500/60 text-rose-200 text-[10px] font-extrabold transition cursor-pointer active:scale-95 whitespace-nowrap"
                title="Entrar no Centro Pokémon 3D para curar com a Enfermeira Joy & Chansey"
              >
                🏥 Centro
              </button>

              <button
                onClick={() => enterInterior('pokemart', false)}
                className="px-2 py-1 rounded-lg bg-sky-950/80 hover:bg-sky-900/90 border border-sky-500/60 text-sky-200 text-[10px] font-extrabold transition cursor-pointer active:scale-95 whitespace-nowrap"
                title="Entrar na Loja PokéMart 3D"
              >
                🛒 Loja
              </button>

              <button
                onClick={() => handleOverworldTriggerEncounter()}
                disabled={state.healCooldown > 0}
                className="px-2 py-1 rounded-lg bg-rose-600/35 hover:bg-rose-600/55 border border-rose-400/70 text-rose-100 text-[10px] font-extrabold transition cursor-pointer active:scale-95 disabled:opacity-40 whitespace-nowrap"
                title="Iniciar batalha selvagem imediatamente na rota atual"
              >
                ⚔️ Batalhar Já
              </button>

              <span className="hidden xl:inline text-[9px] font-mono text-zinc-400 select-none">
                WASD · C Bike · Clique NPCs/Parceiro
              </span>
            </div>
          </div>
        )}

        {/* Classic Pokémon RPG NPC & Lab Interactive Dialogue Box */}
        {isOverworldActive && activeNpcDialogue && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-35 w-[92%] max-w-lg pointer-events-auto animate-fade-in">
            <div className="bg-zinc-950/95 border-2 border-amber-400/75 rounded-2xl p-3.5 shadow-[0_18px_48px_rgba(0,0,0,0.92)] backdrop-blur-md">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xl leading-none">{activeNpcDialogue.icon}</span>
                  <span className="font-black text-xs sm:text-sm uppercase tracking-wider text-amber-300">
                    {activeNpcDialogue.speaker}
                  </span>
                </div>
                <button
                  onClick={() => setActiveNpcDialogue(null)}
                  className="text-zinc-400 hover:text-white text-xs px-1.5 py-0.5 rounded bg-zinc-900 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs sm:text-sm text-zinc-100 leading-relaxed mb-3">
                “{activeNpcDialogue.text}”
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {activeNpcDialogue.canClaimGift && (
                  <button
                    onClick={() => {
                      playLevelUpSound();
                      setClaimedGiftZones(prev => [...prev, state.currentRoute]);
                      dispatch(prev => ({
                        ...prev,
                        inventory: {
                          ...prev.inventory,
                          pokeBall: prev.inventory.pokeBall + 2,
                          pokeDollars: prev.inventory.pokeDollars + 150
                        },
                        logs: [
                          `🎁 Kit de Pesquisa recebido de ${activeNpcDialogue.speaker}: +2 PokéBolas e +₽150!`,
                          ...prev.logs
                        ].slice(0, 50)
                      }));
                      onShowToast('🎁 Kit de Pesquisa recebido: +2 PokéBolas e +₽150!', 'success');
                      setActiveNpcDialogue(null);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs cursor-pointer transition active:scale-95 shadow"
                  >
                    🎁 Receber Kit de Pesquisa (+2 PokéBolas & ₽150)
                  </button>
                )}
                {activeNpcDialogue.challengePokemonId && (
                  <button
                    onClick={() => {
                      const targetId = activeNpcDialogue.challengePokemonId!;
                      const challenger = activeNpcDialogue.speaker;
                      const poolIds = (currentRoute.encounterPool || []).map(e => e.pokemonId);
                      const partnerId = poolIds.find(id => id !== targetId) || targetId;
                      const teamIds =
                        activeNpcDialogue.role === 'gym_leader' && poolIds.length >= 2
                          ? [poolIds[0], partnerId, targetId]
                          : [partnerId, targetId];
                      const reward =
                        activeNpcDialogue.role === 'gym_leader'
                          ? 250 + state.currentRoute * 45
                          : 90 + state.currentRoute * 25;
                      setActiveNpcDialogue(null);
                      setEncounterTransition({ active: true, variant: 'boss' });
                      setTimeout(() => {
                        dispatch(prev => spawnTrainerDuel(prev, challenger, teamIds, reward));
                      }, 240);
                      setTimeout(() => setEncounterTransition(null), 580);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-extrabold text-xs cursor-pointer transition active:scale-95 shadow"
                  >
                    ⚔️ Aceitar Desafio!
                  </button>
                )}
                <button
                  onClick={() => setActiveNpcDialogue(null)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs cursor-pointer transition"
                >
                  {activeNpcDialogue.challengePokemonId ? '👋 Agora Não' : 'Continuar'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PLAYER SECTION (Bottom-Left Platform & Bottom-Right HUD) */}
        {player && (
          <>
            {/* Player Sprite & Ground Platform (Hidden during 3D Overworld Walk since your 3D GLB Partner walks right behind your Trainer!) */}
            {!isOverworldActive && (
            <div
              className={
                is3D
                  ? 'absolute flex flex-col items-center pointer-events-none'
                  : isFullscreen
                  ? 'absolute bottom-[36%] sm:bottom-[26%] md:bottom-[22%] left-3 sm:left-[16%] lg:left-[22%] z-10 flex flex-col items-center scale-105 sm:scale-125 lg:scale-135 origin-bottom pointer-events-none'
                  : 'absolute bottom-2 left-4 sm:bottom-4 sm:left-12 md:left-20 z-10 flex flex-col items-center pointer-events-none'
              }
              style={
                is3D
                  ? {
                      left: 'var(--p3d-x, 28%)',
                      top: 'var(--p3d-y, 74%)',
                      transform: 'translate(-50%, -84%) scale(var(--p3d-scale, 1))',
                      zIndex: 'var(--p3d-z, 14)' as any
                    }
                  : undefined
              }
            >
              <div className={`relative ${
                isFullscreen ? 'w-26 h-26 sm:w-32 sm:h-32 md:w-40 md:h-40' : 'w-22 h-22 sm:w-28 sm:h-28 md:w-36 md:h-36'
              } flex items-end justify-center pointer-events-none`}>
                {/* Platform Base */}
                <RenderBattlePlatform routeNumber={state.currentRoute} isBack={true} is3D={is3D} is3D2={is3D2} />

                {/* Shiny Pokémon Soft Golden Aura (Player) */}
                {player.isShiny && state.settings.shinyAura !== false && player.currentHp > 0 && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-15">
                    <div
                      className="w-24 h-24 sm:w-32 sm:h-32 rounded-full opacity-60 blur-md"
                      style={{ background: 'radial-gradient(circle, rgba(251,191,36,0.35) 0%, rgba(251,191,36,0.08) 55%, transparent 75%)' }}
                    />
                    <span className="absolute -top-1 -right-1 text-sm animate-shiny-sparkle select-none">✨</span>
                    <span className="absolute -bottom-1 -left-1 text-xs animate-shiny-sparkle select-none" style={{ animationDelay: '0.8s' }}>⭐</span>
                    <span className="absolute top-1/2 -left-2 text-xs animate-shiny-sparkle select-none" style={{ animationDelay: '1.4s' }}>✨</span>
                  </div>
                )}

                {/* 360° Volumetric 3D Player Pokémon Rig (Dynamically turns Back/Front & Left/Right to face Enemy from any 360° camera angle!) */}
                <div
                  className="w-full h-full flex items-end justify-center pointer-events-none z-10 relative"
                  style={
                    is3D
                      ? {
                          transformStyle: 'preserve-3d',
                          transform:
                            'perspective(520px) rotateY(var(--p3d-rot-y, 0deg)) scaleX(var(--p3d-flip-x, 1))'
                        }
                      : undefined
                  }
                >
                  {/* Gen-5 Ground Shadow Reflection in 2D Mode Only */}
                  {!is3D && player.currentHp > 0 && (
                    <img
                      src={getSpriteUrl(player.pokemonId, player.isShiny, true, false)}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-contain pixelated pointer-events-none brightness-0 opacity-30"
                      style={{
                        transformOrigin: 'bottom center',
                        transform: `translateY(6px) scale(${playerScale}) scaleY(-0.28) skewX(18deg)`,
                        imageRendering: 'pixelated'
                      }}
                      onError={e => handleSpriteError(e.currentTarget, player.pokemonId, player.isShiny, true, false)}
                    />
                  )}

                  {!is3D2 && (
                    <motion.img
                      key={`player-${player.pokemonId}-${player.isShiny}-${is3D ? '3d' : '2d'}-${is3D ? (orient3D.playerShowBack ? 'back' : 'front') : 'back'}`}
                      src={getSpriteUrl(
                        player.pokemonId,
                        player.isShiny,
                        is3D ? orient3D.playerShowBack : true,
                        is3D
                      )}
                      alt={player.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-contain z-10 transition-filter duration-100 ${
                        is3D ? 'sprite-3d-rim' : 'pixelated pixel-sprite-outline'
                      } ${
                        playerFlash
                          ? 'brightness-175 saturate-150 drop-shadow-[0_0_16px_rgba(248,113,113,0.95)]'
                          : ''
                      }`}
                      draggable={false}
                      onError={e => handleSpriteError(
                        e.currentTarget,
                        player.pokemonId,
                        player.isShiny,
                        is3D ? orient3D.playerShowBack : true,
                        is3D
                      )}
                      animate={
                        player.currentHp <= 0
                          ? { y: 90, opacity: 0 }
                          : animState === 'attack'
                          ? { x: [0, 18, 0], y: [0, -8, 0], scale: playerScale, opacity: 1 }
                          : playerFlash
                          ? { x: [0, -8, 8, -8, 8, 0], scale: playerScale, y: 0, opacity: 1 }
                          : { y: [0, -3, 0], scale: playerScale, opacity: 1 }
                      }
                      initial={{ scale: playerScale, y: 0, opacity: 1 }}
                      transition={{
                        y: {
                          duration:
                            player.currentHp <= 0 ? 0.5 : animState === 'attack' ? 0.25 : 2.4,
                          repeat: player.currentHp <= 0 || animState === 'attack' ? 0 : Infinity,
                          ease: player.currentHp <= 0 ? 'easeIn' : 'easeInOut'
                        },
                        x: { duration: 0.28 },
                        opacity: { duration: player.currentHp <= 0 ? 0.4 : 0.2 }
                      }}
                      style={{
                        transformOrigin: 'bottom center',
                        imageRendering: is3D ? 'auto' : 'pixelated',
                        filter: playerFlash ? undefined : `brightness(${playerBrightness})`
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
            )}

            {/* Player HUD Card (Top-Right in Fullscreen 3D Mode, or Bottom-Right in 2D Mode & Classic Mode) */}
            <div
              className={
                isFullscreen && is3D
                  ? 'absolute top-11 sm:top-3.5 right-2 sm:right-3.5 z-20 max-w-[162px] sm:max-w-[220px] md:max-w-[245px] w-full'
                  : isFullscreen
                  ? 'absolute bottom-[36%] sm:bottom-[26%] md:bottom-3 right-2 sm:right-3.5 z-20 max-w-[155px] sm:max-w-[215px] md:max-w-[240px] w-full'
                  : 'absolute bottom-2 right-2 sm:bottom-3.5 sm:right-3.5 z-20 max-w-[158px] sm:max-w-[215px] md:max-w-[240px] w-full'
              }
            >
              <div className="hud-glass-panel border border-zinc-700/85 p-2 sm:p-2.5 rounded-xl relative overflow-hidden">
                {/* Top Broadcast Accent Strip */}
                <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-cyan-400 via-sky-500 to-emerald-400 opacity-90" />

                <div className="flex items-center justify-between mb-1.5 gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-extrabold text-[10px] sm:text-xs text-white tracking-tight truncate uppercase">
                      {player.name}
                    </span>
                    {player.isShiny && (
                      <span className="text-[10px] text-amber-300 shrink-0 drop-shadow-[0_0_6px_rgba(251,191,36,0.8)]">✨</span>
                    )}
                    {(player.prestigeLevel || 0) > 0 && (
                      <span className="text-[8px] font-mono font-black px-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                        ⭐{player.prestigeLevel}
                      </span>
                    )}
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded bg-zinc-900/90 border border-zinc-700/80 text-cyan-300 shrink-0 tabular-nums">
                    Lv.{player.level}
                  </span>
                </div>

                {/* Segmented Broadcast HP Bar */}
                <div className="w-full bg-zinc-950 h-2 sm:h-2.5 rounded-full overflow-hidden border border-zinc-800 shadow-inner mb-1.5 relative">
                  <div 
                    className={`h-full transition-all duration-300 ${
                      ((player.currentHp / player.maxHp) * 100) > 50 
                        ? 'bg-gradient-to-r from-emerald-600 to-emerald-400' 
                        : ((player.currentHp / player.maxHp) * 100) > 20 
                        ? 'bg-gradient-to-r from-amber-600 to-amber-400' 
                        : 'bg-gradient-to-r from-rose-700 to-rose-500'
                    }`}
                    style={{ width: `${Math.max(0, (player.currentHp / player.maxHp) * 100)}%` }}
                  />
                  <div className="absolute inset-0 hp-segments-overlay pointer-events-none" />
                </div>

                {/* HP numbers & Types */}
                <div className="flex justify-between items-center text-[8px] sm:text-[9px] font-mono text-zinc-300 mb-1.5 tabular-nums">
                  <div className="flex items-center gap-1">
                    <span className="text-[8px] font-extrabold text-zinc-500">HP</span>
                    {(POKEMON_DB[player.pokemonId]?.types || []).map(t => (
                      <span key={t} className={`text-[7px] sm:text-[8px] px-1.5 py-0.2 rounded font-extrabold shadow-xs ${getTypeColor(t)}`}>
                        {t}
                      </span>
                    ))}
                  </div>
                  <span className="font-bold text-zinc-200">
                    {Math.floor(player.currentHp)} <span className="text-zinc-500">/</span> {player.maxHp}
                  </span>
                </div>

                {/* EXP Bar */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[8px] font-mono font-extrabold text-cyan-400 shrink-0">EXP</span>
                  <div className="flex-1 bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-800 shadow-inner">
                    <div 
                      className="bg-gradient-to-r from-sky-500 to-cyan-300 h-full transition-all duration-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]"
                      style={{ width: `${Math.min(100, (player.xp / player.xpToNextLevel) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[8px] font-mono font-bold text-cyan-300 shrink-0 tabular-nums">
                    {Math.min(100, Math.floor((player.xp / Math.max(1, player.xpToNextLevel)) * 100))}%
                  </span>
                </div>

                {/* Player Ailment & Stat Stages Badges */}
                {(player.ailment || (player.statStages && (player.statStages.atk !== 0 || player.statStages.def !== 0))) && (
                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                    {player.ailment && (
                      <span className={`text-[8px] font-mono font-black px-1.5 py-0.2 rounded border ${AILMENT_BADGE_META[player.ailment].cls}`}>
                        {AILMENT_BADGE_META[player.ailment].icon} {AILMENT_BADGE_META[player.ailment].label}
                      </span>
                    )}
                    {player.statStages?.atk ? (
                      <span className={`text-[8px] font-mono font-bold px-1 rounded border ${player.statStages.atk > 0 ? 'bg-cyan-950/90 border-cyan-500 text-cyan-300' : 'bg-rose-950/90 border-rose-500 text-rose-300'}`}>
                        ATQ {player.statStages.atk > 0 ? `+${player.statStages.atk}` : player.statStages.atk}
                      </span>
                    ) : null}
                    {player.statStages?.def ? (
                      <span className={`text-[8px] font-mono font-bold px-1 rounded border ${player.statStages.def > 0 ? 'bg-emerald-950/90 border-emerald-500 text-emerald-300' : 'bg-orange-950/90 border-orange-500 text-orange-300'}`}>
                        DEF {player.statStages.def > 0 ? `+${player.statStages.def}` : player.statStages.def}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

      </div>

      {/* Unified Combat Command Dock (Floating Collapsible Bottom Dock in Fullscreen Pro Mode, or Below-Arena Panel in Classic Mode) */}
      <div
        className={
          isFullscreen
            ? 'absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 w-[96%] max-w-4xl flex flex-col items-center gap-1 pointer-events-none'
            : 'flex flex-col w-full gap-1.5 shrink-0'
        }
      >
        {/* Cinema / Zen Mode Collapse Toggle Tab + Compact Live Commentary Ticker */}
        {isFullscreen && (
          <div className="flex items-center justify-center gap-2 pointer-events-auto max-w-full px-2">
            <div className="hidden md:flex items-center px-3 py-1 rounded-full hud-glass-panel border border-zinc-800/90 max-w-md overflow-hidden">
              <span className="text-[9px] font-extrabold tracking-wide text-amber-300/95 truncate uppercase">
                {stadiumCommentary}
              </span>
            </div>
            <button
              onClick={() => {
                playButtonSound();
                setIsHudCollapsed(prev => !prev);
              }}
              className="px-3 py-1 rounded-full hud-glass-panel hover:bg-zinc-900 border border-zinc-700/90 text-zinc-100 text-[10px] font-extrabold tracking-wide shadow-xl flex items-center gap-1.5 cursor-pointer transition shrink-0"
              title={isHudCollapsed ? 'Mostrar Comandos de Batalha' : 'Ocultar Comandos para Modo Cinema 3D'}
            >
              <span>{isHudCollapsed ? '▴ Mostrar HUD' : '▾ Modo Cinema'}</span>
            </button>
          </div>
        )}

        {(!isFullscreen || !isHudCollapsed) && (
          <div className={`w-full flex flex-col gap-1.5 pointer-events-auto ${isFullscreen ? 'hud-dock-panel border border-zinc-700/80 p-2 sm:p-2.5 rounded-2xl' : ''}`}>
            {/* Authentic Classic RPG Live Battle Dialogue Box */}
            <div className="w-full bg-zinc-950/95 border-2 border-zinc-300/80 ring-1 ring-inset ring-zinc-600 rounded-lg px-3 py-2 shadow-lg flex items-center justify-between gap-2">
              <div className="font-mono text-[11px] sm:text-xs leading-snug min-w-0 flex-1">
                <p className="text-zinc-100 font-bold truncate">{battleNarrationLines[0]}</p>
                <p className="text-amber-300/95 font-semibold truncate">{battleNarrationLines[1]}</p>
              </div>
              <span className="text-rose-400 font-mono text-xs animate-bounce shrink-0 select-none">▼</span>
            </div>

            {/* Quick Controls Strip: Route Progress, Turn Cooldown Gauge, Quick Party Dropdown, Ball Selector Dropdown, Moves */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 bg-zinc-900/90 border border-zinc-800/90 p-1.5 sm:p-2 rounded-xl shadow-inner">
              
              {/* Left: Route Progress + Turn Cooldown ATB Bar */}
              <div className="flex items-center gap-2.5 w-full sm:w-auto flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] sm:text-xs font-bold text-zinc-400 whitespace-nowrap">
                    {currentRoute.type === 'gym' ? '👑 Ginásio:' : currentRoute.type === 'raid' ? '⚡ Raid:' : 'Meta:'}
                  </span>
                  <div className="w-14 sm:w-20 bg-zinc-950 h-2 rounded-full overflow-hidden border border-zinc-800">
                    <div 
                      className="bg-gradient-to-r from-red-500 to-amber-400 h-full transition-all duration-300"
                      style={{ width: `${routeProgressPercent}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-zinc-300 shrink-0 tabular-nums">
                    {routeKills}/{killsRequired}
                  </span>
                  {routeKills >= killsRequired && state.currentRoute < 32 && (
                    <button
                      onClick={() => {
                        playButtonSound();
                        const nextId = state.currentRoute + 1;
                        const newW = rollRouteWeather(nextId, timeInfo.id, state.currentWeather);
                        dispatch(prev => ({
                          ...prev,
                          currentRoute: nextId,
                          currentWeather: newW,
                          weatherTimer: getNextWeatherDurationSeconds(nextId),
                          enemy: null
                        }));
                        onShowToast(`📍 Avançou para ${ROUTES[nextId]?.name}!`, 'success');
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-extrabold flex items-center gap-0.5 shadow cursor-pointer shrink-0"
                      title={`Próxima Zona Desbloqueada: ${ROUTES[state.currentRoute + 1]?.name}`}
                    >
                      <span>Zona #{state.currentRoute + 1} ▶</span>
                    </button>
                  )}
                  <button
                    onClick={toggleAutoAdvanceRoute}
                    className={`px-2 py-0.5 rounded text-[9px] font-extrabold border transition flex items-center gap-0.5 cursor-pointer shrink-0 ${
                      autoAdvanceOn
                        ? 'bg-emerald-950/80 border-emerald-500/70 text-emerald-300'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                    title="Auto-Avançar Zona: Avança automaticamente para a próxima rota"
                  >
                    <span>🚀 Auto-Rota: {autoAdvanceOn ? 'ON' : 'OFF'}</span>
                  </button>

                  {/* 100% Caught Requirement Toggle */}
                  <button
                    onClick={toggleAutoAdvanceRequiresCaught}
                    className={`px-2 py-0.5 rounded text-[9px] font-extrabold border transition flex items-center gap-0.5 cursor-pointer shrink-0 ${
                      req100Caught
                        ? 'bg-amber-950/80 border-amber-500/70 text-amber-300 shadow-sm'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                    }`}
                    title={`Avançar apenas com 100% das capturas desta rota (${completionStats.caughtSpecies}/${completionStats.totalSpecies} capturados)`}
                  >
                    <span>🎯 100% Dex: {req100Caught ? `${completionStats.caughtSpecies}/${completionStats.totalSpecies}` : 'OFF'}</span>
                  </button>

                  {/* 100% Shiny Completionist Requirement Toggle */}
                  <button
                    onClick={toggleAutoAdvanceRequiresShiny}
                    className={`px-2 py-0.5 rounded text-[9px] font-extrabold border transition flex items-center gap-0.5 cursor-pointer shrink-0 ${
                      req100Shiny
                        ? 'bg-purple-950/80 border-fuchsia-400/80 text-fuchsia-300 shadow-sm'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                    }`}
                    title={`Meta Completionist: Avançar apenas quando tiver 100% dos Shinies da rota (${completionStats.shinySpecies}/${completionStats.totalSpecies} Shinies)`}
                  >
                    <span>✨ Shinies: {req100Shiny ? `${completionStats.shinySpecies}/${completionStats.totalSpecies}` : 'OFF'}</span>
                  </button>
                </div>

                {/* Live Turn-Based Strategy Cooldown Bar (1x / 5x / 10x) */}
                <div className="flex items-center gap-1.5 bg-zinc-950/90 border border-zinc-800 px-2 py-1 rounded-md">
                  <button
                    onClick={cycleSpeed}
                    className={`px-1.5 py-0.5 rounded border font-mono font-black text-[10px] transition cursor-pointer flex items-center gap-0.5 ${
                      gameSpeed === 3
                        ? 'bg-amber-950 border-amber-500/70 text-amber-300 hover:bg-amber-900 shadow-[0_0_8px_rgba(245,158,11,0.3)]'
                        : gameSpeed === 2
                        ? 'bg-emerald-950 border-emerald-500/60 text-emerald-300 hover:bg-emerald-900'
                        : 'bg-cyan-950 border-cyan-500/50 text-cyan-300 hover:bg-cyan-900'
                    }`}
                    title={
                      state.vipPass?.active
                        ? 'Clique para alternar velocidade (1x / 2x / 3x Turbo Campeão)'
                        : 'Clique para alternar velocidade (1x / 2x • 3x Turbo desbloqueia ao zerar Kanto)'
                    }
                  >
                    <span>{gameSpeed}x</span>
                    {gameSpeed === 3 && <span className="text-[9px]">👑</span>}
                  </button>
                  <div className="flex flex-col w-20 sm:w-26">
                    <div className="flex justify-between text-[9px] font-mono">
                      <span className={isTurnOnCooldown ? 'text-amber-300 font-bold' : 'text-emerald-400 font-bold'}>
                        {isTurnOnCooldown ? '⏳ Recarga' : '✅ Pronto'}
                      </span>
                      <span className="text-zinc-400 tabular-nums">
                        {isTurnOnCooldown ? `${(remainingCooldownMs / 1000).toFixed(1)}s` : '0.0s'}
                      </span>
                    </div>
                    <div className="w-full bg-zinc-900 h-1.5 rounded-full overflow-hidden border border-zinc-800 mt-0.5">
                      <div
                        className={`h-full transition-all duration-75 ${
                          isTurnOnCooldown ? 'bg-amber-400' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${turnReadyPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {focusCombo2D > 0 && (
                  <span
                    className="text-[10px] font-mono font-extrabold text-amber-300 tabular-nums"
                    title="Combo de Foco e Exploração 2D: Clique nos objetos do cenário 2D ou no Pokémon quando o turno estiver pronto para ganhar bônus de ₽!"
                  >
                    🔥 Combo x{focusCombo2D} (+₽{focusCombo2D * 25})
                  </span>
                )}
              </div>

              {/* Right Action Buttons: Quick Party Dropdown, Catch Filter, Ball Launcher Dropdown & Manage Moves */}
              <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end flex-wrap">
                {/* Quick Party Switcher Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => {
                      playButtonSound();
                      setShowQuickPartyDropdown(prev => !prev);
                      setShowBallDropdown(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    title="Trocar Pokémon Ativo rapidamente sem sair da batalha"
                  >
                    <span>🎒 Equipe ({state.party.length}/6)</span>
                    <span className="text-[9px] opacity-80">▴</span>
                  </button>

                  {showQuickPartyDropdown && (
                    <div className="absolute bottom-10 right-0 z-50 w-64 sm:w-72 bg-zinc-950/98 border border-zinc-700 rounded-xl p-2 shadow-2xl space-y-1.5 animate-fade-in">
                      <div className="flex items-center justify-between px-1.5 pb-1 border-b border-zinc-800">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                          🎒 Troca Rápida de Equipe
                        </span>
                        <button
                          onClick={handleManualCenterHeal}
                          className="px-2 py-0.5 rounded bg-rose-600/30 hover:bg-rose-600/50 border border-rose-500/50 text-rose-200 text-[9px] font-bold cursor-pointer"
                        >
                          🏥 Curar Equipe
                        </button>
                      </div>
                      <div className="space-y-1 max-h-60 overflow-y-auto">
                        {state.party.map((pok, idx) => {
                          const isActive = idx === state.activePokemonIndex;
                          const hpPct = Math.max(0, Math.round((pok.currentHp / pok.maxHp) * 100));
                          return (
                            <button
                              key={pok.uid}
                              onClick={() => {
                                playButtonSound();
                                playPokemonCry(pok.pokemonId, { isEnemy: false, isShiny: pok.isShiny });
                                dispatch(prev => ({ ...prev, activePokemonIndex: idx }));
                                setShowQuickPartyDropdown(false);
                                onShowToast(`⚡ Vai, ${pok.name}!`, 'info');
                              }}
                              className={`w-full p-1.5 rounded-lg border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                                isActive
                                  ? 'bg-amber-500/20 border-amber-400/80 text-white'
                                  : 'bg-zinc-900/90 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <img
                                  src={getSprite(pok.pokemonId, pok.isShiny)}
                                  alt={pok.name}
                                  className="w-10 h-10 object-contain pixelated shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-[11px] font-extrabold truncate flex items-center gap-1">
                                    <span>{pok.name}</span>
                                    {pok.isShiny && <span>✨</span>}
                                    <span className="text-[9px] font-mono text-zinc-400">Lv.{pok.level}</span>
                                  </div>
                                  <div className="w-24 bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-800 mt-0.5">
                                    <div
                                      className={`h-full ${hpPct > 50 ? 'bg-emerald-500' : hpPct > 20 ? 'bg-amber-500' : 'bg-rose-600'}`}
                                      style={{ width: `${hpPct}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                              <span className="text-[9px] font-mono font-bold text-zinc-300 shrink-0 tabular-nums">
                                {isActive ? 'EM CAMPO' : `${Math.floor(pok.currentHp)}/${pok.maxHp}`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {duplicateCleanInfo.weakerDuplicates.length > 0 && (
                        <button
                          onClick={() => {
                            setShowQuickPartyDropdown(false);
                            handleCleanWeakerDuplicates();
                          }}
                          className="w-full py-1.5 px-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/70 text-amber-200 text-[10px] font-extrabold flex items-center justify-between transition cursor-pointer mt-1"
                        >
                          <span>🧹 Remover Repetidos Fracos ({duplicateCleanInfo.weakerDuplicates.length})</span>
                          <span className="font-mono text-emerald-300">+₽{duplicateCleanInfo.rewardDollars.toLocaleString()}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Quick Catch Filter Modal Button */}
                <button
                  onClick={() => setShowCatchModal(true)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-sm border active:scale-95 cursor-pointer ${
                    !catchSettings.enabled
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-400'
                      : catchSettings.catchDuplicates
                      ? 'bg-blue-950/70 border-blue-500/70 text-blue-200'
                      : 'bg-amber-950/70 border-amber-500/70 text-amber-200'
                  }`}
                  title="Abrir Filtro de Captura (Bloquear Repetidos / Escolher Bolas)"
                >
                  <span>
                    🎯 Filtro:{' '}
                    {!catchSettings.enabled
                      ? 'OFF'
                      : catchSettings.catchDuplicates
                      ? 'Todos'
                      : catchSettings.catchUncaught
                      ? 'Só Novos'
                      : 'Shinies'}
                  </span>
                </button>

                {/* Split PokéBall Launcher + Ball Selector Dropdown */}
                <div className="relative flex items-center">
                  <button
                    onClick={() => handleManualCatch()}
                    disabled={!enemy || enemy.currentHp <= 0 || isTurnOnCooldown}
                    className="px-2.5 py-1.5 rounded-l-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:pointer-events-none text-white text-xs font-bold flex items-center justify-center gap-1 transition active:scale-95 shadow-md cursor-pointer"
                  >
                    <img 
                      src="/sprites/items/poke-ball.png" 
                      alt="Ball" 
                      className="w-3.5 h-3.5 pixelated" 
                    />
                    <span>Capturar</span>
                  </button>
                  <button
                    onClick={() => {
                      playButtonSound();
                      setShowBallDropdown(prev => !prev);
                      setShowQuickPartyDropdown(false);
                    }}
                    className="px-1.5 py-1.5 rounded-r-lg bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold border-l border-blue-400/40 transition cursor-pointer"
                    title="Escolher qual Pokébola lançar"
                  >
                    ▴
                  </button>

                  {showBallDropdown && (
                    <div className="absolute bottom-10 right-0 z-50 w-56 bg-zinc-950/98 border border-zinc-700 rounded-xl p-2 shadow-2xl space-y-1 animate-fade-in">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-300 px-1.5 pb-1 border-b border-zinc-800">
                        🔴 Escolher Pokébola
                      </div>
                      {(
                        [
                          { id: 'pokeBall' as BallType, name: 'Poké Ball (1.0x)', count: state.inventory.pokeBall || 0 },
                          { id: 'greatBall' as BallType, name: 'Great Ball (1.5x)', count: state.inventory.greatBall || 0 },
                          { id: 'ultraBall' as BallType, name: 'Ultra Ball (2.0x)', count: state.inventory.ultraBall || 0 },
                          { id: 'masterBall' as BallType, name: 'Master Ball (100%)', count: state.inventory.masterBall || 0 }
                        ]
                      ).map(b => (
                        <button
                          key={b.id}
                          onClick={() => handleManualCatch(b.id)}
                          disabled={!enemy || enemy.currentHp <= 0 || isTurnOnCooldown || b.count <= 0}
                          className="w-full px-2 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 flex items-center justify-between text-xs font-bold text-zinc-100 cursor-pointer transition"
                        >
                          <div className="flex items-center gap-2">
                            <img src={getBallSpriteUrl(b.id)} alt={b.name} className="w-4 h-4 pixelated" />
                            <span>{b.name}</span>
                          </div>
                          <span className="font-mono text-[10px] text-amber-300 tabular-nums">x{b.count}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setShowMovesModal(true)}
                  disabled={!player}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-200 text-xs font-bold transition active:scale-95 flex items-center gap-1 border border-zinc-700 cursor-pointer"
                >
                  <span>✎ Golpes</span>
                </button>

                {onOpenStatusPanel && (
                  <button
                    onClick={() => {
                      playButtonSound();
                      onOpenStatusPanel();
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition active:scale-95 flex items-center gap-1 border cursor-pointer ${
                      (state.timedBoosts || []).length > 0
                        ? 'bg-purple-950/75 hover:bg-purple-900/80 border-purple-400/70 text-purple-200'
                        : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                    }`}
                    title="Abrir Painel de Status, Timers e Efeitos Ativos (Tecla S)"
                  >
                    <span>📊 Status</span>
                    {(state.timedBoosts || []).length > 0 && (
                      <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                        ({(state.timedBoosts || []).length})
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Wait Mode Active Turn Banner */}
            {state.settings.battleMode === 'wait' && (
              <div className="w-full py-1.5 px-3 bg-gradient-to-r from-amber-950/80 via-amber-900/40 to-amber-950/80 border border-amber-500/60 rounded-lg flex items-center justify-between text-xs text-amber-200 shadow-sm">
                <div className="flex items-center gap-1.5">
                  <span className="text-amber-400 text-sm">⏳</span>
                  <span className="font-extrabold uppercase tracking-wide text-[11px] text-amber-300">
                    {isTurnOnCooldown
                      ? `Aguardando Turno (${(remainingCooldownMs / 1000).toFixed(1)}s)...`
                      : 'Modo Espera • Seu Turno!'}
                  </span>
                  <span className="hidden sm:inline text-[10px] text-amber-200/80 font-normal">
                    {isTurnOnCooldown
                      ? `Cooldown baseado na velocidade ${gameSpeed}x`
                      : 'Escolha um golpe abaixo ou clique em Atacar'}
                  </span>
                </div>

                <button
                  onClick={() => {
                    if (!isTurnOnCooldown) {
                      dispatch(prev => executeCombatRound(prev));
                    }
                  }}
                  disabled={isTurnOnCooldown || !enemy || enemy.currentHp <= 0 || !player || player.status === 'fainted'}
                  className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-black text-[11px] font-black uppercase tracking-wider transition active:scale-95 shadow-md flex items-center gap-1 cursor-pointer"
                >
                  <span>⚔️</span>
                  <span>{isTurnOnCooldown ? `${(remainingCooldownMs / 1000).toFixed(1)}s` : 'Atacar'}</span>
                </button>
              </div>
            )}

            {/* 4 Active Moves Grid (With Turn Cooldown Protection, Category, Effect Badges, Real PP Tracking & Weather Modifiers) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
              {activeMoves.map((moveId) => {
                const move = MOVES[moveId] || MOVES['tackle'];
                const typeColor = getTypeColor(move.type);
                const enemyBase = enemy ? POKEMON_DB[enemy.pokemonId] : null;
                const enemyTypes = enemyBase ? enemyBase.types : [];
                const effMultiplier = enemy && enemy.currentHp > 0 && move.category !== 'status' ? getMultiplier(move.type, enemyTypes) : 1;
                const weatherMult = getWeatherMoveMultiplier(weatherInfo.id, move.type, state.currentRoute);
                const effectivePower = Math.round(move.power * weatherMult);
                const showEffectiveness = state.settings.showEffectiveness !== false && enemy && enemy.currentHp > 0 && move.category !== 'status';
                const currentPp = player ? getMoveCurrentPp(player, moveId) : move.pp;
                const isSelectedAutoMove = moveId === currentSelectedMoveId;
                const isWaitMode = state.settings.battleMode === 'wait';
                const catIcon = move.category === 'physical' ? '⚔️' : move.category === 'special' ? '✨' : '💫';
                const effectBadges = getMoveEffectBadges(move).slice(0, 2);

                return (
                  <button
                    key={moveId}
                    onClick={() => handleUseMove(moveId)}
                    disabled={!player || player.status === 'fainted' || (isWaitMode && isTurnOnCooldown)}
                    className={`relative overflow-hidden p-2 sm:p-2.5 rounded-xl border transition active:scale-98 text-left group flex flex-col justify-between min-h-[72px] sm:min-h-[78px] cursor-pointer touch-manipulation disabled:opacity-60 disabled:cursor-not-allowed ${
                      isSelectedAutoMove
                        ? 'border-amber-400/90 bg-gradient-to-b from-amber-950/45 via-zinc-900/95 to-zinc-950 ring-1 ring-amber-400/40 shadow-[0_0_16px_rgba(251,191,36,0.22)]'
                        : 'border-zinc-800 bg-gradient-to-b from-zinc-900/95 to-zinc-950 hover:from-zinc-800/95 hover:to-zinc-900 hover:border-zinc-700'
                    }`}
                    title={`${move.desc} | Precisão ${move.accuracy}%`}
                  >
                    <div
                      className={`absolute inset-x-0 top-0 h-0.5 ${
                        isSelectedAutoMove ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500' : 'bg-white/10 group-hover:bg-white/25'
                      }`}
                    />

                    {isTurnOnCooldown && (isSelectedAutoMove || isWaitMode) && (
                      <div
                        className="absolute inset-y-0 left-0 bg-amber-400/12 pointer-events-none transition-all duration-75"
                        style={{ width: `${100 - turnReadyPercent}%` }}
                      />
                    )}

                    {/* Top row: Category Icon + Name & Type Badge */}
                    <div className="flex items-center justify-between gap-1 w-full z-10">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[10px] shrink-0" title={move.category === 'physical' ? 'Golpe Físico' : move.category === 'special' ? 'Golpe Especial' : 'Golpe de Status'}>
                          {catIcon}
                        </span>
                        <span className="font-extrabold text-xs sm:text-sm text-white tracking-tight truncate group-hover:text-amber-300 transition-colors">
                          {move.name}
                        </span>
                      </div>
                      <span className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded shrink-0 shadow-xs ${typeColor}`}>
                        {move.type}
                      </span>
                    </div>

                    {/* Middle row: Auto-Repeat Badge + Effect Badges + Type Effectiveness & Weather Modifiers */}
                    <div className="flex flex-wrap items-center gap-1 my-1 z-10">
                      {isSelectedAutoMove && (
                        <span className="text-[8px] font-black text-amber-300 bg-amber-500/20 border border-amber-400/60 px-1 py-0.2 rounded flex items-center gap-0.5">
                          <span>🔁</span> {isWaitMode ? 'SEL' : 'AUTO'}
                        </span>
                      )}

                      {isTurnOnCooldown && (isSelectedAutoMove || isWaitMode) && (
                        <span className="text-[8px] font-mono font-bold text-amber-200 bg-zinc-950/90 border border-amber-500/40 px-1 py-0.2 rounded tabular-nums">
                          ⏳{(remainingCooldownMs / 1000).toFixed(1)}s
                        </span>
                      )}

                      {effectBadges.map((b, bi) => (
                        <span
                          key={bi}
                          className={`text-[8px] font-mono font-bold px-1 py-0.2 rounded border ${b.colorClass}`}
                        >
                          {b.label}
                        </span>
                      ))}

                      {showEffectiveness && effMultiplier !== 1 && (
                        effMultiplier >= 2 ? (
                          <span className="text-[8px] font-extrabold text-emerald-300 bg-emerald-950/85 border border-emerald-500/50 px-1 py-0.2 rounded flex items-center gap-0.5">
                            <span>⚡</span> {effMultiplier}x
                          </span>
                        ) : effMultiplier === 0 ? (
                          <span className="text-[8px] font-bold text-zinc-400 bg-zinc-950/85 border border-zinc-700 px-1 py-0.2 rounded">
                            🚫 0x
                          </span>
                        ) : (
                          <span className="text-[8px] font-bold text-amber-300 bg-amber-950/85 border border-amber-600/40 px-1 py-0.2 rounded">
                            🔻 {effMultiplier}x
                          </span>
                        )
                      )}

                      {weatherMult > 1 && move.category !== 'status' && (
                        <span className="text-[8px] font-bold text-cyan-200 bg-cyan-950/85 border border-cyan-500/50 px-1 py-0.2 rounded">
                          {weatherInfo.icon}+{Math.round((weatherMult - 1) * 100)}%
                        </span>
                      )}
                      {weatherMult < 1 && move.category !== 'status' && (
                        <span className="text-[8px] font-bold text-rose-300 bg-rose-950/85 border border-rose-500/40 px-1 py-0.2 rounded">
                          {weatherInfo.icon}-25%
                        </span>
                      )}
                    </div>

                    {/* Bottom row: Power/Prec & Real PP Counter */}
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 mt-0.5 z-10 tabular-nums">
                      <span>
                        {move.category === 'status' ? (
                          <b className="text-fuchsia-300">Status ({move.accuracy}%)</b>
                        ) : (
                          <>
                            Pod:{' '}
                            {weatherMult !== 1 ? (
                              <b className={weatherMult > 1 ? 'text-emerald-300' : 'text-rose-400'}>
                                {effectivePower} <span className="text-[8px] text-zinc-500 line-through">{move.power}</span>
                              </b>
                            ) : (
                              <b className="text-zinc-100">{move.power}</b>
                            )}
                          </>
                        )}
                      </span>
                      <span
                        className={`font-bold ${
                          currentPp <= 0
                            ? 'text-rose-400'
                            : currentPp <= 5
                            ? 'text-amber-300'
                            : 'text-zinc-200'
                        }`}
                      >
                        PP:{currentPp}/{move.pp}
                      </span>
                    </div>

                    {/* Mini PP Progress Bar */}
                    <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden mt-1 border border-zinc-800/80 z-10">
                      <div
                        className={`h-full transition-all duration-300 ${
                          currentPp <= 0
                            ? 'bg-rose-600'
                            : currentPp <= 5
                            ? 'bg-amber-400'
                            : isSelectedAutoMove
                            ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                            : 'bg-gradient-to-r from-sky-500 to-cyan-400'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, (currentPp / move.pp) * 100))}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>


      {/* Manage Moves Modal */}
      {showMovesModal && player && (
        <ManageMovesModal
          pokemon={player}
          onClose={() => setShowMovesModal(false)}
          onSave={(newMoves) => {
            dispatch(prev => {
              const newParty = [...prev.party];
              const currPok = newParty[prev.activePokemonIndex];
              newParty[prev.activePokemonIndex] = restorePokemonFull({
                ...currPok,
                moves: newMoves,
                selectedMove:
                  currPok.selectedMove && newMoves.includes(currPok.selectedMove)
                    ? currPok.selectedMove
                    : newMoves[0]
              });
              return { ...prev, party: newParty };
            });
            setShowMovesModal(false);
            onShowToast('Golpes atualizados com sucesso!', 'success');
          }}
        />
      )}

      {/* Catch Settings Modal */}
      <CatchSettingsModal
        isOpen={showCatchModal}
        onClose={() => setShowCatchModal(false)}
        onShowToast={onShowToast}
      />

      {/* VIP Pass Modal */}
      <VipPassModal
        isOpen={showVipModal}
        onClose={() => setShowVipModal(false)}
        onShowToast={onShowToast}
      />

    </div>
  );
};
