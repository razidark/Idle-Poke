import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WeatherType, CameraPreset3D, ElementType, BallType, TimeOfDay } from '../types';
import { MoveVfxStyle } from '../data/moves';
import { loadPokemonGlbInstance, LoadedPokemonGlb } from '../utils/pokemonGlbLoader';
import {
  getRouteVisualTheme,
  getTimeAdjustedSky,
  FloorPatternType,
  HorizonFeatureType,
  PropStyle3D
} from '../data/routeThemes';

export type AnyCameraPreset3D = CameraPreset3D | 'standard' | 'wide' | 'dynamic';

export interface Pokemon3DOrientation {
  playerShowBack: boolean;
  enemyShowBack: boolean;
  playerFlipX: 1 | -1;
  enemyFlipX: 1 | -1;
}

interface BattleStage3DProps {
  routeNumber: number;
  routeType: string;
  weather: WeatherType;
  timeOfDay?: TimeOfDay;
  animState: 'idle' | 'attack' | 'hit' | 'catch';
  cameraPreset: AnyCameraPreset3D;
  isHealing?: boolean;
  partyCount?: number;
  attackPhase?: 'idle' | 'player' | 'enemy';
  attackType?: ElementType;
  attackMoveId?: string;
  attackVfxStyle?: MoveVfxStyle;
  playerElementType?: ElementType;
  enemyElementType?: ElementType;
  playerIsShiny?: boolean;
  enemyIsShiny?: boolean;
  isBossEncounter?: boolean;
  catchingPhase?: 'none' | 'throw' | 'shake' | 'caught' | 'escaped';
  ballType?: BallType;
  catchSuccess?: boolean;
  shakeCount?: number;
  orbitResetTick?: number;
  onOrbitActiveChange?: (isOrbited: boolean) => void;
  onOrientationChange?: (orientation: Pokemon3DOrientation) => void;
  use3DGlbModels?: boolean;
  playerPokemonId?: number;
  enemyPokemonId?: number;
  playerFainted?: boolean;
  enemyFainted?: boolean;
  hideEnemyForCatch?: boolean;
}

// Reusable module-scope math objects (Zero GC inside render loop)
const _projPlayer = new THREE.Vector3();
const _projEnemy = new THREE.Vector3();
const _worldPlayer = new THREE.Vector3(-3.4, 0.42, 2.6);
const _worldEnemy = new THREE.Vector3(3.4, 0.42, -2.2);
const _camLookTarget = new THREE.Vector3(0, 0.75, 0);
const _camLookCurrent = new THREE.Vector3(0, 0.75, 0);

// Normalized XZ facing vectors: Player faces Enemy, Enemy faces Player
const _pForwardXZ = new THREE.Vector2(_worldEnemy.x - _worldPlayer.x, _worldEnemy.z - _worldPlayer.z).normalize();
const _eForwardXZ = new THREE.Vector2(_worldPlayer.x - _worldEnemy.x, _worldPlayer.z - _worldEnemy.z).normalize();
const _camToPlayerXZ = new THREE.Vector2();
const _camToEnemyXZ = new THREE.Vector2();

function getElement3DColor(type?: ElementType): { primary: number; secondary: number } {
  switch (type) {
    case 'Fire':
      return { primary: 0xf97316, secondary: 0xfef08a };
    case 'Water':
      return { primary: 0x38bdf8, secondary: 0xbae6fd };
    case 'Electric':
      return { primary: 0xfacc15, secondary: 0x67e8f9 };
    case 'Grass':
      return { primary: 0x22c55e, secondary: 0xbef264 };
    case 'Ice':
      return { primary: 0x67e8f9, secondary: 0xe0f2fe };
    case 'Psychic':
      return { primary: 0xe879f9, secondary: 0xf0abfc };
    case 'Dragon':
      return { primary: 0x818cf8, secondary: 0xf43f5e };
    case 'Ghost':
      return { primary: 0xa855f7, secondary: 0x6366f1 };
    case 'Fighting':
      return { primary: 0xef4444, secondary: 0xfdba74 };
    case 'Poison':
      return { primary: 0xc084fc, secondary: 0x4ade80 };
    case 'Ground':
    case 'Rock':
      return { primary: 0xd97706, secondary: 0xfde68a };
    case 'Steel':
      return { primary: 0x94a3b8, secondary: 0xf8fafc };
    case 'Fairy':
      return { primary: 0xf472b6, secondary: 0xfbcfe8 };
    case 'Dark':
      return { primary: 0x334155, secondary: 0x9333ea };
    default:
      return { primary: 0xfef08a, secondary: 0x38bdf8 };
  }
}

interface BiomePalette {
  skyTop: number;
  skyHorizon: number;
  groundInner: number;
  groundOuter: number;
  ringColor: number;
  pedestalBase: number;
  pedestalGlow: number;
  ambientLight: number;
  sunLight: number;
  secondaryAccentHex: string;
  accentHex: string;
  isIndoor: boolean;
  horizonFeature: HorizonFeatureType;
  floorPattern: FloorPatternType;
  propStyle3D: PropStyle3D;
  propType: 'forest' | 'cave' | 'water' | 'gym' | 'volcano' | 'raid' | 'lavender' | 'city';
}

function getBiomePalette(
  routeNumber: number,
  routeType: string,
  weather: WeatherType,
  timeOfDay: TimeOfDay | string = 'day'
): BiomePalette {
  const theme = getRouteVisualTheme(routeNumber);
  const sky = getTimeAdjustedSky(theme, weather, timeOfDay);

  let propType: BiomePalette['propType'] = 'forest';
  if (routeNumber === 14) propType = 'lavender';
  else if (routeType === 'raid' || routeNumber === 31 || routeNumber === 32) propType = 'raid';
  else if (routeType === 'gym' || [4, 8, 12, 17, 19, 22, 27, 28, 30].includes(routeNumber)) propType = 'gym';
  else if ([6, 11, 13, 29].includes(routeNumber)) propType = 'cave';
  else if ([7, 10, 24, 25].includes(routeNumber)) propType = 'water';
  else if ([26, 27].includes(routeNumber)) propType = 'volcano';
  else if ([15, 16, 18, 23].includes(routeNumber)) propType = 'city';

  return {
    skyTop: sky.skyTop3D,
    skyHorizon: sky.skyHorizon3D,
    groundInner: theme.groundInner3D,
    groundOuter: theme.groundOuter3D,
    ringColor: theme.ringColor3D,
    pedestalBase: theme.pedestalBase3D,
    pedestalGlow: theme.pedestalGlow3D,
    ambientLight: sky.ambientLight3D,
    sunLight: sky.sunLight3D,
    secondaryAccentHex: theme.secondaryAccentHex,
    accentHex: theme.accentHex,
    isIndoor: theme.isIndoor,
    horizonFeature: theme.horizonFeature,
    floorPattern: theme.floorPattern,
    propStyle3D: theme.propStyle3D,
    propType
  };
}

/**
 * Generates a high-resolution Stadium Court CanvasTexture (512x512 with anisotropic mipmaps)
 * tailored uniquely to each of the 32 route floorPatterns.
 */
function createPixelCourtTexture(palette: BiomePalette, maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  const baseColor = new THREE.Color(palette.groundInner);
  const altColor = new THREE.Color(palette.groundOuter);
  const accentColor = new THREE.Color(palette.pedestalGlow);
  const highlightColor = baseColor.clone().lerp(new THREE.Color(0xffffff), 0.14);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  const cell = 64;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const patchHash = ((x * 7 + y * 13) >> 6) & 7;
      if (patchHash < 2) {
        ctx.fillStyle = `#${altColor.getHexString()}`;
        ctx.fillRect(x + 8, y + 8, 22, 18);
      } else {
        ctx.fillStyle = `#${highlightColor.getHexString()}`;
        ctx.fillRect(x, y, cell, 3);
      }

      // Subtle tile bevel seam
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);

      const hash = ((x / cell) * 37 + (y / cell) * 17) % 19;
      if (palette.floorPattern === 'hazard_grid' || palette.floorPattern === 'steel_grate') {
        if ((x / cell + y / cell) % 3 === 0) {
          ctx.fillStyle = palette.secondaryAccentHex;
          ctx.fillRect(x + 8, y + 48, 48, 6);
        }
      } else if (palette.floorPattern === 'magma_fissures' || palette.floorPattern === 'torch_pavement') {
        if (hash < 4) {
          ctx.fillStyle = '#f97316';
          ctx.fillRect(x + 8, y + 28, 40, 6);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(x + 16, y + 29, 20, 4);
        }
      } else if (palette.floorPattern === 'glacial_ice' || palette.floorPattern === 'pool_lanes' || palette.floorPattern === 'pelagic_waves') {
        if (hash < 5) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
          ctx.fillRect(x + 12, y + 24, 34, 4);
        }
      } else if (palette.floorPattern === 'mew_glyphs' || palette.floorPattern === 'moonstone_tile' || palette.floorPattern === 'elemental_runes') {
        if (hash < 3) {
          ctx.fillStyle = palette.accentHex;
          ctx.fillRect(x + 26, y + 16, 12, 32);
          ctx.fillRect(x + 16, y + 26, 32, 12);
        }
      } else if (palette.floorPattern === 'cyber_hex' || palette.floorPattern === 'neon_arcade' || palette.floorPattern === 'warp_tiles') {
        ctx.fillStyle = palette.accentHex;
        ctx.fillRect(x + 4, y + 4, 6, 6);
        if (hash === 0) ctx.fillRect(x + 24, y + 24, 16, 16);
      } else if (palette.floorPattern === 'meadow_flowers' || palette.floorPattern === 'floral_lawn' || palette.floorPattern === 'garden_rows') {
        if (hash < 4) {
          ctx.fillStyle = hash % 2 === 0 ? palette.secondaryAccentHex : '#4ade80';
          ctx.beginPath();
          ctx.arc(x + 26, y + 26, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (hash === 0 || hash === 3) {
        ctx.fillStyle = `#${accentColor.getHexString()}`;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(x + 22, y + 22, 16, 16);
        ctx.globalAlpha = 1;
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp Pixel-Art Hologram Texture (NearestFilter) for Pedestal Shields
 */
function createPixelHoloTexture(glowHex: number): THREE.CanvasTexture {
  const w = 64;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const col = new THREE.Color(glowHex);
  const hexStr = `#${col.getHexString()}`;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = hexStr;

  for (let x = 0; x < w; x += 8) {
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x, 2, 4, h - 4);
    ctx.globalAlpha = 0.92;
    ctx.fillRect(x + 1, h - 6, 2, 4);
    ctx.fillRect(x + 1, 2, 2, 4);
  }
  for (let y = 0; y < h; y += 4) {
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, y, w, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp Pixel-Art Broadcast Scoreboard Screen Texture (NearestFilter)
 * for the North & South Colosseum JumboTrons.
 */
function createPixelJumboScreenTexture(palette: BiomePalette): THREE.CanvasTexture {
  const w = 128;
  const h = 44;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const glowCol = new THREE.Color(palette.pedestalGlow);
  const glowHex = `#${glowCol.getHexString()}`;

  // Dark LED screen backing
  ctx.fillStyle = '#050814';
  ctx.fillRect(0, 0, w, h);

  // Outer pixel border
  ctx.fillStyle = glowHex;
  ctx.fillRect(0, 0, w, 2);
  ctx.fillRect(0, h - 2, w, 2);
  ctx.fillRect(0, 0, 2, h);
  ctx.fillRect(w - 2, 0, 2, h);

  // Left Player Side Status Bars (Cyan/Emerald)
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(6, 7, 42, 4);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(6, 14, 36, 5);
  ctx.fillStyle = '#facc15';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(6 + i * 6, 23, 4, 4);
  }
  // Equalizer bars
  for (let i = 0; i < 8; i++) {
    const bh = 3 + ((i * 5) % 8);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(6 + i * 5, 38 - bh, 3, bh);
  }

  // Right Opponent Side Status Bars (Amber/Rose)
  ctx.fillStyle = glowHex;
  ctx.fillRect(w - 48, 7, 42, 4);
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(w - 42, 14, 36, 5);
  ctx.fillStyle = '#fb923c';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(w - 40 + i * 6, 23, 4, 4);
  }
  for (let i = 0; i < 8; i++) {
    const bh = 3 + (((i + 3) * 5) % 8);
    ctx.fillStyle = glowHex;
    ctx.fillRect(w - 45 + i * 5, 38 - bh, 3, bh);
  }

  // Center Pixel PokéBall Emblem
  const cx = w / 2;
  const cy = h / 2;
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(cx - 10, cy - 10, 20, 9);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(cx - 10, cy + 1, 20, 9);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(cx - 10, cy - 1, 20, 2);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(cx - 3, cy - 3, 6, 6);


  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

export const BattleStage3D: React.FC<BattleStage3DProps> = ({
  routeNumber,
  routeType,
  weather,
  timeOfDay = 'day',
  animState,
  cameraPreset,
  isHealing = false,
  partyCount = 3,
  attackType = 'Normal',
  attackMoveId = '',
  attackVfxStyle = 'tackle',
  playerElementType = 'Normal',
  enemyElementType = 'Normal',
  playerIsShiny = false,
  enemyIsShiny = false,
  isBossEncounter = false,
  catchingPhase = 'none',
  ballType = 'pokeBall',
  shakeCount = 0,
  orbitResetTick = 0,
  onOrbitActiveChange,
  onOrientationChange,
  use3DGlbModels = false,
  playerPokemonId,
  enemyPokemonId,
  playerFainted = false,
  enemyFainted = false,
  hideEnemyForCatch = false
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [sceneReadyTick, setSceneReadyTick] = useState(0);
  const animStateRef = useRef(animState);
  const cameraPresetRef = useRef(cameraPreset);
  const isHealingRef = useRef(isHealing);
  const attackTypeRef = useRef<ElementType>(attackType);
  const attackMoveIdRef = useRef<string>(attackMoveId);
  const attackVfxStyleRef = useRef<MoveVfxStyle>(attackVfxStyle);
  const playerElemRef = useRef<ElementType>(playerElementType);
  const enemyElemRef = useRef<ElementType>(enemyElementType);
  const playerShinyRef = useRef<boolean>(playerIsShiny);
  const enemyShinyRef = useRef<boolean>(enemyIsShiny);
  const isBossRef = useRef<boolean>(isBossEncounter);
  const catchingPhaseRef = useRef(catchingPhase);
  const ballTypeRef = useRef<BallType>(ballType);
  const shakeCountRef = useRef<number>(shakeCount);
  const onOrbitActiveChangeRef = useRef(onOrbitActiveChange);
  const onOrientationChangeRef = useRef(onOrientationChange);
  const use3DGlbRef = useRef<boolean>(use3DGlbModels);
  const playerFaintedRef = useRef<boolean>(playerFainted);
  const enemyFaintedRef = useRef<boolean>(enemyFainted);
  const hideEnemyForCatchRef = useRef<boolean>(hideEnemyForCatch);
  const playerAnchorRef = useRef<THREE.Group | null>(null);
  const enemyAnchorRef = useRef<THREE.Group | null>(null);
  const playerGlbRef = useRef<LoadedPokemonGlb | null>(null);
  const enemyGlbRef = useRef<LoadedPokemonGlb | null>(null);
  const lastGlbAnimStateRef = useRef<string>('idle');
  const userOrbitRef = useRef({
    azimuth: 0,
    elevation: 0,
    zoom: 1,
    parallaxX: 0,
    parallaxY: 0,
    isDragging: false,
    lastX: 0,
    lastY: 0,
    active: false
  });
  const lastOrientationRef = useRef<Pokemon3DOrientation>({
    playerShowBack: true,
    enemyShowBack: false,
    playerFlipX: 1,
    enemyFlipX: 1
  });

  useEffect(() => {
    onOrbitActiveChangeRef.current = onOrbitActiveChange;
  }, [onOrbitActiveChange]);

  useEffect(() => {
    userOrbitRef.current.azimuth = 0;
    userOrbitRef.current.elevation = 0;
    userOrbitRef.current.zoom = 1;
    if (userOrbitRef.current.active) {
      userOrbitRef.current.active = false;
      onOrbitActiveChangeRef.current?.(false);
    }
  }, [orbitResetTick, cameraPreset]);

  useEffect(() => {
    animStateRef.current = animState;
  }, [animState]);

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
  }, [cameraPreset]);

  useEffect(() => {
    isHealingRef.current = isHealing;
  }, [isHealing]);

  useEffect(() => {
    attackTypeRef.current = attackType;
  }, [attackType]);

  useEffect(() => {
    attackMoveIdRef.current = attackMoveId;
  }, [attackMoveId]);

  useEffect(() => {
    attackVfxStyleRef.current = attackVfxStyle;
  }, [attackVfxStyle]);

  useEffect(() => {
    playerElemRef.current = playerElementType;
  }, [playerElementType]);

  useEffect(() => {
    enemyElemRef.current = enemyElementType;
  }, [enemyElementType]);

  useEffect(() => {
    playerShinyRef.current = playerIsShiny;
  }, [playerIsShiny]);

  useEffect(() => {
    enemyShinyRef.current = enemyIsShiny;
  }, [enemyIsShiny]);

  useEffect(() => {
    isBossRef.current = isBossEncounter;
  }, [isBossEncounter]);

  useEffect(() => {
    catchingPhaseRef.current = catchingPhase;
  }, [catchingPhase]);

  useEffect(() => {
    ballTypeRef.current = ballType;
  }, [ballType]);

  useEffect(() => {
    shakeCountRef.current = shakeCount;
  }, [shakeCount]);

  useEffect(() => {
    onOrientationChangeRef.current = onOrientationChange;
  }, [onOrientationChange]);

  useEffect(() => {
    use3DGlbRef.current = use3DGlbModels;
  }, [use3DGlbModels]);

  useEffect(() => {
    playerFaintedRef.current = playerFainted;
    if (playerFainted) {
      playerGlbRef.current?.playAction('faint');
    } else {
      playerGlbRef.current?.playAction('idle');
    }
  }, [playerFainted]);

  useEffect(() => {
    enemyFaintedRef.current = enemyFainted;
    if (enemyFainted) {
      enemyGlbRef.current?.playAction('faint');
    } else {
      enemyGlbRef.current?.playAction('idle');
    }
  }, [enemyFainted]);

  useEffect(() => {
    hideEnemyForCatchRef.current = hideEnemyForCatch;
  }, [hideEnemyForCatch]);

  // Dedicated 3D 2 Player GLB Loader (swaps Pokémon smoothly without resetting WebGL stadium)
  useEffect(() => {
    const anchor = playerAnchorRef.current;
    if (!anchor) return;

    let cancelled = false;
    const clearCurrent = () => {
      if (playerGlbRef.current) {
        anchor.remove(playerGlbRef.current.wrapper);
        playerGlbRef.current.dispose();
        playerGlbRef.current = null;
      }
    };

    if (!use3DGlbModels || !playerPokemonId) {
      clearCurrent();
      anchor.visible = false;
      return;
    }

    anchor.visible = true;
    loadPokemonGlbInstance(playerPokemonId, playerIsShiny, 2.05)
      .then((loaded) => {
        if (cancelled || playerAnchorRef.current !== anchor) {
          loaded.dispose();
          return;
        }
        clearCurrent();
        anchor.add(loaded.wrapper);
        playerGlbRef.current = loaded;
        if (playerFaintedRef.current) {
          loaded.playAction('faint');
        }
      })
      .catch(() => {
        // Keep pedestal clean if a model fails unexpectedly
      });

    return () => {
      cancelled = true;
      clearCurrent();
    };
  }, [use3DGlbModels, playerPokemonId, playerIsShiny, sceneReadyTick]);

  // Dedicated 3D 2 Enemy GLB Loader (swaps wild/boss Pokémon smoothly without resetting stadium)
  useEffect(() => {
    const anchor = enemyAnchorRef.current;
    if (!anchor) return;

    let cancelled = false;
    const clearCurrent = () => {
      if (enemyGlbRef.current) {
        anchor.remove(enemyGlbRef.current.wrapper);
        enemyGlbRef.current.dispose();
        enemyGlbRef.current = null;
      }
    };

    if (!use3DGlbModels || !enemyPokemonId) {
      clearCurrent();
      anchor.visible = false;
      return;
    }

    anchor.visible = true;
    const targetH = isBossEncounter ? 2.4 : 2.05;
    loadPokemonGlbInstance(enemyPokemonId, enemyIsShiny, targetH)
      .then((loaded) => {
        if (cancelled || enemyAnchorRef.current !== anchor) {
          loaded.dispose();
          return;
        }
        clearCurrent();
        anchor.add(loaded.wrapper);
        enemyGlbRef.current = loaded;
        if (enemyFaintedRef.current) {
          loaded.playAction('faint');
        }
      })
      .catch(() => {
        // Keep pedestal clean if a model fails unexpectedly
      });

    return () => {
      cancelled = true;
      clearCurrent();
    };
  }, [use3DGlbModels, enemyPokemonId, enemyIsShiny, isBossEncounter, sceneReadyTick]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const palette = getBiomePalette(routeNumber, routeType, weather, timeOfDay);

    // 1. Scene & Atmospheric Stadium Fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(palette.skyTop);
    scene.fog = new THREE.FogExp2(palette.skyHorizon, 0.018);

    // 2. Perspective Camera (Authentic Pokémon Stadium N64 Broadcast Angle)
    const width = container.clientWidth || 700;
    const height = container.clientHeight || 380;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);
    camera.position.set(0, 6.2, 13.8);
    camera.lookAt(0, 0.7, 0);

    // 3. WebGLRenderer — High-DPI Anti-Aliased HD Stadium Colosseum with Soft PCF Shadows
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.imageRendering = 'auto';

    // 4. PBR RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envMap = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envMap;
    pmremGenerator.dispose();
    roomEnv.dispose();

    // High-Resolution Procedural Stadium Textures
    const courtPixelTex = createPixelCourtTexture(palette, renderer.capabilities.getMaxAnisotropy());
    const contactShadowTex = createContactShadowTexture();
    const playerHoloTex = createPixelHoloTexture(0x38bdf8);
    const enemyHoloTex = createPixelHoloTexture(palette.pedestalGlow);
    const jumboScreenTex = createPixelJumboScreenTexture(palette);

    // 5. Balanced 3-Point Lighting Rig (true saturated Pokémon colors + real-time Day/Dawn/Dusk/Night mood)
    const isDayNow = timeOfDay === 'day';
    const isNightNow = timeOfDay === 'night';
    const hemiLight = new THREE.HemisphereLight(
      isNightNow ? 0x334155 : isDayNow ? 0xe0f2fe : palette.ambientLight,
      palette.groundOuter,
      isNightNow ? 0.5 : 0.58
    );
    hemiLight.position.set(0, 25, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(isNightNow ? 0x93c5fd : 0xfffbeb, isNightNow ? 0.9 : 1.22);
    dirLight.position.set(9, 18, 10);
    dirLight.castShadow = !isSoftwareGl;
    dirLight.shadow.mapSize.width = isSoftwareGl ? 1024 : 2048;
    dirLight.shadow.mapSize.height = isSoftwareGl ? 1024 : 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 45;
    const d = 14;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.02;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.32);
    rimLight.position.set(-11, 8, -12);
    scene.add(rimLight);

    // 6. HD Stadium Colosseum & Biome Architecture
    const stadiumGroup = new THREE.Group();
    scene.add(stadiumGroup);

    // Outer Ground Floor
    const outerFloorGeo = new THREE.CylinderGeometry(38, 38, 0.5, 64);
    const outerFloorMat = new THREE.MeshStandardMaterial({
      color: palette.groundOuter,
      roughness: 0.82,
      metalness: 0.12
    });
    const outerFloor = new THREE.Mesh(outerFloorGeo, outerFloorMat);
    outerFloor.position.y = -0.35;
    outerFloor.receiveShadow = true;
    stadiumGroup.add(outerFloor);

    // Main Battle Turf Disc with High-Res Biome Texture
    const innerCourtGeo = new THREE.CylinderGeometry(9.6, 10.1, 0.28, 64);
    const innerCourtMat = new THREE.MeshStandardMaterial({
      map: courtPixelTex,
      color: 0xffffff,
      roughness: palette.propType === 'water' ? 0.18 : 0.58,
      metalness: palette.propType === 'water' ? 0.55 : 0.18
    });
    const innerCourt = new THREE.Mesh(innerCourtGeo, innerCourtMat);
    innerCourt.position.y = -0.12;
    innerCourt.receiveShadow = true;
    stadiumGroup.add(innerCourt);

    // Metallic Beveled Stadium Curb Ring
    const curbRing = new THREE.Mesh(
      new THREE.TorusGeometry(9.75, 0.24, 16, 72),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.82,
        roughness: 0.22
      })
    );
    curbRing.rotation.x = Math.PI / 2;
    curbRing.position.y = 0.02;
    stadiumGroup.add(curbRing);

    // Concentric N64 Stadium Turf Mowing Rings & Energy Trim
    [7.2, 5.0].forEach((r, idx) => {
      const turfRing = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.85, r, 48),
        new THREE.MeshBasicMaterial({
          color: idx % 2 === 0 ? palette.groundOuter : palette.pedestalGlow,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: idx % 2 === 0 ? 0.32 : 0.18
        })
      );
      turfRing.rotation.x = -Math.PI / 2;
      turfRing.position.y = 0.022;
      stadiumGroup.add(turfRing);
    });

    // Crisp White N64 Stadium Court Boundary Ring
    const outerLineGeo = new THREE.RingGeometry(8.6, 8.85, 48);
    const courtLineMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92
    });
    const outerLine = new THREE.Mesh(outerLineGeo, courtLineMat);
    outerLine.rotation.x = -Math.PI / 2;
    outerLine.position.y = 0.028;
    stadiumGroup.add(outerLine);

    // Center PokéBall Ring (Iconic N64 Pokémon Stadium Center Court Marking)
    const centerRingGeo = new THREE.RingGeometry(2.35, 2.62, 36);
    const centerRingMat = new THREE.MeshBasicMaterial({
      color: palette.ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95
    });
    const centerRing = new THREE.Mesh(centerRingGeo, centerRingMat);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.03;
    stadiumGroup.add(centerRing);

    const centerButtonGeo = new THREE.RingGeometry(0.65, 0.92, 28);
    const centerButton = new THREE.Mesh(centerButtonGeo, courtLineMat);
    centerButton.rotation.x = -Math.PI / 2;
    centerButton.position.y = 0.032;
    stadiumGroup.add(centerButton);

    const midLineGeo = new THREE.PlaneGeometry(17.2, 0.22);
    const midLine = new THREE.Mesh(midLineGeo, courtLineMat);
    midLine.rotation.x = -Math.PI / 2;
    midLine.rotation.z = Math.PI / 5.5;
    midLine.position.y = 0.028;
    stadiumGroup.add(midLine);

    // 6B. 3D Celestial Sky Dome (Stars + Aurora Nebula + Moon/Sun + Horizon Mountains/Skyline)
    const skyBackdropGroup = new THREE.Group();
    stadiumGroup.add(skyBackdropGroup);

    let auroraRibbon: THREE.Mesh | null = null;
    if (
      timeOfDay === 'night' ||
      timeOfDay === 'dusk' ||
      palette.propType === 'raid' ||
      palette.propType === 'lavender' ||
      palette.propType === 'cave'
    ) {
      const starCount = 380;
      const starPos = new Float32Array(starCount * 3);
      const starCol = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = (i * 2.39996) % (Math.PI * 2);
        const phi = 0.12 + (((i * 17) % 100) / 100) * 1.15;
        const rad = 32 + (i % 5) * 1.8;
        starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * rad;
        starPos[i * 3 + 1] = Math.cos(phi) * rad + 2.5;
        starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * rad;
        const sc = new THREE.Color(
          i % 5 === 0 ? 0xfef08a : i % 4 === 0 ? 0x93c5fd : i % 3 === 0 ? 0xe879f9 : 0xffffff
        );
        starCol[i * 3] = sc.r;
        starCol[i * 3 + 1] = sc.g;
        starCol[i * 3 + 2] = sc.b;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
      const starMat = new THREE.PointsMaterial({
        size: 0.45,
        vertexColors: true,
        transparent: true,
        opacity: 0.95
      });
      skyBackdropGroup.add(new THREE.Points(starGeo, starMat));

      // Astral Aurora Ribbon in the Upper Sky Dome
      auroraRibbon = new THREE.Mesh(
        new THREE.CylinderGeometry(27, 29, 4.2, 36, 1, true),
        new THREE.MeshBasicMaterial({
          color: palette.propType === 'raid' ? 0xe879f9 : 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.12,
          depthWrite: false
        })
      );
      auroraRibbon.position.y = 14.5;
      skyBackdropGroup.add(auroraRibbon);
    }

    if (palette.propType !== 'cave') {
      const isNightBody =
        timeOfDay === 'night' || palette.propType === 'raid' || palette.propType === 'lavender';
      const celestialOrb = new THREE.Mesh(
        new THREE.OctahedronGeometry(isNightBody ? 2.2 : 2.6, 1),
        new THREE.MeshBasicMaterial({
          color: isNightBody ? 0xfef9c3 : timeOfDay === 'dusk' ? 0xf97316 : 0xfde047
        })
      );
      celestialOrb.position.set(-14, 15.5, -24);
      skyBackdropGroup.add(celestialOrb);

      const haloRing = new THREE.Mesh(
        new THREE.RingGeometry(2.7, 3.6, 24),
        new THREE.MeshBasicMaterial({
          color: isNightBody ? 0x93c5fd : 0xfef08a,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.35
        })
      );
      haloRing.position.copy(celestialOrb.position);
      haloRing.lookAt(0, 2, 0);
      skyBackdropGroup.add(haloRing);
    }

    // 360° Distant Mountain Range / City Skyline Silhouette Ring (r = 22..26)
    const horizonCount = 24;
    for (let i = 0; i < horizonCount; i++) {
      const ang = (i / horizonCount) * Math.PI * 2;
      const dist = 22.5 + (i % 3) * 1.6;
      const hx = Math.cos(ang) * dist;
      const hz = Math.sin(ang) * dist;

      if (palette.propType === 'city' || palette.propType === 'gym') {
        const bldgH = 4.8 + (i % 5) * 2.0;
        const bldgW = 2.2 + (i % 2) * 0.9;
        const bldg = new THREE.Mesh(
          new THREE.BoxGeometry(bldgW, bldgH, bldgW),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0x0f172a : 0x1e293b,
            roughness: 0.7,
            metalness: 0.4,
            flatShading: true
          })
        );
        bldg.position.set(hx, bldgH / 2 - 0.2, hz);
        bldg.lookAt(0, bldgH / 2, 0);
        skyBackdropGroup.add(bldg);

        const roofBeacon = new THREE.Mesh(
          new THREE.BoxGeometry(bldgW * 0.85, 0.24, 0.24),
          new THREE.MeshBasicMaterial({
            color: i % 3 === 0 ? palette.pedestalGlow : i % 3 === 1 ? 0xfef08a : 0x38bdf8
          })
        );
        roofBeacon.position.set(hx, bldgH - 0.1, hz);
        roofBeacon.lookAt(0, bldgH, 0);
        skyBackdropGroup.add(roofBeacon);
      } else {
        const peakH = 5.8 + (i % 4) * 2.7;
        const peakR = 3.3 + (i % 3) * 0.95;
        const mountainColor =
          palette.propType === 'volcano'
            ? 0x451a03
            : palette.propType === 'forest'
            ? 0x0f3f28
            : palette.propType === 'water'
            ? 0x0c4a6e
            : palette.propType === 'raid' || palette.propType === 'lavender'
            ? 0x2e1065
            : 0x1e293b;
        const peak = new THREE.Mesh(
          new THREE.ConeGeometry(peakR, peakH, 6),
          new THREE.MeshStandardMaterial({
            color: mountainColor,
            roughness: 0.9,
            metalness: 0.1,
            flatShading: true
          })
        );
        peak.position.set(hx, peakH / 2 - 0.4, hz);
        peak.rotation.y = (i * 0.7) % Math.PI;
        skyBackdropGroup.add(peak);

        if (i % 2 === 0) {
          const capColor =
            palette.propType === 'volcano'
              ? 0xf97316
              : palette.propType === 'raid'
              ? 0xe879f9
              : 0xe2e8f0;
          const snowCap = new THREE.Mesh(
            new THREE.ConeGeometry(peakR * 0.36, peakH * 0.32, 6),
            new THREE.MeshBasicMaterial({ color: capColor })
          );
          snowCap.position.set(hx, peakH * 0.82 - 0.35, hz);
          snowCap.rotation.y = peak.rotation.y;
          skyBackdropGroup.add(snowCap);
        }
      }
    }

    // 7. 360° Full-Perimeter Route-Unique Composite 3D Props (Strictly distinct across all 32 Kanto zones!)
    const propsGroup = new THREE.Group();
    stadiumGroup.add(propsGroup);

    const secondaryHexNum = new THREE.Color(palette.secondaryAccentHex).getHex();
    const accentHexNum = new THREE.Color(palette.accentHex).getHex();

    const buildRouteProp3D = (style: PropStyle3D, idx: number): THREE.Group => {
      const g = new THREE.Group();
      switch (style) {
        case 'oak_bushes': {
          const bush = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.85, 0),
            new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8, flatShading: true })
          );
          bush.position.y = 0.65;
          const blossom = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.24, 0),
            new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0xfacc15 : 0xf472b6 })
          );
          blossom.position.set(0.35, 1.25, 0.25);
          g.add(bush, blossom);
          break;
        }
        case 'pine_trees':
        case 'ancient_trees': {
          const isAncient = style === 'ancient_trees';
          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(isAncient ? 0.3 : 0.18, isAncient ? 0.44 : 0.28, isAncient ? 1.5 : 1.1, 6),
            new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9, flatShading: true })
          );
          trunk.position.y = isAncient ? 0.75 : 0.55;
          g.add(trunk);
          [0, 1, 2].forEach(layer => {
            const cone = new THREE.Mesh(
              new THREE.ConeGeometry((isAncient ? 1.2 : 1.0) - layer * 0.22, 1.25, 7),
              new THREE.MeshStandardMaterial({
                color: isAncient ? (layer % 2 === 0 ? 0x064e3b : 0x047857) : layer % 2 === 0 ? 0x15803d : 0x166534,
                roughness: 0.7,
                flatShading: true
              })
            );
            cone.position.y = (isAncient ? 1.55 : 1.2) + layer * 0.62;
            g.add(cone);
          });
          break;
        }
        case 'cherry_trees':
        case 'flower_hedges': {
          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.26, 1.1, 6),
            new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85, flatShading: true })
          );
          trunk.position.y = 0.55;
          const crown = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.95, 0),
            new THREE.MeshStandardMaterial({
              color: style === 'cherry_trees' ? 0xf472b6 : 0xec4899,
              roughness: 0.65,
              flatShading: true
            })
          );
          crown.position.y = 1.65;
          g.add(trunk, crown);
          break;
        }
        case 'savanna_palms': {
          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.24, 2.2, 6),
            new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85, flatShading: true })
          );
          trunk.position.y = 1.1;
          trunk.rotation.z = idx % 2 === 0 ? 0.12 : -0.12;
          const canopy = new THREE.Mesh(
            new THREE.CylinderGeometry(1.15, 0.2, 0.35, 6),
            new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.7, flatShading: true })
          );
          canopy.position.y = 2.3;
          g.add(trunk, canopy);
          break;
        }
        case 'boulders':
        case 'earth_mounds':
        case 'moon_craters': {
          const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.9, 0),
            new THREE.MeshStandardMaterial({
              color: style === 'earth_mounds' ? 0x92400e : style === 'moon_craters' ? 0x4338ca : 0x57534e,
              roughness: 0.9,
              flatShading: true
            })
          );
          rock.position.y = 0.55;
          rock.scale.set(1.15, style === 'moon_craters' ? 0.55 : 0.95, 1.0);
          g.add(rock);
          break;
        }
        case 'moonstone_crystals':
        case 'stalagmites':
        case 'ice_spires':
        case 'genetic_crystals': {
          const rockBase = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.75, 0),
            new THREE.MeshStandardMaterial({ color: palette.groundOuter, roughness: 0.85, flatShading: true })
          );
          rockBase.position.y = 0.32;
          const crystalMat = new THREE.MeshStandardMaterial({
            color: style === 'ice_spires' ? 0x67e8f9 : style === 'genetic_crystals' ? 0xe879f9 : palette.pedestalGlow,
            emissive: style === 'ice_spires' ? 0x0ea5e9 : palette.pedestalGlow,
            emissiveIntensity: 0.65,
            roughness: 0.15,
            metalness: 0.75,
            flatShading: true
          });
          const mainShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), crystalMat);
          mainShard.scale.set(0.75, 2.5, 0.75);
          mainShard.position.y = 1.3;
          const sideShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), crystalMat);
          sideShard.scale.set(0.65, 1.8, 0.65);
          sideShard.position.set(0.38, 0.85, 0.15);
          sideShard.rotation.z = -0.35;
          g.add(rockBase, mainShard, sideShard);
          break;
        }
        case 'bridge_lamps':
        case 'harbor_bollards':
        case 'coastal_pylons': {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6),
            new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35, flatShading: true })
          );
          post.position.y = 1.1;
          const beacon = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.35, 0),
            new THREE.MeshBasicMaterial({ color: secondaryHexNum })
          );
          beacon.position.y = 2.4;
          g.add(post, beacon);
          break;
        }
        case 'diving_pillars':
        case 'coral_spires': {
          const base = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.75, 0),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, flatShading: true })
          );
          base.position.y = 0.35;
          const spire = new THREE.Mesh(
            new THREE.ConeGeometry(0.42, 2.0, 5),
            new THREE.MeshStandardMaterial({
              color: idx % 2 === 0 ? accentHexNum : secondaryHexNum,
              emissive: accentHexNum,
              emissiveIntensity: 0.45,
              flatShading: true
            })
          );
          spire.position.y = 1.25;
          g.add(base, spire);
          break;
        }
        case 'tesla_coils':
        case 'turbine_towers':
        case 'silph_pylons': {
          const base = new THREE.Mesh(
            new THREE.BoxGeometry(0.95, 0.4, 0.95),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3, flatShading: true })
          );
          base.position.y = 0.2;
          const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.32, 2.2, 8),
            new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.25, flatShading: true })
          );
          shaft.position.y = 1.3;
          const coil = new THREE.Mesh(
            new THREE.TorusGeometry(0.55, 0.12, 6, 16),
            new THREE.MeshBasicMaterial({ color: accentHexNum })
          );
          coil.rotation.x = Math.PI / 2;
          coil.position.y = 2.3;
          g.add(base, shaft, coil);
          break;
        }
        case 'bamboo_torii': {
          const pL = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.16, 2.4, 6),
            new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, flatShading: true })
          );
          pL.position.set(-0.55, 1.2, 0);
          const pR = pL.clone();
          pR.position.x = 0.55;
          const topBar = new THREE.Mesh(
            new THREE.BoxGeometry(1.7, 0.24, 0.26),
            new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45, flatShading: true })
          );
          topBar.position.y = 2.4;
          g.add(pL, pR, topBar);
          break;
        }
        case 'lava_vents':
        case 'flame_braziers': {
          const cone = new THREE.Mesh(
            new THREE.CylinderGeometry(0.38, 0.85, 1.65, 6),
            new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.9, flatShading: true })
          );
          cone.position.y = 0.82;
          const flame = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.42, 0),
            new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0xf97316 : 0xfacc15 })
          );
          flame.position.y = 1.85;
          g.add(cone, flame);
          break;
        }
        default: {
          // soul_obelisks, city_monoliths, neon_totems, psychic_prisms, ruin_columns, rocket_monoliths, league_trophies, elemental_obelisks
          const base = new THREE.Mesh(
            new THREE.BoxGeometry(0.95, 0.4, 0.95),
            new THREE.MeshStandardMaterial({ color: palette.pedestalBase, metalness: 0.6, roughness: 0.35, flatShading: true })
          );
          base.position.y = 0.2;
          const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.36, 2.3, style === 'psychic_prisms' ? 3 : 6),
            new THREE.MeshStandardMaterial({ color: palette.groundInner, metalness: 0.45, roughness: 0.4, flatShading: true })
          );
          shaft.position.y = 1.35;
          const crown = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.36, 0),
            new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? accentHexNum : secondaryHexNum })
          );
          crown.position.y = 2.85;
          g.add(base, shaft, crown);
          break;
        }
      }
      return g;
    };

    const propCount = 12;
    for (let idx = 0; idx < propCount; idx++) {
      const ang = (idx / propCount) * Math.PI * 2 + 0.18;
      const r = 10.35 + (idx % 2) * 0.85;
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;

      const propMesh = buildRouteProp3D(palette.propStyle3D, idx);
      propMesh.position.set(px, 0, pz);
      propMesh.lookAt(0, 0.6, 0);
      propMesh.scale.setScalar(0.88 + (idx % 3) * 0.12);
      propsGroup.add(propMesh);
    }

    // 8. Tiered N64 Colosseum Grandstands, 360° Archway Columns & Spectator Crowd Lights
    // 8. Colosseum Bleachers, Crowd, Floodlights & JumboTrons (ONLY for Gyms, League & Raids — outdoor routes stay natural!)
    const isStadiumZone = routeType === 'gym' || routeType === 'raid' || routeNumber === 30;
    const spotlightCones: THREE.Mesh[] = [];
    const crowdMat = new THREE.PointsMaterial({
      size: 0.3,
      vertexColors: true,
      transparent: true,
      opacity: 0.85
    });

    if (isStadiumZone) {
    const tiers = [
      { rIn: 11.5, rOut: 13.0, y: 0.6, h: 1.2 },
      { rIn: 13.0, rOut: 14.8, y: 1.6, h: 1.4 },
      { rIn: 14.8, rOut: 16.8, y: 2.8, h: 1.6 }
    ];
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.6,
      metalness: 0.4,
      flatShading: true
    });

    tiers.forEach((t, tIdx) => {
      const standGeo = new THREE.CylinderGeometry(t.rOut, t.rIn, t.h, 36, 1, true);
      const standMesh = new THREE.Mesh(standGeo, standMat);
      standMesh.position.y = t.y;
      stadiumGroup.add(standMesh);

      const ledRing = new THREE.Mesh(
        new THREE.TorusGeometry(t.rIn + 0.1, 0.065, 8, 48),
        new THREE.MeshBasicMaterial({
          color: tIdx % 2 === 0 ? palette.pedestalGlow : palette.ringColor
        })
      );
      ledRing.rotation.x = Math.PI / 2;
      ledRing.position.y = t.y + t.h * 0.45;
      stadiumGroup.add(ledRing);
    });

    // 16 Colosseum Perimeter Archway Columns & Upper Crown Ring (Great 360° Camera Reference Landmarks!)
    const colosseumArchCount = 16;
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.6,
      flatShading: true
    });
    for (let i = 0; i < colosseumArchCount; i++) {
      const ang = (i / colosseumArchCount) * Math.PI * 2;
      const colMesh = new THREE.Mesh(new THREE.BoxGeometry(0.75, 5.2, 0.75), archMat);
      colMesh.position.set(Math.cos(ang) * 16.2, 2.6, Math.sin(ang) * 16.2);
      colMesh.lookAt(0, 2.6, 0);
      stadiumGroup.add(colMesh);

      const neonCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.25, 0.85),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? palette.pedestalGlow : palette.ringColor
        })
      );
      neonCap.position.set(Math.cos(ang) * 16.2, 5.25, Math.sin(ang) * 16.2);
      neonCap.lookAt(0, 5.25, 0);
      stadiumGroup.add(neonCap);
    }

    const upperCrownRing = new THREE.Mesh(
      new THREE.TorusGeometry(16.2, 0.22, 8, 48),
      archMat
    );
    upperCrownRing.rotation.x = Math.PI / 2;
    upperCrownRing.position.y = 5.35;
    stadiumGroup.add(upperCrownRing);

    const rimGeo = new THREE.TorusGeometry(13.2, 0.12, 12, 64);
    const rimMat = new THREE.MeshBasicMaterial({ color: palette.pedestalGlow });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 2.2;
    stadiumGroup.add(rimMesh);

    // Crowd Lights
    const crowdCount = 280;
    const crowdPositions = new Float32Array(crowdCount * 3);
    const crowdColors = new Float32Array(crowdCount * 3);
    for (let i = 0; i < crowdCount; i++) {
      const angle = (i / crowdCount) * Math.PI * 2 + (i % 7) * 0.1;
      const tierIdx = i % 3;
      const radius = 12.0 + tierIdx * 1.6 + (i % 3) * 0.35;
      crowdPositions[i * 3] = Math.cos(angle) * radius;
      crowdPositions[i * 3 + 1] = 1.0 + tierIdx * 1.1 + (i % 4) * 0.25;
      crowdPositions[i * 3 + 2] = Math.sin(angle) * radius;

      const c = new THREE.Color(
        i % 4 === 0 ? 0xfef08a : i % 4 === 1 ? 0x38bdf8 : i % 4 === 2 ? 0xf43f5e : 0xffffff
      );
      crowdColors[i * 3] = c.r;
      crowdColors[i * 3 + 1] = c.g;
      crowdColors[i * 3 + 2] = c.b;
    }
    const crowdGeo = new THREE.BufferGeometry();
    crowdGeo.setAttribute('position', new THREE.BufferAttribute(crowdPositions, 3));
    crowdGeo.setAttribute('color', new THREE.BufferAttribute(crowdColors, 3));
    const crowdMat = new THREE.PointsMaterial({
      size: 0.3,
      vertexColors: true,
      transparent: true,
      opacity: 0.9
    });
    const crowdPoints = new THREE.Points(crowdGeo, crowdMat);
    stadiumGroup.add(crowdPoints);

    // 9. 4 Iconic N64 Stadium Floodlight Towers + Volumetric Light Cones + Dual JumboTrons (North & South!)
    const towerAngles = [Math.PI * 0.22, Math.PI * 0.78, Math.PI * 1.22, Math.PI * 1.78];
    const spotlightCones: THREE.Mesh[] = [];
    towerAngles.forEach((ang) => {
      const towerGroup = new THREE.Group();
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.45, 9.8, 8),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          metalness: 0.7,
          roughness: 0.3,
          flatShading: true
        })
      );
      post.position.y = 4.6;
      towerGroup.add(post);

      const bank = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 1.2, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
      );
      bank.position.set(0, 9.5, 0);
      bank.lookAt(0, 0, 0);
      towerGroup.add(bank);

      // Volumetric Spotlight Cone Beam
      const beamCone = new THREE.Mesh(
        new THREE.ConeGeometry(3.2, 11.5, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfef9c3,
          transparent: true,
          opacity: 0.06,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      beamCone.position.set(0, 4.8, 0);
      beamCone.rotation.z = 0.45;
      towerGroup.add(beamCone);
      spotlightCones.push(beamCone);

      towerGroup.position.set(Math.cos(ang) * 14.8, 0, Math.sin(ang) * 14.8);
      stadiumGroup.add(towerGroup);
    });

    // Dual N64 JumboTron Scoreboards with Crisp Pixel-Art Broadcast Screen Texture
    [-13.8, 13.8].forEach((zPos) => {
      const jumboGroup = new THREE.Group();
      const jumboFrame = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 2.6, 0.4),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          metalness: 0.8,
          roughness: 0.2,
          flatShading: true
        })
      );
      const jumboScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(6.3, 2.18),
        new THREE.MeshBasicMaterial({
          map: jumboScreenTex,
          color: 0xffffff,
          side: THREE.DoubleSide
        })
      );
      jumboScreen.position.z = zPos < 0 ? 0.22 : -0.22;
      jumboGroup.add(jumboFrame, jumboScreen);
      jumboGroup.position.set(0, 6.2, zPos);
      stadiumGroup.add(jumboGroup);
    });
    } // end if (isStadiumZone)

    // 10. Player & Enemy 3D Holographic Battle Pedestals with Elemental Runes & Rising Crystal Motes
    function createBattlePedestal(
      x: number,
      z: number,
      radius: number,
      glowColor: number,
      holoTex: THREE.CanvasTexture
    ) {
      const group = new THREE.Group();
      group.position.set(x, 0, z);

      const baseMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius * 1.16, 0.4, 24),
        new THREE.MeshStandardMaterial({
          color: palette.pedestalBase,
          roughness: 0.28,
          metalness: 0.8,
          flatShading: true
        })
      );
      baseMesh.position.y = 0.2;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      group.add(baseMesh);

      const topMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 0.08, 24),
        new THREE.MeshStandardMaterial({
          map: courtPixelTex,
          color: 0xffffff,
          roughness: 0.38,
          metalness: 0.35,
          flatShading: true
        })
      );
      topMesh.position.y = 0.4;
      group.add(topMesh);

      const neonRingMat = new THREE.MeshBasicMaterial({ color: glowColor });
      const neonRing = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.96, 0.075, 8, 32),
        neonRingMat
      );
      neonRing.rotation.x = Math.PI / 2;
      neonRing.position.y = 0.41;
      group.add(neonRing);

      // Inner Rotating 3D Octagonal Elemental Rune Ring
      const innerRuneMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65
      });
      const innerRuneRing = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.52, radius * 0.72, 8),
        innerRuneMat
      );
      innerRuneRing.rotation.x = -Math.PI / 2;
      innerRuneRing.position.y = 0.445;
      group.add(innerRuneRing);

      // Counter-Rotating Outer Hexagram Energy Ring (Reacts to Elemental / Shiny / Boss Aura)
      const outerStarMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45
      });
      const outerStarRing = new THREE.Mesh(
        new THREE.RingGeometry(radius * 1.04, radius * 1.16, 6),
        outerStarMat
      );
      outerStarRing.rotation.x = -Math.PI / 2;
      outerStarRing.position.y = 0.08;
      group.add(outerStarRing);

      const holoCylinderMat = new THREE.MeshBasicMaterial({
        map: holoTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const holoCylinder = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.85, radius * 0.85, 0.78, 24, 1, true),
        holoCylinderMat
      );
      holoCylinder.position.y = 0.78;
      group.add(holoCylinder);

      // 4 Floating Orbiting Energy Pylons around each Pedestal
      const pylonOrbitGroup = new THREE.Group();
      const pylonMat = new THREE.MeshBasicMaterial({ color: glowColor });
      for (let i = 0; i < 4; i++) {
        const pAng = (i / 4) * Math.PI * 2;
        const pylon = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), pylonMat);
        pylon.scale.set(0.85, 1.65, 0.85);
        pylon.position.set(Math.cos(pAng) * (radius * 1.05), 0.62, Math.sin(pAng) * (radius * 1.05));
        pylonOrbitGroup.add(pylon);
      }
      group.add(pylonOrbitGroup);

      // 6 Rising Elemental Crystal Motes spiraling up around the Pokémon
      const motesGroup = new THREE.Group();
      const moteMeshes: THREE.Mesh[] = [];
      const moteMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: 0.85
      });
      for (let i = 0; i < 6; i++) {
        const mMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), moteMat);
        motesGroup.add(mMesh);
        moteMeshes.push(mMesh);
      }
      group.add(motesGroup);

      const ptLight = new THREE.PointLight(glowColor, 2.5, 9.5);
      ptLight.position.set(0, 1.25, 0);
      group.add(ptLight);

      // Soft contact shadow ring grounding the pedestal to the stadium turf
      const shadowDisc = new THREE.Mesh(
        new THREE.PlaneGeometry(radius * 2.9, radius * 2.9),
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false
        })
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.036;
      group.add(shadowDisc);

      return {
        group,
        radius,
        neonRing,
        neonRingMat,
        innerRuneRing,
        innerRuneMat,
        outerStarRing,
        outerStarMat,
        holoCylinder,
        holoCylinderMat,
        pylonOrbitGroup,
        pylonMat,
        moteMeshes,
        moteMat,
        ptLight
      };
    }

    const playerPedestal = createBattlePedestal(-3.4, 2.6, 2.15, 0x38bdf8, playerHoloTex);
    const enemyPedestal = createBattlePedestal(3.4, -2.2, 1.95, palette.pedestalGlow, enemyHoloTex);
    stadiumGroup.add(playerPedestal.group);
    stadiumGroup.add(enemyPedestal.group);

    // 10b. Real 3D GLB Pokémon Anchors (3D 2 Mode) — grounded flush on pedestals & facing each other
    const playerModelAnchor = new THREE.Group();
    playerModelAnchor.position.set(_worldPlayer.x, 0.42, _worldPlayer.z);
    playerModelAnchor.lookAt(_worldEnemy.x, 0.42, _worldEnemy.z);
    playerModelAnchor.visible = use3DGlbRef.current;
    stadiumGroup.add(playerModelAnchor);
    playerAnchorRef.current = playerModelAnchor;

    const enemyModelAnchor = new THREE.Group();
    enemyModelAnchor.position.set(_worldEnemy.x, 0.42, _worldEnemy.z);
    enemyModelAnchor.lookAt(_worldPlayer.x, 0.42, _worldPlayer.z);
    enemyModelAnchor.visible = use3DGlbRef.current;
    stadiumGroup.add(enemyModelAnchor);
    enemyAnchorRef.current = enemyModelAnchor;

    setSceneReadyTick((t) => t + 1);

    // 11. 3D Pokémon Center Healing Pod (Visible at Center Court when Healing!)
    const healingPodGroup = new THREE.Group();
    const podBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 2.0, 0.55, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.25,
        metalness: 0.5,
        flatShading: true
      })
    );
    podBase.position.y = 0.28;
    const podRedTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.09, 12, 32),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.3,
        metalness: 0.6,
        flatShading: true
      })
    );
    podRedTrim.rotation.x = Math.PI / 2;
    podRedTrim.position.y = 0.55;
    healingPodGroup.add(podBase, podRedTrim);

    const healingPokeballs: THREE.Mesh[] = [];
    const countBalls = Math.min(6, Math.max(1, partyCount));
    for (let i = 0; i < countBalls; i++) {
      const ang = (i / countBalls) * Math.PI * 2;
      const ballMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 1),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.8,
          roughness: 0.15,
          metalness: 0.7,
          flatShading: true
        })
      );
      ballMesh.position.set(Math.cos(ang) * 0.95, 0.75, Math.sin(ang) * 0.95);
      healingPodGroup.add(ballMesh);
      healingPokeballs.push(ballMesh);
    }
    const healRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.06, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 })
    );
    healRing.rotation.x = Math.PI / 2;
    healRing.position.y = 0.9;
    healingPodGroup.add(healRing);
    healingPodGroup.visible = false;
    stadiumGroup.add(healingPodGroup);

    // 12. 3D Move-Distinct Elemental Combat VFX (Stream Chain + Beam + Sky Bolt + X-Slash + Volley + Ice/Rock Spires + Shockwave)
    const combatFlashLight = new THREE.PointLight(0xfef08a, 0, 14);
    const attackFXGroup = new THREE.Group();
    const jetSegMatA = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });
    const jetSegMatB = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 });
    const jetSegMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const seg = new THREE.Mesh(
        new THREE.ConeGeometry(0.18 + i * 0.045, 0.55, 6),
        i % 2 === 0 ? jetSegMatA : jetSegMatB
      );
      seg.rotation.x = Math.PI / 2;
      attackFXGroup.add(seg);
      jetSegMeshes.push(seg);
    }
    const dashConeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, wireframe: true });
    const dashConeMesh = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 8, 1, true), dashConeMat);
    dashConeMesh.rotation.x = Math.PI / 2;
    attackFXGroup.add(dashConeMesh, combatFlashLight);
    attackFXGroup.visible = false;
    scene.add(attackFXGroup);

    // 3D Continuous Laser / Jet Beam Mesh (Hyper Beam, Solar Beam, Ice Beam, Hydro Pump, Water Gun)
    const laserBeamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85
    });
    const laserBeamGeo = new THREE.CylinderGeometry(0.26, 0.44, 8.6, 10);
    laserBeamGeo.rotateX(Math.PI / 2);
    const laserBeamMesh = new THREE.Mesh(laserBeamGeo, laserBeamMat);
    laserBeamMesh.position.set(0, 1.35, 0.2);
    laserBeamMesh.lookAt(_worldEnemy.x, 1.35, _worldEnemy.z);
    laserBeamMesh.visible = false;
    scene.add(laserBeamMesh);

    // 3D Close-Range X-Slash Planes
    const slashGroup = new THREE.Group();
    const slashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92
    });
    const slashPlaneA = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.12), slashMat);
    slashPlaneA.rotation.z = Math.PI / 4;
    const slashPlaneB = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.12), slashMat);
    slashPlaneB.rotation.z = -Math.PI / 4;
    slashGroup.add(slashPlaneA, slashPlaneB);
    slashGroup.visible = false;
    scene.add(slashGroup);

    // 3D Multi-Dart / Leaf / Boulder Volley Group
    const volleyMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    const volleyGroup = new THREE.Group();
    const volleyMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const dart = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), volleyMat);
      dart.scale.set(0.65, 0.45, 1.8);
      volleyGroup.add(dart);
      volleyMeshes.push(dart);
    }
    volleyGroup.visible = false;
    scene.add(volleyGroup);

    // 3D Erupting Spires Cage around Target (Ice Beam, Blizzard, Earthquake, Rock Slide, Outrage)
    const spireCageMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.85
    });
    const spireCageGroup = new THREE.Group();
    const spireMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 5), spireCageMat);
      spire.position.set(Math.cos(a) * 1.15, 0.9, Math.sin(a) * 1.15);
      spire.rotation.z = -Math.cos(a) * 0.25;
      spire.rotation.x = Math.sin(a) * 0.25;
      spireCageGroup.add(spire);
      spireMeshes.push(spire);
    }
    spireCageGroup.visible = false;
    scene.add(spireCageGroup);

    // 3D Target Impact Shockwave Rings + Vertical Energy / Sky Bolt Pillar
    const impactShockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85
    });
    const impactShockwave = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.05, 24),
      impactShockwaveMat
    );
    impactShockwave.rotation.x = -Math.PI / 2;
    impactShockwave.position.set(3.4, 0.48, -2.2);
    impactShockwave.visible = false;
    scene.add(impactShockwave);

    const impactPillarMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const impactPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 1.25, 5.2, 16, 1, true),
      impactPillarMat
    );
    impactPillar.position.set(3.4, 2.5, -2.2);
    impactPillar.visible = false;
    scene.add(impactPillar);

    const pokeball3D = new THREE.Group();
    const topHalfMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.2,
      metalness: 0.6,
      flatShading: true
    });
    const topHalf = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      topHalfMat
    );
    const bottomHalf = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.25,
        metalness: 0.4,
        flatShading: true
      })
    );
    const blackBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.375, 0.035, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x09090b })
    );
    blackBand.rotation.x = Math.PI / 2;
    const ballButtonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const ballButton = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 1), ballButtonMat);
    ballButton.position.set(0, 0, 0.37);
    pokeball3D.add(topHalf, bottomHalf, blackBand, ballButton);
    pokeball3D.visible = false;
    scene.add(pokeball3D);

    // 13. 3D Atmospheric Particles
    const particleCount = 150;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 1] = Math.random() * 10 + 0.3;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const particleMat = new THREE.PointsMaterial({
      color:
        weather === 'Rain' || weather === 'Thunderstorm'
          ? 0x7dd3fc
          : weather === 'Hail'
          ? 0xffffff
          : palette.pedestalGlow,
      size: weather === 'Rain' ? 0.14 : 0.19,
      transparent: true,
      opacity: 0.8
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // 14. Interactive Orbit, Parallax & Zoom Listeners on WebGL Canvas
    const domCanvas = renderer.domElement;
    domCanvas.style.touchAction = 'pan-y';
    let targetFov = 42;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      userOrbitRef.current.isDragging = true;
      userOrbitRef.current.lastX = e.clientX;
      userOrbitRef.current.lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = domCanvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        userOrbitRef.current.parallaxX = THREE.MathUtils.clamp(nx, -1, 1);
        userOrbitRef.current.parallaxY = THREE.MathUtils.clamp(ny, -1, 1);
      }

      if (!userOrbitRef.current.isDragging) return;
      const dx = e.clientX - userOrbitRef.current.lastX;
      const dy = e.clientY - userOrbitRef.current.lastY;
      userOrbitRef.current.lastX = e.clientX;
      userOrbitRef.current.lastY = e.clientY;

      userOrbitRef.current.azimuth = THREE.MathUtils.clamp(
        userOrbitRef.current.azimuth - dx * 0.0065,
        -Math.PI * 0.65,
        Math.PI * 0.65
      );
      userOrbitRef.current.elevation = THREE.MathUtils.clamp(
        userOrbitRef.current.elevation + dy * 0.015,
        -1.6,
        4.2
      );
      if (!userOrbitRef.current.active && (Math.abs(userOrbitRef.current.azimuth) > 0.03 || Math.abs(userOrbitRef.current.elevation) > 0.08)) {
        userOrbitRef.current.active = true;
        onOrbitActiveChangeRef.current?.(true);
      }
    };

    const onPointerUp = () => {
      userOrbitRef.current.isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      // Only intercept wheel zoom when cursor is inside 3D canvas; keep pinch/scroll smooth
      if (Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      userOrbitRef.current.zoom = THREE.MathUtils.clamp(
        userOrbitRef.current.zoom + e.deltaY * 0.00085,
        0.66,
        1.55
      );
      if (!userOrbitRef.current.active) {
        userOrbitRef.current.active = true;
        onOrbitActiveChangeRef.current?.(true);
      }
    };

    const onDoubleClick = () => {
      userOrbitRef.current.azimuth = 0;
      userOrbitRef.current.elevation = 0;
      userOrbitRef.current.zoom = 1;
      if (userOrbitRef.current.active) {
        userOrbitRef.current.active = false;
        onOrbitActiveChangeRef.current?.(false);
      }
    };

    domCanvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domCanvas.addEventListener('wheel', onWheel, { passive: false });
    domCanvas.addEventListener('dblclick', onDoubleClick);

    // 15. Animation Loop (With Software-WebGL Pacing, damp() Camera & 360° Orientation Tracking)
    const clock = new THREE.Clock();
    let frameId = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const animate = () => {
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      // Dynamic Elemental & Shiny / Boss Pedestal Aura Synchronization
      const pElemCol = getElement3DColor(playerElemRef.current);
      const eElemCol = getElement3DColor(enemyElemRef.current);
      const pGlow = playerShinyRef.current ? 0xfacc15 : pElemCol.primary;
      const eGlow = enemyShinyRef.current
        ? 0xfacc15
        : isBossRef.current
        ? 0xf43f5e
        : eElemCol.primary;

      playerPedestal.neonRingMat.color.setHex(pGlow);
      playerPedestal.innerRuneMat.color.setHex(pElemCol.secondary);
      playerPedestal.outerStarMat.color.setHex(pGlow);
      playerPedestal.pylonMat.color.setHex(pGlow);
      playerPedestal.moteMat.color.setHex(playerShinyRef.current ? 0xfef08a : pElemCol.secondary);
      playerPedestal.ptLight.color.setHex(pGlow);

      enemyPedestal.neonRingMat.color.setHex(eGlow);
      enemyPedestal.innerRuneMat.color.setHex(eElemCol.secondary);
      enemyPedestal.outerStarMat.color.setHex(eGlow);
      enemyPedestal.pylonMat.color.setHex(eGlow);
      enemyPedestal.moteMat.color.setHex(enemyShinyRef.current ? 0xfef08a : eElemCol.secondary);
      enemyPedestal.ptLight.color.setHex(eGlow);

      playerPedestal.neonRing.scale.setScalar(1 + Math.sin(elapsed * 3.5) * 0.035);
      enemyPedestal.neonRing.scale.setScalar(1 + Math.cos(elapsed * 3.5) * 0.035);
      playerPedestal.innerRuneRing.rotation.z = elapsed * 1.15;
      enemyPedestal.innerRuneRing.rotation.z = -elapsed * 1.15;
      playerPedestal.outerStarRing.rotation.z = -elapsed * 0.75;
      enemyPedestal.outerStarRing.rotation.z = elapsed * 0.75;
      playerPedestal.outerStarRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.05);
      enemyPedestal.outerStarRing.scale.setScalar(1 + Math.cos(elapsed * 4.2) * 0.05);

      playerPedestal.holoCylinder.rotation.y = elapsed * 0.85;
      enemyPedestal.holoCylinder.rotation.y = -elapsed * 0.85;
      playerPedestal.pylonOrbitGroup.rotation.y = -elapsed * 0.95;
      enemyPedestal.pylonOrbitGroup.rotation.y = elapsed * 0.95;
      playerPedestal.pylonOrbitGroup.position.y = Math.sin(elapsed * 3.0) * 0.08;
      enemyPedestal.pylonOrbitGroup.position.y = Math.cos(elapsed * 3.0) * 0.08;

      // Spiraling Elemental Crystal Motes around Player & Enemy Pedestals
      for (let i = 0; i < 6; i++) {
        const phaseP = (elapsed * 0.65 + i / 6) % 1;
        const angP = elapsed * 1.8 + (i * Math.PI) / 3;
        const radP = playerPedestal.radius * (0.78 + Math.sin(phaseP * Math.PI) * 0.18);
        playerPedestal.moteMeshes[i].position.set(
          Math.cos(angP) * radP,
          0.45 + phaseP * 2.1,
          Math.sin(angP) * radP
        );
        playerPedestal.moteMeshes[i].scale.setScalar(Math.sin(phaseP * Math.PI) * (playerShinyRef.current ? 1.45 : 1.0));

        const phaseE = (elapsed * 0.65 + (i + 3) / 6) % 1;
        const angE = -elapsed * 1.8 + (i * Math.PI) / 3;
        const radE = enemyPedestal.radius * (0.78 + Math.sin(phaseE * Math.PI) * 0.18);
        enemyPedestal.moteMeshes[i].position.set(
          Math.cos(angE) * radE,
          0.45 + phaseE * 2.1,
          Math.sin(angE) * radE
        );
        enemyPedestal.moteMeshes[i].scale.setScalar(
          Math.sin(phaseE * Math.PI) * (enemyShinyRef.current || isBossRef.current ? 1.45 : 1.0)
        );
      }

      if (auroraRibbon) {
        auroraRibbon.rotation.y = elapsed * 0.08;
        (auroraRibbon.material as THREE.MeshBasicMaterial).opacity = 0.09 + Math.sin(elapsed * 1.5) * 0.04;
      }

      for (let i = 0; i < spotlightCones.length; i++) {
        spotlightCones[i].rotation.x = Math.sin(elapsed * 0.9 + i * 1.5) * 0.14;
      }

      crowdMat.opacity = 0.75 + Math.sin(elapsed * 8) * 0.2;

      const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = posAttr.getY(i);
        let x = posAttr.getX(i);
        if (weather === 'Rain' || weather === 'Thunderstorm' || weather === 'Hail') {
          y -= (weather === 'Hail' ? 4.2 : 11.5) * delta;
          if (y < 0) y = 10;
        } else {
          y += 1.2 * delta;
          x += Math.sin(elapsed + i) * 0.35 * delta;
          if (y > 9) y = 0.3;
        }
        posAttr.setXY(i, x, y);
      }
      posAttr.needsUpdate = true;

      // 3D Pokémon Center Healing Pod Animation
      healingPodGroup.visible = Boolean(isHealingRef.current);
      if (isHealingRef.current) {
        healingPodGroup.rotation.y = elapsed * 1.4;
        healRing.position.y = 0.65 + Math.abs(Math.sin(elapsed * 4.5)) * 1.1;
        healRing.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.15);
      }

      // 3D Move-Distinct Bidirectional Elemental VFX Choreography
      const stateAnim = animStateRef.current;
      const elemColors = getElement3DColor(attackTypeRef.current);
      const vfxStyle = attackVfxStyleRef.current || 'tackle';

      if (stateAnim === 'attack' || stateAnim === 'hit') {
        const isPlayerAtk = stateAnim === 'attack';
        const atkX = isPlayerAtk ? -3.2 : 3.2;
        const atkZ = isPlayerAtk ? 2.4 : -2.0;
        const defX = isPlayerAtk ? 3.4 : -3.4;
        const defZ = isPlayerAtk ? -2.2 : 2.6;

        combatFlashLight.color.setHex(elemColors.primary);
        combatFlashLight.intensity = 6.5;

        const t = (elapsed * 2.6) % 1;
        const isBeam =
          vfxStyle === 'hyper_beam' ||
          vfxStyle === 'solar_beam' ||
          vfxStyle === 'ice_beam' ||
          vfxStyle === 'hydro_pump' ||
          vfxStyle === 'water_gun';
        const isJetStream =
          vfxStyle === 'flamethrower' ||
          vfxStyle === 'ember' ||
          vfxStyle === 'fire_blast' ||
          vfxStyle === 'flare_blitz' ||
          vfxStyle === 'vine_whip' ||
          vfxStyle === 'giga_drain' ||
          vfxStyle === 'outrage' ||
          vfxStyle === 'gust' ||
          vfxStyle === 'fairy_wind';
        const isSpires =
          vfxStyle === 'ice_beam' ||
          vfxStyle === 'blizzard' ||
          vfxStyle === 'earthquake' ||
          vfxStyle === 'dig' ||
          vfxStyle === 'rock_slide' ||
          vfxStyle === 'thunder' ||
          vfxStyle === 'thunderbolt' ||
          vfxStyle === 'thunder_shock';
        const isSlash =
          vfxStyle === 'slash' ||
          vfxStyle === 'karate_chop' ||
          vfxStyle === 'cross_chop' ||
          vfxStyle === 'x_scissor' ||
          vfxStyle === 'metal_claw' ||
          vfxStyle === 'dragon_claw' ||
          vfxStyle === 'iron_tail' ||
          vfxStyle === 'bite' ||
          vfxStyle === 'crunch';
        const isVolley =
          vfxStyle === 'pin_missile' ||
          vfxStyle === 'razor_leaf' ||
          vfxStyle === 'bubble_beam' ||
          vfxStyle === 'poison_sting' ||
          vfxStyle === 'rock_throw' ||
          vfxStyle === 'sludge_bomb' ||
          vfxStyle === 'wing_attack' ||
          vfxStyle === 'peck';
        const isDrain = vfxStyle === 'giga_drain' || vfxStyle === 'bug_bite';
        const isBuff = vfxStyle === 'buff_aura';
        const isDebuff = vfxStyle === 'debuff_pulse' || vfxStyle === 'psychic' || vfxStyle === 'confusion' || vfxStyle === 'hypnosis';

        // Reset visibility defaults each frame
        attackFXGroup.visible = false;
        laserBeamMesh.visible = false;
        slashGroup.visible = false;
        volleyGroup.visible = false;
        spireCageGroup.visible = false;

        if (isBuff) {
          impactShockwave.position.set(atkX, 0.48 + t * 1.4, atkZ);
          impactShockwaveMat.color.setHex(elemColors.primary);
          impactShockwave.visible = true;
          impactShockwave.scale.setScalar(1.3 + Math.sin(t * Math.PI) * 0.6);
          impactShockwaveMat.opacity = Math.max(0.2, 1 - t);
          impactPillar.position.set(atkX, 2.2, atkZ);
          impactPillarMat.color.setHex(elemColors.secondary);
          impactPillar.visible = true;
          impactPillar.scale.set(0.95, 1, 0.95);
          impactPillarMat.opacity = 0.5;
        } else if (isDebuff) {
          impactShockwave.position.set(defX, 1.6 - t * 1.1, defZ);
          impactShockwaveMat.color.setHex(elemColors.primary);
          impactShockwave.visible = true;
          impactShockwave.scale.setScalar(2.4 - t * 1.2);
          impactShockwaveMat.opacity = 0.85;
          impactPillar.visible = false;
        } else {
          if (isBeam) {
            laserBeamMesh.visible = true;
            laserBeamMat.color.setHex(elemColors.primary);
            const midX = (atkX + defX) * 0.5;
            const midZ = (atkZ + defZ) * 0.5;
            laserBeamMesh.position.set(midX, 1.35, midZ);
            laserBeamMesh.lookAt(defX, 1.35, defZ);
            const pulseScale = 0.72 + Math.sin(elapsed * 22) * 0.35;
            laserBeamMesh.scale.set(pulseScale, pulseScale, 1);
          }

          if (isSlash) {
            slashGroup.visible = true;
            slashMat.color.setHex(elemColors.primary);
            slashGroup.position.set(defX, 1.45, defZ);
            slashGroup.lookAt(camera.position);
            slashGroup.scale.setScalar(0.65 + t * 1.2);
            slashPlaneA.rotation.z = Math.PI / 4 + t * 0.4;
            slashPlaneB.rotation.z = -Math.PI / 4 - t * 0.4;
          }

          if (isVolley) {
            volleyGroup.visible = true;
            volleyMat.color.setHex(elemColors.primary);
            volleyMeshes.forEach((m, idx) => {
              const mt = (t + idx * 0.14) % 1;
              const spread = (idx - 2.5) * 0.42;
              m.position.set(
                THREE.MathUtils.lerp(atkX, defX, mt) + spread * 0.4,
                1.1 + Math.sin(mt * Math.PI) * 1.1 + (idx % 2) * 0.25,
                THREE.MathUtils.lerp(atkZ, defZ, mt) - spread * 0.35
              );
              m.lookAt(defX, 1.2, defZ);
              m.rotation.z = elapsed * 12 + idx;
            });
          }

          if (isSpires) {
            spireCageGroup.visible = true;
            spireCageMat.color.setHex(elemColors.primary);
            spireCageGroup.position.set(defX, 0.25, defZ);
            spireCageGroup.rotation.y = elapsed * (vfxStyle === 'blizzard' ? 4.5 : 0.8);
            const sGrow = Math.sin(Math.min(1, t * 1.35) * Math.PI);
            spireMeshes.forEach((sp, idx) => {
              sp.scale.set(1, Math.max(0.1, sGrow * (0.8 + (idx % 2) * 0.45)), 1);
            });
          }

          if (isJetStream || (!isBeam && !isSlash && !isVolley && !isSpires)) {
            const fromX = isDrain ? defX : atkX;
            const fromZ = isDrain ? defZ : atkZ;
            const toX = isDrain ? atkX : defX;
            const toZ = isDrain ? atkZ : defZ;

            attackFXGroup.visible = true;
            attackFXGroup.position.set(0, 0, 0);
            jetSegMatA.color.setHex(elemColors.primary);
            jetSegMatB.color.setHex(elemColors.secondary);
            dashConeMat.color.setHex(elemColors.secondary);

            const isStream = isJetStream;
            dashConeMesh.visible = !isStream;
            if (!isStream) {
              dashConeMesh.position.set(
                THREE.MathUtils.lerp(fromX, toX, t),
                1.35,
                THREE.MathUtils.lerp(fromZ, toZ, t)
              );
              dashConeMesh.lookAt(toX, 1.35, toZ);
              dashConeMesh.rotation.z = elapsed * 14;
            }

            jetSegMeshes.forEach((seg, i) => {
              seg.visible = isStream;
              if (!isStream) return;
              const frac = (i + 1) / jetSegMeshes.length;
              const wave = Math.sin(elapsed * 18 - i * 0.85) * (vfxStyle === 'vine_whip' ? 0.85 : 0.55);
              seg.position.set(
                THREE.MathUtils.lerp(fromX, toX, frac) + wave,
                1.25 + Math.cos(elapsed * 14 - i) * 0.28,
                THREE.MathUtils.lerp(fromZ, toZ, frac) - wave * 0.65
              );
              seg.lookAt(toX, 1.3, toZ);
              const pulse = 0.75 + Math.sin(elapsed * 20 + i) * 0.3;
              seg.scale.set(pulse, pulse, pulse);
            });
          }

          impactShockwave.position.set(defX, 0.48, defZ);
          impactShockwaveMat.color.setHex(elemColors.secondary);
          impactShockwave.visible = true;
          impactShockwave.scale.setScalar(0.9 + t * 2.4);
          impactShockwaveMat.opacity = Math.max(0.15, 1 - t);

          impactPillar.position.set(defX, 2.4, defZ);
          impactPillarMat.color.setHex(elemColors.primary);
          impactPillar.visible = isSpires || t > 0.45;
          impactPillar.rotation.y = elapsed * 8;
          impactPillar.scale.set(0.65 + t * 0.75, 1.1, 0.65 + t * 0.75);
          impactPillarMat.opacity = 0.55;
        }
      } else {
        attackFXGroup.visible = false;
        laserBeamMesh.visible = false;
        slashGroup.visible = false;
        volleyGroup.visible = false;
        spireCageGroup.visible = false;
        combatFlashLight.intensity = 0;
        impactShockwave.visible = false;
        impactPillar.visible = false;
      }

      const cPhase = catchingPhaseRef.current;
      if (stateAnim === 'catch' || cPhase !== 'none') {
        pokeball3D.visible = cPhase !== 'escaped';
        const bType = ballTypeRef.current;
        topHalfMat.color.setHex(
          bType === 'masterBall'
            ? 0x9333ea
            : bType === 'ultraBall'
            ? 0xfacc15
            : bType === 'greatBall'
            ? 0x2563eb
            : 0xef4444
        );

        if (cPhase === 'throw') {
          const t = Math.min(1, (elapsed * 2.4) % 1);
          pokeball3D.position.set(
            THREE.MathUtils.lerp(-3.0, 3.4, t),
            1.1 + Math.sin(t * Math.PI) * 2.8,
            THREE.MathUtils.lerp(2.4, -2.2, t)
          );
          pokeball3D.rotation.set(elapsed * 12, 0, elapsed * 8);
          ballButtonMat.color.setHex(0xffffff);
        } else if (cPhase === 'shake') {
          pokeball3D.position.set(3.4, 0.82, -2.2);
          pokeball3D.rotation.set(0, -0.4, Math.sin(elapsed * 14) * 0.38);
          ballButtonMat.color.setHex(Math.sin(elapsed * 16) > 0 ? 0xf43f5e : 0xffffff);
        } else if (cPhase === 'caught') {
          pokeball3D.position.set(3.4, 0.82, -2.2);
          pokeball3D.rotation.set(0, -0.4, 0);
          ballButtonMat.color.setHex(0xfacc15);
          impactShockwave.position.set(3.4, 0.48, -2.2);
          impactShockwaveMat.color.setHex(0xfacc15);
          impactShockwave.visible = true;
          const lockPulse = (elapsed * 2.5) % 1;
          impactShockwave.scale.setScalar(1 + lockPulse * 2.0);
          impactShockwaveMat.opacity = Math.max(0.15, 1 - lockPulse);
        } else {
          const t = (elapsed * 2.0) % 1;
          pokeball3D.position.set(
            THREE.MathUtils.lerp(-3.0, 3.4, t),
            1.1 + Math.sin(t * Math.PI) * 2.8,
            THREE.MathUtils.lerp(2.4, -2.2, t)
          );
          pokeball3D.rotation.set(elapsed * 12, 0, elapsed * 8);
        }
      } else {
        pokeball3D.visible = false;
      }

      // Multi-Camera Professional 3D Director Choreography + Frame-Rate Independent damp()
      const preset = cameraPresetRef.current;
      let targetX = Math.sin(elapsed * 0.42) * 0.75;
      let targetY = 6.0 + Math.sin(elapsed * 0.65) * 0.18;
      let targetZ = 13.4;
      let lookX = 0;
      let lookY = 0.75;
      let lookZ = 0;
      targetFov = 42;

      if (preset === 'shoulder') {
        targetX = -5.4 + Math.sin(elapsed * 0.45) * 0.35;
        targetY = 3.9 + Math.cos(elapsed * 0.5) * 0.12;
        targetZ = 7.2;
        lookX = 1.35;
        lookY = 0.95;
        lookZ = -0.95;
        targetFov = 44;
      } else if (preset === 'duel') {
        targetX = 2.6 + Math.sin(elapsed * 0.38) * 0.55;
        targetY = 3.25 + Math.cos(elapsed * 0.45) * 0.12;
        targetZ = 10.8;
        lookX = 0;
        lookY = 0.95;
        lookZ = 0.2;
        targetFov = 41;
      } else if (preset === 'drone') {
        const orbitAng = elapsed * 0.45;
        targetX = Math.sin(orbitAng) * 13.2;
        targetY = 5.8 + Math.sin(elapsed * 0.7) * 0.8;
        targetZ = Math.cos(orbitAng) * 13.2;
        lookX = 0;
        lookY = 0.85;
        lookZ = 0;
        targetFov = 44;
      } else if (preset === 'closeup_enemy') {
        targetX = 1.15 + Math.sin(elapsed * 0.5) * 0.55;
        targetY = 3.35;
        targetZ = 5.4;
        lookX = 2.85;
        lookY = 1.05;
        lookZ = -1.75;
        targetFov = 38;
      } else if (preset === 'aerial' || preset === 'wide') {
        targetX = Math.sin(elapsed * 0.32) * 1.5;
        targetY = preset === 'aerial' ? 11.8 : 7.8;
        targetZ = preset === 'aerial' ? 14.2 : 16.0;
        lookX = 0;
        lookY = 0.45;
        lookZ = 0;
        targetFov = 46;
      } else if (preset === 'cinematic' || preset === 'dynamic') {
        const phase = Math.floor(elapsed / 8.5) % 3;
        if (phase === 0) {
          targetX = -4.9 + Math.sin(elapsed * 0.5) * 0.45;
          targetY = 4.2;
          targetZ = 8.2;
          lookX = 1.0;
          lookY = 0.9;
          lookZ = -0.6;
        } else if (phase === 1) {
          const cutAng = elapsed * 0.42;
          targetX = Math.sin(cutAng) * 12.6;
          targetY = 5.4 + Math.cos(elapsed * 0.5) * 0.4;
          targetZ = Math.cos(cutAng) * 12.6;
          lookX = 0;
          lookY = 0.8;
          lookZ = 0;
        } else {
          targetX = 2.4 + Math.cos(elapsed * 0.45) * 0.8;
          targetY = 4.4;
          targetZ = 10.6;
          lookX = 0.2;
          lookY = 0.85;
          lookZ = -0.2;
        }
      }

      // Dynamic Combat Action Cuts + Tighter Action FOV
      if (isHealingRef.current) {
        targetX = Math.sin(elapsed * 0.8) * 2.2;
        targetY = 4.2;
        targetZ = 7.4;
        lookX = 0;
        lookY = 0.8;
        lookZ = 0;
        targetFov = 40;
      } else if (stateAnim === 'attack') {
        targetX += 1.1;
        targetY -= 0.45;
        targetZ -= 1.5;
        lookX = 1.6;
        lookY = 1.0;
        lookZ = -0.9;
        targetFov = 38.5;
      } else if (stateAnim === 'hit') {
        targetX += Math.sin(elapsed * 48) * 0.34;
        targetY += Math.cos(elapsed * 48) * 0.22;
        targetFov = 39.5;
      } else if (stateAnim === 'catch') {
        targetX = 1.65;
        targetY = 3.6;
        targetZ = 6.8;
        lookX = 3.0;
        lookY = 0.95;
        lookZ = -1.9;
        targetFov = 37.5;
      }

      // Apply Interactive Orbit Rotation, Zoom & Subtle Mouse Parallax around Look Target
      const orb = userOrbitRef.current;
      const dx = targetX - lookX;
      const dz = targetZ - lookZ;
      const cosA = Math.cos(orb.azimuth);
      const sinA = Math.sin(orb.azimuth);
      const rotX = (dx * cosA - dz * sinA) * orb.zoom + orb.parallaxX * 0.42;
      const rotZ = (dx * sinA + dz * cosA) * orb.zoom;
      targetX = lookX + rotX;
      targetZ = lookZ + rotZ;
      targetY = Math.max(1.8, (targetY + orb.elevation) * (0.65 + 0.35 * orb.zoom) - orb.parallaxY * 0.22);

      const aspectScale =
        camera.aspect < 1.5 ? Math.min(1.38, 1.48 / Math.max(0.85, camera.aspect)) : 1.0;
      targetZ *= aspectScale;
      targetY *= aspectScale > 1.0 ? 1 + (aspectScale - 1) * 0.45 : 1.0;

      const camLambda = orb.isDragging ? 14 : 6.2;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, camLambda, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, camLambda, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, camLambda, delta);

      const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 5.5, delta);
      if (Math.abs(nextFov - camera.fov) > 0.02) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      _camLookTarget.set(lookX, lookY, lookZ);
      _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, 7.0, delta);
      _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, 7.0, delta);
      _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, 7.0, delta);
      camera.lookAt(_camLookCurrent);
      camera.updateMatrixWorld();

      // Project 3D Player & Enemy Pedestals + Compute 360° 3D Pokémon Facing Orientation
      const hostEl = container.parentElement;
      if (hostEl) {
        _projPlayer.copy(_worldPlayer).project(camera);
        _projEnemy.copy(_worldEnemy).project(camera);

        const pScreenX = THREE.MathUtils.clamp((_projPlayer.x * 0.5 + 0.5) * 100, 14, 86);
        const pScreenY = THREE.MathUtils.clamp((-_projPlayer.y * 0.5 + 0.5) * 100, 22, 90);
        const eScreenX = THREE.MathUtils.clamp((_projEnemy.x * 0.5 + 0.5) * 100, 14, 86);
        const eScreenY = THREE.MathUtils.clamp((-_projEnemy.y * 0.5 + 0.5) * 100, 18, 88);

        const distPlayer = camera.position.distanceTo(_worldPlayer);
        const distEnemy = camera.position.distanceTo(_worldEnemy);

        const pScale = THREE.MathUtils.clamp(11.4 / Math.max(4.8, distPlayer), 0.72, 1.42);
        const eScale = THREE.MathUtils.clamp(12.2 / Math.max(4.8, distEnemy), 0.68, 1.45);

        _camToPlayerXZ.set(_worldPlayer.x - camera.position.x, _worldPlayer.z - camera.position.z).normalize();
        _camToEnemyXZ.set(_worldEnemy.x - camera.position.x, _worldEnemy.z - camera.position.z).normalize();

        const pDot = _pForwardXZ.x * _camToPlayerXZ.x + _pForwardXZ.y * _camToPlayerXZ.y;
        const eDot = _eForwardXZ.x * _camToEnemyXZ.x + _eForwardXZ.y * _camToEnemyXZ.y;

        const playerShowBack = pDot >= 0;
        const enemyShowBack = eDot > 0;

        const pCross = _pForwardXZ.x * _camToPlayerXZ.y - _pForwardXZ.y * _camToPlayerXZ.x;
        const eCross = _eForwardXZ.x * _camToEnemyXZ.y - _eForwardXZ.y * _camToEnemyXZ.x;

        const pRotY = THREE.MathUtils.clamp(pCross * 24, -24, 24);
        const eRotY = THREE.MathUtils.clamp(eCross * 24, -24, 24);

        const playerShouldFaceRight = eScreenX >= pScreenX;
        const playerFlipX: 1 | -1 = playerShowBack
          ? playerShouldFaceRight
            ? 1
            : -1
          : playerShouldFaceRight
          ? -1
          : 1;

        const enemyShouldFaceRight = pScreenX >= eScreenX;
        const enemyFlipX: 1 | -1 = enemyShowBack
          ? enemyShouldFaceRight
            ? 1
            : -1
          : enemyShouldFaceRight
          ? -1
          : 1;

        hostEl.style.setProperty('--p3d-x', `${pScreenX.toFixed(2)}%`);
        hostEl.style.setProperty('--p3d-y', `${pScreenY.toFixed(2)}%`);
        hostEl.style.setProperty('--p3d-scale', pScale.toFixed(3));
        hostEl.style.setProperty('--p3d-z', distPlayer < distEnemy ? '16' : '11');
        hostEl.style.setProperty('--p3d-flip-x', String(playerFlipX));
        hostEl.style.setProperty('--p3d-rot-y', `${pRotY.toFixed(1)}deg`);

        hostEl.style.setProperty('--e3d-x', `${eScreenX.toFixed(2)}%`);
        hostEl.style.setProperty('--e3d-y', `${eScreenY.toFixed(2)}%`);
        hostEl.style.setProperty('--e3d-scale', eScale.toFixed(3));
        hostEl.style.setProperty('--e3d-z', distEnemy < distPlayer ? '16' : '12');
        hostEl.style.setProperty('--e3d-flip-x', String(enemyFlipX));
        hostEl.style.setProperty('--e3d-rot-y', `${eRotY.toFixed(1)}deg`);

        const prev = lastOrientationRef.current;
        if (
          prev.playerShowBack !== playerShowBack ||
          prev.enemyShowBack !== enemyShowBack ||
          prev.playerFlipX !== playerFlipX ||
          prev.enemyFlipX !== enemyFlipX
        ) {
          const nextOrient: Pokemon3DOrientation = {
            playerShowBack,
            enemyShowBack,
            playerFlipX,
            enemyFlipX
          };
          lastOrientationRef.current = nextOrient;
          onOrientationChangeRef.current?.(nextOrient);
        }
      }

      // Animate Real 3D GLB Models (3D 2 Mode): skeletal mixers + procedural combat lunges & recoil
      if (use3DGlbRef.current) {
        if (lastGlbAnimStateRef.current !== stateAnim) {
          lastGlbAnimStateRef.current = stateAnim;
          if (stateAnim === 'attack') {
            playerGlbRef.current?.playAction('attack');
            enemyGlbRef.current?.playAction('hit');
          } else if (stateAnim === 'hit') {
            enemyGlbRef.current?.playAction('attack');
            playerGlbRef.current?.playAction('hit');
          } else if (stateAnim === 'idle') {
            if (!playerFaintedRef.current) playerGlbRef.current?.playAction('idle');
            if (!enemyFaintedRef.current) enemyGlbRef.current?.playAction('idle');
          }
        }

        playerGlbRef.current?.update(delta);
        enemyGlbRef.current?.update(delta);

        // Player 3D GLB procedural lunge / hit recoil / faint pose
        const pFainted = playerFaintedRef.current;
        const pLunge = stateAnim === 'attack' ? Math.sin(Math.min(1, elapsed * 5) * Math.PI) * 0.72 : 0;
        const pRecoil = stateAnim === 'hit' ? Math.sin(elapsed * 44) * 0.16 : 0;
        const pBob = pFainted ? -0.35 : Math.sin(elapsed * 2.6) * 0.045;
        playerModelAnchor.position.x = THREE.MathUtils.damp(
          playerModelAnchor.position.x,
          _worldPlayer.x + _pForwardXZ.x * pLunge + pRecoil,
          12,
          delta
        );
        playerModelAnchor.position.z = THREE.MathUtils.damp(
          playerModelAnchor.position.z,
          _worldPlayer.z + _pForwardXZ.y * pLunge,
          12,
          delta
        );
        playerModelAnchor.position.y = THREE.MathUtils.damp(
          playerModelAnchor.position.y,
          0.42 + pBob,
          10,
          delta
        );
        const pTargetScale = pFainted ? 0.01 : 1;
        const pNextScale = THREE.MathUtils.damp(playerModelAnchor.scale.x, pTargetScale, 8, delta);
        playerModelAnchor.scale.setScalar(pNextScale);

        // Enemy 3D GLB procedural lunge / hit recoil / catch absorb / faint pose
        const eHidden = hideEnemyForCatchRef.current;
        const eFainted = enemyFaintedRef.current;
        const eLunge = stateAnim === 'hit' ? Math.sin(Math.min(1, elapsed * 5) * Math.PI) * 0.72 : 0;
        const eRecoil = stateAnim === 'attack' ? Math.sin(elapsed * 44) * 0.16 : 0;
        const eBob = eFainted ? -0.35 : Math.sin(elapsed * 2.8 + 1.2) * 0.045;
        enemyModelAnchor.position.x = THREE.MathUtils.damp(
          enemyModelAnchor.position.x,
          _worldEnemy.x + _eForwardXZ.x * eLunge + eRecoil,
          12,
          delta
        );
        enemyModelAnchor.position.z = THREE.MathUtils.damp(
          enemyModelAnchor.position.z,
          _worldEnemy.z + _eForwardXZ.y * eLunge,
          12,
          delta
        );
        enemyModelAnchor.position.y = THREE.MathUtils.damp(
          enemyModelAnchor.position.y,
          0.42 + eBob,
          10,
          delta
        );
        const eTargetScale = eHidden || eFainted ? 0.01 : 1;
        const eNextScale = THREE.MathUtils.damp(enemyModelAnchor.scale.x, eTargetScale, 10, delta);
        enemyModelAnchor.scale.setScalar(eNextScale);
        enemyModelAnchor.visible = eNextScale > 0.025;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(animate);
      else frameId = requestAnimationFrame(animate);
    };

    animate();

    // 16. Responsive Resize Observer
    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth || 700;
      const newH = container.clientHeight || 380;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      domCanvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domCanvas.removeEventListener('wheel', onWheel);
      domCanvas.removeEventListener('dblclick', onDoubleClick);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });

      if (playerGlbRef.current) {
        playerModelAnchor.remove(playerGlbRef.current.wrapper);
        playerGlbRef.current.dispose();
        playerGlbRef.current = null;
      }
      if (enemyGlbRef.current) {
        enemyModelAnchor.remove(enemyGlbRef.current.wrapper);
        enemyGlbRef.current.dispose();
        enemyGlbRef.current = null;
      }
      if (playerAnchorRef.current === playerModelAnchor) playerAnchorRef.current = null;
      if (enemyAnchorRef.current === enemyModelAnchor) enemyAnchorRef.current = null;

      courtPixelTex.dispose();
      contactShadowTex.dispose();
      playerHoloTex.dispose();
      enemyHoloTex.dispose();
      jumboScreenTex.dispose();
      envMap.dispose();
      renderer.dispose();
    };
  }, [routeNumber, routeType, weather, timeOfDay, partyCount]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 w-full h-full z-0 pointer-events-auto cursor-grab active:cursor-grabbing select-none overflow-hidden"
      title="Arraste para girar a câmera 3D · Scroll para zoom · Duplo clique para resetar"
    />
  );
};
