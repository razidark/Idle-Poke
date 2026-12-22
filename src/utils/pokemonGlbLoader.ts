import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { get3DGlbModel, get3DGlbCdnUrl } from './helpers';

export type GlbAnimKind = 'idle' | 'attack' | 'hit' | 'faint';

export interface LoadedPokemonGlb {
  wrapper: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  clips: Partial<Record<GlbAnimKind, THREE.AnimationClip>>;
  hasNativeShiny: boolean;
  playAction: (kind: GlbAnimKind) => void;
  update: (delta: number) => void;
  dispose: () => void;
}

const assetBase = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

// Species body-plan taxonomy across all 151 Kanto Pokémon
const WINGED_ARM_SPECIES = new Set<number>([
  12, 15, 16, 17, 18, 21, 22, 41, 42, 49, 83, 123, 142, 144, 145, 146
]);

const QUADRUPED_SPECIES = new Set<number>([
  1, 2, 3, 19, 20, 29, 32, 37, 38, 46, 47, 58, 59, 77, 78, 79, 86, 87, 111, 128, 131, 133, 134, 135, 136
]);

const FISH_OR_SWIM_SPECIES = new Set<number>([
  72, 73, 116, 117, 118, 119, 120, 121, 129, 130, 138, 139, 140
]);

const FLOATING_SPECIES = new Set<number>([
  12, 15, 41, 42, 49, 63, 64, 65, 81, 82, 92, 93, 94, 100, 101, 109, 110, 120, 121, 137, 144, 145, 146, 150, 151
]);

const SERPENT_SPECIES = new Set<number>([
  23, 24, 95, 130, 147, 148
]);

// Shared local GLTF + Draco loader (100% offline using /draco/)
let sharedLoader: GLTFLoader | null = null;
const gltfCache = new Map<string, Promise<GLTF>>();

function getSharedLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(`${assetBase}draco/`);
  dracoLoader.preload();

  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);
  sharedLoader = loader;
  return loader;
}

function loadRawGltf(url: string): Promise<GLTF> {
  const existing = gltfCache.get(url);
  if (existing) return existing;

  const promise = new Promise<GLTF>((resolve, reject) => {
    getSharedLoader().load(
      url,
      (gltf) => resolve(gltf),
      undefined,
      (err) => {
        gltfCache.delete(url);
        reject(err);
      }
    );
  });

  gltfCache.set(url, promise);
  return promise;
}

function classifyAnimations(
  animations: THREE.AnimationClip[]
): Partial<Record<GlbAnimKind, THREE.AnimationClip>> {
  const result: Partial<Record<GlbAnimKind, THREE.AnimationClip>> = {};
  if (!animations || animations.length === 0) return result;

  // Ignore static single-frame poses (< 0.12s) exported by modeling tools
  const validAnims = animations.filter((c) => c.duration >= 0.12 && c.tracks.length > 0);
  if (validAnims.length === 0) return result;

  const findByPattern = (re: RegExp) => validAnims.find((c) => re.test(c.name));

  result.idle =
    findByPattern(/battlewait|aidle|defaultwait|wait01|wait|idle/i) ||
    validAnims[0];

  result.attack =
    findByPattern(/attack01|attack02|attack|fight_b|fight_d|fight|roar|rangeattack|impact/i) ||
    validAnims[1] ||
    validAnims[0];

  result.hit =
    findByPattern(/damage01|damage|stun|dizzy|hurt|hate/i) ||
    result.attack;

  result.faint =
    findByPattern(/\bko\b|ko$|down01|faint|sleep/i) ||
    result.hit;

  return result;
}

/**
 * Strips numeric prefixes ('049 '), Bip prefixes ('Bip001 '), and numeric suffixes ('_24')
 * so bone matching works uniformly across ALL 151 Kanto GLB exporters.
 */
function normalizeBoneName(raw: string): string {
  return raw
    .replace(/^\d+\s+/, '')
    .replace(/^Bip\d+\s+/i, '')
    .replace(/_\d+$/, '')
    .trim();
}

// Reusable scratch math objects for zero-GC procedural bone rigging
const _bonePos = new THREE.Vector3();
const _childPos = new THREE.Vector3();
const _curDir = new THREE.Vector3();
const _targetDir = new THREE.Vector3();
const _parentWorldQ = new THREE.Quaternion();
const _parentWorldQInv = new THREE.Quaternion();
const _deltaWorldQ = new THREE.Quaternion();
const _deltaLocalQ = new THREE.Quaternion();
const _axisVec = new THREE.Vector3();

function applyWorldDeltaToBone(bone: THREE.Object3D, deltaWorldQ: THREE.Quaternion, baseQuat?: THREE.Quaternion) {
  const parent = bone.parent;
  if (!parent) {
    if (baseQuat) bone.quaternion.copy(baseQuat);
    bone.quaternion.premultiply(deltaWorldQ);
    return;
  }
  parent.getWorldQuaternion(_parentWorldQ);
  _parentWorldQInv.copy(_parentWorldQ).invert();
  _deltaLocalQ.copy(_parentWorldQInv).multiply(deltaWorldQ).multiply(_parentWorldQ);
  if (baseQuat) {
    bone.quaternion.copy(baseQuat);
  }
  bone.quaternion.premultiply(_deltaLocalQ);
}

function getBoneChildWorldPos(bone: THREE.Object3D, out: THREE.Vector3): boolean {
  for (const child of bone.children) {
    if (child instanceof THREE.Bone || child.type === 'Bone' || child.children.length > 0) {
      child.getWorldPosition(out);
      return true;
    }
  }
  if (bone.children.length > 0) {
    bone.children[0].getWorldPosition(out);
    return true;
  }
  return false;
}

interface RigBoneEntry {
  bone: THREE.Object3D;
  restQuat: THREE.Quaternion;
  side: -1 | 0 | 1;
  index: number;
}

interface ProceduralRig {
  update: (delta: number) => void;
  setAction: (kind: GlbAnimKind) => void;
}

/**
 * Universal All-151 Kanto Procedural Skeleton Relaxer & Animator:
 * - Strips diverse exporter bone prefixes (e.g. '049 LShoulder', 'Bip001 Spine', 'left_arm_01_24')
 * - Relaxes horizontal T-pose arms on bipeds into a natural battle guard using world-space vector math
 * - Treats winged species' L/R limbs as flapping wings instead of drooping them
 * - Protects quadruped front legs & fish fins from unwanted drooping
 * - Animates rigid / boneless models (Snorlax, Clefairy, Gastly, Lapras) with lively breathing squash-stretch
 */
function createProceduralSkeletonRig(
  pokemonId: number,
  root: THREE.Object3D,
  wrapper: THREE.Group
): ProceduralRig {
  wrapper.updateMatrixWorld(true);

  const isWingedArms = WINGED_ARM_SPECIES.has(pokemonId);
  const isQuadruped = QUADRUPED_SPECIES.has(pokemonId);
  const isFish = FISH_OR_SWIM_SPECIES.has(pokemonId);
  const isFloating = FLOATING_SPECIES.has(pokemonId);
  const isSerpent = SERPENT_SPECIES.has(pokemonId);

  const allNodes: { bone: THREE.Object3D; norm: string }[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Bone || obj.type === 'Bone') {
      allNodes.push({ bone: obj, norm: normalizeBoneName(obj.name || '') });
    }
  });

  if (allNodes.length === 0) {
    root.traverse((obj) => {
      const norm = normalizeBoneName(obj.name || '');
      if (norm && /Shoulder|Arm|ForeArm|Hand|Head|Neck|Jaw|Spine|Waist|Hips|Tail|Wing/i.test(norm)) {
        allNodes.push({ bone: obj, norm });
      }
    });
  }

  // Step 1: Relax horizontal T-pose arms ONLY for non-quadruped, non-winged, non-fish Pokémon
  if (!isQuadruped && !isWingedArms && !isFish) {
    const upperArms = allNodes.filter(({ norm }) =>
      /^(L|R)(Shoulder|Arm|UpperArm)\d*$/i.test(norm) ||
      /^(left|right)[_\s]?(shoulder|arm|upperarm)(_0?1)?$/i.test(norm)
    );

    for (const { bone, norm } of upperArms) {
      wrapper.updateMatrixWorld(true);
      bone.getWorldPosition(_bonePos);
      if (!getBoneChildWorldPos(bone, _childPos)) continue;
      _curDir.subVectors(_childPos, _bonePos);
      if (_curDir.lengthSq() < 1e-6) continue;
      _curDir.normalize();

      // Horizontal T-pose check: limb points strongly sideways (|x| > 0.42) and flat (|y| < 0.55)
      if (Math.abs(_curDir.x) > 0.42 && Math.abs(_curDir.y) < 0.55) {
        const isShoulder = /shoulder/i.test(norm);
        const dropY = isShoulder ? -0.34 : -0.78;
        const forwardZ = isShoulder ? 0.22 : 0.48;
        _targetDir
          .set(_curDir.x * (isShoulder ? 0.82 : 0.56), _curDir.y + dropY, _curDir.z + forwardZ)
          .normalize();
        _deltaWorldQ.setFromUnitVectors(_curDir, _targetDir);
        applyWorldDeltaToBone(bone, _deltaWorldQ);
        bone.updateMatrixWorld(true);
      }
    }

    const foreArms = allNodes.filter(({ norm }) =>
      /^(L|R)ForeArm\d*$/i.test(norm) ||
      /^(left|right)[_\s]?(forearm|arm_0?2)$/i.test(norm)
    );
    for (const { bone } of foreArms) {
      wrapper.updateMatrixWorld(true);
      bone.getWorldPosition(_bonePos);
      if (!getBoneChildWorldPos(bone, _childPos)) continue;
      _curDir.subVectors(_childPos, _bonePos);
      if (_curDir.lengthSq() < 1e-6) continue;
      _curDir.normalize();
      _targetDir.set(_curDir.x * 0.55, _curDir.y - 0.12, _curDir.z + 0.55).normalize();
      _deltaWorldQ.setFromUnitVectors(_curDir, _targetDir);
      applyWorldDeltaToBone(bone, _deltaWorldQ);
      bone.updateMatrixWorld(true);
    }
  }

  // Classify bones into animation groups
  const spines: RigBoneEntry[] = [];
  const heads: RigBoneEntry[] = [];
  const jaws: RigBoneEntry[] = [];
  const arms: RigBoneEntry[] = [];
  const wings: RigBoneEntry[] = [];
  const tails: RigBoneEntry[] = [];

  for (const { bone, norm } of allNodes) {
    if (/^(Spine|Waist)\d*$/i.test(norm) || /^spine_0?\d+$/i.test(norm)) {
      spines.push({ bone, restQuat: bone.quaternion.clone(), side: 0, index: spines.length });
    } else if (/^(Head|Neck\d*)$/i.test(norm)) {
      heads.push({ bone, restQuat: bone.quaternion.clone(), side: 0, index: heads.length });
    } else if (/^Jaw\d*$/i.test(norm)) {
      jaws.push({ bone, restQuat: bone.quaternion.clone(), side: 0, index: jaws.length });
    } else if (/wing/i.test(norm)) {
      const side: -1 | 1 = /^(L|left)/i.test(norm) ? 1 : -1;
      wings.push({ bone, restQuat: bone.quaternion.clone(), side, index: wings.length });
    } else if (
      /^(L|R)(Arm|ForeArm|Shoulder)\d*$/i.test(norm) ||
      /^(left|right)[_\s]?(arm|forearm|shoulder)(_0?\d+)?$/i.test(norm)
    ) {
      const side: -1 | 1 = /^(L|left)/i.test(norm) ? 1 : -1;
      if (isWingedArms) {
        wings.push({ bone, restQuat: bone.quaternion.clone(), side, index: wings.length });
      } else if (!isQuadruped) {
        arms.push({ bone, restQuat: bone.quaternion.clone(), side, index: arms.length });
      }
    } else if (/^Tail/i.test(norm)) {
      const numMatch = norm.match(/(\d+)/);
      const tailIdx = numMatch ? parseInt(numMatch[1], 10) : tails.length + 1;
      tails.push({ bone, restQuat: bone.quaternion.clone(), side: 0, index: tailIdx });
    }
  }
  tails.sort((a, b) => a.index - b.index);

  const baseRootScale = root.scale.clone();
  const baseRootPosY = root.position.y;
  const hasSkeletonAnimTargets = spines.length + heads.length + arms.length + wings.length + tails.length > 0;

  let phaseTime = Math.random() * Math.PI * 2;
  let currentAction: GlbAnimKind = 'idle';
  let actionElapsed = 0;

  const setAction = (kind: GlbAnimKind) => {
    if (kind === currentAction && kind === 'idle') return;
    currentAction = kind;
    actionElapsed = 0;
  };

  const update = (delta: number) => {
    const dt = Math.min(delta, 0.05);
    phaseTime += dt;
    actionElapsed += dt;

    if (currentAction === 'attack' && actionElapsed > 0.58) {
      currentAction = 'idle';
      actionElapsed = 0;
    } else if (currentAction === 'hit' && actionElapsed > 0.42) {
      currentAction = 'idle';
      actionElapsed = 0;
    }

    const breath = Math.sin(phaseTime * 2.7);
    const sway = Math.sin(phaseTime * 1.45);

    // Subtle whole-body squash/stretch & float (especially brings boneless models like Snorlax/Gastly/Clefairy/Lapras to life!)
    let stretchY = 1 + breath * (hasSkeletonAnimTargets ? 0.015 : 0.042);
    let stretchXZ = 1 - breath * (hasSkeletonAnimTargets ? 0.008 : 0.022);
    let hoverY = isFloating ? Math.sin(phaseTime * 2.4) * 0.12 + 0.14 : 0;
    let bodyPitch = 0;

    if (currentAction === 'attack') {
      const p = Math.min(1, actionElapsed / 0.58);
      const env = Math.sin(p * Math.PI);
      stretchY *= 1 + env * 0.06;
      bodyPitch = env * 0.16;
    } else if (currentAction === 'hit') {
      const p = Math.min(1, actionElapsed / 0.42);
      const env = Math.sin(p * Math.PI);
      stretchY *= 1 - env * 0.08;
      bodyPitch = -env * 0.2;
    } else if (currentAction === 'faint') {
      const p = Math.min(1, actionElapsed / 0.55);
      stretchY *= 1 - p * 0.18;
      hoverY *= 1 - p;
      bodyPitch = p * 0.45;
    }

    root.scale.set(baseRootScale.x * stretchXZ, baseRootScale.y * stretchY, baseRootScale.z * stretchXZ);
    root.position.y = baseRootPosY + hoverY;
    root.rotation.x = hasSkeletonAnimTargets ? bodyPitch * 0.35 : bodyPitch;
    if (!hasSkeletonAnimTargets) {
      root.rotation.z = sway * (isFish ? 0.12 : 0.045);
    }

    if (!hasSkeletonAnimTargets) return;

    let spinePitch = breath * 0.045;
    let spineYaw = sway * (isSerpent || isFish ? 0.14 : 0.038);
    let headPitch = -breath * 0.035;
    let headYaw = Math.sin(phaseTime * 1.15) * 0.095;
    let armSwing = breath * (isFish ? 0.22 : 0.075);
    let jawOpen = Math.max(0, breath) * 0.06;
    let tailAmp = isSerpent ? 0.22 : isFish ? 0.26 : 0.14;
    let tailFreq = isFish ? 6.2 : isSerpent ? 4.0 : 3.4;

    if (currentAction === 'attack') {
      const p = Math.min(1, actionElapsed / 0.58);
      const strike = p < 0.28
        ? -Math.sin((p / 0.28) * Math.PI * 0.5) * 0.22
        : Math.sin(((p - 0.28) / 0.72) * Math.PI) * 0.34;
      spinePitch += strike;
      headPitch += strike * 0.6;
      armSwing += strike * 1.3;
      jawOpen = Math.sin(p * Math.PI) * 0.38;
      tailAmp *= 1.75;
      tailFreq *= 2.1;
    } else if (currentAction === 'hit') {
      const p = Math.min(1, actionElapsed / 0.42);
      const recoil = Math.sin(p * Math.PI) * 0.3;
      spinePitch -= recoil;
      headPitch -= recoil * 0.75;
      armSwing -= recoil * 0.9;
    } else if (currentAction === 'faint') {
      const p = Math.min(1, actionElapsed / 0.55);
      spinePitch = p * 0.55;
      headPitch = p * 0.42;
      armSwing = -p * 0.35;
      tailAmp = 0.02;
    }

    for (let i = 0; i < spines.length; i++) {
      const entry = spines[i];
      const weight = 1 / Math.max(1, spines.length);
      _axisVec.set(1, 0, 0);
      _deltaWorldQ.setFromAxisAngle(_axisVec, spinePitch * weight);
      _axisVec.set(0, 1, 0);
      _deltaLocalQ.setFromAxisAngle(_axisVec, spineYaw * weight);
      _deltaWorldQ.multiply(_deltaLocalQ);
      applyWorldDeltaToBone(entry.bone, _deltaWorldQ, entry.restQuat);
    }

    for (let i = 0; i < heads.length; i++) {
      const entry = heads[i];
      const weight = 1 / Math.max(1, heads.length);
      _axisVec.set(0, 1, 0);
      _deltaWorldQ.setFromAxisAngle(_axisVec, headYaw * weight);
      _axisVec.set(1, 0, 0);
      _deltaLocalQ.setFromAxisAngle(_axisVec, headPitch * weight);
      _deltaWorldQ.multiply(_deltaLocalQ);
      applyWorldDeltaToBone(entry.bone, _deltaWorldQ, entry.restQuat);
    }

    for (const entry of jaws) {
      _axisVec.set(1, 0, 0);
      _deltaWorldQ.setFromAxisAngle(_axisVec, jawOpen);
      applyWorldDeltaToBone(entry.bone, _deltaWorldQ, entry.restQuat);
    }

    for (const entry of arms) {
      _axisVec.set(0, 0, 1);
      _deltaWorldQ.setFromAxisAngle(_axisVec, armSwing * entry.side);
      _axisVec.set(1, 0, 0);
      _deltaLocalQ.setFromAxisAngle(_axisVec, armSwing * 0.55);
      _deltaWorldQ.multiply(_deltaLocalQ);
      applyWorldDeltaToBone(entry.bone, _deltaWorldQ, entry.restQuat);
    }

    const wingFreq = currentAction === 'attack' ? 11.5 : 6.2;
    const flap = Math.sin(phaseTime * wingFreq) * (currentAction === 'faint' ? 0.04 : 0.34);
    for (const entry of wings) {
      _axisVec.set(0, 0, 1);
      _deltaWorldQ.setFromAxisAngle(_axisVec, flap * entry.side);
      applyWorldDeltaToBone(entry.bone, _deltaWorldQ, entry.restQuat);
    }

    for (let i = 0; i < tails.length; i++) {
      const entry = tails[i];
      const wave = Math.sin(phaseTime * tailFreq - i * 0.6) * tailAmp;
      _axisVec.set(0, 1, 0);
      _deltaWorldQ.setFromAxisAngle(_axisVec, wave);
      applyWorldDeltaToBone(entry.bone, _deltaWorldQ, entry.restQuat);
    }
  };

  return { update, setAction };
}

export async function loadPokemonGlbInstance(
  pokemonId: number,
  isShiny: boolean,
  targetHeight = 1.75
): Promise<LoadedPokemonGlb> {
  const localSpec = get3DGlbModel(pokemonId, isShiny);
  let hasNativeShiny = localSpec.hasNativeShiny;

  // Local-first cascade with automatic GitHub CDN & regular-shiny-tint fallback
  const candidateUrls: { url: string; nativeShiny: boolean }[] = [];
  if (isShiny) {
    if (localSpec.hasNativeShiny) {
      candidateUrls.push({ url: localSpec.url, nativeShiny: true });
    }
    candidateUrls.push({ url: get3DGlbCdnUrl(pokemonId, true), nativeShiny: true });
    candidateUrls.push({ url: get3DGlbModel(pokemonId, false).url, nativeShiny: false });
    candidateUrls.push({ url: get3DGlbCdnUrl(pokemonId, false), nativeShiny: false });
  } else {
    candidateUrls.push({ url: localSpec.url, nativeShiny: false });
    candidateUrls.push({ url: get3DGlbCdnUrl(pokemonId, false), nativeShiny: false });
  }

  let gltf: GLTF | null = null;
  let lastErr: unknown = null;
  for (const cand of candidateUrls) {
    try {
      gltf = await loadRawGltf(cand.url);
      hasNativeShiny = cand.nativeShiny;
      break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!gltf) {
    throw lastErr || new Error(`Could not load 3D GLB model #${pokemonId}`);
  }

  const cloned = SkeletonUtils.clone(gltf.scene);

  const clonedMaterials: THREE.Material[] = [];
  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const processMat = (mat: THREE.Material): THREE.Material => {
      const m = mat.clone();
      clonedMaterials.push(m);
      const std = m as THREE.MeshStandardMaterial;
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
      }
      if ('envMapIntensity' in std) {
        std.envMapIntensity = 0.85;
      }
      if ('roughness' in std && typeof std.roughness === 'number') {
        std.roughness = Math.max(0.32, Math.min(0.85, std.roughness));
      }
      if (isShiny && !hasNativeShiny && 'emissive' in std && std.emissive) {
        std.emissive.setHex(0x3a2a06);
        std.emissiveIntensity = 0.45;
      }
      return m;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(processMat);
    } else if (mesh.material) {
      mesh.material = processMat(mesh.material);
    }
  });

  const wrapper = new THREE.Group();
  wrapper.add(cloned);
  wrapper.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeHeight = Math.max(size.y, 0.01);
  const safeMax = Math.max(size.x, size.y, size.z, 0.01);
  const scaleByH = targetHeight / safeHeight;
  const scaleByMax = (targetHeight * 1.35) / safeMax;
  const finalScale = Math.min(scaleByH, scaleByMax);

  cloned.scale.setScalar(finalScale);
  wrapper.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(cloned);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  let anchorX = scaledCenter.x;
  let anchorZ = scaledCenter.z;
  let hipsNode: THREE.Object3D | null = null;
  cloned.traverse((obj) => {
    const norm = normalizeBoneName(obj.name || '');
    if (!hipsNode && /^(Hips|Waist|Pelvis)$/i.test(norm)) {
      hipsNode = obj;
    }
  });
  if (hipsNode) {
    const hipsPos = new THREE.Vector3();
    (hipsNode as THREE.Object3D).getWorldPosition(hipsPos);
    anchorX = hipsPos.x * 0.75 + scaledCenter.x * 0.25;
    anchorZ = hipsPos.z * 0.75 + scaledCenter.z * 0.25;
  }

  cloned.position.x -= anchorX;
  cloned.position.z -= anchorZ;
  cloned.position.y -= scaledBox.min.y;
  wrapper.updateMatrixWorld(true);

  const clips = classifyAnimations(gltf.animations || []);
  let mixer: THREE.AnimationMixer | null = null;
  let currentAction: THREE.AnimationAction | null = null;
  let proceduralRig: ProceduralRig | null = null;

  if (clips.idle) {
    mixer = new THREE.AnimationMixer(cloned);
    currentAction = mixer.clipAction(clips.idle);
    currentAction.setLoop(THREE.LoopRepeat, Infinity);
    currentAction.play();
  } else {
    proceduralRig = createProceduralSkeletonRig(pokemonId, cloned, wrapper);
  }

  const playAction = (kind: GlbAnimKind) => {
    if (proceduralRig) {
      proceduralRig.setAction(kind);
      return;
    }
    if (!mixer) return;
    const clip = clips[kind] || clips.idle;
    if (!clip) return;

    const nextAction = mixer.clipAction(clip);
    if (currentAction === nextAction && kind === 'idle') return;

    nextAction.reset();
    if (kind === 'idle') {
      nextAction.setLoop(THREE.LoopRepeat, Infinity);
    } else if (kind === 'faint') {
      nextAction.setLoop(THREE.LoopOnce, 1);
      nextAction.clampWhenFinished = true;
    } else {
      nextAction.setLoop(THREE.LoopOnce, 1);
      nextAction.clampWhenFinished = false;
    }

    if (currentAction && currentAction !== nextAction) {
      currentAction.crossFadeTo(nextAction, 0.16, false);
    }
    nextAction.play();
    currentAction = nextAction;
  };

  if (mixer) {
    mixer.addEventListener('finished', () => {
      if (clips.idle && currentAction?.getClip() !== clips.faint) {
        playAction('idle');
      }
    });
  }

  const update = (delta: number) => {
    if (mixer) {
      mixer.update(delta);
    } else if (proceduralRig) {
      proceduralRig.update(delta);
    }
  };

  const dispose = () => {
    if (mixer) {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
    }
    for (const mat of clonedMaterials) {
      mat.dispose();
    }
  };

  return {
    wrapper,
    model: cloned,
    mixer,
    clips,
    hasNativeShiny,
    playAction,
    update,
    dispose
  };
}
