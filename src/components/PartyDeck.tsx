import React, { useState, useMemo } from 'react';
import { useGameContext } from '../store/GameContext';
import { POKEMON_DB } from '../data/pokemon';
import {
  getSprite,
  getAnimatedSprite,
  get3DHomeModel,
  handleSpriteError
} from '../utils/helpers';
import { getTypeColor } from '../utils/colors';
import { PokemonInstance, ElementType } from '../types';
import { ManageMovesModal } from './ManageMovesModal';
import { ConfirmDialog } from './DialogModal';
import { playLevelUpSound, playButtonSound, playEvolutionFanfare, playPokemonCry } from '../utils/audio';
import {
  getWeakerDuplicatesToRelease,
  promoteStrongestAndCleanWeakerDuplicates
} from '../engine/combat';
import {
  Star,
  ArrowRightLeft,
  Trash2,
  Heart,
  Sparkles,
  Box,
  LayoutGrid,
  List,
  Layers,
  ChevronUp,
  ChevronDown,
  GripVertical,
  Search,
  Filter,
  ArrowUpDown,
  MoreVertical,
  X
} from 'lucide-react';
import { PokemonActionMenu } from './PokemonActionMenu';
import { PokemonDetailModal } from './PokemonDetailModal';
import { Pokemon3DShowcaseModal } from './Pokemon3DShowcaseModal';

interface PartyDeckProps {
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

export type PokemonViewMode = 'CARDS' | '3D' | 'ICONS' | 'LIST';
type PcCategoryFilter = 'ALL' | 'SHINY' | 'PRESTIGE' | 'LEGENDARY' | 'EVOLVE' | 'DUPLICATES';
type PcSortOption =
  | 'manual'
  | 'level_desc'
  | 'level_asc'
  | 'dex_asc'
  | 'dex_desc'
  | 'power_desc'
  | 'attack_desc'
  | 'shiny_first'
  | 'name_asc';

const LEGENDARY_IDS = new Set([144, 145, 146, 149, 150, 151]);

const ALL_TYPES: ElementType[] = [
  'Normal',
  'Fire',
  'Water',
  'Grass',
  'Electric',
  'Ice',
  'Fighting',
  'Poison',
  'Ground',
  'Flying',
  'Psychic',
  'Bug',
  'Rock',
  'Ghost',
  'Dragon',
  'Steel',
  'Fairy',
  'Dark'
];

export const PartyDeck: React.FC<PartyDeckProps> = ({ onShowToast }) => {
  const { state, dispatch } = useGameContext();
  const [tab, setTab] = useState<'PARTY' | 'PC'>('PARTY');
  const [viewMode, setViewMode] = useState<PokemonViewMode>('CARDS');

  // PC Box Search, Filters & Sorting state
  const [pcSearch, setPcSearch] = useState('');
  const [pcCategory, setPcCategory] = useState<PcCategoryFilter>('ALL');
  const [pcTypeFilter, setPcTypeFilter] = useState<ElementType | 'ALL'>('ALL');
  const [pcSortBy, setPcSortBy] = useState<PcSortOption>('level_desc');

  const [managingMovesPok, setManagingMovesPok] = useState<{
    pokemon: PokemonInstance;
    index: number;
    isPc?: boolean;
  } | null>(null);
  const [draggedPartyIdx, setDraggedPartyIdx] = useState<number | null>(null);
  const [dragOverPartyIdx, setDragOverPartyIdx] = useState<number | null>(null);
  const [draggedPcUid, setDraggedPcUid] = useState<string | null>(null);

  // Release confirmation dialog state
  const [releaseDialog, setReleaseDialog] = useState<{
    isOpen: boolean;
    pokemon: PokemonInstance | null;
    isPc: boolean;
  }>({
    isOpen: false,
    pokemon: null,
    isPc: false
  });

  const [massReleaseConfirmOpen, setMassReleaseConfirmOpen] = useState(false);

  // Interactive Pokemon Action Menu & Showcase / Detail Modals
  const [actionMenuState, setActionMenuState] = useState<{
    pokemon: PokemonInstance;
    isParty: boolean;
    idx?: number;
    pos?: { x: number; y: number } | null;
  } | null>(null);

  const [detailModalPok, setDetailModalPok] = useState<{
    pokemon: PokemonInstance;
    isParty: boolean;
    isLead?: boolean;
    idx?: number;
  } | null>(null);

  const [showcase3DPok, setShowcase3DPok] = useState<PokemonInstance | null>(null);

  // Check if a pokemon can evolve via inventory stone
  const getAvailableEvolution = (pok: PokemonInstance) => {
    const base = POKEMON_DB[pok.pokemonId];
    if (!base) return null;

    if (base.evolutionItem && (state.inventory as any)[base.evolutionItem] > 0 && base.evolvesTo) {
      return { item: base.evolutionItem, evolvesTo: base.evolvesTo };
    }

    if (base.altEvolutions) {
      for (const alt of base.altEvolutions) {
        if ((state.inventory as any)[alt.item] > 0) {
          return { item: alt.item, evolvesTo: alt.evolvesTo };
        }
      }
    }
    return null;
  };

  // Species count map across Party + PC to identify duplicates
  const speciesCountMap = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const p of [...state.party, ...state.pc]) {
      counts[p.pokemonId] = (counts[p.pokemonId] || 0) + 1;
    }
    return counts;
  }, [state.party, state.pc]);

  // Identify weaker duplicates in PC (including duplicate Legendaries while always preserving the strongest copy of every species and all Shinies/Prestiged/Bred)
  const duplicateCleanSummary = useMemo(
    () => getWeakerDuplicatesToRelease(state.party, state.pc),
    [state.party, state.pc]
  );
  const releasableDuplicates = duplicateCleanSummary.weakerDuplicates;

  // Manual reordering of Party Pokémon (via Up/Down buttons or Drag & Drop)
  const handleMovePartySlot = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= state.party.length ||
      toIdx >= state.party.length
    ) {
      return;
    }
    playButtonSound();

    dispatch(prev => {
      const activeUid = prev.party[prev.activePokemonIndex]?.uid;
      const nextParty = [...prev.party];
      const [movedPok] = nextParty.splice(fromIdx, 1);
      nextParty.splice(toIdx, 0, movedPok);

      const newActiveIdx = activeUid
        ? Math.max(0, nextParty.findIndex(p => p.uid === activeUid))
        : 0;

      return {
        ...prev,
        party: nextParty,
        activePokemonIndex: newActiveIdx
      };
    });
  };

  // Manual reordering of PC Box Pokémon
  const handleMovePcSlot = (uid: string, direction: -1 | 1) => {
    playButtonSound();
    setPcSortBy('manual');
    dispatch(prev => {
      const idx = prev.pc.findIndex(p => p.uid === uid);
      const targetIdx = idx + direction;
      if (idx === -1 || targetIdx < 0 || targetIdx >= prev.pc.length) return prev;
      const nextPc = [...prev.pc];
      const [moved] = nextPc.splice(idx, 1);
      nextPc.splice(targetIdx, 0, moved);
      return {
        ...prev,
        pc: nextPc
      };
    });
  };

  const handleDropPcOnUid = (sourceUid: string, targetUid: string) => {
    if (!sourceUid || sourceUid === targetUid) return;
    playButtonSound();
    setPcSortBy('manual');
    dispatch(prev => {
      const fromIdx = prev.pc.findIndex(p => p.uid === sourceUid);
      const toIdx = prev.pc.findIndex(p => p.uid === targetUid);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const nextPc = [...prev.pc];
      const [moved] = nextPc.splice(fromIdx, 1);
      nextPc.splice(toIdx, 0, moved);
      return {
        ...prev,
        pc: nextPc
      };
    });
  };

  const handleSortParty = (criteria: 'level' | 'dex' | 'attack' | 'hp') => {
    playButtonSound();
    dispatch(prev => {
      const activeUid = prev.party[prev.activePokemonIndex]?.uid;
      const nextParty = [...prev.party].sort((a, b) => {
        if (criteria === 'level') return b.level - a.level || b.attack - a.attack;
        if (criteria === 'dex') return a.pokemonId - b.pokemonId || b.level - a.level;
        if (criteria === 'attack') return b.attack - a.attack || b.level - a.level;
        return b.maxHp - a.maxHp || b.level - a.level;
      });
      const newActiveIdx = activeUid
        ? Math.max(0, nextParty.findIndex(p => p.uid === activeUid))
        : 0;
      return {
        ...prev,
        party: nextParty,
        activePokemonIndex: newActiveIdx
      };
    });
    const labelMap = {
      level: 'Nível',
      dex: 'Nº Pokédex (#001-151)',
      attack: 'Ataque',
      hp: 'HP'
    };
    onShowToast(`Equipe ordenada por ${labelMap[criteria]}!`, 'info');
  };

  const handleEvolve = (uid: string, item: string, evolvesTo: number, isPc = false) => {
    const evolution = POKEMON_DB[evolvesTo];
    if (!evolution) return;

    playEvolutionFanfare();

    dispatch(prev => {
      const newInv = { ...prev.inventory, [item]: (prev.inventory as any)[item] - 1 };
      const list = isPc ? [...prev.pc] : [...prev.party];
      const idx = list.findIndex(p => p.uid === uid);
      if (idx === -1) return prev;

      const pok = { ...list[idx] };
      const oldName = pok.name;
      pok.pokemonId = evolution.id;
      pok.name = evolution.name;
      pok.maxHp += Math.floor(evolution.baseHp * 0.2);
      pok.attack += Math.floor(evolution.baseAttack * 0.2);
      pok.defense += Math.floor(evolution.baseDefense * 0.2);
      pok.currentHp = pok.maxHp;

      list[idx] = pok;

      const newCaught = prev.caught.includes(evolution.id) ? prev.caught : [...prev.caught, evolution.id];
      const newDex = prev.pokedex.includes(evolution.id) ? prev.pokedex : [...prev.pokedex, evolution.id];

      return {
        ...prev,
        inventory: newInv,
        party: isPc ? prev.party : list,
        pc: isPc ? list : prev.pc,
        caught: newCaught,
        pokedex: newDex,
        logs: [`★ Parabéns! Seu ${oldName} evoluiu para ${evolution.name}!`, ...prev.logs].slice(0, 50)
      };
    });

    onShowToast(`★ Evoluiu para ${evolution.name}!`, 'success');
  };

  const handleUsePotion = (idx: number) => {
    if ((state.inventory.potion || 0) <= 0) {
      onShowToast('Você não tem poções na mochila! Compre na Loja.', 'warn');
      return;
    }
    const pok = state.party[idx];
    if (pok.currentHp >= pok.maxHp) {
      onShowToast(`${pok.name} já está com a vida máxima!`, 'info');
      return;
    }

    playButtonSound();
    dispatch(prev => {
      const newParty = [...prev.party];
      const p = { ...newParty[idx] };
      p.currentHp = Math.min(p.maxHp, p.currentHp + 30);
      p.status = 'healthy';
      newParty[idx] = p;

      return {
        ...prev,
        party: newParty,
        inventory: { ...prev.inventory, potion: prev.inventory.potion - 1 },
        logs: [`Usou uma Poção em ${p.name}! (+30 HP)`, ...prev.logs].slice(0, 50)
      };
    });

    onShowToast(`+30 HP em ${pok.name}!`, 'success');
  };

  const handleSetLead = (idx: number) => {
    playButtonSound();
    dispatch(prev => ({
      ...prev,
      activePokemonIndex: idx,
      logs: [`Vai, ${prev.party[idx].name}!`, ...prev.logs].slice(0, 50)
    }));
    onShowToast(`${state.party[idx].name} agora é o líder de batalha!`, 'info');
  };

  const handleDepositToPc = (uid: string) => {
    if (state.party.length <= 1) {
      onShowToast('Você precisa manter pelo menos 1 Pokémon na equipe!', 'warn');
      return;
    }

    playButtonSound();
    dispatch(prev => {
      const pok = prev.party.find(p => p.uid === uid);
      if (!pok) return prev;
      const activeUid = prev.party[prev.activePokemonIndex]?.uid;
      const newParty = prev.party.filter(p => p.uid !== uid);
      const foundActive = activeUid ? newParty.findIndex(p => p.uid === activeUid) : 0;
      const newActive = foundActive !== -1 ? foundActive : 0;

      return {
        ...prev,
        party: newParty,
        pc: [...prev.pc, pok],
        activePokemonIndex: newActive,
        logs: [`Guardou ${pok.name} no PC.`, ...prev.logs].slice(0, 50)
      };
    });

    onShowToast('Pokémon guardado no PC Box!', 'info');
  };

  // Withdraw from PC OR 1-Click Swap with Active Leader if Party is 6/6!
  const handleWithdrawOrSwapFromPc = (uid: string) => {
    playButtonSound();
    const targetPcPok = state.pc.find(p => p.uid === uid);
    if (!targetPcPok) return;

    if (state.party.length < 6) {
      dispatch(prev => {
        const pok = prev.pc.find(p => p.uid === uid);
        if (!pok) return prev;
        return {
          ...prev,
          pc: prev.pc.filter(p => p.uid !== uid),
          party: [...prev.party, pok],
          logs: [`Retirou ${pok.name} do PC para a equipe!`, ...prev.logs].slice(0, 50)
        };
      });
      onShowToast(`✅ ${targetPcPok.name} adicionado à sua equipe!`, 'success');
    } else {
      // Party is full (6/6) -> Swap directly with the currently active Party Leader!
      const currentLead = state.party[state.activePokemonIndex] || state.party[0];
      dispatch(prev => {
        const pcIdx = prev.pc.findIndex(p => p.uid === uid);
        if (pcIdx === -1) return prev;
        const leadIdx = prev.activePokemonIndex;
        const oldLead = prev.party[leadIdx];
        const nextParty = [...prev.party];
        const nextPc = [...prev.pc];

        nextParty[leadIdx] = nextPc[pcIdx];
        nextPc[pcIdx] = oldLead;

        return {
          ...prev,
          party: nextParty,
          pc: nextPc,
          logs: [`⇄ Trocou ${oldLead.name} por ${nextParty[leadIdx].name} do PC Box!`, ...prev.logs].slice(0, 50)
        };
      });
      onShowToast(`⇄ Trocou ${currentLead?.name} por ${targetPcPok.name} na equipe!`, 'success');
    }
  };

  const confirmRelease = () => {
    if (!releaseDialog.pokemon) return;
    const { uid, name } = releaseDialog.pokemon;

    dispatch(prev => {
      if (releaseDialog.isPc) {
        return {
          ...prev,
          pc: prev.pc.filter(p => p.uid !== uid),
          logs: [`Soltou ${name} na natureza.`, ...prev.logs].slice(0, 50)
        };
      } else {
        const activeUid = prev.party[prev.activePokemonIndex]?.uid;
        const newParty = prev.party.filter(p => p.uid !== uid);
        const foundActive = activeUid ? newParty.findIndex(p => p.uid === activeUid) : 0;
        const newActive = foundActive !== -1 ? foundActive : 0;
        return {
          ...prev,
          party: newParty,
          activePokemonIndex: newActive,
          logs: [`Soltou ${name} na natureza. Adeus, amigo!`, ...prev.logs].slice(0, 50)
        };
      }
    });

    setReleaseDialog({ isOpen: false, pokemon: null, isPc: false });
    onShowToast(`${name} foi solto na natureza.`, 'info');
  };

  const handleConfirmMassReleaseDuplicates = () => {
    const result = promoteStrongestAndCleanWeakerDuplicates(state.party, state.pc);
    if (result.releasedCount === 0 && result.promotedCount === 0) {
      setMassReleaseConfirmOpen(false);
      onShowToast('Nenhum Pokémon repetido mais fraco encontrado para remover!', 'info');
      return;
    }

    playLevelUpSound();
    dispatch(prev => {
      const res = promoteStrongestAndCleanWeakerDuplicates(prev.party, prev.pc);
      return {
        ...prev,
        party: res.nextParty,
        pc: res.nextPc,
        inventory: {
          ...prev.inventory,
          pokeDollars: prev.inventory.pokeDollars + res.rewardDollars,
          rareCandy: (prev.inventory.rareCandy || 0) + res.rewardCandies
        },
        logs: [
          `🧹 Removidos ${res.releasedCount} Pokémon repetidos mais fracos (${res.promotedCount > 0 ? `${res.promotedCount} mais fortes promovidos p/ Equipe • ` : ''}+₽${res.rewardDollars.toLocaleString()}${res.rewardCandies > 0 ? ` • +${res.rewardCandies} Doce Raro` : ''})!`,
          ...prev.logs
        ].slice(0, 50)
      };
    });

    setMassReleaseConfirmOpen(false);
    onShowToast(
      `🧹 ${result.releasedCount} repetidos mais fracos removidos! +₽${result.rewardDollars.toLocaleString()}${result.rewardCandies > 0 ? ` e +${result.rewardCandies} Doce Raro` : ''}!`,
      'success'
    );
  };

  // Filtered & Sorted PC Box List
  const filteredAndSortedPc = useMemo(() => {
    const query = pcSearch.trim().toLowerCase().replace(/^#/, '');

    const filtered = state.pc.filter(p => {
      // 1. Search by name or Pokédex ID
      if (query) {
        const matchesName = p.name.toLowerCase().includes(query);
        const matchesId = String(p.pokemonId) === query || String(p.pokemonId).padStart(3, '0').includes(query);
        if (!matchesName && !matchesId) return false;
      }

      // 2. Category filter
      if (pcCategory === 'SHINY' && !p.isShiny) return false;
      if (pcCategory === 'PRESTIGE' && !(p.prestigeLevel && p.prestigeLevel > 0) && !p.isBred) return false;
      if (pcCategory === 'LEGENDARY' && !LEGENDARY_IDS.has(p.pokemonId)) return false;
      if (pcCategory === 'EVOLVE' && !getAvailableEvolution(p)) return false;
      if (pcCategory === 'DUPLICATES' && (speciesCountMap[p.pokemonId] || 0) <= 1) return false;

      // 3. Element Type filter
      if (pcTypeFilter !== 'ALL') {
        const types = POKEMON_DB[p.pokemonId]?.types || ['Normal'];
        if (!types.includes(pcTypeFilter)) return false;
      }

      return true;
    });

    if (pcSortBy === 'manual') return filtered;

    return [...filtered].sort((a, b) => {
      if (pcSortBy === 'level_desc') return b.level - a.level || b.attack - a.attack;
      if (pcSortBy === 'level_asc') return a.level - b.level || a.pokemonId - b.pokemonId;
      if (pcSortBy === 'dex_asc') return a.pokemonId - b.pokemonId || b.level - a.level;
      if (pcSortBy === 'dex_desc') return b.pokemonId - a.pokemonId || b.level - a.level;
      if (pcSortBy === 'attack_desc') return b.attack - a.attack || b.level - a.level;
      if (pcSortBy === 'power_desc') {
        const powerA = a.attack + a.defense + a.maxHp;
        const powerB = b.attack + b.defense + b.maxHp;
        return powerB - powerA || b.level - a.level;
      }
      if (pcSortBy === 'shiny_first') {
        const scoreA = (a.isShiny ? 1000 : 0) + (a.prestigeLevel || 0) * 100 + (a.isBred ? 50 : 0);
        const scoreB = (b.isShiny ? 1000 : 0) + (b.prestigeLevel || 0) * 100 + (b.isBred ? 50 : 0);
        return scoreB - scoreA || b.level - a.level;
      }
      if (pcSortBy === 'name_asc') return a.name.localeCompare(b.name);
      return 0;
    });
  }, [state.pc, state.inventory, pcSearch, pcCategory, pcTypeFilter, pcSortBy, speciesCountMap]);

  // Count badges for PC filter chips
  const pcCounts = useMemo(() => {
    return {
      shiny: state.pc.filter(p => p.isShiny).length,
      prestige: state.pc.filter(p => (p.prestigeLevel && p.prestigeLevel > 0) || p.isBred).length,
      legendary: state.pc.filter(p => LEGENDARY_IDS.has(p.pokemonId)).length,
      evolve: state.pc.filter(p => Boolean(getAvailableEvolution(p))).length,
      duplicates: state.pc.filter(p => (speciesCountMap[p.pokemonId] || 0) > 1).length
    };
  }, [state.pc, state.inventory, speciesCountMap]);

  // Shared Unified Action Bar used across ALL 4 Party Views (Cards, 3D, Icons, List)
  const renderPartyActions = (pok: PokemonInstance, idx: number, compact = false) => {
    const isLead = idx === state.activePokemonIndex;
    const evolutionOption = getAvailableEvolution(pok);

    return (
      <div
        className={`flex items-center gap-1 flex-wrap ${
          compact ? 'pt-1 border-t border-zinc-800/70' : 'pt-1.5 border-t border-zinc-800/80'
        }`}
      >
        {/* Manual Reorder Up/Down Buttons */}
        <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded overflow-hidden shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleMovePartySlot(idx, idx - 1);
            }}
            disabled={idx === 0}
            className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-25 disabled:pointer-events-none transition cursor-pointer"
            title="Subir posição na equipe"
          >
            <ChevronUp size={12} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleMovePartySlot(idx, idx + 1);
            }}
            disabled={idx === state.party.length - 1}
            className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-25 disabled:pointer-events-none transition cursor-pointer border-l border-zinc-800"
            title="Descer posição na equipe"
          >
            <ChevronDown size={12} />
          </button>
        </div>

        {/* Quick Menu Dropdown Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setActionMenuState({
              pokemon: pok,
              isParty: true,
              isLead,
              idx,
              pos: { x: e.clientX, y: e.clientY }
            });
          }}
          className="px-2 py-1 rounded bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-300 text-[10px] font-extrabold flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-sm"
          title="Abrir Menu de Ações (Detalhes, 3D Grande, etc.)"
        >
          <MoreVertical size={11} />
          <span>Opções</span>
        </button>

        {/* Set Battle Leader */}
        {!isLead && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleSetLead(idx);
            }}
            className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer"
            title="Colocar este Pokémon como Líder em Batalha"
          >
            <Star size={11} className="text-amber-400 shrink-0" />
            <span>{compact ? 'Líder' : 'Tornar Líder'}</span>
          </button>
        )}

        {/* Manage Moves */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setManagingMovesPok({ pokemon: pok, index: idx, isPc: false });
          }}
          className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer"
          title="Gerenciar Golpes"
        >
          <span>✎ Golpes</span>
        </button>

        {/* Use Potion */}
        {pok.currentHp < pok.maxHp && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleUsePotion(idx);
            }}
            className="px-2 py-1 rounded bg-rose-950/80 hover:bg-rose-900 border border-rose-700 text-rose-300 text-[10px] font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer"
            title="Usar Poção (+30 HP)"
          >
            <Heart size={10} className="text-rose-400 shrink-0" />
            <span>Poção ({state.inventory.potion || 0})</span>
          </button>
        )}

        {/* Evolve with Stone */}
        {evolutionOption && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleEvolve(pok.uid, evolutionOption.item, evolutionOption.evolvesTo, false);
            }}
            className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-[10px] flex items-center gap-1 transition active:scale-95 shadow-md cursor-pointer"
          >
            <Sparkles size={10} />
            <span>Evoluir!</span>
          </button>
        )}

        <div className="flex-1" />

        {/* Deposit to PC */}
        {state.party.length > 1 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDepositToPc(pok.uid);
            }}
            className="px-2 py-1 rounded bg-zinc-850 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
            title="Guardar no PC Box"
          >
            <ArrowRightLeft size={10} />
            <span>PC</span>
          </button>
        )}

        {/* Release */}
        {state.party.length > 1 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setReleaseDialog({ isOpen: true, pokemon: pok, isPc: false });
            }}
            className="p-1 rounded hover:bg-red-950 text-zinc-500 hover:text-red-400 transition cursor-pointer"
            title="Soltar Pokémon"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950/80 rounded-xl border border-zinc-800 overflow-hidden shadow-xl">
      
      {/* Top Header: Party vs PC Tabs + View Mode Switcher */}
      <div className="bg-zinc-900 border-b border-zinc-800 shrink-0 p-1.5 flex flex-col gap-1.5">
        
        {/* Row 1: Party vs PC + Quick Clean Weaker Duplicates Button */}
        <div className="flex gap-1 items-center">
          <button
            onClick={() => setTab('PARTY')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 uppercase tracking-wider cursor-pointer ${
              tab === 'PARTY'
                ? 'bg-zinc-800 text-white border-b-2 border-red-500 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850'
            }`}
          >
            <span>🐾 Equipe</span>
            <span className="font-mono text-[10px] text-zinc-400 tabular-nums">({state.party.length}/6)</span>
          </button>
          <button
            onClick={() => setTab('PC')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 uppercase tracking-wider cursor-pointer ${
              tab === 'PC'
                ? 'bg-zinc-800 text-white border-b-2 border-blue-500 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850'
            }`}
          >
            <Box size={14} />
            <span>PC Box</span>
            <span className="font-mono text-[10px] text-zinc-400 tabular-nums">({state.pc.length})</span>
          </button>

          {releasableDuplicates.length > 0 && (
            <button
              onClick={() => setMassReleaseConfirmOpen(true)}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/70 text-amber-200 text-[10px] sm:text-xs font-extrabold flex items-center gap-1 transition active:scale-95 cursor-pointer shrink-0 shadow-sm"
              title="Remover todos os Pokémon repetidos mais fracos (mantém sempre o mais forte de cada espécie e todos os Shinies!)"
            >
              <span>🧹</span>
              <span>Remover Repetidos Fracos ({releasableDuplicates.length})</span>
            </button>
          )}
        </div>

        {/* Row 2: Visual Mode Switcher (Cards, 3D, Icons, List) */}
        <div className="flex items-center justify-between bg-zinc-950/70 p-1 rounded-lg border border-zinc-800/80 gap-1 text-[11px] font-bold">
          <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider px-1 hidden sm:inline">
            Visual:
          </span>

          <div className="flex flex-1 gap-1 justify-end">
            <button
              onClick={() => setViewMode('CARDS')}
              className={`flex-1 py-1 px-1.5 rounded-md flex items-center justify-center gap-1 transition cursor-pointer ${
                viewMode === 'CARDS' ? 'bg-zinc-800 text-white shadow border border-zinc-700' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Visualização em Cards Detalhados"
            >
              <Layers size={12} className="text-red-400" />
              <span>Cards</span>
            </button>

            <button
              onClick={() => setViewMode('3D')}
              className={`flex-1 py-1 px-1.5 rounded-md flex items-center justify-center gap-1 transition cursor-pointer ${
                viewMode === '3D' ? 'bg-zinc-800 text-white shadow border border-zinc-700' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Visualização Modelos 3D HD (Pokémon HOME / Showdown)"
            >
              <Sparkles size={12} className="text-amber-400" />
              <span>3D</span>
            </button>

            <button
              onClick={() => setViewMode('ICONS')}
              className={`flex-1 py-1 px-1.5 rounded-md flex items-center justify-center gap-1 transition cursor-pointer ${
                viewMode === 'ICONS' ? 'bg-zinc-800 text-white shadow border border-zinc-700' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Visualização em Grade de Ícones Completa"
            >
              <LayoutGrid size={12} className="text-cyan-400" />
              <span>Ícones</span>
            </button>

            <button
              onClick={() => setViewMode('LIST')}
              className={`flex-1 py-1 px-1.5 rounded-md flex items-center justify-center gap-1 transition cursor-pointer ${
                viewMode === 'LIST' ? 'bg-zinc-800 text-white shadow border border-zinc-700' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Visualização em Lista Detalhada"
            >
              <List size={12} className="text-emerald-400" />
              <span>Lista</span>
            </button>
          </div>
        </div>

        {/* Row 3 (Party): Quick Reorder Helper Bar */}
        {tab === 'PARTY' && state.party.length > 1 && (
          <div className="flex items-center justify-between px-1.5 py-0.5 text-[10px] text-zinc-400">
            <span className="flex items-center gap-1 truncate">
              <GripVertical size={11} className="text-zinc-500 shrink-0" />
              <span>Arraste ou use ▲/▼ para ordenar</span>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-zinc-500">Ordenar:</span>
              <button
                onClick={() => handleSortParty('level')}
                className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold cursor-pointer"
                title="Ordenar equipe por Nível"
              >
                Lv.
              </button>
              <button
                onClick={() => handleSortParty('dex')}
                className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-cyan-300 font-bold cursor-pointer"
                title="Ordenar equipe pelo Número da Pokédex (#001-151)"
              >
                # Nº
              </button>
              <button
                onClick={() => handleSortParty('attack')}
                className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold cursor-pointer"
                title="Ordenar equipe por Ataque"
              >
                ⚔️ Atk
              </button>
              <button
                onClick={() => handleSortParty('hp')}
                className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold cursor-pointer"
                title="Ordenar equipe por HP"
              >
                ❤️ HP
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Main Tab Content */}
      <div className="flex-1 overflow-y-auto p-2 sm:p-2.5 space-y-2">
        {tab === 'PARTY' ? (
          /* ========================================================================= */
          /* PARTY TAB (ALL 4 VIEWS HAVE FULL STATS, HP/EXP BARS, ACTIONS & REORDER!)  */
          /* ========================================================================= */
          viewMode === 'CARDS' ? (
            /* 1. CARDS MODE (PARTY) */
            state.party.map((pok, idx) => {
              const isLead = idx === state.activePokemonIndex;
              const types = POKEMON_DB[pok.pokemonId]?.types || ['Normal'];
              const hpPercent = Math.max(0, (pok.currentHp / pok.maxHp) * 100);
              const xpPercent = Math.min(100, (pok.xp / pok.xpToNextLevel) * 100);
              const isDragTarget = dragOverPartyIdx === idx && draggedPartyIdx !== idx;

              return (
                <div
                  key={pok.uid}
                  draggable
                  onDragStart={() => setDraggedPartyIdx(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverPartyIdx(idx);
                  }}
                  onDragLeave={() => setDragOverPartyIdx(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedPartyIdx !== null) {
                      handleMovePartySlot(draggedPartyIdx, idx);
                    }
                    setDraggedPartyIdx(null);
                    setDragOverPartyIdx(null);
                  }}
                  onDragEnd={() => {
                    setDraggedPartyIdx(null);
                    setDragOverPartyIdx(null);
                  }}
                  className={`p-2.5 rounded-lg border transition shadow-sm flex flex-col gap-2 cursor-grab active:cursor-grabbing ${
                    isDragTarget
                      ? 'border-amber-400 bg-amber-950/30 ring-1 ring-amber-400'
                      : isLead
                      ? 'bg-gradient-to-r from-red-950/40 via-zinc-900 to-zinc-900 border-red-700/80 shadow-[0_0_12px_rgba(239,68,68,0.15)]'
                      : 'bg-zinc-900/90 hover:bg-zinc-850 border-zinc-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-mono font-bold text-zinc-500 shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl bg-zinc-950/90 border border-zinc-800 flex items-center justify-center shrink-0 p-1">
                        <img
                          src={getAnimatedSprite(pok.pokemonId, pok.isShiny)}
                          alt={pok.name}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 sm:w-16 sm:h-16 object-contain pixelated drop-shadow"
                          onError={(e) => handleSpriteError(e.currentTarget, pok.pokemonId, pok.isShiny, false, false)}
                        />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold text-xs sm:text-sm text-zinc-100 truncate uppercase">
                            {pok.name}
                          </span>
                          {pok.isShiny && <span className="text-[11px] text-amber-400">✨</span>}
                          {pok.prestigeLevel ? (
                            <span className="text-[10px] font-black text-amber-300 bg-amber-950/80 border border-amber-500/40 px-1 rounded">
                              {'⭐'.repeat(Math.min(3, pok.prestigeLevel))}
                            </span>
                          ) : null}
                          {pok.isBred && (
                            <span className="text-[9px] font-bold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 px-1 rounded">
                              🧬 DNA
                            </span>
                          )}
                          {isLead && (
                            <span className="px-1.5 py-0.2 rounded bg-red-600 text-[9px] font-black uppercase text-white shadow-sm">
                              Líder
                            </span>
                          )}
                        </div>
                        <div className="flex gap-1 mt-0.5 flex-wrap">
                          {types.map(t => (
                            <span key={t} className={`text-[9px] font-bold px-1.5 py-0.2 rounded shadow-sm ${getTypeColor(t)}`}>
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <span className="text-xs font-mono font-bold text-zinc-200">Lv. {pok.level}</span>
                      <span className="block text-[9px] font-mono text-zinc-400">
                        ⚔️ {pok.attack} • 🛡️ {pok.defense}
                      </span>
                    </div>
                  </div>

                  {/* HP & EXP Bars */}
                  <div className="space-y-1 tabular-nums">
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                      <span>HP</span>
                      <span>{Math.floor(pok.currentHp)} / {pok.maxHp}</span>
                    </div>
                    <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-800">
                      <div
                        className={`h-full transition-all duration-300 ${
                          hpPercent > 50 ? 'bg-emerald-500' : hpPercent > 20 ? 'bg-amber-500' : 'bg-rose-600'
                        }`}
                        style={{ width: `${hpPercent}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[9px] font-mono text-zinc-500">
                      <span>EXP</span>
                      <span>{Math.floor(xpPercent)}%</span>
                    </div>
                    <div className="w-full bg-zinc-950 h-1 rounded-full overflow-hidden border border-zinc-800">
                      <div className="bg-blue-500 h-full transition-all duration-300" style={{ width: `${xpPercent}%` }} />
                    </div>
                  </div>

                  {/* Full Action Bar */}
                  {renderPartyActions(pok, idx, false)}
                </div>
              );
            })
          ) : viewMode === '3D' ? (
            /* 2. 3D HD MODELS SHOWCASE MODE (PARTY) */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {state.party.map((pok, idx) => {
                const isLead = idx === state.activePokemonIndex;
                const types = POKEMON_DB[pok.pokemonId]?.types || ['Normal'];
                const hpPercent = Math.max(0, (pok.currentHp / pok.maxHp) * 100);
                const xpPercent = Math.min(100, (pok.xp / pok.xpToNextLevel) * 100);
                const isDragTarget = dragOverPartyIdx === idx && draggedPartyIdx !== idx;

                return (
                  <div
                    key={pok.uid}
                    draggable
                    onDragStart={() => setDraggedPartyIdx(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverPartyIdx(idx);
                    }}
                    onDragLeave={() => setDragOverPartyIdx(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedPartyIdx !== null) {
                        handleMovePartySlot(draggedPartyIdx, idx);
                      }
                      setDraggedPartyIdx(null);
                      setDragOverPartyIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedPartyIdx(null);
                      setDragOverPartyIdx(null);
                    }}
                    className={`relative overflow-hidden p-2.5 rounded-xl border flex flex-col justify-between shadow-lg transition cursor-grab active:cursor-grabbing ${
                      isDragTarget
                        ? 'border-amber-400 bg-amber-950/30 ring-1 ring-amber-400'
                        : isLead
                        ? 'bg-gradient-to-b from-red-950/45 via-zinc-900 to-zinc-950 border-red-600/80'
                        : 'bg-zinc-900/95 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start justify-between z-10 gap-1">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-mono font-bold text-zinc-500">#{idx + 1}</span>
                          <span className="font-extrabold text-xs sm:text-sm text-zinc-100 truncate uppercase">
                            {pok.name}
                          </span>
                          {pok.isShiny && <span className="text-amber-400 text-xs">✨</span>}
                          {isLead && (
                            <span className="px-1.5 py-0.2 rounded bg-red-600 text-[8px] font-black uppercase text-white">
                              Líder
                            </span>
                          )}
                        </div>
                        <div className="flex gap-1 mt-0.5 flex-wrap">
                          {types.map(t => (
                            <span key={t} className={`text-[8px] font-bold px-1.5 py-0.2 rounded ${getTypeColor(t)}`}>
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <span className="font-mono font-bold text-xs text-zinc-200 block">Lv. {pok.level}</span>
                        <span className="font-mono text-[9px] text-zinc-400 block">
                          ⚔️{pok.attack} • 🛡️{pok.defense}
                        </span>
                      </div>
                    </div>

                    <div className="relative my-2 h-32 flex items-center justify-center">
                      <div className="absolute bottom-1 w-32 h-7 rounded-[50%] bg-gradient-to-b from-cyan-500/25 to-zinc-950 border border-cyan-400/50 shadow-[0_0_16px_rgba(56,189,248,0.25)] pointer-events-none" />
                      <div className="absolute bottom-2 w-24 h-4 rounded-[50%] bg-black/60 pointer-events-none" />
                      <img
                        src={get3DHomeModel(pok.pokemonId, pok.isShiny)}
                        alt={pok.name}
                        referrerPolicy="no-referrer"
                        className="h-28 w-28 object-contain z-10 drop-shadow-[0_10px_12px_rgba(0,0,0,0.75)] hover:scale-110 transition-transform duration-300"
                        onError={(e) => handleSpriteError(e.currentTarget, pok.pokemonId, pok.isShiny, false, true)}
                      />
                    </div>

                    <div className="space-y-1 z-10 mb-1.5 tabular-nums">
                      <div className="flex justify-between text-[9px] font-mono text-zinc-300">
                        <span>HP</span>
                        <span>{Math.floor(pok.currentHp)} / {pok.maxHp}</span>
                      </div>
                      <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-800">
                        <div
                          className={`h-full transition-all ${
                            hpPercent > 50 ? 'bg-emerald-500' : hpPercent > 20 ? 'bg-amber-500' : 'bg-rose-600'
                          }`}
                          style={{ width: `${hpPercent}%` }}
                        />
                      </div>

                      <div className="flex justify-between text-[8px] font-mono text-zinc-500">
                        <span>EXP</span>
                        <span>{Math.floor(xpPercent)}%</span>
                      </div>
                      <div className="w-full bg-zinc-950 h-1 rounded-full overflow-hidden border border-zinc-800">
                        <div className="bg-blue-500 h-full transition-all" style={{ width: `${xpPercent}%` }} />
                      </div>
                    </div>

                    {renderPartyActions(pok, idx, true)}
                  </div>
                );
              })}
            </div>
          ) : viewMode === 'ICONS' ? (
            /* 3. ICONS GRID MODE (PARTY) */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {state.party.map((pok, idx) => {
                const isLead = idx === state.activePokemonIndex;
                const types = POKEMON_DB[pok.pokemonId]?.types || ['Normal'];
                const hpPercent = Math.max(0, (pok.currentHp / pok.maxHp) * 100);
                const xpPercent = Math.min(100, (pok.xp / pok.xpToNextLevel) * 100);
                const isDragTarget = dragOverPartyIdx === idx && draggedPartyIdx !== idx;

                return (
                  <div
                    key={pok.uid}
                    draggable
                    onDragStart={() => setDraggedPartyIdx(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverPartyIdx(idx);
                    }}
                    onDragLeave={() => setDragOverPartyIdx(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedPartyIdx !== null) {
                        handleMovePartySlot(draggedPartyIdx, idx);
                      }
                      setDraggedPartyIdx(null);
                      setDragOverPartyIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedPartyIdx(null);
                      setDragOverPartyIdx(null);
                    }}
                    className={`p-2.5 rounded-xl border flex flex-col justify-between gap-1.5 transition relative cursor-grab active:cursor-grabbing ${
                      isDragTarget
                        ? 'border-amber-400 bg-amber-950/30 ring-1 ring-amber-400'
                        : isLead
                        ? 'bg-red-950/40 border-red-600 ring-1 ring-red-500/50'
                        : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="relative shrink-0 bg-zinc-950/80 border border-zinc-800 rounded-lg p-1">
                        <span className="absolute -top-1.5 -left-1.5 bg-zinc-800 border border-zinc-700 text-[8px] font-mono font-bold px-1 rounded text-zinc-300">
                          #{idx + 1}
                        </span>
                        <img
                          src={getSprite(pok.pokemonId, pok.isShiny)}
                          alt={pok.name}
                          className="w-14 h-14 sm:w-16 sm:h-16 object-contain pixelated drop-shadow"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="font-extrabold text-xs text-zinc-100 truncate uppercase">
                              {pok.name}
                            </span>
                            {pok.isShiny && <span className="text-[10px] text-amber-400">✨</span>}
                          </div>
                          <span className="text-[10px] font-mono font-bold text-zinc-200 shrink-0 tabular-nums">
                            Lv.{pok.level}
                          </span>
                        </div>

                        <div className="flex items-center justify-between mt-0.5 gap-1">
                          <div className="flex gap-1 flex-wrap">
                            {types.map(t => (
                              <span key={t} className={`text-[8px] font-bold px-1 rounded ${getTypeColor(t)}`}>
                                {t}
                              </span>
                            ))}
                            {isLead && (
                              <span className="text-[8px] font-black uppercase text-white bg-red-600 px-1 rounded">
                                Líder
                              </span>
                            )}
                          </div>
                          <span className="text-[9px] font-mono text-zinc-400 shrink-0 tabular-nums">
                            ⚔️{pok.attack} 🛡️{pok.defense}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1 tabular-nums">
                      <div className="flex justify-between text-[9px] font-mono text-zinc-400">
                        <span>HP: {Math.floor(pok.currentHp)}/{pok.maxHp}</span>
                        <span>EXP: {Math.floor(xpPercent)}%</span>
                      </div>
                      <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-800">
                        <div
                          className={`h-full ${hpPercent > 50 ? 'bg-emerald-500' : hpPercent > 20 ? 'bg-amber-500' : 'bg-rose-600'}`}
                          style={{ width: `${hpPercent}%` }}
                        />
                      </div>
                      <div className="w-full bg-zinc-950 h-1 rounded-full overflow-hidden border border-zinc-800">
                        <div className="bg-blue-500 h-full" style={{ width: `${xpPercent}%` }} />
                      </div>
                    </div>

                    {renderPartyActions(pok, idx, true)}
                  </div>
                );
              })}
            </div>
          ) : (
            /* 4. COMPACT LIST VIEW (PARTY) */
            <div className="space-y-1.5">
              {state.party.map((pok, idx) => {
                const isLead = idx === state.activePokemonIndex;
                const types = POKEMON_DB[pok.pokemonId]?.types || ['Normal'];
                const hpPercent = Math.max(0, (pok.currentHp / pok.maxHp) * 100);
                const xpPercent = Math.min(100, (pok.xp / pok.xpToNextLevel) * 100);
                const isDragTarget = dragOverPartyIdx === idx && draggedPartyIdx !== idx;

                return (
                  <div
                    key={pok.uid}
                    draggable
                    onDragStart={() => setDraggedPartyIdx(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverPartyIdx(idx);
                    }}
                    onDragLeave={() => setDragOverPartyIdx(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedPartyIdx !== null) {
                        handleMovePartySlot(draggedPartyIdx, idx);
                      }
                      setDraggedPartyIdx(null);
                      setDragOverPartyIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedPartyIdx(null);
                      setDragOverPartyIdx(null);
                    }}
                    className={`p-2 rounded-lg border flex flex-col gap-1.5 transition cursor-grab active:cursor-grabbing ${
                      isDragTarget
                        ? 'border-amber-400 bg-amber-950/30 ring-1 ring-amber-400'
                        : isLead
                        ? 'bg-red-950/30 border-red-800'
                        : 'bg-zinc-900/90 border-zinc-800 hover:bg-zinc-850'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] font-mono font-bold text-zinc-500">#{idx + 1}</span>
                        <img
                          src={getSprite(pok.pokemonId, pok.isShiny)}
                          alt={pok.name}
                          className="w-12 h-12 object-contain pixelated shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-xs text-zinc-100 truncate uppercase">{pok.name}</span>
                            {pok.isShiny && <span className="text-amber-400 text-xs">✨</span>}
                            {isLead && (
                              <span className="text-[8px] font-black uppercase bg-red-600 text-white px-1 rounded">
                                Líder
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 mt-0.5">
                            {types.map(t => (
                              <span key={t} className={`text-[8px] font-bold px-1 rounded ${getTypeColor(t)}`}>
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono text-[10px] shrink-0 tabular-nums">
                        <div className="font-bold text-zinc-200">
                          Lv.{pok.level} • <span className="text-zinc-400">⚔️{pok.attack} 🛡️{pok.defense}</span>
                        </div>
                        <div className="text-[9px] text-emerald-400">
                          HP {Math.floor(pok.currentHp)}/{pok.maxHp} • <span className="text-blue-400">EXP {Math.floor(xpPercent)}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="w-full bg-zinc-950 h-1 rounded-full overflow-hidden border border-zinc-800">
                        <div
                          className={`h-full ${hpPercent > 50 ? 'bg-emerald-500' : hpPercent > 20 ? 'bg-amber-500' : 'bg-rose-600'}`}
                          style={{ width: `${hpPercent}%` }}
                        />
                      </div>
                      <div className="w-full bg-zinc-950 h-1 rounded-full overflow-hidden border border-zinc-800">
                        <div className="bg-blue-500 h-full" style={{ width: `${xpPercent}%` }} />
                      </div>
                    </div>

                    {renderPartyActions(pok, idx, true)}
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* ========================================================================= */
          /* PC BOX TAB (WITH ADVANCED FILTERS, SORTING, QUICK SWAP & MASS RELEASE!)   */
          /* ========================================================================= */
          <div className="flex flex-col gap-2">
            
            {/* PC Box Control Panel: Search + Sort + Category Chips + Type Filter + Mass Clean */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-2 flex flex-col gap-2">
              
              {/* Row 1: Search Input + Sort Selector */}
              <div className="flex flex-col sm:flex-row gap-1.5">
                <div className="relative flex-1">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Buscar por nome ou #ID (ex: 25, Charizard)..."
                    value={pcSearch}
                    onChange={(e) => setPcSearch(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-8 pr-7 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                  />
                  {pcSearch && (
                    <button
                      onClick={() => setPcSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                {/* Sort Dropdown + Quick # Nº Button */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => {
                      playButtonSound();
                      setPcSortBy(prev => (prev === 'dex_asc' ? 'dex_desc' : 'dex_asc'));
                    }}
                    className={`px-2 py-1.5 rounded-lg border text-[10px] font-extrabold font-mono transition cursor-pointer shrink-0 ${
                      pcSortBy === 'dex_asc' || pcSortBy === 'dex_desc'
                        ? 'bg-cyan-600 border-cyan-400 text-white shadow-sm'
                        : 'bg-zinc-950 border-zinc-800 text-cyan-300 hover:border-cyan-500/50'
                    }`}
                    title="Ordenar PC Box pelo Número da Pokédex (#001 → #151 ou #151 → #001)"
                  >
                    {pcSortBy === 'dex_desc' ? '#151↓' : '#001↑'}
                  </button>

                  <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 shrink-0">
                    <ArrowUpDown size={12} className="text-blue-400 shrink-0" />
                    <select
                      value={pcSortBy}
                      onChange={(e) => setPcSortBy(e.target.value as PcSortOption)}
                      className="bg-transparent text-[11px] font-bold text-zinc-200 focus:outline-none cursor-pointer"
                      title="Ordenar Pokémon no PC Box"
                    >
                      <option value="level_desc" className="bg-zinc-900">⬇ Nível (Maior)</option>
                      <option value="level_asc" className="bg-zinc-900">⬆ Nível (Menor)</option>
                      <option value="dex_asc" className="bg-zinc-900"># Nº Pokédex (001-151)</option>
                      <option value="dex_desc" className="bg-zinc-900"># Nº Pokédex (151-001)</option>
                      <option value="power_desc" className="bg-zinc-900">⚔️ Poder Total</option>
                      <option value="attack_desc" className="bg-zinc-900">💥 Ataque (Maior)</option>
                      <option value="shiny_first" className="bg-zinc-900">✨ Shinies & ⭐</option>
                      <option value="name_asc" className="bg-zinc-900">🔤 Nome (A-Z)</option>
                      <option value="manual" className="bg-zinc-900">✋ Ordem Manual</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Row 2: Special Category Filter Chips */}
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  onClick={() => setPcCategory('ALL')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border transition cursor-pointer ${
                    pcCategory === 'ALL'
                      ? 'bg-blue-600 border-blue-400 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Todos ({state.pc.length})
                </button>

                <button
                  onClick={() => setPcCategory(pcCategory === 'SHINY' ? 'ALL' : 'SHINY')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border transition cursor-pointer ${
                    pcCategory === 'SHINY'
                      ? 'bg-amber-500 border-amber-300 text-black'
                      : 'bg-zinc-950 border-zinc-800 text-amber-300/90 hover:border-amber-500/40'
                  }`}
                >
                  ✨ Shinies ({pcCounts.shiny})
                </button>

                <button
                  onClick={() => setPcCategory(pcCategory === 'PRESTIGE' ? 'ALL' : 'PRESTIGE')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border transition cursor-pointer ${
                    pcCategory === 'PRESTIGE'
                      ? 'bg-purple-600 border-purple-400 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-purple-300/90 hover:border-purple-500/40'
                  }`}
                >
                  ⭐/🧬 Especiais ({pcCounts.prestige})
                </button>

                <button
                  onClick={() => setPcCategory(pcCategory === 'LEGENDARY' ? 'ALL' : 'LEGENDARY')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border transition cursor-pointer ${
                    pcCategory === 'LEGENDARY'
                      ? 'bg-rose-600 border-rose-400 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-rose-300/90 hover:border-rose-500/40'
                  }`}
                >
                  👑 Lendários ({pcCounts.legendary})
                </button>

                {pcCounts.evolve > 0 && (
                  <button
                    onClick={() => setPcCategory(pcCategory === 'EVOLVE' ? 'ALL' : 'EVOLVE')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border transition cursor-pointer ${
                      pcCategory === 'EVOLVE'
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-zinc-950 border-emerald-600/50 text-emerald-300'
                    }`}
                  >
                    ⚡ Evoluir ({pcCounts.evolve})
                  </button>
                )}

                <button
                  onClick={() => setPcCategory(pcCategory === 'DUPLICATES' ? 'ALL' : 'DUPLICATES')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border transition cursor-pointer ${
                    pcCategory === 'DUPLICATES'
                      ? 'bg-cyan-600 border-cyan-400 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  🔁 Repetidos ({pcCounts.duplicates})
                </button>
              </div>

              {/* Row 3: Element Type Filter + Mass Release Duplicates Button */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-800/80">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Filter size={11} className="text-zinc-400 shrink-0" />
                  <span className="text-[10px] text-zinc-400 font-bold shrink-0">Tipo:</span>
                  <select
                    value={pcTypeFilter}
                    onChange={(e) => setPcTypeFilter(e.target.value as ElementType | 'ALL')}
                    className="bg-zinc-950 border border-zinc-800 rounded px-2 py-0.5 text-[10px] font-bold text-zinc-200 focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">Todos os Elementos</option>
                    {ALL_TYPES.map(t => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {(pcCategory !== 'ALL' || pcTypeFilter !== 'ALL' || pcSearch) && (
                    <button
                      onClick={() => {
                        setPcCategory('ALL');
                        setPcTypeFilter('ALL');
                        setPcSearch('');
                      }}
                      className="text-[10px] text-amber-400 hover:underline font-bold cursor-pointer shrink-0"
                    >
                      Limpar Filtros
                    </button>
                  )}
                </div>

                {releasableDuplicates.length > 0 && (
                  <button
                    onClick={() => setMassReleaseConfirmOpen(true)}
                    className="px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 text-amber-300 text-[10px] font-extrabold transition cursor-pointer shrink-0"
                    title="Solta cópias repetidas mais fracas (preserva Shinies, Lendários e o mais forte de cada espécie) em troca de ₽250 cada!"
                  >
                    🧹 Limpar {releasableDuplicates.length} Repetidos (+₽{(releasableDuplicates.length * 250).toLocaleString()})
                  </button>
                )}
              </div>
            </div>

            {/* Results Counter */}
            <div className="flex items-center justify-between px-1 text-[10px] font-mono text-zinc-400">
              <span>
                Exibindo <b>{filteredAndSortedPc.length}</b> de <b>{state.pc.length}</b> Pokémon no PC
              </span>
              {state.party.length >= 6 && state.pc.length > 0 && (
                <span className="text-cyan-400 font-bold">
                  💡 Clique em "⇄ Trocar" para substituir o Líder atual
                </span>
              )}
            </div>

            {filteredAndSortedPc.length === 0 ? (
              <div className="text-center py-8 text-zinc-500 text-xs italic bg-zinc-900/40 rounded-xl border border-zinc-800/60">
                {state.pc.length === 0
                  ? 'Nenhum Pokémon no PC Box ainda. Capture mais Pokémon nas rotas!'
                  : 'Nenhum Pokémon corresponde aos filtros selecionados.'}
              </div>
            ) : viewMode === 'CARDS' ? (
              /* 1. CARDS MODE (PC) */
              <div className="grid grid-cols-1 gap-2">
                {filteredAndSortedPc.map((pok) => {
                  const types = POKEMON_DB[pok.pokemonId]?.types || ['Normal'];
                  const evolutionOption = getAvailableEvolution(pok);
                  const isPartyFull = state.party.length >= 6;

                  return (
                    <div
                      key={pok.uid}
                      draggable
                      onDragStart={() => setDraggedPcUid(pok.uid)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedPcUid) handleDropPcOnUid(draggedPcUid, pok.uid);
                        setDraggedPcUid(null);
                      }}
                      className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 flex items-center justify-between gap-2 shadow-sm cursor-grab active:cursor-grabbing"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[9px] font-mono text-zinc-500 shrink-0">
                          #{String(pok.pokemonId).padStart(3, '0')}
                        </span>
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-zinc-950/90 border border-zinc-800 flex items-center justify-center shrink-0 p-1">
                          <img
                            src={getAnimatedSprite(pok.pokemonId, pok.isShiny)}
                            alt={pok.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 sm:w-14 sm:h-14 object-contain pixelated drop-shadow"
                            onError={(e) => handleSpriteError(e.currentTarget, pok.pokemonId, pok.isShiny, false, false)}
                          />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="font-bold text-xs text-zinc-200 truncate uppercase">{pok.name}</span>
                            {pok.isShiny && <span className="text-amber-400 text-xs">✨</span>}
                            {pok.prestigeLevel ? (
                              <span className="text-[9px] font-black text-amber-300 bg-amber-950/80 border border-amber-500/40 px-1 rounded">
                                {'⭐'.repeat(Math.min(3, pok.prestigeLevel))}
                              </span>
                            ) : null}
                            {pok.isBred && (
                              <span className="text-[8px] font-bold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 px-1 rounded">
                                🧬
                              </span>
                            )}
                            <span className="font-mono text-[10px] font-bold text-amber-300">Lv.{pok.level}</span>
                          </div>
                          <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                            {types.map(t => (
                              <span key={t} className={`text-[8px] font-bold px-1 rounded ${getTypeColor(t)}`}>
                                {t}
                              </span>
                            ))}
                            <span className="text-[9px] font-mono text-zinc-400 tabular-nums">
                              • ❤️{pok.maxHp} ⚔️{pok.attack} 🛡️{pok.defense}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActionMenuState({
                              pokemon: pok,
                              isParty: false,
                              pos: { x: e.clientX, y: e.clientY }
                            });
                          }}
                          className="px-2 py-1 rounded bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-300 text-[10px] font-extrabold flex items-center gap-0.5 transition cursor-pointer"
                          title="Abrir Menu de Ações (Detalhes, 3D Grande, etc.)"
                        >
                          <MoreVertical size={11} />
                          <span>Opções</span>
                        </button>

                        {evolutionOption && (
                          <button
                            onClick={() => handleEvolve(pok.uid, evolutionOption.item, evolutionOption.evolvesTo, true)}
                            className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            title="Evoluir com Pedra"
                          >
                            <Sparkles size={10} />
                            <span>Evoluir</span>
                          </button>
                        )}

                        <button
                          onClick={() => setManagingMovesPok({ pokemon: pok, index: -1, isPc: true })}
                          className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] font-bold transition cursor-pointer"
                          title="Gerenciar Golpes"
                        >
                          ✎ Golpes
                        </button>

                        <button
                          onClick={() => handleWithdrawOrSwapFromPc(pok.uid)}
                          className={`px-2.5 py-1 rounded text-white text-[10px] font-extrabold transition active:scale-95 cursor-pointer ${
                            isPartyFull
                              ? 'bg-cyan-600 hover:bg-cyan-500'
                              : 'bg-blue-600 hover:bg-blue-500'
                          }`}
                          title={
                            isPartyFull
                              ? 'Trocar diretamente com o Líder atual da sua equipe'
                              : 'Retirar do PC para a sua equipe'
                          }
                        >
                          {isPartyFull ? '⇄ Trocar' : '+ Equipe'}
                        </button>

                        <button
                          onClick={() => setReleaseDialog({ isOpen: true, pokemon: pok, isPc: true })}
                          className="p-1 rounded hover:bg-red-950 text-zinc-500 hover:text-red-400 transition cursor-pointer"
                          title="Soltar Pokémon"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : viewMode === '3D' ? (
              /* 2. 3D HD SHOWCASE MODE (PC) */
              <div className="grid grid-cols-2 gap-2.5">
                {filteredAndSortedPc.map(pok => {
                  const types = POKEMON_DB[pok.pokemonId]?.types || ['Normal'];
                  const isPartyFull = state.party.length >= 6;
                  return (
                    <div
                      key={pok.uid}
                      draggable
                      onDragStart={() => setDraggedPcUid(pok.uid)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedPcUid) handleDropPcOnUid(draggedPcUid, pok.uid);
                        setDraggedPcUid(null);
                      }}
                      className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 flex flex-col justify-between min-h-[165px] shadow-sm relative group hover:border-blue-500/60 transition cursor-grab active:cursor-grabbing"
                    >
                      <div className="w-full flex justify-between items-start text-[10px] font-bold text-zinc-300">
                        <div className="min-w-0">
                          <span className="truncate block uppercase text-zinc-100">
                            #{pok.pokemonId} {pok.name} {pok.isShiny ? '✨' : ''}
                          </span>
                          <div className="flex gap-1 mt-0.5 flex-wrap">
                            {types.map(t => (
                              <span key={t} className={`text-[8px] px-1 rounded ${getTypeColor(t)}`}>
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                        <span className="font-mono text-amber-300 shrink-0">Lv.{pok.level}</span>
                      </div>

                      <div className="relative my-1.5 h-24 flex items-center justify-center">
                        <div className="absolute bottom-0 w-24 h-5 rounded-[50%] bg-cyan-500/20 border border-cyan-400/40" />
                        <img
                          src={get3DHomeModel(pok.pokemonId, pok.isShiny)}
                          alt={pok.name}
                          referrerPolicy="no-referrer"
                          className="h-22 w-22 object-contain z-10 drop-shadow-[0_6px_10px_rgba(0,0,0,0.75)]"
                          onError={(e) => handleSpriteError(e.currentTarget, pok.pokemonId, pok.isShiny, false, true)}
                        />
                      </div>

                      <div className="text-[9px] font-mono text-zinc-400 text-center mb-1 tabular-nums">
                        ❤️{pok.maxHp} • ⚔️{pok.attack} • 🛡️{pok.defense}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleWithdrawOrSwapFromPc(pok.uid)}
                          className={`flex-1 py-1 rounded text-white text-[10px] font-extrabold transition active:scale-95 cursor-pointer ${
                            isPartyFull ? 'bg-cyan-600 hover:bg-cyan-500' : 'bg-blue-600 hover:bg-blue-500'
                          }`}
                        >
                          {isPartyFull ? '⇄ Trocar c/ Líder' : '+ Equipe'}
                        </button>
                        <button
                          onClick={() => setReleaseDialog({ isOpen: true, pokemon: pok, isPc: true })}
                          className="p-1 rounded hover:bg-red-950 text-zinc-500 hover:text-red-400 transition cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : viewMode === 'ICONS' ? (
              /* 3. ICONS GRID (PC) */
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {filteredAndSortedPc.map(pok => {
                  const types = POKEMON_DB[pok.pokemonId]?.types || ['Normal'];
                  const isPartyFull = state.party.length >= 6;
                  return (
                    <div
                      key={pok.uid}
                      className="p-2 rounded-lg bg-zinc-900 border border-zinc-800/90 flex flex-col items-center justify-between gap-1 text-center relative"
                    >
                      <span className="absolute top-1 left-1.5 text-[8px] font-mono text-zinc-500">
                        #{pok.pokemonId}
                      </span>
                      {pok.isShiny && (
                        <span className="absolute top-1 right-1 text-[10px] text-amber-400">✨</span>
                      )}
                      <img
                        src={getSprite(pok.pokemonId, pok.isShiny)}
                        alt={pok.name}
                        className="w-16 h-16 object-contain pixelated mt-1"
                      />
                      <span className="font-bold text-[11px] text-zinc-100 truncate w-full uppercase">
                        {pok.name}
                      </span>
                      <div className="flex gap-1 justify-center flex-wrap">
                        {types.map(t => (
                          <span key={t} className={`text-[7px] font-bold px-1 rounded ${getTypeColor(t)}`}>
                            {t}
                          </span>
                        ))}
                      </div>
                      <span className="font-mono text-[9px] text-zinc-400 tabular-nums">
                        Lv.{pok.level} • ⚔️{pok.attack} 🛡️{pok.defense}
                      </span>
                      <div className="flex items-center gap-1 w-full mt-1">
                        <button
                          onClick={() => handleWithdrawOrSwapFromPc(pok.uid)}
                          className={`flex-1 py-0.5 rounded text-white text-[9px] font-extrabold cursor-pointer ${
                            isPartyFull ? 'bg-cyan-600 hover:bg-cyan-500' : 'bg-blue-600 hover:bg-blue-500'
                          }`}
                        >
                          {isPartyFull ? '⇄ Trocar' : '+ Equipe'}
                        </button>
                        <button
                          onClick={() => setReleaseDialog({ isOpen: true, pokemon: pok, isPc: true })}
                          className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* 4. COMPACT LIST VIEW (PC) */
              <div className="space-y-1">
                {filteredAndSortedPc.map(pok => {
                  const types = POKEMON_DB[pok.pokemonId]?.types || ['Normal'];
                  const isPartyFull = state.party.length >= 6;
                  return (
                    <div
                      key={pok.uid}
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[9px] font-mono text-zinc-500">
                          #{String(pok.pokemonId).padStart(3, '0')}
                        </span>
                        <img src={getSprite(pok.pokemonId, pok.isShiny)} alt={pok.name} className="w-12 h-12 object-contain pixelated shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-xs text-zinc-200 truncate uppercase">{pok.name}</span>
                            {pok.isShiny && <span className="text-amber-400 text-xs">✨</span>}
                          </div>
                          <div className="flex items-center gap-1">
                            {types.map(t => (
                              <span key={t} className={`text-[7px] font-bold px-1 rounded ${getTypeColor(t)}`}>
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                        <span className="font-mono text-[10px] text-zinc-400">
                          Lv.{pok.level} • ⚔️{pok.attack} 🛡️{pok.defense}
                        </span>
                        <button
                          onClick={() => handleWithdrawOrSwapFromPc(pok.uid)}
                          className={`px-2 py-0.5 rounded text-white text-[10px] font-extrabold cursor-pointer ${
                            isPartyFull ? 'bg-cyan-600 hover:bg-cyan-500' : 'bg-blue-600 hover:bg-blue-500'
                          }`}
                        >
                          {isPartyFull ? '⇄ Trocar' : '+ Equipe'}
                        </button>
                        <button
                          onClick={() => setReleaseDialog({ isOpen: true, pokemon: pok, isPc: true })}
                          className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Move Management Modal (Supports both Party and PC Pokémon!) */}
      {managingMovesPok && (
        <ManageMovesModal
          pokemon={managingMovesPok.pokemon}
          onClose={() => setManagingMovesPok(null)}
          onSave={(newMoves) => {
            dispatch(prev => {
              if (managingMovesPok.isPc) {
                const nextPc = prev.pc.map(p =>
                  p.uid === managingMovesPok.pokemon.uid ? { ...p, moves: newMoves } : p
                );
                return { ...prev, pc: nextPc };
              } else {
                const newParty = [...prev.party];
                if (newParty[managingMovesPok.index]) {
                  newParty[managingMovesPok.index] = {
                    ...newParty[managingMovesPok.index],
                    moves: newMoves
                  };
                }
                return { ...prev, party: newParty };
              }
            });
            setManagingMovesPok(null);
            onShowToast('Golpes salvos com sucesso!', 'success');
          }}
        />
      )}

      {/* Confirm Single Release Modal */}
      <ConfirmDialog
        isOpen={releaseDialog.isOpen}
        title="Soltar Pokémon"
        message={`Tem certeza que deseja soltar ${releaseDialog.pokemon?.name || 'este Pokémon'} na natureza? Esta ação não pode ser desfeita.`}
        confirmText="Sim, Soltar"
        cancelText="Cancelar"
        danger={true}
        onConfirm={confirmRelease}
        onCancel={() => setReleaseDialog({ isOpen: false, pokemon: null, isPc: false })}
      />

      {/* Confirm Mass Duplicate Release Modal */}
      <ConfirmDialog
        isOpen={massReleaseConfirmOpen}
        title="🧹 Remover Pokémon Repetidos Mais Fracos"
        message={`Deseja remover ${releasableDuplicates.length} Pokémon repetidos mais fracos do seu PC Box?\n\n• O Pokémon MAIS FORTE de cada espécie é sempre mantido (e promovido para sua Equipe caso seja mais forte que o atual!).\n• Todos os Pokémon Shiny ✨, Prestígio ⭐ e Criados na Creche 🧬 são 100% preservados.\n• Recompensa do Prof. Carvalho: +₽${duplicateCleanSummary.rewardDollars.toLocaleString()} PokéDollars${duplicateCleanSummary.rewardCandies > 0 ? ` + ${duplicateCleanSummary.rewardCandies}x Doce Raro 🍬` : ''}!`}
        confirmText={`Remover ${releasableDuplicates.length} Repetidos (+₽${duplicateCleanSummary.rewardDollars.toLocaleString()})`}
        cancelText="Cancelar"
        danger={false}
        onConfirm={handleConfirmMassReleaseDuplicates}
        onCancel={() => setMassReleaseConfirmOpen(false)}
      />

      {/* Interactive Pokemon Action Dropdown Menu */}
      {actionMenuState && (
        <PokemonActionMenu
          pokemon={actionMenuState.pokemon}
          isParty={actionMenuState.isParty}
          isLead={actionMenuState.isLead}
          position={actionMenuState.pos}
          hasPotions={(state.inventory.potion || 0) > 0}
          isDamaged={actionMenuState.pokemon.currentHp < actionMenuState.pokemon.maxHp}
          canEvolve={getAvailableEvolution(actionMenuState.pokemon)}
          onClose={() => setActionMenuState(null)}
          onOpenDetails={() => {
            setDetailModalPok({
              pokemon: actionMenuState.pokemon,
              isParty: actionMenuState.isParty,
              isLead: actionMenuState.isLead,
              idx: actionMenuState.idx
            });
            setActionMenuState(null);
          }}
          onOpen3DShowcase={() => {
            playPokemonCry(actionMenuState.pokemon.pokemonId, { isShiny: actionMenuState.pokemon.isShiny });
            setShowcase3DPok(actionMenuState.pokemon);
            setActionMenuState(null);
          }}
          onSetLead={() => {
            if (actionMenuState.idx !== undefined) {
              handleSetLead(actionMenuState.idx);
            }
            setActionMenuState(null);
          }}
          onTogglePartyPc={() => {
            if (actionMenuState.isParty) {
              handleDepositToPc(actionMenuState.pokemon.uid);
            } else {
              handleWithdrawOrSwapFromPc(actionMenuState.pokemon.uid);
            }
            setActionMenuState(null);
          }}
          onManageMoves={() => {
            setManagingMovesPok({
              pokemon: actionMenuState.pokemon,
              index: actionMenuState.idx !== undefined ? actionMenuState.idx : -1,
              isPc: !actionMenuState.isParty
            });
            setActionMenuState(null);
          }}
          onUsePotion={() => {
            if (actionMenuState.idx !== undefined && actionMenuState.isParty) {
              handleUsePotion(actionMenuState.idx);
            }
            setActionMenuState(null);
          }}
          onEvolve={() => {
            const evo = getAvailableEvolution(actionMenuState.pokemon);
            if (evo) {
              handleEvolve(actionMenuState.pokemon.uid, evo.item, evo.evolvesTo, !actionMenuState.isParty);
            }
            setActionMenuState(null);
          }}
          onRelease={() => {
            setReleaseDialog({
              isOpen: true,
              pokemon: actionMenuState.pokemon,
              isPc: !actionMenuState.isParty
            });
            setActionMenuState(null);
          }}
        />
      )}

      {/* Comprehensive Pokemon Detail Inspection Panel */}
      {detailModalPok && (
        <PokemonDetailModal
          pokemon={detailModalPok.pokemon}
          isOpen={true}
          isPartyMember={detailModalPok.isParty}
          isLead={detailModalPok.isLead}
          onClose={() => setDetailModalPok(null)}
          onOpen3DShowcase={() => {
            playPokemonCry(detailModalPok.pokemon.pokemonId, { isShiny: detailModalPok.pokemon.isShiny });
            setShowcase3DPok(detailModalPok.pokemon);
          }}
          onOpenManageMoves={() => {
            setManagingMovesPok({
              pokemon: detailModalPok.pokemon,
              index: detailModalPok.idx !== undefined ? detailModalPok.idx : -1,
              isPc: !detailModalPok.isParty
            });
          }}
          onSetLead={() => {
            if (detailModalPok.idx !== undefined) {
              handleSetLead(detailModalPok.idx);
            }
          }}
          onTransfer={() => {
            if (detailModalPok.isParty) {
              handleDepositToPc(detailModalPok.pokemon.uid);
            } else {
              handleWithdrawOrSwapFromPc(detailModalPok.pokemon.uid);
            }
          }}
        />
      )}

      {/* Large Interactive 3D Pokemon Showcase Viewer */}
      {showcase3DPok && (
        <Pokemon3DShowcaseModal
          pokemon={showcase3DPok}
          isOpen={true}
          onClose={() => setShowcase3DPok(null)}
          onOpenDetails={() => {
            const inPartyIdx = state.party.findIndex(p => p.uid === showcase3DPok.uid);
            setDetailModalPok({
              pokemon: showcase3DPok,
              isParty: inPartyIdx !== -1,
              isLead: inPartyIdx === state.activePokemonIndex,
              idx: inPartyIdx !== -1 ? inPartyIdx : undefined
            });
          }}
        />
      )}

    </div>
  );
};
