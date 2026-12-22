import React, { useState } from 'react';
import { useGameContext } from '../store/GameContext';
import { POKEMON_DB } from '../data/pokemon';
import { getSprite } from '../utils/helpers';
import { EggInstance, TrainerMastery } from '../types';
import { playLevelUpSound, playHealSound, playUiClickSound } from '../utils/audio';
import { Sparkles, Award, Egg, Zap, Trophy, Star, Flame, Shield, Coins, BookOpen, Target, Heart } from 'lucide-react';

interface DaycareProps {
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
  progress: (state: any) => number;
  goal: number;
  rewardText: string;
  onClaim: (prev: any) => any;
}

const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'kills_50',
    title: 'Rival de Pallet',
    desc: 'Derrote 50 Pokémon selvagens em batalha.',
    icon: '⚔️',
    progress: (s) => (s.stats?.totalKills || Object.values(s.routeKills || {}).reduce((a: number, b: any) => a + Number(b), 0)),
    goal: 50,
    rewardText: '+2 MP & ₽1.500',
    onClaim: (prev) => ({
      ...prev,
      inventory: { ...prev.inventory, pokeDollars: prev.inventory.pokeDollars + 1500 },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 2, totalEarned: (prev.mastery?.totalEarned || 0) + 2 }
    })
  },
  {
    id: 'kills_500',
    title: 'Veterano de Kanto',
    desc: 'Derrote 500 Pokémon selvagens em batalha.',
    icon: '🔥',
    progress: (s) => (s.stats?.totalKills || Object.values(s.routeKills || {}).reduce((a: number, b: any) => a + Number(b), 0)),
    goal: 500,
    rewardText: '+5 MP & 10 Ultra Balls',
    onClaim: (prev) => ({
      ...prev,
      inventory: { ...prev.inventory, ultraBall: prev.inventory.ultraBall + 10 },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 5, totalEarned: (prev.mastery?.totalEarned || 0) + 5 }
    })
  },
  {
    id: 'dex_25',
    title: 'Colecionador Júnior',
    desc: 'Registre 25 espécies únicas na Pokédex.',
    icon: '📖',
    progress: (s) => s.caught?.length || 0,
    goal: 25,
    rewardText: '+3 MP & 5 Great Balls',
    onClaim: (prev) => ({
      ...prev,
      inventory: { ...prev.inventory, greatBall: prev.inventory.greatBall + 5 },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 3, totalEarned: (prev.mastery?.totalEarned || 0) + 3 }
    })
  },
  {
    id: 'dex_75',
    title: 'Assistente do Prof. Carvalho',
    desc: 'Registre 75 espécies únicas na Pokédex.',
    icon: '🎓',
    progress: (s) => s.caught?.length || 0,
    goal: 75,
    rewardText: '+6 MP, 1 Master Ball 🟣 & ₽10.000',
    onClaim: (prev) => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        pokeDollars: prev.inventory.pokeDollars + 10000,
        masterBall: (prev.inventory.masterBall || 0) + 1
      },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 6, totalEarned: (prev.mastery?.totalEarned || 0) + 6 }
    })
  },
  {
    id: 'dex_151',
    title: 'Mestre Pokédex de Kanto',
    desc: 'Capture todos os 151 Pokémon originais de Kanto!',
    icon: '👑',
    progress: (s) => s.caught?.length || 0,
    goal: 151,
    rewardText: '+20 MP, 3 Master Balls 🟣 & ₽100.000',
    onClaim: (prev) => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        pokeDollars: prev.inventory.pokeDollars + 100000,
        masterBall: (prev.inventory.masterBall || 0) + 3
      },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 20, totalEarned: (prev.mastery?.totalEarned || 0) + 20 }
    })
  },
  {
    id: 'shiny_1',
    title: 'Brilho Raro',
    desc: 'Capture ou choque seu primeiro Pokémon Shiny ✨.',
    icon: '✨',
    progress: (s) => (s.shinyCaught?.length || s.party?.filter((p: any) => p.isShiny).length || 0),
    goal: 1,
    rewardText: '+4 MP & 5 Ultra Balls',
    onClaim: (prev) => ({
      ...prev,
      inventory: { ...prev.inventory, ultraBall: prev.inventory.ultraBall + 5 },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 4, totalEarned: (prev.mastery?.totalEarned || 0) + 4 }
    })
  },
  {
    id: 'badges_4',
    title: 'Desafiante de Ginásios',
    desc: 'Conquiste 4 Insígnias de Ginásio em Kanto.',
    icon: '🏅',
    progress: (s) => s.badges?.length || 0,
    goal: 4,
    rewardText: '+4 MP & ₽5.000',
    onClaim: (prev) => ({
      ...prev,
      inventory: { ...prev.inventory, pokeDollars: prev.inventory.pokeDollars + 5000 },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 4, totalEarned: (prev.mastery?.totalEarned || 0) + 4 }
    })
  },
  {
    id: 'badges_8',
    title: 'Campeão da Liga Índigo',
    desc: 'Conquiste todas as 8 Insígnias de Ginásio!',
    icon: '🏆',
    progress: (s) => s.badges?.length || 0,
    goal: 8,
    rewardText: '+10 MP, 1 Master Ball 🟣 & ₽25.000',
    onClaim: (prev) => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        pokeDollars: prev.inventory.pokeDollars + 25000,
        masterBall: (prev.inventory.masterBall || 0) + 1
      },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 10, totalEarned: (prev.mastery?.totalEarned || 0) + 10 }
    })
  },
  {
    id: 'egg_1',
    title: 'Criador Pokémon',
    desc: 'Choque seu primeiro Ovo Pokémon na Incubadora.',
    icon: '🥚',
    progress: (s) => s.stats?.eggsHatched || 0,
    goal: 1,
    rewardText: '+3 MP & ₽2.500',
    onClaim: (prev) => ({
      ...prev,
      inventory: { ...prev.inventory, pokeDollars: prev.inventory.pokeDollars + 25000 / 10 },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 3, totalEarned: (prev.mastery?.totalEarned || 0) + 3 }
    })
  },
  {
    id: 'prestige_1',
    title: 'Despertar Estelar',
    desc: 'Faça o Prestígio (Reencarnação ⭐) de qualquer Pokémon Nv. 25+.',
    icon: '⭐',
    progress: (s) => [...(s.party || []), ...(s.pc || [])].reduce((acc, p) => acc + (p.prestigeLevel || 0), 0),
    goal: 1,
    rewardText: '+4 MP & ₽4.000',
    onClaim: (prev) => ({
      ...prev,
      inventory: { ...prev.inventory, pokeDollars: prev.inventory.pokeDollars + 4000 },
      mastery: { ...(prev.mastery || {}), points: (prev.mastery?.points || 0) + 4, totalEarned: (prev.mastery?.totalEarned || 0) + 4 }
    })
  }
];

export const DaycareAndMasteryView: React.FC<DaycareProps> = ({ onShowToast }) => {
  const { state, dispatch } = useGameContext();
  const [subTab, setSubTab] = useState<'mastery' | 'daycare' | 'achievements'>('mastery');

  const mastery: TrainerMastery = state.mastery || {
    points: 0,
    totalEarned: 0,
    critRank: 0,
    attackRank: 0,
    lifestealRank: 0,
    expRank: 0,
    shinyRank: 0,
    catchRank: 0,
    goldRank: 0,
    hatchSpeedRank: 0
  };

  const eggs: EggInstance[] = state.eggs || [];
  const claimedAchievements = state.achievements || [];

  const upgradeTalent = (key: keyof Omit<TrainerMastery, 'points' | 'totalEarned'>, maxRank: number, label: string) => {
    const currentRank = mastery[key] || 0;
    const cost = currentRank + 1;
    if (currentRank >= maxRank) {
      onShowToast('Nível máximo alcançado neste talento!', 'warn');
      return;
    }
    if (mastery.points < cost) {
      onShowToast(`Você precisa de ${cost} Pontos de Maestria (MP)!`, 'error');
      return;
    }
    playLevelUpSound();
    dispatch(prev => {
      const m = prev.mastery || mastery;
      return {
        ...prev,
        mastery: {
          ...m,
          points: m.points - cost,
          [key]: (m[key] || 0) + 1
        }
      };
    });
    onShowToast(`✨ ${label} evoluído para Nv. ${currentRank + 1}!`, 'success');
  };

  // Breed an egg from a Party Pokemon (PokeIdle Daycare style)
  const handleCreateEggFromPokemon = (uid: string) => {
    if (eggs.length >= 4) {
      onShowToast('A Incubadora suporta no máximo 4 ovos simultâneos!', 'warn');
      return;
    }
    const pok = state.party.find(p => p.uid === uid);
    if (!pok) return;
    if (pok.level < 15) {
      onShowToast(`${pok.name} precisa estar pelo menos no Nível 15 para gerar um Ovo na Creche!`, 'warn');
      return;
    }
    const cost = 500;
    if (state.inventory.pokeDollars < cost) {
      onShowToast('Você precisa de ₽500 para deixar um Pokémon na Creche!', 'error');
      return;
    }

    // Find lowest base form of this species if possible, or same pokemonId
    let babyId = pok.pokemonId;
    for (const candidate of Object.values(POKEMON_DB)) {
      if (candidate.evolvesTo === babyId) babyId = candidate.id;
    }
    for (const candidate of Object.values(POKEMON_DB)) {
      if (candidate.evolvesTo === babyId) babyId = candidate.id;
    }

    const newEgg: EggInstance = {
      id: Math.random().toString(36).substring(2, 9),
      pokemonId: babyId,
      name: POKEMON_DB[babyId]?.name || pok.name,
      stepsRemaining: 25,
      maxSteps: 25,
      shinyChanceMultiplier: pok.isShiny ? 8 : 4,
      prestigeBonus: (pok.prestigeLevel || 0) + 1
    };

    playHealSound();
    dispatch(prev => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        pokeDollars: prev.inventory.pokeDollars - cost
      },
      eggs: [...(prev.eggs || []), newEgg],
      logs: [`🥚 Creche Pokémon: ${pok.name} gerou um Ovo de ${newEgg.name} (+${newEgg.prestigeBonus}⭐)!`, ...prev.logs].slice(0, 50)
    }));
    onShowToast(`🥚 Ovo de ${newEgg.name} colocado na Incubadora!`, 'success');
  };

  // Prestige a Pokemon directly (Resets to Lv 5 with +1 Star = +25% permanent stats + 2 MP)
  const handlePrestigePokemon = (uid: string) => {
    const idx = state.party.findIndex(p => p.uid === uid);
    if (idx === -1) return;
    const pok = state.party[idx];
    if (pok.level < 25) {
      onShowToast(`${pok.name} precisa estar no Nível 25+ para Reencarnar (Prestígio ⭐)!`, 'warn');
      return;
    }

    const nextPrestige = (pok.prestigeLevel || 0) + 1;
    const baseData = POKEMON_DB[pok.pokemonId];
    const shinyMult = pok.isShiny ? 1.2 : 1.0;
    const prestigeMult = 1 + nextPrestige * 0.25;
    const newLevel = 5;

    const newMaxHp = Math.floor(baseData.baseHp * (1 + newLevel * 0.1) * shinyMult * prestigeMult);
    const newAtk = Math.floor(baseData.baseAttack * (1 + newLevel * 0.1) * shinyMult * prestigeMult);
    const newDef = Math.floor(baseData.baseDefense * (1 + newLevel * 0.1) * shinyMult * prestigeMult);

    playLevelUpSound();
    dispatch(prev => {
      const nextParty = [...prev.party];
      nextParty[idx] = {
        ...pok,
        level: newLevel,
        xp: 0,
        xpToNextLevel: Math.floor(Math.pow(newLevel, 2.3) * 10),
        maxHp: newMaxHp,
        currentHp: newMaxHp,
        attack: newAtk,
        defense: newDef,
        prestigeLevel: nextPrestige,
        status: 'healthy'
      };
      const curM = prev.mastery || mastery;
      return {
        ...prev,
        party: nextParty,
        mastery: {
          ...curM,
          points: curM.points + 2,
          totalEarned: curM.totalEarned + 2
        },
        logs: [
          `⭐ PRESTÍGIO! ${pok.name} ascendeu para ${nextPrestige}⭐ (+${nextPrestige * 25}% Status Base Permanentes) e concedeu +2 MP!`,
          ...prev.logs
        ].slice(0, 50)
      };
    });
    onShowToast(`⭐ ${pok.name} agora é Prestígio ${nextPrestige}⭐ (+${nextPrestige * 25}% Status) e você ganhou +2 MP!`, 'success');
  };

  const talents = [
    {
      key: 'attackRank' as const,
      name: 'Fúria de Kanto',
      desc: '+10% Ataque Global para toda a equipe por nível.',
      icon: <Flame size={15} className="text-orange-400" />,
      rank: mastery.attackRank,
      max: 15,
      bonusText: `+${mastery.attackRank * 10}% ATK`
    },
    {
      key: 'critRank' as const,
      name: 'Olho de Águia',
      desc: '+3% de Chance de Golpe Crítico (1.5x dano) por nível.',
      icon: <Target size={15} className="text-rose-400" />,
      rank: mastery.critRank,
      max: 10,
      bonusText: `+${mastery.critRank * 3}% CRIT`
    },
    {
      key: 'lifestealRank' as const,
      name: 'Vampirismo Vital',
      desc: 'Cura 4% do dano causado a cada ataque por nível.',
      icon: <Heart size={15} className="text-emerald-400" />,
      rank: mastery.lifestealRank,
      max: 10,
      bonusText: `${mastery.lifestealRank * 4}% Cura`
    },
    {
      key: 'expRank' as const,
      name: 'Sabedoria do Carvalho',
      desc: '+15% EXP ganho em todas as batalhas por nível.',
      icon: <BookOpen size={15} className="text-cyan-400" />,
      rank: mastery.expRank,
      max: 15,
      bonusText: `+${mastery.expRank * 15}% EXP`
    },
    {
      key: 'goldRank' as const,
      name: 'Ímã de PokéDollars',
      desc: '+15% PokéDollars recebidos por vitória por nível.',
      icon: <Coins size={15} className="text-amber-400" />,
      rank: mastery.goldRank,
      max: 15,
      bonusText: `+${mastery.goldRank * 15}% ₽`
    },
    {
      key: 'shinyRank' as const,
      name: 'Amuleto Brilhante',
      desc: '+50% na chance de encontrar Pokémon Shiny ✨ por nível.',
      icon: <Sparkles size={15} className="text-yellow-300" />,
      rank: mastery.shinyRank,
      max: 10,
      bonusText: `+${mastery.shinyRank * 50}% Shiny`
    },
    {
      key: 'catchRank' as const,
      name: 'Mestre da Captura',
      desc: '+8% na taxa de captura de todas as Pokébolas por nível.',
      icon: <Shield size={15} className="text-blue-400" />,
      rank: mastery.catchRank,
      max: 10,
      bonusText: `+${mastery.catchRank * 8}% Catch`
    },
    {
      key: 'hatchSpeedRank' as const,
      name: 'Incubadora Térmica',
      desc: 'Acelera o chocar de Ovos na Creche em +1 passo por turno.',
      icon: <Egg size={15} className="text-purple-400" />,
      rank: mastery.hatchSpeedRank,
      max: 5,
      bonusText: `${1 + mastery.hatchSpeedRank}x Passos`
    }
  ];

  return (
    <div className="flex flex-col h-full bg-zinc-950/90 rounded-xl border border-zinc-800 overflow-hidden shadow-xl">
      {/* Header with Mastery Points & Sub-navigation */}
      <div className="p-3 bg-zinc-900 border-b border-zinc-800 flex flex-col gap-2.5 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-amber-400" />
            <span className="font-extrabold text-xs sm:text-sm text-zinc-100 uppercase tracking-wider">
              Progressão PokeIdle: Maestria, Creche & Conquistas
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 rounded-lg">
            <Sparkles size={13} className="text-amber-400" />
            <span className="text-xs font-mono font-extrabold text-amber-300 tabular-nums">
              {mastery.points} MP
            </span>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="grid grid-cols-3 gap-1.5 bg-zinc-950 p-1 rounded-lg border border-zinc-800">
          <button
            onClick={() => { playUiClickSound(); setSubTab('mastery'); }}
            className={`py-1.5 px-2 rounded-md text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              subTab === 'mastery'
                ? 'bg-amber-600 text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <Zap size={13} />
            <span>Maestrias ({mastery.points})</span>
          </button>

          <button
            onClick={() => { playUiClickSound(); setSubTab('daycare'); }}
            className={`py-1.5 px-2 rounded-md text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              subTab === 'daycare'
                ? 'bg-purple-600 text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <Egg size={13} />
            <span>Creche & Prestígio ({eggs.length}/4)</span>
          </button>

          <button
            onClick={() => { playUiClickSound(); setSubTab('achievements'); }}
            className={`py-1.5 px-2 rounded-md text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              subTab === 'achievements'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <Trophy size={13} />
            <span>Conquistas ({claimedAchievements.length}/{ACHIEVEMENTS.length})</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
        {subTab === 'mastery' && (
          <>
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-2.5 text-[11px] text-zinc-300 flex items-center justify-between">
              <span>
                💡 Ganhe <strong>Pontos de Maestria (MP)</strong> a cada 25 vitórias, ao derrotar Líderes de Ginásio, completar Conquistas ou fazer Prestígio ⭐ nos Pokémon!
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {talents.map((t) => {
                const cost = t.rank + 1;
                const isMax = t.rank >= t.max;
                const canAfford = mastery.points >= cost && !isMax;

                return (
                  <div
                    key={t.key}
                    className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 flex flex-col justify-between gap-2 hover:border-zinc-700 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center shrink-0">
                          {t.icon}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-xs text-zinc-100">{t.name}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-950 text-amber-400 border border-zinc-800 font-bold">
                              Nv. {t.rank}/{t.max}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-emerald-400 font-bold block">
                            Ativo: {t.bonusText}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-zinc-400 leading-snug">{t.desc}</p>

                    <button
                      onClick={() => upgradeTalent(t.key, t.max, t.name)}
                      disabled={!canAfford}
                      className={`w-full py-1.5 px-3 rounded-lg font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        isMax
                          ? 'bg-emerald-950/50 border border-emerald-700/50 text-emerald-400 cursor-default'
                          : canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-black shadow'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? 'MÁXIMO ALCANÇADO' : `Evoluir Talento (${cost} MP)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {subTab === 'daycare' && (
          <div className="space-y-4">
            {/* Incubator Section */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Egg size={16} className="text-purple-400" />
                  <span className="font-extrabold text-xs uppercase tracking-wider text-zinc-100">
                    Incubadora de Ovos ({eggs.length} / 4)
                  </span>
                </div>
                <span className="text-[10px] text-zinc-400 font-mono">
                  Ovos chocam automaticamente ao vencer batalhas!
                </span>
              </div>

              {eggs.length === 0 ? (
                <div className="bg-zinc-950/70 border border-dashed border-zinc-800 rounded-lg p-4 text-center text-xs text-zinc-500">
                  Nenhum ovo na incubadora no momento. Gere um ovo com seus Pokémon abaixo!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {eggs.map((egg) => {
                    const doneSteps = egg.maxSteps - egg.stepsRemaining;
                    const pct = Math.min(100, Math.round((doneSteps / egg.maxSteps) * 100));
                    return (
                      <div key={egg.id} className="bg-zinc-950 border border-purple-500/30 rounded-lg p-2.5 flex items-center gap-3">
                        <div className="w-16 h-16 rounded-lg bg-purple-950/40 border border-purple-500/40 flex items-center justify-center relative shrink-0">
                          <img src={getSprite(egg.pokemonId)} alt={egg.name} className="w-12 h-12 object-contain pixelated opacity-80" />
                          <span className="absolute -bottom-1 -right-1 text-base">🥚</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-zinc-100 truncate">Ovo de {egg.name}</span>
                            <span className="text-[10px] font-mono text-amber-400 font-bold">+{egg.prestigeBonus}⭐</span>
                          </div>
                          <span className="text-[10px] text-purple-300 block">
                            Chance Shiny {egg.shinyChanceMultiplier}x • +{egg.prestigeBonus * 25}% Status
                          </span>
                          <div className="w-full bg-zinc-900 h-2 rounded-full overflow-hidden border border-zinc-800 mt-1">
                            <div className="bg-gradient-to-r from-purple-500 to-pink-500 h-full transition-all" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-[9px] font-mono text-zinc-400">
                            Faltam {egg.stepsRemaining} combates ({pct}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Party Breeding & Prestige */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Star size={16} className="text-amber-400" />
                  <span className="font-extrabold text-xs uppercase tracking-wider text-zinc-100">
                    Creche (Nv. 15+) & Prestígio Estelar ⭐ (Nv. 25+)
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-zinc-400">
                • <strong>Gerar Ovo (Nv. 15+, ₽500):</strong> Cria um ovo da forma inicial do Pokémon com +1⭐ e 4x chance Shiny.<br />
                • <strong>Prestígio Direto (Nv. 25+):</strong> Reinicia o Pokémon para o Nv. 5, concedendo <strong>+1 Estrela ⭐ (+25% HP/ATK/DEF permanentes)</strong> e <strong>+2 MP</strong>!
              </p>

              <div className="grid grid-cols-1 gap-2">
                {state.party.map((pok) => {
                  const stars = pok.prestigeLevel || 0;
                  return (
                    <div key={pok.uid} className="bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <img src={getSprite(pok.pokemonId, pok.isShiny)} alt={pok.name} className="w-16 h-16 pixelated object-contain bg-zinc-900 rounded-lg border border-zinc-800 p-1" />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-xs text-zinc-100">{pok.name}</span>
                            {pok.isShiny && <span className="text-[10px]">✨</span>}
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-300 border border-zinc-800 font-bold">
                              Nv. {pok.level}
                            </span>
                            {stars > 0 && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-extrabold">
                                {'⭐'.repeat(Math.min(5, stars))} (+{stars * 25}%)
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-zinc-400">
                            HP {pok.maxHp} • ATK {pok.attack} • DEF {pok.defense}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleCreateEggFromPokemon(pok.uid)}
                          disabled={pok.level < 15 || eggs.length >= 4}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                            pok.level >= 15 && eggs.length < 4
                              ? 'bg-purple-600 hover:bg-purple-500 text-white shadow'
                              : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <span>🥚 Gerar Ovo (₽500)</span>
                        </button>

                        <button
                          onClick={() => handlePrestigePokemon(pok.uid)}
                          disabled={pok.level < 25}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                            pok.level >= 25
                              ? 'bg-amber-500 hover:bg-amber-400 text-black shadow'
                              : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <span>⭐ Prestígio (Nv.25+)</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {subTab === 'achievements' && (
          <div className="space-y-3">
            {/* Global Stats Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-center">
                <span className="text-[10px] text-zinc-400 uppercase block">Vitórias Totais</span>
                <span className="font-mono font-extrabold text-sm text-emerald-400">
                  {state.stats?.totalKills || Object.values(state.routeKills || {}).reduce((a: number, b: any) => a + Number(b), 0)}
                </span>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-center">
                <span className="text-[10px] text-zinc-400 uppercase block">Capturas</span>
                <span className="font-mono font-extrabold text-sm text-cyan-400">
                  {state.stats?.totalCatches || state.caught.length}
                </span>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-center">
                <span className="text-[10px] text-zinc-400 uppercase block">Shinies ✨</span>
                <span className="font-mono font-extrabold text-sm text-amber-400">
                  {state.shinyCaught?.length || 0}
                </span>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-center">
                <span className="text-[10px] text-zinc-400 uppercase block">Ovos Chocados</span>
                <span className="font-mono font-extrabold text-sm text-purple-400">
                  {state.stats?.eggsHatched || 0}
                </span>
              </div>
            </div>

            {/* Achievements List */}
            <div className="space-y-2">
              {ACHIEVEMENTS.map((ach) => {
                const cur = ach.progress(state);
                const isClaimed = claimedAchievements.includes(ach.id);
                const isReady = cur >= ach.goal && !isClaimed;
                const pct = Math.min(100, Math.round((cur / ach.goal) * 100));

                return (
                  <div
                    key={ach.id}
                    className={`p-3 rounded-xl border transition flex items-center justify-between gap-3 ${
                      isClaimed
                        ? 'bg-emerald-950/20 border-emerald-800/50'
                        : isReady
                        ? 'bg-amber-950/30 border-amber-500/60 shadow-md'
                        : 'bg-zinc-900/90 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center text-lg shrink-0">
                        {ach.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs text-zinc-100">{ach.title}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-950 text-amber-300 border border-zinc-800 font-bold">
                            {ach.rewardText}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate">{ach.desc}</p>
                        <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-800 mt-1.5">
                          <div
                            className={`h-full transition-all ${isClaimed ? 'bg-emerald-500' : 'bg-amber-400'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isClaimed ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-950/60 text-emerald-400 border border-emerald-700/50 text-[10px] font-bold">
                          ✓ Resgatado
                        </span>
                      ) : isReady ? (
                        <button
                          onClick={() => {
                            playLevelUpSound();
                            dispatch((prev) => {
                              const next = ach.onClaim(prev);
                              return {
                                ...next,
                                achievements: [...(prev.achievements || []), ach.id]
                              };
                            });
                            onShowToast(`🏆 Conquista "${ach.title}" resgatada! (${ach.rewardText})`, 'success');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs shadow animate-bounce cursor-pointer"
                        >
                          Resgatar!
                        </button>
                      ) : (
                        <span className="text-xs font-mono text-zinc-500 font-bold">
                          {cur}/{ach.goal}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
