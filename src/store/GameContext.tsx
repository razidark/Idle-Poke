import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { GameState, OfflineProgressReport, PokemonInstance } from '../types';
import {
  INITIAL_STATE,
  processTick,
  tickRealTimeTimers,
  getEffectiveCatchSettings,
  buildFullMovePp,
  getTurnCooldownMs,
  getGameStagesProgress,
  computeOfflineProgress,
  LEGENDARY_IDS
} from '../engine/combat';
import { POKEMON_DB } from '../data/pokemon';
import { rollRandomNature, rollPokemonIVs, resolveAbilityForSpecies } from '../data/rpgSystems';
import { setSoundEnabled, setBgmEnabled, setMasterVolume } from '../utils/audio';

interface GameContextType {
  state: GameState;
  dispatch: React.Dispatch<React.SetStateAction<GameState>>;
  resetGame: () => void;
  exportSave: () => string;
  importSave: (base64: string) => void;
  forceSave: () => void;
  lastSavedAt: number;
  isSaving: boolean;
  offlineReport: OfflineProgressReport | null;
  dismissOfflineReport: () => void;
}

const encodeBase64Utf8 = (str: string): string => {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

const decodeBase64Utf8 = (b64: string): string => {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
};

const normalizePokemon = (p: PokemonInstance): PokemonInstance => {
  const moves = p.moves && p.moves.length > 0 ? p.moves : ['tackle'];
  const base = POKEMON_DB[p.pokemonId];
  const nature = p.nature || rollRandomNature();
  const ivs =
    p.ivs ||
    rollPokemonIVs(
      LEGENDARY_IDS.includes(p.pokemonId)
        ? 'legendary'
        : p.isShiny
        ? 'shiny'
        : p.isBred
        ? 'bred'
        : 'wild'
    );
  const ability = p.ability || resolveAbilityForSpecies(p.pokemonId, base?.types || ['Normal']);
  return {
    ...p,
    moves,
    movePp: { ...buildFullMovePp(moves), ...(p.movePp || {}) },
    selectedMove: p.selectedMove && moves.includes(p.selectedMove) ? p.selectedMove : moves[0],
    nature,
    ivs,
    ability,
    heldItem: p.heldItem ?? null
  };
};

const normalizeGameState = (raw: GameState): GameState => {
  if (!raw || typeof raw !== 'object') return INITIAL_STATE;

  const party = (Array.isArray(raw.party) ? raw.party : INITIAL_STATE.party).map(normalizePokemon);
  const pc = (Array.isArray(raw.pc) ? raw.pc : []).map(normalizePokemon);
  const caughtSet = new Set<number>((Array.isArray(raw.caught) ? raw.caught : [4]).map(Number));
  const dexSet = new Set<number>((Array.isArray(raw.pokedex) ? raw.pokedex : [4]).map(Number));

  // Ensure every Pokémon currently in party or PC is registered as caught
  for (const p of [...party, ...pc]) {
    if (p && p.pokemonId) {
      caughtSet.add(Number(p.pokemonId));
      dexSet.add(Number(p.pokemonId));
    }
  }

  const effectiveCatchSettings = getEffectiveCatchSettings(raw);
  const effectiveCatchMode = !effectiveCatchSettings.enabled
    ? 'None'
    : effectiveCatchSettings.catchDuplicates
    ? 'All'
    : effectiveCatchSettings.catchUncaught
    ? 'Uncaught'
    : effectiveCatchSettings.catchShiny
    ? 'Shiny'
    : 'None';

  const rawSpeed = raw.settings?.gameSpeed;
  const stagesProgress = getGameStagesProgress(raw);
  const isVipUnlocked = stagesProgress.isAllCleared;
  const isVip = isVipUnlocked && raw.vipPass?.active !== false;
  // 1x and 2x are unlocked for every trainer; 3x Champion Turbo requires full stage clear
  const normalizedSpeed = isVip && rawSpeed === 3 ? 3 : rawSpeed === 2 ? 2 : 1;

  const isFirstProMigration = !raw.settings?.uiLayoutMode;
  const soundEnabled = raw.settings?.soundEnabled !== false;
  const bgmEnabled =
    raw.settings?.bgmEnabled !== undefined ? Boolean(raw.settings.bgmEnabled) : soundEnabled;
  const masterVolume =
    typeof raw.settings?.masterVolume === 'number'
      ? Math.max(0, Math.min(1, raw.settings.masterVolume))
      : 0.75;

  return {
    ...INITIAL_STATE,
    ...raw,
    vipPass: {
      ...(raw.vipPass || INITIAL_STATE.vipPass || {
        active: false,
        tier: 'free',
        level: 1,
        xp: 0,
        claimedMilestones: []
      }),
      active: isVip,
      tier: isVip ? 'vip' : 'free'
    },
    party,
    pc,
    caught: Array.from(caughtSet),
    pokedex: Array.from(dexSet),
    settings: {
      ...INITIAL_STATE.settings,
      ...(raw.settings || {}),
      soundEnabled,
      bgmEnabled,
      masterVolume,
      gameSpeed: normalizedSpeed,
      autoHeal: raw.settings?.autoHeal !== undefined ? raw.settings.autoHeal : true,
      crtEffect: raw.settings?.crtEffect === 'light' ? 'off' : (raw.settings?.crtEffect || 'off'),
      uiLayoutMode: raw.settings?.uiLayoutMode || 'immersive',
      arena3DMode: isFirstProMigration ? true : (raw.settings?.arena3DMode ?? true),
      arena3D2Mode: raw.settings?.arena3D2Mode ?? true,
      cameraPreset3D: raw.settings?.cameraPreset3D || 'cinematic',
      worldExploreMode: raw.settings?.worldExploreMode !== undefined ? Boolean(raw.settings.worldExploreMode) : true,
      autoWalkOverworld: raw.settings?.autoWalkOverworld !== undefined ? Boolean(raw.settings.autoWalkOverworld) : true,
      catchFilterVersion: 2,
      catchSettings: effectiveCatchSettings,
      catchMode: effectiveCatchMode
    }
  };
};

const loadInitialSession = (): { initialState: GameState; offlineReport: OfflineProgressReport | null } => {
  try {
    const raw = window.localStorage.getItem('pokeidle_save') || window.localStorage.getItem('pokeidle_save_backup');
    if (raw) {
      const normalized = normalizeGameState(JSON.parse(raw));
      if (typeof normalized.lastPlayedAt === 'number' && normalized.lastPlayedAt > 0) {
        const elapsedSeconds = Math.floor((Date.now() - normalized.lastPlayedAt) / 1000);
        if (elapsedSeconds >= 60) {
          const { nextState, report } = computeOfflineProgress(normalized, elapsedSeconds);
          return {
            initialState: { ...nextState, lastPlayedAt: Date.now() },
            offlineReport: report
          };
        }
      }
      return { initialState: { ...normalized, lastPlayedAt: Date.now() }, offlineReport: null };
    }
  } catch (e) {
    console.warn('Error reading pokeidle_save from localStorage', e);
  }
  return { initialState: { ...normalizeGameState(INITIAL_STATE), lastPlayedAt: Date.now() }, offlineReport: null };
};

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Read and normalize saved state + compute offline progress once on initial mount
  const [initialSession] = useState(loadInitialSession);

  // Use a ref to hold the latest state for intervals and unload hooks
  const stateRef = useRef<GameState>(initialSession.initialState);

  // Standard React state to drive UI
  const [state, setState] = useState<GameState>(initialSession.initialState);
  const [offlineReport, setOfflineReport] = useState<OfflineProgressReport | null>(initialSession.offlineReport);
  const [lastSavedAt, setLastSavedAt] = useState<number>(() => Date.now());
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const dismissOfflineReport = useCallback(() => setOfflineReport(null), []);

  // Request browser storage persistence so cache clear never wipes user save
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
  }, []);

  // Keep Web Audio engine strictly synchronized with persisted settings
  useEffect(() => {
    const sOn = state.settings?.soundEnabled !== false;
    const bOn = state.settings?.bgmEnabled !== false && sOn;
    const vol = typeof state.settings?.masterVolume === 'number' ? state.settings.masterVolume : 0.75;
    setMasterVolume(vol);
    setSoundEnabled(sOn);
    setBgmEnabled(bOn);
  }, [state.settings?.soundEnabled, state.settings?.bgmEnabled, state.settings?.masterVolume]);

  const commitSaveToStorage = useCallback(
    (snapshot: GameState, showPulse = false) => {
      try {
        const stamped = { ...snapshot, lastPlayedAt: Date.now() };
        stateRef.current = stamped;
        const json = JSON.stringify(stamped);
        window.localStorage.setItem('pokeidle_save', json);
        window.localStorage.setItem('pokeidle_save_backup', json);
        setLastSavedAt(stamped.lastPlayedAt);
        if (showPulse) {
          setIsSaving(true);
          setTimeout(() => setIsSaving(false), 650);
        }
      } catch (e) {
        // ignore storage quota errors
      }
    },
    []
  );

  // Save normalized state once on mount
  useEffect(() => {
    try {
      window.localStorage.setItem('pokeidle_save', JSON.stringify(stateRef.current));
    } catch (e) {
      // ignore
    }
  }, []);

  // Sync state -> ref -> UI -> localStorage (immediately persist important progress & settings changes!)
  const updateState = useCallback(
    (newStateOrUpdater: React.SetStateAction<GameState>) => {
      setState((prev) => {
        const next =
          typeof newStateOrUpdater === 'function'
            ? (newStateOrUpdater as (prevState: GameState) => GameState)(prev)
            : newStateOrUpdater;
        stateRef.current = next;

        // Immediately persist to localStorage on milestone changes (skip redundant writes on ordinary HP ticks)
        if (
          next.vipPass !== prev.vipPass ||
          next.settings !== prev.settings ||
          next.caught?.length !== prev.caught?.length ||
          next.pc?.length !== prev.pc?.length ||
          next.badges?.length !== prev.badges?.length ||
          next.currentRoute !== prev.currentRoute ||
          next.inventory?.pokeDollars !== prev.inventory?.pokeDollars ||
          next.activePokemonIndex !== prev.activePokemonIndex
        ) {
          try {
            window.localStorage.setItem('pokeidle_save', JSON.stringify({ ...next, lastPlayedAt: Date.now() }));
          } catch (e) {
            // ignore storage errors
          }
        }
        return next;
      });
    },
    []
  );

  // Combat tick loop synchronized with turn-based cooldown (1x = 3600ms, 2x Premium = 1800ms)
  useEffect(() => {
    const speed = state.settings?.gameSpeed || 1;
    const intervalMs = getTurnCooldownMs(speed);
    const interval = setInterval(() => {
      updateState((prev) => processTick(prev));
    }, intervalMs);
    return () => clearInterval(interval);
  }, [updateState, state.settings?.gameSpeed]);

  // Real-time 1000ms loop for Lucky Egg / Timed Boosts, Weather Timer & Pokémon Center recovery
  useEffect(() => {
    const timerInterval = setInterval(() => {
      updateState((prev) => tickRealTimeTimers(prev));
    }, 1000);
    return () => clearInterval(timerInterval);
  }, [updateState]);

  // Periodic Autosave every 5 seconds + Tab Hidden / Page Unload Instant Autosave
  useEffect(() => {
    const interval = setInterval(() => {
      commitSaveToStorage(stateRef.current, true);
    }, 5000);

    const handleVisibilityOrUnload = () => {
      try {
        window.localStorage.setItem(
          'pokeidle_save',
          JSON.stringify({ ...stateRef.current, lastPlayedAt: Date.now() })
        );
      } catch (e) {
        // ignore
      }
    };

    window.addEventListener('beforeunload', handleVisibilityOrUnload);
    window.addEventListener('pagehide', handleVisibilityOrUnload);
    document.addEventListener('visibilitychange', handleVisibilityOrUnload);

    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleVisibilityOrUnload);
      window.removeEventListener('pagehide', handleVisibilityOrUnload);
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
    };
  }, [commitSaveToStorage]);

  const resetGame = () => {
    const fresh = { ...normalizeGameState(INITIAL_STATE), lastPlayedAt: Date.now() };
    updateState(fresh);
    commitSaveToStorage(fresh, true);
  };

  const forceSave = () => {
    commitSaveToStorage(stateRef.current, true);
  };

  const exportSave = () => {
    return encodeBase64Utf8(JSON.stringify(stateRef.current));
  };

  const importSave = (dataString: string) => {
    let rawJson = dataString.trim();
    if (!rawJson.startsWith('{')) {
      try {
        rawJson = decodeBase64Utf8(rawJson);
      } catch {
        // Backward compatibility with legacy Latin1 btoa strings
        rawJson = atob(rawJson);
      }
    }
    const parsed = normalizeGameState(JSON.parse(rawJson));
    const stamped = { ...parsed, lastPlayedAt: Date.now() };
    updateState(stamped);
    commitSaveToStorage(stamped, true);
  };

  return (
    <GameContext.Provider
      value={{
        state,
        dispatch: updateState,
        resetGame,
        exportSave,
        importSave,
        forceSave,
        lastSavedAt,
        isSaving,
        offlineReport,
        dismissOfflineReport
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export const useGameContext = () => {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGameContext must be used within a GameProvider');
  }
  return context;
};

