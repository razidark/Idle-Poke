import React, { useState } from 'react';
import { useGameContext } from '../store/GameContext';
import { getEffectiveCatchSettings } from '../engine/combat';
import { setSoundEnabled, setBgmEnabled, setMasterVolume, playUiClickSound } from '../utils/audio';
import { ConfirmDialog } from './DialogModal';
import { CatchSettingsModal } from './CatchSettingsModal';
import { Settings, Volume2, Save, RotateCcw, Download, Upload, Sliders, Shield, SlidersHorizontal, Hourglass, Zap, Sparkles, Wind, Activity, Tv, Monitor, Copy } from 'lucide-react';

interface SettingsViewProps {
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onShowToast }) => {
  const { state, dispatch, resetGame, forceSave, exportSave, importSave, lastSavedAt, isSaving } = useGameContext();
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [catchModalOpen, setCatchModalOpen] = useState(false);
  const [importString, setImportString] = useState('');

  const opponentScaleVal = state.settings.opponentScale ?? 0.90;
  const playerScaleVal = state.settings.playerScale ?? 1.15;
  const soundOn = state.settings.soundEnabled !== false;
  const bgmOn = state.settings.bgmEnabled !== false && soundOn;
  const masterVolumeVal = typeof state.settings.masterVolume === 'number' ? state.settings.masterVolume : 0.75;

  const handleResetSpriteScales = () => {
    dispatch(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        opponentScale: 0.90,
        playerScale: 1.15,
        opponentBrightness: 0.85,
        playerBrightness: 0.95
      }
    }));
    onShowToast('Proporções de sprites redefinidas para o padrão!', 'success');
  };

  const handleApplyPreset = (opp: number, ply: number, name: string) => {
    dispatch(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        opponentScale: opp,
        playerScale: ply
      }
    }));
    onShowToast(`Preset "${name}" aplicado!`, 'info');
  };

  const handleExportSave = () => {
    const code = exportSave();
    navigator.clipboard.writeText(code).then(() => {
      onShowToast('Save copiado para a área de transferência!', 'success');
    }).catch(() => {
      onShowToast('Save exportado com sucesso!', 'info');
    });
  };

  const handleDownloadSaveFile = () => {
    try {
      const json = JSON.stringify(state, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `pokeidle_kanto_save_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onShowToast('Arquivo de save (.json) baixado com sucesso!', 'success');
    } catch (e) {
      handleExportSave();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        try {
          importSave(content);
          setImportModalOpen(false);
          setImportString('');
          onShowToast('Save carregado com sucesso a partir do arquivo!', 'success');
        } catch (err) {
          onShowToast('Arquivo de save inválido ou incompatível!', 'error');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExecuteImport = () => {
    if (!importString.trim()) return;
    try {
      importSave(importString.trim());
      setImportModalOpen(false);
      setImportString('');
      onShowToast('Save importado com sucesso!', 'success');
    } catch (e) {
      onShowToast('Código de save inválido!', 'error');
    }
  };

  const balls = [
    { id: 'pokeBall', name: 'Poké Ball', icon: '/sprites/items/poke-ball.png' },
    { id: 'greatBall', name: 'Great Ball', icon: '/sprites/items/great-ball.png' },
    { id: 'ultraBall', name: 'Ultra Ball', icon: '/sprites/items/ultra-ball.png' }
  ];

  return (
    <div className="flex flex-col h-full bg-zinc-950/80 rounded-xl border border-zinc-800 overflow-hidden shadow-xl">
      
      {/* Header */}
      <div className="p-3 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Settings size={16} className="text-zinc-400" />
          <span className="font-bold text-xs sm:text-sm text-zinc-100 uppercase tracking-wider">
            Ajustes do Jogo
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-5">
        
        {/* Sprite Calibration Section */}
        <div className="flex flex-col gap-3 bg-zinc-900/90 p-3.5 rounded-lg border border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders size={15} className="text-amber-400" />
              <span className="font-bold text-xs sm:text-sm text-zinc-200">
                Calibração das Proporções dos Sprites
              </span>
            </div>
            <button
              onClick={handleResetSpriteScales}
              className="text-[10px] font-bold text-amber-400 hover:text-amber-300 underline"
            >
              Redefinir Padrão
            </button>
          </div>

          <p className="text-[11px] text-zinc-400">
            Ajuste o tamanho e perspectiva dos Pokémon na arena de combate.
          </p>

          {/* Quick Presets */}
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => handleApplyPreset(0.90, 1.15, 'Equilibrado')}
              className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold transition border border-zinc-700"
            >
              Equilibrado (1.15x)
            </button>
            <button
              onClick={() => handleApplyPreset(1.00, 1.00, '1:1 Showdown')}
              className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold transition border border-zinc-700"
            >
              1:1 Showdown
            </button>
            <button
              onClick={() => handleApplyPreset(0.85, 1.30, 'Destaque')}
              className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-bold transition border border-zinc-700"
            >
              Destaque Jogador (1.30x)
            </button>
          </div>

          {/* Opponent Scale Slider */}
          <div className="flex flex-col gap-1 pt-1">
            <div className="flex justify-between text-xs font-bold text-zinc-300">
              <span>Tamanho do Inimigo:</span>
              <span className="font-mono text-cyan-400">{opponentScaleVal.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.60"
              max="1.50"
              step="0.05"
              value={opponentScaleVal}
              onChange={(e) => dispatch(prev => ({
                ...prev,
                settings: { ...prev.settings, opponentScale: parseFloat(e.target.value) }
              }))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* Player Scale Slider */}
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-xs font-bold text-zinc-300">
              <span>Tamanho do Jogador:</span>
              <span className="font-mono text-cyan-400">{playerScaleVal.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.60"
              max="1.80"
              step="0.05"
              value={playerScaleVal}
              onChange={(e) => dispatch(prev => ({
                ...prev,
                settings: { ...prev.settings, playerScale: parseFloat(e.target.value) }
              }))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        </div>

        {/* Graphics & Visual FX Setting */}
        <div className="flex flex-col gap-3 bg-zinc-900/90 p-3.5 rounded-lg border border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-amber-400" />
              <span className="font-bold text-xs sm:text-sm text-zinc-200">
                Gráficos & Efeitos Visuais
              </span>
            </div>
            <span className="text-[10px] font-mono text-zinc-400">
              Customização Gráfica
            </span>
          </div>

          <p className="text-[11px] text-zinc-400">
            Ajuste os efeitos visuais, partículas de clima, auras estelares e indicadores táticos em tempo real.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {/* Motor Climatico Dinamico (WeatherEngine) */}
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex flex-col pr-2">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <Wind size={13} className="text-cyan-400" /> Clima Dinâmico (WeatherEngine)
                </span>
                <span className="text-[10px] text-zinc-400">Neve, sol intenso, tempestade de areia, chuva e névoa</span>
              </div>
              <button
                onClick={() => {
                  const nextVal = state.settings.weatherAnimations === false ? true : false;
                  dispatch(p => ({
                    ...p,
                    settings: {
                      ...p.settings,
                      weatherAnimations: nextVal,
                      weatherParticles: nextVal
                    }
                  }));
                  onShowToast(
                    nextVal
                      ? '❄️☀️ Animações climáticas (WeatherEngine) ativadas!'
                      : 'Efeitos climáticos desativados.',
                    'info'
                  );
                }}
                className={`px-3 py-1 rounded text-xs font-bold transition shrink-0 cursor-pointer ${
                  state.settings.weatherAnimations !== false && state.settings.weatherParticles !== false
                    ? 'bg-cyan-600 text-white shadow'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {state.settings.weatherAnimations !== false && state.settings.weatherParticles !== false ? 'Ligado' : 'Desligado'}
              </button>
            </div>

            {/* Animacoes Classicas de Golpes */}
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex flex-col pr-2">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <Zap size={13} className="text-amber-400" /> Animações de Golpes
                </span>
                <span className="text-[10px] text-zinc-400">Efeitos icônicos originais (Hiper Raio, Raio Solar, etc.)</span>
              </div>
              <button
                onClick={() => {
                  const nextVal = state.settings.moveAnimations === false ? true : false;
                  dispatch(p => ({ ...p, settings: { ...p.settings, moveAnimations: nextVal } }));
                  onShowToast(nextVal ? '⚔️ Animações de golpes ativadas!' : 'Animações de golpes desativadas.', 'info');
                }}
                className={`px-3 py-1 rounded text-xs font-bold transition shrink-0 cursor-pointer ${
                  state.settings.moveAnimations !== false ? 'bg-amber-600 text-white shadow' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {state.settings.moveAnimations !== false ? 'Ligado' : 'Desligado'}
              </button>
            </div>

            {/* Trepidacao de Tela */}
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <Activity size={13} className="text-rose-400" /> Trepidação (Screen Shake)
                </span>
                <span className="text-[10px] text-zinc-400">Tremor dinâmico ao receber dano</span>
              </div>
              <button
                onClick={() => {
                  const nextVal = state.settings.screenShake === false ? true : false;
                  dispatch(p => ({ ...p, settings: { ...p.settings, screenShake: nextVal } }));
                  onShowToast(nextVal ? 'Trepidação ativada!' : 'Trepidação desativada!', 'info');
                }}
                className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer ${
                  state.settings.screenShake !== false ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {state.settings.screenShake !== false ? 'Ligado' : 'Desligado'}
              </button>
            </div>

            {/* Aura em Shinies */}
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <Sparkles size={13} className="text-amber-400" /> Aura em Shinies
                </span>
                <span className="text-[10px] text-zinc-400">Anel estelar cintilante em Pokémon raros</span>
              </div>
              <button
                onClick={() => {
                  const nextVal = state.settings.shinyAura === false ? true : false;
                  dispatch(p => ({ ...p, settings: { ...p.settings, shinyAura: nextVal } }));
                  onShowToast(nextVal ? 'Aura shiny ativada!' : 'Aura shiny desativada!', 'info');
                }}
                className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer ${
                  state.settings.shinyAura !== false ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {state.settings.shinyAura !== false ? 'Ligado' : 'Desligado'}
              </button>
            </div>

            {/* Indicador de Efetividade */}
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800 sm:col-span-2">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <Zap size={13} className="text-cyan-400" /> Indicador de Efetividade Elemental
                </span>
                <span className="text-[10px] text-zinc-400">Super Efetivo / Resistido e multiplicadores visíveis nos golpes</span>
              </div>
              <button
                onClick={() => {
                  const nextVal = state.settings.showEffectiveness === false ? true : false;
                  dispatch(p => ({ ...p, settings: { ...p.settings, showEffectiveness: nextVal } }));
                  onShowToast(nextVal ? 'Indicadores de tipo ativados!' : 'Indicadores de tipo desativados!', 'info');
                }}
                className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer ${
                  state.settings.showEffectiveness !== false ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {state.settings.showEffectiveness !== false ? 'Ligado' : 'Desligado'}
              </button>
            </div>
          </div>
        </div>

        {/* Auto-Advance & Completionist Progression Gates */}
        <div className="flex flex-col gap-3.5 bg-gradient-to-b from-zinc-900/95 to-zinc-950 p-4 rounded-xl border border-indigo-900/40 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-indigo-950/80 border border-indigo-800/60 text-indigo-400">
                <SlidersHorizontal size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs sm:text-sm text-zinc-100">
                    Avanço Automático de Mapa (Modo Completionista)
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wide bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    Rotas
                  </span>
                </div>
                <span className="text-[11px] text-zinc-400">
                  Bloqueie o avanço de rota até registrar todos os espécimes e/com shinies
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            {/* Primary Auto-Advance Route Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/85 border border-emerald-500/30">
              <div className="flex flex-col pr-2">
                <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  🚀 Auto-Avançar Zona (Auto-Rota)
                </span>
                <span className="text-[10px] text-zinc-400 leading-tight mt-0.5">
                  Avança automaticamente para a próxima zona assim que alcançar 10 vitórias e cumprir os filtros abaixo.
                </span>
              </div>
              <button
                onClick={() => {
                  const nextVal = !state.settings.autoAdvanceRoute;
                  dispatch(p => ({
                    ...p,
                    settings: { ...p.settings, autoAdvanceRoute: nextVal }
                  }));
                  onShowToast(
                    nextVal
                      ? '🚀 Auto-Rota ATIVADO! Avançará automaticamente ao cumprir a meta da rota.'
                      : '⏸️ Auto-Rota DESATIVADO.',
                    nextVal ? 'success' : 'info'
                  );
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
                  state.settings.autoAdvanceRoute
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {state.settings.autoAdvanceRoute ? 'Ativado' : 'Desativado'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* 100% Dex Caught Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                <div className="flex flex-col pr-2">
                  <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                    🎯 Exigir 100% Capturas da Rota
                  </span>
                  <span className="text-[10px] text-zinc-400 leading-tight mt-0.5">
                    Não avança para a próxima rota até capturar todos os Pokémon selvagens disponíveis nela.
                  </span>
                </div>
                <button
                  onClick={() => {
                    const nextVal = !state.settings.autoAdvanceRequiresCaught;
                    dispatch(p => ({
                      ...p,
                      settings: {
                        ...p.settings,
                        autoAdvanceRequiresCaught: nextVal,
                        autoAdvanceRoute: nextVal ? true : p.settings.autoAdvanceRoute,
                        ...(nextVal ? {} : { autoAdvanceRequiresShiny: false })
                      }
                    }));
                    onShowToast(nextVal ? '🎯 Avanço bloqueado até 100% da Pokédex da rota!' : 'Avanço livre ativado.', 'info');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
                    state.settings.autoAdvanceRequiresCaught ? 'bg-indigo-600 text-white shadow-md' : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {state.settings.autoAdvanceRequiresCaught ? 'Ativado' : 'Desativado'}
                </button>
              </div>

              {/* 100% Shiny Completionist Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                <div className="flex flex-col pr-2">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    ✨ Exigir 100% Shinies (Completionist)
                  </span>
                  <span className="text-[10px] text-zinc-400 leading-tight mt-0.5">
                    Desafio extremo: só avança a rota quando capturar a forma shiny de TODOS os Pokémon locais.
                  </span>
                </div>
                <button
                  onClick={() => {
                    const nextVal = !state.settings.autoAdvanceRequiresShiny;
                    dispatch(p => ({
                      ...p,
                      settings: {
                        ...p.settings,
                        autoAdvanceRequiresShiny: nextVal,
                        autoAdvanceRoute: nextVal ? true : p.settings.autoAdvanceRoute,
                        autoAdvanceRequiresCaught: nextVal ? true : p.settings.autoAdvanceRequiresCaught
                      }
                    }));
                    onShowToast(nextVal ? '✨ Modo Completionista Shiny ATIVADO para avanço!' : 'Modo shiny estrito desativado.', 'warn');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
                    state.settings.autoAdvanceRequiresShiny ? 'bg-amber-600 text-white shadow-md shadow-amber-950' : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {state.settings.autoAdvanceRequiresShiny ? 'Ativado' : 'Desativado'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Visual Mode & Vignette Style (Scanlines Removed) */}
        <div className="flex flex-col gap-3.5 bg-gradient-to-b from-zinc-900/95 to-zinc-950 p-4 rounded-xl border border-cyan-900/40 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-cyan-950/80 border border-cyan-800/60 text-cyan-400">
                <Tv size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs sm:text-sm text-zinc-100">
                    Estilo Visual da Tela (Scanlines Desativadas)
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wide bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Clean & Crisp
                  </span>
                </div>
                <span className="text-[11px] text-zinc-400">
                  Scanlines horizontais removidas. Escolha entre tela plana moderna ou vinheta atmosférica de borda.
                </span>
              </div>
            </div>

            {/* Master Toggle */}
            <button
              onClick={() => {
                const current = state.settings.crtEffect || 'off';
                const next = current === 'off' ? 'light' : 'off';
                dispatch(p => ({ ...p, settings: { ...p.settings, crtEffect: next } }));
                onShowToast(
                  next === 'off' ? 'Visual Moderno Flat Ativado.' : 'Vinheta Suave Ativada.',
                  'info'
                );
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm ${
                (state.settings.crtEffect || 'off') !== 'off'
                  ? 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-950'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
              }`}
            >
              <Monitor size={14} />
              <span>{(state.settings.crtEffect || 'off') !== 'off' ? 'Vinheta Ativa' : 'HD Flat Nítido'}</span>
            </button>
          </div>

          {/* Mode Selector Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {/* OFF */}
            <button
              onClick={() => {
                dispatch(p => ({ ...p, settings: { ...p.settings, crtEffect: 'off' } }));
                onShowToast('Visual HD Nítido: Tela 100% limpa, sem scanlines nem vinheta.', 'info');
              }}
              className={`p-3 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer relative overflow-hidden ${
                (state.settings.crtEffect || 'off') === 'off'
                  ? 'bg-zinc-800/90 border-cyan-400 text-white shadow-md ring-1 ring-cyan-400/40'
                  : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs flex items-center gap-1.5 text-cyan-300">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    HD Cristalino (Padrão)
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">Limpo</span>
                </div>
                <p className="text-[11px] leading-tight text-zinc-400">
                  Sem scanlines nem faixas escuras. Cores nítidas e legibilidade máxima em qualquer tela.
                </p>
              </div>
            </button>

            {/* LIGHT */}
            <button
              onClick={() => {
                dispatch(p => ({ ...p, settings: { ...p.settings, crtEffect: 'light' } }));
                onShowToast('Vinheta Suave ativada nos cantos da tela.', 'info');
              }}
              className={`p-3 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer relative overflow-hidden ${
                state.settings.crtEffect === 'light'
                  ? 'bg-cyan-950/40 border-cyan-400 text-white shadow-md ring-1 ring-cyan-400/40'
                  : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs text-zinc-200 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-zinc-400" />
                    Vinheta Suave
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">Sombra</span>
                </div>
                <p className="text-[11px] leading-tight text-zinc-300">
                  Escurecimento sutil nas bordas periféricas para foco na arena. Sem scanlines.
                </p>
              </div>
            </button>

            {/* HEAVY */}
            <button
              onClick={() => {
                dispatch(p => ({ ...p, settings: { ...p.settings, crtEffect: 'heavy' } }));
                onShowToast('Vinheta Noturna Profunda ativada.', 'info');
              }}
              className={`p-3 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer relative overflow-hidden ${
                state.settings.crtEffect === 'heavy'
                  ? 'bg-amber-950/40 border-amber-400 text-white shadow-md ring-1 ring-amber-400/50'
                  : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs text-amber-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400 shadow-sm shadow-amber-400" />
                    Vinheta Profunda
                  </span>
                  <span className="text-[10px] font-mono text-amber-400 font-bold">Imersivo</span>
                </div>
                <p className="text-[11px] leading-tight text-zinc-300">
                  Vinheta circular escura que enquadra o palco central como um arcade clássico limpo.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Battle Mode Setting */}
        <div className="flex flex-col gap-3 bg-zinc-900/90 p-3.5 rounded-lg border border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Hourglass size={15} className="text-amber-400" />
              <span className="font-bold text-xs sm:text-sm text-zinc-200">
                Modo de Batalha (Active vs Wait)
              </span>
            </div>
            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
              state.settings.battleMode === 'wait' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
            }`}>
              {state.settings.battleMode === 'wait' ? '⏳ Modo Espera (Wait)' : '⚡ Modo Ativo (Auto)'}
            </span>
          </div>

          <p className="text-[11px] text-zinc-400">
            {state.settings.battleMode === 'wait'
              ? 'Modo Espera (Turno a Turno): O tempo congela na batalha e espera você escolher seu golpe a cada turno (como nos jogos clássicos de Pokémon).'
              : 'Modo Ativo (Tempo Real / Idle): Os Pokémon atacam automaticamente a cada intervalo de tempo de acordo com a velocidade selecionada.'}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                dispatch(p => ({ ...p, settings: { ...p.settings, battleMode: 'active' } }));
                onShowToast('⚡ Batalha Ativa (Auto) selecionada!', 'info');
              }}
              className={`p-2 rounded-lg border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                state.settings.battleMode !== 'wait'
                  ? 'bg-emerald-950/50 border-emerald-500 text-white shadow-sm'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Zap size={14} className="text-emerald-400" />
              <span>Batalha Ativa (Auto)</span>
            </button>

            <button
              onClick={() => {
                dispatch(p => ({ ...p, settings: { ...p.settings, battleMode: 'wait' } }));
                onShowToast('⏳ Batalha em Espera (Wait) selecionada!', 'info');
              }}
              className={`p-2 rounded-lg border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                state.settings.battleMode === 'wait'
                  ? 'bg-amber-950/50 border-amber-500 text-white shadow-sm'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Hourglass size={14} className="text-amber-400" />
              <span>Batalha Espera (Wait)</span>
            </button>
          </div>
        </div>

        {/* Catch Rules & Ball Fallback */}
        <div className="flex flex-col gap-3 bg-zinc-900/90 p-3.5 rounded-lg border border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={15} className="text-cyan-400" />
              <span className="font-bold text-xs sm:text-sm text-zinc-200">
                Filtros e Regras de Pokébolas
              </span>
            </div>
            <button
              onClick={() => setCatchModalOpen(true)}
              className="text-xs font-bold text-cyan-400 hover:text-cyan-300 underline"
            >
              Abrir Configurações
            </button>
          </div>

          <p className="text-[11px] text-zinc-400">
            Filtre quais Pokémon capturar (Apenas Novos, Shinies, ou Repetidos) e defina qual bola usar se a preferida acabar (Superior, Inferior ou Nenhuma).
          </p>

          <div className="p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800 flex items-center justify-between text-xs">
            <div>
              <span className="font-bold text-zinc-300 block">Status da Captura:</span>
              <span className="text-[11px] text-zinc-400 font-mono">
                {(() => {
                  const cs = getEffectiveCatchSettings(state);
                  if (!cs.enabled) return '🚫 Desativado';
                  if (cs.catchDuplicates) return '📦 Capturando Todos (Inclui Repetidos)';
                  if (cs.catchUncaught && cs.catchShiny) return '🆕 Apenas Novos e Shinies (Repetidos Bloqueados)';
                  if (cs.catchUncaught) return '🆕 Apenas Pokémons Novos (Repetidos Bloqueados)';
                  if (cs.catchShiny) return '✨ Apenas Shinies (Repetidos Bloqueados)';
                  return '🚫 Desativado';
                })()}
              </span>
            </div>

            <button
              onClick={() => setCatchModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-cyan-300 text-xs font-bold border border-zinc-700 cursor-pointer"
            >
              Ajustar Regras
            </button>
          </div>
        </div>

        {/* Audio & Visuals */}
        <div className="flex flex-col gap-3 bg-zinc-900/90 p-3.5 rounded-lg border border-zinc-800">
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs sm:text-sm text-zinc-200 flex items-center gap-1.5">
              <Volume2 size={15} className="text-emerald-400" />
              <span>Áudio Estéreo & Gráficos</span>
            </span>
            <span className="text-[10px] font-mono text-zinc-400">
              Volume: {Math.round(masterVolumeVal * 100)}%
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-300">Som Geral & Efeitos Sonoros (SFX):</span>
            <button
              onClick={() => {
                const n = !soundOn;
                setSoundEnabled(n);
                if (!n) setBgmEnabled(false);
                else if (state.settings.bgmEnabled !== false) setBgmEnabled(true);
                dispatch(p => ({ ...p, settings: { ...p.settings, soundEnabled: n } }));
              }}
              className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer ${
                soundOn ? 'bg-emerald-600 text-white' : 'bg-rose-950 border border-rose-500/60 text-rose-300'
              }`}
            >
              {soundOn ? 'Ativado' : 'Silenciado (Mute)'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-300">Música de Fundo (Trilhas de Kanto):</span>
            <button
              onClick={() => {
                const nextBgm = !bgmOn;
                if (nextBgm && !soundOn) {
                  setSoundEnabled(true);
                  setBgmEnabled(true);
                  dispatch(p => ({
                    ...p,
                    settings: { ...p.settings, soundEnabled: true, bgmEnabled: true }
                  }));
                } else {
                  setBgmEnabled(nextBgm);
                  dispatch(p => ({
                    ...p,
                    settings: { ...p.settings, bgmEnabled: nextBgm }
                  }));
                }
              }}
              className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer ${
                bgmOn ? 'bg-amber-600 text-white' : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {bgmOn ? 'Tocando' : 'Pausada'}
            </button>
          </div>

          <div className="space-y-1 pt-0.5">
            <div className="flex justify-between text-xs text-zinc-300">
              <span>Volume Geral (Mixer Web Audio)</span>
              <span className="font-mono text-emerald-400 font-bold tabular-nums">
                {Math.round(masterVolumeVal * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={masterVolumeVal}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setMasterVolume(v);
                dispatch(p => ({
                  ...p,
                  settings: {
                    ...p.settings,
                    masterVolume: v,
                    soundEnabled: v > 0 ? true : p.settings.soundEnabled
                  }
                }));
              }}
              onMouseUp={() => playUiClickSound()}
              className="w-full accent-emerald-500 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-zinc-800/80">
            <span className="text-xs text-zinc-300">Exp Share (Equipe inteira ganha XP):</span>
            <button
              onClick={() => dispatch(p => ({ ...p, settings: { ...p.settings, expShare: p.settings.expShare === false ? true : false } }))}
              className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer ${
                state.settings.expShare !== false ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {state.settings.expShare !== false ? 'Ligado' : 'Desligado'}
            </button>
          </div>
        </div>

        {/* Save & Data Management */}
        <div className="flex flex-col gap-2.5 bg-zinc-900/90 p-3.5 rounded-lg border border-zinc-800">
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs sm:text-sm text-zinc-200 flex items-center gap-1.5">
              <Save size={15} className="text-emerald-400" />
              <span>Gerenciamento de Salvamento & Auto-Save</span>
            </span>
            <span className="text-[10px] font-mono text-emerald-400 font-bold tabular-nums">
              {isSaving
                ? '💾 Salvando agora...'
                : `✓ Salvo às ${new Date(lastSavedAt).toLocaleTimeString('pt-BR')}`}
            </span>
          </div>

          <p className="text-[11px] text-zinc-400">
            O jogo possui <b>Auto-Save Automático</b> contínuo (a cada 3 segundos, após cada captura/mudança na equipe e ao fechar a aba).
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <button
              onClick={() => { forceSave(); onShowToast('💾 Jogo salvo manualmente com sucesso!', 'success'); }}
              className="px-2.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-bold transition flex items-center justify-center gap-1.5 border border-zinc-700 cursor-pointer"
            >
              <Save size={13} className="text-emerald-400" />
              <span>Salvar Agora</span>
            </button>

            <button
              onClick={handleDownloadSaveFile}
              className="px-2.5 py-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 text-xs font-bold transition flex items-center justify-center gap-1.5 border border-emerald-700/80 cursor-pointer"
              title="Baixar arquivo de save (.json) para backup no computador ou Google Drive"
            >
              <Download size={13} className="text-emerald-400" />
              <span>Baixar .json</span>
            </button>

            <button
              onClick={handleExportSave}
              className="px-2.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-bold transition flex items-center justify-center gap-1.5 border border-zinc-700 cursor-pointer"
            >
              <Copy size={13} className="text-cyan-400" />
              <span>Copiar Código</span>
            </button>

            <button
              onClick={() => setImportModalOpen(true)}
              className="px-2.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-bold transition flex items-center justify-center gap-1.5 border border-zinc-700 cursor-pointer"
            >
              <Upload size={13} className="text-amber-400" />
              <span>Restaurar</span>
            </button>

            <button
              onClick={() => setResetConfirmOpen(true)}
              className="col-span-2 sm:col-span-1 px-2.5 py-2 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-800 text-red-200 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={13} className="text-red-400" />
              <span>Reiniciar</span>
            </button>
          </div>
        </div>

      </div>

      {/* Import Save Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#18181b] border-2 border-zinc-700 rounded-xl max-w-md w-full p-5 shadow-2xl flex flex-col gap-3 text-zinc-100">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Upload size={18} className="text-amber-400" />
              <span>Restaurar Dados do Jogo</span>
            </h3>

            {/* Direct File Upload button */}
            <label className="flex items-center justify-center gap-2 p-3 bg-zinc-900 hover:bg-zinc-800 border-2 border-dashed border-zinc-700 hover:border-amber-500/60 rounded-lg cursor-pointer transition text-xs font-bold text-zinc-200">
              <Upload size={15} className="text-amber-400" />
              <span>Carregar Arquivo (.json) do Computador / Drive</span>
              <input
                type="file"
                accept=".json,text/plain"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-mono py-1">
              <span className="flex-1 border-t border-zinc-800" />
              <span>OU COLE O CÓDIGO DO SAVE</span>
              <span className="flex-1 border-t border-zinc-800" />
            </div>

            <p className="text-xs text-zinc-400">Cole a string base64 ou JSON do seu save abaixo:</p>
            <textarea
              rows={4}
              value={importString}
              onChange={(e) => setImportString(e.target.value)}
              placeholder="Cole seu código aqui..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-xs text-zinc-200 font-mono focus:outline-none focus:border-amber-500"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => { setImportModalOpen(false); setImportString(''); }}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleExecuteImport}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold cursor-pointer"
              >
                Restaurar Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Dialog */}
      <ConfirmDialog
        isOpen={resetConfirmOpen}
        title="Reiniciar Todo o Progresso?"
        message="Tem certeza absoluta que deseja resetar todo o jogo? Todas as capturas, dinheiro, itens e Pokémon serão apagados permanentemente."
        confirmText="Sim, Apagar Tudo"
        cancelText="Cancelar"
        danger={true}
        onConfirm={() => {
          resetGame();
          setResetConfirmOpen(false);
          onShowToast('Jogo reiniciado do zero.', 'info');
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />

      {/* Catch Settings Modal */}
      <CatchSettingsModal
        isOpen={catchModalOpen}
        onClose={() => setCatchModalOpen(false)}
        onShowToast={onShowToast}
      />

    </div>
  );
};
