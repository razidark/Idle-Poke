import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PokemonInstance } from '../types';
import { POKEMON_DB } from '../data/pokemon';
import { getSprite, getAnimatedSprite, get3DHomeModel } from '../utils/helpers';
import { getTypeColor } from '../utils/colors';
import { playHealSound, playButtonSound, playUiClickSound, syncBgmWithRoute } from '../utils/audio';
import {
  Heart,
  Activity,
  RotateCcw,
  Zap,
  ShieldCheck,
  MapPin,
  Compass,
  Monitor,
  Building,
  Sparkles,
  Award,
  Layers,
  ChevronRight,
  Info,
  CheckCircle2
} from 'lucide-react';

interface PokemonCenterStationProps {
  party: PokemonInstance[];
  healCooldown: number;
  cityHub?: string;
  routeName: string;
  is3D: boolean;
  autoHealOn: boolean;
  onToggleAutoHeal: () => void;
  onReplayHeal: () => void;
  onReturnToBattle: () => void;
}

type CenterTab = 'chamber' | 'floorplan' | 'city';

// City landmarks and lore for Kanto hubs
const CITY_LORE: Record<string, { title: string; desc: string; gymLeader?: string; badge?: string; services: string[] }> = {
  'Pallet Town': {
    title: 'Pallet Town • Cidade Natal',
    desc: 'Um vilarejo tranquilo onde ventos de aventura começam. Abriga o renomado Laboratório do Prof. Carvalho.',
    services: ['Laboratório de Pesquisa', 'Casa da Mãe', 'Cais de Pallet']
  },
  'Viridian City': {
    title: 'Viridian City • Cidade do Paraíso Eterno',
    desc: 'Uma cidade verdejante cercada por florestas densas. Ponto de encontro de treinadores iniciantes.',
    gymLeader: 'Giovanni',
    badge: 'Insígnia da Terra',
    services: ['Academia de Treinadores', 'Ginásio de Viridian', 'Acesso à Rota 22']
  },
  'Pewter City': {
    title: 'Pewter City • Cidade de Pedra Cinzenta',
    desc: 'Metrópole histórica esculpida entre montanhas de rocha pura. Famosa pelo seu museu de fósseis lunares.',
    gymLeader: 'Brock',
    badge: 'Insígnia da Rocha',
    services: ['Museu de Ciências de Pewter', 'Ginásio de Pedra', 'Posto da Guarda']
  },
  'Cerulean City': {
    title: 'Cerulean City • A Cidade da Água Misteriosa',
    desc: 'Banhada por rios cristalinos que fluem até a Rota 24 (Ponte Pepita). Entrada para a lendária Cerulean Cave.',
    gymLeader: 'Misty',
    badge: 'Insígnia da Cascata',
    services: ['Loja de Bicicletas', 'Ginásio Aquático', 'Ponte Pepita (Rota 24)']
  },
  'Vermilion City': {
    title: 'Vermilion City • Cidade dos Pores do Sol Alaranjados',
    desc: 'Porto marítimo movimentado de Kanto, ancoradouro do luxuoso transatlântico S.S. Anne.',
    gymLeader: 'Lt. Surge',
    badge: 'Insígnia do Trovão',
    services: ['Porto S.S. Anne', 'Fã-Clube Pokémon', 'Ginásio Elétrico']
  },
  'Celadon City': {
    title: 'Celadon City • A Cidade dos Sonhos Coloridos',
    desc: 'A maior metrópole comercial de Kanto. Lar da Mega Loja de Departamentos e do Cassino Rocket.',
    gymLeader: 'Erika',
    badge: 'Insígnia do Arco-Íris',
    services: ['Mega Loja de Celadon', 'Cassino & Esconderijo Rocket', 'Mansão Celadon']
  },
  'Lavender Town': {
    title: 'Lavender Town • Cidade Espiritual Nobre',
    desc: 'Cidade mística sob a névoa, lar da majestosa Torre Pokémon e guardada pela Casa dos Voluntários do Sr. Fuji.',
    services: ['Torre Pokémon (Cemitério)', 'Casa do Sr. Fuji', 'Rádio de Kanto']
  },
  'Fuchsia City': {
    title: 'Fuchsia City • A Cidade da Paixão Rosa',
    desc: 'Localizada no sul de Kanto, famosa pela vasta Zona do Safari de preservação ecológica e pelo zoológico.',
    gymLeader: 'Koga',
    badge: 'Insígnia da Alma',
    services: ['Zona do Safari de Kanto', 'Zoológico Pokémon', 'Ginásio Venenoso']
  },
  'Saffron City': {
    title: 'Saffron City • O Coração Dourado de Kanto',
    desc: 'Capital comercial e financeira de Kanto, sede da grandiosa Silph Co. e do Ginásio Psíquico.',
    gymLeader: 'Sabrina',
    badge: 'Insígnia do Pântano',
    services: ['Edifício Silph Co.', 'Dojo de Luta', 'Estação de Trem Magnético']
  },
  'Cinnabar Island': {
    title: 'Cinnabar Island • A Ilha da Chama Ardente',
    desc: 'Ilha vulcânica misteriosa no sul do oceano de Kanto, local do laboratório de clonagem da Mansão Pokémon.',
    gymLeader: 'Blaine',
    badge: 'Insígnia do Vulcão',
    services: ['Laboratório de Fósseis de Cinnabar', 'Mansão Pokémon Abandonada', 'Ginásio de Fogo']
  },
  'Indigo Plateau': {
    title: 'Planalto Índigo • Sede da Elite Four & Campeão',
    desc: 'O pináculo máximo dos treinadores Pokémon de Kanto. Onde lendas são coroadas no Hall da Fama.',
    gymLeader: 'Elite Four & Blue',
    badge: 'Troféu do Campeão',
    services: ['Arena da Elite Four', 'Hall da Fama Oficial', 'Centro Pokémon da Liga']
  }
};

export const PokemonCenterStation: React.FC<PokemonCenterStationProps> = ({
  party,
  healCooldown,
  cityHub,
  routeName,
  is3D,
  autoHealOn,
  onToggleAutoHeal,
  onReplayHeal,
  onReturnToBattle
}) => {
  const partyCount = Math.max(1, party.length);
  const [animCycle, setAnimCycle] = useState(0);
  const [dockedCount, setDockedCount] = useState(0);
  const [activeHealIdx, setActiveHealIdx] = useState(0);
  const [harmonicBeat, setHarmonicBeat] = useState(0);
  const [phase, setPhase] = useState<'docking' | 'pulsing' | 'complete'>('docking');
  const [chargePercent, setChargePercent] = useState(20);
  const [activeTab, setActiveTab] = useState<CenterTab>('chamber');

  // Resolve matching city lore
  const hubName = cityHub || 'Viridian City';
  const matchedCityKey = Object.keys(CITY_LORE).find(k => hubName.toLowerCase().includes(k.toLowerCase())) || 'Viridian City';
  const cityInfo = CITY_LORE[matchedCityKey] || CITY_LORE['Viridian City'];

  // Orchestrate authentic sequential healing choreography
  useEffect(() => {
    setDockedCount(0);
    setActiveHealIdx(0);
    setHarmonicBeat(0);
    setPhase('docking');
    setChargePercent(20);

    const timers: ReturnType<typeof setTimeout>[] = [];

    // Stage 1: Sequential PokéBall Docking (0ms -> ~600ms)
    for (let i = 1; i <= partyCount; i++) {
      timers.push(
        setTimeout(() => {
          setDockedCount(i);
          setActiveHealIdx(i - 1);
          setChargePercent(Math.min(50, 20 + Math.round((i / partyCount) * 28)));
        }, i * 110)
      );
    }

    const pulseStartMs = partyCount * 110 + 120;

    // Stage 2: 5-Note Harmonic Healing Fanfare (G4 - G4 - G4 - E4 - C5)
    timers.push(
      setTimeout(() => {
        setPhase('pulsing');
      }, pulseStartMs)
    );

    const beatOffsets = [0, 160, 320, 500, 720];
    beatOffsets.forEach((offset, idx) => {
      timers.push(
        setTimeout(() => {
          setHarmonicBeat(idx + 1);
          setChargePercent(Math.min(100, 52 + (idx + 1) * 9));
          // Rotate active showcase pokemon during musical beats
          if (partyCount > 0) {
            setActiveHealIdx(idx % partyCount);
          }
        }, pulseStartMs + offset)
      );
    });

    // Stage 3: Bio-Restoration Complete — Bow & Full HP/PP confirmation
    timers.push(
      setTimeout(() => {
        setPhase('complete');
        setHarmonicBeat(5);
        setChargePercent(100);
      }, pulseStartMs + 1050)
    );

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [animCycle, partyCount]);

  const handleReplayClick = () => {
    playHealSound(partyCount);
    setAnimCycle(prev => prev + 1);
    onReplayHeal();
  };

  const currentlyRestoringPokemon = party[activeHealIdx] || party[0];

  return (
    <div
      className={`absolute inset-0 z-40 flex flex-col items-center justify-center p-2 sm:p-4 md:p-6 animate-fade-in ${
        is3D
          ? 'bg-gradient-to-t from-zinc-950/96 via-zinc-950/80 to-zinc-950/60 backdrop-blur-[4px]'
          : 'bg-zinc-950/94 backdrop-blur-sm'
      }`}
    >
      {/* Main Architectural Pokémon Center Console (Expansive Grand Scale) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="w-full max-w-4xl lg:max-w-5xl rounded-2xl border-2 border-rose-500/80 bg-zinc-950/98 shadow-[0_24px_80px_rgba(0,0,0,0.95),0_0_60px_rgba(244,63,94,0.35)] overflow-hidden flex flex-col max-h-[94vh]"
      >
        {/* Top Crimson & Ivory Canopy Header */}
        <div className="relative bg-gradient-to-r from-rose-700 via-red-600 to-rose-700 px-4 py-3 border-b-2 border-rose-300/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {/* Glowing PokéCenter Crest */}
            <div className="w-11 h-11 rounded-xl bg-white/95 border-2 border-rose-200 shadow-[0_0_20px_rgba(255,255,255,0.75)] flex items-center justify-center shrink-0 relative">
              <img
                src="/sprites/items/poke-ball.png"
                alt="PokéCenter"
                className={`w-6 h-6 pixelated ${phase === 'pulsing' ? 'animate-spin' : ''}`}
              />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-rose-600 border border-white text-white text-[10px] font-black flex items-center justify-center leading-none">
                +
              </span>
            </div>

            <div className="min-w-0 text-left">
              <div className="flex items-center gap-1.5">
                <h3 className="font-black text-xs sm:text-sm text-white tracking-tight truncate uppercase drop-shadow">
                  Centro Pokémon Oficial • {cityHub || routeName}
                </h3>
              </div>
              <p className="text-[10px] font-mono text-rose-100/95 truncate">
                {phase === 'docking'
                  ? `Recebendo Pokébolas na Unidade (${dockedCount}/${partyCount})...`
                  : phase === 'pulsing'
                  ? '♪ Ressonância Harmônica: Restaurando HP & PP! ♪'
                  : '✓ Equipe 100% Restaurada! Boa sorte na jornada!'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-2 py-1 rounded-lg bg-black/40 border border-white/20 text-white font-mono text-[10px] font-extrabold tabular-nums flex items-center gap-1">
              <Activity size={12} className="text-emerald-300" />
              <span>{chargePercent}%</span>
            </div>

            <button
              onClick={onReturnToBattle}
              className="px-3 py-1 rounded-lg bg-white/90 hover:bg-white text-zinc-950 font-black text-xs transition active:scale-95 shadow cursor-pointer"
            >
              Voltar
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 bg-zinc-900 border-b border-zinc-800 text-xs font-bold shrink-0">
          {[
            { id: 'chamber' as const, label: 'Unidade de Cura', icon: '🏥' },
            { id: 'floorplan' as const, label: 'Planta do Centro', icon: '🗺️' },
            { id: 'city' as const, label: 'Cidade & Marcos', icon: '🏙️' }
          ].map(t => (
            <button
              key={t.id}
              onClick={() => {
                playUiClickSound();
                setActiveTab(t.id);
              }}
              className={`py-2 px-1 text-center transition flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === t.id
                  ? 'bg-zinc-800/95 text-rose-300 border-b-2 border-rose-400 font-extrabold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>{t.icon}</span>
              <span className="truncate">{t.label}</span>
            </button>
          ))}
        </div>

        {/* Tab 1: Interactive Healing Chamber & Individual Pokemon Showcase */}
        {activeTab === 'chamber' && (
          <div className="p-3 sm:p-4 flex flex-col gap-3 overflow-y-auto">
            {/* Upper Row: Nurse Joy Hospitality Counter + Individual Pokemon In-Treatment Showcase */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch">
              
              {/* Nurse Joy & Chansey Reception */}
              <div className="sm:col-span-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 p-3 sm:p-4 flex items-center gap-3 relative overflow-hidden shadow-md">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-b from-rose-500/20 to-zinc-950 border-2 border-rose-400/50 flex items-center justify-center shrink-0 relative shadow-inner">
                  <motion.img
                    src={getSprite(113, false)}
                    alt="Chansey"
                    className="w-12 h-12 sm:w-14 sm:h-14 object-contain pixelated"
                    animate={
                      phase === 'complete'
                        ? { y: [0, -6, 0], rotate: [0, -4, 4, 0] }
                        : { y: [0, -3, 0] }
                    }
                    transition={{ duration: 0.65, repeat: Infinity }}
                  />
                  {phase === 'complete' && (
                    <span className="absolute -top-1 -right-1 text-sm animate-bounce">💖</span>
                  )}
                </div>

                <div className="min-w-0 flex-1 text-left">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs sm:text-sm font-black text-rose-300">
                      Enfermeira Joy & Chansey
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/40">
                      Cabine Médica
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-zinc-200 leading-snug mt-1">
                    {phase === 'docking'
                      ? '"Recebendo sua equipe... Descanse um momento!"'
                      : phase === 'pulsing'
                      ? '"Restaurando energia de vida (HP) e ataques (PP)..."'
                      : '"Sua equipe está revigorada e pronta para a vitória!"'}
                  </p>
                </div>
              </div>

              {/* Individual Pokemon Recovery Screen (Highlights each respective Pokemon being restored in high fidelity!) */}
              <div className="sm:col-span-7 rounded-2xl bg-gradient-to-r from-[#03140d] via-[#051e14] to-[#03140d] border-2 border-emerald-500/50 p-3 sm:p-4 flex items-center gap-3.5 shadow-inner relative overflow-hidden">
                {currentlyRestoringPokemon ? (
                  <>
                    <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-black/70 border-2 border-emerald-400/60 flex items-center justify-center shrink-0 shadow-lg">
                      <img
                        src={getAnimatedSprite(currentlyRestoringPokemon.pokemonId, currentlyRestoringPokemon.isShiny)}
                        alt={currentlyRestoringPokemon.name}
                        className="w-14 h-14 sm:w-16 sm:h-16 object-contain pixelated filter drop-shadow"
                        onError={(e) => {
                          e.currentTarget.src = getSprite(currentlyRestoringPokemon.pokemonId, currentlyRestoringPokemon.isShiny);
                        }}
                      />
                      {phase === 'pulsing' && (
                        <div className="absolute inset-0 rounded-2xl bg-emerald-400/25 animate-ping pointer-events-none" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-black text-xs sm:text-sm text-white uppercase truncate">
                            {currentlyRestoringPokemon.name}
                          </span>
                          {currentlyRestoringPokemon.isShiny && (
                            <span className="text-amber-300 text-xs">✨</span>
                          )}
                        </div>
                        <span className="text-[10px] sm:text-xs font-mono text-amber-300 font-extrabold">
                          Lv.{currentlyRestoringPokemon.level}
                        </span>
                      </div>
                      
                      {/* HP Restoration Progress Bar */}
                      <div className="mt-1.5">
                        <div className="flex justify-between text-[10px] sm:text-[11px] font-mono text-emerald-300">
                          <span>❤️ HP Restauração:</span>
                          <span className="font-extrabold">
                            {phase === 'complete' ? `${currentlyRestoringPokemon.maxHp} / ${currentlyRestoringPokemon.maxHp} (100%)` : 'Restaurando...'}
                          </span>
                        </div>
                        <div className="w-full bg-black/80 h-2 sm:h-2.5 rounded-full overflow-hidden border border-emerald-500/40 mt-1 shadow-inner">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-green-300 transition-all duration-300 shadow-[0_0_10px_#34d399]"
                            style={{ width: `${phase === 'complete' ? 100 : Math.min(100, chargePercent + 15)}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-1 text-[10px] font-mono text-cyan-300">
                        <span>⚡ 4/4 Golpes com PP Máximo</span>
                        <span className="text-emerald-400 font-bold">Status: Normal</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center w-full text-xs text-zinc-500 font-mono">
                    Nenhum Pokémon na equipe
                  </div>
                )}
              </div>
            </div>

            {/* 6-Slot Bio-Socket Healing Tray (Expansive Spacious Layout) */}
            <div className="relative rounded-2xl bg-zinc-950 border-2 border-zinc-800 p-3.5 sm:p-4 shadow-inner overflow-hidden">
              {phase === 'pulsing' && (
                <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 via-emerald-500/15 to-amber-500/10 animate-pulse pointer-events-none" />
              )}

              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-300">
                  Cápsulas Bio-Restauradoras da Equipe ({partyCount} Pokémon)
                </span>
                <span className="text-xs font-mono text-amber-300 font-bold">
                  {phase === 'complete' ? '✓ Cura da Equipe Concluída' : 'Cura em Andamento...'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
                {Array.from({ length: 6 }).map((_, idx) => {
                  const pok = party[idx];
                  const isDocked = pok && idx < dockedCount;
                  const isCurrentActive = idx === activeHealIdx;
                  const isGlowingPulse = isDocked && phase === 'pulsing';
                  const isRestored = isDocked && phase === 'complete';

                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        if (pok) {
                          playUiClickSound();
                          setActiveHealIdx(idx);
                        }
                      }}
                      className={`rounded-2xl border-2 p-2.5 sm:p-3 flex flex-col items-center justify-between min-h-[125px] sm:min-h-[140px] relative transition-all duration-200 cursor-pointer shadow-md ${
                        !pok
                          ? 'bg-zinc-900/35 border-zinc-800/60 opacity-40 cursor-default'
                          : isCurrentActive
                          ? 'bg-gradient-to-b from-amber-400/25 via-emerald-500/20 to-zinc-900 border-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.65)] scale-[1.04]'
                          : isRestored
                          ? 'bg-gradient-to-b from-emerald-500/20 via-zinc-900 to-zinc-950 border-emerald-400/80 shadow-[0_0_16px_rgba(16,185,129,0.35)]'
                          : isDocked
                          ? 'bg-zinc-900 border-rose-400/70'
                          : 'bg-zinc-950 border-zinc-800'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between">
                        <span className="text-[10px] font-mono text-zinc-400 font-bold">Pod #{idx + 1}</span>
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            !pok
                              ? 'bg-zinc-800'
                              : isCurrentActive || isGlowingPulse
                              ? 'bg-amber-300 shadow-[0_0_10px_#fde047]'
                              : isRestored
                              ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]'
                              : 'bg-rose-500'
                          }`}
                        />
                      </div>

                      {pok ? (
                        <div className="flex flex-col items-center my-1">
                          <img
                            src={getSprite(pok.pokemonId, pok.isShiny)}
                            alt={pok.name}
                            className={`w-16 h-16 sm:w-20 sm:h-20 object-contain pixelated ${
                              isCurrentActive ? 'scale-110 drop-shadow-[0_0_10px_rgba(52,211,153,0.9)]' : 'drop-shadow'
                            }`}
                          />
                          <span className="text-[10px] sm:text-[11px] font-black uppercase text-zinc-100 truncate max-w-[90px] mt-1">
                            {pok.name}
                          </span>
                          <span className="text-[9px] font-mono text-zinc-400">
                            Lv.{pok.level}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center my-3">
                          <span className="text-xl opacity-30">⚪</span>
                          <span className="text-[9px] font-mono text-zinc-700 mt-1">Vazio</span>
                        </div>
                      )}

                      <div className="w-full mt-1">
                        <div className="w-full bg-black/60 h-1.5 rounded-full overflow-hidden border border-zinc-800 mb-1">
                          <div
                            className={`h-full ${isRestored ? 'bg-emerald-400' : 'bg-rose-500'} transition-all duration-300`}
                            style={{ width: pok ? (isRestored ? '100%' : '40%') : '0%' }}
                          />
                        </div>
                        <span className="text-[9px] font-mono font-bold text-emerald-400 block text-center">
                          {pok ? (isRestored ? '100% HP & PP' : 'Restaurando...') : '---'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Architectural Floorplan & Center Map */}
        {activeTab === 'floorplan' && (
          <div className="p-3 sm:p-4 space-y-3 overflow-y-auto">
            <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800">
              <span className="text-xs font-bold text-zinc-200 uppercase tracking-wide block mb-1">
                Planta Baixa Oficial do Centro Pokémon ({hubName})
              </span>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Cada Centro Pokémon de Kanto oferece infraestrutura completa com suporte médico 24h, terminal PC de armazenamento em nuvem e conexão direta com a Liga Pokémon.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { name: '1. Balcão de Atendimento Médico', desc: 'Enfermeira Joy e Chansey cuidam do bem-estar e saúde de toda a equipe.', icon: '👩‍⚕️', status: 'Ativo' },
                { name: '2. Terminal PC do Bill', desc: 'Acesso instantâneo às Boxes de armazenamento de Pokémon capturados.', icon: '💻', status: 'Online' },
                { name: '3. Máquina de Cura Bio-Restauradora', desc: 'Restauração atômica de HP, PP e remoção de paralisia, veneno ou queimadura.', icon: '⚡', status: 'Operacional' },
                { name: '4. Balcão Comercial PokéMart Express', desc: 'Abastecimento de Pokébolas, Poções e Pedras Evolutivas.', icon: '🛒', status: 'Aberto' },
                { name: '5. Clube de Batalha & Link Cable', desc: 'Conexão para confrontos e trocas de Pokémon.', icon: '⚔️', status: 'Disponível' },
                { name: '6. Sala de Espera dos Treinadores', desc: 'Espaço para descanso, notícias da Liga e previsão do tempo regional.', icon: '☕', status: 'Aconchegante' }
              ].map(fac => (
                <div key={fac.name} className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 flex items-start gap-2.5">
                  <span className="text-xl shrink-0 p-1 rounded-lg bg-zinc-950 border border-zinc-800">{fac.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs text-zinc-100">{fac.name}</span>
                      <span className="text-[9px] font-mono text-emerald-400 font-bold bg-emerald-950/80 px-1.5 py-0.2 rounded border border-emerald-500/40">
                        {fac.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">{fac.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: City Guide & Landmarks */}
        {activeTab === 'city' && (
          <div className="p-3 sm:p-4 space-y-3 overflow-y-auto">
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900/90 to-zinc-950 border border-rose-500/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-black text-sm text-white flex items-center gap-1.5">
                  <MapPin size={15} className="text-rose-400" />
                  {cityInfo.title}
                </span>
                {cityInfo.badge && (
                  <span className="text-[10px] font-black text-amber-300 bg-amber-950/80 border border-amber-500/40 px-2 py-0.5 rounded">
                    🏆 {cityInfo.badge}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {cityInfo.desc}
              </p>
              {cityInfo.gymLeader && (
                <div className="text-xs text-amber-300 font-bold">
                  👑 Líder de Ginásio Local: <span className="text-white">{cityInfo.gymLeader}</span>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
              <span className="text-xs font-bold text-zinc-200 block">
                Pontos de Interesse & Marcos da Cidade:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {cityInfo.services.map(s => (
                  <div key={s} className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-bold text-zinc-300 flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                    <span className="truncate">{s}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="p-3 bg-zinc-900/95 border-t border-zinc-800 flex items-center justify-between gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={handleReplayClick}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
              title="Tocar a melodia de cura novamente"
            >
              <RotateCcw size={13} />
              <span>Cura Novamente</span>
            </button>

            <button
              onClick={onToggleAutoHeal}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                autoHealOn
                  ? 'bg-emerald-950/80 border border-emerald-500/70 text-emerald-300'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
              }`}
            >
              <span>{autoHealOn ? '✓ Auto-Cura: ON' : 'Auto-Cura: OFF'}</span>
            </button>
          </div>

          <button
            onClick={onReturnToBattle}
            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs flex items-center gap-1.5 transition active:scale-95 shadow-lg cursor-pointer"
          >
            <span>⚔️ Retornar à Batalha</span>
            <ChevronRight size={14} />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
