import React, { useState, useEffect } from 'react';
import { useGameContext } from '../store/GameContext';
import { ROUTES } from '../data/pokemon';
import {
  getWeatherInfo,
  getTimeOfDayInfo,
  getFormattedRealClock,
  getRegionForRoute,
  getAtmosphericTelemetry
} from '../engine/weather';
import { TimeOfDay } from '../types';
import { getEffectiveCatchSettings, restorePokemonFull, getTurnCooldownMs, getGameStagesProgress } from '../engine/combat';
import { Volume2, VolumeX, Zap, Heart, SlidersHorizontal, RefreshCw, Music, ChevronDown, BookOpen, ShoppingBag, Settings, Map, ScrollText, Award, Users, LayoutGrid, Save, Crown, Keyboard, Activity } from 'lucide-react';
import {
  setSoundEnabled,
  playHealSound,
  setBgmEnabled,
  getBgmTrackForRoute,
  BGM_TRACK_NAMES,
  playButtonSound,
  playUiClickSound
} from '../utils/audio';
import { CatchSettingsModal } from './CatchSettingsModal';
import { VipPassModal } from './VipPassModal';

export type GameModalType = 'party' | 'routes' | 'pokedex' | 'mastery' | 'shop' | 'logs' | 'settings';

interface HeaderBarProps {
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
  onOpenRouteSelector?: () => void;
  onOpenModal?: (modal: GameModalType) => void;
  onOpenStatusPanel?: () => void;
  activeModal?: GameModalType | null;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  onShowToast,
  onOpenRouteSelector,
  onOpenModal,
  onOpenStatusPanel,
  activeModal
}) => {
  const { state, dispatch, forceSave, isSaving, lastSavedAt } = useGameContext();
  const [catchModalOpen, setCatchModalOpen] = useState(false);
  const [badgeModalOpen, setBadgeModalOpen] = useState(false);
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [navDropdownOpen, setNavDropdownOpen] = useState(false);
  const [liveClock, setLiveClock] = useState<string>(() => getFormattedRealClock());

  useEffect(() => {
    const id = setInterval(() => {
      setLiveClock(getFormattedRealClock());
    }, 10000);
    return () => clearInterval(id);
  }, []);

  const currentRoute = ROUTES[state.currentRoute] || ROUTES[1];
  const timeInfo = getTimeOfDayInfo();
  const climateRegion = getRegionForRoute(state.currentRoute);
  const weatherInfo = getWeatherInfo(state.currentWeather, state.currentRoute, timeInfo.id);
  const telemetry = getAtmosphericTelemetry(state.currentRoute, weatherInfo.id, timeInfo.id);
  const catchSettings = getEffectiveCatchSettings(state);
  const soundOn = state.settings.soundEnabled !== false;
  const bgmOn = state.settings.bgmEnabled !== false && soundOn;
  const autoHealOn = state.settings.autoHeal !== false;
  const isGym = currentRoute.type === 'gym';
  const isRaid = currentRoute.type === 'raid';

  const handleInspectRealClock = () => {
    playUiClickSound();
    onShowToast(
      `🕒 Relógio Oficial de Kanto (${liveClock} • Tempo Real): ${timeInfo.icon} ${timeInfo.name} (${timeInfo.hoursLabel}) — ${timeInfo.description}`,
      'info'
    );
  };

  const activeTrackId =
    state.healCooldown > 0
      ? 'center'
      : getBgmTrackForRoute(state.currentRoute, currentRoute.type);
  const activeTrackName = BGM_TRACK_NAMES[activeTrackId];

  const toggleSound = () => {
    const nextSound = !soundOn;
    setSoundEnabled(nextSound);
    if (!nextSound) {
      setBgmEnabled(false);
    } else if (state.settings.bgmEnabled !== false) {
      setBgmEnabled(true);
    }
    dispatch(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        soundEnabled: nextSound
      }
    }));
    onShowToast(
      nextSound
        ? '🔊 Áudio e Efeitos Sonoros Ativados!'
        : '🔇 Todo o Áudio Silenciado (Mute Ativo)',
      'info'
    );
  };

  const toggleBgm = () => {
    const nextBgm = !bgmOn;
    if (nextBgm && !soundOn) {
      setSoundEnabled(true);
      setBgmEnabled(true);
      dispatch(prev => ({
        ...prev,
        settings: {
          ...prev.settings,
          soundEnabled: true,
          bgmEnabled: true
        }
      }));
    } else {
      setBgmEnabled(nextBgm);
      dispatch(prev => ({
        ...prev,
        settings: {
          ...prev.settings,
          bgmEnabled: nextBgm
        }
      }));
    }
    onShowToast(
      nextBgm
        ? `🎵 Música Ativada: ${activeTrackName}!`
        : '🎵 Música de Fundo Silenciada',
      'info'
    );
  };

  const cycleSpeed = () => {
    playButtonSound();
    const isVip = Boolean(state.vipPass?.active);
    const curr = state.settings.gameSpeed || 1;
    const maxSpeed = isVip ? 3 : 2;
    const next = curr >= maxSpeed ? 1 : curr + 1;
    const cooldownSec = (getTurnCooldownMs(next) / 1000).toFixed(2);
    dispatch(prev => ({
      ...prev,
      settings: { ...prev.settings, gameSpeed: next }
    }));
    onShowToast(
      `⚡ Velocidade: ${next}x (Turno: ${cooldownSec}s)${next === 3 ? ' 👑 [Turbo Campeão]' : next === 2 ? ' [Rápido]' : ' [Padrão]'}`,
      'info'
    );
  };

  const toggleBattleMode = () => {
    playButtonSound();
    const next = state.settings.battleMode === 'wait' ? 'active' : 'wait';
    dispatch(prev => ({
      ...prev,
      settings: { ...prev.settings, battleMode: next }
    }));
    onShowToast(
      next === 'wait'
        ? '⏳ Modo Espera (Wait) Ativado: Combate aguarda sua escolha a cada turno!'
        : '⚡ Modo Ativo (Auto) Ativado: Combate por turnos contínuo!',
      'info'
    );
  };

  const toggleAutoHeal = () => {
    playButtonSound();
    const nextAutoHeal = !autoHealOn;
    dispatch(prev => {
      const allFainted = prev.party.every(p => p.status === 'fainted' || p.currentHp <= 0);
      if (nextAutoHeal && allFainted && prev.healCooldown === 0) {
        playHealSound(prev.party.length || 3);
        return {
          ...prev,
          healCooldown: 3,
          activePokemonIndex: 0,
          party: prev.party.map(restorePokemonFull),
          settings: { ...prev.settings, autoHeal: nextAutoHeal },
          logs: ['🏥 Auto-Cura ativada! Curando equipe no Centro Pokémon...', ...prev.logs].slice(0, 50)
        };
      }
      return {
        ...prev,
        settings: { ...prev.settings, autoHeal: nextAutoHeal }
      };
    });
    onShowToast(
      nextAutoHeal
        ? '🏥 Auto-Cura (Centro Pokémon) ATIVADA: Sua equipe será curada automaticamente quando todos desmaiarem!'
        : '⏸️ Auto-Cura DESATIVADA: Use o botão Centro Pokémon manualmente quando precisar.',
      nextAutoHeal ? 'success' : 'info'
    );
  };

  const handleInstantHeal = () => {
    if (state.healCooldown > 0) {
      onShowToast(`Recuperando no Centro Pokémon... aguarde ${state.healCooldown}s!`, 'warn');
      return;
    }
    // Always play the iconic 5-note Pokémon Center melody and restore both HP and Move PP!
    playHealSound(state.party.length || 3);
    dispatch(prev => ({
      ...prev,
      healCooldown: 4,
      activePokemonIndex:
        prev.party[prev.activePokemonIndex]?.status === 'fainted' ? 0 : prev.activePokemonIndex,
      party: prev.party.map(restorePokemonFull),
      logs: ['🏥 Bem-vindo ao Centro Pokémon! Restaurando HP e PP de toda a sua equipe...', ...prev.logs].slice(0, 50)
    }));
    onShowToast('🏥 Centro Pokémon: Restaurando HP e PP da equipe! ♪ Ding-ding-ding-ding-ding! ♪', 'success');
  };

  const totalBalls =
    (state.inventory.pokeBall || 0) +
    (state.inventory.greatBall || 0) +
    (state.inventory.ultraBall || 0) +
    (state.inventory.masterBall || 0);
  const KANTO_GYM_BADGE_NAMES = [
    'Insígnia da Rocha',
    'Insígnia da Cascata',
    'Insígnia do Trovão',
    'Insígnia do Arco-Íris',
    'Insígnia da Alma',
    'Insígnia do Pântano',
    'Insígnia do Vulcão',
    'Insígnia da Terra'
  ];
  const badgesCount = KANTO_GYM_BADGE_NAMES.filter(b => (state.badges || []).includes(b)).length;
  const activeTimedBoosts = state.timedBoosts || [];
  const masteryPoints = state.mastery?.points || 0;
  const eggCount = state.eggs?.length || 0;
  const isImmersive = state.settings.uiLayoutMode !== 'classic';
  const is3D = Boolean(state.settings.arena3DMode);
  const isWorldMode = state.settings.worldExploreMode !== false;

  const toggleWorldMode = () => {
    playUiClickSound();
    const next = !isWorldMode;
    dispatch(prev => ({
      ...prev,
      settings: { ...prev.settings, worldExploreMode: next }
    }));
    onShowToast(
      next
        ? '🗺️ Modo Mundo Vivo 3D Ativado: Treinador e Pokémon caminham por Kanto!'
        : '⚔️ Modo Arena Direta Ativado: Combates contínuos no estádio!',
      'info'
    );
  };

  const toggleDimensionMode = (target3D?: boolean) => {
    playUiClickSound();
    const next3D = target3D !== undefined ? target3D : !is3D;
    dispatch(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        arena3DMode: next3D
      }
    }));
    onShowToast(
      next3D
        ? '🧊 Modo 3D Ativado: Estádio WebGL em tempo real + Modelos 3D + 7 Câmeras!'
        : '🖼️ Modo 2D Clássico Ativado: Arena 2D + Sprites Pixel Art!',
      'info'
    );
  };

  const toggleLayoutMode = () => {
    playUiClickSound();
    const nextMode = isImmersive ? 'classic' : 'immersive';
    dispatch(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        uiLayoutMode: nextMode
      }
    }));
    onShowToast(
      nextMode === 'immersive'
        ? '🎮 Layout HUD Pro (Tela Cheia): Menus recolhidos em botões e dropdowns!'
        : '📊 Layout Painel Dividido Clássico: Arena e painéis visíveis lado a lado.',
      'info'
    );
  };

  return (
    <header className="bg-zinc-950/95 border-b border-zinc-800/90 text-zinc-100 px-2.5 sm:px-4 py-1.5 shrink-0 z-40 shadow-lg">
      <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-2 sm:gap-3">
        
        {/* Left: Game Brand, Money & 8 Kanto Badges */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center gap-1.5 select-none">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-900 border border-zinc-700/80 flex items-center justify-center shadow-inner shrink-0">
              <img 
                src="/sprites/items/poke-ball.png" 
                alt="PokeBall" 
                referrerPolicy="no-referrer"
                className="w-5 h-5 pixelated drop-shadow-[0_0_8px_rgba(239,68,68,0.6)]" 
              />
            </div>
            <div className="hidden lg:flex flex-col">
              <span className="font-display font-black text-[13px] tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-amber-300 to-yellow-400 leading-none">
                POKEIDLE
              </span>
              <span className="text-[9px] font-mono text-cyan-400 font-bold tracking-widest mt-0.5">
                KANTO 3D
              </span>
            </div>
          </div>

          {/* Trainer Money Slot */}
          <div
            className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg shadow-inner"
            title="PokéDollars disponíveis"
          >
            <span className="text-amber-400 font-black text-xs drop-shadow">₽</span>
            <span className="font-mono font-extrabold text-[11px] sm:text-xs text-amber-300 tabular-nums">
              {state.inventory.pokeDollars.toLocaleString()}
            </span>
          </div>

          {/* Gym Badges Slot (Strictly 0..8 Kanto Gym Badges) */}
          <button
            onClick={() => {
              playButtonSound();
              setBadgeModalOpen(true);
            }}
            title="Abrir Estojo de Insígnias da Liga Kanto (8 Ginásios)"
            className="flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-amber-500/60 px-2 py-1 rounded-lg text-xs font-extrabold text-zinc-200 shadow-inner transition cursor-pointer active:scale-95"
          >
            <span className="text-xs leading-none drop-shadow">🏆</span>
            <span className="font-mono text-[11px] sm:text-xs text-yellow-400 tabular-nums">{badgesCount}/8</span>
          </button>

          {/* Active Timed Boosts Countdown (e.g. Ovo da Sorte, X-Ataque, Incenso) */}
          {activeTimedBoosts.length > 0 && (
            <div className="flex items-center gap-1">
              {activeTimedBoosts.map(boost => {
                const mins = Math.floor(boost.remainingSeconds / 60);
                const secs = boost.remainingSeconds % 60;
                const timeStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
                return (
                  <button
                    key={boost.id}
                    onClick={() => {
                      playUiClickSound();
                      if (onOpenStatusPanel) onOpenStatusPanel();
                      else onOpenModal?.('shop');
                    }}
                    title={`${boost.name} (${boost.multiplier}x) — Tempo restante: ${timeStr}. Clique para abrir o Painel de Status.`}
                    className="flex items-center gap-1 bg-purple-950/80 hover:bg-purple-900/80 border border-purple-500/60 px-2 py-1 rounded-lg text-[11px] font-mono font-extrabold text-amber-300 shadow-sm transition cursor-pointer active:scale-95 tabular-nums shrink-0"
                  >
                    <span className="text-xs leading-none">{boost.icon || '🥚'}</span>
                    <span className="hidden xl:inline text-purple-100 font-sans text-[11px] font-bold">
                      {boost.name.split(' (')[0]}
                    </span>
                    <span>{timeStr}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Center: Unified Route Selector + Real-Time Clock & Regional Weather Bar */}
        <button
          onClick={() => {
            if (onOpenModal) onOpenModal('routes');
            else if (onOpenRouteSelector) onOpenRouteSelector();
          }}
          className="flex items-center justify-between gap-2 bg-zinc-900/95 hover:bg-zinc-800/90 border border-zinc-700/80 hover:border-emerald-500/60 px-2.5 sm:px-3.5 py-1 rounded-xl cursor-pointer transition active:scale-98 shadow-md flex-1 min-w-0 max-w-xl group"
          title={`Abrir Atlas de Kanto • ${currentRoute.name} (${currentRoute.cityHub || climateRegion.name}) • Horário Real: ${liveClock} (${timeInfo.name}) • Clima: ${weatherInfo.name}`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="text-sm sm:text-base leading-none shrink-0 drop-shadow">
              {isRaid ? '⚡' : isGym ? '👑' : weatherInfo.icon}
            </span>
            <div className="flex flex-col min-w-0 flex-1 text-left">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-extrabold truncate text-zinc-100 group-hover:text-emerald-300 transition">
                  {currentRoute.name}
                </span>
                <span className="text-[9px] font-mono text-zinc-400 shrink-0 hidden sm:inline">
                  Lv.{currentRoute.recommendedLevel}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[9px] font-mono text-zinc-400 truncate">
                <span className="text-cyan-300 font-bold">
                  {timeInfo.icon} {liveClock} ({timeInfo.shortName})
                </span>
                <span>·</span>
                <span className="text-amber-300 font-bold truncate">
                  {weatherInfo.icon} {weatherInfo.name} · {telemetry.temperatureC}°C
                </span>
                {currentRoute.cityHub && (
                  <span className="hidden lg:inline text-zinc-400 truncate">
                    · {currentRoute.cityHub}
                  </span>
                )}
              </div>
            </div>
          </div>
          <span className="text-[10px] font-extrabold text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-2 py-0.5 rounded-md shrink-0 flex items-center gap-1">
            <Map size={11} />
            <span className="hidden sm:inline">Mapa</span>
          </span>
        </button>

        {/* Right: Clean, Streamlined Action Controls (No Clutter or Overflow) */}
        <div className="flex items-center gap-1.5 shrink-0">
          
          {/* 0. Quick Living World / Arena Toggle */}
          <button
            onClick={toggleWorldMode}
            className={`px-2 py-1 sm:py-1.5 rounded-lg border text-[10px] sm:text-xs font-extrabold transition cursor-pointer active:scale-95 shrink-0 ${
              isWorldMode
                ? 'bg-emerald-600/25 border-emerald-400/70 text-emerald-200 hover:bg-emerald-600/40'
                : 'bg-zinc-900 border-zinc-700/80 text-zinc-300 hover:text-white hover:bg-zinc-800'
            }`}
            title={isWorldMode ? 'Mundo Vivo 3D Ativo (clique para Arena Direta)' : 'Arena Direta Ativa (clique para Mundo Vivo 3D)'}
          >
            {isWorldMode ? '🗺️ Mundo' : '⚔️ Arena'}
          </button>

          {/* 1. Direct 3D / 2D Switch (Fully visible on Mobile & Desktop) */}
          <div
            className="flex items-center bg-zinc-900 border border-zinc-700/80 rounded-lg p-0.5 shadow-inner shrink-0"
            title="Alternar entre Modo 3D e Modo 2D"
          >
            <button
              onClick={() => toggleDimensionMode(true)}
              className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-extrabold transition cursor-pointer ${
                is3D ? 'bg-cyan-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              3D
            </button>
            <button
              onClick={() => toggleDimensionMode(false)}
              className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-extrabold transition cursor-pointer ${
                !is3D ? 'bg-amber-500 text-black shadow' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              2D
            </button>
          </div>

          {/* 2. Party & PC Button */}
          {onOpenModal && (
            <button
              onClick={() => {
                playUiClickSound();
                onOpenModal('party');
              }}
              className={`px-2.5 py-1 sm:py-1.5 rounded-lg border text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5 transition active:scale-95 shadow-sm cursor-pointer ${
                activeModal === 'party'
                  ? 'bg-red-600 border-red-400 text-white'
                  : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700/80 text-zinc-100 hover:border-red-500/60'
              }`}
              title={`Abrir Equipe (${state.party.length}/6) e PC Box (${state.pc.length} guardados)`}
            >
              <Users size={13} className="text-red-400 shrink-0" />
              <span className="hidden md:inline">Equipe</span>
              <span className="font-mono text-[10px] text-zinc-300 tabular-nums">
                {state.party.length}/6
              </span>
            </button>
          )}

          {/* 3. PokéMart & Bag Button */}
          {onOpenModal && (
            <button
              onClick={() => {
                playUiClickSound();
                onOpenModal('shop');
              }}
              className={`px-2.5 py-1 sm:py-1.5 rounded-lg border text-[11px] sm:text-xs font-extrabold hidden lg:flex items-center gap-1.5 transition active:scale-95 shadow-sm cursor-pointer ${
                activeModal === 'shop'
                  ? 'bg-amber-500 border-amber-300 text-black'
                  : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700/80 text-amber-300 hover:border-amber-500/60'
              }`}
              title="Abrir PokéMart & Mochila de Itens"
            >
              <ShoppingBag size={13} className="shrink-0" />
              <span>Loja</span>
            </button>
          )}

          {/* Status & Timed Effects Panel Button */}
          {onOpenStatusPanel && (
            <button
              onClick={() => {
                playUiClickSound();
                onOpenStatusPanel();
              }}
              className={`px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border text-[11px] sm:text-xs font-extrabold flex items-center gap-1 transition active:scale-95 shadow-sm cursor-pointer shrink-0 ${
                activeTimedBoosts.length > 0
                  ? 'bg-purple-950/75 hover:bg-purple-900/80 border-purple-400/70 text-purple-200'
                  : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200 hover:border-purple-500/60'
              }`}
              title="Painel de Status, Timers de Amuletos & Multiplicadores (Tecla S)"
            >
              <Activity size={13} className="text-purple-400 shrink-0" />
              <span className="hidden md:inline">Status</span>
              {activeTimedBoosts.length > 0 && (
                <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                  ({activeTimedBoosts.length})
                </span>
              )}
            </button>
          )}

          {/* 3. Modern Game Menus Dropdown (Pokédex, Rotas, Maestria/Creche, Registros, Ajustes, Layout) */}
          {onOpenModal && (
            <div className="relative">
              <button
                onClick={() => {
                  playUiClickSound();
                  setNavDropdownOpen(prev => !prev);
                }}
                className={`px-2.5 py-1 sm:py-1.5 rounded-lg border text-[11px] sm:text-xs font-extrabold flex items-center gap-1 transition active:scale-95 shadow-sm cursor-pointer ${
                  navDropdownOpen || (activeModal && activeModal !== 'party' && activeModal !== 'shop')
                    ? 'bg-cyan-600 border-cyan-300 text-white shadow-cyan-950/50'
                    : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700/80 text-cyan-300 hover:border-cyan-500/60'
                }`}
                title="Abrir Menu Principal do Jogo (Pokédex, Mapa, Creche/MP, Loja, Registros e Configurações)"
              >
                <LayoutGrid size={13} className="shrink-0" />
                <span>Menus</span>
                {(masteryPoints > 0 || eggCount > 0) && (
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                )}
                <ChevronDown size={12} className={`transition-transform ${navDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {navDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNavDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-64 bg-zinc-950/98 border border-zinc-700 rounded-xl shadow-[0_16px_45px_rgba(0,0,0,0.9)] p-1.5 z-50 flex flex-col gap-1">
                    <div className="px-2 py-1 border-b border-zinc-800 flex items-center justify-between">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-zinc-400">
                        Central do Treinador
                      </span>
                      <span className="text-[9px] font-mono text-cyan-400">
                        Atalhos & Menus
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        playUiClickSound();
                        onOpenModal('party');
                        setNavDropdownOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        activeModal === 'party' ? 'bg-red-600/25 text-red-200 border border-red-500/40' : 'text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Users size={14} className="text-red-400" />
                        <span>Equipe & PC Box</span>
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {state.party.length}/6 • PC {state.pc.length}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        playUiClickSound();
                        onOpenModal('routes');
                        setNavDropdownOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        activeModal === 'routes' ? 'bg-emerald-600/25 text-emerald-200 border border-emerald-500/40' : 'text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Map size={14} className="text-emerald-400" />
                        <span>Mapa de Rotas & Raids</span>
                      </span>
                      <span className="text-[10px] font-mono text-emerald-400">
                        Zona #{state.currentRoute}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        playUiClickSound();
                        onOpenModal('pokedex');
                        setNavDropdownOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        activeModal === 'pokedex' ? 'bg-blue-600/25 text-blue-200 border border-blue-500/40' : 'text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <BookOpen size={14} className="text-blue-400" />
                        <span>Pokédex Kanto</span>
                      </span>
                      <span className="text-[10px] font-mono text-blue-300">
                        {state.caught.length}/151
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        playUiClickSound();
                        onOpenModal('shop');
                        setNavDropdownOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        activeModal === 'shop' ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40' : 'text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <ShoppingBag size={14} className="text-amber-400" />
                        <span>PokéMart & Mochila</span>
                      </span>
                      <span className="text-[10px] font-mono text-amber-300">
                        ₽ {state.inventory.pokeDollars.toLocaleString()}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        playUiClickSound();
                        onOpenModal('mastery');
                        setNavDropdownOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        activeModal === 'mastery' ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40' : 'text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Award size={14} className="text-yellow-400" />
                        <span>Creche, Maestria & Conquistas</span>
                      </span>
                      <span className="text-[10px] font-mono text-amber-300">
                        {masteryPoints} MP • {eggCount} 🥚
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        playUiClickSound();
                        onOpenModal('logs');
                        setNavDropdownOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        activeModal === 'logs' ? 'bg-purple-600/25 text-purple-200 border border-purple-500/40' : 'text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <ScrollText size={14} className="text-purple-400" />
                        <span>Registros de Batalha</span>
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400">
                        Logs
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        playUiClickSound();
                        onOpenModal('settings');
                        setNavDropdownOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        activeModal === 'settings' ? 'bg-zinc-700 text-white' : 'text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Settings size={14} className="text-zinc-400" />
                        <span>Configurações & Save</span>
                      </span>
                    </button>

                    <div className="border-t border-zinc-800 my-0.5 pt-1 flex flex-col gap-1">
                      <button
                        onClick={() => {
                          playUiClickSound();
                          forceSave();
                          setNavDropdownOpen(false);
                          onShowToast(
                            `💾 Jogo salvo agora (${new Date().toLocaleTimeString('pt-BR')})! Auto-Save ativo a cada 3s.`,
                            'success'
                          );
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-between bg-zinc-900 hover:bg-zinc-800 text-emerald-300 border border-zinc-800 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Save size={12} className="text-emerald-400" />
                          <span>Salvar Jogo Agora</span>
                        </span>
                        <span className="font-mono text-[9px] text-zinc-400">
                          {isSaving ? 'Salvando...' : `AutoSave (${new Date(lastSavedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })})`}
                        </span>
                      </button>

                      <button
                        onClick={() => {
                          toggleDimensionMode();
                          setNavDropdownOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-between bg-zinc-900 hover:bg-zinc-800 text-amber-300 border border-zinc-800 cursor-pointer"
                      >
                        <span>🎮 Motor Gráfico</span>
                        <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                          is3D
                            ? 'bg-cyan-950 text-cyan-300 border-cyan-500/40'
                            : 'bg-amber-950 text-amber-300 border-amber-500/40'
                        }`}>
                          {is3D ? '🧊 Modo 3D' : '🖼️ Modo 2D'}
                        </span>
                      </button>

                      <button
                        onClick={() => {
                          toggleLayoutMode();
                          setNavDropdownOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-between bg-zinc-900 hover:bg-zinc-800 text-cyan-300 border border-zinc-800 cursor-pointer"
                      >
                        <span>📐 Modo de Interface</span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                          {isImmersive ? 'HUD Tela Cheia' : 'Painel Dividido'}
                        </span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Unified Compact Speed & Audio Dock */}
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 gap-0.5 shadow-inner">
            <button
              onClick={cycleSpeed}
              className={`px-1.5 py-1 rounded-md hover:bg-zinc-800 text-[11px] font-mono font-extrabold flex items-center gap-0.5 transition cursor-pointer ${
                state.settings.gameSpeed === 3
                  ? 'text-amber-400 bg-amber-500/10'
                  : state.settings.gameSpeed === 2
                  ? 'text-emerald-400 bg-emerald-500/10'
                  : 'text-cyan-400'
              }`}
              title={
                state.vipPass?.active
                  ? 'Velocidade dos Turnos (1x / 2x / 3x Turbo Campeão)'
                  : 'Velocidade dos Turnos (1x / 2x • 3x Turbo desbloqueia ao zerar Kanto)'
              }
            >
              <Zap size={12} className={state.settings.gameSpeed === 3 ? 'text-amber-400 shrink-0' : state.settings.gameSpeed === 2 ? 'text-emerald-400 shrink-0' : 'text-cyan-400 shrink-0'} />
              <span>{state.settings.gameSpeed || 1}x</span>
              {state.settings.gameSpeed === 3 && <span className="text-[9px]">👑</span>}
            </button>

            <button
              onClick={toggleBgm}
              className={`p-1 rounded-md transition cursor-pointer ${
                bgmOn
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
              title={bgmOn ? `Silenciar Música (${activeTrackName})` : `Tocar Música (${activeTrackName})`}
            >
              <Music size={13} />
            </button>

            <button
              onClick={toggleSound}
              className={`p-1 rounded-md transition cursor-pointer ${
                soundOn
                  ? 'text-emerald-400 hover:bg-zinc-800'
                  : 'bg-rose-500/20 text-rose-400'
              }`}
              title={soundOn ? 'Silenciar Todo o Som (Mute)' : 'Som Silenciado (Clique para Ativar)'}
            >
              {soundOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
            </button>

            <button
              onClick={() => {
                playUiClickSound();
                window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' }));
              }}
              className="p-1 rounded-md text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 transition cursor-pointer"
              title="Guia de Atalhos Rápidos de Teclado (Pressione ?)"
            >
              <Keyboard size={13} />
            </button>
          </div>

          {/* Pokémon Center Instant Heal Button */}
          <button
            onClick={handleInstantHeal}
            className={`px-2.5 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-extrabold flex items-center gap-1 transition active:scale-95 shadow-md cursor-pointer shrink-0 ${
              state.healCooldown > 0
                ? 'bg-amber-600/30 text-amber-200 border border-amber-400'
                : 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white border border-rose-400/80 shadow-rose-950/60'
            }`}
            title="Centro Pokémon: Curar HP e PP da equipe!"
          >
            <Heart size={13} className={state.healCooldown > 0 ? 'text-amber-300 fill-amber-300' : 'fill-white text-white'} />
            <span className="hidden sm:inline">
              {state.healCooldown > 0 ? `${state.healCooldown}s` : 'Curar'}
            </span>
          </button>

          {/* VIP Pass Button */}
          <button
            onClick={() => {
              playButtonSound();
              setVipModalOpen(true);
            }}
            className={`px-2 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-extrabold flex items-center gap-1 transition active:scale-95 border cursor-pointer shrink-0 ${
              state.vipPass?.active
                ? 'bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-amber-500/25 text-amber-300 border-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-amber-300 border-zinc-800 hover:border-amber-500/50'
            }`}
            title="Passe de Batalha & Benefícios VIP"
          >
            <Crown size={13} className={state.vipPass?.active ? 'text-amber-400 fill-amber-400' : 'text-zinc-400'} />
            <span className="hidden sm:inline font-bold">
              {state.vipPass?.active ? 'VIP Ativo' : 'Passe'}
            </span>
            <span className="px-1 py-0.2 bg-amber-400/20 text-amber-300 text-[9px] rounded font-mono font-extrabold">
              Nv.{state.vipPass?.level || 1}
            </span>
          </button>
        </div>

      </div>

      {/* Quick Catch Settings Modal */}
      <CatchSettingsModal
        isOpen={catchModalOpen}
        onClose={() => setCatchModalOpen(false)}
        onShowToast={onShowToast}
      />

      {/* Kanto League 8 Gym Badges Case Modal */}
      {badgeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-900 border-2 border-amber-500/70 rounded-2xl max-w-lg w-full p-4 sm:p-5 shadow-2xl flex flex-col gap-3 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xl">🏆</span>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-white uppercase tracking-wider">
                    Estojo de Insígnias da Liga Kanto ({badgesCount}/8)
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Derrote 10 Pokémon em cada Ginásio para conquistar sua Insígnia (+2 MP cada)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setBadgeModalOpen(false)}
                className="text-zinc-400 hover:text-white px-2 py-1 rounded-lg bg-zinc-800 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { routeId: 4, leader: 'Brock', city: 'Pewter', badge: 'Insígnia da Rocha', icon: '🪨', aceId: 95 },
                { routeId: 8, leader: 'Misty', city: 'Cerulean', badge: 'Insígnia da Cascata', icon: '💧', aceId: 121 },
                { routeId: 12, leader: 'Lt. Surge', city: 'Vermilion', badge: 'Insígnia do Trovão', icon: '⚡', aceId: 26 },
                { routeId: 17, leader: 'Erika', city: 'Celadon', badge: 'Insígnia do Arco-Íris', icon: '🌸', aceId: 45 },
                { routeId: 19, leader: 'Sabrina', city: 'Saffron', badge: 'Insígnia da Alma', icon: '🔮', aceId: 65 },
                { routeId: 22, leader: 'Koga', city: 'Fuchsia', badge: 'Insígnia do Pântano', icon: '☠️', aceId: 110 },
                { routeId: 27, leader: 'Blaine', city: 'Cinnabar', badge: 'Insígnia do Vulcão', icon: '🔥', aceId: 59 },
                { routeId: 28, leader: 'Giovanni', city: 'Viridian', badge: 'Insígnia da Terra', icon: '🌍', aceId: 112 }
              ].map((g) => {
                const earned = (state.badges || []).includes(g.badge);
                const unlocked = (state.routeKills?.[g.routeId - 1] || 0) >= 10;
                const kills = state.routeKills?.[g.routeId] || 0;

                return (
                  <div
                    key={g.routeId}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition ${
                      earned
                        ? 'bg-gradient-to-r from-amber-950/45 to-zinc-900 border-amber-500/70 shadow-[0_0_15px_rgba(251,191,36,0.15)]'
                        : unlocked
                        ? 'bg-zinc-950 border-zinc-700'
                        : 'bg-zinc-950/60 border-zinc-800/80 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center relative shrink-0">
                        <img
                          src={`/sprites/pokemon/${g.aceId}.png`}
                          alt={g.leader}
                          className={`w-9 h-9 object-contain pixelated ${earned ? '' : 'grayscale opacity-65'}`}
                        />
                        <span className="absolute -top-1 -left-1 text-xs">{g.icon}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-extrabold text-xs text-zinc-100 truncate">
                            {g.leader} ({g.city})
                          </span>
                          {earned && <span className="text-[10px] text-amber-400">✓</span>}
                        </div>
                        <span className="text-[10px] text-amber-300/90 font-bold block truncate">
                          {g.badge}
                        </span>
                        <span className="text-[9px] font-mono text-zinc-400">
                          Zona #{g.routeId} • {kills}/10 vitórias
                        </span>
                      </div>
                    </div>

                    {unlocked ? (
                      <button
                        onClick={() => {
                          playButtonSound();
                          dispatch(prev => ({
                            ...prev,
                            currentRoute: g.routeId,
                            enemy: null
                          }));
                          setBadgeModalOpen(false);
                          onShowToast(`👑 Entrou no Ginásio de ${g.city} (${g.leader})!`, 'success');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-extrabold shrink-0 cursor-pointer transition ${
                          earned
                            ? 'bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-amber-500/40'
                            : 'bg-red-600 hover:bg-red-500 text-white shadow'
                        }`}
                      >
                        {earned ? 'Revanche' : 'Desafiar'}
                      </button>
                    ) : (
                      <span className="text-[9px] font-mono text-zinc-500 shrink-0">
                        🔒 Zona #{g.routeId - 1}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => setBadgeModalOpen(false)}
              className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs cursor-pointer transition"
            >
              Fechar Estojo de Insígnias
            </button>
          </div>
        </div>
      )}

      {/* Trainer Battle Pass & VIP Modal */}
      <VipPassModal
        isOpen={vipModalOpen}
        onClose={() => setVipModalOpen(false)}
        onShowToast={onShowToast}
      />
    </header>
  );
};
