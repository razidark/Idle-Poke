import React from 'react';
import { motion } from 'framer-motion';
import { X, Keyboard, Zap, Heart, Disc, Music, Map, BookOpen, ShoppingBag, Users, Crown, Sparkles, Activity } from 'lucide-react';
import { playUiClickSound } from '../utils/audio';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutItem {
  key: string;
  label: string;
  desc: string;
  icon: React.ReactNode;
  category: 'Combate' | 'Navegação' | 'Áudio & Sistema';
}

const SHORTCUTS: ShortcutItem[] = [
  {
    key: 'Espaço',
    label: 'Atacar / Turno',
    desc: 'Executa a rodada de ataque do Pokémon ativo no combate.',
    icon: <Zap size={14} className="text-amber-400" />,
    category: 'Combate'
  },
  {
    key: '1',
    label: 'Velocidade 1x',
    desc: 'Define o ritmo padrão das batalhas para 1x (2.6s).',
    icon: <Zap size={14} className="text-cyan-400" />,
    category: 'Combate'
  },
  {
    key: '2',
    label: 'Velocidade 2x',
    desc: 'Velocidade Rápida das batalhas (1.4s — liberada para todos).',
    icon: <Zap size={14} className="text-emerald-400" />,
    category: 'Combate'
  },
  {
    key: '3',
    label: 'Velocidade 3x',
    desc: 'Velocidade Turbo Campeão (0.85s — Requer zerar as 32 fases).',
    icon: <Crown size={14} className="text-yellow-400" />,
    category: 'Combate'
  },
  {
    key: 'H',
    label: 'Centro Pokémon',
    desc: 'Cura imediatamente todo o HP e restaura os golpes da equipe.',
    icon: <Heart size={14} className="text-rose-400" />,
    category: 'Combate'
  },
  {
    key: 'C',
    label: 'Capturar',
    desc: 'Lança a Pokébola configurada no Pokémon selvagem atual.',
    icon: <Disc size={14} className="text-blue-400" />,
    category: 'Combate'
  },
  {
    key: 'R',
    label: 'Rotas & Mapa',
    desc: 'Abre o Atlas das 32 Zonas de Kanto para viajar.',
    icon: <Map size={14} className="text-emerald-400" />,
    category: 'Navegação'
  },
  {
    key: 'P',
    label: 'Pokédex',
    desc: 'Abre a enciclopédia dos 151 Pokémon com modelos 3D.',
    icon: <BookOpen size={14} className="text-indigo-400" />,
    category: 'Navegação'
  },
  {
    key: 'B',
    label: 'PokéMart & Loja',
    desc: 'Abre a loja de Pokébolas, Pedras Evolutivas e Amuletos.',
    icon: <ShoppingBag size={14} className="text-amber-400" />,
    category: 'Navegação'
  },
  {
    key: 'T',
    label: 'Equipe & PC Box',
    desc: 'Gerencia os 6 Pokémon titulares e o armazenamento.',
    icon: <Users size={14} className="text-purple-400" />,
    category: 'Navegação'
  },
  {
    key: 'S',
    label: 'Painel de Status & Efeitos',
    desc: 'Visualiza timers dos amuletos, clima, creche e bônus totais.',
    icon: <Activity size={14} className="text-purple-400" />,
    category: 'Navegação'
  },
  {
    key: 'V',
    label: 'Passe VIP & Premium',
    desc: 'Verifica o progresso para zerar as 32 fases e resgatar o passe.',
    icon: <Crown size={14} className="text-yellow-400" />,
    category: 'Navegação'
  },
  {
    key: 'M',
    label: 'Música BGM',
    desc: 'Liga ou silencia a trilha sonora sintetizada das cidades.',
    icon: <Music size={14} className="text-fuchsia-400" />,
    category: 'Áudio & Sistema'
  },
  {
    key: '?',
    label: 'Ajuda de Atalhos',
    desc: 'Abre e fecha esta janela com a lista de comandos.',
    icon: <Keyboard size={14} className="text-zinc-300" />,
    category: 'Áudio & Sistema'
  },
  {
    key: 'Esc',
    label: 'Fechar Janela',
    desc: 'Fecha o modal ativo e retorna ao combate.',
    icon: <X size={14} className="text-zinc-400" />,
    category: 'Áudio & Sistema'
  }
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const categories = ['Combate', 'Navegação', 'Áudio & Sistema'] as const;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-sm animate-fade-in">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.18 }}
        className="w-full max-w-xl rounded-2xl border border-zinc-700 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-zinc-900 via-zinc-850 to-zinc-900 px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-amber-400">
              <Keyboard size={18} />
            </div>
            <div>
              <h3 className="font-black text-sm text-zinc-100 flex items-center gap-2">
                <span>Atalhos Rápidos de Teclado</span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  ⌨️ Hotkeys
                </span>
              </h3>
              <p className="text-[11px] text-zinc-400">
                Comande sua jornada com as teclas para uma jogabilidade mais rápida
              </p>
            </div>
          </div>

          <button
            onClick={() => { playUiClickSound(); onClose(); }}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content list grouped by category */}
        <div className="p-4 overflow-y-auto space-y-4">
          {categories.map((cat) => {
            const items = SHORTCUTS.filter(s => s.category === cat);
            return (
              <div key={cat} className="space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 px-1">
                  {cat}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {items.map((item) => (
                    <div
                      key={item.key}
                      className="p-2 rounded-xl bg-zinc-900/80 border border-zinc-800/80 flex items-center justify-between gap-2.5 hover:border-zinc-700 transition"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="shrink-0 p-1 rounded-md bg-zinc-950 border border-zinc-800">
                          {item.icon}
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-zinc-200 block truncate">
                            {item.label}
                          </span>
                          <span className="text-[10px] text-zinc-400 block truncate">
                            {item.desc}
                          </span>
                        </div>
                      </div>

                      <kbd className="px-2 py-1 rounded-md bg-zinc-950 border border-zinc-700 text-zinc-200 font-mono font-black text-xs shrink-0 shadow-inner">
                        {item.key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-3 bg-zinc-900/90 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
          <span className="flex items-center gap-1.5 text-[11px]">
            <Sparkles size={13} className="text-amber-400" />
            <span>Pressione <kbd className="px-1 py-0.5 rounded bg-zinc-800 font-mono text-[10px]">?</kbd> a qualquer momento para abrir este menu</span>
          </span>

          <button
            onClick={() => { playUiClickSound(); onClose(); }}
            className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs transition cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </motion.div>
    </div>
  );
};
