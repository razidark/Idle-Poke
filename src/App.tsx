import React, { useState, useCallback, useEffect } from 'react';
import { GameProvider, useGameContext } from './store/GameContext';
import { HeaderBar, GameModalType } from './components/HeaderBar';
import { RouteSelector } from './components/RouteSelector';
import { BattleArena } from './components/BattleArena';
import { PartyDeck } from './components/PartyDeck';
import { PokedexView } from './components/PokedexView';
import { PokeMart } from './components/PokeMart';
import { SettingsView } from './components/SettingsView';
import { CombatLog } from './components/CombatLog';
import { DaycareAndMasteryView } from './components/DaycareAndMasteryView';
import { ToastContainer, ToastItem } from './components/DialogModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { StatusEffectsPanelModal } from './components/StatusEffectsPanelModal';
import { ROUTES } from './data/pokemon';
import { syncBgmWithRoute, playUiClickSound, setBgmEnabled, playHealSound, playButtonSound } from './utils/audio';
import { executeCombatRound, restorePokemonFull, getGameStagesProgress } from './engine/combat';
import { BookOpen, ShoppingBag, Settings, Map, ScrollText, Award, ChevronUp, ChevronDown, Minimize2, Users, X, Keyboard } from 'lucide-react';

type BottomTab = 'routes' | 'logs' | 'pokedex' | 'mastery' | 'shop' | 'settings';
type MobileSection = 'center' | 'party' | 'split';

const MODAL_META: Record<GameModalType, { title: string; subtitle: string; icon: string }> = {
  party: {
    title: 'Equipe & PC Box de Armazenamento',
    subtitle: 'Gerencie seus 6 Pokémon titulares, itens equipados, golpes e filtre sua coleção no PC',
    icon: '🎒'
  },
  routes: {
    title: 'Mapa de Rotas, Ginásios & Raids de Kanto',
    subtitle: 'Viaje pelas 32 zonas de Kanto, enfrente Líderes de Ginásio e Raids Lendárias',
    icon: '🗺️'
  },
  pokedex: {
    title: 'Pokédex Kanto 3D (#001 - #151)',
    subtitle: 'Inspecione estatísticas, evoluções, ataques e progresso da sua coleção',
    icon: '📖'
  },
  shop: {
    title: 'PokéMart & Mochila do Treinador',
    subtitle: 'Compre Pokébolas, Pedras Evolutivas, Amuletos e use itens na equipe',
    icon: '🛒'
  },
  mastery: {
    title: 'Creche de Ovos, Maestria, Prestígio & Conquistas',
    subtitle: 'Choque ovos com IVs perfeitos, melhore talentos e resgate recompensas',
    icon: '🥚'
  },
  logs: {
    title: 'Registros Táticos de Combate',
    subtitle: 'Histórico detalhado de turnos, capturas, evoluções e recompensas',
    icon: '📜'
  },
  settings: {
    title: 'Configurações, Gráficos 3D & Save',
    subtitle: 'Personalize câmeras 3D, filtros de captura, áudio e exportação de save',
    icon: '⚙️'
  }
};

const MainDashboard: React.FC = () => {
  const { state, dispatch, offlineReport, dismissOfflineReport } = useGameContext();
  const [bottomTab, setBottomTab] = useState<BottomTab>('routes');
  const [panelMode, setPanelMode] = useState<'normal' | 'expanded' | 'collapsed'>('normal');
  const [mobileSection, setMobileSection] = useState<MobileSection>('center');
  const [activeModal, setActiveModal] = useState<GameModalType | null>(null);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const isImmersive = state.settings.uiLayoutMode !== 'classic';

  const crtClass = state.settings.crtEffect === 'heavy'
    ? 'crt-heavy'
    : state.settings.crtEffect === 'light'
    ? 'crt-light'
    : '';

  const currentRouteData = ROUTES[state.currentRoute] || ROUTES[1];
  const masteryPoints = state.mastery?.points || 0;
  const eggCount = state.eggs?.length || 0;

  useEffect(() => {
    const isShopOpen = isImmersive ? activeModal === 'shop' : (bottomTab === 'shop' && panelMode !== 'collapsed');
    if (state.healCooldown > 0) {
      syncBgmWithRoute(state.currentRoute, 'center');
    } else if (isShopOpen) {
      syncBgmWithRoute(state.currentRoute, 'mart');
    } else {
      syncBgmWithRoute(state.currentRoute, currentRouteData.type);
    }
  }, [state.currentRoute, currentRouteData.type, state.healCooldown, bottomTab, panelMode, isImmersive, activeModal]);

  // Global Keyboard Shortcuts (Space to Attack, H to Heal, 1/2 for Speed, M for BGM, ? for help)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Don't trigger game hotkeys if user is typing in an input or textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (showStatusModal) {
          setShowStatusModal(false);
          return;
        }
        if (showShortcutsModal) {
          setShowShortcutsModal(false);
          return;
        }
        if (activeModal) {
          setActiveModal(null);
          return;
        }
      }

      // '?' key toggles keyboard shortcuts modal
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShowShortcutsModal(prev => !prev);
        return;
      }

      // Space: Attack / execute turn in Wait Mode
      if (e.code === 'Space') {
        e.preventDefault();
        dispatch(prev => executeCombatRound(prev));
        return;
      }

      // 1: Speed 1x
      if (e.key === '1') {
        dispatch(prev => ({ ...prev, settings: { ...prev.settings, gameSpeed: 1 } }));
        showToast('⚡ Velocidade: 1x (Padrão • 2.6s)', 'info');
        return;
      }

      // 2: Speed 2x (Fast — available for everyone)
      if (e.key === '2') {
        dispatch(prev => ({ ...prev, settings: { ...prev.settings, gameSpeed: 2 } }));
        showToast('⚡ Velocidade: 2x (Rápido • 1.4s)', 'info');
        return;
      }

      // 3: Speed 3x (Champion Turbo — unlocked after clearing all stages)
      if (e.key === '3') {
        const isVip = Boolean(state.vipPass?.active);
        if (isVip) {
          dispatch(prev => ({ ...prev, settings: { ...prev.settings, gameSpeed: 3 } }));
          showToast('⚡ Velocidade: 3x [Turbo Campeão 👑 • 0.85s]', 'info');
        } else {
          const prog = getGameStagesProgress(state);
          showToast(`👑 A velocidade 3x Turbo é exclusiva para Campeões! Zere todas as ${prog.totalStages} fases para desbloquear (${prog.clearedCount}/${prog.totalStages}).`, 'warn');
        }
        return;
      }

      // H: Quick Heal at Pokémon Center
      if (e.key === 'h' || e.key === 'H') {
        if (state.healCooldown > 0) {
          showToast('Centro Pokémon ainda em recarga!', 'warn');
          return;
        }
        playHealSound(state.party.length);
        dispatch(prev => {
          const healedParty = prev.party.map(restorePokemonFull);
          return {
            ...prev,
            party: healedParty,
            healCooldown: 6,
            logs: ['🏥 Equipe completamente curada pela Enfermeira Joy no Centro Pokémon!', ...prev.logs].slice(0, 50)
          };
        });
        showToast('🏥 Equipe completamente restaurada no Centro Pokémon!', 'success');
        return;
      }

      // M: Toggle BGM audio
      if (e.key === 'm' || e.key === 'M') {
        const currentBgm = state.settings.bgmEnabled !== false;
        const nextBgm = !currentBgm;
        dispatch(prev => ({ ...prev, settings: { ...prev.settings, bgmEnabled: nextBgm } }));
        setBgmEnabled(nextBgm);
        showToast(nextBgm ? '🎵 Música BGM: Ligada' : '🔇 Música BGM: Desligada', 'info');
        return;
      }

      // R: Routes map
      if (e.key === 'r' || e.key === 'R') {
        setActiveModal(prev => prev === 'routes' ? null : 'routes');
        return;
      }

      // P: Pokédex
      if (e.key === 'p' || e.key === 'P') {
        setActiveModal(prev => prev === 'pokedex' ? null : 'pokedex');
        return;
      }

      // B: PokéMart shop
      if (e.key === 'b' || e.key === 'B') {
        setActiveModal(prev => prev === 'shop' ? null : 'shop');
        return;
      }

      // T: Party / Equipe
      if (e.key === 't' || e.key === 'T') {
        setActiveModal(prev => prev === 'party' ? null : 'party');
        return;
      }

      // S: Status & Timed Effects Panel (don't hijack WASD movement while exploring the 3D Overworld!)
      if (e.key === 's' || e.key === 'S') {
        const isExploringWorld = state.settings.worldExploreMode !== false && !state.enemy;
        if (!isExploringWorld || e.shiftKey) {
          setShowStatusModal(prev => !prev);
        }
        return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, showShortcutsModal, showStatusModal, state.vipPass, state.healCooldown, state.party, state.enemy, state.settings.bgmEnabled, state.settings.worldExploreMode, showToast, dispatch]);



  // Track live events for automatic rich toast notifications
  const lastNotifiedCatchRef = React.useRef<number | null>(state.lastCatchAttempt?.id || null);
  const lastNotifiedShinyUidRef = React.useRef<string | null>(null);
  const prevBadgeCountRef = React.useRef<number>((state.badges || []).length);

  useEffect(() => {
    if (state.enemy?.isShiny && state.enemy.uid !== lastNotifiedShinyUidRef.current) {
      lastNotifiedShinyUidRef.current = state.enemy.uid;
      showToast(`✨ SHINY SELVAGEM! Um ${state.enemy.name} Shiny Lv.${state.enemy.level} apareceu!`, 'warn');
    }
  }, [state.enemy, showToast]);

  useEffect(() => {
    const attempt = state.lastCatchAttempt;
    if (!attempt || attempt.id === lastNotifiedCatchRef.current) return;
    lastNotifiedCatchRef.current = attempt.id;

    const speed = state.settings.gameSpeed || 1;
    const tScale = speed === 2 ? 0.65 : 1.0;
    const delay = Math.floor((attempt.shakes === 3 ? 2550 : attempt.shakes === 2 ? 1980 : 1460) * tScale);

    const timer = setTimeout(() => {
      if (attempt.success) {
        showToast(
          `★ Gotcha! ${attempt.pokemonName}${attempt.isShiny ? ' ✨ SHINY' : ''} (Lv.${attempt.level}) foi capturado!`,
          'success'
        );
      } else {
        showToast(
          `💥 Quase! ${attempt.pokemonName} escapou da bola no ${attempt.shakes}º giro!`,
          'warn'
        );
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [state.lastCatchAttempt, state.settings.gameSpeed, showToast]);

  useEffect(() => {
    const currBadges = (state.badges || []).length;
    if (currBadges > prevBadgeCountRef.current) {
      const newestBadge = state.badges?.[currBadges - 1];
      if (newestBadge) {
        showToast(`🏆 Insígnia Conquistada: ${newestBadge}! (+2 MP)`, 'success');
      }
    }
    prevBadgeCountRef.current = currBadges;
  }, [state.badges, showToast]);

  const handleSelectBottomTab = (tab: BottomTab) => {
    playUiClickSound();
    setBottomTab(tab);
    if (panelMode === 'collapsed') {
      setPanelMode('normal');
    }
    if (mobileSection === 'party') {
      setMobileSection('center');
    }
  };

  const handleOpenModal = useCallback((modal: GameModalType) => {
    if (isImmersive) {
      setActiveModal(prev => (prev === modal ? null : modal));
    } else {
      if (modal === 'party') {
        setMobileSection('party');
      } else {
        handleSelectBottomTab(modal);
      }
    }
  }, [isImmersive]);

  const stageSize =
    panelMode === 'collapsed'
      ? 'large'
      : panelMode === 'expanded'
      ? 'compact'
      : 'normal';

  return (
    <div className={`flex flex-col h-[100dvh] w-full bg-[#09090b] text-zinc-100 select-none overflow-hidden font-sans ${crtClass}`}>
      
      {/* Top Global HUD Bar with Dropdown Menu & Quick Triggers */}
      <HeaderBar
        onShowToast={showToast}
        onOpenRouteSelector={() => handleOpenModal('routes')}
        onOpenModal={handleOpenModal}
        onOpenStatusPanel={() => setShowStatusModal(true)}
        activeModal={isImmersive ? activeModal : null}
      />

      {isImmersive ? (
        /* ============================================================================
           MODERN 3D IMMERSIVE RPG MODE (Full-Screen 3D Battle Arena + Floating Windows)
           ============================================================================ */
        <div className="flex-1 min-h-0 w-full relative overflow-hidden p-1 sm:p-2 flex flex-col">
          {/* Fullscreen 3D Stadium & HUD */}
          <div className="flex-1 min-h-0 w-full flex flex-col">
            <BattleArena
              onShowToast={showToast}
              onOpenStatusPanel={() => setShowStatusModal(true)}
              onOpenShop={() => handleOpenModal('shop')}
              onOpenParty={() => handleOpenModal('party')}
              stageSize="fullscreen"
            />
          </div>

          {/* Floating RPG Menu Window / Drawer when a Menu is active */}
          {activeModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 animate-fade-in">
              {/* Backdrop click closes modal */}
              <div
                className="absolute inset-0"
                onClick={() => setActiveModal(null)}
              />

              <div className="relative z-10 w-full max-w-5xl h-[88dvh] max-h-[860px] bg-zinc-950 border-2 border-zinc-700/90 rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden">
                {/* Modal Top Navigation & Quick Switcher Header */}
                <div className="bg-zinc-900/95 border-b border-zinc-800 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl sm:text-2xl leading-none shrink-0">
                      {MODAL_META[activeModal].icon}
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-extrabold text-xs sm:text-sm text-white uppercase tracking-wider truncate">
                        {MODAL_META[activeModal].title}
                      </h2>
                      <p className="text-[10px] text-zinc-400 truncate hidden sm:block">
                        {MODAL_META[activeModal].subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Quick Tab Pill Switcher inside Modal */}
                  <div className="flex items-center gap-1 overflow-x-auto max-w-full py-0.5">
                    {([
                      { id: 'party', label: 'Equipe & PC', icon: <Users size={12} /> },
                      { id: 'routes', label: 'Mapa', icon: <Map size={12} /> },
                      { id: 'pokedex', label: 'Pokédex', icon: <BookOpen size={12} /> },
                      { id: 'shop', label: 'Loja & Mochila', icon: <ShoppingBag size={12} /> },
                      { id: 'mastery', label: 'Creche/MP', icon: <Award size={12} /> },
                      { id: 'logs', label: 'Logs', icon: <ScrollText size={12} /> },
                      { id: 'settings', label: 'Ajustes', icon: <Settings size={12} /> }
                    ] as { id: GameModalType; label: string; icon: React.ReactNode }[]).map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => {
                          playUiClickSound();
                          setActiveModal(tab.id);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-extrabold flex items-center gap-1 transition cursor-pointer shrink-0 ${
                          activeModal === tab.id
                            ? 'bg-cyan-600 text-white shadow'
                            : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                        }`}
                      >
                        {tab.icon}
                        <span className="hidden md:inline">{tab.label}</span>
                      </button>
                    ))}

                    <button
                      onClick={() => {
                        playUiClickSound();
                        setActiveModal(null);
                      }}
                      className="ml-1 px-2.5 py-1 rounded-lg bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 text-xs font-extrabold flex items-center gap-1 transition cursor-pointer shrink-0"
                      title="Fechar janela e voltar à Arena 3D (Tecla ESC)"
                    >
                      <X size={14} />
                      <span className="hidden sm:inline">Fechar</span>
                    </button>
                  </div>
                </div>

                {/* Modal Body */}
                <div className="flex-1 min-h-0 p-2 sm:p-3 overflow-hidden flex flex-col bg-zinc-950">
                  {activeModal === 'party' && <PartyDeck onShowToast={showToast} />}
                  {activeModal === 'routes' && <RouteSelector onShowToast={showToast} />}
                  {activeModal === 'pokedex' && <PokedexView onShowToast={showToast} />}
                  {activeModal === 'shop' && <PokeMart onShowToast={showToast} />}
                  {activeModal === 'mastery' && <DaycareAndMasteryView onShowToast={showToast} />}
                  {activeModal === 'logs' && <CombatLog />}
                  {activeModal === 'settings' && <SettingsView onShowToast={showToast} />}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ============================================================================
           CLASSIC 2-COLUMN DASHBOARD MODE
           ============================================================================ */
        <>
          <div className="flex-1 min-h-0 max-w-[1920px] w-full mx-auto p-1.5 sm:p-2.5 grid grid-cols-1 lg:grid-cols-12 gap-2 sm:gap-2.5 overflow-y-auto lg:overflow-hidden">
            
            {/* CENTER COLUMN: Battle Window ALWAYS Visible on Top + Navigation Bar & Active Panel Below (7 cols on Desktop) */}
            <div className={`lg:col-span-7 flex flex-col gap-1.5 sm:gap-2 lg:h-full min-h-0 lg:overflow-y-auto xl:overflow-hidden ${
              mobileSection === 'center' || mobileSection === 'split' ? 'flex' : 'hidden lg:flex'
            }`}>
              
              {/* 1. ALWAYS-VISIBLE BATTLE ARENA */}
              <div className="shrink-0">
                <BattleArena
                  onShowToast={showToast}
                  onOpenStatusPanel={() => setShowStatusModal(true)}
                  onOpenShop={() => handleOpenModal('shop')}
                  onOpenParty={() => handleOpenModal('party')}
                  stageSize={stageSize}
                />
              </div>

              {/* 2. NAVIGATION BAR BELOW THE BATTLE WINDOW */}
              <div className="flex items-center gap-1 bg-zinc-900/95 p-1 rounded-xl border border-zinc-800 shrink-0 shadow-md">
                <div className="grid grid-cols-6 gap-1 flex-1 min-w-0">
                  <button
                    onClick={() => handleSelectBottomTab('routes')}
                    className={`py-1.5 px-1 sm:px-1.5 rounded-lg font-extrabold text-[10px] sm:text-xs transition flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 cursor-pointer min-w-0 ${
                      bottomTab === 'routes' && panelMode !== 'collapsed'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                    }`}
                  >
                    <Map size={13} className="shrink-0" />
                    <span className="truncate max-w-full">Rotas</span>
                  </button>

                  <button
                    onClick={() => handleSelectBottomTab('logs')}
                    className={`py-1.5 px-1 sm:px-1.5 rounded-lg font-extrabold text-[10px] sm:text-xs transition flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 cursor-pointer min-w-0 ${
                      bottomTab === 'logs' && panelMode !== 'collapsed'
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-950/50'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                    }`}
                  >
                    <ScrollText size={13} className="shrink-0" />
                    <span className="truncate max-w-full">Registros</span>
                  </button>

                  <button
                    onClick={() => handleSelectBottomTab('pokedex')}
                    className={`py-1.5 px-1 sm:px-1.5 rounded-lg font-extrabold text-[10px] sm:text-xs transition flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 cursor-pointer min-w-0 ${
                      bottomTab === 'pokedex' && panelMode !== 'collapsed'
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-950/50'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                    }`}
                  >
                    <BookOpen size={13} className="shrink-0" />
                    <span className="truncate max-w-full">Pokédex</span>
                    <span className="hidden xl:inline text-[9px] font-mono px-1 py-0.2 rounded bg-black/30">
                      {state.caught.length}
                    </span>
                  </button>

                  <button
                    onClick={() => handleSelectBottomTab('mastery')}
                    className={`py-1.5 px-1 sm:px-1.5 rounded-lg font-extrabold text-[10px] sm:text-xs transition flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 relative cursor-pointer min-w-0 ${
                      bottomTab === 'mastery' && panelMode !== 'collapsed'
                        ? 'bg-amber-500 text-black shadow-md shadow-amber-950/50'
                        : 'text-amber-300/90 hover:text-amber-200 hover:bg-zinc-800/60'
                    }`}
                  >
                    <Award size={13} className="shrink-0" />
                    <span className="truncate max-w-full">Creche/MP</span>
                    {(masteryPoints > 0 || eggCount > 0) && (
                      <span className="hidden xl:inline text-[9px] font-mono px-1 py-0.2 rounded bg-black/40 text-amber-200">
                        {masteryPoints}MP
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => handleSelectBottomTab('shop')}
                    className={`py-1.5 px-1 sm:px-1.5 rounded-lg font-extrabold text-[10px] sm:text-xs transition flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 cursor-pointer min-w-0 ${
                      bottomTab === 'shop' && panelMode !== 'collapsed'
                        ? 'bg-orange-500 text-black shadow-md shadow-orange-950/50'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                    }`}
                  >
                    <ShoppingBag size={13} className="shrink-0" />
                    <span className="truncate max-w-full">Loja</span>
                  </button>

                  <button
                    onClick={() => handleSelectBottomTab('settings')}
                    className={`py-1.5 px-1 sm:px-1.5 rounded-lg font-extrabold text-[10px] sm:text-xs transition flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 cursor-pointer min-w-0 ${
                      bottomTab === 'settings' && panelMode !== 'collapsed'
                        ? 'bg-zinc-700 text-white shadow-md'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                    }`}
                  >
                    <Settings size={13} className="shrink-0" />
                    <span className="truncate max-w-full">Ajustes</span>
                  </button>
                </div>

                {/* Panel Size Controls */}
                <div className="flex items-center gap-0.5 pl-1 border-l border-zinc-800 shrink-0">
                  <button
                    onClick={() => {
                      playUiClickSound();
                      setPanelMode(prev => (prev === 'expanded' ? 'normal' : 'expanded'));
                    }}
                    className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                      panelMode === 'expanded'
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    {panelMode === 'expanded' ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                  </button>

                  <button
                    onClick={() => {
                      playUiClickSound();
                      setPanelMode(prev => (prev === 'collapsed' ? 'normal' : 'collapsed'));
                    }}
                    className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                      panelMode === 'collapsed'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    <Minimize2 size={13} />
                  </button>
                </div>
              </div>

              {/* 3. ACTIVE BOTTOM PANEL CONTENT */}
              {panelMode !== 'collapsed' && (
                <div className="flex-1 min-h-[260px] lg:min-h-[180px] overflow-hidden">
                  {bottomTab === 'routes' && <RouteSelector onShowToast={showToast} />}
                  {bottomTab === 'logs' && <CombatLog />}
                  {bottomTab === 'pokedex' && <PokedexView onShowToast={showToast} />}
                  {bottomTab === 'mastery' && <DaycareAndMasteryView onShowToast={showToast} />}
                  {bottomTab === 'shop' && <PokeMart onShowToast={showToast} />}
                  {bottomTab === 'settings' && <SettingsView onShowToast={showToast} />}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Party & PC Storage */}
            <div className={`lg:col-span-5 flex flex-col lg:h-full min-h-[420px] lg:min-h-0 overflow-hidden ${
              mobileSection === 'party' || mobileSection === 'split' ? 'flex' : 'hidden lg:flex'
            }`}>
              <PartyDeck onShowToast={showToast} />
            </div>

          </div>

          {/* Mobile & Tablet Bottom Navigation Bar */}
          <div className="lg:hidden bg-zinc-900 border-t border-zinc-800 px-2 py-1.5 grid grid-cols-3 gap-1.5 shrink-0 z-30">
            <button
              onClick={() => setMobileSection('center')}
              className={`flex items-center justify-center gap-1.5 py-2 px-1 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                mobileSection === 'center' ? 'bg-red-600 text-white shadow' : 'bg-zinc-950 text-zinc-400'
              }`}
            >
              <span>⚔️ Batalha & Menu</span>
            </button>

            <button
              onClick={() => setMobileSection('party')}
              className={`flex items-center justify-center gap-1.5 py-2 px-1 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                mobileSection === 'party' ? 'bg-red-600 text-white shadow' : 'bg-zinc-950 text-zinc-400'
              }`}
            >
              <span>🎒 Equipe ({state.party.length}/6) & PC ({state.pc.length})</span>
            </button>

            <button
              onClick={() => setMobileSection('split')}
              className={`flex items-center justify-center gap-1.5 py-2 px-1 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                mobileSection === 'split' ? 'bg-cyan-600 text-white shadow' : 'bg-zinc-950 text-zinc-400'
              }`}
            >
              <span>📐 Tudo Junto</span>
            </button>
          </div>
        </>
      )}

      {/* CRT Retro Screen Overlay (Clean Bezel & Vignette — Scanlines permanently removed) */}
      {state.settings.crtEffect && state.settings.crtEffect !== 'off' && (
        <div
          className={`crt-screen-overlay crt-${state.settings.crtEffect} pointer-events-none fixed inset-0 z-[9999] overflow-hidden`}
          aria-hidden="true"
        >
          <div className="crt-curvature-vignette" />
        </div>
      )}

      {/* Floating Keyboard Shortcuts Trigger Button */}
      <button
        onClick={() => {
          playButtonSound();
          setShowShortcutsModal(true);
        }}
        className="fixed bottom-3 right-3 z-30 p-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 text-zinc-300 hover:text-amber-300 border border-zinc-800 hover:border-amber-500/50 shadow-xl flex items-center gap-1.5 text-xs font-mono transition cursor-pointer backdrop-blur-md active:scale-95 group"
        title="Atalhos de Teclado (Pressione ?)"
      >
        <Keyboard size={14} className="text-amber-400 group-hover:scale-110 transition-transform" />
        <span className="hidden sm:inline font-bold">Atalhos</span>
        <kbd className="px-1 py-0.2 rounded bg-zinc-950 border border-zinc-700 text-[10px] text-zinc-400">?</kbd>
      </button>

      {/* Keyboard Shortcuts Modal */}
      <KeyboardShortcutsModal
        isOpen={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />

      {/* Status & Timed Effects Panel Modal */}
      <StatusEffectsPanelModal
        isOpen={showStatusModal}
        onClose={() => setShowStatusModal(false)}
        onShowToast={showToast}
        onOpenShop={() => {
          setShowStatusModal(false);
          handleOpenModal('shop');
        }}
        onOpenDaycare={() => {
          setShowStatusModal(false);
          handleOpenModal('mastery');
        }}
      />

      {/* Offline Progress / Welcome Back Modal */}
      {offlineReport && (
        <div
          className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={dismissOfflineReport}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-zinc-950 border border-indigo-500/40 shadow-2xl p-5 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-white flex items-center gap-2">
                  <span>🌙</span>
                  <span>Bem-vindo de volta!</span>
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Sua equipe continuou treinando em <strong className="text-indigo-300">{offlineReport.routeName}</strong> por{' '}
                  <strong className="text-white">
                    {offlineReport.elapsedSeconds >= 3600
                      ? `${Math.floor(offlineReport.elapsedSeconds / 3600)}h ${Math.floor((offlineReport.elapsedSeconds % 3600) / 60)}m`
                      : `${Math.floor(offlineReport.elapsedSeconds / 60)} min`}
                  </strong>.
                </p>
              </div>
              <button
                onClick={dismissOfflineReport}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                <div className="text-[10px] uppercase font-bold text-zinc-400">Vitórias</div>
                <div className="text-lg font-black font-mono text-emerald-400 mt-0.5">
                  +{offlineReport.kills.toLocaleString()}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                <div className="text-[10px] uppercase font-bold text-zinc-400">Ouro</div>
                <div className="text-lg font-black font-mono text-amber-400 mt-0.5">
                  +₽{offlineReport.dollarsEarned.toLocaleString()}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
                <div className="text-[10px] uppercase font-bold text-zinc-400">XP / Poké</div>
                <div className="text-lg font-black font-mono text-cyan-400 mt-0.5">
                  +{offlineReport.xpPerPokemon.toLocaleString()}
                </div>
              </div>
            </div>

            {(offlineReport.levelsGained > 0 || offlineReport.evolvedNames.length > 0) && (
              <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-xs text-indigo-200 space-y-1">
                {offlineReport.levelsGained > 0 && (
                  <div>⬆️ Sua equipe subiu <strong>+{offlineReport.levelsGained}</strong> níveis!</div>
                )}
                {offlineReport.evolvedNames.length > 0 && (
                  <div>✨ Evoluções: <strong>{offlineReport.evolvedNames.join(', ')}</strong></div>
                )}
              </div>
            )}

            <button
              onClick={() => {
                playButtonSound();
                dismissOfflineReport();
              }}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider transition cursor-pointer"
            >
              Continuar Aventura
            </button>
          </div>
        </div>
      )}

      {/* Non-blocking Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export function App() {
  return (
    <GameProvider>
      <MainDashboard />
    </GameProvider>
  );
}

export default App;
