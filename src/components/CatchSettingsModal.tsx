import React from 'react';
import { useGameContext } from '../store/GameContext';
import { CatchSettings, BallType } from '../types';
import { getEffectiveCatchSettings, evaluateCatchDecision } from '../engine/combat';
import { X, Sparkles, Filter, ArrowUp, ArrowDown, Ban, CheckCircle2, ShieldCheck } from 'lucide-react';

interface CatchSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

export const CatchSettingsModal: React.FC<CatchSettingsModalProps> = ({ isOpen, onClose, onShowToast }) => {
  const { state, dispatch, forceSave } = useGameContext();

  if (!isOpen) return null;

  const currentSettings: CatchSettings = getEffectiveCatchSettings(state);

  const applySettings = (updated: CatchSettings, toastMsg?: string) => {
    const nextCatchMode = !updated.enabled
      ? 'None'
      : updated.catchDuplicates
      ? 'All'
      : updated.catchUncaught
      ? 'Uncaught'
      : updated.catchShiny
      ? 'Shiny'
      : 'None';

    dispatch(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        catchFilterVersion: 2,
        catchSettings: updated,
        catchMode: nextCatchMode,
        uncaughtBall: updated.uncaughtBall,
        shinyBall: updated.shinyBall,
        useBall: updated.duplicateBall
      }
    }));

    if (toastMsg) {
      onShowToast(toastMsg, 'info');
    }
  };

  const updateSetting = <K extends keyof CatchSettings>(key: K, value: CatchSettings[K], toastMsg?: string) => {
    const updated: CatchSettings = {
      ...currentSettings,
      [key]: value
    };
    applySettings(updated, toastMsg);
  };

  const applyPreset = (
    preset: 'NEW_AND_SHINY' | 'ONLY_NEW' | 'ONLY_SHINY' | 'ALL_DUPLICATES' | 'NONE'
  ) => {
    if (preset === 'NEW_AND_SHINY') {
      applySettings(
        {
          ...currentSettings,
          enabled: true,
          catchUncaught: true,
          catchShiny: true,
          catchDuplicates: false
        },
        '🎯 Filtro aplicado: Capturar apenas Pokémons Novos e Shinies (Repetidos Bloqueados)!'
      );
    } else if (preset === 'ONLY_NEW') {
      applySettings(
        {
          ...currentSettings,
          enabled: true,
          catchUncaught: true,
          catchShiny: false,
          catchDuplicates: false
        },
        '🆕 Filtro aplicado: Capturar somente Pokémons que você ainda não tem!'
      );
    } else if (preset === 'ONLY_SHINY') {
      applySettings(
        {
          ...currentSettings,
          enabled: true,
          catchUncaught: false,
          catchShiny: true,
          catchDuplicates: false
        },
        '✨ Filtro aplicado: Capturar somente Pokémons Shinies!'
      );
    } else if (preset === 'ALL_DUPLICATES') {
      applySettings(
        {
          ...currentSettings,
          enabled: true,
          catchUncaught: true,
          catchShiny: true,
          catchDuplicates: true
        },
        '📦 Filtro aplicado: Capturar TODOS os Pokémons (incluindo repetidos)!'
      );
    } else if (preset === 'NONE') {
      applySettings(
        {
          ...currentSettings,
          enabled: false
        },
        '🚫 Captura Automática Desativada!'
      );
    }
  };

  const balls: { id: BallType; name: string; icon: string; rate: string }[] = [
    {
      id: 'pokeBall',
      name: 'Poké Ball',
      icon: '/sprites/items/poke-ball.png',
      rate: '1.0x'
    },
    {
      id: 'greatBall',
      name: 'Great Ball',
      icon: '/sprites/items/great-ball.png',
      rate: '1.5x'
    },
    {
      id: 'ultraBall',
      name: 'Ultra Ball',
      icon: '/sprites/items/ultra-ball.png',
      rate: '2.0x'
    },
    {
      id: 'masterBall',
      name: 'Master Ball',
      icon: '/sprites/items/master-ball.png',
      rate: '100%'
    }
  ];

  // Check current preset state for highlighting
  const isPresetNewAndShiny =
    currentSettings.enabled &&
    currentSettings.catchUncaught &&
    currentSettings.catchShiny &&
    !currentSettings.catchDuplicates;
  const isPresetOnlyNew =
    currentSettings.enabled &&
    currentSettings.catchUncaught &&
    !currentSettings.catchShiny &&
    !currentSettings.catchDuplicates;
  const isPresetOnlyShiny =
    currentSettings.enabled &&
    !currentSettings.catchUncaught &&
    currentSettings.catchShiny &&
    !currentSettings.catchDuplicates;
  const isPresetAll =
    currentSettings.enabled && currentSettings.catchDuplicates;
  const isPresetOff = !currentSettings.enabled;

  // Evaluate against current active enemy in battle if present
  const currentEnemyDecision = state.enemy ? evaluateCatchDecision(state, state.enemy) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-sm animate-fade-in">
      <div className="bg-zinc-900 border-2 border-zinc-700 w-full max-w-xl rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col gap-4 max-h-[92vh] overflow-y-auto text-zinc-100">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/sprites/items/poke-ball.png"
              alt="Ball"
              className="w-6 h-6 pixelated drop-shadow-[0_0_8px_rgba(239,68,68,0.6)]"
            />
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-zinc-100 uppercase tracking-wide">
                Filtros e Regras de Captura
              </h3>
              <p className="text-[11px] text-zinc-400">
                Escolha exatamente quais Pokémons capturar, bloqueie repetidos e configure suas Pokébolas.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              forceSave();
              onClose();
            }}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* 1-CLICK QUICK PRESET MODES */}
        <div className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2">
          <span className="text-[11px] font-extrabold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck size={14} />
            <span>Modos Rápidos de Filtro (Clique para Aplicar):</span>
          </span>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              onClick={() => applyPreset('NEW_AND_SHINY')}
              className={`p-2.5 rounded-xl border-2 text-left transition flex flex-col justify-between gap-1 cursor-pointer ${
                isPresetNewAndShiny
                  ? 'bg-emerald-950/50 border-emerald-500 text-white shadow-md'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="font-extrabold text-xs text-emerald-300">🆕 Novos + ✨ Shinies</span>
                {isPresetNewAndShiny && <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />}
              </div>
              <span className="text-[10px] text-zinc-400 leading-tight">
                Captura inéditos e Shinies. <b>NÃO captura repetidos!</b>
              </span>
            </button>

            <button
              onClick={() => applyPreset('ONLY_NEW')}
              className={`p-2.5 rounded-xl border-2 text-left transition flex flex-col justify-between gap-1 cursor-pointer ${
                isPresetOnlyNew
                  ? 'bg-amber-950/50 border-amber-500 text-white shadow-md'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="font-extrabold text-xs text-amber-300">🆕 Só Que Não Tenho</span>
                {isPresetOnlyNew && <CheckCircle2 size={14} className="text-amber-400 shrink-0" />}
              </div>
              <span className="text-[10px] text-zinc-400 leading-tight">
                Captura apenas espécies inéditas na Pokédex.
              </span>
            </button>

            <button
              onClick={() => applyPreset('ONLY_SHINY')}
              className={`p-2.5 rounded-xl border-2 text-left transition flex flex-col justify-between gap-1 cursor-pointer ${
                isPresetOnlyShiny
                  ? 'bg-purple-950/50 border-purple-500 text-white shadow-md'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="font-extrabold text-xs text-purple-300">✨ Apenas Shinies</span>
                {isPresetOnlyShiny && <CheckCircle2 size={14} className="text-purple-400 shrink-0" />}
              </div>
              <span className="text-[10px] text-zinc-400 leading-tight">
                Economiza bolas: só joga em Pokémon Shiny ✨.
              </span>
            </button>

            <button
              onClick={() => applyPreset('ALL_DUPLICATES')}
              className={`p-2.5 rounded-xl border-2 text-left transition flex flex-col justify-between gap-1 cursor-pointer ${
                isPresetAll
                  ? 'bg-blue-950/50 border-blue-500 text-white shadow-md'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="font-extrabold text-xs text-blue-300">📦 Capturar Todos</span>
                {isPresetAll && <CheckCircle2 size={14} className="text-blue-400 shrink-0" />}
              </div>
              <span className="text-[10px] text-zinc-400 leading-tight">
                Captura qualquer Pokémon (inclusive repetidos).
              </span>
            </button>

            <button
              onClick={() => applyPreset('NONE')}
              className={`p-2.5 rounded-xl border-2 text-left transition flex flex-col justify-between gap-1 cursor-pointer col-span-2 sm:col-span-2 ${
                isPresetOff
                  ? 'bg-rose-950/50 border-rose-500 text-white shadow-md'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="font-extrabold text-xs text-rose-300">🚫 Desativar Captura Automática</span>
                {isPresetOff && <CheckCircle2 size={14} className="text-rose-400 shrink-0" />}
              </div>
              <span className="text-[10px] text-zinc-400 leading-tight">
                Não lança nenhuma Pokébola automaticamente ao derrotar Pokémons.
              </span>
            </button>
          </div>
        </div>

        {/* Section: Individual Filters & Preferred Pokéballs */}
        <div className="space-y-3">
          <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1">
            <Filter size={13} className="text-amber-400" />
            <span>Ajuste Detalhado por Categoria e Bola Preferida</span>
          </span>

          {/* Filter 1: Uncaught / New Pokemon */}
          <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800 flex flex-col gap-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-bold text-xs text-zinc-100 block">
                  1. Pokémons que eu AINDA NÃO TENHO (Novos na Pokédex)
                </span>
                <span className="text-[10px] text-zinc-400 block">
                  Captura espécies inéditas que você ainda não possui.
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    applySettings(
                      { ...currentSettings, enabled: true, catchUncaught: true },
                      '✅ Captura de Pokémons Novos ATIVADA!'
                    );
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                    currentSettings.enabled && currentSettings.catchUncaught
                      ? 'bg-emerald-600 border-emerald-400 text-white shadow'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  ✅ Capturar Novos
                </button>
                <button
                  onClick={() => updateSetting('catchUncaught', false, '🚫 Pokémons Novos serão ignorados.')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                    !currentSettings.enabled || !currentSettings.catchUncaught
                      ? 'bg-rose-950/80 border-rose-500/80 text-rose-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  🚫 Ignorar
                </button>
              </div>
            </div>

            {currentSettings.enabled && currentSettings.catchUncaught && (
              <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[11px] text-zinc-400">Bola Preferencial p/ Novos:</span>
                <div className="flex gap-1.5">
                  {balls.map(b => (
                    <button
                      key={b.id}
                      onClick={() => updateSetting('uncaughtBall', b.id)}
                      className={`px-2.5 py-1 rounded-md border text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                        currentSettings.uncaughtBall === b.id
                          ? 'bg-zinc-800 border-amber-500 text-white'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <img src={b.icon} alt={b.name} className="w-3.5 h-3.5 pixelated" />
                      <span>{b.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Filter 2: Shiny Pokemon */}
          <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800 flex flex-col gap-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-bold text-xs text-amber-300 flex items-center gap-1">
                  <Sparkles size={13} className="text-amber-400" />
                  <span>2. Pokémons Shinies (Brilhantes ✨)</span>
                </span>
                <span className="text-[10px] text-zinc-400 block">
                  Sempre tenta capturar variantes raras brilhantes (+35% atributos).
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    applySettings(
                      { ...currentSettings, enabled: true, catchShiny: true },
                      '✨ Captura de Shinies ATIVADA!'
                    );
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                    currentSettings.enabled && currentSettings.catchShiny
                      ? 'bg-purple-600 border-purple-400 text-white shadow'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  ✨ Capturar Shinies
                </button>
                <button
                  onClick={() => updateSetting('catchShiny', false, '🚫 Shinies serão ignorados.')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                    !currentSettings.enabled || !currentSettings.catchShiny
                      ? 'bg-rose-950/80 border-rose-500/80 text-rose-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  🚫 Ignorar
                </button>
              </div>
            </div>

            {currentSettings.enabled && currentSettings.catchShiny && (
              <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[11px] text-zinc-400">Bola Preferencial p/ Shinies:</span>
                <div className="flex gap-1.5">
                  {balls.map(b => (
                    <button
                      key={b.id}
                      onClick={() => updateSetting('shinyBall', b.id)}
                      className={`px-2.5 py-1 rounded-md border text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                        currentSettings.shinyBall === b.id
                          ? 'bg-zinc-800 border-purple-500 text-white'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <img src={b.icon} alt={b.name} className="w-3.5 h-3.5 pixelated" />
                      <span>{b.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Filter 3: Duplicates / Repeated Pokemon */}
          <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800 flex flex-col gap-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-bold text-xs text-zinc-100 block">
                  3. Pokémons Repetidos (Que você JÁ TEM na Equipe/PC/Pokédex)
                </span>
                <span className="text-[10px] text-zinc-400 block">
                  {currentSettings.catchDuplicates
                    ? '⚠️ Capturando repetidos (gastará Pokébolas em espécies repetidas).'
                    : '🛡️ Repetidos BLOQUEADOS: Não gastará Pokébolas em Pokémons que você já tem!'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() =>
                    updateSetting(
                      'catchDuplicates',
                      false,
                      '🛡️ Filtro Ativado: NÃO capturar Pokémons repetidos!'
                    )
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                    !currentSettings.catchDuplicates
                      ? 'bg-emerald-600 border-emerald-400 text-white shadow'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  🚫 NÃO Capturar Repetidos
                </button>
                <button
                  onClick={() => {
                    applySettings(
                      { ...currentSettings, enabled: true, catchDuplicates: true },
                      '📦 Captura de Pokémons repetidos ATIVADA!'
                    );
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                    currentSettings.enabled && currentSettings.catchDuplicates
                      ? 'bg-blue-600 border-blue-400 text-white shadow'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  📦 Capturar Repetidos
                </button>
              </div>
            </div>

            {currentSettings.enabled && currentSettings.catchDuplicates && (
              <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[11px] text-zinc-400">Bola p/ Repetidos:</span>
                <div className="flex gap-1.5">
                  {balls.map(b => (
                    <button
                      key={b.id}
                      onClick={() => updateSetting('duplicateBall', b.id)}
                      className={`px-2.5 py-1 rounded-md border text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                        currentSettings.duplicateBall === b.id
                          ? 'bg-zinc-800 border-blue-500 text-white'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <img src={b.icon} alt={b.name} className="w-3.5 h-3.5 pixelated" />
                      <span>{b.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Section: Fallback Strategy (Superior / Inferior / None) */}
        <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs sm:text-sm text-zinc-100 flex items-center gap-1.5">
              <span>🔄</span>
              <span>Caso a Pokébola Escolhida Acabe:</span>
            </span>
          </div>
          <p className="text-[11px] text-zinc-400">
            Defina qual outra bola usar automaticamente se a bola preferida zerar:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              onClick={() => updateSetting('fallbackStrategy', 'superior', '🔄 Fallback: Usar bola Superior se acabar.')}
              className={`p-2.5 rounded-xl border flex flex-col items-center justify-center text-center gap-1 transition cursor-pointer ${
                currentSettings.fallbackStrategy === 'superior'
                  ? 'bg-emerald-950/40 border-emerald-500 text-white shadow-sm'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <div className="flex items-center gap-1 text-emerald-400 font-extrabold text-xs">
                <ArrowUp size={14} />
                <span>Usar Superior</span>
              </div>
              <span className="text-[10px] text-zinc-400">
                Se acabar, usa a melhor (Poké → Great → Ultra)
              </span>
            </button>

            <button
              onClick={() => updateSetting('fallbackStrategy', 'inferior', '🔄 Fallback: Usar bola Inferior se acabar.')}
              className={`p-2.5 rounded-xl border flex flex-col items-center justify-center text-center gap-1 transition cursor-pointer ${
                currentSettings.fallbackStrategy === 'inferior'
                  ? 'bg-cyan-950/40 border-cyan-500 text-white shadow-sm'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <div className="flex items-center gap-1 text-cyan-400 font-extrabold text-xs">
                <ArrowDown size={14} />
                <span>Usar Inferior</span>
              </div>
              <span className="text-[10px] text-zinc-400">
                Se acabar, usa a mais simples (Ultra → Great → Poké)
              </span>
            </button>

            <button
              onClick={() => updateSetting('fallbackStrategy', 'none', '🚫 Fallback Desativado: Não usar outra bola.')}
              className={`p-2.5 rounded-xl border flex flex-col items-center justify-center text-center gap-1 transition cursor-pointer ${
                currentSettings.fallbackStrategy === 'none'
                  ? 'bg-rose-950/40 border-rose-500 text-white shadow-sm'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <div className="flex items-center gap-1 text-rose-400 font-extrabold text-xs">
                <Ban size={14} />
                <span>Não Usar Outra</span>
              </div>
              <span className="text-[10px] text-zinc-400">
                Não gasta outras bolas se a escolhida zerar
              </span>
            </button>
          </div>
        </div>

        {/* Live Status & Current Enemy Preview */}
        <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-col gap-1.5 text-xs">
          <div className="flex items-center justify-between font-mono">
            <span className="text-zinc-400">Estoque de Bolas:</span>
            <div className="flex items-center gap-3">
              <span className="text-zinc-300">⚪ {state.inventory.pokeBall || 0} Poké</span>
              <span className="text-blue-300">🔵 {state.inventory.greatBall || 0} Great</span>
              <span className="text-amber-300">🟡 {state.inventory.ultraBall || 0} Ultra</span>
            </div>
          </div>

          {state.enemy && currentEnemyDecision && (
            <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">
                Pokémon Atual (<b className="text-zinc-200">{state.enemy.name}</b>):
              </span>
              <span
                className={`font-extrabold px-2 py-0.5 rounded border ${
                  currentEnemyDecision.shouldCatch
                    ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                    : 'bg-rose-950/80 border-rose-500/60 text-rose-300'
                }`}
              >
                {currentEnemyDecision.shouldCatch
                  ? currentEnemyDecision.reason === 'shiny'
                    ? '✨ Vai Capturar (Shiny)'
                    : currentEnemyDecision.reason === 'uncaught'
                    ? '🎯 Vai Capturar (Inédito / Novo)'
                    : '📦 Vai Capturar (Repetido)'
                  : currentEnemyDecision.reason === 'duplicate_blocked'
                  ? '🚫 NÃO Vai Capturar (Repetido Bloqueado)'
                  : '🚫 NÃO Vai Capturar (Filtrado)'}
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-zinc-800 flex justify-end">
          <button
            onClick={() => {
              applySettings(currentSettings);
              forceSave();
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs uppercase tracking-wider transition active:scale-95 shadow-md cursor-pointer"
          >
            Salvar Filtro e Fechar
          </button>
        </div>

      </div>
    </div>
  );
};
