import React, { useState } from 'react';
import { PokemonInstance, ElementType, BasePokemon, HeldItemId } from '../types';
import { POKEMON_DB } from '../data/pokemon';
import { MOVES } from '../data/moves';
import {
  NATURES,
  ABILITIES,
  HELD_ITEMS,
  HELD_ITEM_LIST,
  getIvPercentage,
  getIvGrade,
  resolveAbilityForSpecies
} from '../data/rpgSystems';
import { useGameContext } from '../store/GameContext';
import { TYPE_CHART, getMultiplier } from '../engine/typeChart';
import { getSprite, getAnimatedSprite, get3DHomeModel, getItemSprite } from '../utils/helpers';
import { getTypeColor } from '../utils/colors';
import { playButtonSound, playShinySparkleSound, playUiClickSound, playPokemonCry } from '../utils/audio';
import {
  X,
  Sparkles,
  Heart,
  Shield,
  Zap,
  Activity,
  Award,
  ChevronRight,
  Maximize2,
  Box,
  Star,
  Flame,
  Info,
  Volume2
} from 'lucide-react';

interface PokemonDetailModalProps {
  pokemon: PokemonInstance;
  isOpen: boolean;
  onClose: () => void;
  onOpen3DShowcase: () => void;
  onOpenManageMoves?: () => void;
  onSetLead?: () => void;
  onTransfer?: () => void; // Deposit or Withdraw
  isPartyMember?: boolean;
  isLead?: boolean;
}

type DetailTab = 'stats' | 'moves' | 'types' | 'evolution';

const ALL_ELEMENT_TYPES: ElementType[] = [
  'Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice',
  'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug',
  'Rock', 'Ghost', 'Dragon', 'Steel', 'Fairy'
];

export const PokemonDetailModal: React.FC<PokemonDetailModalProps> = ({
  pokemon,
  isOpen,
  onClose,
  onOpen3DShowcase,
  onOpenManageMoves,
  onSetLead,
  onTransfer,
  isPartyMember = false,
  isLead = false
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('stats');
  const [showShiny, setShowShiny] = useState<boolean>(Boolean(pokemon.isShiny));
  const { state, dispatch } = useGameContext();

  if (!isOpen) return null;

  const base: BasePokemon = POKEMON_DB[pokemon.pokemonId] || {
    id: pokemon.pokemonId,
    name: pokemon.name,
    types: ['Normal' as ElementType],
    baseHp: 45,
    baseAttack: 50,
    baseDefense: 50,
    catchRate: 45,
    learnset: []
  };

  const types = base.types || ['Normal'];
  const totalBase = base.baseHp + base.baseAttack + base.baseDefense;

  // Compute elemental weaknesses and resistances
  const weaknesses: { type: ElementType; mult: number }[] = [];
  const resistances: { type: ElementType; mult: number }[] = [];
  const immunities: { type: ElementType; mult: number }[] = [];

  ALL_ELEMENT_TYPES.forEach(attackingType => {
    const mult = getMultiplier(attackingType, types);
    if (mult > 1) weaknesses.push({ type: attackingType, mult });
    else if (mult === 0) immunities.push({ type: attackingType, mult });
    else if (mult < 1) resistances.push({ type: attackingType, mult });
  });

  // Real IVs, Nature, Ability, and Held Item
  const livePokemon =
    state.party.find(p => p.uid === pokemon.uid) ||
    state.pc.find(p => p.uid === pokemon.uid) ||
    pokemon;
  const natureCfg = livePokemon.nature && NATURES[livePokemon.nature] ? NATURES[livePokemon.nature] : NATURES.hardy;
  const ivPct = getIvPercentage(livePokemon.ivs);
  const ivGrade = getIvGrade(livePokemon.ivs);
  const abilityKey = livePokemon.ability || resolveAbilityForSpecies(livePokemon.pokemonId, types);
  const abilityCfg = ABILITIES[abilityKey] || ABILITIES.adaptability;
  const equippedHeld = livePokemon.heldItem ? HELD_ITEMS[livePokemon.heldItem] : null;
  const heldBag = state.inventory.heldItems || {};

  const handleEquipHeldItem = (itemId: HeldItemId | null) => {
    playButtonSound();
    dispatch(prev => {
      const prevHeld = livePokemon.heldItem || null;
      if (prevHeld === itemId) return prev;
      const nextBag: Partial<Record<HeldItemId, number>> = { ...(prev.inventory.heldItems || {}) };

      if (itemId && (nextBag[itemId] || 0) <= 0) return prev;
      if (prevHeld) {
        nextBag[prevHeld] = (nextBag[prevHeld] || 0) + 1;
      }
      if (itemId) {
        nextBag[itemId] = Math.max(0, (nextBag[itemId] || 0) - 1);
      }

      const patchList = (list: PokemonInstance[]) =>
        list.map(p => (p.uid === livePokemon.uid ? { ...p, heldItem: itemId } : p));

      return {
        ...prev,
        party: patchList(prev.party),
        pc: patchList(prev.pc),
        inventory: {
          ...prev.inventory,
          heldItems: nextBag
        },
        logs: [
          itemId
            ? `🎒 ${livePokemon.name} equipou ${HELD_ITEMS[itemId].emoji} ${HELD_ITEMS[itemId].name}!`
            : `🎒 ${livePokemon.name} guardou ${prevHeld ? HELD_ITEMS[prevHeld].name : 'item'} na mochila.`,
          ...prev.logs
        ].slice(0, 50)
      };
    });
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in select-none">
      <div className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-700/80 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Top Header Card */}
        <div className="p-3 sm:p-4 bg-gradient-to-r from-zinc-900 via-zinc-900/90 to-zinc-950 border-b border-zinc-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-zinc-950/90 border border-zinc-700/80 flex items-center justify-center shrink-0 shadow-inner overflow-hidden group">
              <img
                src={getAnimatedSprite(pokemon.pokemonId, showShiny)}
                alt={pokemon.name}
                className="w-18 h-18 sm:w-20 sm:h-20 object-contain drop-shadow"
                onError={(e) => {
                  e.currentTarget.src = getSprite(pokemon.pokemonId, showShiny);
                }}
              />
              <button
                onClick={() => playPokemonCry(pokemon.pokemonId, { force: true, volume: 0.3 })}
                className="absolute bottom-1 left-1 p-1 rounded bg-black/70 hover:bg-black text-cyan-300 border border-zinc-700 cursor-pointer"
                title="Ouvir Grito (Cry) do Pokémon"
              >
                <Volume2 size={10} />
              </button>
              <button
                onClick={() => {
                  playShinySparkleSound();
                  setShowShiny(prev => !prev);
                }}
                className="absolute bottom-1 right-1 p-0.5 rounded bg-black/70 hover:bg-black text-[9px] text-amber-400 border border-zinc-700 cursor-pointer"
                title="Alternar versão Normal e Shiny"
              >
                ✨
              </button>
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs text-zinc-400 font-bold">
                  #{String(pokemon.pokemonId).padStart(3, '0')}
                </span>
                <h3 className="font-black text-base sm:text-lg text-white uppercase tracking-wide">
                  {pokemon.name}
                </h3>
                {pokemon.isShiny && (
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    ✨ SHINY
                  </span>
                )}
                {pokemon.isBred && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                    🧬 CHOCADO
                  </span>
                )}
                {pokemon.prestigeLevel ? (
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40">
                    {'⭐'.repeat(Math.min(3, pokemon.prestigeLevel))}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                <span className="font-mono text-xs font-bold text-amber-300 bg-zinc-800/80 px-2 py-0.5 rounded border border-zinc-700">
                  Nível {pokemon.level}
                </span>
                {types.map(t => (
                  <span key={t} className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase ${getTypeColor(t)}`}>
                    {t}
                  </span>
                ))}
                {isLead && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-red-950/80 text-red-300 border border-red-600/50">
                    👑 LÍDER
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onOpen3DShowcase();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/60 text-cyan-300 text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-sm"
              title="Abrir Visualizador 3D Grande"
            >
              <Maximize2 size={13} />
              <span className="hidden sm:inline">3D Grande</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-4 bg-zinc-900 border-b border-zinc-800 text-xs font-bold shrink-0">
          {[
            { id: 'stats' as const, label: 'Estatísticas', icon: '📊' },
            { id: 'moves' as const, label: 'Golpes', icon: '⚔️' },
            { id: 'types' as const, label: 'Fraquezas', icon: '🛡️' },
            { id: 'evolution' as const, label: 'Evolução', icon: '🧬' }
          ].map(t => (
            <button
              key={t.id}
              onClick={() => {
                playUiClickSound();
                setActiveTab(t.id);
              }}
              className={`py-2 px-1 text-center transition flex items-center justify-center gap-1 cursor-pointer ${
                activeTab === t.id
                  ? 'bg-zinc-800/90 text-amber-300 border-b-2 border-amber-400 font-extrabold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>{t.icon}</span>
              <span className="truncate">{t.label}</span>
            </button>
          ))}
        </div>

        {/* Scrollable Modal Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3.5">
          
          {/* TAB 1: ESTATÍSTICAS */}
          {activeTab === 'stats' && (
            <div className="space-y-3">
              {/* HP & EXP Progress */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-zinc-300 flex items-center gap-1">
                      <Heart size={13} className="text-red-400" /> Saúde (HP)
                    </span>
                    <span className="font-mono text-zinc-100 tabular-nums">
                      {pokemon.currentHp} / {pokemon.maxHp}
                    </span>
                  </div>
                  <div className="w-full bg-zinc-950 h-2 rounded-full overflow-hidden border border-zinc-800">
                    <div
                      className="h-full bg-gradient-to-r from-red-500 to-emerald-400 transition-all duration-300"
                      style={{ width: `${Math.max(0, Math.min(100, (pokemon.currentHp / pokemon.maxHp) * 100))}%` }}
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-zinc-300 flex items-center gap-1">
                      <Zap size={13} className="text-cyan-400" /> Experiência (EXP)
                    </span>
                    <span className="font-mono text-cyan-300 tabular-nums">
                      {pokemon.xp} / {pokemon.xpToNextLevel}
                    </span>
                  </div>
                  <div className="w-full bg-zinc-950 h-2 rounded-full overflow-hidden border border-zinc-800">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-600 to-cyan-400 transition-all duration-300"
                      style={{ width: `${Math.min(100, (pokemon.xp / pokemon.xpToNextLevel) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Combat Stats Grid */}
              <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5 flex-wrap gap-1">
                  <span className="text-xs font-bold text-zinc-200 uppercase tracking-wide">
                    Atributos, IVs & Natureza
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/40 text-indigo-200" title={natureCfg.summary}>
                      {natureCfg.name} ({natureCfg.summary})
                    </span>
                    <span className={`text-[10px] font-mono font-black px-2 py-0.5 rounded border ${ivGrade.colorClass}`}>
                      IV {ivPct}% • {ivGrade.label}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {[
                    { label: 'Ataque', val: livePokemon.attack, baseVal: base.baseAttack, iv: livePokemon.ivs?.atk ?? 15, color: 'bg-amber-400', max: 280 },
                    { label: 'Defesa', val: livePokemon.defense, baseVal: base.baseDefense, iv: livePokemon.ivs?.def ?? 15, color: 'bg-blue-400', max: 280 },
                    { label: 'Vida Máxima (HP)', val: livePokemon.maxHp, baseVal: base.baseHp, iv: livePokemon.ivs?.hp ?? 15, color: 'bg-emerald-400', max: 320 }
                  ].map(stat => (
                    <div key={stat.label} className="text-xs">
                      <div className="flex justify-between items-center mb-0.5">
                        <span className="text-zinc-300 font-semibold">{stat.label}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-zinc-500 font-mono">Base: {stat.baseVal}</span>
                          <span className={`text-[10px] font-mono font-bold ${stat.iv >= 28 ? 'text-amber-300' : stat.iv >= 20 ? 'text-cyan-300' : 'text-zinc-400'}`}>
                            IV {stat.iv}/31
                          </span>
                          <span className="font-mono font-bold text-zinc-100 tabular-nums w-12 text-right">
                            {stat.val}
                          </span>
                        </div>
                      </div>
                      <div className="w-full bg-zinc-950 h-2 rounded-full overflow-hidden border border-zinc-800">
                        <div
                          className={`h-full ${stat.color} transition-all duration-300`}
                          style={{ width: `${Math.min(100, (stat.val / stat.max) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Active Ability & Held Item Equipment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Habilidade Passiva Ativa
                  </div>
                  <div className="flex items-center gap-1.5 font-black text-amber-300 text-sm">
                    <span>{abilityCfg.icon}</span>
                    <span>{abilityCfg.name}</span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-snug">{abilityCfg.description}</p>
                </div>

                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Item Equipado (Held Item)
                    </span>
                    {equippedHeld && (
                      <button
                        onClick={() => handleEquipHeldItem(null)}
                        className="text-[10px] font-bold text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                  {equippedHeld ? (
                    <div className="flex items-center gap-2 p-1.5 rounded-lg bg-indigo-500/15 border border-indigo-400/40">
                      <img
                        src={getItemSprite(equippedHeld.iconSlug)}
                        alt={equippedHeld.name}
                        className="w-6 h-6 object-contain"
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-white text-xs truncate">
                          {equippedHeld.emoji} {equippedHeld.name}
                        </div>
                        <div className="text-[10px] text-indigo-200 truncate">{equippedHeld.shortTag}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-zinc-500">Nenhum item equipado (compre no PokéMart).</div>
                  )}

                  {HELD_ITEM_LIST.some(i => (heldBag[i.id] || 0) > 0) && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {HELD_ITEM_LIST.filter(i => (heldBag[i.id] || 0) > 0).map(item => (
                        <button
                          key={item.id}
                          onClick={() => handleEquipHeldItem(item.id)}
                          className="px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-indigo-600 text-[10px] font-bold text-zinc-200 hover:text-white border border-zinc-700 transition cursor-pointer"
                          title={item.description}
                        >
                          {item.emoji} {item.name} ({heldBag[item.id]})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Additional Details */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-zinc-800">
                  <span className="text-[10px] text-zinc-400 block font-mono">Taxa de Captura Base</span>
                  <span className="font-bold text-zinc-200">{base.catchRate || 45} / 255</span>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-zinc-800">
                  <span className="text-[10px] text-zinc-400 block font-mono">Total de Status Base</span>
                  <span className="font-bold text-amber-300">{totalBase} BST</span>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-zinc-800 col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-zinc-400 block font-mono">Estado de Batalha</span>
                  <span className={`font-bold ${pokemon.status === 'fainted' ? 'text-red-400' : 'text-emerald-400'}`}>
                    {pokemon.status === 'fainted' ? '💀 Desmaiado' : '⚡ Pronto p/ Batalha'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: GOLPES */}
          {activeTab === 'moves' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-300">
                  Golpes Ativos em Batalha ({pokemon.moves?.length || 1}/4)
                </span>
                {onOpenManageMoves && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenManageMoves();
                    }}
                    className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold transition cursor-pointer"
                  >
                    ✎ Substituir Golpes
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(pokemon.moves && pokemon.moves.length > 0 ? pokemon.moves : ['tackle']).map(moveId => {
                  const m = MOVES[moveId] || MOVES['tackle'];
                  const isSelected = pokemon.selectedMove === moveId;
                  const pp = pokemon.movePp?.[moveId] !== undefined ? pokemon.movePp[moveId] : m.pp;

                  return (
                    <div
                      key={moveId}
                      className={`p-2.5 rounded-xl border flex flex-col justify-between transition ${
                        isSelected
                          ? 'bg-amber-950/30 border-amber-500/70 shadow-sm'
                          : 'bg-zinc-900/80 border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded uppercase ${getTypeColor(m.type)}`}>
                            {m.type}
                          </span>
                          <span className="font-extrabold text-xs text-zinc-100">{m.name}</span>
                        </div>
                        {isSelected && (
                          <span className="text-[9px] font-bold text-amber-300 bg-amber-500/20 px-1 rounded">
                            AUTO
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 mt-2 pt-1 border-t border-zinc-800/80">
                        <span>Poder: <b className="text-zinc-200">{m.power}</b></span>
                        <span>Precisão: <b className="text-zinc-200">{m.accuracy}%</b></span>
                        <span>PP: <b className="text-cyan-300">{pp}/{m.pp}</b></span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Learnset Preview */}
              {base.learnset && base.learnset.length > 0 && (
                <div className="p-3 rounded-xl bg-zinc-900/50 border border-zinc-800 mt-2">
                  <span className="text-xs font-bold text-zinc-300 block mb-2">
                    Ataques Aprendidos por Nível (Pool da Espécie)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {base.learnset.map(l => {
                      const lm = MOVES[l.moveId];
                      return (
                        <div
                          key={l.moveId + l.level}
                          className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-[10px] font-mono flex items-center gap-1"
                        >
                          <span className="text-amber-400 font-bold">Lv.{l.level}</span>
                          <span className="text-zinc-200">{lm?.name || l.moveId}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: FRAQUEZAS & RESISTÊNCIAS */}
          {activeTab === 'types' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                  <span>💥 Fraquezas de Dano (Recebe Super Efetivo):</span>
                </span>
                {weaknesses.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {weaknesses.map(w => (
                      <div
                        key={w.type}
                        className="px-2 py-1 rounded bg-zinc-950 border border-rose-900/60 flex items-center gap-1.5"
                      >
                        <span className={`text-[9px] font-bold px-1 rounded ${getTypeColor(w.type)}`}>
                          {w.type}
                        </span>
                        <span className="font-mono text-xs font-black text-rose-400">{w.mult}x</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-zinc-400">Nenhuma fraqueza crítica!</span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <span>🛡️ Resistências de Dano (Recebe Dano Reduzido):</span>
                </span>
                {resistances.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {resistances.map(r => (
                      <div
                        key={r.type}
                        className="px-2 py-1 rounded bg-zinc-950 border border-emerald-900/60 flex items-center gap-1.5"
                      >
                        <span className={`text-[9px] font-bold px-1 rounded ${getTypeColor(r.type)}`}>
                          {r.type}
                        </span>
                        <span className="font-mono text-xs font-black text-emerald-400">{r.mult}x</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-zinc-400">Sem resistências elementais.</span>
                )}
              </div>

              {immunities.length > 0 && (
                <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                  <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                    <span>✨ Imunidades (Dano Zero • 0x):</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {immunities.map(im => (
                      <div
                        key={im.type}
                        className="px-2 py-1 rounded bg-zinc-950 border border-cyan-900/60 flex items-center gap-1.5"
                      >
                        <span className={`text-[9px] font-bold px-1 rounded ${getTypeColor(im.type)}`}>
                          {im.type}
                        </span>
                        <span className="font-mono text-xs font-black text-cyan-300">0x (Imune)</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: EVOLUÇÃO */}
          {activeTab === 'evolution' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
                <span className="text-xs font-bold text-zinc-200 block mb-2">
                  Cadeia Evolutiva de {pokemon.name}
                </span>

                <div className="flex items-center gap-3 overflow-x-auto py-2">
                  {/* Current Form */}
                  <div className="flex flex-col items-center p-2 rounded-lg bg-zinc-950 border border-amber-500/60 shrink-0">
                    <img
                      src={getSprite(pokemon.pokemonId, showShiny)}
                      alt={pokemon.name}
                      className="w-12 h-12 pixelated drop-shadow"
                    />
                    <span className="font-bold text-xs text-amber-300 mt-1 uppercase">{pokemon.name}</span>
                    <span className="font-mono text-[10px] text-zinc-400">#{pokemon.pokemonId}</span>
                  </div>

                  {base.evolvesTo && (
                    <>
                      <div className="flex flex-col items-center text-zinc-400">
                        <ChevronRight size={20} className="text-amber-400" />
                        <span className="text-[9px] font-mono text-zinc-300 font-bold mt-0.5">
                          {base.evolutionLevel
                            ? `Lv. ${base.evolutionLevel}`
                            : base.evolutionItem
                            ? `Pedra (${base.evolutionItem})`
                            : 'Evolução'}
                        </span>
                      </div>

                      {/* Next Form */}
                      {(() => {
                        const nextPok = POKEMON_DB[base.evolvesTo];
                        if (!nextPok) return null;
                        return (
                          <div className="flex flex-col items-center p-2 rounded-lg bg-zinc-950/70 border border-zinc-800 shrink-0">
                            <img
                              src={getSprite(nextPok.id, showShiny)}
                              alt={nextPok.name}
                              className="w-12 h-12 pixelated drop-shadow opacity-90"
                            />
                            <span className="font-bold text-xs text-zinc-200 mt-1 uppercase">{nextPok.name}</span>
                            <span className="font-mono text-[10px] text-zinc-400">#{nextPok.id}</span>
                          </div>
                        );
                      })()}
                    </>
                  )}

                  {!base.evolvesTo && (
                    <div className="text-xs text-emerald-400 font-bold px-3 py-2 rounded bg-zinc-950 border border-zinc-800">
                      ✓ Estágio Final (Evolução Completa)
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Quick Action Bar */}
        <div className="p-3 bg-zinc-900 border-t border-zinc-800 flex items-center justify-between gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5">
            {isPartyMember && !isLead && onSetLead && (
              <button
                onClick={() => {
                  onSetLead();
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-black flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-md"
              >
                <Star size={13} />
                <span>Tornar Líder</span>
              </button>
            )}

            {onTransfer && (
              <button
                onClick={() => {
                  onTransfer();
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
              >
                <Box size={13} />
                <span>{isPartyMember ? 'Guardar no PC' : 'Mover p/ Equipe'}</span>
              </button>
            )}
          </div>

          <button
            onClick={() => {
              onClose();
              onOpen3DShowcase();
            }}
            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs flex items-center gap-1.5 transition active:scale-95 shadow-lg cursor-pointer"
          >
            <Maximize2 size={13} />
            <span>Visualização 3D Grande (360°)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
