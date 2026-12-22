import React, { useEffect, useRef, useState } from 'react';
import { WeatherType, TimeOfDay } from '../types';
import {
  getRouteVisualTheme,
  getTimeAdjustedSky,
  HorizonFeatureType,
  FloorPatternType,
  RouteVisualTheme
} from '../data/routeThemes';
import { playButtonSound, playLevelUpSound } from '../utils/audio';

export type Biome2DType =
  | 'forest'
  | 'cave'
  | 'water'
  | 'volcano'
  | 'lavender'
  | 'city'
  | 'gym'
  | 'raid';

export interface FieldForageReward {
  label: string;
  icon: string;
  pokeDollars: number;
  rareCandy: number;
  greatBall: number;
  healActivePct: number;
}

interface BattleStage2DProps {
  routeNumber: number;
  routeType: string;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  animState: 'idle' | 'attack' | 'hit' | 'catch';
  onCollectFieldHotspot?: (reward: FieldForageReward) => void;
}

export function getBiome2DType(routeNumber: number, routeType: string): Biome2DType {
  if (routeNumber === 14) return 'lavender';
  if (routeType === 'raid' || routeNumber === 31 || routeNumber === 32) return 'raid';
  if (routeType === 'gym' || [4, 8, 12, 17, 19, 22, 27, 28, 30].includes(routeNumber)) return 'gym';
  if ([6, 11, 13, 29].includes(routeNumber)) return 'cave';
  if ([7, 10, 24, 25].includes(routeNumber)) return 'water';
  if ([26, 27].includes(routeNumber)) return 'volcano';
  if ([15, 16, 18, 23].includes(routeNumber)) return 'city';
  return 'forest';
}

export const BattleStage2D: React.FC<BattleStage2DProps> = ({
  routeNumber,
  routeType,
  weather,
  timeOfDay,
  animState,
  onCollectFieldHotspot
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const theme = getRouteVisualTheme(routeNumber);
  const biome = getBiome2DType(routeNumber, routeType);

  // Interactive 2D Field Discovery Hotspot (Spawns periodically in 2D Mode for active exploration!)
  const [hotspot, setHotspot] = useState<{
    id: number;
    xPct: number;
    yPct: number;
  } | null>(() => ({
    id: 1,
    xPct: 48,
    yPct: 48
  }));

  const [popFeedback, setPopFeedback] = useState<{
    id: number;
    text: string;
    xPct: number;
    yPct: number;
  } | null>(null);

  // Tactile Retro Tap Ripple Feedback for Touchscreens / Mobile (Crisp pixel rings)
  const [tapRipples, setTapRipples] = useState<{ id: number; x: number; y: number }[]>([]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now() + Math.random();
    setTapRipples(prev => [...prev.slice(-3), { id, x, y }]);
    setTimeout(() => {
      setTapRipples(prev => prev.filter(r => r.id !== id));
    }, 450);
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setHotspot(prev => {
        if (prev) return prev;
        const safePositions = [
          { xPct: 46, yPct: 46 },
          { xPct: 52, yPct: 42 },
          { xPct: 42, yPct: 50 },
          { xPct: 54, yPct: 48 }
        ];
        const pick = safePositions[Math.floor(Math.random() * safePositions.length)];
        return {
          id: Date.now(),
          xPct: pick.xPct,
          yPct: pick.yPct
        };
      });
    }, 9500);
    return () => clearInterval(interval);
  }, [routeNumber]);

  const handleHotspotClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hotspot) return;

    const currentHotspot = hotspot;
    setHotspot(null);

    const roll = Math.random();
    const baseMoney = Math.max(120, routeNumber * 95);
    let reward: FieldForageReward;

    if (roll < 0.16) {
      reward = {
        label: `+1 Doce Raro & +₽${baseMoney}`,
        icon: '🍬',
        pokeDollars: baseMoney,
        rareCandy: 1,
        greatBall: 0,
        healActivePct: 15
      };
      playLevelUpSound();
    } else if (roll < 0.42) {
      reward = {
        label: `+1 Great Ball & +₽${baseMoney}`,
        icon: '🔵',
        pokeDollars: baseMoney,
        rareCandy: 0,
        greatBall: 1,
        healActivePct: 15
      };
      playButtonSound();
    } else {
      const bonusMoney = Math.round(baseMoney * 1.8);
      reward = {
        label: `+₽${bonusMoney.toLocaleString()} & +25% HP`,
        icon: '💰',
        pokeDollars: bonusMoney,
        rareCandy: 0,
        greatBall: 0,
        healActivePct: 25
      };
      playButtonSound();
    }

    setPopFeedback({
      id: Date.now(),
      text: `${reward.icon} ${reward.label}`,
      xPct: currentHotspot.xPct,
      yPct: currentHotspot.yPct
    });
    setTimeout(() => {
      setPopFeedback(null);
    }, 1400);

    onCollectFieldHotspot?.(reward);
  };

  // Crisp Low-Res Pixel-Art Canvas Renderer — Strictly unique per route 1..32
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const parent = canvas.parentElement;
    const clientW = parent?.clientWidth || 320;
    const clientH = parent?.clientHeight || 180;
    const isPortrait = clientH > clientW;

    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const W = isPortrait ? 240 : 320;
    const H = isPortrait ? 320 : 180;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = false;

    let frame = 0;
    let rafId = 0;

    const drawPixelRect = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
    };

    const drawHorizonFeature = (
      feature: HorizonFeatureType,
      routeTheme: RouteVisualTheme,
      horizonY: number,
      skyHeight: number,
      t: number
    ) => {
      const acc = routeTheme.accentHex;
      const sec = routeTheme.secondaryAccentHex;

      switch (feature) {
        case 'pallet_meadow': {
          // Iconic Oak Lab red-roof silhouette + rolling hills + white picket fence
          for (let h = 0; h < 6; h++) {
            const hx = h * 64 - 10;
            drawPixelRect(hx, horizonY - 12, 68, 12, '#15803d');
            drawPixelRect(hx + 8, horizonY - 16, 48, 4, '#16a34a');
          }
          // Lab building on left
          drawPixelRect(22, horizonY - 24, 34, 24, '#f1f5f9');
          drawPixelRect(18, horizonY - 30, 42, 7, '#dc2626');
          drawPixelRect(28, horizonY - 14, 7, 14, '#78350f');
          drawPixelRect(40, horizonY - 18, 10, 6, '#38bdf8');
          // White fence along horizon
          for (let fx = 0; fx < W; fx += 10) {
            drawPixelRect(fx, horizonY - 6, 3, 6, '#e2e8f0');
            drawPixelRect(fx, horizonY - 4, 10, 2, '#cbd5e1');
          }
          break;
        }
        case 'viridian_gates': {
          // Trainer academy archways & crimson Pokemon Center spire
          drawPixelRect(0, horizonY - 10, W, 10, '#1e293b');
          drawPixelRect(W * 0.12, horizonY - 34, 46, 34, '#e2e8f0');
          drawPixelRect(W * 0.12 - 3, horizonY - 38, 52, 6, '#ef4444');
          drawPixelRect(W * 0.12 + 16, horizonY - 18, 14, 18, '#0284c7');
          drawPixelRect(W * 0.65, horizonY - 28, 36, 28, '#cbd5e1');
          drawPixelRect(W * 0.65 - 2, horizonY - 32, 40, 5, '#0ea5e9');
          break;
        }
        case 'viridian_canopy': {
          // Dense multi-layer ancient forest canopy + golden sunbeams
          for (let x = 0; x < W; x += 22) {
            const h = 24 + ((x * 5) % 16);
            drawPixelRect(x + 7, horizonY - h, 6, h, '#3f2e21');
            drawPixelRect(x, horizonY - h - 12, 20, 18, '#064e3b');
            drawPixelRect(x + 3, horizonY - h - 16, 14, 6, '#15803d');
          }
          // Sunbeam columns
          for (let s = 0; s < 3; s++) {
            const sx = 44 + s * 88;
            drawPixelRect(sx, 0, 12, horizonY, 'rgba(250,204,21,0.08)');
          }
          break;
        }
        case 'pewter_museum': {
          // Indoor stone museum gym walls, fossils & display cases
          drawPixelRect(0, 0, W, 8, '#1c1917');
          for (let col = 16; col < W; col += 52) {
            drawPixelRect(col, 8, 10, horizonY - 8, '#44403c');
            drawPixelRect(col - 2, horizonY - 10, 14, 10, '#78716c');
          }
          // Glowing Amber / Fossil exhibit on wall
          drawPixelRect(W * 0.42, horizonY - 40, 44, 28, '#292524');
          drawPixelRect(W * 0.42 + 4, horizonY - 36, 36, 20, '#b45309');
          drawPixelRect(W * 0.42 + 16, horizonY - 32, 12, 12, '#fde047');
          break;
        }
        case 'mt_moon_foothills': {
          // Jagged Mt. Moon mountain ridge + falling shooting stars
          for (let m = 0; m < 6; m++) {
            const mx = m * 58 - 8;
            const mh = 34 + (m % 3) * 12;
            for (let step = 0; step < mh; step += 2) {
              const w = (mh - step) * 2.1;
              drawPixelRect(mx + mh - w / 2, horizonY - mh + step, w, 2, step < 8 ? '#c7d2fe' : '#312e81');
            }
          }
          const starX = (Math.floor(t * 28) % (W + 40)) - 20;
          drawPixelRect(starX, 16, 12, 2, '#fef08a');
          drawPixelRect(starX + 10, 15, 3, 3, '#ffffff');
          break;
        }
        case 'crystal_cavern': {
          // Cave ceiling stalactites + giant magenta/cyan Moon Stone pillars
          for (let x = 0; x < W; x += 14) {
            const sh = 12 + ((x * 7) % 20);
            drawPixelRect(x, 0, 10, sh, '#090d16');
            drawPixelRect(x + 2, sh, 6, 5, '#3b0764');
            if (x % 28 === 0) {
              drawPixelRect(x + 3, sh - 2, 4, 6, Math.sin(t * 2 + x) > 0 ? '#f0abfc' : '#22d3ee');
            }
          }
          for (let px = 28; px < W; px += 70) {
            drawPixelRect(px, horizonY - 38, 12, 38, '#581c87');
            drawPixelRect(px + 2, horizonY - 44, 8, 10, '#e879f9');
          }
          break;
        }
        case 'nugget_bridge': {
          // Golden arched bridge railing + distant Cerulean river cliffs
          drawPixelRect(0, horizonY - 22, W, 22, '#0c4a6e');
          drawPixelRect(0, horizonY - 12, W, 3, '#facc15');
          drawPixelRect(0, horizonY - 20, W, 3, '#eab308');
          for (let px = 8; px < W; px += 20) {
            drawPixelRect(px, horizonY - 24, 4, 24, '#ca8a04');
            drawPixelRect(px, horizonY - 27, 4, 3, '#fef08a');
          }
          break;
        }
        case 'cerulean_pool': {
          // Cerulean Gym indoor aquarium glass walls + diving board
          drawPixelRect(0, 10, W, horizonY - 10, '#082f49');
          for (let gx = 10; gx < W; gx += 46) {
            drawPixelRect(gx, 16, 38, horizonY - 22, '#0284c7');
            drawPixelRect(gx + 6, 26 + Math.floor(Math.sin(t + gx) * 3), 8, 3, '#bae6fd');
          }
          // Diving platform
          drawPixelRect(24, horizonY - 20, 28, 4, '#f8fafc');
          drawPixelRect(26, horizonY - 16, 4, 16, '#94a3b8');
          break;
        }
        case 'daycare_garden': {
          // Cozy pastel greenhouse + flower trellises + wooden windmill
          for (let fx = 10; fx < W; fx += 34) {
            drawPixelRect(fx, horizonY - 22, 16, 22, '#15803d');
            drawPixelRect(fx + 2, horizonY - 20, 4, 4, '#f472b6');
            drawPixelRect(fx + 10, horizonY - 14, 4, 4, '#fde047');
          }
          drawPixelRect(W * 0.25, horizonY - 34, 28, 34, '#fef3c7');
          drawPixelRect(W * 0.25 - 3, horizonY - 40, 34, 7, '#ec4899');
          break;
        }
        case 'vermilion_harbor': {
          // S.S. Anne ocean liner silhouette + dock cranes + lighthouse beam
          drawPixelRect(0, horizonY - 8, W, 8, '#0c4a6e');
          // Ship hull
          drawPixelRect(W * 0.22, horizonY - 20, 92, 16, '#1e293b');
          drawPixelRect(W * 0.26, horizonY - 28, 76, 8, '#f8fafc');
          drawPixelRect(W * 0.36, horizonY - 38, 10, 10, '#ef4444');
          drawPixelRect(W * 0.56, horizonY - 38, 10, 10, '#ef4444');
          // Lighthouse on right
          drawPixelRect(W - 34, horizonY - 44, 12, 44, '#f8fafc');
          drawPixelRect(W - 34, horizonY - 34, 12, 8, '#dc2626');
          drawPixelRect(W - 32, horizonY - 48, 8, 5, Math.sin(t * 3) > 0 ? '#fef08a' : '#f59e0b');
          break;
        }
        case 'diglett_burrows': {
          // Earth cavern ribs + wooden mine-cart beams & lanterns
          drawPixelRect(0, 0, W, 12, '#451a03');
          for (let bx = 14; bx < W; bx += 56) {
            drawPixelRect(bx, 12, 8, horizonY - 12, '#78350f');
            drawPixelRect(bx - 6, 12, 20, 6, '#92400e');
            drawPixelRect(bx + 2, 22, 4, 6, Math.sin(t * 4 + bx) > 0 ? '#fde047' : '#f59e0b');
          }
          break;
        }
        case 'surge_bunker': {
          // Steel military gym walls + copper Tesla coils + electric warning bars
          drawPixelRect(0, 12, W, horizonY - 12, '#1e293b');
          for (let x = 0; x < W; x += 16) {
            drawPixelRect(x, horizonY - 6, 8, 6, '#facc15');
            drawPixelRect(x + 8, horizonY - 6, 8, 6, '#09090b');
          }
          for (let cx = 24; cx < W; cx += 64) {
            drawPixelRect(cx, horizonY - 42, 10, 36, '#475569');
            drawPixelRect(cx - 4, horizonY - 46, 18, 6, '#94a3b8');
            if (Math.sin(t * 6 + cx) > 0.2) {
              drawPixelRect(cx + 3, horizonY - 54, 4, 8, '#fef08a');
            }
          }
          break;
        }
        case 'rock_tunnel_gorge': {
          // Dark cavern arches + emerald ore crystals + chasm bridge shadow
          for (let x = 0; x < W; x += 18) {
            const drop = 10 + ((x * 11) % 20);
            drawPixelRect(x, 0, 16, drop, '#090d16');
          }
          for (let rx = 18; rx < W; rx += 48) {
            drawPixelRect(rx, horizonY - 34, 18, 34, '#1e293b');
            drawPixelRect(rx + 6, horizonY - 26, 5, 8, '#2dd4bf');
          }
          break;
        }
        case 'lavender_spire': {
          // Haunted Gothic Pokémon Tower spire + glowing spirit wisps + full moon
          drawPixelRect(W * 0.4, 8, 40, horizonY - 8, '#1e1b4b');
          drawPixelRect(W * 0.4 + 12, 2, 16, 12, '#312e81');
          // Ghostly windows
          for (let wy = 18; wy < horizonY - 12; wy += 14) {
            drawPixelRect(W * 0.4 + 8, wy, 6, 8, '#c084fc');
            drawPixelRect(W * 0.4 + 26, wy, 6, 8, '#c084fc');
          }
          // Floating spirit orbs
          for (let w = 0; w < 6; w++) {
            const ox = (w * 54 + Math.floor(t * 8)) % W;
            const oy = 24 + Math.floor(Math.sin(t * 2 + w) * 10);
            drawPixelRect(ox, oy, 4, 4, '#e9d5ff');
          }
          break;
        }
        case 'celadon_skyline': {
          // Bustling Celadon department towers + neon signs
          for (let x = 6; x < W; x += 26) {
            const bh = 26 + ((x * 9) % 30);
            drawPixelRect(x, horizonY - bh, 22, bh, x % 52 === 6 ? '#0f172a' : '#1e293b');
            drawPixelRect(x + 2, horizonY - bh, 18, 3, x % 52 === 6 ? acc : sec);
            for (let wy = horizonY - bh + 6; wy < horizonY - 4; wy += 6) {
              drawPixelRect(x + 4, wy, 4, 3, '#fde047');
              drawPixelRect(x + 12, wy, 4, 3, '#38bdf8');
            }
          }
          break;
        }
        case 'rocket_casino': {
          // Underground Team Rocket hideout + neon R emblem + slot machines
          drawPixelRect(0, 8, W, horizonY - 8, '#09090b');
          drawPixelRect(W * 0.44, 14, 32, 34, '#450a0a');
          // Pixel "R" emblem
          drawPixelRect(W * 0.44 + 8, 18, 16, 4, '#ef4444');
          drawPixelRect(W * 0.44 + 8, 18, 4, 24, '#ef4444');
          drawPixelRect(W * 0.44 + 20, 22, 4, 8, '#ef4444');
          drawPixelRect(W * 0.44 + 8, 28, 16, 4, '#ef4444');
          drawPixelRect(W * 0.44 + 18, 32, 6, 10, '#ef4444');
          // Neon strips
          drawPixelRect(0, horizonY - 4, W, 2, Math.sin(t * 4) > 0 ? '#f43f5e' : '#facc15');
          break;
        }
        case 'erika_greenhouse': {
          // Glass conservatory arches + sakura petals & blooming cherry silhouettes
          for (let ax = 0; ax < W; ax += 44) {
            drawPixelRect(ax, 8, 4, horizonY - 8, '#fbcfe8');
            drawPixelRect(ax + 4, 8, 40, 3, '#f9a8d4');
          }
          for (let tx = 14; tx < W; tx += 54) {
            drawPixelRect(tx + 8, horizonY - 22, 6, 22, '#78350f');
            drawPixelRect(tx, horizonY - 34, 22, 16, '#f472b6');
            drawPixelRect(tx + 4, horizonY - 38, 14, 6, '#fbcfe8');
          }
          break;
        }
        case 'silph_dojo': {
          // High-tech Silph Co. floor glass panels + holographic ring + dojo banners
          drawPixelRect(0, 8, W, horizonY - 8, '#0f172a');
          for (let gx = 8; gx < W; gx += 42) {
            drawPixelRect(gx, 14, 34, horizonY - 20, '#1e3a8a');
            drawPixelRect(gx + 2, 16, 30, 2, '#38bdf8');
          }
          drawPixelRect(W * 0.42, 18, 40, 28, '#172554');
          drawPixelRect(W * 0.42 + 12, 24, 16, 16, '#60a5fa');
          break;
        }
        case 'sabrina_astral': {
          // Floating purple psychic prisms + warp ring portals
          drawPixelRect(0, 6, W, horizonY - 6, '#17072b');
          for (let px = 20; px < W; px += 52) {
            const floatY = Math.floor(Math.sin(t * 2 + px) * 5);
            drawPixelRect(px, horizonY - 44 + floatY, 18, 18, '#9333ea');
            drawPixelRect(px + 4, horizonY - 40 + floatY, 10, 10, '#f0abfc');
          }
          break;
        }
        case 'cycling_coast': {
          // Elevated seaside steel highway viaduct + sunset ocean horizon
          drawPixelRect(0, horizonY - 12, W, 12, '#0369a1');
          for (let vx = 16; vx < W; vx += 44) {
            drawPixelRect(vx, horizonY - 28, 6, 28, '#475569');
          }
          drawPixelRect(0, horizonY - 30, W, 5, '#64748b');
          drawPixelRect(0, horizonY - 32, W, 2, '#fb923c');
          break;
        }
        case 'safari_savanna': {
          // Flat-top acacia trees + warm golden mesas
          drawPixelRect(10, horizonY - 26, 60, 26, '#9a3412');
          drawPixelRect(W - 80, horizonY - 32, 70, 32, '#7c2d12');
          for (let ax = 28; ax < W; ax += 66) {
            drawPixelRect(ax + 12, horizonY - 26, 4, 26, '#451a03');
            drawPixelRect(ax, horizonY - 32, 28, 7, '#65a30d');
            drawPixelRect(ax + 4, horizonY - 36, 20, 4, '#84cc16');
          }
          break;
        }
        case 'fuchsia_dojo': {
          // Crimson ninja torii gates & bamboo forest silhouettes
          for (let bx = 8; bx < W; bx += 16) {
            drawPixelRect(bx, 18, 3, horizonY - 18, '#14532d');
            drawPixelRect(bx - 2, 24, 7, 3, '#166534');
          }
          // Center Torii Gate
          drawPixelRect(W * 0.42, horizonY - 44, 4, 44, '#dc2626');
          drawPixelRect(W * 0.56, horizonY - 44, 4, 44, '#dc2626');
          drawPixelRect(W * 0.39, horizonY - 46, 62, 5, '#ef4444');
          drawPixelRect(W * 0.41, horizonY - 36, 54, 4, '#b91c1c');
          break;
        }
        case 'power_plant': {
          // Industrial turbine factory + smokestacks + crackling electric arcs
          drawPixelRect(0, 12, W, horizonY - 12, '#18181b');
          for (let tx = 14; tx < W; tx += 52) {
            drawPixelRect(tx, horizonY - 42, 22, 42, '#27272a');
            drawPixelRect(tx + 4, horizonY - 50, 6, 8, '#52525b');
            drawPixelRect(tx + 5, horizonY - 32, 12, 8, Math.sin(t * 7 + tx) > 0 ? '#fde047' : '#ca8a04');
          }
          break;
        }
        case 'open_ocean': {
          // Distant tropical archipelagos + soaring pixel Wingull dots
          for (let ix = 20; ix < W; ix += 92) {
            drawPixelRect(ix, horizonY - 12, 46, 12, '#0e7490');
            drawPixelRect(ix + 10, horizonY - 22, 26, 10, '#15803d');
          }
          for (let b = 0; b < 4; b++) {
            const bx = (b * 76 + Math.floor(t * 9)) % W;
            const by = 18 + (b % 2) * 10;
            drawPixelRect(bx, by, 5, 2, '#f8fafc');
          }
          break;
        }
        case 'seafoam_glacier': {
          // Jagged frozen crystal glaciers & icicles
          for (let gx = 0; gx < W; gx += 32) {
            const gh = 26 + ((gx * 5) % 24);
            for (let s = 0; s < gh; s += 3) {
              const w = Math.max(4, Math.floor(((gh - s) / gh) * 32));
              drawPixelRect(gx + 16 - w / 2, horizonY - gh + s, w, 3, s < 10 ? '#ecfeff' : '#38bdf8');
            }
          }
          break;
        }
        case 'cinnabar_ruins': {
          // Crumbled mansion pillars + billowing volcanic smoke from Mt. Cinnabar
          for (let px = 14; px < W; px += 48) {
            const ph = 24 + ((px * 7) % 18);
            drawPixelRect(px, horizonY - ph, 12, ph, '#44403c');
            drawPixelRect(px - 2, horizonY - ph, 16, 4, '#78716c');
          }
          // Volcano cone right
          drawPixelRect(W - 86, horizonY - 42, 74, 42, '#292524');
          drawPixelRect(W - 60, horizonY - 46, 22, 6, '#f97316');
          break;
        }
        case 'blaine_caldera': {
          // Molten volcanic caldera walls + lava falls on horizon
          drawPixelRect(0, horizonY - 36, W, 36, '#27120c');
          for (let lx = 18; lx < W; lx += 58) {
            drawPixelRect(lx, horizonY - 36, 10, 36, '#ea580c');
            drawPixelRect(lx + 2, horizonY - 36, 6, 36, Math.sin(t * 4 + lx) > 0 ? '#fde047' : '#fb923c');
          }
          break;
        }
        case 'giovanni_citadel': {
          // Obsidian & Gold Viridian Gym throne hall + giant Team Rocket crest
          drawPixelRect(0, 8, W, horizonY - 8, '#09090b');
          for (let px = 12; px < W; px += 46) {
            drawPixelRect(px, 12, 10, horizonY - 12, '#1c1917');
            drawPixelRect(px + 2, 12, 6, 4, '#f59e0b');
            drawPixelRect(px + 2, horizonY - 16, 6, 4, '#f59e0b');
          }
          drawPixelRect(W * 0.45, 16, 26, 26, '#713f12');
          drawPixelRect(W * 0.45 + 4, 20, 18, 18, '#facc15');
          break;
        }
        case 'victory_gauntlet': {
          // Torch-lit limestone canyon gatehouse & statues
          for (let gx = 10; gx < W; gx += 46) {
            drawPixelRect(gx, horizonY - 38, 18, 38, '#57534e');
            drawPixelRect(gx + 6, horizonY - 44, 6, 6, Math.sin(t * 5 + gx) > 0 ? '#fef08a' : '#f97316');
          }
          break;
        }
        case 'indigo_colosseum': {
          // Grand Pokémon League Stadium banners & cheering colorful crowd
          drawPixelRect(0, horizonY - 40, W, 40, '#0f172a');
          drawPixelRect(0, horizonY - 40, W, 3, '#f59e0b');
          drawPixelRect(0, horizonY - 20, W, 2, '#38bdf8');
          for (let cx = 6; cx < W - 6; cx += 6) {
            for (let cy = horizonY - 34; cy <= horizonY - 8; cy += 8) {
              const jump = Math.floor(Math.sin(t * 4 + cx * 0.5 + cy) * 1.5);
              const col =
                (cx + cy) % 18 === 0
                  ? '#facc15'
                  : (cx + cy) % 12 === 0
                  ? '#38bdf8'
                  : (cx + cy) % 8 === 0
                  ? '#f43f5e'
                  : '#e2e8f0';
              drawPixelRect(cx, cy + jump, 3, 3, col);
            }
          }
          break;
        }
        case 'triad_sanctuary': {
          // Three floating elemental monoliths (Ice, Lightning, Fire)
          const pillars = [
            { x: W * 0.16, col: '#38bdf8', glow: '#bae6fd' },
            { x: W * 0.48, col: '#facc15', glow: '#fef9c3' },
            { x: W * 0.78, col: '#f97316', glow: '#fed7aa' }
          ];
          pillars.forEach((p, idx) => {
            const floatY = Math.floor(Math.sin(t * 2 + idx * 2) * 3);
            drawPixelRect(p.x, horizonY - 44 + floatY, 18, 38, p.col);
            drawPixelRect(p.x + 5, horizonY - 38 + floatY, 8, 12, p.glow);
          });
          break;
        }
        case 'cerulean_abyss': {
          // Mewtwo cosmic cavern pillars + pulsing magenta DNA energy vortex
          for (let x = 0; x < W; x += 24) {
            drawPixelRect(x, 0, 12, 16 + ((x * 5) % 14), '#090314');
          }
          for (let cx = 18; cx < W; cx += 56) {
            drawPixelRect(cx, horizonY - 46, 12, 46, '#3b0764');
            drawPixelRect(cx + 3, horizonY - 42, 6, 32, Math.sin(t * 3 + cx) > 0 ? '#e879f9' : '#67e8f9');
          }
          break;
        }
      }
    };

    const drawFloorPattern = (
      pattern: FloorPatternType,
      routeTheme: RouteVisualTheme,
      horizonY: number,
      t: number
    ) => {
      switch (pattern) {
        case 'meadow_flowers':
        case 'floral_lawn':
        case 'garden_rows': {
          const sway = Math.round(Math.sin(t * 2) * 1);
          const flowerCols =
            pattern === 'floral_lawn'
              ? ['#f472b6', '#fbcfe8', '#fde047']
              : pattern === 'garden_rows'
              ? ['#ec4899', '#a855f7', '#38bdf8']
              : ['#facc15', '#f472b6', '#ffffff'];
          for (let i = 0; i < 24; i++) {
            const gx = (i * 41 + 9) % (W - 12);
            const gy = horizonY + 10 + ((i * 23) % (H - horizonY - 14));
            drawPixelRect(gx + sway, gy, 2, 5, '#4ade80');
            drawPixelRect(gx + 3 + sway, gy + 1, 2, 4, '#22c55e');
            if (i % 3 === 0) {
              drawPixelRect(gx + 1, gy - 1, 2, 2, flowerCols[i % flowerCols.length]);
            }
          }
          break;
        }
        case 'cobble_path':
        case 'boulder_slate':
        case 'crater_gravel':
        case 'chasm_stone':
        case 'ash_basalt': {
          const stoneCol =
            pattern === 'boulder_slate'
              ? '#78716c'
              : pattern === 'ash_basalt'
              ? '#57534e'
              : '#94a3b8';
          for (let i = 0; i < 20; i++) {
            const sx = (i * 49 + 7) % (W - 16);
            const sy = horizonY + 8 + ((i * 27) % (H - horizonY - 12));
            drawPixelRect(sx, sy, 8, 4, stoneCol);
            drawPixelRect(sx + 1, sy + 1, 6, 2, 'rgba(0,0,0,0.22)');
          }
          break;
        }
        case 'forest_moss':
        case 'savanna_turf': {
          for (let i = 0; i < 18; i++) {
            const mx = (i * 37 + 12) % (W - 14);
            const my = horizonY + 8 + ((i * 21) % (H - horizonY - 12));
            drawPixelRect(mx, my, 7, 3, pattern === 'savanna_turf' ? '#d97706' : '#10b981');
          }
          break;
        }
        case 'moonstone_tile':
        case 'mew_glyphs':
        case 'elemental_runes':
        case 'spirit_tatami': {
          const col =
            pattern === 'mew_glyphs'
              ? '#e879f9'
              : pattern === 'elemental_runes'
              ? '#38bdf8'
              : pattern === 'spirit_tatami'
              ? '#c084fc'
              : '#a5b4fc';
          for (let i = 0; i < 12; i++) {
            const gx = (i * 53 + 14) % (W - 18);
            const gy = horizonY + 12 + ((i * 29) % (H - horizonY - 16));
            drawPixelRect(gx, gy, 8, 2, col);
            drawPixelRect(gx + 3, gy - 2, 2, 6, col);
          }
          break;
        }
        case 'bridge_planks':
        case 'harbor_deck': {
          for (let y = horizonY + 10; y < H; y += 12) {
            drawPixelRect(0, y, W, 2, 'rgba(0,0,0,0.25)');
          }
          break;
        }
        case 'pool_lanes':
        case 'pelagic_waves':
        case 'glacial_ice': {
          const waveCol = pattern === 'glacial_ice' ? '#ecfeff' : '#bae6fd';
          for (let i = 0; i < 24; i++) {
            const wx = ((i * 33 + Math.floor(t * (pattern === 'glacial_ice' ? 2 : 9))) % (W + 20)) - 10;
            const wy = horizonY + 8 + ((i * 19) % (H - horizonY - 14));
            drawPixelRect(wx, wy, 12, 2, waveCol);
          }
          break;
        }
        case 'hazard_grid':
        case 'steel_grate':
        case 'cyber_hex':
        case 'neon_arcade':
        case 'warp_tiles': {
          const gridCol = routeTheme.accentHex;
          for (let i = 0; i < 14; i++) {
            const gx = (i * 46 + 10) % (W - 16);
            const gy = horizonY + 10 + ((i * 23) % (H - horizonY - 14));
            drawPixelRect(gx, gy, 8, 5, 'rgba(255,255,255,0.08)');
            if (i % 2 === 0) drawPixelRect(gx + 2, gy + 1, 4, 2, gridCol);
          }
          break;
        }
        case 'magma_fissures':
        case 'torch_pavement': {
          for (let i = 0; i < 14; i++) {
            const lx = (i * 47 + 15) % (W - 18);
            const ly = horizonY + 12 + ((i * 23) % (H - horizonY - 14));
            const pulse = Math.sin(t * 3 + i) > 0;
            drawPixelRect(lx, ly, 10, 3, '#ea580c');
            drawPixelRect(lx + 2, ly + 1, 6, 1, pulse ? '#fef08a' : '#facc15');
          }
          break;
        }
        case 'champion_marble':
        case 'obsidian_gold': {
          const cx = W / 2;
          const cy = isPortrait ? 210 : 128;
          ctx.strokeStyle = pattern === 'champion_marble' ? '#facc15' : '#f59e0b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, isPortrait ? 50 : 44, isPortrait ? 20 : 16, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(cx, cy, 12, 5, 0, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        default: {
          // metro_asphalt / highway_stripes / sandy_tunnels / ninja_tatami
          for (let i = 0; i < 12; i++) {
            const x = (i * 48 + 8) % (W - 18);
            const y = horizonY + 12 + ((i * 24) % (H - horizonY - 14));
            drawPixelRect(x, y, 10, 2, routeTheme.secondaryAccentHex);
          }
          break;
        }
      }
    };

    const renderScene = () => {
      frame += 1;
      const t = frame * 0.04;

      const { skyBands2D } = getTimeAdjustedSky(theme, weather, timeOfDay);

      const skyHeight = isPortrait ? 116 : 78;
      const horizonY = isPortrait ? 114 : 76;
      const bandH = Math.ceil(skyHeight / skyBands2D.length);
      for (let i = 0; i < skyBands2D.length; i++) {
        drawPixelRect(0, i * bandH, W, bandH + 1, skyBands2D[i]);
        if (i > 0) {
          ctx.fillStyle = skyBands2D[i - 1];
          for (let x = 0; x < W; x += 4) {
            ctx.fillRect(x + (i % 2) * 2, i * bandH, 2, 2);
          }
        }
      }

      // 2. CELESTIAL SUN / MOON / STARS
      if (!theme.isIndoor) {
        const showStars = timeOfDay === 'night' || timeOfDay === 'dusk';
        if (showStars) {
          for (let i = 0; i < 32; i++) {
            const sx = (i * 37 + 11) % (W - 8);
            const sy = (i * 19 + 5) % (skyHeight - 14);
            const twinkle = Math.sin(t * 2.5 + i * 1.7) > 0.2;
            drawPixelRect(sx, sy, twinkle ? 2 : 1, twinkle ? 2 : 1, i % 4 === 0 ? '#fef08a' : '#ffffff');
          }
        }
        const sunX = isPortrait ? Math.floor(W * 0.5) : 54;
        const sunY = isPortrait ? 24 : 20;
        if (timeOfDay === 'night') {
          drawPixelRect(sunX - 7, sunY - 7, 14, 14, '#fef9c3');
          drawPixelRect(sunX - 5, sunY - 5, 10, 10, '#fde047');
        } else {
          drawPixelRect(sunX - 8, sunY - 8, 16, 16, '#fef08a');
          drawPixelRect(sunX - 6, sunY - 6, 12, 12, '#facc15');
        }

        // Crisp Drifting Pixel Clouds
        const cloudColor =
          timeOfDay === 'night'
            ? '#334155'
            : timeOfDay === 'dusk'
            ? '#fdba74'
            : weather === 'Rain' || weather === 'Thunderstorm'
            ? '#64748b'
            : '#f8fafc';
        for (let c = 0; c < 4; c++) {
          const cx = ((c * 88 + Math.floor(t * (4 + c))) % (W + 48)) - 24;
          const cy = (isPortrait ? 18 : 14) + (c % 2) * (isPortrait ? 20 : 14);
          drawPixelRect(cx, cy, 26, 6, cloudColor);
          drawPixelRect(cx + 4, cy - 4, 16, 4, cloudColor);
        }
      }

      // 3. ROUTE-UNIQUE HORIZON LANDMARK / ARCHITECTURE (32 distinct designs!)
      drawHorizonFeature(theme.horizonFeature, theme, horizonY, skyHeight, t);

      // 4. ROUTE-UNIQUE GROUND FIELD & PERSPECTIVE TILE GRID
      const [gTop, gMid, gBot] = theme.ground2D;
      const [pBorder, pCore] = theme.path2D;

      drawPixelRect(0, horizonY, W, 32, gTop);
      drawPixelRect(0, horizonY + 32, W, 36, gMid);
      drawPixelRect(0, horizonY + 68, W, H - horizonY - 68, gBot);

      // Perspective checkerboard texture
      for (let y = horizonY; y < H; y += 8) {
        const rowIdx = Math.floor((y - horizonY) / 8);
        const tileW = 12 + rowIdx * 3;
        for (let x = 0; x < W; x += tileW) {
          const colIdx = Math.floor(x / tileW);
          if ((rowIdx + colIdx) % 2 === 0) {
            drawPixelRect(x, y, tileW, 8, 'rgba(255,255,255,0.04)');
          }
        }
      }

      // Diagonal Battle Road connecting Player & Enemy pedestals
      for (let y = horizonY + 6; y < H; y += 3) {
        const prog = (y - horizonY) / (H - horizonY);
        const centerX = W * 0.73 - prog * (W * 0.48);
        const roadW = 28 + prog * 48;
        drawPixelRect(centerX - roadW / 2 - 3, y, roadW + 6, 3, pBorder);
        drawPixelRect(centerX - roadW / 2, y, roadW, 3, pCore);
      }

      // 5. ROUTE-UNIQUE FLOOR PATTERN DETAILS (32 patterns!)
      drawFloorPattern(theme.floorPattern, theme, horizonY, t);

      // 6. ATMOSPHERIC LIGHT SHAFTS & BIOME FLOATING PARTICLES
      if (!theme.isIndoor && (timeOfDay === 'day' || timeOfDay === 'dawn' || timeOfDay === 'dusk')) {
        ctx.save();
        ctx.globalAlpha = timeOfDay === 'day' ? 0.08 : 0.11;
        ctx.fillStyle = timeOfDay === 'dusk' ? '#fb923c' : '#fef08a';
        for (let r = 0; r < 3; r++) {
          const rx = 28 + r * Math.floor(W * 0.28) + Math.floor(Math.sin(t * 0.4 + r) * 6);
          ctx.beginPath();
          ctx.moveTo(rx, 0);
          ctx.lineTo(rx + 26, 0);
          ctx.lineTo(rx + 64, horizonY + 50);
          ctx.lineTo(rx + 28, horizonY + 50);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (biome === 'gym' || biome === 'raid') {
        // Stadium spotlights
        ctx.save();
        ctx.globalAlpha = 0.09;
        ctx.fillStyle = theme.accentHex;
        ctx.beginPath();
        ctx.moveTo(W * 0.18, 0);
        ctx.lineTo(W * 0.34, 0);
        ctx.lineTo(W * 0.56, H);
        ctx.lineTo(W * 0.08, H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Floating Biome Motes (Fireflies / Embers / Wisps / Water Glints)
      const moteColor =
        biome === 'volcano'
          ? '#fb923c'
          : biome === 'lavender'
          ? '#c084fc'
          : biome === 'water'
          ? '#bae6fd'
          : biome === 'raid'
          ? '#f472b6'
          : timeOfDay === 'night'
          ? '#fde047'
          : '#dcfce7';
      for (let m = 0; m < 10; m++) {
        const mx = Math.floor(((m * 47 + t * (biome === 'volcano' ? 8 : 5) * (m % 2 === 0 ? 1 : -1)) % W + W) % W);
        const my = Math.floor(
          biome === 'volcano'
            ? H - (((m * 31 + t * 14) % (H - 16)) + 8)
            : horizonY - 12 + ((m * 19 + Math.sin(t * 1.4 + m) * 14) % (H - horizonY))
        );
        const pulse = Math.sin(t * 2.8 + m * 1.3) > -0.2;
        if (pulse) {
          drawPixelRect(mx, my, 2, 2, moteColor);
        }
      }

      // Horizon Separator Line
      drawPixelRect(0, horizonY - 1, W, 2, 'rgba(255,255,255,0.2)');

      rafId = requestAnimationFrame(renderScene);
    };

    renderScene();
    return () => cancelAnimationFrame(rafId);
  }, [theme, biome, timeOfDay, weather]);

  // Dynamic 2D Camera Framing
  const cameraTransform =
    animState === 'attack'
      ? 'scale(1.04) translate(-1.2%, 1%)'
      : animState === 'hit'
      ? 'scale(1.04) translate(1.2%, -1%)'
      : animState === 'catch'
      ? 'scale(1.06) translate(-2%, 1.5%)'
      : 'scale(1.01) translate(0%, 0%)';

  return (
    <div
      onClick={handleStageClick}
      className="absolute inset-0 overflow-hidden select-none touch-manipulation cursor-crosshair"
    >
      {/* Crisp Nearest-Neighbor 2D Pixel-Art Biome Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover pixelated pointer-events-none transition-transform duration-300 ease-out"
        style={{
          imageRendering: 'pixelated',
          transform: cameraTransform
        }}
      />

      {/* Tactile Retro Pixel Tap Feedback */}
      {tapRipples.map(r => (
        <div
          key={r.id}
          style={{ left: r.x, top: r.y }}
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30"
        >
          <div className="w-8 h-8 rounded-none border-2 border-amber-300 bg-amber-400/20 animate-ping" />
        </div>
      ))}

      {/* Interactive Route-Unique 2D Field Hotspot */}
      {hotspot && (
        <button
          onClick={handleHotspotClick}
          style={{
            left: `${hotspot.xPct}%`,
            top: `${hotspot.yPct}%`,
            borderColor: theme.accentHex,
            boxShadow: `0 4px 0 rgba(0,0,0,0.85)`
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-20 min-h-[42px] px-3 py-1.5 rounded-lg border-2 bg-zinc-950/95 text-zinc-100 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer touch-manipulation transition-transform hover:scale-105 active:scale-95 animate-bounce pointer-events-auto"
          title={`Vasculhar ${theme.hotspotName} em ${theme.sceneLabel} (Bônus de ₽, PokéBolas, Doces Raros e Cura!)`}
        >
          <span className="text-base leading-none">{theme.hotspotIcon}</span>
          <span className="tracking-tight text-[11px] sm:text-xs">{theme.hotspotName}</span>
          <span
            style={{ backgroundColor: `${theme.accentHex}30`, color: theme.accentHex }}
            className="text-[9px] px-1.5 py-0.5 rounded font-mono font-black uppercase"
          >
            Coletar
          </span>
        </button>
      )}

      {/* Floating 2D Forage Reward Feedback */}
      {popFeedback && (
        <div
          style={{
            left: `${popFeedback.xPct}%`,
            top: `${popFeedback.yPct}%`
          }}
          className="absolute -translate-x-1/2 -translate-y-full z-30 px-3 py-1 rounded-md bg-zinc-950/95 border-2 border-amber-400 text-amber-300 font-mono font-extrabold text-xs shadow-2xl animate-float-up pointer-events-none whitespace-nowrap"
        >
          {popFeedback.text}
        </div>
      )}
    </div>
  );
};
