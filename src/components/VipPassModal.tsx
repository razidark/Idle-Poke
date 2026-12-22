import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameContext } from '../store/GameContext';
import { playButtonSound, playLevelUpSound, playUiClickSound } from '../utils/audio';
import { getGameStagesProgress, TOTAL_GAME_STAGES } from '../engine/combat';
import { ROUTES } from '../data/pokemon';
import {
  Crown,
  Sparkles,
  Zap,
  TrendingUp,
  Coins,
  CheckCircle2,
  Lock,
  ChevronRight,
  X,
  Award,
  Trophy,
  MapPin,
  Flame,
  Swords,
  ChevronDown,
  RotateCcw,
  Check,
  Compass
} from 'lucide-react';

interface VipPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

export interface PassMilestone {
  level: number;
  freeReward: { type: 'dollars' | 'pokeBall' | 'greatBall' | 'ultraBall' | 'potion' | 'rareCandy'; amount: number; label: string };
  vipReward: { type: 'ultraBall' | 'masterBall' | 'rareCandy' | 'fireStone' | 'waterStone' | 'thunderStone' | 'dollars'; amount: number; label: string };
}

export const PASS_MILESTONES: PassMilestone[] = [
  { level: 1, freeReward: { type: 'pokeBall', amount: 10, label: '10 Poké Balls' }, vipReward: { type: 'ultraBall', amount: 5, label: '5 Ultra Balls' } },
  { level: 2, freeReward: { type: 'dollars', amount: 1000, label: '₽1.000 Ouro' }, vipReward: { type: 'rareCandy', amount: 2, label: '2 Rare Candies' } },
  { level: 3, freeReward: { type: 'potion', amount: 5, label: '5 Poções' }, vipReward: { type: 'fireStone', amount: 1, label: '1 Fire Stone' } },
  { level: 4, freeReward: { type: 'greatBall', amount: 8, label: '8 Great Balls' }, vipReward: { type: 'ultraBall', amount: 8, label: '8 Ultra Balls' } },
  { level: 5, freeReward: { type: 'dollars', amount: 2500, label: '₽2.500 Ouro' }, vipReward: { type: 'rareCandy', amount: 3, label: '3 Rare Candies' } },
  { level: 6, freeReward: { type: 'pokeBall', amount: 15, label: '15 Poké Balls' }, vipReward: { type: 'waterStone', amount: 1, label: '1 Water Stone' } },
  { level: 7, freeReward: { type: 'potion', amount: 8, label: '8 Poções' }, vipReward: { type: 'dollars', amount: 10000, label: '₽10.000 Ouro' } },
  { level: 8, freeReward: { type: 'greatBall', amount: 12, label: '12 Great Balls' }, vipReward: { type: 'thunderStone', amount: 1, label: '1 Thunder Stone' } },
  { level: 9, freeReward: { type: 'dollars', amount: 5000, label: '₽5.000 Ouro' }, vipReward: { type: 'rareCandy', amount: 4, label: '4 Rare Candies' } },
  { level: 10, freeReward: { type: 'greatBall', amount: 15, label: '15 Great Balls' }, vipReward: { type: 'masterBall', amount: 1, label: '🟣 1 Master Ball' } },
  { level: 11, freeReward: { type: 'dollars', amount: 7500, label: '₽7.500 Ouro' }, vipReward: { type: 'ultraBall', amount: 15, label: '15 Ultra Balls' } },
  { level: 12, freeReward: { type: 'potion', amount: 10, label: '10 Poções' }, vipReward: { type: 'rareCandy', amount: 5, label: '5 Rare Candies' } },
  { level: 13, freeReward: { type: 'greatBall', amount: 20, label: '20 Great Balls' }, vipReward: { type: 'dollars', amount: 20000, label: '₽20.000 Ouro' } },
  { level: 14, freeReward: { type: 'dollars', amount: 10000, label: '₽10.000 Ouro' }, vipReward: { type: 'rareCandy', amount: 5, label: '5 Rare Candies' } },
  { level: 15, freeReward: { type: 'greatBall', amount: 25, label: '25 Great Balls' }, vipReward: { type: 'ultraBall', amount: 20, label: '20 Ultra Balls' } },
  { level: 16, freeReward: { type: 'dollars', amount: 15000, label: '₽15.000 Ouro' }, vipReward: { type: 'rareCandy', amount: 6, label: '6 Rare Candies' } },
  { level: 17, freeReward: { type: 'pokeBall', amount: 30, label: '30 Poké Balls' }, vipReward: { type: 'dollars', amount: 35000, label: '₽35.000 Ouro' } },
  { level: 18, freeReward: { type: 'greatBall', amount: 30, label: '30 Great Balls' }, vipReward: { type: 'ultraBall', amount: 25, label: '25 Ultra Balls' } },
  { level: 19, freeReward: { type: 'dollars', amount: 20000, label: '₽20.000 Ouro' }, vipReward: { type: 'rareCandy', amount: 8, label: '8 Rare Candies' } },
  { level: 20, freeReward: { type: 'ultraBall', amount: 20, label: '20 Ultra Balls' }, vipReward: { type: 'masterBall', amount: 2, label: '👑 2x Master Balls' } }
];

export const VipPassModal: React.FC<VipPassModalProps> = ({ isOpen, onClose, onShowToast }) => {
  const { state, dispatch } = useGameContext();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'STAGES' | 'REWARDS'>('OVERVIEW');
  const [stageFilter, setStageFilter] = useState<'ALL' | 'PENDING' | 'CLEARED'>('ALL');
  const [showDevTools, setShowDevTools] = useState<boolean>(false);

  const progress = useMemo(() => getGameStagesProgress(state), [state]);
  const {
    totalStages,
    clearedCount,
    isAllCleared,
    pendingStages,
    hasChampionBadge,
    progressPercent,
    stages,
    clearedGyms,
    totalGyms,
    clearedRaids,
    totalRaids,
    clearedRoutes,
    totalRoutes
  } = progress;

  if (!isOpen) return null;

  const vip = state.vipPass || {
    active: false,
    tier: 'free',
    level: 1,
    xp: 0,
    claimedMilestones: []
  };

  const isVip = Boolean(vip.active && isAllCleared);
  const currentLevel = vip.level || 1;
  const currentXp = vip.xp || 0;
  const xpNeeded = currentLevel * 100;
  const xpProgress = Math.min(100, Math.floor((currentXp / xpNeeded) * 100));
  const claimedList = vip.claimedMilestones || [];

  const handleToggleSpeedFromModal = (spd: number) => {
    playButtonSound();
    if (spd === 3 && !isVip) {
      onShowToast(`👑 A velocidade 3x Turbo é exclusiva para Campeões! Zere todas as fases para desbloquear (${clearedCount}/${totalStages} concluídas).`, 'warn');
      return;
    }
    dispatch(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        gameSpeed: spd
      }
    }));
    onShowToast(`⚡ Velocidade definida para ${spd}x${spd === 3 ? ' [3x Turbo Campeão 👑]' : spd === 2 ? ' [2x Rápido]' : ' [1x Padrão]'}`, 'info');
  };

  const handleNavigateToRoute = (routeId: number) => {
    playButtonSound();
    const route = ROUTES[routeId];
    if (!route) return;
    dispatch(prev => ({
      ...prev,
      currentRoute: routeId,
      enemy: null,
      logs: [
        `📍 Viajou diretamente para a Fase #${routeId}: ${route.name}!`,
        ...prev.logs
      ].slice(0, 50)
    }));
    onShowToast(`📍 Viajou para a Fase #${routeId}: ${route.name}!`, 'info');
    onClose();
  };

  const handleSimulateGameComplete = () => {
    playLevelUpSound();
    dispatch(prev => {
      const allRouteKills: Record<number, number> = {};
      for (let i = 1; i <= 32; i++) {
        allRouteKills[i] = Math.max(10, prev.routeKills?.[i] || 10);
      }
      const allBadges = Array.from(new Set([
        ...(prev.badges || []),
        'Boulder Badge',
        'Cascade Badge',
        'Thunder Badge',
        'Rainbow Badge',
        'Silph Co. Honor',
        'Marsh Badge',
        'Soul Badge',
        'Volcano Badge',
        'Earth Badge',
        'Champion Trophy'
      ]));

      return {
        ...prev,
        routeKills: allRouteKills,
        badges: allBadges,
        vipPass: {
          ...(prev.vipPass || { level: 1, xp: 0, claimedMilestones: [] }),
          active: true,
          tier: 'vip',
          purchasedAt: Date.now()
        },
        settings: {
          ...prev.settings,
          gameSpeed: 2
        },
        logs: [
          `👑🏆 [TESTE / SIMULAÇÃO] Todas as 32 fases de Kanto foram concluídas! Status Premium e velocidade 2x desbloqueados!`,
          ...prev.logs
        ].slice(0, 50)
      };
    });
    onShowToast('🎉 Simulação: Todas as 32 fases foram concluídas! Status Premium e velocidade 2x ativados!', 'success');
  };

  const handleResetStagesProgress = () => {
    playButtonSound();
    dispatch(prev => {
      return {
        ...prev,
        routeKills: { 1: 0 },
        currentRoute: 1,
        badges: (prev.badges || []).filter(b => b !== 'Champion Trophy'),
        vipPass: {
          ...(prev.vipPass || { level: 1, xp: 0, claimedMilestones: [] }),
          active: false,
          tier: 'free'
        },
        settings: {
          ...prev.settings,
          gameSpeed: 1
        },
        logs: [
          `🔄 [TESTE] Progresso das fases resetado para a Rota 1. Status Premium bloqueado.`,
          ...prev.logs
        ].slice(0, 50)
      };
    });
    onShowToast('🔄 Progresso das fases resetado para Rota 1. Status Premium bloqueado.', 'info');
  };

  const handleClaimMilestone = (m: PassMilestone) => {
    playUiClickSound();
    if (m.level > currentLevel) return;
    if (claimedList.includes(m.level)) return;

    dispatch(prev => {
      const curInv = { ...prev.inventory };
      const curVip = { ...(prev.vipPass || vip) };
      const nextClaimed = [...(curVip.claimedMilestones || []), m.level];

      // Give Free reward
      if (m.freeReward.type === 'dollars') {
        curInv.pokeDollars += m.freeReward.amount;
      } else {
        curInv[m.freeReward.type] = (curInv[m.freeReward.type] || 0) + m.freeReward.amount;
      }

      // If VIP, also give VIP reward
      if (isVip) {
        if (m.vipReward.type === 'dollars') {
          curInv.pokeDollars += m.vipReward.amount;
        } else {
          curInv[m.vipReward.type] = (curInv[m.vipReward.type] || 0) + m.vipReward.amount;
        }
      }

      return {
        ...prev,
        inventory: curInv,
        vipPass: {
          ...curVip,
          claimedMilestones: nextClaimed
        }
      };
    });

    onShowToast(`🎁 Nível ${m.level} resgatado com sucesso!`, 'success');
  };

  const handleClaimAllAvailable = () => {
    playButtonSound();
    const available = PASS_MILESTONES.filter(m => m.level <= currentLevel && !claimedList.includes(m.level));
    if (available.length === 0) {
      onShowToast('Nenhuma recompensa pendente para resgatar.', 'info');
      return;
    }

    dispatch(prev => {
      const curInv = { ...prev.inventory };
      const curVip = { ...(prev.vipPass || vip) };
      const newClaimed = [...(curVip.claimedMilestones || [])];

      for (const m of available) {
        newClaimed.push(m.level);
        if (m.freeReward.type === 'dollars') {
          curInv.pokeDollars += m.freeReward.amount;
        } else {
          curInv[m.freeReward.type] = (curInv[m.freeReward.type] || 0) + m.freeReward.amount;
        }

        if (isVip) {
          if (m.vipReward.type === 'dollars') {
            curInv.pokeDollars += m.vipReward.amount;
          } else {
            curInv[m.vipReward.type] = (curInv[m.vipReward.type] || 0) + m.vipReward.amount;
          }
        }
      }

      return {
        ...prev,
        inventory: curInv,
        vipPass: {
          ...curVip,
          claimedMilestones: newClaimed
        }
      };
    });

    playLevelUpSound();
    onShowToast(`🎉 Todas as recompensas pendentes foram resgatadas!`, 'success');
  };

  const filteredStages = stages.filter(s => {
    if (stageFilter === 'PENDING') return !s.isCleared;
    if (stageFilter === 'CLEARED') return s.isCleared;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-black/85 backdrop-blur-md animate-fade-in">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="w-full max-w-3xl rounded-2xl border-2 border-amber-500/80 bg-zinc-950/98 shadow-[0_25px_80px_rgba(0,0,0,0.95),0_0_60px_rgba(245,158,11,0.25)] flex flex-col max-h-[94vh] overflow-hidden"
      >
        {/* Canopy Header */}
        <div className="relative bg-gradient-to-r from-amber-700 via-amber-600 to-yellow-600 px-4 py-3 border-b-2 border-amber-300 flex items-center justify-between gap-3 shrink-0 text-white shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-black/30 border border-white/40 flex items-center justify-center shadow-inner text-amber-200 shrink-0">
              <Crown size={26} className={isVip ? 'animate-bounce text-yellow-300' : 'text-amber-200'} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-sm sm:text-base uppercase tracking-wider drop-shadow">
                  Status Premium & Passe VIP
                </h3>
                <span
                  className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-full border shadow-sm flex items-center gap-1 ${
                    isVip
                      ? 'bg-amber-400 text-zinc-950 border-amber-200 animate-pulse'
                      : 'bg-black/50 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {isVip ? (
                    <>
                      <Crown size={11} className="fill-zinc-950" />
                      <span>👑 PREMIUM VITALÍCIO</span>
                    </>
                  ) : (
                    <>
                      <Lock size={11} />
                      <span>🔒 BLOQUEADO ({clearedCount}/{totalStages} Fases)</span>
                    </>
                  )}
                </span>
              </div>
              <p className="text-[11px] text-amber-100/90 font-medium leading-tight">
                Requisito Supremo: Termine todas as 32 fases de Kanto para se tornar um Treinador Premium vitalício!
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-zinc-800 bg-zinc-900/80 px-3 pt-2 gap-2 shrink-0 overflow-x-auto">
          <button
            onClick={() => { playUiClickSound(); setActiveTab('OVERVIEW'); }}
            className={`px-3 py-1.5 rounded-t-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'OVERVIEW'
                ? 'bg-zinc-950 text-amber-400 border-t border-x border-zinc-800'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Crown size={14} />
            <span>Visão Geral & Vantagens</span>
          </button>

          <button
            onClick={() => { playUiClickSound(); setActiveTab('STAGES'); }}
            className={`px-3 py-1.5 rounded-t-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'STAGES'
                ? 'bg-zinc-950 text-amber-400 border-t border-x border-zinc-800'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Compass size={14} />
            <span>Progresso das Fases ({clearedCount}/{totalStages})</span>
            {isAllCleared ? (
              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.2 rounded font-mono font-black">✓ 100%</span>
            ) : (
              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded font-mono font-black">{progressPercent}%</span>
            )}
          </button>

          <button
            onClick={() => { playUiClickSound(); setActiveTab('REWARDS'); }}
            className={`px-3 py-1.5 rounded-t-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'REWARDS'
                ? 'bg-zinc-950 text-amber-400 border-t border-x border-zinc-800'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Award size={14} />
            <span>Trilha de Recompensas (Nv.{currentLevel})</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-3.5 sm:p-5 flex-1 overflow-y-auto space-y-4">
          
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-4 animate-fade-in">
              {/* Premium Status Banner */}
              <div className={`p-4 rounded-2xl border-2 transition-all relative overflow-hidden shadow-xl ${
                isVip
                  ? 'bg-gradient-to-r from-amber-950/80 via-yellow-950/50 to-stone-950 border-amber-400 shadow-[0_0_35px_rgba(245,158,11,0.25)]'
                  : 'bg-gradient-to-r from-zinc-900 via-zinc-950 to-zinc-900 border-amber-500/40'
              }`}>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
                  <div className="flex items-center gap-3.5">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border-2 ${
                      isVip
                        ? 'bg-amber-500/20 border-amber-300 text-amber-300 shadow-[0_0_25px_#f59e0b]'
                        : 'bg-zinc-900 border-amber-500/40 text-amber-400'
                    }`}>
                      {isVip ? <Crown size={32} className="animate-bounce" /> : <Lock size={28} />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-sm sm:text-base text-zinc-100">
                          {isVip ? '👑 STATUS PREMIUM DESBLOQUEADO VITALÍCIO!' : '🔒 Status Premium: Bloqueado'}
                        </span>
                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                          isVip
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        }`}>
                          {isVip ? '✓ Jogo 100% Zerado' : 'Requisito: Zerar o Jogo'}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-300 mt-1 max-w-lg leading-relaxed">
                        {isVip
                          ? 'Parabéns, Campeão Supremo! Você concluiu com sucesso todas as 32 fases de Kanto. A velocidade 3x Turbo Campeão, +35% EXP, +50% Ouro e a trilha VIP estão liberadas para sempre!'
                          : `Para se tornar um Treinador Campeão e desbloquear a velocidade 3x Turbo (0.85s), conclua todas as ${totalStages} fases do jogo. Atualmente você concluiu ${clearedCount} de ${totalStages} fases.`}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-center sm:items-end gap-2 shrink-0 w-full sm:w-auto">
                    {isVip ? (
                      <div className="flex flex-col items-center sm:items-end gap-1.5 w-full">
                        <span className="text-[11px] font-mono text-amber-300 font-bold">Alternar Velocidade de Batalha:</span>
                        <div className="flex items-center bg-zinc-900 border border-amber-500/50 rounded-xl p-1 gap-1">
                          <button
                            onClick={() => handleToggleSpeedFromModal(1)}
                            className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold transition cursor-pointer ${
                              state.settings.gameSpeed === 1
                                ? 'bg-cyan-500 text-black font-black'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            1x
                          </button>
                          <button
                            onClick={() => handleToggleSpeedFromModal(2)}
                            className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold transition cursor-pointer ${
                              state.settings.gameSpeed === 2
                                ? 'bg-emerald-400 text-black font-black'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            2x
                          </button>
                          <button
                            onClick={() => handleToggleSpeedFromModal(3)}
                            className={`px-3 py-1 rounded-lg font-mono text-xs font-black transition cursor-pointer flex items-center gap-1 ${
                              state.settings.gameSpeed === 3
                                ? 'bg-amber-400 text-black shadow-[0_0_10px_#f59e0b]'
                                : 'text-amber-400 hover:bg-amber-500/20'
                            }`}
                          >
                            <span>3x Turbo</span>
                            <span>👑</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setActiveTab('STAGES')}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-lg shadow-amber-950/60 cursor-pointer active:scale-95"
                      >
                        <Compass size={16} />
                        <span>Ver Fases Pendentes ({pendingStages.length})</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Ambient glow */}
                <div className="absolute top-0 right-0 w-44 h-44 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
              </div>

              {/* Progress Bar towards Premium */}
              <div className="p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy size={18} className="text-amber-400" />
                    <span className="font-extrabold text-sm text-zinc-100 uppercase tracking-wide">
                      Requisito de Desbloqueio Premium: Zerar o Jogo
                    </span>
                  </div>
                  <span className="font-mono text-xs font-black text-amber-300">
                    {clearedCount} / {totalStages} Fases Concluídas ({progressPercent}%)
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-zinc-950 h-3.5 rounded-full overflow-hidden border border-zinc-800 relative">
                  <motion.div
                    className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 shadow-[0_0_12px_#f59e0b]"
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                  />
                </div>

                {/* Category mini counters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div className="p-2 rounded-xl bg-zinc-950/60 border border-zinc-800 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">🌲 Rotas:</span>
                    <span className="font-mono font-bold text-zinc-200">{clearedRoutes}/{totalRoutes}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-zinc-950/60 border border-zinc-800 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">🏛️ Ginásios:</span>
                    <span className="font-mono font-bold text-amber-300">{clearedGyms}/{totalGyms}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-zinc-950/60 border border-zinc-800 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">⚡ Raids Lendárias:</span>
                    <span className="font-mono font-bold text-indigo-300">{clearedRaids}/{totalRaids}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-zinc-950/60 border border-zinc-800 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">🏆 Liga Índigo:</span>
                    <span className={`font-mono font-bold ${hasChampionBadge ? 'text-emerald-400' : 'text-zinc-500'}`}>
                      {hasChampionBadge ? '✓ Vencida' : 'Pendente'}
                    </span>
                  </div>
                </div>
              </div>

              {/* VIP Perks Grid */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-amber-400" /> Vantagens Exclusivas ao se Tornar Premium
                  </span>
                  <span className={`text-[10px] font-mono ${isVip ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {isVip ? '✓ Todas as Vantagens Ativas' : 'Liberadas ao Zerar o Jogo'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {/* 1. 2x Speed */}
                  <div className={`p-3 rounded-xl border flex flex-col justify-between ${
                    isVip ? 'bg-amber-950/20 border-amber-500/50 ring-1 ring-amber-500/30' : 'bg-zinc-900/50 border-zinc-800 opacity-80'
                  }`}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        <Zap size={16} />
                      </div>
                      <div>
                        <span className="font-extrabold text-xs text-zinc-100 block">Velocidade 2x Turbo</span>
                        <span className="text-[9px] font-mono text-amber-300">Exclusivo Premium</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Batalhas aceleradas em 1.8s de recarga (dobro da velocidade normal de 3.6s dos jogadores gratuitos).
                    </p>
                  </div>

                  {/* 2. +35% EXP */}
                  <div className={`p-3 rounded-xl border flex flex-col justify-between ${
                    isVip ? 'bg-indigo-950/20 border-indigo-500/50' : 'bg-zinc-900/50 border-zinc-800 opacity-80'
                  }`}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                        <TrendingUp size={16} />
                      </div>
                      <div>
                        <span className="font-extrabold text-xs text-zinc-100 block">+35% EXP Bônus</span>
                        <span className="text-[9px] font-mono text-indigo-300">Toda a Equipe</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Ganho permanente de experiência aumentado para evoluir seu time muito mais rápido.
                    </p>
                  </div>

                  {/* 3. +50% Gold */}
                  <div className={`p-3 rounded-xl border flex flex-col justify-between ${
                    isVip ? 'bg-emerald-950/20 border-emerald-500/50' : 'bg-zinc-900/50 border-zinc-800 opacity-80'
                  }`}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        <Coins size={16} />
                      </div>
                      <div>
                        <span className="font-extrabold text-xs text-zinc-100 block">+50% Ouro em Dobro</span>
                        <span className="text-[9px] font-mono text-emerald-300">PokéDollars</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Multiplicador permanente de 1.5x de ouro recebido em cada vitória de combate.
                    </p>
                  </div>

                  {/* 4. +50% Shiny Chance */}
                  <div className={`p-3 rounded-xl border flex flex-col justify-between ${
                    isVip ? 'bg-fuchsia-950/20 border-fuchsia-500/50' : 'bg-zinc-900/50 border-zinc-800 opacity-80'
                  }`}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <div className="p-1.5 rounded-lg bg-fuchsia-500/20 text-fuchsia-400 border border-fuchsia-500/30">
                        <Sparkles size={16} />
                      </div>
                      <div>
                        <span className="font-extrabold text-xs text-zinc-100 block">Radar Shiny +50%</span>
                        <span className="text-[9px] font-mono text-fuchsia-300">Raridade Elevada</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      1.5x mais chance de encontrar Pokémon brilhantes selvagens para a sua Pokédex.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: STAGES PROGRESSION TRACKER */}
          {activeTab === 'STAGES' && (
            <div className="space-y-3.5 animate-fade-in">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-zinc-900/80 p-3 rounded-xl border border-zinc-800">
                <div>
                  <h4 className="font-black text-sm text-zinc-100 flex items-center gap-2">
                    <Compass size={16} className="text-amber-400" />
                    <span>Catálogo das 32 Fases da Jornada de Kanto</span>
                  </h4>
                  <p className="text-[11px] text-zinc-400">
                    Derrote pelo menos 10 Pokémon em cada rota (ou os chefes de ginásio/raid) para concluir a fase.
                  </p>
                </div>

                {/* Filter buttons */}
                <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-lg border border-zinc-800 shrink-0">
                  <button
                    onClick={() => { playUiClickSound(); setStageFilter('ALL'); }}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                      stageFilter === 'ALL' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Todas ({totalStages})
                  </button>
                  <button
                    onClick={() => { playUiClickSound(); setStageFilter('PENDING'); }}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                      stageFilter === 'PENDING' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Pendentes ({pendingStages.length})
                  </button>
                  <button
                    onClick={() => { playUiClickSound(); setStageFilter('CLEARED'); }}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                      stageFilter === 'CLEARED' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Concluídas ({clearedCount})
                  </button>
                </div>
              </div>

              {/* Stages List */}
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {filteredStages.map((stage) => {
                  const isCurrent = state.currentRoute === stage.number;
                  return (
                    <div
                      key={stage.number}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition ${
                        stage.isCleared
                          ? 'bg-zinc-950/70 border-emerald-500/30 hover:border-emerald-500/50'
                          : stage.isUnlocked
                          ? 'bg-amber-950/20 border-amber-500/40 ring-1 ring-amber-500/20'
                          : 'bg-zinc-950/40 border-zinc-800/60 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {/* Number badge */}
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono font-black text-xs shrink-0 border ${
                          stage.isCleared
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                            : stage.isUnlocked
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                        }`}>
                          #{stage.number}
                        </div>

                        {/* Title and details */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs sm:text-sm text-zinc-100 truncate">
                              {stage.name}
                            </span>
                            <span className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                              stage.type === 'gym'
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                : stage.type === 'raid'
                                ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                                : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                            }`}>
                              {stage.type === 'gym' ? '🏛️ Ginásio' : stage.type === 'raid' ? '⚡ Raid' : '🌲 Rota'}
                            </span>
                            {isCurrent && (
                              <span className="text-[9px] font-mono font-black bg-cyan-500 text-black px-1.5 py-0.2 rounded">
                                VOCÊ ESTÁ AQUI
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate flex items-center gap-2 mt-0.5">
                            {stage.leaderName && <span className="text-amber-200/90 font-medium">Líder: {stage.leaderName}</span>}
                            {stage.landmarkName && <span className="truncate">{stage.landmarkName}</span>}
                          </div>
                        </div>
                      </div>

                      {/* Status / Action */}
                      <div className="flex items-center gap-2 shrink-0">
                        {stage.isCleared ? (
                          <div className="flex items-center gap-1.5 text-emerald-400 font-mono text-xs font-bold bg-emerald-950/40 border border-emerald-800/60 px-2.5 py-1 rounded-lg">
                            <CheckCircle2 size={14} />
                            <span>Concluída ({stage.kills}v)</span>
                          </div>
                        ) : stage.isUnlocked ? (
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono text-amber-300">
                              {stage.kills}/10
                            </span>
                            {!isCurrent && (
                              <button
                                onClick={() => handleNavigateToRoute(stage.number)}
                                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs flex items-center gap-1 transition cursor-pointer shadow active:scale-95"
                              >
                                <MapPin size={12} />
                                <span>Batalhar</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] font-mono text-zinc-500 flex items-center gap-1 bg-zinc-900 px-2 py-1 rounded border border-zinc-800">
                            <Lock size={12} /> Bloqueada
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: BATTLE PASS REWARDS TRACK */}
          {activeTab === 'REWARDS' && (
            <div className="space-y-3.5 animate-fade-in">
              {/* Level XP Bar */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-sm text-white uppercase">
                      Passe de Batalha de Kanto
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-xs font-black border border-amber-500/40">
                      Nível {currentLevel} / 20
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400">
                    Derrote Pokémon selvagens e líderes (+20 XP por vitória) para subir o passe de nível!
                  </span>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <div className="flex-1 sm:w-44">
                    <div className="flex justify-between text-[10px] font-mono text-zinc-400 mb-1">
                      <span>XP do Passe:</span>
                      <span className="font-bold text-amber-300">{currentXp} / {xpNeeded} XP</span>
                    </div>
                    <div className="w-full bg-zinc-950 h-2.5 rounded-full overflow-hidden border border-zinc-800">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-300 shadow-[0_0_8px_#f59e0b]"
                        style={{ width: `${xpProgress}%` }}
                      />
                    </div>
                  </div>

                  <button
                    onClick={handleClaimAllAvailable}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition shrink-0 cursor-pointer active:scale-95"
                  >
                    Resgatar Todos
                  </button>
                </div>
              </div>

              {/* Milestones List */}
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {PASS_MILESTONES.map((m) => {
                  const isReached = currentLevel >= m.level;
                  const isClaimed = claimedList.includes(m.level);

                  return (
                    <div
                      key={m.level}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 transition ${
                        isClaimed
                          ? 'bg-zinc-950/60 border-zinc-800/80 opacity-70'
                          : isReached
                          ? 'bg-amber-950/20 border-amber-400/80 shadow-md ring-1 ring-amber-400/30'
                          : 'bg-zinc-950/40 border-zinc-800/50'
                      }`}
                    >
                      {/* Level Number */}
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono font-black text-xs border ${
                          isReached
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                        }`}>
                          #{m.level}
                        </div>

                        {/* Free Reward */}
                        <div className="flex flex-col min-w-[120px]">
                          <span className="text-[9px] font-mono uppercase text-zinc-500 font-bold">Grátis</span>
                          <span className="text-xs font-bold text-zinc-200">{m.freeReward.label}</span>
                        </div>
                      </div>

                      {/* VIP Reward */}
                      <div className="flex items-center gap-2 min-w-0 flex-1 justify-center sm:justify-start">
                        <div className={`p-1 rounded-md ${isVip ? 'bg-amber-500/20 text-amber-300' : 'bg-zinc-900 text-zinc-600'}`}>
                          {isVip ? <Crown size={14} /> : <Lock size={14} />}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-[9px] font-mono uppercase text-amber-400/80 font-bold flex items-center gap-1">
                            👑 Trilha VIP {isVip && '✓'}
                          </span>
                          <span className={`text-xs font-black truncate ${isVip ? 'text-amber-300' : 'text-zinc-500'}`}>
                            {m.vipReward.label}
                          </span>
                        </div>
                      </div>

                      {/* Claim Button */}
                      <div className="shrink-0">
                        {isClaimed ? (
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-500 text-[10px] font-mono font-bold flex items-center gap-1">
                            <CheckCircle2 size={12} className="text-emerald-500" /> Resgatado
                          </span>
                        ) : isReached ? (
                          <button
                            onClick={() => handleClaimMilestone(m)}
                            className="px-3 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-zinc-950 font-black text-[11px] shadow-sm cursor-pointer active:scale-95"
                          >
                            Resgatar
                          </button>
                        ) : (
                          <span className="px-2 py-1 text-[10px] font-mono text-zinc-600">
                            Bloqueado
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Dev / Testing simulation tools */}
          <div className="border border-zinc-800/80 rounded-xl bg-zinc-950/60 p-2.5 text-xs">
            <button
              onClick={() => setShowDevTools(!showDevTools)}
              className="w-full flex items-center justify-between text-zinc-400 hover:text-zinc-200 font-mono text-[11px] cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <RotateCcw size={13} className="text-amber-400" />
                <span>🧪 Ferramentas de Teste e Simulação de Fases (Debug)</span>
              </span>
              <ChevronDown size={14} className={`transform transition-transform ${showDevTools ? 'rotate-180' : ''}`} />
            </button>

            {showDevTools && (
              <div className="mt-2.5 pt-2.5 border-t border-zinc-800/80 flex flex-wrap gap-2">
                <button
                  onClick={handleSimulateGameComplete}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-mono font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Trophy size={13} />
                  <span>⚡ Concluir Todas as 32 Fases (Zerar Jogo)</span>
                </button>
                <button
                  onClick={handleResetStagesProgress}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 font-mono text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>🔄 Resetar Progresso para Fase #1</span>
                </button>
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="p-3 bg-zinc-900/90 border-t border-zinc-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Award size={14} className="text-amber-400" />
            <span>
              {isAllCleared
                ? '👑 Status Premium Permanente Ativo (Campeão de Kanto)'
                : `Progresso: ${clearedCount}/${totalStages} fases concluídas (${progressPercent}%)`}
            </span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </motion.div>
    </div>
  );
};
