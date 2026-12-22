import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AilmentType, ElementType } from '../types';
import { MOVES, MoveVfxStyle } from '../data/moves';

export interface ActiveMoveFX {
  id: number;
  attacker: 'player' | 'enemy';
  actorName: string;
  moveId?: string;
  moveName: string;
  moveType: ElementType;
  vfxStyle?: MoveVfxStyle;
  isCrit?: boolean;
  effectiveness?: number;
  weatherMult?: number;
  missed?: boolean;
  multiHitCount?: number;
  healAmount?: number;
  recoilDamage?: number;
  statusApplied?: AilmentType | 'flinch';
  statChangeText?: string;
}

interface MoveEffectsOverlayProps {
  activeFX: ActiveMoveFX | null;
  enabled?: boolean;
  durationMs?: number;
}

const TYPE_FX_THEME: Record<
  ElementType,
  {
    primary: string;
    secondary: string;
    core: string;
    dark: string;
    glow: string;
    icon: string;
  }
> = {
  Fire: {
    primary: '#f97316',
    secondary: '#fde047',
    core: '#ffffff',
    dark: '#b91c1c',
    glow: '0 0 0 2px #ea580c',
    icon: '🔥'
  },
  Water: {
    primary: '#0ea5e9',
    secondary: '#7dd3fc',
    core: '#f0f9ff',
    dark: '#1d4ed8',
    glow: '0 0 0 2px #0284c7',
    icon: '💧'
  },
  Electric: {
    primary: '#facc15',
    secondary: '#fef08a',
    core: '#ffffff',
    dark: '#ca8a04',
    glow: '0 0 0 2px #eab308',
    icon: '⚡'
  },
  Grass: {
    primary: '#22c55e',
    secondary: '#86efac',
    core: '#ecfccb',
    dark: '#15803d',
    glow: '0 0 0 2px #16a34a',
    icon: '🍃'
  },
  Ice: {
    primary: '#38bdf8',
    secondary: '#a5f3fc',
    core: '#ffffff',
    dark: '#0369a1',
    glow: '0 0 0 2px #06b6d4',
    icon: '❄️'
  },
  Dragon: {
    primary: '#6366f1',
    secondary: '#fb7185',
    core: '#fef2f2',
    dark: '#312e81',
    glow: '0 0 0 2px #4f46e5',
    icon: '🐉'
  },
  Psychic: {
    primary: '#ec4899',
    secondary: '#f0abfc',
    core: '#fdf4ff',
    dark: '#86198f',
    glow: '0 0 0 2px #db2777',
    icon: '🔮'
  },
  Ghost: {
    primary: '#9333ea',
    secondary: '#818cf8',
    core: '#e9d5ff',
    dark: '#1e1b4b',
    glow: '0 0 0 2px #7e22ce',
    icon: '👻'
  },
  Rock: {
    primary: '#d97706',
    secondary: '#d6d3d1',
    core: '#fef3c7',
    dark: '#57534e',
    glow: '0 0 0 2px #b45309',
    icon: '🪨'
  },
  Ground: {
    primary: '#eab308',
    secondary: '#f59e0b',
    core: '#fef08a',
    dark: '#78350f',
    glow: '0 0 0 2px #ca8a04',
    icon: '🌋'
  },
  Flying: {
    primary: '#7dd3fc',
    secondary: '#e2e8f0',
    core: '#ffffff',
    dark: '#0284c7',
    glow: '0 0 0 2px #38bdf8',
    icon: '🌪️'
  },
  Poison: {
    primary: '#a855f7',
    secondary: '#84cc16',
    core: '#f3e8ff',
    dark: '#581c87',
    glow: '0 0 0 2px #9333ea',
    icon: '☠️'
  },
  Fighting: {
    primary: '#ef4444',
    secondary: '#fb923c',
    core: '#fef2f2',
    dark: '#991b1b',
    glow: '0 0 0 2px #dc2626',
    icon: '🥊'
  },
  Bug: {
    primary: '#84cc16',
    secondary: '#bef264',
    core: '#fef9c3',
    dark: '#3f6212',
    glow: '0 0 0 2px #65a30d',
    icon: '🪲'
  },
  Fairy: {
    primary: '#f472b6',
    secondary: '#fbcfe8',
    core: '#fffbeb',
    dark: '#be185d',
    glow: '0 0 0 2px #ec4899',
    icon: '✨'
  },
  Steel: {
    primary: '#cbd5e1',
    secondary: '#7dd3fc',
    core: '#ffffff',
    dark: '#475569',
    glow: '0 0 0 2px #94a3b8',
    icon: '⚙️'
  },
  Normal: {
    primary: '#e4e4e7',
    secondary: '#fde047',
    core: '#ffffff',
    dark: '#71717a',
    glow: '0 0 0 2px #a1a1aa',
    icon: '💥'
  },
  Dark: {
    primary: '#71717a',
    secondary: '#a855f7',
    core: '#f4f4f5',
    dark: '#18181b',
    glow: '0 0 0 2px #3f3f46',
    icon: '🌑'
  }
};

const STATUS_TAG_META: Record<string, { label: string; cls: string }> = {
  burn: { label: '🔥 QUEIMADO', cls: 'bg-orange-950 border-orange-400 text-orange-200' },
  paralyze: { label: '⚡ PARALISADO', cls: 'bg-yellow-950 border-yellow-400 text-yellow-200' },
  poison: { label: '☠️ ENVENENADO', cls: 'bg-purple-950 border-purple-400 text-purple-200' },
  freeze: { label: '❄️ CONGELADO', cls: 'bg-cyan-950 border-cyan-300 text-cyan-100' },
  sleep: { label: '💤 DORMINDO', cls: 'bg-indigo-950 border-indigo-400 text-indigo-200' },
  flinch: { label: '💫 HESITOU', cls: 'bg-zinc-900 border-amber-400 text-amber-200' }
};

function pxFill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

function pxDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  const ir = Math.max(1, Math.round(r));
  ctx.fillStyle = color;
  for (let dy = -ir; dy <= ir; dy++) {
    const span = Math.floor(Math.sqrt(ir * ir - dy * dy));
    ctx.fillRect(Math.round(cx - span), Math.round(cy + dy), span * 2 + 1, 1);
  }
}

function pxRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  thickness: number,
  color: string
) {
  const ir = Math.max(2, Math.round(r));
  const inner = Math.max(0, ir - thickness);
  ctx.fillStyle = color;
  for (let dy = -ir; dy <= ir; dy++) {
    for (let dx = -ir; dx <= ir; dx++) {
      const d = dx * dx + dy * dy;
      if (d <= ir * ir && d >= inner * inner) {
        ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), 1, 1);
      }
    }
  }
}

function pxDiamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  const h = Math.max(1, Math.round(ry));
  for (let dy = -h; dy <= h; dy++) {
    const w = Math.max(1, Math.round(rx * (1 - Math.abs(dy) / h)));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2, 1);
  }
}

function pxLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  thickness: number,
  color: string
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  const half = Math.floor(thickness / 2);
  ctx.fillStyle = color;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x0 + dx * t);
    const y = Math.round(y0 + dy * t);
    ctx.fillRect(x - half, y - half, Math.max(1, Math.round(thickness)), Math.max(1, Math.round(thickness)));
  }
}

function pxStar4(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  pxFill(ctx, cx - r, cy - 1, r * 2, 2, color);
  pxFill(ctx, cx - 1, cy - r, 2, r * 2, color);
  pxFill(ctx, cx - 2, cy - 2, 4, 4, '#ffffff');
}

function parsePctVar(val: string, fallback: number): number {
  const n = parseFloat(val);
  return Number.isFinite(n) ? n / 100 : fallback;
}

export const MoveEffectsOverlay: React.FC<MoveEffectsOverlayProps> = ({
  activeFX,
  enabled = true,
  durationMs = 880
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enabled || !activeFX) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 320;
    const H = 180;
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;

    const theme = TYPE_FX_THEME[activeFX.moveType] || TYPE_FX_THEME.Normal;
    const style: MoveVfxStyle =
      activeFX.vfxStyle || (activeFX.moveId && MOVES[activeFX.moveId]?.vfxStyle) || 'tackle';
    const isPlayer = activeFX.attacker === 'player';

    const startTime = performance.now();
    let rafId = 0;

    const renderFrame = (now: number) => {
      const elapsed = now - startTime;
      const p = Math.min(1, Math.max(0, elapsed / durationMs));
      ctx.clearRect(0, 0, W, H);

      // Read 3D projected pedestal coordinates from parent arena wrapper when active
      const parentEl = hostRef.current?.parentElement;
      const cs = parentEl ? getComputedStyle(parentEl) : null;
      const p3x = cs ? parsePctVar(cs.getPropertyValue('--p3d-x'), 0.22) : 0.22;
      const p3y = cs ? parsePctVar(cs.getPropertyValue('--p3d-y'), 0.72) : 0.72;
      const e3x = cs ? parsePctVar(cs.getPropertyValue('--e3d-x'), 0.76) : 0.76;
      const e3y = cs ? parsePctVar(cs.getPropertyValue('--e3d-y'), 0.34) : 0.34;

      const has3D = Boolean(cs && cs.getPropertyValue('--p3d-x').trim().length > 0);
      const pPos = {
        x: (has3D ? p3x : 0.22) * W,
        y: ((has3D ? p3y : 0.72) - 0.08) * H
      };
      const ePos = {
        x: (has3D ? e3x : 0.76) * W,
        y: ((has3D ? e3y : 0.34) - 0.06) * H
      };

      const sx = isPlayer ? pPos.x : ePos.x;
      const sy = isPlayer ? pPos.y : ePos.y;
      const tx = isPlayer ? ePos.x : pPos.x;
      const ty = isPlayer ? ePos.y : pPos.y;
      const vx = tx - sx;
      const vy = ty - sy;
      const dist = Math.max(20, Math.hypot(vx, vy));
      const nx = -vy / dist;
      const ny = vx / dist;

      // Missed attack puff
      if (activeFX.missed) {
        const hop = Math.sin(p * Math.PI) * 14;
        pxDisc(ctx, tx + nx * 16, ty - hop, 5, '#e4e4e7');
        pxDisc(ctx, tx + nx * 24, ty - hop - 4, 4, '#a1a1aa');
        if (p < 1) rafId = requestAnimationFrame(renderFrame);
        return;
      }

      // =========================================================================
      // HAND-CRAFTED AUTHENTIC POKÉMON PIXEL-ART MOVE CHOREOGRAPHY
      // =========================================================================

      // 1. FLAMETHROWER / EMBER (Continuous billowing roaring flame stream + embers)
      if (style === 'flamethrower' || style === 'ember') {
        const isJet = style === 'flamethrower';
        const flameCount = isJet ? 22 : 10;
        const reach = Math.min(1, p * 1.55);

        for (let i = 0; i < flameCount; i++) {
          const frac = i / flameCount;
          if (frac > reach) continue;
          const wave = Math.sin(p * 26 - i * 0.85) * (isJet ? 7 * frac + 2 : 9);
          const bx = sx + vx * frac + nx * wave;
          const by = sy + vy * frac + ny * wave - Math.sin(frac * Math.PI) * (isJet ? 4 : 10);
          const radius = (isJet ? 4 + frac * 11 : 3 + frac * 5) * (0.85 + 0.25 * Math.sin(p * 30 + i));

          pxDisc(ctx, bx, by, radius, i % 3 === 0 ? '#b91c1c' : '#dc2626');
          pxDisc(ctx, bx - nx * 1, by - 1, radius * 0.72, '#f97316');
          if (frac > 0.2 && radius > 4) {
            pxDisc(ctx, bx, by, radius * 0.42, i % 2 === 0 ? '#fde047' : '#ffffff');
          }
        }

        // Scorching pillar engulfing target once stream arrives
        if (p > 0.35) {
          const burnFade = Math.sin(((p - 0.35) / 0.65) * Math.PI);
          for (let f = 0; f < (isJet ? 9 : 5); f++) {
            const ang = (f / 9) * Math.PI * 2 + p * 8;
            const fx = tx + Math.cos(ang) * (10 + (f % 3) * 6) * burnFade;
            const fy = ty - 6 - ((p * 40 + f * 9) % 28) + Math.sin(ang) * 4;
            pxDiamond(ctx, fx, fy, 4 + burnFade * 4, 7 + burnFade * 7, f % 2 === 0 ? '#f97316' : '#dc2626');
            pxDiamond(ctx, fx, fy + 1, 2 + burnFade * 2, 4 + burnFade * 3, '#fef08a');
          }
        }
      }

      // 2. FIRE BLAST (Fireball rush -> Iconic 5-Stroke 大 Blazing Kanji Star!)
      else if (style === 'fire_blast') {
        if (p < 0.34) {
          const t = p / 0.34;
          const bx = sx + vx * t;
          const by = sy + vy * t;
          pxDisc(ctx, bx, by, 10, '#dc2626');
          pxDisc(ctx, bx, by, 7, '#f97316');
          pxDisc(ctx, bx, by, 4, '#fef08a');
        }
        if (p >= 0.26) {
          const kP = Math.min(1, (p - 0.26) / 0.74);
          const sc = 0.4 + Math.sin(kP * Math.PI) * 1.1;
          const r = 28 * sc;
          // Draw blazing 火 / 大 fire-blast star
          pxLine(ctx, tx - r, ty - r * 0.25, tx + r, ty - r * 0.25, 6, '#dc2626');
          pxLine(ctx, tx - r, ty - r * 0.25, tx + r, ty - r * 0.25, 3, '#fde047');
          pxLine(ctx, tx, ty - r, tx, ty + r * 0.35, 6, '#dc2626');
          pxLine(ctx, tx, ty - r, tx, ty + r * 0.35, 3, '#ffffff');
          pxLine(ctx, tx, ty - r * 0.2, tx - r * 0.9, ty + r * 0.95, 6, '#f97316');
          pxLine(ctx, tx, ty - r * 0.2, tx - r * 0.9, ty + r * 0.95, 2, '#fef08a');
          pxLine(ctx, tx, ty - r * 0.2, tx + r * 0.9, ty + r * 0.95, 6, '#f97316');
          pxLine(ctx, tx, ty - r * 0.2, tx + r * 0.9, ty + r * 0.95, 2, '#fef08a');

          for (let s = 0; s < 10; s++) {
            const a = (s / 10) * Math.PI * 2 + p * 7;
            pxFill(ctx, tx + Math.cos(a) * r * 1.15, ty + Math.sin(a) * r * 0.95, 3, 3, '#fde047');
          }
        }
      }

      // 3. WATER GUN / HYDRO PUMP (Pressurized helical high-pressure water torrent + splash crown)
      else if (style === 'water_gun' || style === 'hydro_pump') {
        const isHydro = style === 'hydro_pump';
        const segs = isHydro ? 28 : 20;
        const reach = Math.min(1, p * 1.7);

        // Twin helical pressurized jet stream
        for (let i = 0; i < segs; i++) {
          const frac = i / segs;
          if (frac > reach) continue;
          const helixOffset = Math.sin(frac * 12 - p * 32) * (isHydro ? 7 : 3.5);
          const bx1 = sx + vx * frac + nx * helixOffset;
          const by1 = sy + vy * frac + ny * helixOffset;
          const bx2 = sx + vx * frac - nx * helixOffset;
          const by2 = sy + vy * frac - ny * helixOffset;
          const w = isHydro ? 6.5 : 3.8;

          pxDisc(ctx, bx1, by1, w, '#0284c7');
          pxDisc(ctx, bx1, by1, w * 0.6, '#7dd3fc');
          if (isHydro) {
            pxDisc(ctx, bx2, by2, w * 0.85, '#0ea5e9');
          }
          if (i % 3 === 0) {
            pxFill(ctx, bx1 - 1, by1 - 1, 2, 2, '#ffffff');
          }
        }

        // Expanding pressurized water rings along Hydro Pump beam
        if (isHydro && p > 0.15) {
          for (let r = 0; r < 3; r++) {
            const rp = ((p * 2.2 + r * 0.33) % 1) * reach;
            pxRing(ctx, sx + vx * rp, sy + vy * rp, 8 + r * 2, 2, '#e0f2fe');
          }
        }

        // Violent water splash crown & rebounding droplets on target
        if (p > 0.32) {
          const sp = (p - 0.32) / 0.68;
          pxRing(ctx, tx, ty + 8, 6 + sp * (isHydro ? 24 : 16), 2, '#7dd3fc');
          const drops = isHydro ? 14 : 9;
          for (let d = 0; d < drops; d++) {
            const ang = -Math.PI + (d / (drops - 1)) * Math.PI;
            const flyDist = sp * (isHydro ? 34 : 22);
            const dx = tx + Math.cos(ang) * flyDist;
            const dy = ty + Math.sin(ang) * flyDist * 0.9 + sp * sp * 18;
            pxDisc(ctx, dx, dy, isHydro ? 3 : 2, d % 2 === 0 ? '#ffffff' : '#38bdf8');
          }
        }
      }

      // 4. BUBBLE BEAM (Sinusoidal stream of shiny pixel bubbles popping in aqua rings)
      else if (style === 'bubble_beam') {
        const count = 14;
        for (let i = 0; i < count; i++) {
          const localP = p * 1.45 - i * 0.055;
          if (localP < 0 || localP > 1) continue;
          const sway = Math.sin(localP * 10 + i * 1.7) * 9;
          const bx = sx + vx * localP + nx * sway;
          const by = sy + vy * localP + ny * sway;
          const r = 3 + (i % 3) * 1.5;
          if (localP < 0.88) {
            pxDisc(ctx, bx, by, r, '#0284c7');
            pxDisc(ctx, bx, by, Math.max(1, r - 1), '#38bdf8');
            pxFill(ctx, bx - r * 0.4, by - r * 0.4, 2, 2, '#ffffff');
          } else {
            pxRing(ctx, bx, by, r + (localP - 0.88) * 45, 1, '#e0f2fe');
          }
        }
      }

      // 5. SURF (Massive rolling pixel tidal wave sweeping across arena)
      else if (style === 'surf') {
        const waveX = (p * 1.3 - 0.25) * W;
        const crestH = 54 + Math.sin(p * Math.PI) * 34;
        for (let x = 0; x < W; x += 4) {
          const distFront = waveX - x;
          if (distFront < 0 || distFront > 140) continue;
          const profile = Math.sin((distFront / 140) * Math.PI);
          const topY = H - crestH * profile - Math.sin(x * 0.14 + p * 18) * 5;
          pxFill(ctx, x, topY, 4, H - topY, '#0284c7');
          pxFill(ctx, x, topY, 4, 8, '#38bdf8');
          pxFill(ctx, x, topY, 4, 3, '#ffffff');
        }
        // Foam droplets above crest
        for (let f = 0; f < 10; f++) {
          pxFill(
            ctx,
            waveX - 20 - f * 9,
            H - crestH - Math.abs(Math.sin(p * 12 + f)) * 18,
            3,
            3,
            '#ffffff'
          );
        }
      }

      // 6. VINE WHIP (Dual curling thorny green vines with leaves uncoiling & snapping!)
      else if (style === 'vine_whip') {
        const extend = p < 0.45 ? p / 0.45 : p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
        const snap = p > 0.36 && p < 0.75 ? Math.sin((p - 0.36) * 28) * 14 : 0;

        for (let vIdx = 0; vIdx < 2; vIdx++) {
          const sign = vIdx === 0 ? 1 : -1;
          const pts = 26;
          let prevX = sx;
          let prevY = sy;
          for (let i = 1; i <= pts; i++) {
            const frac = (i / pts) * extend;
            const curve =
              Math.sin(frac * Math.PI * 2.2 + vIdx * 1.2 + p * 9) * (16 * (1 - frac * 0.45)) * sign +
              snap * frac * sign;
            const cx = sx + vx * frac + nx * curve;
            const cy = sy + vy * frac + ny * curve;
            pxLine(ctx, prevX, prevY, cx, cy, 4, '#15803d');
            pxLine(ctx, prevX, prevY, cx, cy, 2, '#4ade80');

            // Small sprouting pixel leaves along vine stem
            if (i % 5 === 0 && extend > 0.3) {
              pxDiamond(ctx, cx + nx * 4 * sign, cy + ny * 4 * sign, 3, 2, '#22c55e');
            }
            prevX = cx;
            prevY = cy;
          }
        }

        // Dual whip-crack impact burst & flying cut leaves
        if (p > 0.36) {
          const hitP = (p - 0.36) / 0.64;
          if (hitP < 0.45) {
            pxLine(ctx, tx - 20, ty - 14, tx + 20, ty + 14, 3, '#ecfccb');
            pxLine(ctx, tx + 18, ty - 16, tx - 18, ty + 16, 3, '#86efac');
          }
          for (let l = 0; l < 6; l++) {
            const a = (l / 6) * Math.PI * 2 + 0.4;
            pxDiamond(
              ctx,
              tx + Math.cos(a) * hitP * 28,
              ty + Math.sin(a) * hitP * 24,
              3,
              2,
              l % 2 === 0 ? '#22c55e' : '#bef264'
            );
          }
        }
      }

      // 7. RAZOR LEAF (Orbiting blades -> High-speed slicing emerald leaf squadron)
      else if (style === 'razor_leaf') {
        const count = 9;
        for (let i = 0; i < count; i++) {
          const delay = i * 0.04;
          const lp = Math.max(0, Math.min(1, (p - delay) / (1 - delay)));
          if (lp <= 0) continue;
          let lx: number;
          let ly: number;
          if (lp < 0.25) {
            const a = (i / count) * Math.PI * 2 + lp * 12;
            lx = sx + Math.cos(a) * 18;
            ly = sy - 10 + Math.sin(a) * 10;
          } else {
            const fly = (lp - 0.25) / 0.75;
            const spread = ((i % 3) - 1) * 12;
            lx = sx + vx * fly + nx * spread * (1 - fly * 0.5);
            ly = sy + vy * fly + ny * spread * (1 - fly * 0.5) - Math.sin(fly * Math.PI) * 14;
          }
          pxDiamond(ctx, lx, ly, 6, 3, '#16a34a');
          pxDiamond(ctx, lx, ly, 4, 1.5, '#bbf7d0');
          pxLine(ctx, lx - 5, ly, lx + 5, ly, 1, '#ffffff');
        }
      }

      // 8. GIGA DRAIN / BUG BITE (Wrap target + Reverse emerald life orbs flowing back to attacker!)
      else if (style === 'giga_drain' || style === 'bug_bite') {
        // Green vine roots / bite clamp on target
        if (p < 0.6) {
          pxRing(ctx, tx, ty, 16 - p * 12, 2, '#22c55e');
          pxDiamond(ctx, tx - 10, ty, 4, 7, '#84cc16');
          pxDiamond(ctx, tx + 10, ty, 4, 7, '#84cc16');
        }
        // Reverse siphon energy motes: Target -> Attacker
        for (let i = 0; i < 12; i++) {
          const lp = ((p * 1.4 - i * 0.05) + 1) % 1;
          if (p < i * 0.04) continue;
          const arc = Math.sin(lp * Math.PI) * ((i % 2 === 0 ? 1 : -1) * 18);
          const ox = tx + (sx - tx) * lp + nx * arc;
          const oy = ty + (sy - ty) * lp + ny * arc;
          pxDisc(ctx, ox, oy, 3.5, '#22c55e');
          pxDisc(ctx, ox, oy, 2, '#ecfccb');
        }
        // Healing pulse on attacker near end
        if (p > 0.55) {
          const hpP = (p - 0.55) / 0.45;
          pxRing(ctx, sx, sy, 8 + hpP * 18, 2, '#86efac');
          pxStar4(ctx, sx - 10, sy - hpP * 20, 4, '#ecfccb');
          pxStar4(ctx, sx + 12, sy - 6 - hpP * 18, 4, '#4ade80');
        }
      }

      // 9. ICE BEAM (Zigzagging jagged frost ray + exploding crystalline icicle prison!)
      else if (style === 'ice_beam') {
        const reach = Math.min(1, p * 1.65);
        const zigSegs = 12;
        let prevX = sx;
        let prevY = sy;
        for (let i = 1; i <= zigSegs; i++) {
          const frac = i / zigSegs;
          if (frac > reach) break;
          const zOff = i % 2 === 0 ? 7 : -7;
          const cx = sx + vx * frac + nx * zOff * (1 - frac * 0.3);
          const cy = sy + vy * frac + ny * zOff * (1 - frac * 0.3);
          pxLine(ctx, prevX, prevY, cx, cy, 5, '#0284c7');
          pxLine(ctx, prevX, prevY, cx, cy, 2, '#ffffff');
          prevX = cx;
          prevY = cy;
        }
        // Jagged ice crystal spikes erupting around target
        if (p > 0.35) {
          const ip = (p - 0.35) / 0.65;
          const spikeH = Math.sin(Math.min(1, ip * 1.2) * Math.PI) * 26;
          [-14, -5, 5, 14].forEach((ox, idx) => {
            const h = spikeH * (idx === 1 || idx === 2 ? 1.25 : 0.85);
            pxDiamond(ctx, tx + ox, ty + 10 - h * 0.5, 4.5, Math.max(2, h * 0.6), '#38bdf8');
            pxDiamond(ctx, tx + ox, ty + 10 - h * 0.5, 2, Math.max(1, h * 0.45), '#ffffff');
          });
          for (let s = 0; s < 8; s++) {
            const a = (s / 8) * Math.PI * 2;
            pxDiamond(ctx, tx + Math.cos(a) * ip * 30, ty + Math.sin(a) * ip * 22, 3, 3, '#e0f2fe');
          }
        }
      }

      // 10. BLIZZARD (Arctic gale streaks + diagonal jagged ice spears & snowflakes)
      else if (style === 'blizzard') {
        for (let w = 0; w < 6; w++) {
          const wy = 24 + w * 24;
          const wx = ((p * 420 + w * 55) % (W + 80)) - 40;
          pxLine(ctx, isPlayer ? wx - 35 : W - wx + 35, wy + 12, isPlayer ? wx + 35 : W - wx - 35, wy - 12, 2, '#bae6fd');
        }
        for (let i = 0; i < 14; i++) {
          const lp = (p * 1.4 + i * 0.07) % 1;
          const sx0 = isPlayer ? -20 : W + 20;
          const sy0 = 15 + ((i * 29) % 130);
          const dx = sx0 + (isPlayer ? 1 : -1) * lp * (W + 40);
          const dy = sy0 + (isPlayer ? -30 : 30) * lp;
          pxDiamond(ctx, dx, dy, 6, 3, '#67e8f9');
          pxStar4(ctx, dx, dy, 4, '#ffffff');
        }
        if (p > 0.3) {
          const fp = (p - 0.3) / 0.7;
          [-12, 0, 12].forEach(ox => {
            pxDiamond(ctx, tx + ox, ty, 5 * Math.sin(fp * Math.PI), 16 * Math.sin(fp * Math.PI), '#a5f3fc');
          });
        }
      }

      // 11. THUNDER SHOCK / THUNDERBOLT / THUNDER / VOLT TACKLE
      else if (
        style === 'thunder_shock' ||
        style === 'thunderbolt' ||
        style === 'thunder' ||
        style === 'volt_tackle'
      ) {
        if (style === 'volt_tackle') {
          const dashP = Math.min(1, p * 2.1);
          pxLine(ctx, sx, sy, sx + vx * dashP, sy + vy * dashP, 7, '#eab308');
          pxLine(ctx, sx, sy, sx + vx * dashP, sy + vy * dashP, 3, '#ffffff');
        }
        const bolts = style === 'thunder' ? 3 : style === 'thunderbolt' ? 2 : 1;
        for (let b = 0; b < bolts; b++) {
          const bxStart = tx + (b - (bolts - 1) / 2) * 18;
          let cx = bxStart;
          let cy = 0;
          const segs = 7;
          for (let s = 1; s <= segs; s++) {
            const nextY = (ty / segs) * s;
            const jitter = Math.sin(p * 60 + s * 4 + b * 3) * (style === 'thunder' ? 12 : 8);
            const nextX = bxStart + (s === segs ? 0 : jitter);
            pxLine(ctx, cx, cy, nextX, nextY, style === 'thunder' ? 6 : 4, '#eab308');
            pxLine(ctx, cx, cy, nextX, nextY, 2, '#ffffff');
            cx = nextX;
            cy = nextY;
          }
        }
        // Electric shock cage around target
        for (let z = 0; z < 6; z++) {
          const a = (z / 6) * Math.PI * 2 + p * 18;
          const r = 14 + Math.sin(p * 30 + z) * 5;
          pxLine(
            ctx,
            tx + Math.cos(a) * r,
            ty + Math.sin(a) * r,
            tx + Math.cos(a + 0.9) * r,
            ty + Math.sin(a + 0.9) * r,
            2,
            z % 2 === 0 ? '#fef08a' : '#ffffff'
          );
        }
      }

      // 12. EARTHQUAKE / DIG / ROCK THROW / ROCK SLIDE
      else if (style === 'earthquake' || style === 'dig') {
        const crackP = Math.min(1, p * 1.4);
        // Jagged tectonic fissures splitting open
        [-26, -8, 10, 26].forEach((ox, idx) => {
          const h = Math.sin(Math.min(1, p * 1.25) * Math.PI) * (idx % 2 === 0 ? 28 : 20);
          pxDiamond(ctx, tx + ox, ty + 14 - h * 0.45, 5, Math.max(2, h * 0.55), '#78350f');
          pxDiamond(ctx, tx + ox, ty + 14 - h * 0.45, 3, Math.max(1, h * 0.4), '#f59e0b');
        });
        // Criss-crossing seismic ground crack line
        pxLine(ctx, tx - 38 * crackP, ty + 14, tx + 38 * crackP, ty + 14, 3, '#451a03');
        pxLine(ctx, tx - 32 * crackP, ty + 14, tx + 32 * crackP, ty + 14, 1, '#fde047');
        if (style === 'dig' && p < 0.45) {
          pxDisc(ctx, sx, sy + 12, 12, '#78350f');
        }
      } else if (style === 'rock_throw' || style === 'rock_slide') {
        const rocks = style === 'rock_slide' ? 6 : 2;
        for (let r = 0; r < rocks; r++) {
          const lp = Math.max(0, Math.min(1, p * 1.35 - r * 0.08));
          const rx = tx + (r - (rocks - 1) / 2) * 11;
          const ry = lp < 0.7 ? -10 + (ty + 10) * (lp / 0.7) : ty + (lp - 0.7) * 12;
          pxDisc(ctx, rx, ry, style === 'rock_slide' ? 7 : 9, '#57534e');
          pxDisc(ctx, rx - 1, ry - 1, style === 'rock_slide' ? 5 : 6, '#a8a29e');
          pxFill(ctx, rx - 3, ry - 3, 3, 2, '#e7e5e4');
        }
      }

      // 13. HYPER BEAM / SOLAR BEAM (Charging rays + Screen-cleaving Plasma Beam + Sonic Rings)
      else if (style === 'hyper_beam' || style === 'solar_beam') {
        const isSolar = style === 'solar_beam';
        if (p < 0.28) {
          const cp = 1 - p / 0.28;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + p * 6;
            pxDisc(ctx, sx + Math.cos(a) * cp * 28, sy + Math.sin(a) * cp * 28, 3, isSolar ? '#86efac' : '#fde047');
          }
        }
        if (p >= 0.2) {
          const bp = (p - 0.2) / 0.8;
          const reach = Math.min(1, bp * 2.2);
          const beamW = Math.sin(bp * Math.PI) * 18 + 3;
          pxLine(ctx, sx, sy, sx + vx * reach, sy + vy * reach, beamW, isSolar ? '#16a34a' : '#f59e0b');
          pxLine(ctx, sx, sy, sx + vx * reach, sy + vy * reach, beamW * 0.55, isSolar ? '#86efac' : '#fef08a');
          pxLine(ctx, sx, sy, sx + vx * reach, sy + vy * reach, beamW * 0.24, '#ffffff');
          [0.3, 0.6, 0.9].forEach(rp => {
            if (reach >= rp) {
              pxRing(ctx, sx + vx * rp, sy + vy * rp, beamW * 0.75, 2, '#ffffff');
            }
          });
        }
      }

      // 14. SLASHES / CLAWS / CHOPS / BITE / CRUNCH / IRON TAIL
      else if (
        style === 'slash' ||
        style === 'karate_chop' ||
        style === 'cross_chop' ||
        style === 'x_scissor' ||
        style === 'metal_claw' ||
        style === 'dragon_claw' ||
        style === 'iron_tail'
      ) {
        const cutP = Math.min(1, p * 1.65);
        if (style === 'cross_chop' || style === 'x_scissor') {
          pxLine(ctx, tx - 22, ty - 20, tx - 22 + 44 * cutP, ty - 20 + 40 * cutP, 5, theme.primary);
          pxLine(ctx, tx - 22, ty - 20, tx - 22 + 44 * cutP, ty - 20 + 40 * cutP, 2, '#ffffff');
          pxLine(ctx, tx + 22, ty - 20, tx + 22 - 44 * cutP, ty - 20 + 40 * cutP, 5, theme.secondary);
          pxLine(ctx, tx + 22, ty - 20, tx + 22 - 44 * cutP, ty - 20 + 40 * cutP, 2, '#ffffff');
        } else if (style === 'iron_tail') {
          const swingAng = -1.4 + p * 3.0;
          const tailX = tx + Math.cos(swingAng) * 26;
          const tailY = ty + Math.sin(swingAng) * 20;
          pxLine(ctx, tx - 14, ty - 16, tailX, tailY, 7, '#94a3b8');
          pxLine(ctx, tx - 14, ty - 16, tailX, tailY, 3, '#ffffff');
        } else {
          [-10, 0, 10].forEach((off, idx) => {
            const subP = Math.max(0, Math.min(1, cutP * 1.2 - idx * 0.12));
            pxLine(ctx, tx - 18 + off, ty - 18 + off, tx - 18 + off + 34 * subP, ty - 18 + off + 34 * subP, 4, theme.primary);
            pxLine(ctx, tx - 18 + off, ty - 18 + off, tx - 18 + off + 34 * subP, ty - 18 + off + 34 * subP, 1.5, '#ffffff');
          });
        }
        pxStar4(ctx, tx + 8, ty - 8, 7 * Math.sin(p * Math.PI), theme.core);
      } else if (style === 'bite' || style === 'crunch') {
        const clamp = p < 0.45 ? p / 0.45 : Math.max(0, 1 - (p - 0.45) / 0.55);
        const gap = 22 * (1 - Math.sin(clamp * Math.PI * 0.85));
        const fangCol = style === 'crunch' ? '#c084fc' : '#ffffff';
        [-14, -4, 6, 16].forEach(ox => {
          pxDiamond(ctx, tx + ox, ty - 8 - gap, 3, 8, fangCol);
          pxDiamond(ctx, tx + ox, ty + 8 + gap, 3, 8, fangCol);
        });
        if (gap < 6) {
          pxRing(ctx, tx, ty, 16, 2, theme.primary);
        }
      }

      // 15. PSYCHIC / CONFUSION / HYPNOSIS (Concentric expanding distortion waves)
      else if (style === 'psychic' || style === 'confusion' || style === 'hypnosis') {
        for (let r = 0; r < 4; r++) {
          const rp = (p * 1.4 - r * 0.14 + 1) % 1;
          const cx = style === 'psychic' ? tx : sx + vx * rp;
          const cy = style === 'psychic' ? ty : sy + vy * rp;
          pxRing(ctx, cx, cy, 5 + rp * 24, 2, r % 2 === 0 ? '#ec4899' : '#f0abfc');
        }
      }

      // 16. SHADOW BALL / LICK (Swirling void vortex tendrils -> dark ghost eruption!)
      else if (style === 'shadow_ball' || style === 'lick') {
        if (style === 'shadow_ball') {
          const fly = Math.min(1, p * 1.55);
          const bx = sx + vx * fly;
          const by = sy + vy * fly;
          if (fly < 0.95) {
            pxDisc(ctx, bx, by, 10, '#581c87');
            pxDisc(ctx, bx, by, 7, '#09090b');
            for (let w = 0; w < 6; w++) {
              const a = (w / 6) * Math.PI * 2 + p * 16;
              pxDisc(ctx, bx + Math.cos(a) * 10, by + Math.sin(a) * 10, 2.5, '#c084fc');
            }
          }
          if (p > 0.5) {
            const ep = (p - 0.5) / 0.5;
            pxRing(ctx, tx, ty, 6 + ep * 28, 3, '#9333ea');
            for (let w = 0; w < 8; w++) {
              const a = (w / 8) * Math.PI * 2 + ep * 4;
              pxDisc(ctx, tx + Math.cos(a) * ep * 28, ty + Math.sin(a) * ep * 24, 3, '#1e1b4b');
            }
          }
        } else {
          pxLine(ctx, tx - 14, ty - 14, tx + 14, ty + 12, 6, '#9333ea');
          pxLine(ctx, tx + 14, ty - 12, tx - 14, ty + 14, 4, '#c084fc');
          pxStar4(ctx, tx, ty, 8, '#fef08a');
        }
      }

      // 17. SLUDGE BOMB / TOXIC (Arcing acid globs bursting into toxic splatters & bubbles)
      else if (style === 'sludge_bomb' || style === 'toxic') {
        for (let b = 0; b < 4; b++) {
          const lp = Math.max(0, Math.min(1, p * 1.5 - b * 0.1));
          const bx = sx + vx * lp + (b - 1.5) * 4;
          const by = sy + vy * lp - Math.sin(lp * Math.PI) * 26;
          if (lp < 0.85) {
            pxDisc(ctx, bx, by, 5.5, '#7e22ce');
            pxDisc(ctx, bx - 1, by - 1, 2.5, '#84cc16');
          } else {
            pxDisc(ctx, tx + (b - 1.5) * 8, ty + 6, 6, '#a855f7');
            pxDisc(ctx, tx + (b - 1.5) * 8, ty - (lp - 0.85) * 90, 3, '#bef264');
          }
        }
      }

      // 18. GUST / WING ATTACK / PECK / PIN MISSILE / POISON STING / OUTRAGE / FAIRY WIND / MOONBLAST
      else if (style === 'gust') {
        for (let ring = 0; ring < 7; ring++) {
          const yOff = 14 - ring * 7;
          const rad = 6 + ring * 2.5;
          const sway = Math.sin(p * 18 + ring * 1.1) * rad;
          pxLine(ctx, tx + sway - rad * 0.6, ty + yOff, tx + sway + rad * 0.6, ty + yOff, 3, ring % 2 === 0 ? '#e2e8f0' : '#7dd3fc');
        }
      } else if (style === 'wing_attack' || style === 'peck' || style === 'pin_missile' || style === 'poison_sting') {
        const count = style === 'wing_attack' ? 3 : 7;
        for (let i = 0; i < count; i++) {
          const lp = Math.max(0, Math.min(1, p * 1.65 - i * 0.06));
          if (lp <= 0) continue;
          const spread = (i - (count - 1) / 2) * (style === 'wing_attack' ? 9 : 5);
          const x1 = sx + vx * lp + nx * spread;
          const y1 = sy + vy * lp + ny * spread;
          const x0 = sx + vx * Math.max(0, lp - 0.22) + nx * spread;
          const y0 = sy + vy * Math.max(0, lp - 0.22) + ny * spread;
          pxLine(ctx, x0, y0, x1, y1, style === 'wing_attack' ? 4 : 2.5, theme.primary);
          pxLine(ctx, x0, y0, x1, y1, 1.5, '#ffffff');
        }
      } else if (style === 'outrage') {
        const flameR = Math.sin(p * Math.PI) * 28;
        [-14, 0, 14].forEach((ox, idx) => {
          pxDiamond(ctx, tx + ox, ty, 6, Math.max(2, flameR), idx === 1 ? '#6366f1' : '#f43f5e');
          pxDiamond(ctx, tx + ox, ty, 2.5, Math.max(1, flameR * 0.65), '#ffffff');
        });
      } else if (style === 'fairy_wind' || style === 'moonblast') {
        if (style === 'moonblast') {
          pxDisc(ctx, tx - 14, 24, 15 * Math.sin(p * Math.PI), '#fbcfe8');
          pxLine(ctx, tx - 14, 24, tx, ty, 8 * Math.sin(p * Math.PI), '#f472b6');
        }
        for (let s = 0; s < 10; s++) {
          const lp = (p * 1.4 - s * 0.06 + 1) % 1;
          const swirl = Math.sin(lp * 10 + s) * 14;
          pxStar4(ctx, sx + vx * lp + nx * swirl, sy + vy * lp + ny * swirl, 4, s % 2 === 0 ? '#fbcfe8' : '#fef08a');
        }
      }

      // 19. BUFF AURA & DEBUFF PULSE
      else if (style === 'buff_aura') {
        for (let i = 0; i < 8; i++) {
          const barY = sy + 16 - ((p * 55 + i * 7) % 44);
          const barX = sx + (i - 3.5) * 6;
          pxFill(ctx, barX, barY, 2, 8, i % 2 === 0 ? '#fef08a' : theme.primary);
        }
        pxRing(ctx, sx, sy, 10 + p * 16, 2, '#fef08a');
      } else if (style === 'debuff_pulse') {
        for (let r = 0; r < 3; r++) {
          const rad = Math.max(3, 30 - ((p * 32 + r * 9) % 28));
          pxRing(ctx, tx, ty, rad, 2, r % 2 === 0 ? '#f43f5e' : theme.primary);
        }
      }

      // 20. TACKLE / QUICK DASH / DOUBLE-EDGE (Kinetic Speed-Lines & Starburst Impact — zero generic orb!)
      else {
        const dashP = Math.min(1, p * 2.0);
        for (let s = -2; s <= 2; s++) {
          const lp = Math.max(0, dashP - Math.abs(s) * 0.06);
          const ox = nx * s * 6;
          const oy = ny * s * 6;
          pxLine(ctx, sx + ox, sy + oy, sx + vx * lp + ox, sy + vy * lp + oy, s === 0 ? 3 : 1.5, s === 0 ? '#ffffff' : theme.secondary);
        }
        if (p > 0.35) {
          const burst = Math.sin(((p - 0.35) / 0.65) * Math.PI);
          pxStar4(ctx, tx, ty, 16 * burst, '#ffffff');
          pxRing(ctx, tx, ty, 20 * burst, 2, theme.secondary);
        }
      }

      if (p < 1) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeFX, enabled, durationMs]);

  if (!enabled || !activeFX) return null;

  const theme = TYPE_FX_THEME[activeFX.moveType] || TYPE_FX_THEME.Normal;

  return (
    <AnimatePresence mode="wait">
      <div
        ref={hostRef}
        key={activeFX.id}
        className="absolute inset-0 pointer-events-none z-25 overflow-hidden pixelated"
      >
        {/* Crisp Low-Resolution Upscaled Pixel-Art Canvas (Zero Anti-Aliasing) */}
        <canvas
          ref={canvasRef}
          className="w-full h-full pixelated block"
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Compact Retro Pixel Callout Banner */}
        <motion.div
          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 px-3 py-1 bg-zinc-950 border-2 shadow-2xl max-w-[92%]"
          style={{ borderColor: theme.primary, boxShadow: theme.glow }}
          initial={{ y: 16, opacity: 0, scale: 0.92 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 8, opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <span className="text-sm">{theme.icon}</span>
          <span className="text-[11px] sm:text-xs font-black uppercase tracking-wide text-zinc-100 whitespace-nowrap">
            {activeFX.actorName}{' '}
            <span className="text-zinc-400 font-semibold">usou</span>{' '}
            <span style={{ color: theme.secondary }}>{activeFX.moveName}!</span>
          </span>
          {activeFX.missed && (
            <span className="text-[9px] font-mono font-black px-1.5 py-0.5 bg-zinc-800 border border-zinc-500 text-zinc-200">
              ERROU
            </span>
          )}
          {activeFX.multiHitCount && activeFX.multiHitCount > 1 && (
            <span className="text-[9px] font-mono font-black px-1.5 py-0.5 bg-lime-950 border border-lime-400 text-lime-200">
              🎯 {activeFX.multiHitCount}x HITS
            </span>
          )}
          {activeFX.effectiveness !== undefined && activeFX.effectiveness >= 2 && (
            <span className="text-[9px] font-mono font-black px-1.5 py-0.5 bg-emerald-950 border border-emerald-400 text-emerald-200">
              ⚡ SUPER EFETIVO!
            </span>
          )}
          {activeFX.effectiveness === 0 && (
            <span className="text-[9px] font-mono font-black px-1.5 py-0.5 bg-zinc-900 border border-zinc-500 text-zinc-300">
              🚫 SEM EFEITO
            </span>
          )}
          {activeFX.isCrit && (
            <span className="text-[9px] font-mono font-black px-1.5 py-0.5 bg-rose-950 border border-rose-400 text-rose-100">
              💥 CRÍTICO!
            </span>
          )}
          {activeFX.statusApplied && STATUS_TAG_META[activeFX.statusApplied] && (
            <span className={`text-[9px] font-mono font-black px-1.5 py-0.5 border ${STATUS_TAG_META[activeFX.statusApplied].cls}`}>
              {STATUS_TAG_META[activeFX.statusApplied].label}
            </span>
          )}
          {activeFX.statChangeText && (
            <span className="text-[9px] font-mono font-black px-1.5 py-0.5 bg-cyan-950 border border-cyan-400 text-cyan-200">
              {activeFX.statChangeText}
            </span>
          )}
          {activeFX.healAmount && activeFX.healAmount > 0 && (
            <span className="text-[9px] font-mono font-black px-1.5 py-0.5 bg-emerald-950 border border-emerald-400 text-emerald-200">
              💚 +{activeFX.healAmount} HP
            </span>
          )}
          {activeFX.recoilDamage && activeFX.recoilDamage > 0 && (
            <span className="text-[9px] font-mono font-black px-1.5 py-0.5 bg-orange-950 border border-orange-400 text-orange-200">
              💢 -{activeFX.recoilDamage} RECUO
            </span>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
