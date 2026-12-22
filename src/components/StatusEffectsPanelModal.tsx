import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Clock, Sparkles, Sword, Hand, ShoppingBag, Coins, CloudSun, Heart, Egg, Crown, Zap, Activity } from 'lucide-react';
import { useGameContext } from '../store/GameContext';
import {
  getWeatherInfo,
  getTimeOfDayInfo,
  getFormattedRealClock,
  getRegionForRoute
} from '../engine/weather';
import { getTypeColor } from '../utils/colors';
import { playUiClickSound, playLevelUpSound } from '../utils/audio';

interface StatusEffectsPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
  onOpenShop?: () => void;
  onOpenDaycare?: () => void;
}

interface QuickTimedBooster {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  cost: number;
  durationSeconds: number;
  multiplier: number;
  type: 'exp' | 'attack' | 'click';
  bonusText: string;
  desc: string;
}

const QUICK_TIMED_BOOSTERS: QuickTimedBooster[] = [
  {
    id: 'luckyEgg',
    name: 'Ovo da Sorte (Amuleto de EXP)',
    shortName: 'Ovo da Sorte',
    icon: '🥚',
    cost: 800,
    durationSeconds: 300,
    multiplier: 2.0,
    type: 'exp',
    bonusText: '+100% EXP',
    desc: 'Dobra todo o ganho de experiência da equipe por 5 minutos.'
  },
  {
    id: 'xAttack',
    name: 'X-Ataque (Amuleto de Poder)',
    shortName: 'X-Ataque',
    icon: '🗡️',
    cost: 600,
    durationSeconds: 300,
    multiplier: 1.5,
    type: 'attack',
    bonusText: '+50% ATK',
    desc: 'Aumenta o poder de ataque dos seus golpes em +50% por 5 minutos.'
  },
  {
    id: 'clickIncense',
    name: 'Incenso de Toque (Amuleto de Clique)',
    shortName: 'Incenso de Toque',
    icon: '✨',
    cost: 500,
    durationSeconds: 300,
    multiplier: 2.0,
    type: 'click',
    bonusText: '+100% Clique',
    desc: 'Dobra o dano dos cliques manuais contra o oponente por 5 minutos.'
  }
];

const formatCountdown = (totalSecs: number): string => {
  const safe = Math.max(0, Math.floor(totalSecs));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const formatEndClock = (remainingSecs: number): string => {
  const end = new Date(Date.now() + Math.max(0, remainingSecs) * 1000);
  const hh = String(end.getHours()).padStart(2, '0');
  const mm = String(end.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

export const StatusEffectsPanelModal: React.FC<StatusEffectsPanelModalProps> = ({
  isOpen,
  onClose,
  onShowToast,
  onOpenShop,
  onOpenDaycare
}) => {
  const { state, dispatch } = useGameContext();
  const [liveClock, setLiveClock] = useState<string>(() => getFormattedRealClock());

  useEffect(() => {
    if (!isOpen) return;
    setLiveClock(getFormattedRealClock());
    const id = setInterval(() => {
      setLiveClock(getFormattedRealClock());
    }, 5000);
    return () => clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const timedBoosts = state.timedBoosts || [];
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
  const isVip = Boolean(state.vipPass?.active);
  const timeInfo = getTimeOfDayInfo(state.settings.timeOfDayMode);
  const climateRegion = getRegionForRoute(state.currentRoute);
  const weatherInfo = getWeatherInfo(state.currentWeather, state.currentRoute, timeInfo.id);
  const eggs = state.eggs || [];
  const nextEggRemaining =
    eggs.length > 0
      ? Math.min(
          ...eggs.map(e =>
            e.stepsRemaining !== undefined
              ? e.stepsRemaining
              : Math.max(0, e.maxSteps - (e.currentSteps || 0))
          )
        )
      : null;

  // Exact engine multipliers calculation matching src/engine/combat.ts
  const timedExpMult = timedBoosts.filter(b => b.type === 'exp').reduce((acc, b) => acc * b.multiplier, 1);
  const timedAtkMult = timedBoosts.filter(b => b.type === 'attack').reduce((acc, b) => acc * b.multiplier, 1);
  const timedClickMult = timedBoosts.filter(b => b.type === 'click').reduce((acc, b) => acc * b.multiplier, 1);

  const permExpMult = state.inventory.expMultiplier || 1;
  const permAtkMult = state.inventory.attackMultiplier || 1;
  const permClickMult = state.inventory.clickMultiplier || 1;

  const masteryExpMult = 1 + (mastery.expRank || 0) * 0.2;
  const masteryAtkMult = 1 + (mastery.attackRank || 0) * 0.15;
  const masteryGoldMult = 1 + (mastery.goldRank || 0) * 0.25;
  const masteryShinyMult = 1 + (mastery.shinyRank || 0) * 0.5;
  const vipExpMult = isVip ? 1.35 : 1.0;
  const vipGoldMult = isVip ? 1.5 : 1.0;
  const vipShinyMult = isVip ? 1.5 : 1.0;

  const totalExpMult = permExpMult * timedExpMult * masteryExpMult * timeInfo.expBonus * vipExpMult;
  const totalAtkMult = permAtkMult * timedAtkMult * masteryAtkMult;
  const totalClickMult = permClickMult * timedClickMult;
  const totalGoldMult = masteryGoldMult * vipGoldMult;
  const totalShinyMult = weatherInfo.shinyMultiplier * timeInfo.shinyBonus * masteryShinyMult * vipShinyMult;
  const critChancePct = (0.125 + (mastery.critRank || 0) * 0.04) * 100;

  const handleActivateOrExtend = (booster: QuickTimedBooster) => {
    if (state.inventory.pokeDollars < booster.cost) {
      onShowToast(`Dinheiro insuficiente! Você precisa de ₽ ${booster.cost.toLocaleString()}.`, 'warn');
      return;
    }

    playLevelUpSound();

    dispatch(prev => {
      const prevBoost = (prev.timedBoosts || []).find(b => b.id === booster.id);
      const existing = (prev.timedBoosts || []).filter(b => b.id !== booster.id);
      const nextRemaining = (prevBoost?.remainingSeconds || 0) + booster.durationSeconds;
      const nextTotal = Math.max(booster.durationSeconds, nextRemaining);

      return {
        ...prev,
        inventory: {
          ...prev.inventory,
          pokeDollars: prev.inventory.pokeDollars - booster.cost
        },
        timedBoosts: [
          ...existing,
          {
            id: booster.id,
            name: booster.name,
            icon: booster.icon,
            multiplier: booster.multiplier,
            remainingSeconds: nextRemaining,
            totalSeconds: nextTotal,
            type: booster.type
          }
        ],
        logs: [
          `🌟 Amuleto ${prevBoost ? 'Estendido' : 'Ativado'}: ${booster.name} (${formatCountdown(nextRemaining)}).`,
          ...prev.logs
        ].slice(0, 50)
      };
    });

    onShowToast(`🌟 ${booster.shortName} (+5 min) aplicado!`, 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="absolute inset-0" onClick={onClose} />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="relative z-10 w-full max-w-3xl max-h-[90dvh] rounded-2xl border border-zinc-700 bg-zinc-950 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="bg-zinc-900/95 border-b border-zinc-800 px-4 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-purple-950/70 border border-purple-500/50 flex items-center justify-center text-purple-300 shrink-0">
              <Activity size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base text-zinc-100 truncate">
                Painel de Status &amp; Efeitos Temporários
              </h3>
              <p className="text-[11px] text-zinc-400 truncate">
                {timedBoosts.length > 0
                  ? `${timedBoosts.length} ${timedBoosts.length === 1 ? 'efeito ativo' : 'efeitos ativos'} agora`
                  : 'Nenhum amuleto temporário ativo'}
                {' · '}
                {weatherInfo.icon} {weatherInfo.name} ({state.weatherTimer ?? 45}s)
                {' · '}
                Saldo: <span className="text-amber-300 font-mono font-bold">₽ {state.inventory.pokeDollars.toLocaleString()}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenShop && (
              <button
                onClick={() => {
                  playUiClickSound();
                  onOpenShop();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <ShoppingBag size={13} />
                <span className="hidden sm:inline">Abrir Loja</span>
              </button>
            )}
            <button
              onClick={() => {
                playUiClickSound();
                onClose();
              }}
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition cursor-pointer"
              title="Fechar Painel (Esc)"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 overflow-y-auto space-y-5">
          {/* SECTION 1: Active Timed Effects with Live Countdown */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                <Clock size={13} />
                <span>Efeitos Temporários em Andamento</span>
              </h4>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                {timedBoosts.length} ativo{timedBoosts.length === 1 ? '' : 's'}
              </span>
            </div>

            {timedBoosts.length === 0 ? (
              <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800/90 text-center space-y-1">
                <p className="text-xs font-bold text-zinc-300">
                  Nenhum amuleto ou consumível temporário está rodando no momento.
                </p>
                <p className="text-[11px] text-zinc-400">
                  Ative o Ovo da Sorte, X-Ataque ou Incenso de Toque abaixo para acompanhar o cronômetro regressivo aqui e no topo da arena.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {timedBoosts.map(boost => {
                  const totalSecs = boost.totalSeconds || 300;
                  const pct = Math.max(0, Math.min(100, (boost.remainingSeconds / totalSecs) * 100));
                  const bonusPct = Math.round((boost.multiplier - 1) * 100);
                  const quickMatch = QUICK_TIMED_BOOSTERS.find(q => q.id === boost.id);
                  const typeLabel =
                    boost.type === 'exp'
                      ? `+${bonusPct}% EXP`
                      : boost.type === 'attack'
                      ? `+${bonusPct}% Ataque`
                      : boost.type === 'click'
                      ? `+${bonusPct}% Clique`
                      : `${boost.multiplier}x`;

                  return (
                    <div
                      key={boost.id}
                      className="p-3 rounded-xl bg-gradient-to-br from-purple-950/45 via-zinc-900 to-zinc-900 border border-purple-500/50 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-2xl leading-none shrink-0">{boost.icon || '🌟'}</span>
                          <div className="min-w-0">
                            <h5 className="font-extrabold text-xs text-zinc-100 truncate">
                              {boost.name.split(' (')[0]}
                            </h5>
                            <p className="text-[11px] text-emerald-300 font-bold">
                              {typeLabel} · expira às {formatEndClock(boost.remainingSeconds)}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono font-black text-sm text-amber-300 tabular-nums block leading-tight">
                            {formatCountdown(boost.remainingSeconds)}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-400 tabular-nums">
                            de {formatCountdown(totalSecs)}
                          </span>
                        </div>
                      </div>

                      <div className="w-full h-2 rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-purple-500 to-amber-400 transition-all duration-1000"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-zinc-400 font-mono tabular-nums">
                          {Math.round(pct)}% restante
                        </span>
                        {quickMatch ? (
                          <button
                            onClick={() => handleActivateOrExtend(quickMatch)}
                            className="px-2.5 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400/50 text-purple-100 font-bold text-[11px] transition cursor-pointer active:scale-95 tabular-nums"
                          >
                            +5 min (₽ {quickMatch.cost.toLocaleString()})
                          </button>
                        ) : (
                          <span className="text-[10px] text-amber-300 font-semibold">
                            Bônus especial de zona
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* SECTION 2: Quick Activate PokéMart Timed Boosters */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Sparkles size={13} />
                <span>Amuletos Temporários (Ativação Rápida)</span>
              </h4>
              <span className="text-[11px] text-zinc-400">
                Acumula +5 min ao repetir
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {QUICK_TIMED_BOOSTERS.map(item => {
                const active = timedBoosts.find(b => b.id === item.id);
                const canAfford = state.inventory.pokeDollars >= item.cost;

                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                      active
                        ? 'bg-purple-950/25 border-purple-500/50'
                        : 'bg-zinc-900/75 border-zinc-800'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xl leading-none shrink-0">{item.icon}</span>
                          <span className="font-extrabold text-xs text-zinc-100 truncate">
                            {item.shortName}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-emerald-300 shrink-0">
                          {item.bonusText}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-snug">
                        {item.desc}
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-zinc-800/80">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-400">Estado:</span>
                        <span className={`font-mono font-bold tabular-nums ${active ? 'text-amber-300' : 'text-zinc-500'}`}>
                          {active ? `Ativo · ${formatCountdown(active.remainingSeconds)}` : 'Inativo'}
                        </span>
                      </div>
                      <button
                        onClick={() => handleActivateOrExtend(item)}
                        disabled={!canAfford}
                        className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-extrabold transition cursor-pointer active:scale-95 tabular-nums ${
                          canAfford
                            ? active
                              ? 'bg-purple-600 hover:bg-purple-500 text-white'
                              : 'bg-amber-500 hover:bg-amber-400 text-black'
                            : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        {active ? `+5 min · ₽ ${item.cost.toLocaleString()}` : `Ativar 5 min · ₽ ${item.cost.toLocaleString()}`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION 3: World, Weather, Center & Daycare Timers */}
          <section className="space-y-2.5">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <CloudSun size={13} />
              <span>Temporizadores do Mundo &amp; Equipe</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Weather Card */}
              <div className="p-3 rounded-xl bg-zinc-900/75 border border-zinc-800 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-zinc-100 flex items-center gap-1.5">
                    <span>{weatherInfo.icon}</span>
                    <span>Clima: {weatherInfo.name}</span>
                  </span>
                  <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                    {state.weatherTimer ?? 45}s
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-snug">
                  {climateRegion.icon} {climateRegion.name} · próximo ciclo climático em {state.weatherTimer ?? 45}s
                </p>
                {weatherInfo.boostedTypes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    <span className="text-[10px] text-emerald-400 font-bold">▲ +50% Dano:</span>
                    {weatherInfo.boostedTypes.map(t => (
                      <span key={t} className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${getTypeColor(t)}`}>
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Real-Time Solar Cycle Card */}
              <div className="p-3 rounded-xl bg-zinc-900/75 border border-zinc-800 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-zinc-100 flex items-center gap-1.5">
                    <span>{timeInfo.icon}</span>
                    <span>{timeInfo.name}</span>
                  </span>
                  <span className="font-mono text-xs font-bold text-cyan-300 tabular-nums">
                    {liveClock}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-snug">
                  Faixa {timeInfo.hoursLabel} · EXP x{timeInfo.expBonus.toFixed(2)} · Shiny x{timeInfo.shinyBonus.toFixed(2)}
                </p>
                {timeInfo.boostedTypes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    <span className="text-[10px] text-cyan-400 font-bold">▲ +15% Dano:</span>
                    {timeInfo.boostedTypes.map(t => (
                      <span key={t} className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${getTypeColor(t)}`}>
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Pokémon Center & Speed Status */}
              <div className="p-3 rounded-xl bg-zinc-900/75 border border-zinc-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Heart size={15} className={state.healCooldown > 0 ? 'text-amber-400 shrink-0' : 'text-rose-400 shrink-0'} />
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-zinc-100 block truncate">
                      Centro Pokémon
                    </span>
                    <span className="text-[11px] text-zinc-400 block truncate">
                      Auto-Cura {state.settings.autoHeal !== false ? 'ativada' : 'desativada'} · Velocidade {state.settings.gameSpeed || 1}x
                    </span>
                  </div>
                </div>
                <span className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                  state.healCooldown > 0 ? 'text-amber-300' : 'text-emerald-400'
                }`}>
                  {state.healCooldown > 0 ? `${state.healCooldown}s` : 'Pronto'}
                </span>
              </div>

              {/* Daycare / Egg Hatchery Status */}
              <div className="p-3 rounded-xl bg-zinc-900/75 border border-zinc-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Egg size={15} className="text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-zinc-100 block truncate">
                      Creche de Ovos ({eggs.length}/4)
                    </span>
                    <span className="text-[11px] text-zinc-400 block truncate">
                      {eggs.length > 0 && nextEggRemaining !== null
                        ? `Próximo ovo choca em ${nextEggRemaining} turno${nextEggRemaining === 1 ? '' : 's'}`
                        : 'Nenhum ovo na incubadora agora'}
                    </span>
                  </div>
                </div>
                {onOpenDaycare ? (
                  <button
                    onClick={() => {
                      playUiClickSound();
                      onOpenDaycare();
                    }}
                    className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold text-amber-300 shrink-0 cursor-pointer transition"
                  >
                    Abrir
                  </button>
                ) : (
                  <span className="font-mono text-xs font-bold text-zinc-400 tabular-nums shrink-0">
                    {eggs.length}/4
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* SECTION 4: Total Active Combat Multipliers */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <Zap size={13} />
                <span>Multiplicadores Totais em Combate</span>
              </h4>
              <span className="text-[11px] text-zinc-400 flex items-center gap-1">
                <Crown size={11} className={isVip ? 'text-amber-400' : 'text-zinc-500'} />
                <span>{isVip ? 'Premium Ativo' : 'Passe Padrão'}</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-zinc-900/75 border border-zinc-800">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="flex items-center gap-1"><Sparkles size={12} className="text-purple-400" /> EXP Total</span>
                  <span className="font-mono font-black text-purple-300 tabular-nums">{totalExpMult.toFixed(2)}x</span>
                </div>
                <p className="text-[10px] text-zinc-500 mt-1 truncate">
                  Loja {permExpMult.toFixed(2)}x · Temp {timedExpMult.toFixed(1)}x · Maestria {masteryExpMult.toFixed(2)}x
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-zinc-900/75 border border-zinc-800">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="flex items-center gap-1"><Sword size={12} className="text-rose-400" /> Ataque</span>
                  <span className="font-mono font-black text-rose-300 tabular-nums">{totalAtkMult.toFixed(2)}x</span>
                </div>
                <p className="text-[10px] text-zinc-500 mt-1 truncate">
                  Loja {permAtkMult.toFixed(2)}x · Temp {timedAtkMult.toFixed(2)}x · Maestria {masteryAtkMult.toFixed(2)}x
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-zinc-900/75 border border-zinc-800">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="flex items-center gap-1"><Hand size={12} className="text-amber-400" /> Clique</span>
                  <span className="font-mono font-black text-amber-300 tabular-nums">{totalClickMult.toFixed(2)}x</span>
                </div>
                <p className="text-[10px] text-zinc-500 mt-1 truncate">
                  Loja {permClickMult.toFixed(2)}x · Incenso {timedClickMult.toFixed(1)}x
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-zinc-900/75 border border-zinc-800">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="flex items-center gap-1"><Coins size={12} className="text-yellow-400" /> PokéDollars</span>
                  <span className="font-mono font-black text-yellow-300 tabular-nums">{totalGoldMult.toFixed(2)}x</span>
                </div>
                <p className="text-[10px] text-zinc-500 mt-1 truncate">
                  Maestria {masteryGoldMult.toFixed(2)}x · VIP {vipGoldMult.toFixed(2)}x
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-zinc-900/75 border border-zinc-800">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="flex items-center gap-1">✨ Shiny</span>
                  <span className="font-mono font-black text-amber-200 tabular-nums">{totalShinyMult.toFixed(2)}x</span>
                </div>
                <p className="text-[10px] text-zinc-500 mt-1 truncate">
                  Clima {weatherInfo.shinyMultiplier}x · Hora {timeInfo.shinyBonus}x · Maestria {masteryShinyMult.toFixed(1)}x
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-zinc-900/75 border border-zinc-800">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="flex items-center gap-1">💥 Crítico</span>
                  <span className="font-mono font-black text-cyan-300 tabular-nums">{critChancePct.toFixed(1)}%</span>
                </div>
                <p className="text-[10px] text-zinc-500 mt-1 truncate">
                  Base 12.5% + {((mastery.critRank || 0) * 4).toFixed(0)}% Maestria
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-zinc-900/90 border-t border-zinc-800 flex items-center justify-between gap-2 shrink-0 text-xs text-zinc-400">
          <span className="text-[11px]">
            Atalho rápido: pressione <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 font-mono text-[10px] text-zinc-200">S</kbd> em qualquer tela
          </span>
          <button
            onClick={() => {
              playUiClickSound();
              onClose();
            }}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold text-xs transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </motion.div>
    </div>
  );
};
