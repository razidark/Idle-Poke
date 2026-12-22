import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PokemonInstance, ElementType } from '../types';
import { POKEMON_DB } from '../data/pokemon';
import {
  get3DBattleModel,
  get3DHomeModel,
  getOfficialArtwork,
  getSprite,
  handleSpriteError
} from '../utils/helpers';
import { loadPokemonGlbInstance, LoadedPokemonGlb } from '../utils/pokemonGlbLoader';
import { getTypeColor } from '../utils/colors';
import { playButtonSound, playShinySparkleSound, playUiClickSound, playPokemonCry } from '../utils/audio';
import {
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
  X,
  Eye,
  Compass
} from 'lucide-react';

interface Pokemon3DShowcaseModalProps {
  pokemon: PokemonInstance;
  isOpen: boolean;
  onClose: () => void;
  onOpenDetails?: () => void;
}

const TYPE_HEX_COLORS: Record<ElementType, string> = {
  Normal: '#a8a878',
  Fire: '#f08030',
  Water: '#6890f0',
  Electric: '#f8d030',
  Grass: '#78c850',
  Ice: '#98d8d8',
  Fighting: '#c03028',
  Poison: '#a040a0',
  Ground: '#e0c068',
  Flying: '#a890f0',
  Psychic: '#f85888',
  Bug: '#a8b820',
  Rock: '#b8a038',
  Ghost: '#705898',
  Dragon: '#7038f8',
  Steel: '#b8b8d0',
  Fairy: '#ee99ac',
  Dark: '#705848'
};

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

export const Pokemon3DShowcaseModal: React.FC<Pokemon3DShowcaseModalProps> = ({
  pokemon,
  isOpen,
  onClose,
  onOpenDetails
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageOverlayRef = useRef<HTMLDivElement>(null);
  const [isShiny, setIsShiny] = useState<boolean>(Boolean(pokemon.isShiny));
  const [modelMode, setModelMode] = useState<'glb' | 'home' | 'animated'>('glb');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [zoomLevel, setZoomLevel] = useState<number>(1.15);
  const [isAttacking, setIsAttacking] = useState<boolean>(false);
  const [isViewingBack, setIsViewingBack] = useState<boolean>(false);
  const [cameraAngle, setCameraAngle] = useState<'front' | 'threeQuarter' | 'side' | 'back' | 'top'>('front');
  const [glbReady, setGlbReady] = useState<boolean>(false);

  const isDraggingRef = useRef(false);
  const prevMouseRef = useRef({ x: 0, y: 0 });
  const rotYRef = useRef(0);
  const rotXRef = useRef(0.14);
  const autoRotateRef = useRef(autoRotate);
  const zoomRef = useRef(zoomLevel);
  const modelModeRef = useRef(modelMode);
  const isBackRef = useRef(false);
  const attackAnimRef = useRef<{ active: boolean; startTime: number }>({ active: false, startTime: 0 });
  const activeGlbRef = useRef<LoadedPokemonGlb | null>(null);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    zoomRef.current = zoomLevel;
  }, [zoomLevel]);

  useEffect(() => {
    modelModeRef.current = modelMode;
  }, [modelMode]);

  useEffect(() => {
    setIsShiny(Boolean(pokemon.isShiny));
    rotYRef.current = 0;
    rotXRef.current = 0.14;
    setZoomLevel(1.15);
    setCameraAngle('front');
    setIsViewingBack(false);
    isBackRef.current = false;
  }, [pokemon.pokemonId, pokemon.isShiny]);

  const baseData = POKEMON_DB[pokemon.pokemonId] || {
    id: pokemon.pokemonId,
    name: pokemon.name,
    types: ['Normal' as ElementType],
    baseHp: 50,
    baseAttack: 50,
    baseDefense: 50
  };

  const primaryType = (baseData.types[0] || 'Normal') as ElementType;
  const themeHex = TYPE_HEX_COLORS[primaryType] || '#f8d030';

  // Three.js WebGL 3D Pedestal, RoomEnvironment Studio Lighting & Real GLB 3D Model
  useEffect(() => {
    if (!isOpen || !containerRef.current) return;
    const container = containerRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x09090b, 0.04);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.35, 4.4 / zoomRef.current);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio Environment Reflection for crisp PBR shading on real 3D GLB models
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envMap = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envMap;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x18181b, 1.15);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 2.0);
    dirLight.position.set(3.5, 6, 4.5);
    scene.add(dirLight);

    const typeColor = new THREE.Color(themeHex);
    const pointLight = new THREE.PointLight(typeColor, 3.2, 12);
    pointLight.position.set(0, 1.0, 1.8);
    scene.add(pointLight);

    const rimLight = new THREE.DirectionalLight(typeColor, 1.8);
    rimLight.position.set(-3, 2.5, -3.5);
    scene.add(rimLight);

    const stageGroup = new THREE.Group();
    stageGroup.position.y = -0.35;
    scene.add(stageGroup);

    const discMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.72, 0.22, 36),
      new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.35,
        metalness: 0.7,
        flatShading: true
      })
    );
    discMesh.position.y = -0.11;
    stageGroup.add(discMesh);

    const torusMat = new THREE.MeshBasicMaterial({
      color: typeColor,
      transparent: true,
      opacity: 0.95
    });
    const torusMesh = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.045, 12, 48), torusMat);
    torusMesh.rotation.x = Math.PI / 2;
    torusMesh.position.y = 0.02;
    stageGroup.add(torusMesh);

    const innerMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 32),
      new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.DoubleSide })
    );
    innerMesh.rotation.x = -Math.PI / 2;
    innerMesh.position.y = 0.022;
    stageGroup.add(innerMesh);

    const accentTorus = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.025, 12, 32), torusMat);
    accentTorus.rotation.x = Math.PI / 2;
    accentTorus.position.y = 0.03;
    stageGroup.add(accentTorus);

    // Real 3D GLB Model Anchor seated flush on pedestal surface (y = 0.03)
    const glbAnchor = new THREE.Group();
    glbAnchor.position.set(0, 0.03, 0);
    stageGroup.add(glbAnchor);

    let cancelled = false;
    setGlbReady(false);
    if (modelMode === 'glb') {
      loadPokemonGlbInstance(pokemon.pokemonId, isShiny, 2.05)
        .then((loaded) => {
          if (cancelled) {
            loaded.dispose();
            return;
          }
          glbAnchor.add(loaded.wrapper);
          activeGlbRef.current = loaded;
          setGlbReady(true);
        })
        .catch(() => {
          if (!cancelled) setGlbReady(false);
        });
    }

    // Floating 3D Aura Particles
    const particleCount = 56;
    const particleGeo = new THREE.BufferGeometry();
    const posArr = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      posArr[i * 3] = (Math.random() - 0.5) * 4.2;
      posArr[i * 3 + 1] = Math.random() * 3.2 - 0.2;
      posArr[i * 3 + 2] = (Math.random() - 0.5) * 4.2;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const particleMat = new THREE.PointsMaterial({
      color: isShiny ? 0xfacc15 : typeColor,
      size: 0.08,
      transparent: true,
      opacity: 0.85
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let frameId = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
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
      const elapsed = clock.getElapsedTime();

      if (autoRotateRef.current && !isDraggingRef.current) {
        rotYRef.current += delta * 0.72;
      }

      const distance = 4.4 / zoomRef.current;
      const camY = 1.25 + Math.sin(rotXRef.current) * distance;
      const camXZDist = Math.cos(rotXRef.current) * distance;
      const camX = Math.sin(rotYRef.current) * camXZDist;
      const camZ = Math.cos(rotYRef.current) * camXZDist;

      camera.position.set(camX, camY, camZ);
      camera.lookAt(0, 0.72, 0);

      const normRot = ((rotYRef.current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const nextBack = normRot > Math.PI * 0.5 && normRot < Math.PI * 1.5;
      if (nextBack !== isBackRef.current) {
        isBackRef.current = nextBack;
        setIsViewingBack(nextBack);
      }

      let lungeScale = 1;
      let lungeY = Math.sin(elapsed * 2.6) * 4;
      let glbLungeZ = 0;
      let glbJumpY = 0;
      if (attackAnimRef.current.active) {
        const attackProgress = (performance.now() - attackAnimRef.current.startTime) / 560;
        if (attackProgress < 1) {
          const arc = Math.sin(attackProgress * Math.PI);
          lungeScale = 1 + arc * 0.22;
          lungeY -= arc * 16;
          glbLungeZ = arc * 0.55;
          glbJumpY = arc * 0.25;
          pointLight.intensity = 3.2 + arc * 6;
        } else {
          attackAnimRef.current.active = false;
          setIsAttacking(false);
          pointLight.intensity = 3.2;
        }
      }

      // Update real 3D GLB model skeletal mixer / procedural idle animation
      if (activeGlbRef.current) {
        activeGlbRef.current.update(delta);
        glbAnchor.position.y = 0.03 + Math.sin(elapsed * 2.4) * 0.035 + glbJumpY;
        glbAnchor.position.z = glbLungeZ;
      }

      if (stageOverlayRef.current) {
        const tiltY = Math.sin(rotYRef.current) * 24;
        const tiltX = -rotXRef.current * 18;
        const effectiveScale = zoomRef.current * lungeScale;
        stageOverlayRef.current.style.transform = `perspective(720px) rotateY(${tiltY.toFixed(1)}deg) rotateX(${tiltX.toFixed(1)}deg) translateY(${lungeY.toFixed(1)}px) scale(${effectiveScale.toFixed(3)})`;
      }

      const positions = particleGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < particleCount; i++) {
        positions[i * 3 + 1] += delta * 0.35;
        if (positions[i * 3 + 1] > 3.0) {
          positions[i * 3 + 1] = -0.2;
        }
      }
      particleGeo.attributes.position.needsUpdate = true;

      torusMat.opacity = 0.78 + Math.sin(elapsed * 3) * 0.2;
      accentTorus.rotation.z = elapsed * 0.6;

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(animate);
      else frameId = requestAnimationFrame(animate);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth || 640;
      const newH = container.clientHeight || 460;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      if (activeGlbRef.current) {
        glbAnchor.remove(activeGlbRef.current.wrapper);
        activeGlbRef.current.dispose();
        activeGlbRef.current = null;
      }
      envMap.dispose();
      renderer.dispose();
      scene.clear();
      if (container) container.innerHTML = '';
    };
  }, [isOpen, pokemon.pokemonId, isShiny, themeHex, modelMode]);

  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - prevMouseRef.current.x;
    const dy = e.clientY - prevMouseRef.current.y;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };

    rotYRef.current += dx * 0.012;
    rotXRef.current = Math.max(-0.45, Math.min(0.65, rotXRef.current + dy * 0.008));
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  const handleSetCameraPreset = (preset: 'front' | 'threeQuarter' | 'side' | 'back' | 'top') => {
    playUiClickSound();
    setCameraAngle(preset);
    setAutoRotate(false);
    if (preset === 'front') {
      rotYRef.current = 0;
      rotXRef.current = 0.14;
    } else if (preset === 'threeQuarter') {
      rotYRef.current = Math.PI * 0.25;
      rotXRef.current = 0.16;
    } else if (preset === 'side') {
      rotYRef.current = Math.PI * 0.5;
      rotXRef.current = 0.08;
    } else if (preset === 'back') {
      rotYRef.current = Math.PI;
      rotXRef.current = 0.14;
    } else if (preset === 'top') {
      rotYRef.current = 0;
      rotXRef.current = 0.6;
    }
  };

  const triggerAttackAnimation = () => {
    playButtonSound();
    setIsAttacking(true);
    attackAnimRef.current = { active: true, startTime: performance.now() };
    activeGlbRef.current?.playAction('attack');
  };

  if (!isOpen) return null;

  const displayModelUrl =
    modelMode === 'animated'
      ? get3DBattleModel(pokemon.pokemonId, isShiny, isViewingBack)
      : get3DHomeModel(pokemon.pokemonId, isShiny);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/85 animate-fade-in select-none">
      <div className="relative w-full max-w-4xl bg-gradient-to-b from-zinc-900 via-zinc-950 to-zinc-950 border-2 border-zinc-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">

        {/* Header Bar */}
        <div className="px-4 py-3 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-zinc-950 border border-zinc-700 flex items-center justify-center shrink-0 shadow-inner">
              <img
                src={get3DHomeModel(pokemon.pokemonId, isShiny)}
                alt={pokemon.name}
                onError={(e) => {
                  e.currentTarget.src = getSprite(pokemon.pokemonId, isShiny);
                }}
                className="w-10 h-10 sm:w-12 sm:h-12 object-contain drop-shadow"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-sm sm:text-base text-zinc-100 uppercase tracking-wide truncate">
                  {pokemon.name}
                </span>
                <span className="font-mono text-xs text-zinc-400 font-bold">
                  #{String(pokemon.pokemonId).padStart(3, '0')}
                </span>
                {isShiny && (
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    ✨ SHINY
                  </span>
                )}
                <span className="font-mono text-xs font-bold text-amber-300 bg-zinc-800 px-2 py-0.5 rounded">
                  Lv.{pokemon.level}
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                {baseData.types.map(t => (
                  <span key={t} className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded uppercase ${getTypeColor(t)}`}>
                    {t}
                  </span>
                ))}
                <span className="text-[10px] text-zinc-400 font-mono">
                  • ❤️{pokemon.maxHp} HP • ⚔️{pokemon.attack} ATK • 🛡️{pokemon.defense} DEF
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenDetails && (
              <button
                onClick={() => {
                  onClose();
                  onOpenDetails();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                title="Abrir Painel Completo de Detalhes"
              >
                <Eye size={13} />
                <span className="hidden sm:inline">Ver Detalhes</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition cursor-pointer"
              title="Fechar Visualizador 3D"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Interactive 3D Canvas Chamber */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="relative flex-1 min-h-[390px] sm:min-h-[460px] bg-gradient-to-b from-[#060608] via-[#09090c] to-[#040406] overflow-hidden cursor-grab active:cursor-grabbing touch-none flex items-center justify-center"
          title="Arraste com o mouse para girar 360° em qualquer direção"
        >
          {/* Three.js WebGL 3D Pedestal, Lights, Particles & Real 3D GLB Model */}
          <div ref={containerRef} className="absolute inset-0 w-full h-full pointer-events-none" />

          {/* Fallback / Alternative 2D-Overlay Renderers (HOME 3D HD OR Animated Showdown) */}
          {modelMode !== 'glb' && (
            <div
              ref={stageOverlayRef}
              className="relative z-10 pointer-events-none flex items-center justify-center pb-10 transition-transform duration-75"
            >
              <img
                key={`${pokemon.pokemonId}-${isShiny}-${modelMode}-${modelMode === 'animated' && isViewingBack ? 'back' : 'front'}`}
                src={displayModelUrl}
                alt={pokemon.name}
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith(getOfficialArtwork(pokemon.pokemonId, isShiny))) {
                    e.currentTarget.src = getOfficialArtwork(pokemon.pokemonId, isShiny);
                  } else {
                    handleSpriteError(e.currentTarget, pokemon.pokemonId, isShiny, false, true);
                  }
                }}
                draggable={false}
                className={`object-contain select-none ${
                  modelMode === 'home'
                    ? 'w-60 h-60 sm:w-76 sm:h-76 drop-shadow-[0_18px_24px_rgba(0,0,0,0.85)]'
                    : 'w-48 h-48 sm:w-64 sm:h-64 drop-shadow-[0_14px_20px_rgba(0,0,0,0.85)]'
                }`}
              />
            </div>
          )}

          {/* Subtle loading indicator while local GLB decompresses */}
          {modelMode === 'glb' && !glbReady && (
            <div className="relative z-10 pointer-events-none px-3 py-1.5 rounded-lg bg-zinc-950/90 border border-emerald-500/40 text-xs font-mono text-emerald-300">
              Carregando modelo 3D GLB...
            </div>
          )}

          {/* Top-Left 3D Model Mode Switcher (3D 2 GLB Real vs HOME 3D HD vs Showdown 3D Animado) */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-3 left-3 z-20 flex items-center gap-1 p-1 rounded-xl bg-zinc-950/90 border border-zinc-700"
          >
            <button
              onClick={() => {
                playUiClickSound();
                setModelMode('glb');
              }}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition cursor-pointer ${
                modelMode === 'glb'
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
              }`}
              title="Modelo poligonal 3D real (.glb) interativo em 360°"
            >
              🧊 3D 2 (GLB)
            </button>
            <button
              onClick={() => {
                playUiClickSound();
                setModelMode('home');
              }}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition cursor-pointer ${
                modelMode === 'home'
                  ? 'bg-cyan-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
              }`}
              title="Render 3D oficial de Pokémon HOME em alta resolução"
            >
              💎 HOME HD
            </button>
            <button
              onClick={() => {
                playUiClickSound();
                setModelMode('animated');
              }}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition cursor-pointer ${
                modelMode === 'animated'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
              }`}
              title="Modelo 3D animado de batalha (Frente & Costas)"
            >
              🎬 Animado
            </button>
            <button
              onClick={() => playPokemonCry(pokemon.pokemonId, { force: true, volume: 0.32 })}
              className="px-2 py-1 rounded-lg text-[10px] font-black text-cyan-300 hover:text-white hover:bg-zinc-800 transition cursor-pointer border-l border-zinc-800 ml-0.5 pl-2"
              title="Ouvir Grito (Cry) Oficial do Pokémon"
            >
              🔊 Cry
            </button>
          </div>

          {/* Top-Right HUD Badge: 360 Drag Hint */}
          <div className="absolute top-3 right-3 pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950/90 border border-zinc-800 text-[10px] font-mono text-zinc-300">
            <Compass size={12} className="text-cyan-400" />
            <span>Arraste para girar 360°</span>
          </div>

          {/* Bottom Floating Control Bar */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-3 inset-x-3 z-20 flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-zinc-950/95 border border-zinc-800"
          >
            {/* Camera Presets */}
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wide mr-1 hidden sm:inline">
                Ângulo:
              </span>
              {[
                { id: 'front' as const, label: 'Frente' },
                { id: 'threeQuarter' as const, label: '3/4' },
                { id: 'side' as const, label: 'Lateral' },
                { id: 'back' as const, label: 'Costas' },
                { id: 'top' as const, label: 'Superior' }
              ].map(preset => (
                <button
                  key={preset.id}
                  onClick={() => handleSetCameraPreset(preset.id)}
                  className={`px-2 py-1 rounded text-[10px] font-extrabold transition cursor-pointer ${
                    cameraAngle === preset.id
                      ? 'bg-cyan-500 text-black shadow-sm'
                      : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Middle: Actions */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={triggerAttackAnimation}
                disabled={isAttacking}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-[11px] font-extrabold flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-md"
                title="Executar animação de ataque"
              >
                <span>⚔️</span>
                <span>Golpe!</span>
              </button>

              <button
                onClick={() => {
                  playShinySparkleSound();
                  setIsShiny(prev => !prev);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 transition cursor-pointer ${
                  isShiny
                    ? 'bg-amber-500 text-black shadow-md ring-1 ring-amber-400'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                }`}
                title="Alternar entre versão Normal e Shiny 3D"
              >
                <Sparkles size={12} className={isShiny ? 'text-black' : 'text-amber-400'} />
                <span>{isShiny ? 'Shiny ON' : 'Shiny OFF'}</span>
              </button>

              <button
                onClick={() => {
                  playUiClickSound();
                  setAutoRotate(prev => !prev);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                  autoRotate
                    ? 'bg-emerald-600 text-white'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
                }`}
                title="Giro automático 360° contínuo"
              >
                <RotateCcw size={12} />
                <span className="hidden sm:inline">Giro Auto</span>
              </button>
            </div>

            {/* Right: Zoom Controls */}
            <div className="flex items-center gap-1 bg-zinc-900 px-2 py-0.5 rounded-lg border border-zinc-800">
              <button
                onClick={() => setZoomLevel(prev => Math.max(0.75, prev - 0.15))}
                className="p-1 text-zinc-400 hover:text-white transition cursor-pointer"
                title="Diminuir Zoom"
              >
                <ZoomOut size={13} />
              </button>
              <span className="text-[10px] font-mono font-bold text-cyan-300 w-10 text-center">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                onClick={() => setZoomLevel(prev => Math.min(2.0, prev + 0.15))}
                className="p-1 text-zinc-400 hover:text-white transition cursor-pointer"
                title="Aumentar Zoom"
              >
                <ZoomIn size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Summary Bar */}
        <div className="px-4 py-2.5 bg-zinc-900 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-mono text-[11px]">
              Estúdio 3D WebGL • 3D 2 (Modelos GLB Reais 360°), HOME HD & Animado
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
