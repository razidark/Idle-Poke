import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { get3DGlbModel, get3DGlbCdnUrl } from './helpers';

export type GlbAnimKind = 'idle' | 'walk' | 'attack' | 'hit' | 'faint';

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

// Species body-plan taxonomy across all 151 Kanto Pokémon (verified by 151-GLB bone audit)
// Birds & winged species whose wings are rigged as LArm / LForeArm (NOT legs/scythes)
const BIRD_WING_ARM_SPECIES = new Set<number>([
  16, 17, 18, 21, 22, 83, 142, 144
]);

// Grounded / perching birds whose T-pose wings should rest slightly folded down & swept back
// Note: #16 Pidgey & #21 Spearow GLBs have full spread flying wings, so they hover & flap dynamically!
const PERCHING_BIRD_SPECIES = new Set<number>([
  83
]);

// Active hovering/flapping birds whose wings perform full aerodynamic upstroke/downstroke + synced body lift
const FLYING_BIRD_SPECIES = new Set<number>([
  16, 17, 18, 21, 22, 142, 144, 145
]);

// Winged species whose wings are rigged on LShoulder / RShoulder directly (no LArm)
const SHOULDER_WING_SPECIES = new Set<number>([
  145
]);

// Insects & dragons whose wings are rigged as LFeeler* / RFeeler* (separate from arms/legs!)
// #6 Charizard (LFeeler1/RFeeler1), #12 Butterfree (LFeelerA1/B1), #49 Venomoth (LFeelerA1/B1), #123 Scyther (LFeelerA/B)
const FEELER_WING_SPECIES = new Set<number>([
  6, 12, 49, 123
]);

// Quadrupeds whose L/RShoulder & L/RArm are front legs — never droop or swing like human arms
const QUADRUPED_SPECIES = new Set<number>([
  1, 2, 3, 19, 20, 29, 30, 32, 33, 37, 38, 46, 47, 53, 58, 59, 77, 78, 79, 86, 87, 111, 128, 131, 133, 134, 135, 136
]);

// Aquatic, tentacled, or starfish species — protect limbs from human T-pose drooping
const FISH_OR_SWIM_SPECIES = new Set<number>([
  72, 73, 116, 117, 118, 119, 120, 121, 129, 130, 138, 139, 140
]);

// Rigid starfish / plant / multi-leg insects whose Arm bones should only sway subtly (never droop)
const GENTLE_LIMB_SPECIES = new Set<number>([
  49, 69, 70, 120, 121, 138, 139
]);

const FLOATING_SPECIES = new Set<number>([
  12, 15, 16, 17, 18, 21, 22, 41, 42, 49, 63, 64, 65, 81, 82, 92, 93, 94, 100, 101, 109, 110, 120, 121, 137, 142, 144, 145, 146, 150, 151
]);

const SERPENT_SPECIES = new Set<number>([
  23, 24, 95, 130, 147, 148
]);

// Models whose glTF bind pose was exported Z-up (+90° pitched forward onto their face) without a root conversion
const ROTATE_UPRIGHT_X_SPECIES = new Set<number>([
  25
]);

// Models whose ONLY embedded animation is a non-idle action (e.g., #6 Chariard_dizzy, #25 Impactrueno, #40 sleep/taunt)
// Use our clean procedural rig for idle so they never stagger dizzy or spam attacks while standing still.
const FORCE_PROCEDURAL_RIG_SPECIES = new Set<number>([
  6, 25, 40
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

  result.walk =
    findByPattern(/walk01|walk|run01|run/i) ||
    result.idle;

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

// Reusable scratch math objects for zero-GC procedural bone rigging (all in wrapper-local model space)
const _bonePos = new THREE.Vector3();
const _childPos = new THREE.Vector3();
const _curDir = new THREE.Vector3();
const _targetDir = new THREE.Vector3();
const _parentModelQ = new THREE.Quaternion();
const _parentModelQInv = new THREE.Quaternion();
const _deltaModelQ = new THREE.Quaternion();
const _deltaLocalQ = new THREE.Quaternion();
const _extraModelQ = new THREE.Quaternion();
const _axisVec = new THREE.Vector3();

/**
 * Applies a rotation defined in wrapper-local model space (+X left, +Y up, +Z forward)
 * directly to a bone during setup (when wrapper has identity transform).
 */
function applySetupModelDeltaToBone(bone: THREE.Object3D, deltaModelQ: THREE.Quaternion) {
  const parent = bone.parent;
  if (!parent) {
    bone.quaternion.premultiply(deltaModelQ);
    return;
  }
  parent.getWorldQuaternion(_parentModelQ);
  _parentModelQInv.copy(_parentModelQ).invert();
  _deltaLocalQ.copy(_parentModelQInv).multiply(deltaModelQ).multiply(_parentModelQ);
  bone.quaternion.premultiply(_deltaLocalQ);
}

/**
 * Applies a wrapper-local model-space rotation at runtime using the bone's precomputed
 * rest-frame parent orientation. Completely invariant to wrapper.rotation.y in BattleStage3D!
 */
function applyRuntimeModelDelta(entry: RigBoneEntry, deltaModelQ: THREE.Quaternion) {
  _deltaLocalQ.copy(entry.parentModelQInv).multiply(deltaModelQ).multiply(entry.parentModelQ);
  entry.bone.quaternion.copy(entry.restQuat).premultiply(_deltaLocalQ);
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
  parentModelQ: THREE.Quaternion;
  parentModelQInv: THREE.Quaternion;
  side: -1 | 0 | 1;
  index: number;
  weight: number;
}

interface ProceduralRig {
  update: (delta: number) => void;
  setAction: (kind: GlbAnimKind) => void;
}

/**
 * Universal All-151 Kanto Procedural Skeleton Relaxer & Animator:
 * - Operates 100% in wrapper-local model space (+X left, +Y up, +Z forward), so rotating the
 *   Pokémon in BattleStage3D or Showcase NEVER twists wings, spines, or limbs off-axis!
 * - Separates primary joints (LArm/RArm) from secondary follow-through (LForeArm/RForeArm) and
 *   keeps torso-anchored LShoulder/RShoulder locked during animation to prevent mesh tearing.
 * - Handles perching birds (Pidgey/Spearow/Farfetch'd), soaring birds (Pidgeotto/Pidgeot/Fearow/Articuno/Aerodactyl),
 *   shoulder-winged birds (Zapdos), feeler-winged insects/dragons (Butterfree/Venomoth/Scyther/Charizard),
 *   quadrupeds, aquatic/tentacle species, serpents, and boneless/rigid models.
 */
function createProceduralSkeletonRig(
  pokemonId: number,
  root: THREE.Object3D,
  wrapper: THREE.Group
): ProceduralRig {
  wrapper.updateMatrixWorld(true);

  const isBirdWingArms = BIRD_WING_ARM_SPECIES.has(pokemonId);
  const isPerchingBird = PERCHING_BIRD_SPECIES.has(pokemonId);
  const isFlyingBird = FLYING_BIRD_SPECIES.has(pokemonId);
  const isShoulderWing = SHOULDER_WING_SPECIES.has(pokemonId);
  const isFeelerWing = FEELER_WING_SPECIES.has(pokemonId);
  const isQuadruped = QUADRUPED_SPECIES.has(pokemonId);
  const isFish = FISH_OR_SWIM_SPECIES.has(pokemonId);
  const isGentleLimb = GENTLE_LIMB_SPECIES.has(pokemonId);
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
      if (norm && /Shoulder|Arm|ForeArm|Hand|Head|Neck|Jaw|Beak|Spine|Waist|Hips|Tail|Wing|Feeler/i.test(norm)) {
        allNodes.push({ bone: obj, norm });
      }
    });
  }

  // Reference torso center X in wrapper-local space for reliable left (+1) / right (-1) detection
  let centerX = 0;
  const hipsEntry = allNodes.find(({ norm }) => /^(Hips|Waist|Pelvis|Spine1?)$/i.test(norm));
  if (hipsEntry) {
    hipsEntry.bone.getWorldPosition(_bonePos);
    centerX = _bonePos.x;
  }

  // Step 1A: Relax horizontal T-pose arms on bipeds (excluding quadrupeds, birds, fish, gentle-limb species)
  if (!isQuadruped && !isBirdWingArms && !isShoulderWing && !isFish && !isGentleLimb) {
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

      // Horizontal T-pose check: limb points strongly sideways (|x| > 0.45) and flat (|y| < 0.50)
      if (Math.abs(_curDir.x) > 0.45 && Math.abs(_curDir.y) < 0.5) {
        const isShoulder = /shoulder/i.test(norm);
        const dropY = isShoulder ? -0.18 : -0.72;
        const forwardZ = isShoulder ? 0.12 : 0.42;
        _targetDir
          .set(_curDir.x * (isShoulder ? 0.92 : 0.58), _curDir.y + dropY, _curDir.z + forwardZ)
          .normalize();
        _deltaModelQ.setFromUnitVectors(_curDir, _targetDir);
        applySetupModelDeltaToBone(bone, _deltaModelQ);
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
      _targetDir.set(_curDir.x * 0.65, _curDir.y - 0.08, _curDir.z + 0.45).normalize();
      _deltaModelQ.setFromUnitVectors(_curDir, _targetDir);
      applySetupModelDeltaToBone(bone, _deltaModelQ);
      bone.updateMatrixWorld(true);
    }
  }

  // Step 1B: Gently tuck airplane-flat T-pose wings on perching birds (Pidgey #16, Spearow #21, Farfetch'd #83)
  // Leaves LShoulder/RShoulder completely untouched so chest/flank feathers stay anchored cleanly!
  if (isPerchingBird) {
    const birdArms = allNodes.filter(({ norm }) => /^(L|R)Arm\d*$/i.test(norm));
    for (const { bone } of birdArms) {
      wrapper.updateMatrixWorld(true);
      bone.getWorldPosition(_bonePos);
      if (!getBoneChildWorldPos(bone, _childPos)) continue;
      _curDir.subVectors(_childPos, _bonePos);
      if (_curDir.lengthSq() < 1e-6) continue;
      _curDir.normalize();
      if (Math.abs(_curDir.x) > 0.65 && Math.abs(_curDir.y) < 0.35) {
        // Angle wing slightly down (~-18°) and swept back (~-14°) into a natural alert bird stance
        _targetDir.set(_curDir.x * 0.88, _curDir.y - 0.3, _curDir.z - 0.24).normalize();
        _deltaModelQ.setFromUnitVectors(_curDir, _targetDir);
        applySetupModelDeltaToBone(bone, _deltaModelQ);
        bone.updateMatrixWorld(true);
      }
    }
  }

  // Recompute final rest-pose world matrices (while wrapper is at identity) and snapshot every bone's parentModelQ
  wrapper.updateMatrixWorld(true);

  const makeEntry = (bone: THREE.Object3D, index: number, weight = 1, sideOverride?: -1 | 0 | 1): RigBoneEntry => {
    const parentModelQ = new THREE.Quaternion();
    if (bone.parent) {
      bone.parent.getWorldQuaternion(parentModelQ);
    }
    const parentModelQInv = parentModelQ.clone().invert();
    let side: -1 | 0 | 1 = sideOverride ?? 0;
    if (sideOverride === undefined) {
      bone.getWorldPosition(_bonePos);
      if (Math.abs(_bonePos.x - centerX) > 0.005) {
        side = _bonePos.x >= centerX ? 1 : -1;
      }
    }
    return {
      bone,
      restQuat: bone.quaternion.clone(),
      parentModelQ,
      parentModelQInv,
      side,
      index,
      weight,
    };
  };

  // Classify bones into clean non-overlapping animation groups (no Shoulder+Arm+ForeArm triple stacking!)
  const spines: RigBoneEntry[] = [];
  const heads: RigBoneEntry[] = [];
  const jaws: RigBoneEntry[] = [];
  const upperArms: RigBoneEntry[] = [];
  const foreArms: RigBoneEntry[] = [];
  const thighs: RigBoneEntry[] = [];
  const primaryWings: RigBoneEntry[] = [];
  const secondaryWings: RigBoneEntry[] = [];
  const tails: RigBoneEntry[] = [];

  for (const { bone, norm } of allNodes) {
    if (/^(Spine|Waist)\d*$/i.test(norm) || /^spine_0?\d+$/i.test(norm)) {
      spines.push(makeEntry(bone, spines.length, 1, 0));
    } else if (/^(Head|Neck\d*)$/i.test(norm)) {
      heads.push(makeEntry(bone, heads.length, 1, 0));
    } else if (/^(Jaw|LowerBeak)\d*$/i.test(norm)) {
      jaws.push(makeEntry(bone, jaws.length, 1, 0));
    } else if (
      /^(L|R)(Thigh|UpperLeg)\d*$/i.test(norm) ||
      /^(left|right)[_\s]?(thigh|leg_0?1)\d*$/i.test(norm)
    ) {
      thighs.push(makeEntry(bone, thighs.length, 1));
    } else if (/wing/i.test(norm)) {
      const isOuter = /(0?[2-9]|ex|tip)/i.test(norm);
      if (isOuter) {
        secondaryWings.push(makeEntry(bone, secondaryWings.length, 0.5));
      } else {
        primaryWings.push(makeEntry(bone, primaryWings.length, 1));
      }
    } else if (isFeelerWing && /^(L|R)Feeler([AB]?1|[AB])$/i.test(norm)) {
      // Actual wing roots on Charizard (#6 LFeeler1), Butterfree (#12 LFeelerA1/B1), Venomoth (#49 LFeelerA1/B1), Scyther (#123 LFeelerA/B)
      primaryWings.push(makeEntry(bone, primaryWings.length, 1));
    } else if (isShoulderWing && /^(L|R)Shoulder\d*$/i.test(norm)) {
      // Zapdos (#145) whose wings are rooted directly on LShoulder/RShoulder
      primaryWings.push(makeEntry(bone, primaryWings.length, 1));
    } else if (isBirdWingArms && /^(L|R)Arm\d*$/i.test(norm)) {
      // Primary wing joint on Pidgey, Pidgeotto, Pidgeot, Spearow, Fearow, Farfetch'd, Aerodactyl, Articuno
      primaryWings.push(makeEntry(bone, primaryWings.length, 1));
    } else if (isBirdWingArms && /^(L|R)ForeArm\d*$/i.test(norm)) {
      // Outer wingtip follow-through (phase-lagged, smaller amplitude)
      secondaryWings.push(makeEntry(bone, secondaryWings.length, 0.55));
    } else if (
      !isBirdWingArms &&
      !isShoulderWing &&
      !isQuadruped &&
      (/^(L|R)(Arm|UpperArm)\d*$/i.test(norm) || /^(left|right)[_\s]?(arm|upperarm)(_0?1)?$/i.test(norm))
    ) {
      upperArms.push(makeEntry(bone, upperArms.length, isGentleLimb ? 0.35 : 1));
    } else if (
      !isBirdWingArms &&
      !isShoulderWing &&
      !isQuadruped &&
      (/^(L|R)ForeArm\d*$/i.test(norm) || /^(left|right)[_\s]?(forearm|arm_0?2)$/i.test(norm))
    ) {
      foreArms.push(makeEntry(bone, foreArms.length, isGentleLimb ? 0.2 : 0.35));
    } else if (/^Tail/i.test(norm)) {
      const numMatch = norm.match(/(\d+)/);
      const tailIdx = numMatch ? parseInt(numMatch[1], 10) : tails.length + 1;
      tails.push(makeEntry(bone, tailIdx, 1, 0));
    }
  }
  tails.sort((a, b) => a.index - b.index);

  const baseRootScale = root.scale.clone();
  const baseRootPosY = root.position.y;
  const hasSkeletonAnimTargets =
    spines.length + heads.length + upperArms.length + foreArms.length + primaryWings.length + secondaryWings.length + tails.length > 0;

  let phaseTime = Math.random() * Math.PI * 2;
  let currentAction: GlbAnimKind = 'idle';
  let actionElapsed = 0;

  const setAction = (kind: GlbAnimKind) => {
    if (kind === currentAction && (kind === 'idle' || kind === 'walk')) return;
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

    // Aerodynamic flight rhythm for flying birds (Pidgey, Pidgeotto, Pidgeot, Spearow, Fearow, Aerodactyl, Articuno, Zapdos)
    const isSmallBird = pokemonId === 16 || pokemonId === 21;
    const isInsectBuzz = pokemonId === 12 || pokemonId === 49 || pokemonId === 123;
    const wingFreq =
      currentAction === 'attack'
        ? (isInsectBuzz ? 16.5 : isSmallBird ? 14.5 : 11.0)
        : (isInsectBuzz ? 10.0 : isSmallBird ? 9.2 : isFlyingBird ? 6.6 : 4.6);

    // Asymmetric bird stroke: snappy powerful downstroke, fluid sweeping upstroke (just like Gen 6/7/8 official animations!)
    const wingPhase = phaseTime * wingFreq;
    const birdWave = Math.sin(wingPhase) + 0.2 * Math.sin(2 * wingPhase - 0.35);

    // Subtle whole-body squash/stretch & wingbeat-synchronized hover lift!
    let stretchY = 1 + breath * (hasSkeletonAnimTargets ? 0.014 : 0.042);
    let stretchXZ = 1 - breath * (hasSkeletonAnimTargets ? 0.007 : 0.022);
    let hoverY = isFlyingBird
      ? 0.24 + Math.sin(wingPhase - 1.25) * (isSmallBird ? 0.11 : 0.14)
      : isFloating
      ? Math.sin(phaseTime * 2.4) * 0.1 + 0.12
      : 0;
    let bodyPitch = isFlyingBird ? Math.sin(wingPhase - 0.6) * 0.08 : 0;

    if (currentAction === 'attack') {
      const p = Math.min(1, actionElapsed / 0.58);
      const env = Math.sin(p * Math.PI);
      stretchY *= 1 + env * 0.055;
      bodyPitch = env * 0.15;
    } else if (currentAction === 'hit') {
      const p = Math.min(1, actionElapsed / 0.42);
      const env = Math.sin(p * Math.PI);
      stretchY *= 1 - env * 0.08;
      bodyPitch = -env * 0.18;
    } else if (currentAction === 'faint') {
      const p = Math.min(1, actionElapsed / 0.55);
      stretchY *= 1 - p * 0.18;
      hoverY *= 1 - p;
      bodyPitch = p * 0.42;
    }

    root.scale.set(baseRootScale.x * stretchXZ, baseRootScale.y * stretchY, baseRootScale.z * stretchXZ);
    root.position.y = baseRootPosY + hoverY;
    root.rotation.x = hasSkeletonAnimTargets ? bodyPitch * 0.3 : bodyPitch;
    if (!hasSkeletonAnimTargets) {
      root.rotation.z = sway * (isFish ? 0.12 : 0.045);
    }

    if (!hasSkeletonAnimTargets) return;

    let spinePitch = breath * 0.04;
    let spineYaw = sway * (isSerpent || isFish ? 0.14 : 0.035);
    let headPitch = -breath * 0.03;
    let headYaw = Math.sin(phaseTime * 1.15) * 0.085;
    let armSwing = breath * (isFish ? 0.16 : 0.065);
    let legSwing = 0;
    let jawOpen = Math.max(0, breath) * 0.05;
    let tailAmp = isSerpent ? 0.2 : isFish ? 0.24 : 0.12;
    let tailFreq = isFish ? 6.0 : isSerpent ? 3.8 : 3.2;

    if (currentAction === 'walk') {
      const walkCycle = Math.sin(phaseTime * 9.5);
      spinePitch = 0.08 + Math.abs(walkCycle) * 0.03;
      spineYaw = walkCycle * (isSerpent ? 0.26 : 0.08);
      headPitch = -0.05;
      headYaw = -walkCycle * 0.04;
      armSwing = walkCycle * 0.26;
      legSwing = walkCycle * 0.44;
      tailAmp *= 1.45;
      tailFreq *= 1.6;
      if (!hasSkeletonAnimTargets || thighs.length === 0) {
        // Lively waddle-hop for legless/boneless Pokémon while walking
        root.rotation.z = walkCycle * 0.075;
      }
    } else if (currentAction === 'attack') {
      const p = Math.min(1, actionElapsed / 0.58);
      const strike = p < 0.28
        ? -Math.sin((p / 0.28) * Math.PI * 0.5) * 0.2
        : Math.sin(((p - 0.28) / 0.72) * Math.PI) * 0.32;
      spinePitch += strike;
      headPitch += strike * 0.55;
      armSwing += strike * 1.1;
      jawOpen = Math.sin(p * Math.PI) * 0.34;
      tailAmp *= 1.65;
      tailFreq *= 2.0;
    } else if (currentAction === 'hit') {
      const p = Math.min(1, actionElapsed / 0.42);
      const recoil = Math.sin(p * Math.PI) * 0.28;
      spinePitch -= recoil;
      headPitch -= recoil * 0.7;
      armSwing -= recoil * 0.8;
    } else if (currentAction === 'faint') {
      const p = Math.min(1, actionElapsed / 0.55);
      spinePitch = p * 0.5;
      headPitch = p * 0.38;
      armSwing = -p * 0.3;
      tailAmp = 0.02;
    }

    for (let i = 0; i < spines.length; i++) {
      const entry = spines[i];
      const weight = 1 / Math.max(1, spines.length);
      _axisVec.set(1, 0, 0);
      _deltaModelQ.setFromAxisAngle(_axisVec, spinePitch * weight);
      _axisVec.set(0, 1, 0);
      _extraModelQ.setFromAxisAngle(_axisVec, spineYaw * weight);
      _deltaModelQ.multiply(_extraModelQ);
      applyRuntimeModelDelta(entry, _deltaModelQ);
    }

    for (let i = 0; i < heads.length; i++) {
      const entry = heads[i];
      const weight = 1 / Math.max(1, heads.length);
      _axisVec.set(0, 1, 0);
      _deltaModelQ.setFromAxisAngle(_axisVec, headYaw * weight);
      _axisVec.set(1, 0, 0);
      _extraModelQ.setFromAxisAngle(_axisVec, headPitch * weight);
      _deltaModelQ.multiply(_extraModelQ);
      applyRuntimeModelDelta(entry, _deltaModelQ);
    }

    for (const entry of jaws) {
      _axisVec.set(1, 0, 0);
      _deltaModelQ.setFromAxisAngle(_axisVec, jawOpen);
      applyRuntimeModelDelta(entry, _deltaModelQ);
    }

    for (const entry of upperArms) {
      const swing = armSwing * entry.weight;
      _axisVec.set(0, 0, 1);
      _deltaModelQ.setFromAxisAngle(_axisVec, swing * entry.side);
      _axisVec.set(1, 0, 0);
      _extraModelQ.setFromAxisAngle(_axisVec, swing * 0.5);
      _deltaModelQ.multiply(_extraModelQ);
      applyRuntimeModelDelta(entry, _deltaModelQ);
    }

    for (const entry of foreArms) {
      const swing = armSwing * entry.weight;
      _axisVec.set(1, 0, 0);
      _deltaModelQ.setFromAxisAngle(_axisVec, swing * 0.65);
      applyRuntimeModelDelta(entry, _deltaModelQ);
    }

    for (const entry of thighs) {
      // Alternating left (+1) / right (-1) leg stride around model-local X axis!
      _axisVec.set(1, 0, 0);
      _deltaModelQ.setFromAxisAngle(_axisVec, legSwing * entry.side);
      applyRuntimeModelDelta(entry, _deltaModelQ);
    }

    // Wing flap in wrapper-local model space (Z-axis = vertical lift stroke, Y = forward sweep, X = feather pitch)
    const baseFlapAmp =
      currentAction === 'faint'
        ? 0.03
        : currentAction === 'attack'
        ? (isPerchingBird ? 0.32 : 0.68)
        : (isPerchingBird ? 0.16 : isInsectBuzz ? 0.38 : isSmallBird ? 0.56 : isFlyingBird ? 0.48 : 0.3);

    const primaryFlap = (isFlyingBird ? birdWave : Math.sin(wingPhase)) * baseFlapAmp;
    const secondaryFlap = Math.sin(wingPhase - 0.92) * (baseFlapAmp * (isFlyingBird ? 0.72 : 0.52));
    const wingSweepY = isFlyingBird ? Math.cos(wingPhase) * (baseFlapAmp * 0.28) : 0;
    const wingPitchX = isFlyingBird ? Math.cos(wingPhase) * (baseFlapAmp * 0.22) : 0;

    for (const entry of primaryWings) {
      if (isInsectBuzz) {
        // Butterfly/moth/mantis wings hinge behind the back: flutter primarily around Y (forward/back) + subtle Z lift
        _axisVec.set(0, 1, 0);
        _deltaModelQ.setFromAxisAngle(_axisVec, -primaryFlap * entry.side);
        _axisVec.set(0, 0, 1);
        _extraModelQ.setFromAxisAngle(_axisVec, primaryFlap * 0.25 * entry.side);
        _deltaModelQ.multiply(_extraModelQ);
      } else {
        // Birds, bats, & dragons: natural upward/downward wing stroke + aerodynamic forward sweep & feather twist
        _axisVec.set(0, 0, 1);
        _deltaModelQ.setFromAxisAngle(_axisVec, primaryFlap * entry.side * entry.weight);
        if (isFlyingBird) {
          _axisVec.set(0, 1, 0);
          _extraModelQ.setFromAxisAngle(_axisVec, wingSweepY * entry.side);
          _deltaModelQ.multiply(_extraModelQ);
          _axisVec.set(1, 0, 0);
          _extraModelQ.setFromAxisAngle(_axisVec, wingPitchX);
          _deltaModelQ.multiply(_extraModelQ);
        }
      }
      applyRuntimeModelDelta(entry, _deltaModelQ);
    }

    for (const entry of secondaryWings) {
      // Outer wingtip bends gracefully behind primary stroke (whipping down on power stroke, folding subtly on upstroke)
      _axisVec.set(0, 0, 1);
      _deltaModelQ.setFromAxisAngle(_axisVec, secondaryFlap * entry.side * entry.weight);
      if (isFlyingBird) {
        _axisVec.set(0, 1, 0);
        _extraModelQ.setFromAxisAngle(_axisVec, -Math.max(0, Math.sin(wingPhase - 0.4)) * 0.22 * entry.side);
        _deltaModelQ.multiply(_extraModelQ);
      }
      applyRuntimeModelDelta(entry, _deltaModelQ);
    }

    for (let i = 0; i < tails.length; i++) {
      const entry = tails[i];
      if (isFlyingBird) {
        // Bird tail feathers pitch gently to counterbalance every wingbeat!
        const tailBalance = -Math.sin(wingPhase - 0.4) * 0.16;
        _axisVec.set(1, 0, 0);
        _deltaModelQ.setFromAxisAngle(_axisVec, tailBalance);
        applyRuntimeModelDelta(entry, _deltaModelQ);
      } else {
        const wave = Math.sin(phaseTime * tailFreq - i * 0.6) * tailAmp;
        _axisVec.set(0, 1, 0);
        _deltaModelQ.setFromAxisAngle(_axisVec, wave);
        applyRuntimeModelDelta(entry, _deltaModelQ);
      }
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
  const modelPivot = new THREE.Group();
  if (ROTATE_UPRIGHT_X_SPECIES.has(pokemonId)) {
    cloned.rotation.x = -Math.PI / 2;
  }
  modelPivot.add(cloned);
  wrapper.add(modelPivot);
  wrapper.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(modelPivot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeHeight = Math.max(size.y, 0.01);
  const safeMax = Math.max(size.x, size.y, size.z, 0.01);
  const scaleByH = targetHeight / safeHeight;
  const scaleByMax = (targetHeight * 1.35) / safeMax;
  const finalScale = Math.min(scaleByH, scaleByMax);

  modelPivot.scale.setScalar(finalScale);
  wrapper.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(modelPivot);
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

  modelPivot.position.x -= anchorX;
  modelPivot.position.z -= anchorZ;
  modelPivot.position.y -= scaledBox.min.y;
  wrapper.updateMatrixWorld(true);

  const clips = classifyAnimations(gltf.animations || []);
  let mixer: THREE.AnimationMixer | null = null;
  let currentAction: THREE.AnimationAction | null = null;
  let proceduralRig: ProceduralRig | null = null;

  if (clips.idle && !FORCE_PROCEDURAL_RIG_SPECIES.has(pokemonId)) {
    mixer = new THREE.AnimationMixer(cloned);
    currentAction = mixer.clipAction(clips.idle);
    currentAction.setLoop(THREE.LoopRepeat, Infinity);
    currentAction.play();
  } else {
    proceduralRig = createProceduralSkeletonRig(pokemonId, modelPivot, wrapper);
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
    if (currentAction === nextAction && (kind === 'idle' || kind === 'walk')) return;

    nextAction.reset();
    if (kind === 'idle' || kind === 'walk') {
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
