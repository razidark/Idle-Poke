import React, { useMemo, useEffect, useRef } from 'react';
import { WeatherType, TimeOfDay } from '../types';
import { getRoutePrimaryWeather, getWeatherInfo, getRealTimeOfDay } from '../engine/weather';

interface WeatherEngineProps {
  routeNumber: number;
  routeType?: string;
  weather?: WeatherType;
  timeOfDay?: TimeOfDay;
  enabled?: boolean;
  showBadge?: boolean;
}

export const WeatherEngine: React.FC<WeatherEngineProps> = ({
  routeNumber,
  routeType = 'route',
  weather,
  timeOfDay,
  enabled = true,
  showBadge = false
}) => {
  if (!enabled) return null;

  const tod = timeOfDay || getRealTimeOfDay();
  const activeWeather: WeatherType = weather || getRoutePrimaryWeather(routeNumber, tod);
  const weatherInfo = getWeatherInfo(activeWeather, routeNumber, tod);
  const isGym = routeType === 'gym';
  const isRaid = routeType === 'raid';

  // Deterministic snowflake pool for Snow / Hail
  const snowFlakes = useMemo(() => {
    return Array.from({ length: 36 }).map((_, i) => ({
      id: i,
      left: `${(i * 2.8 + 1) % 98}%`,
      size: 2.5 + (i % 5) * 1.8,
      duration: `${2.2 + (i % 6) * 0.45}s`,
      delay: `${(i * 0.17) % 2.5}s`,
      driftX: `${((i % 7) - 3) * 18}px`,
      opacity: 0.5 + (i % 4) * 0.15,
      isCrystal: i % 3 === 0
    }));
  }, []);

  // Sandstorm dust streaks and whirling grit
  const sandGrit = useMemo(() => {
    return Array.from({ length: 30 }).map((_, i) => ({
      id: i,
      top: `${(i * 3.3 + 2) % 95}%`,
      width: `${24 + (i % 6) * 18}px`,
      height: `${1.5 + (i % 3) * 1.2}px`,
      duration: `${0.45 + (i % 5) * 0.12}s`,
      delay: `${(i * 0.09) % 1.5}s`,
      opacity: 0.4 + (i % 4) * 0.15,
      color: i % 2 === 0 ? '#d97706' : '#b45309'
    }));
  }, []);

  // Intense Sun heat motes & solar flares
  const sunMotes = useMemo(() => {
    return Array.from({ length: 24 }).map((_, i) => ({
      id: i,
      left: `${(i * 4.2 + 2) % 96}%`,
      size: `${3 + (i % 4) * 2.2}px`,
      duration: `${1.8 + (i % 5) * 0.4}s`,
      delay: `${(i * 0.22) % 2.2}s`,
      driftX: `${((i % 5) - 2) * 22}px`
    }));
  }, []);

  // Raindrops
  const rainDrops = useMemo(() => {
    return Array.from({ length: 32 }).map((_, i) => ({
      id: i,
      left: `${(i * 3.1 + 1) % 99}%`,
      height: `${22 + (i % 4) * 10}px`,
      duration: `${0.32 + (i % 4) * 0.08}s`,
      delay: `${(i * 0.12) % 1.2}s`
    }));
  }, []);

  return (
    <div className="weather-engine-container absolute inset-0 pointer-events-none overflow-hidden z-15 select-none">
      {/* Stadium Arena Floodlights in Gyms and Legendary Raids */}
      {(isGym || isRaid) && (
        <>
          <div className="absolute -top-16 left-1/6 w-44 h-80 bg-gradient-to-b from-amber-300/15 via-yellow-200/5 to-transparent -rotate-15 blur-lg mix-blend-screen" />
          <div className="absolute -top-16 right-1/6 w-44 h-80 bg-gradient-to-b from-cyan-300/15 via-blue-200/5 to-transparent rotate-15 blur-lg mix-blend-screen" />
        </>
      )}

      {/* =========================================================================
          1. SNOW & HAIL (NEVE & NEVASCA ÁRTICA)
          ========================================================================= */}
      {activeWeather === 'Hail' && (
        <div className="weather-snow absolute inset-0">
          {/* Frosty Cyan/White Environmental Gradient */}
          <div className="absolute inset-0 bg-gradient-to-b from-sky-400/15 via-cyan-950/10 to-blue-950/30 mix-blend-screen" />

          {/* Ice Crystal Vignette around the arena edges */}
          <div
            className="absolute inset-0"
            style={{
              boxShadow: 'inset 0 0 50px rgba(186, 230, 253, 0.45), inset 0 0 15px rgba(255, 255, 255, 0.3)'
            }}
          />

          {/* Drifting Snow Fog Bank */}
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-cyan-100/15 via-sky-200/5 to-transparent blur-md" />

          {/* Multi-layered Falling Snowflakes and Ice Crystals */}
          {snowFlakes.map(flake => (
            <div
              key={flake.id}
              className="absolute -top-4 rounded-full bg-white shadow-[0_0_8px_#a5f3fc] animate-leaf"
              style={{
                left: flake.left,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                opacity: flake.opacity,
                animationDelay: flake.delay,
                // @ts-ignore
                '--duration': flake.duration,
                '--drift-x': flake.driftX
              } as React.CSSProperties}
            >
              {flake.isCrystal && (
                <div className="w-full h-full rotate-45 border border-cyan-200/80 bg-white" />
              )}
            </div>
          ))}

          {/* Horizontal Icy Wind Streaks */}
          {[0, 1, 2, 3].map(w => (
            <div
              key={`icy-wind-${w}`}
              className="absolute h-0.5 bg-gradient-to-r from-transparent via-cyan-100/40 to-transparent rounded-full animate-sandstorm"
              style={{
                top: `${18 + w * 22}%`,
                left: '-15%',
                width: '120px',
                // @ts-ignore
                '--duration': `${1.1 + w * 0.3}s`,
                animationDelay: `${w * 0.4}s`
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}

      {/* =========================================================================
          2. INTENSE SUN (SOL INTENSO / HEAT SHIMMER / SOLAR CORONA)
          ========================================================================= */}
      {activeWeather === 'Sunny' && (
        <div className="weather-sunny absolute inset-0">
          {/* Warm Solar Radiance Tint */}
          <div className="absolute inset-0 bg-gradient-to-tr from-amber-600/15 via-orange-500/10 to-yellow-200/25 mix-blend-screen" />

          {/* Blazing Sun Corona in Upper Right */}
          <div className="absolute -top-12 -right-12 w-52 h-52 rounded-full bg-gradient-radial from-yellow-100 via-amber-300/40 to-transparent blur-2xl opacity-90" />
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-yellow-200/50 blur-lg" />

          {/* Searing God Rays / Solar Beams radiating downward */}
          <div className="absolute -top-20 right-10 w-28 h-96 bg-gradient-to-b from-yellow-200/22 via-amber-300/10 to-transparent rotate-26 blur-sm origin-top" />
          <div className="absolute -top-20 right-36 w-20 h-80 bg-gradient-to-b from-amber-200/18 via-orange-300/8 to-transparent rotate-26 blur-sm origin-top" />
          <div className="absolute -top-20 right-60 w-16 h-72 bg-gradient-to-b from-yellow-300/14 via-amber-400/6 to-transparent rotate-26 blur-sm origin-top" />

          {/* Ground Heat Haze / Thermal Distortion Shimmer */}
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-amber-500/18 via-yellow-400/6 to-transparent blur-md" />

          {/* Rising Heat Particles & Golden Amber Dust Motes */}
          {sunMotes.map(mote => (
            <div
              key={mote.id}
              className="absolute bottom-0 rounded-full bg-amber-300 shadow-[0_0_10px_#f59e0b] animate-ember"
              style={{
                left: mote.left,
                width: mote.size,
                height: mote.size,
                animationDelay: mote.delay,
                // @ts-ignore
                '--duration': mote.duration,
                '--drift-x': mote.driftX
              } as React.CSSProperties}
            />
          ))}

          {/* Subtle Chromatic Lens Flare Orb */}
          <div className="absolute top-1/4 right-1/3 w-8 h-8 rounded-full bg-cyan-200/30 blur-sm mix-blend-screen" />
          <div className="absolute top-1/3 right-1/2 w-4 h-4 rounded-full bg-rose-300/35 blur-xs mix-blend-screen" />
        </div>
      )}

      {/* =========================================================================
          3. SANDSTORM (TEMPESTADE DE AREIA / DESERT DUST)
          ========================================================================= */}
      {activeWeather === 'Sandstorm' && (
        <div className="weather-sandstorm absolute inset-0">
          {/* Desert Ochre Ambient Haze */}
          <div className="absolute inset-0 bg-gradient-to-r from-amber-900/35 via-yellow-800/20 to-stone-900/35 mix-blend-screen" />

          {/* Rolling Volumetric Dust Clouds */}
          <div className="absolute inset-x-0 top-1/4 h-32 bg-gradient-to-r from-transparent via-amber-600/18 to-transparent blur-xl" />
          <div className="absolute inset-x-0 bottom-8 h-36 bg-gradient-to-r from-amber-700/20 via-yellow-700/15 to-stone-800/20 blur-2xl" />

          {/* High-Velocity Horizontal Sand Streaks */}
          {sandGrit.map(grit => (
            <div
              key={grit.id}
              className="absolute rounded-full shadow-[0_0_6px_#d97706] animate-sandstorm"
              style={{
                top: grit.top,
                left: '-15%',
                width: grit.width,
                height: grit.height,
                backgroundColor: grit.color,
                opacity: grit.opacity,
                animationDelay: grit.delay,
                // @ts-ignore
                '--duration': grit.duration
              } as React.CSSProperties}
            />
          ))}

          {/* Swirling Grit Particles and Flying Sand Grains */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map(g => (
            <div
              key={`grit-${g}`}
              className="absolute w-2 h-2 rounded-full bg-amber-400/90 shadow-[0_0_6px_#f59e0b] animate-sandstorm"
              style={{
                top: `${(g * 11 + 7) % 90}%`,
                left: '-10%',
                // @ts-ignore
                '--duration': `${0.55 + (g % 3) * 0.15}s`,
                animationDelay: `${g * 0.15}s`
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}

      {/* =========================================================================
          4. RAIN (CHUVA TORRENCIAL)
          ========================================================================= */}
      {activeWeather === 'Rain' && (
        <div className="weather-rain absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-b from-sky-950/35 via-blue-900/15 to-cyan-950/25" />
          {rainDrops.map(drop => (
            <div
              key={drop.id}
              className="absolute -top-4 w-[1.5px] bg-gradient-to-b from-transparent via-cyan-200/80 to-sky-100/95 rounded-full animate-rain"
              style={{
                left: drop.left,
                height: drop.height,
                animationDelay: drop.delay,
                // @ts-ignore
                '--duration': drop.duration
              } as React.CSSProperties}
            />
          ))}
          {/* Ground Splash ripples */}
          <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-cyan-400/10 to-transparent blur-xs" />
        </div>
      )}

      {/* =========================================================================
          5. THUNDERSTORM (TEMPESTADE ELÉTRICA)
          ========================================================================= */}
      {activeWeather === 'Thunderstorm' && (
        <div className="weather-thunderstorm absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/45 via-slate-900/25 to-yellow-950/15" />
          <div className="absolute inset-0 bg-yellow-100/15 animate-electric-flash" />
          {rainDrops.map(drop => (
            <div
              key={drop.id}
              className="absolute -top-4 w-[1.5px] bg-gradient-to-b from-transparent via-cyan-200/80 to-yellow-200/90 rounded-full animate-rain"
              style={{
                left: drop.left,
                height: drop.height,
                animationDelay: drop.delay,
                // @ts-ignore
                '--duration': `${parseFloat(drop.duration) * 0.85}s`
              } as React.CSSProperties}
            />
          ))}
          {/* Crackling Electric Sparks */}
          {[0, 1, 2, 3, 4].map(s => (
            <div
              key={`spark-${s}`}
              className="absolute rounded-full bg-yellow-300 shadow-[0_0_14px_#fde047] animate-ping"
              style={{
                left: `${(s * 19 + 8) % 92}%`,
                top: `${(s * 23 + 12) % 80}%`,
                width: '3.5px',
                height: '3.5px',
                animationDuration: `${1.1 + (s % 3) * 0.4}s`,
                animationDelay: `${s * 0.3}s`
              }}
            />
          ))}
        </div>
      )}

      {/* =========================================================================
          6. FOG (NEBLINA MÍSTICA)
          ========================================================================= */}
      {activeWeather === 'Fog' && (
        <div className="weather-fog absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-t from-purple-950/30 via-slate-300/10 to-indigo-950/25" />
          <div className="absolute inset-x-0 bottom-4 h-28 bg-gradient-to-r from-transparent via-purple-200/22 to-transparent blur-xl" />
          <div className="absolute inset-x-0 top-8 h-24 bg-gradient-to-r from-transparent via-fuchsia-300/16 to-transparent blur-xl" />
          {sunMotes.slice(0, 10).map(m => (
            <div
              key={`ghost-orb-${m.id}`}
              className="absolute bottom-2 rounded-full bg-purple-300/60 shadow-[0_0_12px_#c084fc] animate-ember"
              style={{
                left: m.left,
                width: '4.5px',
                height: '4.5px',
                animationDelay: m.delay,
                // @ts-ignore
                '--duration': `${parseFloat(m.duration) + 1.6}s`,
                '--drift-x': m.driftX
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}

      {/* =========================================================================
          7. WINDY (VENDAVAL & FOLHAS AO VENTO)
          ========================================================================= */}
      {activeWeather === 'Windy' && (
        <div className="weather-windy absolute inset-0">
          <div className="absolute inset-0 bg-emerald-950/10" />
          {sunMotes.slice(0, 16).map(l => (
            <div
              key={`leaf-${l.id}`}
              className="absolute top-0 rounded-tl-full rounded-br-full bg-emerald-400/80 shadow-[0_0_6px_#10b981] animate-leaf"
              style={{
                left: l.left,
                width: `${6 + (l.id % 3) * 2}px`,
                height: `${8 + (l.id % 3) * 2}px`,
                animationDelay: l.delay,
                // @ts-ignore
                '--duration': `${1.5 + (l.id % 3) * 0.4}s`,
                '--drift-x': `${50 + (l.id % 4) * 20}px`
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}

      {/* =========================================================================
          8. CLEAR SKY (CÉU LIMPO / BRISA SERENA)
          ========================================================================= */}
      {activeWeather === 'Clear' && (
        <div className="weather-clear absolute inset-0">
          {sunMotes.slice(0, 8).map(m => (
            <div
              key={`pollen-${m.id}`}
              className="absolute bottom-1 rounded-full bg-amber-200/50 shadow-[0_0_6px_#fde68a] animate-ember"
              style={{
                left: m.left,
                width: '2.5px',
                height: '2.5px',
                animationDelay: m.delay,
                // @ts-ignore
                '--duration': `${parseFloat(m.duration) + 1.8}s`,
                '--drift-x': m.driftX
              } as React.CSSProperties}
            />
          ))}
        </div>
      )}

      {/* Optional Mini HUD Badge at top-right indicating active weather */}
      {showBadge && (
        <div className="absolute top-2 right-2 z-20 pointer-events-auto">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-zinc-950/90 border border-white/20 text-white text-[10px] font-bold shadow-lg">
            <span>{weatherInfo.icon}</span>
            <span className="font-mono text-zinc-200">{weatherInfo.name}</span>
          </div>
        </div>
      )}
    </div>
  );
};
