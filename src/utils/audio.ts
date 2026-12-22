// Authentic Kanto Multi-Channel Studio Synthesizer & Mixer (Web Audio API — Zero External Dependencies)

export type BgmTrackId =
  | 'pallet'
  | 'route'
  | 'forest'
  | 'lavender'
  | 'celadon'
  | 'surf'
  | 'gym'
  | 'indigo'
  | 'raid'
  | 'center'
  | 'mart'
  | 'wild_battle'
  | 'trainer_battle'
  | 'boss_battle';

export const BGM_TRACK_NAMES: Record<BgmTrackId, string> = {
  pallet: 'Pallet Town (Nostalgia)',
  route: 'Rota de Kanto (Aventura)',
  forest: 'Floresta de Viridian & Cavernas',
  lavender: 'Torre de Lavender (Mistério)',
  celadon: 'Celadon, Cassino & Silph Co.',
  surf: 'Oceano & Ilhas Espuma (Surf)',
  gym: 'Batalha de Líder de Ginásio',
  indigo: 'Planalto Índigo (Campeão)',
  raid: 'Raid Lendária (Mewtwo & Aves)',
  center: 'Centro Pokémon (Enfermeira Joy)',
  mart: 'PokéMart (Loja de Kanto)',
  wild_battle: 'Batalha Selvagem (Kanto)',
  trainer_battle: 'Duelo de Treinador (VS)',
  boss_battle: 'Batalha de Líder / Lendário'
};

// Read initial persisted audio preferences synchronously from localStorage so muted state is active before first tick
const loadPersistedAudioPrefs = (): { soundEnabled: boolean; bgmEnabled: boolean; masterVolume: number } => {
  if (typeof window === 'undefined') {
    return { soundEnabled: true, bgmEnabled: true, masterVolume: 0.75 };
  }
  try {
    const raw = window.localStorage.getItem('pokeidle_save');
    if (raw) {
      const parsed = JSON.parse(raw);
      const s = parsed?.settings;
      if (s && typeof s === 'object') {
        const sfxOn = s.soundEnabled !== false;
        const bgmOn = s.bgmEnabled !== undefined ? Boolean(s.bgmEnabled) : sfxOn;
        const vol = typeof s.masterVolume === 'number' ? Math.max(0, Math.min(1, s.masterVolume)) : 0.75;
        return { soundEnabled: sfxOn, bgmEnabled: bgmOn, masterVolume: vol };
      }
    }
  } catch {
    // ignore storage parse errors
  }
  return { soundEnabled: true, bgmEnabled: true, masterVolume: 0.75 };
};

const initialPrefs = loadPersistedAudioPrefs();

let audioCtx: AudioContext | null = null;
let masterGainNode: GainNode | null = null;
let sfxBusNode: GainNode | null = null;
let bgmBusNode: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

let soundEnabled: boolean = initialPrefs.soundEnabled;
let bgmEnabled: boolean = initialPrefs.bgmEnabled;
let masterVolume: number = initialPrefs.masterVolume;

let currentBgmTrack: BgmTrackId = 'pallet';
let bgmTimeoutId: ReturnType<typeof setTimeout> | null = null;
let bgmStep = 0;
let pendingSfxTimeouts: ReturnType<typeof setTimeout>[] = [];
let lastCombatSfxTimestamp = 0;

interface NoteStep {
  lead: number;
  harm?: number;
  bass: number;
  dur: number; // in seconds
  perc?: 'kick' | 'hat' | 'snare';
}

// Multi-channel chiptune sequences (Lead + Harmony + Bass + Subtle Rhythm)
const BGM_SEQUENCES: Record<BgmTrackId, NoteStep[]> = {
  // 1. Pallet Town: Warm, peaceful G-major nostalgia
  pallet: [
    { lead: 587.33, harm: 392.00, bass: 196.00, dur: 0.30 },
    { lead: 523.25, harm: 329.63, bass: 196.00, dur: 0.15 },
    { lead: 493.88, harm: 392.00, bass: 196.00, dur: 0.15 },
    { lead: 440.00, harm: 329.63, bass: 164.81, dur: 0.30 },
    { lead: 783.99, harm: 493.88, bass: 164.81, dur: 0.30 },
    { lead: 659.25, harm: 392.00, bass: 130.81, dur: 0.30 },
    { lead: 739.99, harm: 440.00, bass: 146.83, dur: 0.30 },
    { lead: 587.33, harm: 369.99, bass: 146.83, dur: 0.44 },
    { lead: 659.25, harm: 392.00, bass: 130.81, dur: 0.30 },
    { lead: 523.25, harm: 329.63, bass: 130.81, dur: 0.30 },
    { lead: 440.00, harm: 293.66, bass: 146.83, dur: 0.30 },
    { lead: 739.99, harm: 440.00, bass: 146.83, dur: 0.30 },
    { lead: 783.99, harm: 493.88, bass: 196.00, dur: 0.44 },
    { lead: 587.33, harm: 392.00, bass: 196.00, dur: 0.30 }
  ],

  // 2. Kanto Route 1 / Overworld: Upbeat, bouncy adventure march
  route: [
    { lead: 523.25, harm: 329.63, bass: 130.81, dur: 0.17, perc: 'kick' },
    { lead: 587.33, harm: 392.00, bass: 196.00, dur: 0.17, perc: 'hat' },
    { lead: 659.25, harm: 523.25, bass: 130.81, dur: 0.23, perc: 'snare' },
    { lead: 659.25, harm: 523.25, bass: 196.00, dur: 0.19, perc: 'hat' },
    { lead: 523.25, harm: 329.63, bass: 130.81, dur: 0.17, perc: 'kick' },
    { lead: 587.33, harm: 392.00, bass: 196.00, dur: 0.17, perc: 'hat' },
    { lead: 659.25, harm: 523.25, bass: 130.81, dur: 0.23, perc: 'snare' },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.23, perc: 'hat' },
    { lead: 880.00, harm: 523.25, bass: 174.61, dur: 0.23, perc: 'kick' },
    { lead: 783.99, harm: 523.25, bass: 130.81, dur: 0.21, perc: 'hat' },
    { lead: 659.25, harm: 392.00, bass: 196.00, dur: 0.21, perc: 'snare' },
    { lead: 587.33, harm: 349.23, bass: 146.83, dur: 0.19, perc: 'hat' },
    { lead: 698.46, harm: 440.00, bass: 196.00, dur: 0.19, perc: 'kick' },
    { lead: 659.25, harm: 392.00, bass: 146.83, dur: 0.19, perc: 'hat' },
    { lead: 587.33, harm: 392.00, bass: 196.00, dur: 0.19, perc: 'snare' },
    { lead: 523.25, harm: 329.63, bass: 130.81, dur: 0.28, perc: 'hat' }
  ],

  // 3. Viridian Forest & Caves: Mysterious E-minor arpeggios
  forest: [
    { lead: 329.63, harm: 246.94, bass: 164.81, dur: 0.22 },
    { lead: 392.00, harm: 293.66, bass: 164.81, dur: 0.22 },
    { lead: 493.88, harm: 329.63, bass: 164.81, dur: 0.22 },
    { lead: 659.25, harm: 493.88, bass: 123.47, dur: 0.30 },
    { lead: 622.25, harm: 466.16, bass: 123.47, dur: 0.24 },
    { lead: 493.88, harm: 369.99, bass: 123.47, dur: 0.24 },
    { lead: 523.25, harm: 392.00, bass: 130.81, dur: 0.28 },
    { lead: 440.00, harm: 329.63, bass: 110.00, dur: 0.28 },
    { lead: 392.00, harm: 293.66, bass: 123.47, dur: 0.24 },
    { lead: 369.99, harm: 246.94, bass: 123.47, dur: 0.24 },
    { lead: 329.63, harm: 246.94, bass: 164.81, dur: 0.34 }
  ],

  // 4. Lavender Town & Pokémon Tower: Iconic 4-note bell chime + warm sub-bass
  lavender: [
    { lead: 1046.50, harm: 523.25, bass: 164.81, dur: 0.36 },
    { lead: 1567.98, harm: 783.99, bass: 164.81, dur: 0.36 },
    { lead: 1975.53, harm: 987.77, bass: 146.83, dur: 0.36 },
    { lead: 1479.98, harm: 739.99, bass: 146.83, dur: 0.36 },
    { lead: 1046.50, harm: 659.25, bass: 130.81, dur: 0.36 },
    { lead: 1567.98, harm: 783.99, bass: 130.81, dur: 0.36 },
    { lead: 1975.53, harm: 987.77, bass: 123.47, dur: 0.36 },
    { lead: 1479.98, harm: 739.99, bass: 123.47, dur: 0.36 }
  ],

  // 5. Celadon City, Game Corner & Silph Co.
  celadon: [
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.16, perc: 'kick' },
    { lead: 830.61, harm: 554.37, bass: 246.94, dur: 0.16, perc: 'hat' },
    { lead: 987.77, harm: 659.25, bass: 164.81, dur: 0.19, perc: 'snare' },
    { lead: 1318.51, harm: 830.61, bass: 246.94, dur: 0.23, perc: 'hat' },
    { lead: 1108.73, harm: 739.99, bass: 220.00, dur: 0.17, perc: 'kick' },
    { lead: 987.77, harm: 659.25, bass: 164.81, dur: 0.17, perc: 'hat' },
    { lead: 830.61, harm: 554.37, bass: 185.00, dur: 0.19, perc: 'snare' },
    { lead: 739.99, harm: 493.88, bass: 246.94, dur: 0.23, perc: 'hat' },
    { lead: 830.61, harm: 554.37, bass: 164.81, dur: 0.17, perc: 'kick' },
    { lead: 987.77, harm: 659.25, bass: 246.94, dur: 0.17, perc: 'hat' },
    { lead: 830.61, harm: 554.37, bass: 164.81, dur: 0.17, perc: 'snare' },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.25, perc: 'hat' }
  ],

  // 6. Ocean Surf & Seafoam Islands: Flowing 3/4 maritime waltz
  surf: [
    { lead: 783.99, harm: 493.88, bass: 196.00, dur: 0.28 },
    { lead: 739.99, harm: 440.00, bass: 293.66, dur: 0.22 },
    { lead: 659.25, harm: 392.00, bass: 293.66, dur: 0.22 },
    { lead: 587.33, harm: 392.00, bass: 196.00, dur: 0.32 },
    { lead: 493.88, harm: 329.63, bass: 164.81, dur: 0.24 },
    { lead: 523.25, harm: 329.63, bass: 130.81, dur: 0.24 },
    { lead: 587.33, harm: 369.99, bass: 146.83, dur: 0.28 },
    { lead: 659.25, harm: 392.00, bass: 130.81, dur: 0.28 },
    { lead: 783.99, harm: 493.88, bass: 196.00, dur: 0.36 }
  ],

  // 7. Kanto Gym Leader Battle: Heroic battle theme
  gym: [
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.14, perc: 'kick' },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.14, perc: 'hat' },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.14, perc: 'snare' },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.17, perc: 'hat' },
    { lead: 987.77, harm: 739.99, bass: 246.94, dur: 0.19, perc: 'kick' },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.14, perc: 'hat' },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.14, perc: 'snare' },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.19, perc: 'hat' },
    { lead: 587.33, harm: 440.00, bass: 146.83, dur: 0.14, perc: 'kick' },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.14, perc: 'hat' },
    { lead: 739.99, harm: 554.37, bass: 185.00, dur: 0.17, perc: 'snare' },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.19, perc: 'hat' },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.17, perc: 'kick' },
    { lead: 987.77, harm: 739.99, bass: 246.94, dur: 0.19, perc: 'hat' },
    { lead: 1174.66, harm: 880.00, bass: 293.66, dur: 0.23, perc: 'snare' },
    { lead: 987.77, harm: 739.99, bass: 246.94, dur: 0.17, perc: 'hat' }
  ],

  // 8. Indigo Plateau & Victory Road (Champion Battle)
  indigo: [
    { lead: 880.00, harm: 587.33, bass: 146.83, dur: 0.14, perc: 'kick' },
    { lead: 880.00, harm: 587.33, bass: 293.66, dur: 0.14, perc: 'hat' },
    { lead: 932.33, harm: 622.25, bass: 155.56, dur: 0.15, perc: 'snare' },
    { lead: 880.00, harm: 587.33, bass: 146.83, dur: 0.15, perc: 'hat' },
    { lead: 783.99, harm: 523.25, bass: 130.81, dur: 0.15, perc: 'kick' },
    { lead: 698.46, harm: 466.16, bass: 116.54, dur: 0.15, perc: 'hat' },
    { lead: 659.25, harm: 440.00, bass: 110.00, dur: 0.19, perc: 'snare' },
    { lead: 783.99, harm: 523.25, bass: 130.81, dur: 0.15, perc: 'hat' },
    { lead: 880.00, harm: 587.33, bass: 146.83, dur: 0.15, perc: 'kick' },
    { lead: 1046.50, harm: 698.46, bass: 174.61, dur: 0.21, perc: 'snare' },
    { lead: 1174.66, harm: 783.99, bass: 196.00, dur: 0.23, perc: 'kick' },
    { lead: 1318.51, harm: 880.00, bass: 220.00, dur: 0.25, perc: 'hat' }
  ],

  // 9. Legendary Raid Theme (Mewtwo / Mew / Legendary Birds)
  raid: [
    { lead: 440.00, harm: 329.63, bass: 110.00, dur: 0.14, perc: 'kick' },
    { lead: 523.25, harm: 392.00, bass: 130.81, dur: 0.14, perc: 'hat' },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.14, perc: 'snare' },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.17, perc: 'hat' },
    { lead: 830.61, harm: 622.25, bass: 207.65, dur: 0.15, perc: 'kick' },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.17, perc: 'hat' },
    { lead: 1046.50, harm: 783.99, bass: 261.63, dur: 0.19, perc: 'snare' },
    { lead: 987.77, harm: 739.99, bass: 246.94, dur: 0.16, perc: 'hat' },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.16, perc: 'kick' },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.16, perc: 'hat' },
    { lead: 698.46, harm: 523.25, bass: 174.61, dur: 0.17, perc: 'snare' },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.21, perc: 'hat' }
  ],

  // 10. Iconic Pokémon Center Theme (Nurse Joy's Sanctuary)
  center: [
    { lead: 587.33, harm: 440.00, bass: 146.83, dur: 0.20 },
    { lead: 392.00, harm: 293.66, bass: 196.00, dur: 0.20 },
    { lead: 587.33, harm: 440.00, bass: 146.83, dur: 0.20 },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.27 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.25 },
    { lead: 739.99, harm: 554.37, bass: 185.00, dur: 0.19 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.19 },
    { lead: 523.25, harm: 392.00, bass: 130.81, dur: 0.35 },
    { lead: 523.25, harm: 392.00, bass: 130.81, dur: 0.20 },
    { lead: 440.00, harm: 329.63, bass: 220.00, dur: 0.20 },
    { lead: 523.25, harm: 392.00, bass: 130.81, dur: 0.20 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.27 },
    { lead: 739.99, harm: 554.37, bass: 185.00, dur: 0.25 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.19 },
    { lead: 587.33, harm: 440.00, bass: 146.83, dur: 0.19 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.35 }
  ],

  // 11. PokéMart / Shop Theme
  mart: [
    { lead: 659.25, harm: 523.25, bass: 130.81, dur: 0.18 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.18 },
    { lead: 1046.50, harm: 659.25, bass: 130.81, dur: 0.23 },
    { lead: 987.77, harm: 659.25, bass: 196.00, dur: 0.19 },
    { lead: 880.00, harm: 587.33, bass: 174.61, dur: 0.21 },
    { lead: 783.99, harm: 523.25, bass: 130.81, dur: 0.23 },
    { lead: 698.46, harm: 440.00, bass: 146.83, dur: 0.19 },
    { lead: 587.33, harm: 392.00, bass: 196.00, dur: 0.19 },
    { lead: 659.25, harm: 523.25, bass: 130.81, dur: 0.29 }
  ],
  wild_battle: [
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.13 },
    { lead: 698.46, harm: 523.25, bass: 164.81, dur: 0.13 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.13 },
    { lead: 739.99, harm: 554.37, bass: 185.00, dur: 0.13 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.13 },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.15 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.13 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.13 },
    { lead: 587.33, harm: 440.00, bass: 146.83, dur: 0.13 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.13 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.15 },
    { lead: 987.77, harm: 739.99, bass: 246.94, dur: 0.18 },
  ],
  trainer_battle: [
    { lead: 523.25, harm: 392.00, bass: 130.81, dur: 0.13 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.13 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.16 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.13 },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.15 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.13 },
    { lead: 698.46, harm: 523.25, bass: 174.61, dur: 0.13 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.13 },
    { lead: 587.33, harm: 440.00, bass: 146.83, dur: 0.15 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.13 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.13 },
    { lead: 1046.50, harm: 783.99, bass: 261.63, dur: 0.2 },
  ],
  boss_battle: [
    { lead: 440.00, harm: 329.63, bass: 110.00, dur: 0.12 },
    { lead: 523.25, harm: 392.00, bass: 130.81, dur: 0.12 },
    { lead: 587.33, harm: 440.00, bass: 146.83, dur: 0.12 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.14 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.12 },
    { lead: 739.99, harm: 554.37, bass: 185.00, dur: 0.12 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.12 },
    { lead: 880.00, harm: 659.25, bass: 220.00, dur: 0.16 },
    { lead: 830.61, harm: 622.25, bass: 207.65, dur: 0.12 },
    { lead: 783.99, harm: 587.33, bass: 196.00, dur: 0.12 },
    { lead: 659.25, harm: 493.88, bass: 164.81, dur: 0.12 },
    { lead: 987.77, harm: 739.99, bass: 246.94, dur: 0.18 },
  ]
};

function clearPendingSfxTimeouts() {
  if (pendingSfxTimeouts.length > 0) {
    for (const id of pendingSfxTimeouts) {
      clearTimeout(id);
    }
    pendingSfxTimeouts = [];
  }
}

function syncMixerGains() {
  if (!audioCtx || !masterGainNode || !sfxBusNode || !bgmBusNode) return;
  const now = audioCtx.currentTime;
  const effectiveMaster = (soundEnabled || bgmEnabled) ? masterVolume : 0;
  const effectiveSfx = soundEnabled ? 1.0 : 0.0;
  const effectiveBgm = (bgmEnabled && soundEnabled) ? 1.0 : 0.0;

  try {
    masterGainNode.gain.cancelScheduledValues(now);
    masterGainNode.gain.setValueAtTime(effectiveMaster, now);

    sfxBusNode.gain.cancelScheduledValues(now);
    sfxBusNode.gain.setValueAtTime(effectiveSfx, now);

    bgmBusNode.gain.cancelScheduledValues(now);
    bgmBusNode.gain.setValueAtTime(effectiveBgm, now);

    if (!soundEnabled && !bgmEnabled) {
      if (audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
    } else if (soundEnabled && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  } catch {
    // ignore Web Audio state transition errors
  }
}

const getAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  if (!soundEnabled && !bgmEnabled) return null;

  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return null;

    audioCtx = new AudioContextClass();

    // Build Studio Mixer Bus: [sfxBus, bgmBus] -> warmLowpassFilter -> softCompressor -> masterGain -> destination
    masterGainNode = audioCtx.createGain();
    sfxBusNode = audioCtx.createGain();
    bgmBusNode = audioCtx.createGain();

    const warmFilter = audioCtx.createBiquadFilter();
    warmFilter.type = 'lowpass';
    warmFilter.frequency.value = 4600;
    warmFilter.Q.value = 0.65;

    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.15;

    // Subtle Stereo Room Reverb Send (makes chiptune BGM & SFX warm, lush, and wide)
    const sampleRate = audioCtx.sampleRate || 44100;
    const reverbLen = Math.floor(sampleRate * 0.55);
    const impulse = audioCtx.createBuffer(2, reverbLen, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < reverbLen; i++) {
        const decay = Math.pow(1 - i / reverbLen, 2.8);
        data[i] = (Math.random() * 2 - 1) * decay * 0.35;
      }
    }
    const convolver = audioCtx.createConvolver();
    convolver.buffer = impulse;
    const reverbWet = audioCtx.createGain();
    reverbWet.gain.value = 0.14;

    sfxBusNode.connect(warmFilter);
    bgmBusNode.connect(warmFilter);
    warmFilter.connect(compressor);
    warmFilter.connect(convolver);
    convolver.connect(reverbWet);
    reverbWet.connect(compressor);
    compressor.connect(masterGainNode);
    masterGainNode.connect(audioCtx.destination);

    // Pre-generate 0.5s pink/white noise buffer for elemental textures (fire, water, wind, percussion)
    const length = Math.floor(sampleRate * 0.5);
    noiseBuffer = audioCtx.createBuffer(1, length, sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.0990460;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 0.1526913;
      output[i] = (b0 + b1 + b2 + white * 0.0362) * 0.25;
    }

    syncMixerGains();
  }

  if (audioCtx && audioCtx.state === 'suspended' && (soundEnabled || bgmEnabled)) {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
};

function connectWithOptionalPan(
  ctx: AudioContext,
  node: AudioNode,
  targetBus: GainNode,
  pan?: number
) {
  if (pan !== undefined && Math.abs(pan) > 0.02 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    node.connect(panner);
    panner.connect(targetBus);
  } else {
    node.connect(targetBus);
  }
}

/**
 * Helper to play a click-free ADSR-shaped tone on either sfxBus or bgmBus
 */
function playShapedTone(opts: {
  bus: 'sfx' | 'bgm';
  type: OscillatorType;
  freqStart: number;
  freqMid?: number;
  freqEnd?: number;
  startTime: number;
  duration: number;
  peakGain: number;
  detuneCents?: number;
  filterFreq?: number;
  pan?: number;
}) {
  if (opts.bus === 'sfx' && (!soundEnabled || masterVolume <= 0)) return;
  if (opts.bus === 'bgm' && (!bgmEnabled || !soundEnabled || masterVolume <= 0)) return;

  const ctx = getAudioContext();
  if (!ctx || !sfxBusNode || !bgmBusNode) return;

  try {
    const targetBus = opts.bus === 'bgm' ? bgmBusNode : sfxBusNode;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = opts.type;
    if (opts.detuneCents) {
      osc.detune.setValueAtTime(opts.detuneCents, opts.startTime);
    }

    osc.frequency.setValueAtTime(Math.max(24, opts.freqStart), opts.startTime);
    if (opts.freqMid !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(24, opts.freqMid),
        opts.startTime + opts.duration * 0.45
      );
    }
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(24, opts.freqEnd),
        opts.startTime + opts.duration
      );
    }

    // Smooth click-free attack & exponential release envelope
    const attackTime = Math.min(0.014, opts.duration * 0.18);
    gain.gain.setValueAtTime(0.0001, opts.startTime);
    gain.gain.linearRampToValueAtTime(opts.peakGain, opts.startTime + attackTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.filterFreq, opts.startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    connectWithOptionalPan(ctx, gain, targetBus, opts.pan);
    osc.start(opts.startTime);
    osc.stop(opts.startTime + opts.duration + 0.015);
  } catch {
    // ignore Web Audio scheduling errors
  }
}

/**
 * Helper to play a filtered noise burst (wind, fire roar, water splash, snare/hi-hat, rock impact)
 */
function playFilteredNoiseBurst(opts: {
  bus: 'sfx' | 'bgm';
  startTime: number;
  duration: number;
  peakGain: number;
  filterType: BiquadFilterType;
  freqStart: number;
  freqEnd?: number;
  q?: number;
  pan?: number;
}) {
  if (opts.bus === 'sfx' && (!soundEnabled || masterVolume <= 0)) return;
  if (opts.bus === 'bgm' && (!bgmEnabled || !soundEnabled || masterVolume <= 0)) return;

  const ctx = getAudioContext();
  if (!ctx || !noiseBuffer || !sfxBusNode || !bgmBusNode) return;

  try {
    const targetBus = opts.bus === 'bgm' ? bgmBusNode : sfxBusNode;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.Q.setValueAtTime(opts.q ?? 1.2, opts.startTime);
    filter.frequency.setValueAtTime(opts.freqStart, opts.startTime);
    if (opts.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, opts.freqEnd),
        opts.startTime + opts.duration
      );
    }

    const gain = ctx.createGain();
    const attack = Math.min(0.012, opts.duration * 0.2);
    gain.gain.setValueAtTime(0.0001, opts.startTime);
    gain.gain.linearRampToValueAtTime(opts.peakGain, opts.startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

    src.connect(filter);
    filter.connect(gain);
    connectWithOptionalPan(ctx, gain, targetBus, opts.pan);

    src.start(opts.startTime);
    src.stop(opts.startTime + opts.duration + 0.01);
  } catch {
    // ignore
  }
}

export const setSoundEnabled = (enabled: boolean) => {
  soundEnabled = Boolean(enabled);
  if (!soundEnabled) {
    clearPendingSfxTimeouts();
    stopBgmLoop();
  }
  syncMixerGains();
  if (soundEnabled && bgmEnabled && !bgmTimeoutId) {
    startBgmLoop();
  }
};

export const getSoundEnabled = () => soundEnabled;

export const setBgmEnabled = (enabled: boolean) => {
  bgmEnabled = Boolean(enabled);
  if (!bgmEnabled) {
    stopBgmLoop();
  }
  syncMixerGains();
  if (bgmEnabled && soundEnabled && !bgmTimeoutId) {
    startBgmLoop();
  }
};

export const getBgmEnabled = () => bgmEnabled;

export const setMasterVolume = (vol: number) => {
  masterVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.75));
  syncMixerGains();
};

export const getMasterVolume = () => masterVolume;

export const setBgmTrack = (track: BgmTrackId) => {
  if (currentBgmTrack !== track) {
    currentBgmTrack = track;
    bgmStep = 0;
    if (bgmEnabled && soundEnabled) {
      startBgmLoop();
    }
  }
};

export const getBgmTrack = (): BgmTrackId => currentBgmTrack;

export const getBgmTrackTitle = (track: BgmTrackId = currentBgmTrack): string => {
  return BGM_TRACK_NAMES[track] || BGM_TRACK_NAMES.route;
};

export const getRouteBgmTrack = (routeId: number, routeType?: string): BgmTrackId => {
  if (routeType === 'center') return 'center';
  if (routeType === 'mart') return 'mart';
  if (routeId === 1) return 'pallet';
  if (routeId === 14 || routeId === 26) return 'lavender';
  if ([3, 6, 11, 13, 21].includes(routeId)) return 'forest';
  if ([10, 15, 16, 18].includes(routeId)) return 'celadon';
  if ([23, 24, 25].includes(routeId)) return 'surf';
  if (routeId === 29 || routeId === 30) return 'indigo';
  if (routeType === 'raid' || routeId === 31 || routeId === 32) return 'raid';
  if (routeType === 'gym') return 'gym';
  return 'route';
};

export const getBgmTrackForRoute = getRouteBgmTrack;

export const syncBgmWithRoute = (routeId: number, routeType?: string, activeTab?: string, isHealing = false) => {
  if (isHealing || routeType === 'center') {
    setBgmTrack('center');
    return;
  }
  if (activeTab === 'SHOP' || routeType === 'mart') {
    setBgmTrack('mart');
    return;
  }
  if (activeTab === 'DAYCARE') {
    setBgmTrack('center');
    return;
  }
  setBgmTrack(getRouteBgmTrack(routeId, routeType));
};

function scheduleNextBgmStep() {
  if (!bgmEnabled || !soundEnabled || masterVolume <= 0) {
    bgmTimeoutId = null;
    return;
  }
  const seq = BGM_SEQUENCES[currentBgmTrack] || BGM_SEQUENCES.route;
  const stepNote = seq[bgmStep % seq.length];
  bgmStep = (bgmStep + 1) % seq.length;

  const ctx = getAudioContext();
  if (ctx && ctx.state === 'running' && bgmEnabled && soundEnabled) {
    const now = ctx.currentTime;
    const isSoftTrack =
      currentBgmTrack === 'center' ||
      currentBgmTrack === 'pallet' ||
      currentBgmTrack === 'surf';
    const isEerieTrack = currentBgmTrack === 'lavender';

    // Channel 1: Warm Lead Melody (with subtle chorus detune & lowpass filter)
    playShapedTone({
      bus: 'bgm',
      type: isEerieTrack ? 'sine' : isSoftTrack ? 'triangle' : 'square',
      freqStart: stepNote.lead,
      startTime: now,
      duration: stepNote.dur * 0.92,
      peakGain: isSoftTrack ? 0.034 : 0.022,
      filterFreq: isSoftTrack ? 3400 : 2400
    });

    // Subtle second detuned unison layer for lush GBA/N64 warmth
    playShapedTone({
      bus: 'bgm',
      type: 'triangle',
      freqStart: stepNote.lead,
      startTime: now,
      duration: stepNote.dur * 0.9,
      peakGain: 0.012,
      detuneCents: 6
    });

    // Channel 2: Harmony Counter-Melody
    if (stepNote.harm) {
      playShapedTone({
        bus: 'bgm',
        type: 'triangle',
        freqStart: stepNote.harm,
        startTime: now,
        duration: stepNote.dur * 0.88,
        peakGain: 0.016,
        filterFreq: 2600
      });
    }

    // Channel 3: Warm Triangle/Sine Sub-Bassline
    playShapedTone({
      bus: 'bgm',
      type: 'triangle',
      freqStart: stepNote.bass,
      startTime: now,
      duration: stepNote.dur * 1.02,
      peakGain: 0.032,
      filterFreq: 900
    });

    // Channel 4: Soft Chiptune Percussion on upbeat/battle tracks
    if (stepNote.perc === 'kick') {
      playShapedTone({
        bus: 'bgm',
        type: 'sine',
        freqStart: 120,
        freqEnd: 42,
        startTime: now,
        duration: 0.075,
        peakGain: 0.028
      });
    } else if (stepNote.perc === 'snare') {
      playFilteredNoiseBurst({
        bus: 'bgm',
        startTime: now,
        duration: 0.065,
        peakGain: 0.014,
        filterType: 'bandpass',
        freqStart: 1600,
        q: 1.0
      });
    } else if (stepNote.perc === 'hat') {
      playFilteredNoiseBurst({
        bus: 'bgm',
        startTime: now,
        duration: 0.035,
        peakGain: 0.008,
        filterType: 'highpass',
        freqStart: 4200,
        q: 0.8
      });
    }
  }

  bgmTimeoutId = setTimeout(scheduleNextBgmStep, Math.max(115, Math.round(stepNote.dur * 1000)));
}

function startBgmLoop() {
  stopBgmLoop();
  if (!bgmEnabled || !soundEnabled || masterVolume <= 0) return;
  scheduleNextBgmStep();
}

function stopBgmLoop() {
  if (bgmTimeoutId) {
    clearTimeout(bgmTimeoutId);
    bgmTimeoutId = null;
  }
}

export const playBeep = (freq: number, duration: number, type: OscillatorType = 'triangle', vol = 0.05) => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  playShapedTone({
    bus: 'sfx',
    type,
    freqStart: freq,
    startTime: ctx.currentTime,
    duration,
    peakGain: vol,
    filterFreq: 3200
  });
};

export const playButtonSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Soft, tactile console UI double-pip (GBA/Switch menu feel)
  playShapedTone({
    bus: 'sfx',
    type: 'sine',
    freqStart: 620,
    freqEnd: 880,
    startTime: now,
    duration: 0.048,
    peakGain: 0.045
  });

  if (bgmEnabled && soundEnabled && !bgmTimeoutId) {
    startBgmLoop();
  }
};

export const playUiClickSound = playButtonSound;

export const playBuySound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Classic PokéMart register chime (B5 -> E6 -> G#6)
  [987.77, 1318.51, 1661.22].forEach((freq, idx) => {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: freq,
      startTime: now + idx * 0.06,
      duration: idx === 2 ? 0.18 : 0.09,
      peakGain: 0.065
    });
  });
};

export const playShinySparkleSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Radiant 6-note crystalline star arpeggio
  const notes = [1046.5, 1318.51, 1567.98, 2093.0, 1567.98, 2637.02];
  notes.forEach((freq, i) => {
    playShapedTone({
      bus: 'sfx',
      type: 'sine',
      freqStart: freq,
      startTime: now + i * 0.065,
      duration: 0.22,
      peakGain: 0.075
    });
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: freq * 0.5,
      startTime: now + i * 0.065,
      duration: 0.2,
      peakGain: 0.035
    });
  });
};

export const playBallThrowSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  playShapedTone({
    bus: 'sfx',
    type: 'sine',
    freqStart: 280,
    freqMid: 680,
    freqEnd: 520,
    startTime: now,
    duration: 0.19,
    peakGain: 0.065
  });
  playFilteredNoiseBurst({
    bus: 'sfx',
    startTime: now,
    duration: 0.15,
    peakGain: 0.025,
    filterType: 'bandpass',
    freqStart: 800,
    freqEnd: 2200
  });
};

/**
 * Rich, Sculpted Elemental Move Sound Designer (Covers all 17 Pokémon types with warm synthesis & smart speed-throttling)
 */
export const playElementalMoveSound = (moveType: string, isSuperEffective = false, isCrit = false) => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (bgmEnabled && soundEnabled && !bgmTimeoutId) {
    startBgmLoop();
  }

  // Smart rapid-turn attenuation so 5x/10x auto-battle sounds smooth and never fatiguing
  const nowMs = performance.now();
  const deltaMs = nowMs - lastCombatSfxTimestamp;
  if (deltaMs < 130) return; // Prevent overlapping audio spam
  const speedGainScale = deltaMs < 550 ? 0.68 : 1.0;
  lastCombatSfxTimestamp = nowMs;

  const now = ctx.currentTime;
  const g = (base: number) => base * speedGainScale;

  switch (moveType) {
    case 'Fire': {
      // Warm flame whoosh + ember crackle
      playFilteredNoiseBurst({
        bus: 'sfx',
        startTime: now,
        duration: 0.24,
        peakGain: g(0.055),
        filterType: 'bandpass',
        freqStart: 380,
        freqEnd: 1450,
        q: 1.4
      });
      playShapedTone({
        bus: 'sfx',
        type: 'sawtooth',
        freqStart: 190,
        freqMid: 420,
        freqEnd: 130,
        startTime: now,
        duration: 0.24,
        peakGain: g(0.055),
        filterFreq: 1800
      });
      break;
    }

    case 'Water': {
      // Bubbly aqua cascade + soft splash
      [392.0, 523.25, 659.25, 587.33].forEach((freq, i) => {
        playShapedTone({
          bus: 'sfx',
          type: 'sine',
          freqStart: freq,
          freqEnd: freq * 1.18,
          startTime: now + i * 0.045,
          duration: 0.1,
          peakGain: g(0.06)
        });
      });
      playFilteredNoiseBurst({
        bus: 'sfx',
        startTime: now + 0.04,
        duration: 0.18,
        peakGain: g(0.03),
        filterType: 'bandpass',
        freqStart: 1200,
        freqEnd: 650,
        q: 1.1
      });
      break;
    }

    case 'Electric': {
      // Harmonic thunderbolt triad arpeggio
      [659.25, 987.77, 1318.51, 880.0].forEach((freq, i) => {
        playShapedTone({
          bus: 'sfx',
          type: 'triangle',
          freqStart: freq,
          startTime: now + i * 0.038,
          duration: 0.09,
          peakGain: g(0.065),
          filterFreq: 3200
        });
      });
      playFilteredNoiseBurst({
        bus: 'sfx',
        startTime: now + 0.08,
        duration: 0.12,
        peakGain: g(0.025),
        filterType: 'highpass',
        freqStart: 2500
      });
      break;
    }

    case 'Grass': {
      // Organic wooden marimba pluck + leaf breeze
      [392.0, 493.88, 587.33].forEach((freq, i) => {
        playShapedTone({
          bus: 'sfx',
          type: 'triangle',
          freqStart: freq,
          freqEnd: freq * 0.98,
          startTime: now + i * 0.05,
          duration: 0.13,
          peakGain: g(0.065)
        });
      });
      playFilteredNoiseBurst({
        bus: 'sfx',
        startTime: now,
        duration: 0.18,
        peakGain: g(0.025),
        filterType: 'bandpass',
        freqStart: 1800,
        freqEnd: 900
      });
      break;
    }

    case 'Ice': {
      // Crystalline frost bell triad
      [1046.5, 1318.51, 1567.98].forEach((freq, i) => {
        playShapedTone({
          bus: 'sfx',
          type: 'sine',
          freqStart: freq,
          startTime: now + i * 0.045,
          duration: 0.19,
          peakGain: g(0.058)
        });
      });
      break;
    }

    case 'Psychic':
    case 'Fairy': {
      // Ethereal harmonic shimmer chord
      playShapedTone({
        bus: 'sfx',
        type: 'sine',
        freqStart: 523.25,
        freqMid: 783.99,
        freqEnd: 659.25,
        startTime: now,
        duration: 0.25,
        peakGain: g(0.06)
      });
      playShapedTone({
        bus: 'sfx',
        type: 'triangle',
        freqStart: 783.99,
        freqMid: 1046.5,
        freqEnd: 987.77,
        startTime: now + 0.03,
        duration: 0.23,
        peakGain: g(0.04)
      });
      break;
    }

    case 'Ghost':
    case 'Dark': {
      // Deep phantom resonance swell
      playShapedTone({
        bus: 'sfx',
        type: 'triangle',
        freqStart: 293.66,
        freqMid: 233.08,
        freqEnd: 174.61,
        startTime: now,
        duration: 0.25,
        peakGain: g(0.065),
        filterFreq: 1400
      });
      playShapedTone({
        bus: 'sfx',
        type: 'sine',
        freqStart: 440.0,
        freqEnd: 311.13,
        startTime: now + 0.03,
        duration: 0.22,
        peakGain: g(0.04)
      });
      break;
    }

    case 'Dragon': {
      // Majestic draconic fifth roar
      playShapedTone({
        bus: 'sfx',
        type: 'sawtooth',
        freqStart: 220.0,
        freqMid: 329.63,
        freqEnd: 164.81,
        startTime: now,
        duration: 0.26,
        peakGain: g(0.055),
        filterFreq: 1900
      });
      playShapedTone({
        bus: 'sfx',
        type: 'triangle',
        freqStart: 329.63,
        freqEnd: 246.94,
        startTime: now + 0.02,
        duration: 0.25,
        peakGain: g(0.05)
      });
      break;
    }

    case 'Rock':
    case 'Ground':
    case 'Fighting': {
      // Deep seismic punch impact
      playShapedTone({
        bus: 'sfx',
        type: 'triangle',
        freqStart: 190,
        freqEnd: 52,
        startTime: now,
        duration: 0.19,
        peakGain: g(0.085),
        filterFreq: 900
      });
      playFilteredNoiseBurst({
        bus: 'sfx',
        startTime: now,
        duration: 0.14,
        peakGain: g(0.045),
        filterType: 'lowpass',
        freqStart: 750,
        freqEnd: 180
      });
      break;
    }

    case 'Steel': {
      // Resonant metallic anvil chime
      playShapedTone({
        bus: 'sfx',
        type: 'triangle',
        freqStart: 880,
        freqEnd: 860,
        startTime: now,
        duration: 0.2,
        peakGain: g(0.06)
      });
      playShapedTone({
        bus: 'sfx',
        type: 'sine',
        freqStart: 1396.91,
        startTime: now,
        duration: 0.16,
        peakGain: g(0.045)
      });
      break;
    }

    case 'Flying':
    case 'Bug':
    case 'Poison':
    default: {
      // Tactile aerodynamic slash + warm impact
      playFilteredNoiseBurst({
        bus: 'sfx',
        startTime: now,
        duration: 0.12,
        peakGain: g(0.032),
        filterType: 'bandpass',
        freqStart: 1400,
        freqEnd: 600
      });
      playHitSound(isSuperEffective, isCrit);
      return;
    }
  }

  if ((isCrit || isSuperEffective) && soundEnabled) {
    const tid = setTimeout(() => {
      if (soundEnabled) {
        playHitSound(isSuperEffective, isCrit);
      }
    }, 85);
    pendingSfxTimeouts.push(tid);
  }
};

export const playHitSound = (isSuperEffective = false, isCrit = false) => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (isCrit) {
    // Punchy low impact + high critical chime
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: 360,
      freqEnd: 75,
      startTime: now,
      duration: 0.16,
      peakGain: 0.08
    });
    playShapedTone({
      bus: 'sfx',
      type: 'sine',
      freqStart: 880,
      freqEnd: 1318.51,
      startTime: now + 0.04,
      duration: 0.14,
      peakGain: 0.065
    });
  } else if (isSuperEffective) {
    // Classic GBA Super Effective rising dual-tone
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: 440,
      freqEnd: 659.25,
      startTime: now,
      duration: 0.14,
      peakGain: 0.07
    });
  } else {
    // Soft low-end thump
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: 210,
      freqEnd: 78,
      startTime: now,
      duration: 0.11,
      peakGain: 0.065,
      filterFreq: 1100
    });
  }
};

export const playFaintSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Classic descending 3-step faint slide
  [349.23, 293.66, 220.0].forEach((freq, i) => {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: freq,
      freqEnd: freq * 0.78,
      startTime: now + i * 0.09,
      duration: 0.12,
      peakGain: 0.06,
      filterFreq: 1400
    });
  });
};

export const playCatchSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Iconic Victory Capture Fanfare (C5 - D5 - E5 - G5 - C6 with harmony)
  const notes = [
    { lead: 523.25, harm: 329.63, time: 0.0, dur: 0.11 },
    { lead: 587.33, harm: 369.99, time: 0.11, dur: 0.11 },
    { lead: 659.25, harm: 415.30, time: 0.22, dur: 0.12 },
    { lead: 783.99, harm: 493.88, time: 0.36, dur: 0.13 },
    { lead: 1046.50, harm: 659.25, time: 0.50, dur: 0.44 }
  ];

  notes.forEach((n) => {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: n.lead,
      startTime: now + n.time,
      duration: n.dur,
      peakGain: 0.08
    });
    playShapedTone({
      bus: 'sfx',
      type: 'sine',
      freqStart: n.harm,
      startTime: now + n.time,
      duration: n.dur,
      peakGain: 0.045
    });
  });
};

export const playBallOpenAbsorbSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  playShapedTone({
    bus: 'sfx',
    type: 'sine',
    freqStart: 880,
    freqMid: 440,
    freqEnd: 240,
    startTime: now,
    duration: 0.28,
    peakGain: 0.065
  });
};

export const playBallBounceSound = (bounceIdx = 1) => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const baseFreq = 180 + bounceIdx * 35;
  playShapedTone({
    bus: 'sfx',
    type: 'sine',
    freqStart: baseFreq,
    freqEnd: baseFreq * 1.45,
    startTime: now,
    duration: 0.075,
    peakGain: 0.065 / bounceIdx
  });
};

export const playBallWobbleSound = (shakeIdx = 1) => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const pitchBoost = (shakeIdx - 1) * 38;

  playShapedTone({
    bus: 'sfx',
    type: 'sine',
    freqStart: 290 + pitchBoost,
    freqEnd: 235 + pitchBoost,
    startTime: now,
    duration: 0.095,
    peakGain: 0.07
  });
  playShapedTone({
    bus: 'sfx',
    type: 'triangle',
    freqStart: 235 + pitchBoost,
    freqEnd: 395 + pitchBoost,
    startTime: now + 0.095,
    duration: 0.13,
    peakGain: 0.07
  });
};

export const playBallClickLockSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  playShapedTone({
    bus: 'sfx',
    type: 'triangle',
    freqStart: 1174.66,
    freqEnd: 1567.98,
    startTime: now,
    duration: 0.14,
    peakGain: 0.075
  });
};

export const playBallBreakFreeSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  playShapedTone({
    bus: 'sfx',
    type: 'sawtooth',
    freqStart: 180,
    freqMid: 520,
    freqEnd: 130,
    startTime: now,
    duration: 0.26,
    peakGain: 0.07,
    filterFreq: 1600
  });
};

export const playLevelUpSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: freq,
      startTime: now + i * 0.09,
      duration: i === 3 ? 0.38 : 0.12,
      peakGain: 0.08
    });
  });
};

export const playHealSound = (ballCount = 3) => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const count = Math.min(6, Math.max(1, ballCount));

  // Phase 1: Poké Balls placed onto Nurse Joy's Healing Pod
  for (let i = 0; i < count; i++) {
    const t = now + i * 0.1;
    playShapedTone({
      bus: 'sfx',
      type: 'sine',
      freqStart: 520 + i * 35,
      freqEnd: 740 + i * 35,
      startTime: t,
      duration: 0.075,
      peakGain: 0.065
    });
  }

  // Phase 2: Iconic 5-Note Pokémon Center Healing Fanfare: B5 - B5 - B5 - G#5 - E6
  const startMelody = now + count * 0.1 + 0.12;
  const melody = [
    { freq: 987.77, harm: 659.25, delay: 0.0, dur: 0.24 },
    { freq: 987.77, harm: 659.25, delay: 0.27, dur: 0.24 },
    { freq: 987.77, harm: 659.25, delay: 0.54, dur: 0.18 },
    { freq: 830.61, harm: 554.37, delay: 0.74, dur: 0.20 },
    { freq: 1318.51, harm: 987.77, delay: 0.96, dur: 0.60 }
  ];

  melody.forEach((note) => {
    const noteTime = startMelody + note.delay;
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: note.freq,
      startTime: noteTime,
      duration: note.dur,
      peakGain: 0.078
    });
    playShapedTone({
      bus: 'sfx',
      type: 'sine',
      freqStart: note.harm,
      startTime: noteTime,
      duration: note.dur,
      peakGain: 0.05
    });
  });
};

// Authentic PokéAPI Pokémon Cry Cache & Spatial Web Audio Player
const cryBufferCache = new Map<number, AudioBuffer | null>();
const cryInFlight = new Map<number, Promise<AudioBuffer | null>>();

async function fetchCryBuffer(ctx: AudioContext, pokemonId: number): Promise<AudioBuffer | null> {
  if (cryBufferCache.has(pokemonId)) {
    return cryBufferCache.get(pokemonId) || null;
  }
  const existing = cryInFlight.get(pokemonId);
  if (existing) return existing;

  const promise = (async () => {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
    const urls = [
      `${base}cries/${pokemonId}.ogg`,
      `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${pokemonId}.ogg`,
      `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/legacy/${pokemonId}.ogg`
    ];
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        cryBufferCache.set(pokemonId, decoded);
        return decoded;
      } catch {
        // try fallback URL
      }
    }
    cryBufferCache.set(pokemonId, null);
    return null;
  })();

  cryInFlight.set(pokemonId, promise);
  const result = await promise;
  cryInFlight.delete(pokemonId);
  return result;
}

// Track rapid cry playback so rapid grinding / reloads never overlap voices
let lastCryTimestamp = 0;

/**
 * Authentic Pokémon Cry Player (#1..151+)
 * Plays official PokéAPI .ogg cries through spatial stereo Web Audio,
 * gracefully falling back to deterministic multi-formant synth cries offline.
 */
export const playPokemonCry = (
  pokemonId: number,
  options?: { isEnemy?: boolean; isShiny?: boolean; isFaint?: boolean; pan?: number; volume?: number; pitch?: number; force?: boolean }
) => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx || !sfxBusNode) return;

  const nowMs = performance.now();
  if (!options?.force && !options?.isFaint && !options?.isShiny && nowMs - lastCryTimestamp < 320) {
    return;
  }
  lastCryTimestamp = nowMs;

  const id = Math.max(1, Math.floor(pokemonId || 1));
  const pan = options?.pan !== undefined ? options.pan : (options?.isEnemy ? 0.36 : -0.36);

  const playSynthFallback = () => {
    const now = ctx.currentTime;
    const hash1 = ((id * 2654435761) >>> 0) % 1000;
    const hash2 = ((id * 2246822519) >>> 0) % 1000;
    const basePitch = 210 + (hash1 / 1000) * 520;
    const modRatio = 0.72 + (hash2 / 1000) * 0.85;
    const waveTypes: OscillatorType[] = ['sawtooth', 'triangle', 'square'];
    const wave = waveTypes[id % waveTypes.length];

    if (options?.isFaint) {
      playShapedTone({
        bus: 'sfx',
        type: wave,
        freqStart: basePitch,
        freqMid: basePitch * 0.78,
        freqEnd: basePitch * 0.42,
        startTime: now,
        duration: 0.34,
        peakGain: 0.055,
        filterFreq: 1650,
        pan
      });
      return;
    }

    const dur1 = 0.11 + (hash1 % 5) * 0.015;
    playShapedTone({
      bus: 'sfx',
      type: wave,
      freqStart: basePitch,
      freqEnd: basePitch * (1 + (modRatio - 1) * 0.55),
      startTime: now,
      duration: dur1,
      peakGain: 0.052,
      filterFreq: 2400,
      pan
    });
  };

  void fetchCryBuffer(ctx, id).then((buffer) => {
    if (!soundEnabled || masterVolume <= 0 || !sfxBusNode) return;
    if (!buffer) {
      playSynthFallback();
      return;
    }
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = options?.pitch ?? (options?.isFaint ? 0.72 : 1.0);

      const gain = ctx.createGain();
      gain.gain.value = Math.min(0.42, Math.max(0.06, options?.volume ?? (options?.isFaint ? 0.18 : 0.24)));

      source.connect(gain);
      connectWithOptionalPan(ctx, gain, sfxBusNode, pan);
      source.start();
    } catch {
      playSynthFallback();
    }
  });

  if (options?.isShiny) {
    const now = ctx.currentTime;
    // Add sparkling high-pitched chime for wild Shiny spawns
    [1318.51, 1760.0, 2093.0].forEach((f, idx) => {
      playShapedTone({
        bus: 'sfx',
        type: 'sine',
        freqStart: f,
        startTime: now + 0.16 + idx * 0.055,
        duration: 0.22,
        peakGain: 0.055,
        pan
      });
    });
  }
};

/**
 * Tactile effectiveness hit feedback (0x Immune, <1x Resisted, 1x Normal, >=2x Super Effective, Crit)
 */
export const playMoveImpactFeedback = (
  effectiveness: number,
  isCrit = false,
  isEnemyTarget = true
) => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const pan = isEnemyTarget ? 0.36 : -0.36;
  const now = ctx.currentTime;

  if (effectiveness === 0) {
    // Hollow metallic deflect
    playShapedTone({
      bus: 'sfx',
      type: 'sine',
      freqStart: 320,
      freqEnd: 240,
      startTime: now,
      duration: 0.14,
      peakGain: 0.045,
      pan
    });
    return;
  }

  if (effectiveness < 1) {
    // Dull muffled thud
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: 155,
      freqEnd: 68,
      startTime: now,
      duration: 0.11,
      peakGain: 0.055,
      filterFreq: 750,
      pan
    });
    return;
  }

  if (isCrit) {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: 380,
      freqEnd: 82,
      startTime: now,
      duration: 0.16,
      peakGain: 0.075,
      pan
    });
    playShapedTone({
      bus: 'sfx',
      type: 'sine',
      freqStart: 987.77,
      freqEnd: 1480.0,
      startTime: now + 0.04,
      duration: 0.15,
      peakGain: 0.06,
      pan
    });
    return;
  }

  if (effectiveness >= 2) {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: 440,
      freqEnd: 740,
      startTime: now,
      duration: 0.15,
      peakGain: 0.068,
      pan
    });
  } else {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: 220,
      freqEnd: 85,
      startTime: now,
      duration: 0.11,
      peakGain: 0.058,
      filterFreq: 1100,
      pan
    });
  }
};

export const playBossEncounterAlert = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  [220, 311.13, 440, 622.25].forEach((freq, i) => {
    playShapedTone({
      bus: 'sfx',
      type: 'sawtooth',
      freqStart: freq,
      startTime: now + i * 0.07,
      duration: 0.16,
      peakGain: 0.055,
      filterFreq: 2100
    });
  });
};

export const playEvolutionFanfare = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1318.51];
  notes.forEach((freq, i) => {
    const isLast = i === notes.length - 1;
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: freq,
      startTime: now + i * 0.085,
      duration: isLast ? 0.55 : 0.13,
      peakGain: 0.075
    });
  });
};

export const playEggHatchSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Soft shell cracks followed by cheerful birth chime
  playFilteredNoiseBurst({
    bus: 'sfx',
    startTime: now,
    duration: 0.06,
    peakGain: 0.045,
    filterType: 'bandpass',
    freqStart: 1900
  });
  playFilteredNoiseBurst({
    bus: 'sfx',
    startTime: now + 0.14,
    duration: 0.07,
    peakGain: 0.05,
    filterType: 'bandpass',
    freqStart: 2300
  });
  [659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
    playShapedTone({
      bus: 'sfx',
      type: 'sine',
      freqStart: freq,
      startTime: now + 0.28 + idx * 0.075,
      duration: idx === 3 ? 0.42 : 0.14,
      peakGain: 0.072
    });
  });
};

export const playAbilityTriggerSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  [587.33, 880.0, 1174.66].forEach((freq, i) => {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: freq,
      startTime: now + i * 0.05,
      duration: 0.14,
      peakGain: 0.055,
      filterFreq: 3200
    });
  });
};

let lastFootstepAt = 0;

export const playFootstepSound = (
  surface: 'grass' | 'road' | 'wood' | 'stone' | 'water' = 'road'
) => {
  if (!soundEnabled || masterVolume <= 0) return;
  const nowMs = performance.now();
  if (nowMs - lastFootstepAt < 240) return;
  lastFootstepAt = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (surface === 'grass') {
    playFilteredNoiseBurst({
      bus: 'sfx',
      startTime: now,
      duration: 0.055,
      peakGain: 0.018,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 1400,
      q: 1.4
    });
  } else if (surface === 'wood') {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: 195 + Math.random() * 25,
      freqEnd: 95,
      startTime: now,
      duration: 0.055,
      peakGain: 0.026,
      filterFreq: 750
    });
  } else if (surface === 'water') {
    playFilteredNoiseBurst({
      bus: 'sfx',
      startTime: now,
      duration: 0.075,
      peakGain: 0.022,
      filterType: 'bandpass',
      freqStart: 1450,
      freqEnd: 780,
      q: 1.2
    });
  } else {
    playFilteredNoiseBurst({
      bus: 'sfx',
      startTime: now,
      duration: 0.04,
      peakGain: 0.015,
      filterType: 'lowpass',
      freqStart: surface === 'stone' ? 980 : 620,
      freqEnd: 280
    });
  }
};

export const playGrassRustleSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  playFilteredNoiseBurst({
    bus: 'sfx',
    startTime: now,
    duration: 0.13,
    peakGain: 0.036,
    filterType: 'bandpass',
    freqStart: 2600,
    freqEnd: 1200,
    q: 1.6
  });
  playFilteredNoiseBurst({
    bus: 'sfx',
    startTime: now + 0.06,
    duration: 0.1,
    peakGain: 0.026,
    filterType: 'bandpass',
    freqStart: 3100,
    freqEnd: 1700,
    q: 1.9
  });
};

export const playEncounterAlertSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Classic crisp "!" two-tone alert chime
  playShapedTone({
    bus: 'sfx',
    type: 'triangle',
    freqStart: 880,
    freqEnd: 1318.51,
    startTime: now,
    duration: 0.09,
    peakGain: 0.085,
    filterFreq: 3600
  });
  playShapedTone({
    bus: 'sfx',
    type: 'sine',
    freqStart: 1760,
    freqEnd: 1760,
    startTime: now + 0.08,
    duration: 0.19,
    peakGain: 0.075
  });
};

export const playItemPickupSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  [659.25, 880.0, 1318.51].forEach((freq, i) => {
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: freq,
      startTime: now + i * 0.065,
      duration: i === 2 ? 0.28 : 0.1,
      peakGain: 0.068,
      filterFreq: 3400
    });
  });
};

export const playBikeBellSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Classic double metallic bicycle ring: ring-ring!
  [0, 0.11].forEach((offset) => {
    playShapedTone({
      bus: 'sfx',
      type: 'sine',
      freqStart: 1975.53,
      startTime: now + offset,
      duration: 0.14,
      peakGain: 0.065
    });
    playShapedTone({
      bus: 'sfx',
      type: 'triangle',
      freqStart: 2960,
      startTime: now + offset,
      duration: 0.09,
      peakGain: 0.032
    });
  });
};

export const playDialogueBlipSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  playShapedTone({
    bus: 'sfx',
    type: 'triangle',
    freqStart: 740,
    freqEnd: 987.77,
    startTime: now,
    duration: 0.075,
    peakGain: 0.048,
    filterFreq: 2800
  });
};

export const playDoorSlideSound = () => {
  if (!soundEnabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Classic automatic glass sliding door whoosh + soft welcome chime
  playFilteredNoiseBurst({
    bus: 'sfx',
    startTime: now,
    duration: 0.16,
    peakGain: 0.032,
    filterType: 'bandpass',
    freqStart: 900,
    freqEnd: 2200,
    q: 1.5
  });
  playShapedTone({
    bus: 'sfx',
    type: 'sine',
    freqStart: 659.25,
    startTime: now + 0.06,
    duration: 0.12,
    peakGain: 0.045
  });
  playShapedTone({
    bus: 'sfx',
    type: 'sine',
    freqStart: 987.77,
    startTime: now + 0.14,
    duration: 0.18,
    peakGain: 0.048
  });
};

