import React, { useState } from 'react';
import { useGameContext } from '../store/GameContext';
import { ShoppingBag, Backpack, Landmark } from 'lucide-react';
import { POKEMON_DB, ROUTES } from '../data/pokemon';
import { HELD_ITEM_LIST } from '../data/rpgSystems';
import { HeldItemId } from '../types';
import { checkLevelUpAndEvolve, generatePokemon, restorePokemonFull } from '../engine/combat';
import { getSprite, getItemSprite } from '../utils/helpers';
import { playLevelUpSound, playHealSound, playCatchSound } from '../utils/audio';

interface PokeMartProps {
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

export const PokeMart: React.FC<PokeMartProps> = ({ onShowToast }) => {
  const { state, dispatch } = useGameContext();
  const [subTab, setSubTab] = useState<'SHOP' | 'LANDMARKS' | 'BAG'>('SHOP');
  const [buyQuantity, setBuyQuantity] = useState<number>(1);
  const [selectedBagItem, setSelectedBagItem] = useState<string | null>(null);

  const handleBuyHeldItem = (itemId: HeldItemId, cost: number, name: string) => {
    if (state.inventory.pokeDollars < cost) {
      onShowToast('PokéDollars insuficientes para comprar este item equipável!', 'error');
      return;
    }
    playLevelUpSound();
    dispatch(prev => {
      if (prev.inventory.pokeDollars < cost) return prev;
      const nextHeld = { ...(prev.inventory.heldItems || {}) };
      nextHeld[itemId] = (nextHeld[itemId] || 0) + 1;
      return {
        ...prev,
        inventory: {
          ...prev.inventory,
          pokeDollars: prev.inventory.pokeDollars - cost,
          heldItems: nextHeld
        },
        logs: [`🎒 Comprou 1x ${name} (Item Equipável)! Equipe nos Detalhes do Pokémon.`, ...prev.logs].slice(0, 50)
      };
    });
    onShowToast(`🎒 ${name} comprado! Abra os detalhes de um Pokémon para equipar.`, 'success');
  };

  const shopItems = [
    {
      id: 'pokeBall',
      name: 'Poké Ball',
      cost: 200,
      sprite: '/sprites/items/poke-ball.png',
      desc: 'Bola padrão para capturar Pokémon selvagens.'
    },
    {
      id: 'greatBall',
      name: 'Great Ball',
      cost: 600,
      sprite: '/sprites/items/great-ball.png',
      desc: 'Maior taxa de captura (1.5x) que a Poké Ball.'
    },
    {
      id: 'ultraBall',
      name: 'Ultra Ball',
      cost: 1200,
      sprite: '/sprites/items/ultra-ball.png',
      desc: 'Excelente taxa de captura (2.0x).'
    },
    {
      id: 'masterBall',
      name: 'Master Ball 🟣',
      cost: 25000,
      sprite: '/sprites/items/master-ball.png',
      desc: '100% de captura garantida! Ideal para Lendários (Articuno, Zapdos, Moltres, Mewtwo e Mew).'
    },
    {
      id: 'rareCandy',
      name: 'Doce Raro (Rare Candy)',
      cost: 2500,
      sprite: '/sprites/items/rare-candy.png',
      desc: 'Aumenta instantaneamente +1 Nível de qualquer Pokémon da equipe (e evolui se atingir o nível).'
    },
    {
      id: 'potion',
      name: 'Poção',
      cost: 300,
      sprite: '/sprites/items/potion.png',
      desc: 'Restaura 30 pontos de HP de um Pokémon ferido.'
    },
    {
      id: 'fireStone',
      name: 'Pedra do Fogo',
      cost: 5000,
      sprite: '/sprites/items/fire-stone.png',
      desc: 'Evolui Vulpix, Growlithe e Eevee.'
    },
    {
      id: 'waterStone',
      name: 'Pedra da Água',
      cost: 5000,
      sprite: '/sprites/items/water-stone.png',
      desc: 'Evolui Poliwhirl, Shellder, Staryu e Eevee.'
    },
    {
      id: 'thunderStone',
      name: 'Pedra do Trovão',
      cost: 5000,
      sprite: '/sprites/items/thunder-stone.png',
      desc: 'Evolui Pikachu e Eevee.'
    },
    {
      id: 'leafStone',
      name: 'Pedra da Folha',
      cost: 5000,
      sprite: '/sprites/items/leaf-stone.png',
      desc: 'Evolui Gloom, Weepinbell e Exeggcute.'
    },
    {
      id: 'moonStone',
      name: 'Pedra da Lua',
      cost: 5000,
      sprite: '/sprites/items/moon-stone.png',
      desc: 'Evolui Nidorina, Nidorino, Clefairy e Jigglypuff.'
    },
  ];

  const timedBoostItems = [
    {
      id: 'luckyEgg',
      name: 'Ovo da Sorte (Amuleto de EXP)',
      icon: '🥚',
      cost: 800,
      durationSeconds: 300,
      multiplier: 2.0,
      type: 'exp' as const,
      desc: 'Amuleto temporário: Dobra (+100%) todo o ganho de EXP durante 5 minutos! Mostra ícone com contador regressivo.'
    },
    {
      id: 'xAttack',
      name: 'X-Ataque (Amuleto de Poder)',
      icon: '🗡️',
      cost: 600,
      durationSeconds: 300,
      multiplier: 1.5,
      type: 'attack' as const,
      desc: 'Amuleto temporário: Concede +50% de bônus de dano de ataque durante 5 minutos!'
    },
    {
      id: 'clickIncense',
      name: 'Incenso de Toque (Amuleto de Clique)',
      icon: '✨',
      cost: 500,
      durationSeconds: 300,
      multiplier: 2.0,
      type: 'click' as const,
      desc: 'Amuleto temporário: Dobra (+100%) o dano de cliques manuais no adversário durante 5 minutos!'
    }
  ];

  const upgrades = [
    {
      id: 'clickMultiplier',
      name: 'Poder de Toque (Permanente)',
      icon: '👆',
      cost: Math.floor(1000 * Math.pow(1.8, (state.inventory.clickMultiplier || 1) - 1)),
      level: Math.round(((state.inventory.clickMultiplier || 1) - 1) / 0.5) + 1,
      multiplier: state.inventory.clickMultiplier || 1,
      desc: 'Amuleto permanente: Aumenta em +50% o dano de clique por nível (Sempre ativo no topo).'
    },
    {
      id: 'attackMultiplier',
      name: 'Treinamento de Ataque (Permanente)',
      icon: '⚔️',
      cost: Math.floor(1500 * Math.pow(2.0, (state.inventory.attackMultiplier || 1) - 1)),
      level: Math.round(((state.inventory.attackMultiplier || 1) - 1) / 0.2) + 1,
      multiplier: state.inventory.attackMultiplier || 1,
      desc: 'Amuleto permanente: Aumenta em +20% o ataque de toda a equipe por nível.'
    },
    {
      id: 'expMultiplier',
      name: 'Amuleto de Experiência (Permanente)',
      icon: '🌟',
      cost: Math.floor(2000 * Math.pow(2.2, (state.inventory.expMultiplier || 1) - 1)),
      level: Math.round(((state.inventory.expMultiplier || 1) - 1) / 0.25) + 1,
      multiplier: state.inventory.expMultiplier || 1,
      desc: 'Amuleto permanente: Aumenta em +25% todo ganho de EXP por nível. Fica sempre ligado na barra de status!'
    },
  ];

  const handleBuyTimedBoost = (item: typeof timedBoostItems[0]) => {
    if (state.inventory.pokeDollars < item.cost) {
      onShowToast(`Dinheiro insuficiente! Você precisa de ₽ ${item.cost.toLocaleString()}`, 'warn');
      return;
    }

    playLevelUpSound();

    dispatch(prev => {
      const prevBoost = (prev.timedBoosts || []).find(b => b.id === item.id);
      const existing = (prev.timedBoosts || []).filter(b => b.id !== item.id);
      const nextRemaining = (prevBoost?.remainingSeconds || 0) + item.durationSeconds;
      const nextTotal = Math.max(item.durationSeconds, nextRemaining);
      const newBoost = {
        id: item.id,
        name: item.name,
        icon: item.icon,
        multiplier: item.multiplier,
        remainingSeconds: nextRemaining,
        totalSeconds: nextTotal,
        type: item.type
      };

      const mins = Math.floor(nextRemaining / 60);
      const secs = nextRemaining % 60;
      const formatted = `${mins}:${secs < 10 ? '0' : ''}${secs}`;

      return {
        ...prev,
        inventory: {
          ...prev.inventory,
          pokeDollars: prev.inventory.pokeDollars - item.cost
        },
        timedBoosts: [...existing, newBoost],
        logs: [`🌟 Amuleto Ativado: ${item.name}! Tempo ativo: ${formatted}.`, ...prev.logs].slice(0, 50)
      };
    });

    onShowToast(`🌟 ${item.name} ativado (+5 min)! Veja o timer no topo da tela e na Loja.`, 'success');
  };

  const handleBuyItem = (itemId: string, unitCost: number) => {
    const totalCost = unitCost * buyQuantity;
    if (state.inventory.pokeDollars < totalCost) {
      onShowToast(`Dinheiro insuficiente! Você precisa de ₽ ${totalCost.toLocaleString()}`, 'warn');
      return;
    }

    dispatch(prev => ({
      ...prev,
      inventory: {
        ...prev.inventory,
        pokeDollars: prev.inventory.pokeDollars - totalCost,
        [itemId]: ((prev.inventory as any)[itemId] || 0) + buyQuantity
      }
    }));

    onShowToast(`Comprou ${buyQuantity}x ${shopItems.find(i => i.id === itemId)?.name || itemId}!`, 'success');
  };

  const handleBuyUpgrade = (upgradeId: string, cost: number) => {
    if (state.inventory.pokeDollars < cost) {
      onShowToast(`Dinheiro insuficiente para a melhoria!`, 'warn');
      return;
    }

    playLevelUpSound();

    dispatch(prev => {
      let increment = 0.2;
      if (upgradeId === 'clickMultiplier') increment = 0.5;
      else if (upgradeId === 'expMultiplier') increment = 0.25;

      const currVal = (prev.inventory as any)[upgradeId] || 1;
      const nextVal = Number((currVal + increment).toFixed(2));
      const upgInfo = upgrades.find(u => u.id === upgradeId);

      return {
        ...prev,
        inventory: {
          ...prev.inventory,
          pokeDollars: prev.inventory.pokeDollars - cost,
          [upgradeId]: nextVal
        },
        logs: [`★ Amuleto aprimorado: ${upgInfo?.name || upgradeId} subiu para ${nextVal}x! (+${Math.round((nextVal - 1) * 100)}%)`, ...prev.logs].slice(0, 50)
      };
    });

    onShowToast(`Amuleto aprimorado com sucesso! Verifique o ícone no topo.`, 'success');
  };

  const handleUseBagItemOnPokemon = (itemId: string, partyIdx: number) => {
    const targetPok = state.party[partyIdx];
    if (!targetPok) return;

    if (itemId === 'potion') {
      if (targetPok.currentHp >= targetPok.maxHp) {
        onShowToast(`${targetPok.name} já está com a vida máxima!`, 'info');
        return;
      }
      const nextCount = Math.max(0, (state.inventory.potion || 0) - 1);
      dispatch(prev => {
        const newParty = [...prev.party];
        const p = { ...newParty[partyIdx] };
        p.currentHp = Math.min(p.maxHp, p.currentHp + 30);
        p.status = 'healthy';
        newParty[partyIdx] = p;

        return {
          ...prev,
          party: newParty,
          inventory: { ...prev.inventory, potion: nextCount },
          logs: [`Usou uma Poção em ${p.name}! (+30 HP)`, ...prev.logs].slice(0, 50)
        };
      });
      if (nextCount <= 0) setSelectedBagItem(null);
      onShowToast(`+30 HP em ${targetPok.name}! (${nextCount} Poções restantes)`, 'success');
    } else if (itemId === 'rareCandy') {
      playLevelUpSound();
      const nextCount = Math.max(0, (state.inventory.rareCandy || 0) - 1);
      dispatch(prev => {
        const newParty = [...prev.party];
        let p = { ...newParty[partyIdx] };
        p.xp = p.xpToNextLevel;
        const logs = [...prev.logs];
        p = checkLevelUpAndEvolve(p, logs);
        newParty[partyIdx] = p;
        const newCaught = prev.caught.includes(p.pokemonId) ? prev.caught : [...prev.caught, p.pokemonId];
        const newDex = prev.pokedex.includes(p.pokemonId) ? prev.pokedex : [...prev.pokedex, p.pokemonId];

        return {
          ...prev,
          party: newParty,
          caught: newCaught,
          pokedex: newDex,
          inventory: { ...prev.inventory, rareCandy: nextCount },
          logs: [`🍬 Usou Doce Raro! ${p.name} subiu para o Nv. ${p.level}!`, ...logs].slice(0, 50)
        };
      });
      if (nextCount <= 0) setSelectedBagItem(null);
      onShowToast(`🍬 ${targetPok.name} subiu +1 Nível! (${nextCount} Doces restantes)`, 'success');
    } else {
      // Stone
      const base = POKEMON_DB[targetPok.pokemonId];
      let targetEvoId: number | null = null;
      if (base?.evolutionItem === itemId && base.evolvesTo) {
        targetEvoId = base.evolvesTo;
      } else if (base?.altEvolutions) {
        const alt = base.altEvolutions.find(ae => ae.item === itemId);
        if (alt) targetEvoId = alt.evolvesTo;
      }

      if (!targetEvoId) {
        onShowToast(`${targetPok.name} não pode evoluir com esta pedra!`, 'warn');
        return;
      }

      const evolution = POKEMON_DB[targetEvoId];
      playLevelUpSound();
      const nextCount = Math.max(0, ((state.inventory as any)[itemId] || 0) - 1);

      dispatch(prev => {
        const newInv = { ...prev.inventory, [itemId]: nextCount };
        const newParty = [...prev.party];
        const pok = { ...newParty[partyIdx] };

        const oldName = pok.name;
        pok.pokemonId = evolution.id;
        pok.name = evolution.name;
        pok.maxHp += Math.floor(evolution.baseHp * 0.2);
        pok.attack += Math.floor(evolution.baseAttack * 0.2);
        pok.defense += Math.floor(evolution.baseDefense * 0.2);
        pok.currentHp = pok.maxHp;
        newParty[partyIdx] = pok;

        const newCaught = prev.caught.includes(evolution.id) ? prev.caught : [...prev.caught, evolution.id];
        const newDex = prev.pokedex.includes(evolution.id) ? prev.pokedex : [...prev.pokedex, evolution.id];

        return {
          ...prev,
          inventory: newInv,
          party: newParty,
          caught: newCaught,
          pokedex: newDex,
          logs: [`★ Parabéns! Seu ${oldName} evoluiu para ${evolution.name}!`, ...prev.logs].slice(0, 50)
        };
      });

      if (nextCount <= 0) setSelectedBagItem(null);
      onShowToast(`★ ${targetPok.name} evoluiu para ${evolution.name}!`, 'success');
    }
  };

  const handleRecruitSpecialPokemon = (
    pokemonId: number,
    level: number,
    cost: number,
    sourceLabel: string,
    shinyOdds = 0.03
  ) => {
    if (state.inventory.pokeDollars < cost) {
      onShowToast(`Dinheiro insuficiente! Você precisa de ₽ ${cost.toLocaleString()}.`, 'warn');
      return;
    }

    const forceShiny = Math.random() < shinyOdds;
    const newPok = generatePokemon(pokemonId, level, forceShiny, 1.0);
    playCatchSound();

    dispatch(prev => {
      const goesToParty = prev.party.length < 6;
      const nextParty = goesToParty ? [...prev.party, newPok] : prev.party;
      const nextPc = goesToParty ? prev.pc : [...prev.pc, newPok];
      const nextCaught = prev.caught.includes(pokemonId) ? prev.caught : [...prev.caught, pokemonId];
      const nextDex = prev.pokedex.includes(pokemonId) ? prev.pokedex : [...prev.pokedex, pokemonId];

      return {
        ...prev,
        party: nextParty,
        pc: nextPc,
        caught: nextCaught,
        pokedex: nextDex,
        inventory: {
          ...prev.inventory,
          pokeDollars: prev.inventory.pokeDollars - cost
        },
        logs: [
          `${newPok.isShiny ? '✨ SHINY! ' : ''}🏛️ [${sourceLabel}] Você adquiriu ${newPok.name} (Nv. ${level})! Enviado para ${goesToParty ? 'a Equipe' : 'o PC Box'}.`,
          ...prev.logs
        ].slice(0, 50)
      };
    });

    onShowToast(
      `${newPok.isShiny ? '✨ SHINY DOURADO! ' : '🎉 '}${newPok.name} (Nv. ${level}) adquirido em ${sourceLabel}!`,
      'success'
    );
  };

  const handleBuyVendingDrink = (drinkId: 'freshWater' | 'sodaPop' | 'lemonade', cost: number, name: string) => {
    if (state.inventory.pokeDollars < cost) {
      onShowToast(`Dinheiro insuficiente para comprar ${name}!`, 'warn');
      return;
    }

    playHealSound(state.party.length || 3);

    dispatch(prev => {
      const healedParty = prev.party.map(p => {
        if (drinkId === 'freshWater') {
          return {
            ...p,
            currentHp: Math.min(p.maxHp, p.currentHp + 50),
            status: 'healthy' as const
          };
        }
        if (drinkId === 'sodaPop') {
          const restored = restorePokemonFull(p);
          return {
            ...restored,
            currentHp: Math.min(p.maxHp, p.currentHp + 80)
          };
        }
        return restorePokemonFull(p);
      });

      let nextBoosts = prev.timedBoosts || [];
      if (drinkId === 'lemonade') {
        const filtered = nextBoosts.filter(b => b.id !== 'celadonLemonade');
        nextBoosts = [
          ...filtered,
          {
            id: 'celadonLemonade',
            name: 'Limonada de Celadon (+30% ATQ)',
            icon: '🍋',
            multiplier: 1.3,
            remainingSeconds: 180,
            totalSeconds: 180,
            type: 'attack' as const
          }
        ];
      }

      return {
        ...prev,
        party: healedParty,
        timedBoosts: nextBoosts,
        inventory: {
          ...prev.inventory,
          pokeDollars: prev.inventory.pokeDollars - cost
        },
        logs: [`🥤 [Terraço de Celadon] Bebeu ${name}! Equipe revigorada!`, ...prev.logs].slice(0, 50)
      };
    });

    onShowToast(`🥤 ${name} usada! Sua equipe foi revigorada no Terraço de Celadon!`, 'success');
  };

  const currentRouteInfo = ROUTES[state.currentRoute] || ROUTES[1];

  return (
    <div className="flex flex-col h-full bg-zinc-950/80 rounded-xl border border-zinc-800 overflow-hidden shadow-xl">
      
      {/* Sub-Tabs: PokéMart vs Lugares & Lojas de Kanto vs Mochila */}
      <div className="flex bg-zinc-900 border-b border-zinc-800 shrink-0">
        <button
          onClick={() => { setSubTab('SHOP'); setSelectedBagItem(null); }}
          className={`flex-1 py-2.5 text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1.5 uppercase tracking-wider cursor-pointer ${
            subTab === 'SHOP'
              ? 'bg-zinc-800 text-white border-b-2 border-amber-500 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850'
          }`}
        >
          <ShoppingBag size={14} className="text-amber-400 shrink-0" />
          <span>PokéMart</span>
        </button>
        <button
          onClick={() => { setSubTab('LANDMARKS'); setSelectedBagItem(null); }}
          className={`flex-1 py-2.5 text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1.5 uppercase tracking-wider cursor-pointer ${
            subTab === 'LANDMARKS'
              ? 'bg-zinc-800 text-cyan-200 border-b-2 border-cyan-400 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850'
          }`}
        >
          <Landmark size={14} className="text-cyan-400 shrink-0" />
          <span>Lojas & Marcos de Kanto</span>
        </button>
        <button
          onClick={() => setSubTab('BAG')}
          className={`flex-1 py-2.5 text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1.5 uppercase tracking-wider cursor-pointer ${
            subTab === 'BAG'
              ? 'bg-zinc-800 text-white border-b-2 border-emerald-500 shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850'
          }`}
        >
          <Backpack size={14} className="text-emerald-400 shrink-0" />
          <span>Mochila</span>
        </button>
      </div>

      {/* SHOP VIEW */}
      {subTab === 'SHOP' ? (
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-3 space-y-4">
          
          {/* Master Ball Info Banner */}
          <div className="p-2.5 rounded-lg bg-gradient-to-r from-purple-950/70 via-fuchsia-950/40 to-zinc-900 border border-purple-500/50 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/sprites/items/master-ball.png"
                alt="Master Ball"
                className="w-7 h-7 pixelated shrink-0"
              />
              <div className="text-[10px] sm:text-[11px] text-purple-100 leading-tight">
                <b className="text-purple-300">🟣 Como conseguir Master Balls (100% Captura):</b>{' '}
                Compre aqui no PokéMart, vença a <b>Silph Co. (Zona 18)</b>, <b>Giovanni (Zona 28)</b> e <b>Liga Índigo (Zona 30)</b>, resgate <b>Conquistas</b> ou derrote Chefes de Ginásio/Raids (5% de drop)!
              </div>
            </div>
            <span className="px-2 py-1 rounded bg-purple-900/80 border border-purple-400/50 text-purple-200 font-mono font-extrabold text-xs shrink-0">
              🟣 {state.inventory.masterBall || 0}
            </span>
          </div>

          {/* Quantity Selector */}
          <div className="flex items-center justify-between bg-zinc-900 p-2 rounded-lg border border-zinc-800">
            <span className="text-xs font-bold text-zinc-300">Quantidade de Compra:</span>
            <div className="flex gap-1">
              {[1, 5, 10, 50].map(q => (
                <button
                  key={q}
                  onClick={() => setBuyQuantity(q)}
                  className={`px-2.5 py-1 rounded text-xs font-bold font-mono transition ${
                    buyQuantity === q
                      ? 'bg-amber-500 text-black shadow-sm'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  x{q}
                </button>
              ))}
            </div>
          </div>

          {/* Shop Items Grid */}
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Pokébolas, Doces e Pedras Evolutivas</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {shopItems.map(item => {
                const totalCost = item.cost * buyQuantity;
                const canAfford = state.inventory.pokeDollars >= totalCost;
                const owned = (state.inventory as any)[item.id] || 0;

                return (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 shadow-sm ${
                      item.id === 'masterBall'
                        ? 'bg-purple-950/30 border-purple-500/60'
                        : 'bg-zinc-900 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={item.sprite}
                        alt={item.name}
                        className="w-8 h-8 object-contain pixelated shrink-0"
                      />
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs text-zinc-100 truncate">{item.name}</span>
                          <span className="text-[10px] font-mono text-zinc-400">({owned})</span>
                        </div>
                        <span className="text-[10px] text-zinc-400 truncate" title={item.desc}>{item.desc}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleBuyItem(item.id, item.cost)}
                      disabled={!canAfford}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono shrink-0 transition active:scale-95 shadow-sm ${
                        canAfford
                          ? item.id === 'masterBall'
                            ? 'bg-purple-500 hover:bg-purple-400 text-white shadow-purple-900/30'
                            : 'bg-amber-500 hover:bg-amber-400 text-black shadow-amber-900/20'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      ₽ {totalCost.toLocaleString()}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Equippable Held Items Section */}
          <div className="flex flex-col gap-2 pt-2 border-t border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1">
                <span>🎒</span>
                <span>Itens Equipáveis de Batalha (Held Items)</span>
              </span>
              <span className="text-[10px] text-zinc-400">Equipe nos Detalhes do Pokémon</span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {HELD_ITEM_LIST.map(item => {
                const owned = state.inventory.heldItems?.[item.id] || 0;
                const canAfford = state.inventory.pokeDollars >= item.cost;

                return (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-lg border bg-zinc-900 border-zinc-800 flex items-center justify-between gap-2 shadow-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-zinc-950 border border-cyan-800/50 flex items-center justify-center shrink-0">
                        <img
                          src={getItemSprite(item.iconSlug)}
                          alt={item.name}
                          className="w-6 h-6 object-contain"
                          onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                        />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-xs text-zinc-100">{item.emoji} {item.name}</span>
                          <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-700/50 px-1.5 rounded">
                            {item.shortTag}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-400">({owned} na mochila)</span>
                        </div>
                        <span className="text-[10px] text-zinc-400">{item.description}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleBuyHeldItem(item.id, item.cost, item.name)}
                      disabled={!canAfford}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono shrink-0 transition active:scale-95 shadow-sm cursor-pointer ${
                        canAfford
                          ? 'bg-cyan-500 hover:bg-cyan-400 text-black'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      ₽ {item.cost.toLocaleString()}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Timed Boosters & Amulets Section */}
          <div className="flex flex-col gap-2 pt-2 border-t border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1">
                <span>🌟</span>
                <span>Amuletos Temporários (Boosters de 5 Minutos)</span>
              </span>
              <span className="text-[10px] text-zinc-400">Com contador regressivo no topo</span>
            </div>
            
            <div className="grid grid-cols-1 gap-2">
              {timedBoostItems.map(item => {
                const canAfford = state.inventory.pokeDollars >= item.cost;
                const activeBoost = (state.timedBoosts || []).find(b => b.id === item.id);
                const remaining = activeBoost?.remainingSeconds;

                return (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 shadow-sm transition ${
                      activeBoost
                        ? 'bg-purple-950/40 border-purple-600/70'
                        : 'bg-zinc-900 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-zinc-950 border border-purple-800/60 flex items-center justify-center text-lg shrink-0">
                        {item.icon}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-zinc-100 truncate">{item.name}</span>
                          {activeBoost ? (
                            <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-950/60 border border-amber-600/60 px-1.5 py-0.2 rounded animate-pulse">
                              ⏳ {Math.floor(remaining! / 60)}:{(remaining! % 60) < 10 ? '0' : ''}{remaining! % 60} ativo
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-purple-300 bg-purple-950/60 border border-purple-800 px-1.5 py-0.2 rounded">
                              Duração: 5 min
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-zinc-400">{item.desc}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleBuyTimedBoost(item)}
                      disabled={!canAfford}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono shrink-0 transition active:scale-95 shadow-sm ${
                        canAfford
                          ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-950/40'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      {activeBoost ? '+5 min ' : ''}₽ {item.cost.toLocaleString()}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Permanent Trainer Amulets / Upgrades Section */}
          <div className="flex flex-col gap-2 pt-2 border-t border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1">
                <span>⚡</span>
                <span>Amuletos Permanentes (Sempre Ativos)</span>
              </span>
              <span className="text-[10px] text-zinc-400">Ativos para sempre na sua jornada</span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {upgrades.map(upg => {
                const canAfford = state.inventory.pokeDollars >= upg.cost;

                return (
                  <div
                    key={upg.id}
                    className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2 shadow-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-zinc-950 border border-cyan-800/60 flex items-center justify-center text-base shrink-0">
                        {upg.icon}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-zinc-100 truncate">{upg.name}</span>
                          <span className="text-[10px] font-bold text-cyan-400 bg-cyan-950/60 border border-cyan-800 px-1.5 py-0.2 rounded font-mono">
                            Nível {upg.level} • x{upg.multiplier.toFixed(2)}
                          </span>
                        </div>
                        <span className="text-[10px] text-zinc-400">{upg.desc}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleBuyUpgrade(upg.id, upg.cost)}
                      disabled={!canAfford}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono shrink-0 transition active:scale-95 shadow-sm ${
                        canAfford
                          ? 'bg-cyan-500 hover:bg-cyan-400 text-black shadow-cyan-950/30'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      ₽ {upg.cost.toLocaleString()}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      ) : subTab === 'LANDMARKS' ? (
        /* KANTO ICONIC LANDMARKS & REGIONAL SHOPS VIEW */
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-3 space-y-4">
          {/* Active Zone Landmark Spotlight */}
          <div className="p-3 rounded-xl bg-gradient-to-r from-cyan-950/60 via-zinc-900 to-zinc-900 border border-cyan-500/40 flex flex-col gap-1">
            <div className="flex items-center justify-between flex-wrap gap-1">
              <span className="text-xs font-extrabold text-cyan-300 flex items-center gap-1.5">
                <span>🏙️ {currentRouteInfo.cityHub || 'Região de Kanto'}</span>
                {currentRouteInfo.landmarkName && (
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[10px]">
                    🏛️ {currentRouteInfo.landmarkName}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-mono text-amber-300 font-bold">
                Saldo: ₽ {state.inventory.pokeDollars.toLocaleString()}
              </span>
            </div>
            <p className="text-[11px] text-zinc-300 leading-relaxed">
              {currentRouteInfo.landmarkDesc || 'Visite os mercados regionais, cassinos, dojos e laboratórios clássicos de Kanto!'}
            </p>
          </div>

          {/* 1. Mt. Moon Magikarp Salesman */}
          <div className="p-3 rounded-xl bg-zinc-900 border border-amber-500/40 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src={getSprite(129)}
                  alt="Magikarp"
                  className="w-14 h-14 object-contain pixelated bg-zinc-950 rounded-lg border border-amber-500/40 p-1 shrink-0"
                />
                <div>
                  <h4 className="font-extrabold text-xs text-amber-300">
                    🐟 Vendedor de Magikarp do Mt. Moon (Centro Pokémon da Rota 4)
                  </h4>
                  <p className="text-[10px] text-zinc-400">
                    "Ei, jovem! Tenho o negócio do século só para você: um Magikarp secreto por apenas ₽ 500! (15% de chance de vir Shiny Dourado e evolui para Gyarados no Nv. 20!)"
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleRecruitSpecialPokemon(129, 5, 500, 'Vendedor do Mt. Moon', 0.15)}
                disabled={state.inventory.pokeDollars < 500}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold font-mono shrink-0 transition cursor-pointer ${
                  state.inventory.pokeDollars >= 500
                    ? 'bg-amber-500 hover:bg-amber-400 text-black shadow'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                Comprar ₽ 500
              </button>
            </div>
          </div>

          {/* 2. Celadon Department Store Rooftop Vending Machines */}
          <div className="p-3 rounded-xl bg-zinc-900 border border-sky-500/40 space-y-2.5">
            <div>
              <h4 className="font-extrabold text-xs text-sky-300">
                🥤 Terraço da Mega Loja de Celadon (Máquinas de Bebidas)
              </h4>
              <p className="text-[10px] text-zinc-400">
                As famosas máquinas de bebidas do último andar da Celadon Dept. Store! Curam toda a equipe na hora.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                {
                  id: 'freshWater' as const,
                  name: 'Água Fresca',
                  icon: '💧',
                  cost: 200,
                  desc: 'Restaura +50 HP de todos os Pokémon da equipe.'
                },
                {
                  id: 'sodaPop' as const,
                  name: 'Soda Pop',
                  icon: '🥤',
                  cost: 300,
                  desc: 'Restaura +80 HP e 100% dos PPs da equipe.'
                },
                {
                  id: 'lemonade' as const,
                  name: 'Limonada',
                  icon: '🍋',
                  cost: 350,
                  desc: 'Cura 100% HP/PP da equipe + +30% Ataque (3 min).'
                }
              ].map(drink => (
                <div
                  key={drink.id}
                  className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs text-zinc-100">
                        {drink.icon} {drink.name}
                      </span>
                      <span className="font-mono text-[10px] font-bold text-sky-300">₽ {drink.cost}</span>
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-1">{drink.desc}</p>
                  </div>
                  <button
                    onClick={() => handleBuyVendingDrink(drink.id, drink.cost, drink.name)}
                    disabled={state.inventory.pokeDollars < drink.cost}
                    className={`w-full py-1 rounded text-[11px] font-extrabold transition cursor-pointer ${
                      state.inventory.pokeDollars >= drink.cost
                        ? 'bg-sky-500 hover:bg-sky-400 text-black'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    Beber (₽ {drink.cost})
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Celadon Rocket Game Corner Prize Exchange */}
          <div className="p-3 rounded-xl bg-zinc-900 border border-purple-500/40 space-y-2.5">
            <div>
              <h4 className="font-extrabold text-xs text-purple-300">
                🎰 Balcão de Prêmios do Cassino de Celadon (Rocket Game Corner)
              </h4>
              <p className="text-[10px] text-zinc-400">
                Troque seus PokéDollars diretamente pelos Pokémon raros exclusivos do Cassino de Celadon (incluindo Porygon e Dratini)!
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {[
                { id: 63, name: 'Abra', level: 15, cost: 1800, note: 'Teleporte Psíquico' },
                { id: 35, name: 'Clefairy', level: 18, cost: 2500, note: 'Fada da Lua' },
                { id: 127, name: 'Pinsir', level: 25, cost: 6500, note: 'Besouro de Elite' },
                { id: 123, name: 'Scyther', level: 25, cost: 6500, note: 'Lâminas Velozes' },
                { id: 147, name: 'Dratini', level: 28, cost: 9500, note: 'Dragão Místico' },
                { id: 137, name: 'Porygon', level: 30, cost: 14999, note: 'Exclusivo Virtual Cyber' }
              ].map(prize => {
                const canAfford = state.inventory.pokeDollars >= prize.cost;
                const alreadyCaught = state.caught.includes(prize.id);
                return (
                  <div
                    key={prize.id}
                    className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={getSprite(prize.id)} alt={prize.name} className="w-12 h-12 object-contain pixelated shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-extrabold text-xs text-zinc-100 truncate">{prize.name}</span>
                          {alreadyCaught && <span className="text-[9px] text-emerald-400">✓</span>}
                        </div>
                        <span className="text-[9px] text-zinc-400 block truncate">
                          Nv.{prize.level} • {prize.note}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRecruitSpecialPokemon(prize.id, prize.level, prize.cost, 'Cassino de Celadon', 0.05)}
                      disabled={!canAfford}
                      className={`px-2.5 py-1 rounded text-[10px] font-mono font-extrabold shrink-0 transition cursor-pointer ${
                        canAfford
                          ? 'bg-purple-600 hover:bg-purple-500 text-white'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      ₽ {prize.cost.toLocaleString()}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Saffron Fighting Dojo & Silph Co. */}
          <div className="p-3 rounded-xl bg-zinc-900 border border-red-500/40 space-y-2.5">
            <div>
              <h4 className="font-extrabold text-xs text-red-300">
                🥋 Dojo de Karatê de Saffron & Sede da Silph Co.
              </h4>
              <p className="text-[10px] text-zinc-400">
                Recrute os mestres marciais do Dojo de Saffron (Hitmonlee e Hitmonchan) ou o Lapras salvo na Silph Co.!
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 106, name: 'Hitmonlee', level: 30, cost: 8000, note: 'O Demônio do Chute' },
                { id: 107, name: 'Hitmonchan', level: 30, cost: 8000, note: 'Punhos Elementais' },
                { id: 131, name: 'Lapras', level: 30, cost: 9000, note: 'Guardião da Silph Co.' }
              ].map(gift => {
                const canAfford = state.inventory.pokeDollars >= gift.cost;
                return (
                  <div
                    key={gift.id}
                    className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={getSprite(gift.id)} alt={gift.name} className="w-12 h-12 object-contain pixelated shrink-0" />
                      <div className="min-w-0">
                        <span className="font-extrabold text-xs text-zinc-100 block truncate">{gift.name}</span>
                        <span className="text-[9px] text-zinc-400 block truncate">Nv.{gift.level} • {gift.note}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRecruitSpecialPokemon(gift.id, gift.level, gift.cost, 'Saffron City', 0.05)}
                      disabled={!canAfford}
                      className={`px-2.5 py-1 rounded text-[10px] font-mono font-extrabold shrink-0 transition cursor-pointer ${
                        canAfford
                          ? 'bg-red-600 hover:bg-red-500 text-white'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      ₽ {gift.cost.toLocaleString()}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5. Cinnabar Island Fossil Restoration Lab */}
          <div className="p-3 rounded-xl bg-zinc-900 border border-emerald-500/40 space-y-2.5">
            <div>
              <h4 className="font-extrabold text-xs text-emerald-300">
                🦖 Laboratório Pokémon da Ilha de Cinnabar (Restauração de Fósseis)
              </h4>
              <p className="text-[10px] text-zinc-400">
                Restaure o Fóssil Helix, o Fóssil Dome e o Âmbar Antigo do Museu de Pewter usando o extrator genético de Cinnabar!
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 138, name: 'Omanyte', level: 30, cost: 8500, note: 'Fóssil Helix' },
                { id: 140, name: 'Kabuto', level: 30, cost: 8500, note: 'Fóssil Dome' },
                { id: 142, name: 'Aerodactyl', level: 35, cost: 12000, note: 'Âmbar Antigo' }
              ].map(fossil => {
                const canAfford = state.inventory.pokeDollars >= fossil.cost;
                return (
                  <div
                    key={fossil.id}
                    className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={getSprite(fossil.id)} alt={fossil.name} className="w-12 h-12 object-contain pixelated shrink-0" />
                      <div className="min-w-0">
                        <span className="font-extrabold text-xs text-zinc-100 block truncate">{fossil.name}</span>
                        <span className="text-[9px] text-zinc-400 block truncate">Nv.{fossil.level} • {fossil.note}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRecruitSpecialPokemon(fossil.id, fossil.level, fossil.cost, 'Lab. de Cinnabar', 0.06)}
                      disabled={!canAfford}
                      className={`px-2.5 py-1 rounded text-[10px] font-mono font-extrabold shrink-0 transition cursor-pointer ${
                        canAfford
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      ₽ {fossil.cost.toLocaleString()}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* BAG VIEW */
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-3 space-y-3">
          
          {selectedBagItem ? (
            <div className="flex flex-col gap-2 bg-zinc-900 p-3 rounded-lg border border-zinc-700">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-amber-300">
                  Usar {shopItems.find(i => i.id === selectedBagItem)?.name} em qual Pokémon?
                </span>
                <button
                  onClick={() => setSelectedBagItem(null)}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  ✕ Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-1">
                {state.party.map((pok, idx) => (
                  <button
                    key={pok.uid}
                    onClick={() => handleUseBagItemOnPokemon(selectedBagItem, idx)}
                    className="p-2 rounded bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-left transition"
                  >
                    <span className="font-bold text-xs text-zinc-200">{pok.name}</span>
                    <span className="font-mono text-[10px] text-zinc-400">
                      Lv. {pok.level} • {Math.floor(pok.currentHp)}/{pok.maxHp} HP
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {shopItems.map(item => {
              const count = (state.inventory as any)[item.id] || 0;
              const isUsable = item.id === 'potion' || item.id === 'rareCandy' || item.id.endsWith('Stone');

              return (
                <div
                  key={item.id}
                  className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 shadow-sm ${
                    count > 0 ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-950/60 border-zinc-900 opacity-50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={item.sprite}
                      alt={item.name}
                      className="w-8 h-8 object-contain pixelated shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-xs text-zinc-200 truncate">{item.name}</span>
                      <span className="text-[10px] font-mono font-bold text-zinc-400">
                        Possui: <b className="text-zinc-100">{count}</b>
                      </span>
                    </div>
                  </div>

                  {count > 0 && isUsable && (
                    <button
                      onClick={() => setSelectedBagItem(item.id)}
                      className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold transition active:scale-95"
                    >
                      Usar
                    </button>
                  )}
                </div>
              );
            })}
          </div>

        </div>
      )}

    </div>
  );
};
