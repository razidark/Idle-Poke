import React, { useEffect, useRef } from 'react';
import { PokemonInstance } from '../types';
import { POKEMON_DB } from '../data/pokemon';
import { getSprite } from '../utils/helpers';
import { getTypeColor } from '../utils/colors';
import {
  Eye,
  Maximize2,
  Star,
  ArrowRightLeft,
  Edit3,
  Heart,
  Sparkles,
  Trash2,
  X,
  Box
} from 'lucide-react';

export interface PokemonActionMenuProps {
  pokemon: PokemonInstance;
  isParty: boolean;
  isLead?: boolean;
  canEvolve?: { item: string; evolvesTo: number } | null;
  hasPotions?: boolean;
  isDamaged?: boolean;
  position?: { x: number; y: number } | null;
  onClose: () => void;
  onOpenDetails: () => void;
  onOpen3DShowcase: () => void;
  onSetLead?: () => void;
  onTogglePartyPc: () => void;
  onManageMoves: () => void;
  onUsePotion?: () => void;
  onEvolve?: () => void;
  onRelease: () => void;
}

export const PokemonActionMenu: React.FC<PokemonActionMenuProps> = ({
  pokemon,
  isParty,
  isLead = false,
  canEvolve,
  hasPotions = false,
  isDamaged = false,
  position,
  onClose,
  onOpenDetails,
  onOpen3DShowcase,
  onSetLead,
  onTogglePartyPc,
  onManageMoves,
  onUsePotion,
  onEvolve,
  onRelease
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const base = POKEMON_DB[pokemon.pokemonId];
  const types = base?.types || ['Normal'];

  // Calculate clamp coordinates to keep menu within viewport
  const style: React.CSSProperties = {};
  if (position && typeof window !== 'undefined') {
    const menuWidth = 240;
    const menuHeight = 340;
    const padding = 12;

    let left = position.x;
    let top = position.y;

    if (left + menuWidth > window.innerWidth - padding) {
      left = Math.max(padding, window.innerWidth - menuWidth - padding);
    }
    if (top + menuHeight > window.innerHeight - padding) {
      top = Math.max(padding, window.innerHeight - menuHeight - padding);
    }

    style.left = `${left}px`;
    style.top = `${top}px`;
    style.position = 'fixed';
  }

  return (
    <div
      ref={menuRef}
      style={style}
      className={`z-[110] w-60 sm:w-64 bg-zinc-950/98 border border-zinc-700/90 rounded-2xl shadow-2xl p-2 flex flex-col gap-1 backdrop-blur-md animate-fade-in text-xs select-none ${
        !position ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2' : ''
      }`}
    >
      {/* Pokemon Mini Header */}
      <div className="flex items-center justify-between p-2 rounded-xl bg-zinc-900/90 border border-zinc-800 mb-1">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={getSprite(pokemon.pokemonId, pokemon.isShiny)}
            alt={pokemon.name}
            className="w-8 h-8 object-contain pixelated shrink-0 drop-shadow"
          />
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1">
              <span className="font-extrabold text-zinc-100 uppercase truncate">
                {pokemon.name}
              </span>
              {pokemon.isShiny && <span className="text-amber-400 text-[10px]">✨</span>}
            </div>
            <div className="flex items-center gap-1 text-[9px] font-mono text-zinc-400">
              <span className="text-amber-300 font-bold">Lv.{pokemon.level}</span>
              <span>•</span>
              <span className="text-zinc-400">❤️ {pokemon.currentHp}/{pokemon.maxHp}</span>
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded text-zinc-500 hover:text-white transition cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      {/* Option 1: View Details */}
      <button
        onClick={() => {
          onClose();
          onOpenDetails();
        }}
        className="w-full px-2.5 py-2 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/80 text-zinc-200 hover:text-white font-bold flex items-center gap-2 transition cursor-pointer"
      >
        <Eye size={14} className="text-cyan-400" />
        <div className="flex flex-col text-left">
          <span>Visualizar Detalhes</span>
          <span className="text-[9px] text-zinc-400 font-normal">Stats, golpes, IVs e fraquezas</span>
        </div>
      </button>

      {/* Option 2: Large 3D Showcase */}
      <button
        onClick={() => {
          onClose();
          onOpen3DShowcase();
        }}
        className="w-full px-2.5 py-2 rounded-xl bg-gradient-to-r from-cyan-950/70 to-blue-950/70 hover:from-cyan-900/80 hover:to-blue-900/80 border border-cyan-800/70 text-cyan-200 font-extrabold flex items-center gap-2 transition active:scale-98 cursor-pointer shadow-sm"
      >
        <Maximize2 size={14} className="text-cyan-400" />
        <div className="flex flex-col text-left">
          <span className="flex items-center gap-1">
            <span>Visualização 3D Grande</span>
            <span className="text-[8px] px-1 rounded bg-cyan-500/30 text-cyan-300 uppercase">360°</span>
          </span>
          <span className="text-[9px] text-cyan-400/80 font-normal">Modelo 3D rotativo e poses</span>
        </div>
      </button>

      {/* Option 3: Set as Battle Leader (if Party) */}
      {isParty && !isLead && onSetLead && (
        <button
          onClick={() => {
            onClose();
            onSetLead();
          }}
          className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 hover:text-amber-300 font-bold flex items-center gap-2 transition cursor-pointer"
        >
          <Star size={14} className="text-amber-400" />
          <span>Tornar Líder de Batalha</span>
        </button>
      )}

      {/* Option 4: Party/PC Transfer */}
      <button
        onClick={() => {
          onClose();
          onTogglePartyPc();
        }}
        className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 hover:text-white font-bold flex items-center gap-2 transition cursor-pointer"
      >
        <ArrowRightLeft size={14} className={isParty ? 'text-blue-400' : 'text-emerald-400'} />
        <span>{isParty ? 'Guardar no PC Box' : 'Mover para a Equipe'}</span>
      </button>

      {/* Option 5: Manage Moves */}
      <button
        onClick={() => {
          onClose();
          onManageMoves();
        }}
        className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 hover:text-white font-bold flex items-center gap-2 transition cursor-pointer"
      >
        <Edit3 size={14} className="text-purple-400" />
        <span>Gerenciar Golpes (4 Slots)</span>
      </button>

      {/* Option 6: Use Potion (if hurt) */}
      {isDamaged && hasPotions && onUsePotion && (
        <button
          onClick={() => {
            onClose();
            onUsePotion();
          }}
          className="w-full px-2.5 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/80 text-rose-200 font-bold flex items-center gap-2 transition cursor-pointer"
        >
          <Heart size={14} className="text-rose-400" />
          <span>Usar Poção (+30 HP)</span>
        </button>
      )}

      {/* Option 7: Evolve with Stone */}
      {canEvolve && onEvolve && (
        <button
          onClick={() => {
            onClose();
            onEvolve();
          }}
          className="w-full px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold flex items-center gap-2 transition active:scale-98 cursor-pointer shadow-md"
        >
          <Sparkles size={14} />
          <span>Evoluir Pokémon!</span>
        </button>
      )}

      {/* Option 8: Release Pokemon */}
      <button
        onClick={() => {
          onClose();
          onRelease();
        }}
        className="w-full px-2.5 py-1.5 rounded-xl hover:bg-red-950/70 border border-transparent hover:border-red-900/70 text-zinc-400 hover:text-red-400 font-bold flex items-center gap-2 transition cursor-pointer mt-1"
      >
        <Trash2 size={13} />
        <span>Soltar Pokémon</span>
      </button>
    </div>
  );
};
