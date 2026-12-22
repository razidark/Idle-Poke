import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { TimeOfDay, WeatherType } from '../types';
import { ROUTES, POKEMON_DB } from '../data/pokemon';
import { getRouteVisualTheme } from '../data/routeThemes';
import {
  getOverworldZoneMap,
  getSurfaceSoundKind,
  isWalkableTile,
  OverworldBuilding,
  OverworldNpc,
  OverworldZoneMap,
  tileToWorld,
  worldToTile
} from '../data/overworldMaps';
import { OverworldController } from '../engine/overworldAI';
import { loadPokemonGlbInstance, LoadedPokemonGlb } from '../utils/pokemonGlbLoader';
import { getSprite } from '../utils/helpers';
import {
  playEncounterAlertSound,
  playFootstepSound,
  playGrassRustleSound,
  playItemPickupSound,
  playPokemonCry,
  playShinySparkleSound
} from '../utils/audio';

export interface OverworldTrainerPos {
  routeId: number;
  x: number;
  z: number;
  yaw: number;
}

export interface OverworldStage3DProps {
  routeNumber: number;
  routeType: 'route' | 'gym' | 'event' | 'raid';
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  gameSpeed: number;
  autoWalk: boolean;
  bikeActive: boolean;
  isHealing: boolean;
  shouldAutoAdvance: boolean;
  canAdvanceManually: boolean;
  playerPokemonId: number;
  playerIsShiny: boolean;
  caughtSpeciesIds: number[];
  collectedItemIndices: number[];
  initialTrainerPos?: OverworldTrainerPos | null;
  onSaveTrainerPos?: (pos: OverworldTrainerPos) => void;
  onStatusUpdate?: (statusText: string, chargePct: number) => void;
  onStepTaken?: () => void;
  onTriggerEncounter: (forcedPokemonId?: number, forceShiny?: boolean, trainerChallengeName?: string) => void;
  onCollectWorldItem: (itemIndex: number) => void;
  onAdvanceRoute: () => void;
  onClickPokeCenter?: () => void;
  onClickPokeMart?: () => void;
  onEnterPokeCenterDoor?: () => void;
  onClickLab?: () => void;
  onInteractNpc?: (npc: OverworldNpc) => void;
  onPetPartner?: () => void;
  onDexNavSpeciesClick?: (pokemonId: number) => void;
}

function createTerrainCanvasTexture(map: OverworldZoneMap, routeId: number): THREE.CanvasTexture {
  const theme = getRouteVisualTheme(routeId);
  const pxPerTile = 32;
  const w = map.cols * pxPerTile;
  const h = map.rows * pxPerTile;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grassBase = theme.ground2D[1] || '#16a34a';
  const grassDark = theme.ground2D[2] || '#15803d';
  const grassLight = theme.ground2D[0] || '#22c55e';
  const roadEdge = theme.path2D[0] || '#b45309';
  const roadCore = theme.path2D[1] || '#d97706';

  for (let tz = 0; tz < map.rows; tz++) {
    for (let tx = 0; tx < map.cols; tx++) {
      const t = map.tiles[tz][tx];
      const px = tx * pxPerTile;
      const py = tz * pxPerTile;
      const hash = ((tx * 73 + tz * 137 + routeId * 29) & 255) / 255;

      if (t === 'water') {
        ctx.fillStyle = map.isWaterLava ? '#450a0a' : map.isIceWater ? '#0c4a6e' : map.isAbyssWater ? '#1e1b4b' : '#082f49';
        ctx.fillRect(px, py, pxPerTile, pxPerTile);
      } else if (t === 'road' || t === 'bridge') {
        ctx.fillStyle = roadCore;
        ctx.fillRect(px, py, pxPerTile, pxPerTile);
        // Natural pebble & worn-trail speckles (no harsh tile grid lines)
        ctx.fillStyle = roadEdge;
        ctx.fillRect(px + Math.floor(hash * 18), py + 6, 5, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(px + 6 + Math.floor(hash * 12), py + 18, 4, 3);
      } else if (t === 'plaza') {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(px, py, pxPerTile, pxPerTile);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(px + 2, py + 2, pxPerTile - 4, pxPerTile - 4);
        ctx.strokeStyle = 'rgba(15,23,42,0.07)';
        ctx.strokeRect(px + 0.5, py + 0.5, pxPerTile - 1, pxPerTile - 1);
      } else if (t === 'sand') {
        ctx.fillStyle = map.isIceWater ? '#bae6fd' : '#eab308';
        ctx.fillRect(px, py, pxPerTile, pxPerTile);
        ctx.fillStyle = map.isIceWater ? '#e0f2fe' : '#fde047';
        ctx.fillRect(px + 2, py + 2, pxPerTile - 4, pxPerTile - 4);
      } else if (t === 'cave_floor' || t === 'rock_wall') {
        ctx.fillStyle = '#334155';
        ctx.fillRect(px, py, pxPerTile, pxPerTile);
        ctx.fillStyle = hash > 0.5 ? '#3f4d63' : '#293548';
        ctx.fillRect(px + 2, py + 2, pxPerTile - 4, pxPerTile - 4);
      } else if (t === 'tall_grass') {
        // Blend tall-grass ground smoothly into the meadow with subtle lush undergrowth
        ctx.fillStyle = grassBase;
        ctx.fillRect(px, py, pxPerTile, pxPerTile);
        ctx.fillStyle = grassDark;
        ctx.fillRect(px + 3, py + 3, pxPerTile - 6, pxPerTile - 6);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(px + 6, py + 8, 10, 8);
      } else {
        // Short grass / tree border / building base (smooth organic meadow without checkerboard)
        ctx.fillStyle = grassBase;
        ctx.fillRect(px, py, pxPerTile, pxPerTile);
        if (hash > 0.62) {
          ctx.fillStyle = grassLight;
          ctx.fillRect(px + Math.floor(hash * 18), py + Math.floor(((hash * 7) % 1) * 18), 6, 4);
        } else if (hash < 0.25) {
          ctx.fillStyle = grassDark;
          ctx.fillRect(px + Math.floor(hash * 20), py + 12, 3, 5);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createWaterCanvasTexture(isLava: boolean, isIce: boolean, isAbyss: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  if (isLava) {
    grad.addColorStop(0, '#dc2626');
    grad.addColorStop(0.5, '#f97316');
    grad.addColorStop(1, '#991b1b');
  } else if (isIce) {
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.5, '#38bdf8');
    grad.addColorStop(1, '#0ea5e9');
  } else if (isAbyss) {
    grad.addColorStop(0, '#312e81');
    grad.addColorStop(0.5, '#6d28d9');
    grad.addColorStop(1, '#1e1b4b');
  } else {
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.5, '#0ea5e9');
    grad.addColorStop(1, '#0369a1');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Flowing ripple highlights
  ctx.strokeStyle = isLava ? 'rgba(254, 240, 138, 0.55)' : 'rgba(224, 242, 254, 0.45)';
  ctx.lineWidth = 4;
  for (let y = 16; y < size; y += 32) {
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const wy = y + Math.sin((x / size) * Math.PI * 4 + y) * 5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 6);
  tex.needsUpdate = true;
  return tex;
}

function createLabelSprite(text: string, bgColor = 'rgba(9,13,22,0.82)', accentColor = '#38bdf8'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(8, 10, 240, 44, 14);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 22), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.2, 0.8, 1);
  sprite.renderOrder = 25;
  return sprite;
}

function createAlertBubbleSprite(symbol: '!' | '♥'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = symbol === '!' ? '#ffffff' : '#ffe4e6';
  ctx.beginPath();
  ctx.arc(64, 58, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = symbol === '!' ? '#ef4444' : '#f43f5e';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Speech tail
  ctx.fillStyle = symbol === '!' ? '#ffffff' : '#ffe4e6';
  ctx.beginPath();
  ctx.moveTo(50, 96);
  ctx.lineTo(64, 120);
  ctx.lineTo(78, 96);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = symbol === '!' ? '#dc2626' : '#e11d48';
  ctx.font = '900 62px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 64, 60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.95, 0.95, 1);
  sprite.renderOrder = 40;
  return sprite;
}

interface TrainerRig3D {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bikeGroup: THREE.Group;
  bikeFrontWheel: THREE.Group;
  bikeRearWheel: THREE.Group;
  surfGroup: THREE.Group;
  surfWakeRing: THREE.Mesh;
  alertSprite: THREE.Sprite;
  heartSprite: THREE.Sprite;
}

function buildStylizedTrainer3D(): TrainerRig3D {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.65 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.5 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
  const capRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });

  // Legs (articulated pivots at hip height y=0.52)
  const makeLeg = (xOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.52, 0);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.2), jeansMat);
    legMesh.position.y = -0.2;
    legMesh.castShadow = true;
    legPivot.add(legMesh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.3), shoeMat);
    shoe.position.set(0, -0.44, 0.04);
    shoe.castShadow = true;
    legPivot.add(shoe);
    return legPivot;
  };
  const leftLeg = makeLeg(0.13);
  const rightLeg = makeLeg(-0.13);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso (Red jacket + white inner tee)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.28), jacketMat);
  torso.position.y = 0.82;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const teeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.3), shirtMat);
  teeStrip.position.set(0, 0.82, 0.01);
  bodyPivot.add(teeStrip);

  // Explorer Backpack
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.18), packMat);
  backpack.position.set(0, 0.84, -0.2);
  backpack.castShadow = true;
  bodyPivot.add(backpack);

  // Arms (articulated at shoulder y=1.02)
  const makeArm = (xOff: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOff, 1.02, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, 0.16), jacketMat);
    sleeve.position.y = -0.17;
    sleeve.castShadow = true;
    armPivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat);
    hand.position.y = -0.38;
    armPivot.add(hand);
    return armPivot;
  };
  const leftArm = makeArm(0.31);
  const rightArm = makeArm(-0.31);
  bodyPivot.add(leftArm, rightArm);

  // Head + Hair + Iconic Red Trainer Cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), skinMat);
  head.position.y = 1.32;
  head.castShadow = true;
  bodyPivot.add(head);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.245, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat);
  hairBack.position.set(0, 1.33, -0.04);
  bodyPivot.add(hairBack);

  const eyeGeo = new THREE.SphereGeometry(0.03, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, hairMat);
  eyeL.position.set(0.08, 1.33, 0.21);
  const eyeR = new THREE.Mesh(eyeGeo, hairMat);
  eyeR.position.set(-0.08, 1.33, 0.21);
  bodyPivot.add(eyeL, eyeR);

  // Red Cap Dome + White Emblem + Visor
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    capRedMat
  );
  capDome.position.set(0, 1.36, 0);
  capDome.castShadow = true;
  bodyPivot.add(capDome);

  const capWhitePatch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), shirtMat);
  capWhitePatch.position.set(0, 1.46, 0.22);
  bodyPivot.add(capWhitePatch);

  const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.24), capRedMat);
  capVisor.position.set(0, 1.41, 0.24);
  capVisor.rotation.x = 0.14;
  capVisor.castShadow = true;
  bodyPivot.add(capVisor);

  // Soft Ground Shadow Disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  // 3D Kanto Mach Bicycle (red frame, chrome handlebars, twin rotating spoked wheels)
  const bikeGroup = new THREE.Group();
  bikeGroup.visible = false;
  const bikeFrameMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.45, roughness: 0.3 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });

  const makeWheel = (zPos: number) => {
    const wg = new THREE.Group();
    wg.position.set(0, 0.26, zPos);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 18), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10), chromeMat);
    hub.rotation.z = Math.PI / 2;
    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.03), chromeMat);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.44), chromeMat);
    wg.add(tire, hub, spokeA, spokeB);
    return wg;
  };
  const bikeFrontWheel = makeWheel(0.46);
  const bikeRearWheel = makeWheel(-0.44);
  bikeGroup.add(bikeFrontWheel, bikeRearWheel);

  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.88), bikeFrameMat);
  crossBar.position.set(0, 0.48, 0.01);
  const seatPost = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.07), bikeFrameMat);
  seatPost.position.set(0, 0.48, -0.2);
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, 0.07), chromeMat);
  fork.position.set(0, 0.56, 0.38);
  fork.rotation.x = -0.22;
  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.56, 8), chromeMat);
  handleBar.rotation.z = Math.PI / 2;
  handleBar.position.set(0, 0.82, 0.34);
  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.7 })
  );
  headlight.position.set(0, 0.76, 0.44);
  bikeGroup.add(crossBar, seatPost, fork, handleBar, headlight);
  group.add(bikeGroup);

  // 3D Ocean Surf Board / Lapras Raft (auto-mounts on Kanto Sea Routes!)
  const surfGroup = new THREE.Group();
  surfGroup.visible = false;
  const surfDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.62, 0.14, 14),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.15 })
  );
  surfDeck.scale.set(0.82, 1, 1.45);
  surfDeck.position.y = 0.12;
  const surfStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.16, 1.35),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 })
  );
  surfStripe.position.y = 0.13;
  const surfWakeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.82, 22),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  surfWakeRing.rotation.x = -Math.PI / 2;
  surfWakeRing.position.y = 0.06;
  surfGroup.add(surfDeck, surfStripe, surfWakeRing);
  group.add(surfGroup);

  // Emote Sprites
  const alertSprite = createAlertBubbleSprite('!');
  alertSprite.position.set(0, 2.25, 0);
  alertSprite.visible = false;
  group.add(alertSprite);

  const heartSprite = createAlertBubbleSprite('♥');
  heartSprite.position.set(0, 2.25, 0);
  heartSprite.visible = false;
  group.add(heartSprite);

  return {
    group,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    bikeGroup,
    bikeFrontWheel,
    bikeRearWheel,
    surfGroup,
    surfWakeRing,
    alertSprite,
    heartSprite
  };
}

function buildStylizedNpc3D(npc: OverworldNpc): { group: THREE.Group; rightArm: THREE.Group; bodyPivot: THREE.Group } {
  const group = new THREE.Group();
  const pos = tileToWorld(npc.tx, npc.tz);
  group.position.set(pos.x, 0, pos.z);
  group.rotation.y = npc.facingYaw;
  group.userData = { npc };

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.65 });
  const coatMat = new THREE.MeshStandardMaterial({ color: npc.coatHex, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: npc.pantsHex, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: npc.hairHex, roughness: 0.75 });

  const legGeo = new THREE.BoxGeometry(0.17, 0.48, 0.19);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(0.12, 0.24, 0);
  legL.castShadow = true;
  const legR = legL.clone();
  legR.position.x = -0.12;
  bodyPivot.add(legL, legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.28), coatMat);
  torso.position.y = 0.76;
  torso.castShadow = true;
  bodyPivot.add(torso);

  if (npc.role === 'rocket') {
    const rBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.2, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.4 })
    );
    rBadge.position.set(0, 0.78, 0.14);
    bodyPivot.add(rBadge);
  }

  const armGeo = new THREE.BoxGeometry(0.14, 0.38, 0.15);
  const leftArm = new THREE.Mesh(armGeo, coatMat);
  leftArm.position.set(0.3, 0.8, 0);
  leftArm.castShadow = true;
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(-0.3, 0.96, 0);
  const rArmMesh = new THREE.Mesh(armGeo, coatMat);
  rArmMesh.position.y = -0.16;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);
  bodyPivot.add(rightArm);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 14), skinMat);
  head.position.y = 1.26;
  head.castShadow = true;
  bodyPivot.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.245, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 1.29, -0.02);
  bodyPivot.add(hair);

  if (npc.hatHex !== undefined) {
    const hatMat = new THREE.MeshStandardMaterial({ color: npc.hatHex, roughness: 0.5 });
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.14, 12), hatMat);
    hat.position.set(0, 1.44, 0);
    bodyPivot.add(hat);
  }

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const badgeIcon =
    npc.role === 'professor'
      ? '👨‍🔬'
      : npc.role === 'gym_leader'
      ? '🏆'
      : npc.role === 'rocket'
      ? '🚀'
      : npc.role === 'rival'
      ? '⚡'
      : '🧢';
  const accent =
    npc.role === 'gym_leader'
      ? '#facc15'
      : npc.role === 'rocket'
      ? '#f43f5e'
      : npc.role === 'professor'
      ? '#38bdf8'
      : '#a78bfa';
  const lbl = createLabelSprite(`${badgeIcon} ${npc.name}`, 'rgba(9,13,22,0.84)', accent);
  lbl.scale.set(2.8, 0.68, 1);
  lbl.position.set(0, 2.05, 0);
  group.add(lbl);

  return { group, rightArm, bodyPivot };
}

function buildOverworldBuildingMesh(
  b: OverworldBuilding,
  tileSize: number,
  isNightOrDusk: boolean
): { group: THREE.Group; healRing?: THREE.Mesh } {
  const group = new THREE.Group();
  const centerTx = b.tx + (b.w - 1) / 2;
  const centerTz = b.tz + (b.d - 1) / 2;
  const pos = tileToWorld(centerTx, centerTz);
  group.position.set(pos.x, 0, pos.z);
  group.userData = { buildingKind: b.kind, buildingId: b.id, doorTile: b.doorTile };

  const bw = b.w * tileSize * 0.9;
  const bd = b.d * tileSize * 0.86;
  const wallMat = new THREE.MeshStandardMaterial({ color: b.wallHex, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: b.roofHex, roughness: 0.45, metalness: 0.12 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: isNightOrDusk ? 0xfef08a : 0x38bdf8,
    emissive: isNightOrDusk ? 0xf59e0b : 0x0284c7,
    emissiveIntensity: isNightOrDusk ? 0.95 : 0.25,
    roughness: 0.2
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: b.kind === 'pokecenter' || b.kind === 'pokemart' ? 0x0ea5e9 : 0x78350f,
    emissive: b.kind === 'pokecenter' ? 0x38bdf8 : 0x000000,
    emissiveIntensity: b.kind === 'pokecenter' ? 0.35 : 0,
    roughness: 0.35
  });

  if (b.kind === 'gate') {
    // Scenic Kanto Route Archway
    const pillarGeo = new THREE.BoxGeometry(0.45, 2.5, 0.55);
    const pLeft = new THREE.Mesh(pillarGeo, wallMat);
    pLeft.position.set(-bw * 0.42, 1.25, 0);
    pLeft.castShadow = true;
    const pRight = new THREE.Mesh(pillarGeo, wallMat);
    pRight.position.set(bw * 0.42, 1.25, 0);
    pRight.castShadow = true;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.55, 0.8), roofMat);
    beam.position.set(0, 2.55, 0);
    beam.castShadow = true;
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.6, 0.22, 0.86),
      new THREE.MeshStandardMaterial({ color: b.accentHex, emissive: b.accentHex, emissiveIntensity: 0.45 })
    );
    banner.position.set(0, 2.55, 0);
    group.add(pLeft, pRight, beam, banner);

    const lbl = createLabelSprite(b.label, 'rgba(5, 46, 22, 0.86)', '#4ade80');
    lbl.position.set(0, 3.55, 0);
    group.add(lbl);
    return { group };
  }

  const wallH = b.kind === 'tower' ? 4.4 : b.kind === 'gym' || b.kind === 'shrine' ? 2.8 : b.kind === 'lab' ? 2.2 : 1.95;

  // Main building body
  const body = new THREE.Mesh(new THREE.BoxGeometry(bw, wallH, bd), wallMat);
  body.position.y = wallH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Foundation plinth
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(bw + 0.22, 0.22, bd + 0.22),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
  );
  base.position.y = 0.11;
  group.add(base);

  // Entrance Door on South (+Z) face
  const doorW = b.kind === 'gym' || b.kind === 'shrine' ? 1.25 : 0.82;
  const doorH = b.kind === 'gym' ? 1.45 : 1.15;
  const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.12), doorMat);
  door.position.set(0, doorH / 2 + 0.12, bd / 2 + 0.02);
  group.add(door);

  // Glowing Front Windows
  const winOffsets = b.w >= 4 ? [-bw * 0.34, bw * 0.34] : [-bw * 0.28, bw * 0.28];
  for (const wx of winOffsets) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.1), windowMat);
    win.position.set(wx, Math.min(wallH - 0.55, 1.18), bd / 2 + 0.02);
    group.add(win);
    if (b.kind === 'tower') {
      const win2 = win.clone();
      win2.position.y = 2.4;
      const win3 = win.clone();
      win3.position.y = 3.45;
      group.add(win2, win3);
    }
  }

  let healRing: THREE.Mesh | undefined;

  // Roof by building kind
  if (b.kind === 'pokecenter') {
    // Iconic rounded crimson Pokémon Center roof + floating PokéBall emblem!
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(bd * 0.52, bd * 0.58, bw + 0.35, 14), roofMat);
    roof.rotation.z = Math.PI / 2;
    roof.scale.set(0.62, 1, 1);
    roof.position.y = wallH + 0.22;
    roof.castShadow = true;
    group.add(roof);

    // Floating Red/White PokéBall Sign on Roof
    const signGroup = new THREE.Group();
    signGroup.position.set(0, wallH + 1.15, bd * 0.22);
    const ballTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.45 })
    );
    const ballBot = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf8fafc, emissiveIntensity: 0.3 })
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.37, 0.37, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    signGroup.add(ballTop, ballBot, band);
    group.add(signGroup);

    // Healing aura ring right in front of the Pokémon Center entrance
    healRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.05, 28),
      new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    healRing.rotation.x = -Math.PI / 2;
    healRing.position.set(0, 0.09, bd / 2 + 0.85);
    healRing.visible = false;
    group.add(healRing);

    const lbl = createLabelSprite('🏥 Centro Pokémon', 'rgba(136, 19, 55, 0.86)', '#fb7185');
    lbl.position.set(0, wallH + 2.05, 0);
    group.add(lbl);
  } else if (b.kind === 'pokemart') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 1.1, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = wallH + 0.55;
    roof.castShadow = true;
    group.add(roof);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 0.14, 0.24, bd + 0.14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55 })
    );
    strip.position.y = wallH - 0.12;
    group.add(strip);

    const lbl = createLabelSprite('🛒 PokéMart', 'rgba(12, 74, 110, 0.86)', '#38bdf8');
    lbl.position.set(0, wallH + 1.85, 0);
    group.add(lbl);
  } else if (b.kind === 'gym' || b.kind === 'shrine') {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.55, bd + 0.5), roofMat);
    roof.position.y = wallH + 0.28;
    roof.castShadow = true;
    const crown = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      new THREE.MeshStandardMaterial({ color: b.accentHex, emissive: b.accentHex, emissiveIntensity: 0.65, metalness: 0.5 })
    );
    crown.position.set(0, wallH + 1.25, 0);
    group.add(roof, crown);

    // Twin iconic Gym Statues flanking entrance
    const colGeo = new THREE.CylinderGeometry(0.22, 0.28, 2.3, 10);
    const colMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 });
    const cL = new THREE.Mesh(colGeo, colMat);
    cL.position.set(-1.35, 1.15, bd / 2 + 0.45);
    cL.castShadow = true;
    const cR = cL.clone();
    cR.position.x = 1.35;
    group.add(cL, cR);

    const lbl = createLabelSprite(`🏟️ ${b.label}`, 'rgba(30, 27, 75, 0.88)', '#facc15');
    lbl.position.set(0, wallH + 2.45, 0);
    group.add(lbl);
  } else if (b.kind === 'lab') {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.35, 0.42, bd + 0.35), roofMat);
    roof.position.y = wallH + 0.21;
    roof.castShadow = true;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.2 })
    );
    dome.position.set(0, wallH + 0.4, 0);
    group.add(roof, dome);

    const lbl = createLabelSprite(`🔬 ${b.label}`, 'rgba(23, 37, 84, 0.85)', '#38bdf8');
    lbl.position.set(0, wallH + 1.95, 0);
    group.add(lbl);
  } else if (b.kind === 'tower') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.62, 1.8, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = wallH + 0.9;
    roof.castShadow = true;
    group.add(roof);

    const lbl = createLabelSprite(`🏛️ ${b.label}`, 'rgba(15, 23, 42, 0.88)', '#a855f7');
    lbl.position.set(0, wallH + 2.35, 0);
    group.add(lbl);
  } else {
    // Cozy Pitched-Roof Kanto House + Chimney
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.78, 1.35, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = wallH + 0.65;
    roof.castShadow = true;
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.95, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 })
    );
    chimney.position.set(bw * 0.26, wallH + 0.72, -bd * 0.15);
    group.add(roof, chimney);
  }

  return { group, healRing };
}

export const OverworldStage3D: React.FC<OverworldStage3DProps> = ({
  routeNumber,
  routeType,
  weather,
  timeOfDay,
  gameSpeed,
  autoWalk,
  bikeActive,
  isHealing,
  shouldAutoAdvance,
  canAdvanceManually,
  playerPokemonId,
  playerIsShiny,
  caughtSpeciesIds,
  collectedItemIndices,
  initialTrainerPos,
  onSaveTrainerPos,
  onStatusUpdate,
  onStepTaken,
  onTriggerEncounter,
  onCollectWorldItem,
  onAdvanceRoute,
  onClickPokeCenter,
  onClickPokeMart,
  onEnterPokeCenterDoor,
  onClickLab,
  onInteractNpc,
  onPetPartner,
  onDexNavSpeciesClick
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<OverworldController | null>(null);
  const mapRef = useRef<OverworldZoneMap | null>(null);

  // Live prop refs so the Three.js loop stays synced without tearing down WebGL on state updates!
  const gameSpeedRef = useRef(gameSpeed);
  gameSpeedRef.current = gameSpeed;
  const autoWalkRef = useRef(autoWalk);
  autoWalkRef.current = autoWalk;
  const bikeActiveRef = useRef(bikeActive);
  bikeActiveRef.current = bikeActive;
  const isHealingRef = useRef(isHealing);
  isHealingRef.current = isHealing;
  const shouldAutoAdvanceRef = useRef(shouldAutoAdvance);
  shouldAutoAdvanceRef.current = shouldAutoAdvance;
  const canAdvanceRef = useRef(canAdvanceManually);
  canAdvanceRef.current = canAdvanceManually;
  const collectedRef = useRef<number[]>(collectedItemIndices);
  collectedRef.current = collectedItemIndices;

  const onSaveTrainerPosRef = useRef(onSaveTrainerPos);
  onSaveTrainerPosRef.current = onSaveTrainerPos;
  const onStatusUpdateRef = useRef(onStatusUpdate);
  onStatusUpdateRef.current = onStatusUpdate;
  const onStepTakenRef = useRef(onStepTaken);
  onStepTakenRef.current = onStepTaken;
  const onTriggerEncounterRef = useRef(onTriggerEncounter);
  onTriggerEncounterRef.current = onTriggerEncounter;
  const onCollectWorldItemRef = useRef(onCollectWorldItem);
  onCollectWorldItemRef.current = onCollectWorldItem;
  const onAdvanceRouteRef = useRef(onAdvanceRoute);
  onAdvanceRouteRef.current = onAdvanceRoute;
  const onClickPokeCenterRef = useRef(onClickPokeCenter);
  onClickPokeCenterRef.current = onClickPokeCenter;
  const onClickPokeMartRef = useRef(onClickPokeMart);
  onClickPokeMartRef.current = onClickPokeMart;
  const onEnterPokeCenterDoorRef = useRef(onEnterPokeCenterDoor);
  onEnterPokeCenterDoorRef.current = onEnterPokeCenterDoor;
  const onClickLabRef = useRef(onClickLab);
  onClickLabRef.current = onClickLab;
  const onInteractNpcRef = useRef(onInteractNpc);
  onInteractNpcRef.current = onInteractNpc;
  const onPetPartnerRef = useRef(onPetPartner);
  onPetPartnerRef.current = onPetPartner;
  const playerPokemonIdRef = useRef(playerPokemonId);
  playerPokemonIdRef.current = playerPokemonId;

  // Dynamic Partner 3D GLB loader refs (swaps seamlessly if player switches active Pokémon!)
  const partnerAnchorRef = useRef<THREE.Group | null>(null);
  const partnerGlbRef = useRef<LoadedPokemonGlb | null>(null);

  useEffect(() => {
    const anchor = partnerAnchorRef.current;
    if (!anchor || !playerPokemonId) return;
    let cancelled = false;

    const cleanupPrev = () => {
      if (partnerGlbRef.current) {
        anchor.remove(partnerGlbRef.current.wrapper);
        partnerGlbRef.current.dispose();
        partnerGlbRef.current = null;
      }
    };

    loadPokemonGlbInstance(playerPokemonId, playerIsShiny, 1.68)
      .then((loaded) => {
        if (cancelled) {
          loaded.dispose();
          return;
        }
        cleanupPrev();
        partnerGlbRef.current = loaded;
        anchor.add(loaded.wrapper);
      })
      .catch(() => {
        cleanupPrev();
      });

    return () => {
      cancelled = true;
    };
  }, [playerPokemonId, playerIsShiny, routeNumber]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const map = getOverworldZoneMap(routeNumber);
    const theme = getRouteVisualTheme(routeNumber);
    const route = ROUTES[routeNumber] || ROUTES[1];
    const isNight = timeOfDay === 'night';
    const isDuskOrNight = timeOfDay === 'night' || timeOfDay === 'dusk';
    const isGymOrRaid = routeType === 'gym' || routeType === 'raid';

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;

    // 1. Scene, Sky & Atmosphere (follows real time of day: bright azure Day, golden Dawn, amber Dusk, starry Night!)
    const scene = new THREE.Scene();
    const skyCol = isNight
      ? 0x091026
      : timeOfDay === 'dusk'
      ? 0xd97706
      : timeOfDay === 'dawn'
      ? 0xf4a261
      : theme.isIndoor
      ? theme.skyHorizon3D
      : 0x60a5fa;
    scene.background = new THREE.Color(skyCol);
    scene.fog = new THREE.FogExp2(skyCol, weather === 'Fog' ? 0.032 : isNight ? 0.018 : 0.009);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isNight ? 0.85 : timeOfDay === 'dusk' ? 1.02 : 1.18;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 2. Dynamic Kanto Sun / Moon + Hemisphere Lighting
    const hemiLight = new THREE.HemisphereLight(
      isNight ? 0x334155 : theme.ambientLight3D,
      isNight ? 0x0f172a : theme.groundOuter3D,
      isNight ? 0.75 : 1.1
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(
      isNight ? 0x93c5fd : timeOfDay === 'dusk' ? 0xfb923c : theme.sunLight3D,
      isNight ? 1.0 : weather === 'Rain' || weather === 'Thunderstorm' ? 1.05 : 1.85
    );
    sunLight.position.set(16, 26, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 75;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // 3. Textured Terrain Plane (clickable for click-to-walk!)
    const worldW = map.cols * map.tileSize;
    const worldH = map.rows * map.tileSize;
    const terrainTex = createTerrainCanvasTexture(map, routeNumber);
    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW, worldH),
      new THREE.MeshStandardMaterial({ map: terrainTex, roughness: 0.88, metalness: 0.04 })
    );
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Outer world skirt so camera edges never reveal empty void
    const skirtMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW * 3.2, worldH * 3.2),
      new THREE.MeshStandardMaterial({ color: theme.groundOuter3D, roughness: 0.95 })
    );
    skirtMesh.rotation.x = -Math.PI / 2;
    skirtMesh.position.y = -0.25;
    scene.add(skirtMesh);

    // 4. Animated Rivers / Ocean / Lava Water Surface & Wooden Bridges
    const waterTex = createWaterCanvasTexture(Boolean(map.isWaterLava), Boolean(map.isIceWater), Boolean(map.isAbyssWater));
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: map.isIceWater ? 0.15 : 0.25,
      metalness: 0.2,
      emissive: map.isWaterLava ? 0x9a3412 : map.isAbyssWater ? 0x3b0764 : 0x0284c7,
      emissiveIntensity: map.isWaterLava ? 0.55 : map.isAbyssWater ? 0.4 : 0.16,
      transparent: true,
      opacity: 0.92
    });
    const waterTileGeo = new THREE.PlaneGeometry(map.tileSize * 1.04, map.tileSize * 1.04);
    const bridgeDeckGeo = new THREE.BoxGeometry(map.tileSize * 1.02, 0.16, map.tileSize * 1.02);
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 });
    const railGeo = new THREE.BoxGeometry(0.12, 0.42, map.tileSize);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });

    for (let tz = 0; tz < map.rows; tz++) {
      for (let tx = 0; tx < map.cols; tx++) {
        const t = map.tiles[tz][tx];
        if (t === 'water' || t === 'bridge') {
          const wPos = tileToWorld(tx, tz);
          const waterQuad = new THREE.Mesh(waterTileGeo, waterMat);
          waterQuad.rotation.x = -Math.PI / 2;
          waterQuad.position.set(wPos.x, 0.02, wPos.z);
          scene.add(waterQuad);

          if (t === 'bridge') {
            const deck = new THREE.Mesh(bridgeDeckGeo, bridgeDeckMat);
            deck.position.set(wPos.x, 0.12, wPos.z);
            deck.castShadow = true;
            deck.receiveShadow = true;
            scene.add(deck);

            // Place wooden bridge railings on outer edges facing open water
            if (map.tiles[tz]?.[tx - 1] === 'water') {
              const rL = new THREE.Mesh(railGeo, railMat);
              rL.position.set(wPos.x - map.tileSize * 0.45, 0.34, wPos.z);
              rL.castShadow = true;
              scene.add(rL);
            }
            if (map.tiles[tz]?.[tx + 1] === 'water') {
              const rR = new THREE.Mesh(railGeo, railMat);
              rR.position.set(wPos.x + map.tileSize * 0.45, 0.34, wPos.z);
              rR.castShadow = true;
              scene.add(rR);
            }
          }
        }
      }
    }

    // 5. Instanced Swaying Tall Grass (7 varied blades per tall_grass tile in ONE draw call!)
    const tuftsPerTile = 7;
    const grassMeta: { baseX: number; baseZ: number; rotY: number; scaleY: number; phase: number }[] = [];
    for (const tile of map.tallGrassTiles) {
      const wPos = tileToWorld(tile.tx, tile.tz);
      for (let k = 0; k < tuftsPerTile; k++) {
        const angle = (k / tuftsPerTile) * Math.PI * 2 + (tile.tx * 0.7 + tile.tz * 1.1);
        const rad = k === 0 ? 0.1 : 0.48;
        grassMeta.push({
          baseX: wPos.x + Math.cos(angle) * rad,
          baseZ: wPos.z + Math.sin(angle) * rad,
          rotY: angle,
          scaleY: 0.85 + ((tile.tx * 13 + tile.tz * 7 + k * 5) % 6) * 0.11,
          phase: tile.tx * 0.55 + tile.tz * 0.45 + k
        });
      }
    }

    const grassBladeGeo = new THREE.ConeGeometry(0.18, 0.85, 4);
    grassBladeGeo.translate(0, 0.42, 0);
    const grassBladeMat = new THREE.MeshStandardMaterial({
      color: map.archetype === 'mountain_cave' ? 0x6366f1 : map.archetype === 'ocean_ice' ? 0x38bdf8 : 0x15803d,
      emissive: map.archetype === 'mountain_cave' || map.archetype === 'legendary_shrine' ? 0x312e81 : 0x052e16,
      emissiveIntensity: 0.25,
      roughness: 0.72
    });
    const grassInstanced =
      grassMeta.length > 0 ? new THREE.InstancedMesh(grassBladeGeo, grassBladeMat, grassMeta.length) : null;
    if (grassInstanced) {
      grassInstanced.castShadow = true;
      grassInstanced.receiveShadow = true;
      scene.add(grassInstanced);
    }

    // 6. Kanto Buildings (Houses, Oak's Lab, Pokémon Center, PokéMart, Gyms, Exit Gates)
    const clickableBuildings: THREE.Object3D[] = [];
    const healRings: THREE.Mesh[] = [];
    for (const b of map.buildings) {
      const built = buildOverworldBuildingMesh(b, map.tileSize, isDuskOrNight);
      scene.add(built.group);
      clickableBuildings.push(built.group);
      if (built.healRing) healRings.push(built.healRing);
    }

    // 7. Voxel-Art Biome Props (Stepped Voxel Trees, Pines, Rock Clusters, Crystals, Lamps, Flowers, Signs)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: theme.groundInner3D, roughness: 0.78, flatShading: true });
    const leafHighlightMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.groundInner3D).lerp(new THREE.Color(0xa3e635), 0.25),
      roughness: 0.75,
      flatShading: true
    });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.8, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9, flatShading: true });
    const rockDarkMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.92, flatShading: true });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x6366f1,
      emissiveIntensity: 0.68,
      roughness: 0.2,
      flatShading: true
    });
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: isDuskOrNight ? 0xfef08a : 0xe2e8f0,
      emissive: isDuskOrNight ? 0xf59e0b : 0x38bdf8,
      emissiveIntensity: isDuskOrNight ? 1.4 : 0.15
    });

    const voxTrunkGeo = new THREE.BoxGeometry(0.44, 1.45, 0.44);
    const voxLeafBaseGeo = new THREE.BoxGeometry(1.55, 0.95, 1.55);
    const voxLeafMidGeo = new THREE.BoxGeometry(1.18, 0.72, 1.18);
    const voxLeafTopGeo = new THREE.BoxGeometry(0.72, 0.48, 0.72);
    const voxPine1Geo = new THREE.BoxGeometry(1.58, 0.72, 1.58);
    const voxPine2Geo = new THREE.BoxGeometry(1.18, 0.68, 1.18);
    const voxPine3Geo = new THREE.BoxGeometry(0.74, 0.62, 0.74);
    const voxRockBaseGeo = new THREE.BoxGeometry(1.05, 0.68, 0.98);
    const voxRockTopGeo = new THREE.BoxGeometry(0.68, 0.46, 0.64);
    const voxCrystalGeo = new THREE.BoxGeometry(0.42, 1.08, 0.42);

    let lampLightBudget = 0;
    for (const p of map.props) {
      const pos = tileToWorld(p.tx, p.tz);
      const sc = p.scale || 1;
      if (p.kind === 'tree' || p.kind === 'palm') {
        const g = new THREE.Group();
        g.position.set(pos.x, 0, pos.z);
        g.scale.setScalar(sc * 1.12);
        const tr = new THREE.Mesh(voxTrunkGeo, trunkMat);
        tr.position.y = 0.72;
        tr.castShadow = true;
        const l1 = new THREE.Mesh(voxLeafBaseGeo, leafMat);
        l1.position.y = 1.72;
        l1.castShadow = true;
        l1.receiveShadow = true;
        const l2 = new THREE.Mesh(voxLeafMidGeo, leafHighlightMat);
        l2.position.y = 2.42;
        l2.castShadow = true;
        const l3 = new THREE.Mesh(voxLeafTopGeo, leafHighlightMat);
        l3.position.y = 2.94;
        g.add(tr, l1, l2, l3);
        scene.add(g);
      } else if (p.kind === 'pine') {
        const g = new THREE.Group();
        g.position.set(pos.x, 0, pos.z);
        g.scale.setScalar(sc * 1.14);
        const tr = new THREE.Mesh(voxTrunkGeo, trunkMat);
        tr.position.y = 0.68;
        const c1 = new THREE.Mesh(voxPine1Geo, pineMat);
        c1.position.y = 1.48;
        c1.castShadow = true;
        const c2 = new THREE.Mesh(voxPine2Geo, leafMat);
        c2.position.y = 2.12;
        c2.castShadow = true;
        const c3 = new THREE.Mesh(voxPine3Geo, leafHighlightMat);
        c3.position.y = 2.72;
        c3.castShadow = true;
        g.add(tr, c1, c2, c3);
        scene.add(g);
      } else if (p.kind === 'boulder') {
        const g = new THREE.Group();
        g.position.set(pos.x, 0, pos.z);
        g.scale.setScalar(sc);
        const r1 = new THREE.Mesh(voxRockBaseGeo, rockMat);
        r1.position.y = 0.31;
        r1.castShadow = true;
        const r2 = new THREE.Mesh(voxRockTopGeo, rockDarkMat);
        r2.position.set(0.08, 0.72, -0.06);
        r2.castShadow = true;
        g.add(r1, r2);
        scene.add(g);
      } else if (p.kind === 'crystal') {
        const g = new THREE.Group();
        g.position.set(pos.x, 0, pos.z);
        g.scale.setScalar(sc);
        const m1 = new THREE.Mesh(voxCrystalGeo, crystalMat);
        m1.position.y = 0.48;
        m1.rotation.z = 0.14;
        const m2 = new THREE.Mesh(voxCrystalGeo, crystalMat);
        m2.scale.set(0.65, 0.68, 0.65);
        m2.position.set(0.24, 0.32, 0.14);
        m2.rotation.z = -0.24;
        g.add(m1, m2);
        scene.add(g);
      } else if (p.kind === 'lamp' || p.kind === 'coil' || p.kind === 'pillar') {
        const g = new THREE.Group();
        g.position.set(pos.x, 0, pos.z);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.85, 6), lampPostMat);
        pole.position.y = 0.92;
        pole.castShadow = true;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), lampBulbMat);
        bulb.position.y = 1.92;
        g.add(pole, bulb);
        if (isDuskOrNight && lampLightBudget < 5) {
          lampLightBudget++;
          const pt = new THREE.PointLight(0xfbbf24, 2.2, 8.5);
          pt.position.y = 1.9;
          g.add(pt);
        }
        scene.add(g);
      } else if (p.kind === 'flower') {
        const fCol = (p.tx + p.tz) % 2 === 0 ? 0xfacc15 : 0xf472b6;
        const fl = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.14, 0.18),
          new THREE.MeshStandardMaterial({ color: fCol, emissive: fCol, emissiveIntensity: 0.25 })
        );
        fl.position.set(pos.x, 0.12, pos.z);
        scene.add(fl);
      } else if (p.kind === 'sign') {
        const sg = new THREE.Group();
        sg.position.set(pos.x, 0, pos.z);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.1), trunkMat);
        post.position.y = 0.32;
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.38, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 })
        );
        board.position.y = 0.65;
        sg.add(post, board);
        scene.add(sg);
      } else if (p.kind === 'fence') {
        const fg = new THREE.Group();
        fg.position.set(pos.x, 0, pos.z);
        const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
        for (const fx of [-0.42, 0, 0.42]) {
          const picket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.08), fenceMat);
          picket.position.set(fx, 0.28, 0);
          picket.castShadow = true;
          fg.add(picket);
        }
        const rail1 = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 0.06), fenceMat);
        rail1.position.set(0, 0.18, 0);
        const rail2 = rail1.clone();
        rail2.position.y = 0.4;
        fg.add(rail1, rail2);
        scene.add(fg);
      }
    }

    // 7B. Lore-Accurate 3D Kanto NPCs (Prof. Oak, Rival Blue, Gym Leaders, Rocket Grunts, Route Trainers)
    const npcEntries: { npc: OverworldNpc; group: THREE.Group; rightArm: THREE.Group; bodyPivot: THREE.Group; phase: number }[] = [];
    for (let i = 0; i < (map.npcs || []).length; i++) {
      const npc = map.npcs[i];
      const builtNpc = buildStylizedNpc3D(npc);
      builtNpc.group.scale.setScalar(1.26);
      scene.add(builtNpc.group);
      npcEntries.push({ npc, ...builtNpc, phase: i * 1.9 });
    }

    // 7C. 3D Ambient Life: Butterflies (Day) / Glowing Fireflies (Dusk/Night) + House Chimney Smoke!
    const ambientCritters: { mesh: THREE.Mesh; cx: number; cz: number; rad: number; speed: number; phase: number; baseY: number }[] = [];
    const critterCount = 14;
    const critterGeo = isDuskOrNight ? new THREE.SphereGeometry(0.08, 6, 6) : new THREE.PlaneGeometry(0.24, 0.16);
    const critterColors = isDuskOrNight ? [0xfef08a, 0x86efac, 0x7dd3fc] : [0xfacc15, 0x38bdf8, 0xf472b6, 0xfef08a];
    for (let i = 0; i < critterCount; i++) {
      const col = critterColors[i % critterColors.length];
      const mat = isDuskOrNight
        ? new THREE.MeshBasicMaterial({ color: col })
        : new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
      const m = new THREE.Mesh(critterGeo, mat);
      const anchorTile =
        map.tallGrassTiles.length > 0
          ? map.tallGrassTiles[Math.floor((i / critterCount) * map.tallGrassTiles.length)]
          : map.spawnTile;
      const anchorW = tileToWorld(anchorTile.tx, anchorTile.tz);
      scene.add(m);
      ambientCritters.push({
        mesh: m,
        cx: anchorW.x,
        cz: anchorW.z,
        rad: 1.4 + (i % 4) * 0.7,
        speed: 0.7 + (i % 3) * 0.35,
        phase: i * 1.37,
        baseY: 1.05 + (i % 3) * 0.45
      });
    }

    // Chimney Smoke Puffs drifting gently upward from Kanto Houses
    const smokePuffs: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; phase: number }[] = [];
    const smokeGeo = new THREE.SphereGeometry(0.18, 7, 7);
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.38 });
    for (const b of map.buildings) {
      if (b.kind !== 'house') continue;
      const cPos = tileToWorld(b.tx + (b.w - 1) / 2, b.tz + (b.d - 1) / 2);
      const bw = b.w * map.tileSize * 0.9;
      const bd = b.d * map.tileSize * 0.86;
      for (let k = 0; k < 3; k++) {
        const sm = new THREE.Mesh(smokeGeo, smokeMat);
        scene.add(sm);
        smokePuffs.push({
          mesh: sm,
          ox: cPos.x + bw * 0.26,
          oy: 3.15,
          oz: cPos.z - bd * 0.15,
          phase: k / 3 + b.tx * 0.1
        });
      }
    }

    // 7D. True 3D World-Space Weather Particles (Rain Streaks, Snow/Hail Flakes, Sandstorm Swirls, Sun Motes + Lightning!)
    const weatherDrops: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; speed: number; driftX: number }[] = [];
    const weather3DGroup = new THREE.Group();
    scene.add(weather3DGroup);
    if (weather === 'Rain' || weather === 'Thunderstorm') {
      const rainGeo = new THREE.BoxGeometry(0.025, 0.58, 0.025);
      const rainMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.52 });
      for (let i = 0; i < 150; i++) {
        const drop = new THREE.Mesh(rainGeo, rainMat);
        drop.rotation.z = 0.14;
        weather3DGroup.add(drop);
        weatherDrops.push({
          mesh: drop,
          ox: (Math.random() - 0.5) * 24,
          oy: Math.random() * 14,
          oz: (Math.random() - 0.5) * 24,
          speed: 14 + Math.random() * 6,
          driftX: -2.2
        });
      }
    } else if (weather === 'Hail') {
      const snowGeo = new THREE.OctahedronGeometry(0.08, 0);
      const snowMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 });
      for (let i = 0; i < 130; i++) {
        const flake = new THREE.Mesh(snowGeo, snowMat);
        weather3DGroup.add(flake);
        weatherDrops.push({
          mesh: flake,
          ox: (Math.random() - 0.5) * 24,
          oy: Math.random() * 14,
          oz: (Math.random() - 0.5) * 24,
          speed: 3.4 + Math.random() * 2.2,
          driftX: Math.sin(i) * 1.4
        });
      }
    } else if (weather === 'Sandstorm') {
      const sandGeo = new THREE.BoxGeometry(0.11, 0.07, 0.11);
      const sandMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55 });
      for (let i = 0; i < 110; i++) {
        const grain = new THREE.Mesh(sandGeo, sandMat);
        weather3DGroup.add(grain);
        weatherDrops.push({
          mesh: grain,
          ox: (Math.random() - 0.5) * 24,
          oy: 0.4 + Math.random() * 8,
          oz: (Math.random() - 0.5) * 24,
          speed: 1.4 + Math.random() * 1.2,
          driftX: 9.5 + Math.random() * 4
        });
      }
    } else if (weather === 'Sunny' && !isNight) {
      const moteGeo = new THREE.SphereGeometry(0.06, 6, 6);
      const moteMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55 });
      for (let i = 0; i < 42; i++) {
        const mote = new THREE.Mesh(moteGeo, moteMat);
        weather3DGroup.add(mote);
        weatherDrops.push({
          mesh: mote,
          ox: (Math.random() - 0.5) * 22,
          oy: 0.6 + Math.random() * 8,
          oz: (Math.random() - 0.5) * 22,
          speed: -0.65 - Math.random() * 0.45,
          driftX: Math.sin(i) * 0.45
        });
      }
    }
    let lightningTimer = 4.5 + Math.random() * 6;
    const baseSunIntensity = sunLight.intensity;

    // 7E. Drifting 3D Voxel Clouds Overhead (outdoors only)
    const voxelClouds: { group: THREE.Group; speed: number }[] = [];
    if (!theme.isIndoor) {
      const cloudColor = isNight ? 0x334155 : timeOfDay === 'dusk' ? 0xfdba74 : 0xf8fafc;
      const cloudMat = new THREE.MeshStandardMaterial({
        color: cloudColor,
        roughness: 0.95,
        transparent: true,
        opacity: 0.85,
        flatShading: true
      });
      for (let i = 0; i < 6; i++) {
        const cg = new THREE.Group();
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.75, 1.8), cloudMat);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 1.5), cloudMat);
        b2.position.set(0.4, 0.52, 0);
        const b3 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.2), cloudMat);
        b3.position.set(-0.85, 0.36, 0.15);
        cg.add(b1, b2, b3);
        cg.position.set(-18 + i * 7.2, 11.8 + (i % 3) * 1.4, -14 + (i % 2) * 12);
        scene.add(cg);
        voxelClouds.push({ group: cg, speed: 0.32 + (i % 3) * 0.14 });
      }
    }

    // 8. Gleaming 3D Overworld Item PokéBalls (clickable & auto-collectable!)
    const itemBallMeshes: { idx: number; group: THREE.Group; spot: { tx: number; tz: number } }[] = [];
    for (let i = 0; i < map.itemBallSpots.length; i++) {
      const spot = map.itemBallSpots[i];
      const pos = tileToWorld(spot.tx, spot.tz);
      const ig = new THREE.Group();
      ig.position.set(pos.x, 0.35, pos.z);
      ig.userData = { itemIndex: i, spot };

      const topH = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.2 })
      );
      const botH = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
      );
      const belt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.25, 0.05, 14),
        new THREE.MeshStandardMaterial({ color: 0x0f172a })
      );
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.44, 18),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.3;
      ig.add(topH, botH, belt, ring);
      scene.add(ig);
      itemBallMeshes.push({ idx: i, group: ig, spot });
    }

    // 9. Ambient Wild Pokémon Peeking Out of Tall Grass (with 3.5% Visible Sparkling SHINY Overworld Spawns!)
    const texLoader = new THREE.TextureLoader();
    const wildSprites: {
      sprite: THREE.Sprite;
      shinyHalo?: THREE.Mesh;
      shinyTag?: THREE.Sprite;
      baseX: number;
      baseZ: number;
      pokemonId: number;
      isShiny: boolean;
      phase: number;
      tile: { tx: number; tz: number };
    }[] = [];
    const pool = route.encounterPool || [{ pokemonId: 16, weight: 1 }];
    let shinyWildTarget: { tile: { tx: number; tz: number }; pokemonId: number } | null = null;
    for (let i = 0; i < map.ambientWildSpots.length; i++) {
      const spot = map.ambientWildSpots[i];
      const specId = pool[(i + Math.floor(Math.random() * pool.length)) % pool.length].pokemonId;
      const isWildShiny = !shinyWildTarget && Math.random() < 0.035;
      const wPos = tileToWorld(spot.tx, spot.tz);
      const spTex = texLoader.load(getSprite(specId, isWildShiny));
      spTex.colorSpace = THREE.SRGBColorSpace;
      const spMat = new THREE.SpriteMaterial({ map: spTex, transparent: true });
      const sp = new THREE.Sprite(spMat);
      sp.scale.set(isWildShiny ? 1.35 : 1.15, isWildShiny ? 1.35 : 1.15, 1);
      sp.position.set(wPos.x, 0.65, wPos.z);
      sp.userData = { wildPokemonId: specId, isWildShiny, spot };
      scene.add(sp);

      let shinyHalo: THREE.Mesh | undefined;
      let shinyTag: THREE.Sprite | undefined;
      if (isWildShiny) {
        shinyWildTarget = { tile: spot, pokemonId: specId };
        shinyHalo = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.72, 24),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        shinyHalo.rotation.x = -Math.PI / 2;
        shinyHalo.position.set(wPos.x, 0.09, wPos.z);
        scene.add(shinyHalo);

        shinyTag = createLabelSprite('✨ SHINY!', 'rgba(113, 63, 18, 0.9)', '#fef08a');
        shinyTag.scale.set(2.1, 0.55, 1);
        shinyTag.position.set(wPos.x, 1.75, wPos.z);
        scene.add(shinyTag);
        playShinySparkleSound();
      }

      wildSprites.push({
        sprite: sp,
        shinyHalo,
        shinyTag,
        baseX: wPos.x,
        baseZ: wPos.z,
        pokemonId: specId,
        isShiny: isWildShiny,
        phase: i * 2.1,
        tile: spot
      });
    }

    // 10. Grass Rustle Leaf Particles + Soft Road Footstep Dust Puffs
    const leafCount = 24;
    const leafGeo = new THREE.PlaneGeometry(0.14, 0.14);
    const rustleLeafMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    const leafPool: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
    for (let i = 0; i < leafCount; i++) {
      const m = new THREE.Mesh(leafGeo, rustleLeafMat);
      m.visible = false;
      scene.add(m);
      leafPool.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0 });
    }
    const spawnGrassBurst = (wx: number, wz: number) => {
      let spawned = 0;
      for (const lp of leafPool) {
        if (lp.life <= 0) {
          lp.mesh.visible = true;
          lp.mesh.position.set(wx + (Math.random() - 0.5) * 0.4, 0.38, wz + (Math.random() - 0.5) * 0.4);
          lp.vx = (Math.random() - 0.5) * 2.2;
          lp.vy = 1.8 + Math.random() * 1.4;
          lp.vz = (Math.random() - 0.5) * 2.2;
          lp.life = 0.55;
          spawned++;
          if (spawned >= 6) break;
        }
      }
    };

    const dustGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const dustMat = new THREE.MeshBasicMaterial({ color: 0xe7e5e4, transparent: true, opacity: 0.5 });
    const dustPool: { mesh: THREE.Mesh; life: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(dustGeo, dustMat);
      d.visible = false;
      scene.add(d);
      dustPool.push({ mesh: d, life: 0 });
    }
    const spawnDustPuff = (wx: number, wz: number) => {
      for (const dp of dustPool) {
        if (dp.life <= 0) {
          dp.mesh.visible = true;
          dp.mesh.position.set(wx + (Math.random() - 0.5) * 0.2, 0.1, wz + (Math.random() - 0.5) * 0.2);
          dp.mesh.scale.setScalar(0.6);
          dp.life = 0.42;
          break;
        }
      }
    };

    // 11. Click Destination Ring Marker
    const targetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.position.y = 0.08;
    targetRing.visible = false;
    scene.add(targetRing);
    let targetRingLife = 0;

    // 12. Animated 3D Trainer (scaled 1.28x for bold diorama presence) + Partner 3D GLB Anchor
    const trainerRig = buildStylizedTrainer3D();
    trainerRig.group.scale.setScalar(1.28);
    scene.add(trainerRig.group);

    const partnerAnchor = new THREE.Group();
    const partnerShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 18),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 })
    );
    partnerShadow.rotation.x = -Math.PI / 2;
    partnerShadow.position.y = 0.03;
    partnerAnchor.add(partnerShadow);

    // Cute Petting Heart Bubble above your 3D Partner Pokémon!
    const partnerHeart = createAlertBubbleSprite('♥');
    partnerHeart.position.set(0, 1.95, 0);
    partnerHeart.scale.set(0.75, 0.75, 1);
    partnerHeart.visible = false;
    partnerAnchor.add(partnerHeart);
    let partnerPetTimer = 0;

    scene.add(partnerAnchor);
    partnerAnchorRef.current = partnerAnchor;

    // Load initial partner GLB immediately
    let partnerCancelled = false;
    if (playerPokemonId) {
      loadPokemonGlbInstance(playerPokemonId, playerIsShiny, 1.68)
        .then((loaded) => {
          if (partnerCancelled) {
            loaded.dispose();
            return;
          }
          if (partnerGlbRef.current) {
            partnerAnchor.remove(partnerGlbRef.current.wrapper);
            partnerGlbRef.current.dispose();
          }
          partnerGlbRef.current = loaded;
          partnerAnchor.add(loaded.wrapper);
        })
        .catch(() => {});
    }

    // 13. Autonomous Overworld Controller
    const restoredPos =
      initialTrainerPos && initialTrainerPos.routeId === routeNumber
        ? { x: initialTrainerPos.x, z: initialTrainerPos.z, yaw: initialTrainerPos.yaw }
        : undefined;
    const controller = new OverworldController(map, restoredPos);
    controllerRef.current = controller;
    mapRef.current = map;
    trainerRig.group.position.set(controller.x, 0, controller.z);
    trainerRig.group.rotation.y = controller.yaw;
    partnerAnchor.position.set(controller.partnerX, 0, controller.partnerZ);
    partnerAnchor.rotation.y = controller.partnerYaw;

    // Camera starts right behind/above Trainer
    camera.position.set(controller.x, 12.5, controller.z + 11.5);
    camera.lookAt(controller.x, 0.8, controller.z);

    // 14. Keyboard (WASD / Arrows) + Pointer Orbit / Zoom / Click-to-Walk
    const pressedKeys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        pressedKeys.add(k);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let camYawOffset = 0;
    let camZoom = 1.0;
    let isDragging = false;
    let dragDist = 0;
    let lastPtrX = 0;
    let lastPtrY = 0;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const domCanvas = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDist = 0;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      dragDist += Math.hypot(dx, dy);
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      if (dragDist > 6) {
        camYawOffset = THREE.MathUtils.clamp(camYawOffset - dx * 0.006, -1.1, 1.1);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      const wasClick = isDragging && dragDist <= 6;
      isDragging = false;
      if (!wasClick) return;

      const rect = domCanvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      // Check Partner Pokémon Petting Click!
      const partnerHits = raycaster.intersectObject(partnerAnchor, true);
      if (partnerHits.length > 0) {
        partnerPetTimer = 1.45;
        playPokemonCry(playerPokemonIdRef.current || 4, { pan: 0, volume: 0.34, force: true });
        partnerGlbRef.current?.playAction('attack');
        onPetPartnerRef.current?.();
        return;
      }

      // Check 3D Kanto NPC clicks (Prof. Carvalho, Rival Blue, Gym Leaders, Rocket Grunts, Route Trainers)
      const npcHits = raycaster.intersectObjects(npcEntries.map((n) => n.group), true);
      if (npcHits.length > 0) {
        let obj: THREE.Object3D | null = npcHits[0].object;
        while (obj && !obj.userData?.npc) obj = obj.parent;
        if (obj?.userData?.npc) {
          const clickedNpc = obj.userData.npc as OverworldNpc;
          controller.setManualTargetTile({ tx: clickedNpc.tx, tz: clickedNpc.tz });
          onInteractNpcRef.current?.(clickedNpc);
          return;
        }
      }

      // Check Building clicks first (PokéMart / Pokémon Center / Route Gate)
      const bHits = raycaster.intersectObjects(clickableBuildings, true);
      if (bHits.length > 0) {
        let obj: THREE.Object3D | null = bHits[0].object;
        while (obj && !obj.userData?.buildingKind) obj = obj.parent;
        if (obj?.userData?.buildingKind) {
          const kind = obj.userData.buildingKind;
          if (kind === 'pokemart') {
            onClickPokeMartRef.current?.();
            return;
          }
          if (kind === 'pokecenter') {
            onClickPokeCenterRef.current?.();
            return;
          }
          if (kind === 'lab') {
            onClickLabRef.current?.();
            return;
          }
          if (kind === 'gate' && canAdvanceRef.current) {
            onAdvanceRouteRef.current();
            return;
          }
          if (obj.userData.doorTile) {
            controller.setManualTargetTile(obj.userData.doorTile);
            return;
          }
        }
      }

      // Check Ambient Wild Pokémon clicks (walk straight to battle them — guaranteed Shiny if sparkling!)
      const wildHits = raycaster.intersectObjects(wildSprites.map((w) => w.sprite), false);
      if (wildHits.length > 0) {
        const hitWild = wildSprites.find((w) => w.sprite === wildHits[0].object);
        if (hitWild) {
          controller.setManualTargetTile(hitWild.tile);
          playEncounterAlertSound();
          onTriggerEncounterRef.current(hitWild.pokemonId, hitWild.isShiny);
          return;
        }
      }

      // Check Item PokéBall clicks
      const itemHits = raycaster.intersectObjects(
        itemBallMeshes.filter((m) => m.group.visible).map((m) => m.group),
        true
      );
      if (itemHits.length > 0) {
        let obj: THREE.Object3D | null = itemHits[0].object;
        while (obj && obj.userData?.itemIndex === undefined) obj = obj.parent;
        if (obj?.userData?.spot) {
          controller.setManualTargetTile(obj.userData.spot);
          return;
        }
      }

      // Otherwise click-to-walk on terrain!
      const gHits = raycaster.intersectObject(groundMesh, false);
      if (gHits.length > 0) {
        const pt = gHits[0].point;
        const clickedTile = worldToTile(pt.x, pt.z);
        if (isWalkableTile(map.tiles[clickedTile.tz]?.[clickedTile.tx])) {
          controller.setManualTargetTile(clickedTile);
          const snap = tileToWorld(clickedTile.tx, clickedTile.tz);
          targetRing.position.set(snap.x, 0.08, snap.z);
          targetRing.visible = true;
          targetRingLife = 0.85;
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camZoom = THREE.MathUtils.clamp(camZoom + e.deltaY * 0.0007, 0.65, 1.55);
    };
    const onDblClick = () => {
      camYawOffset = 0;
      camZoom = 1.0;
    };

    domCanvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domCanvas.addEventListener('wheel', onWheel, { passive: false });
    domCanvas.addEventListener('dblclick', onDblClick);

    // 15. Real-Time Render Loop
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let statusSyncAccum = 0;
    let alertSoundPlayed = false;
    let lastPartnerMoving = false;
    const dummy = new THREE.Object3D();
    const lookCurrent = new THREE.Vector3(controller.x, 0.8, controller.z);

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const now = performance.now();
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += delta;

      // Read manual WASD/Arrow direction rotated cleanly by camera yaw offset
      let rawDx = 0;
      let rawDz = 0;
      if (pressedKeys.has('w') || pressedKeys.has('arrowup')) rawDz -= 1;
      if (pressedKeys.has('s') || pressedKeys.has('arrowdown')) rawDz += 1;
      if (pressedKeys.has('a') || pressedKeys.has('arrowleft')) rawDx -= 1;
      if (pressedKeys.has('d') || pressedKeys.has('arrowright')) rawDx += 1;
      const cosC = Math.cos(camYawOffset);
      const sinC = Math.sin(camYawOffset);
      const manualDx = rawDx * cosC + rawDz * sinC;
      const manualDz = -rawDx * sinC + rawDz * cosC;

      const availableItems = itemBallMeshes
        .filter((m) => !collectedRef.current.includes(m.idx))
        .map((m) => m.idx);

      // Update Trainer AI & Partner follower
      const events = controller.update(delta, {
        gameSpeed: gameSpeedRef.current,
        autoWalk: autoWalkRef.current,
        bikeActive: bikeActiveRef.current,
        shouldHeal: isHealingRef.current,
        shouldAdvanceRoute: shouldAutoAdvanceRef.current,
        isGymOrRaid,
        availableItemIndices: availableItems,
        shinyWildTarget,
        manualInput: { dx: manualDx, dz: manualDz },
        canTriggerEncounter: !isHealingRef.current
      });

      // Play alert sound the instant "!" bubble appears
      if (controller.alertTimer > 0 && !alertSoundPlayed) {
        alertSoundPlayed = true;
        playEncounterAlertSound();
        spawnGrassBurst(controller.x, controller.z);
      } else if (controller.alertTimer <= 0) {
        alertSoundPlayed = false;
      }

      for (const ev of events) {
        if (ev.type === 'step' && ev.tile) {
          const tileT = map.tiles[ev.tile.tz]?.[ev.tile.tx] || 'road';
          playFootstepSound(getSurfaceSoundKind(tileT));
          if (tileT === 'road' || tileT === 'sand') {
            spawnDustPuff(controller.x, controller.z);
          }
          onStepTakenRef.current?.();
        } else if (ev.type === 'grass_rustle') {
          playGrassRustleSound();
          spawnGrassBurst(controller.x, controller.z);
        } else if (ev.type === 'item_pickup' && ev.itemIndex !== undefined) {
          playItemPickupSound();
          onCollectWorldItemRef.current(ev.itemIndex);
        } else if (ev.type === 'center_arrived') {
          onSaveTrainerPosRef.current?.({
            routeId: routeNumber,
            x: controller.x,
            z: controller.z,
            yaw: controller.yaw
          });
          onEnterPokeCenterDoorRef.current?.();
        } else if (ev.type === 'advance_route') {
          onAdvanceRouteRef.current();
        } else if (ev.type === 'encounter_trigger') {
          onSaveTrainerPosRef.current?.({
            routeId: routeNumber,
            x: controller.x,
            z: controller.z,
            yaw: controller.yaw
          });
          onTriggerEncounterRef.current(ev.forcedPokemonId, ev.forceShiny);
        }
      }

      // Sync HUD status every ~0.18s (keeps React renders lightweight)
      statusSyncAccum += delta;
      if (statusSyncAccum >= 0.18) {
        statusSyncAccum = 0;
        onStatusUpdateRef.current?.(controller.statusLabel, Math.min(100, Math.round(controller.encounterCharge * 100)));
      }

      // Animate Trainer 3D limbs, Bicycle wheels & Ocean Surf Raft!
      const curTrainerTileObj = worldToTile(controller.x, controller.z);
      const curTrainerTileType = map.tiles[curTrainerTileObj.tz]?.[curTrainerTileObj.tx];
      const isSurfingNow = map.archetype === 'ocean_ice' && (curTrainerTileType === 'bridge' || curTrainerTileType === 'water');
      const isBikingNow = bikeActiveRef.current && !isSurfingNow;

      trainerRig.bikeGroup.visible = isBikingNow;
      trainerRig.surfGroup.visible = isSurfingNow;

      trainerRig.group.position.set(controller.x, isSurfingNow ? 0.08 + Math.sin(elapsed * 4) * 0.05 : 0, controller.z);
      trainerRig.group.rotation.y = controller.yaw;

      if (isBikingNow) {
        // Seated athletic cycling pose + spinning front & rear wheels
        trainerRig.bodyPivot.position.y = 0.22 + (controller.isMoving ? Math.abs(Math.sin(controller.stridePhase)) * 0.04 : 0);
        trainerRig.bodyPivot.rotation.x = 0.18;
        trainerRig.leftArm.rotation.x = -0.95;
        trainerRig.rightArm.rotation.x = -0.95;
        const pedal = controller.isMoving ? Math.sin(controller.stridePhase * 1.35) * 0.55 : 0.25;
        trainerRig.leftLeg.rotation.x = -0.55 + pedal;
        trainerRig.rightLeg.rotation.x = -0.55 - pedal;
        if (controller.isMoving) {
          trainerRig.bikeFrontWheel.rotation.x += delta * 14 * (gameSpeedRef.current || 1);
          trainerRig.bikeRearWheel.rotation.x += delta * 14 * (gameSpeedRef.current || 1);
        }
      } else if (isSurfingNow) {
        trainerRig.bodyPivot.position.y = 0.18;
        trainerRig.bodyPivot.rotation.x = 0;
        trainerRig.leftArm.rotation.x = -0.2;
        trainerRig.rightArm.rotation.x = -0.2;
        trainerRig.leftLeg.rotation.x = 0;
        trainerRig.rightLeg.rotation.x = 0;
        trainerRig.surfWakeRing.scale.setScalar(0.95 + Math.sin(elapsed * 7) * 0.16);
      } else {
        trainerRig.bodyPivot.rotation.x = THREE.MathUtils.damp(trainerRig.bodyPivot.rotation.x, 0, 10, delta);
        if (controller.isMoving) {
          const swing = Math.sin(controller.stridePhase) * 0.62;
          trainerRig.leftLeg.rotation.x = swing;
          trainerRig.rightLeg.rotation.x = -swing;
          trainerRig.leftArm.rotation.x = -swing * 0.78;
          trainerRig.rightArm.rotation.x = swing * 0.78;
          trainerRig.bodyPivot.position.y = Math.abs(Math.sin(controller.stridePhase)) * 0.1;
        } else {
          trainerRig.leftLeg.rotation.x = THREE.MathUtils.damp(trainerRig.leftLeg.rotation.x, 0, 10, delta);
          trainerRig.rightLeg.rotation.x = THREE.MathUtils.damp(trainerRig.rightLeg.rotation.x, 0, 10, delta);
          trainerRig.leftArm.rotation.x = THREE.MathUtils.damp(trainerRig.leftArm.rotation.x, 0, 10, delta);
          trainerRig.rightArm.rotation.x = THREE.MathUtils.damp(trainerRig.rightArm.rotation.x, 0, 10, delta);
          trainerRig.bodyPivot.position.y = Math.sin(elapsed * 2.8) * 0.025;
        }
      }

      // Animate True 3D World-Space Weather Particles (follows Trainer seamlessly!)
      if (weatherDrops.length > 0) {
        weather3DGroup.position.set(controller.x, 0, controller.z);
        for (const wd of weatherDrops) {
          wd.oy -= wd.speed * delta;
          wd.ox += wd.driftX * delta;
          if (wd.oy < 0) wd.oy = 13.5;
          if (wd.oy > 14) wd.oy = 0.5;
          if (wd.ox > 12) wd.ox = -12;
          if (wd.ox < -12) wd.ox = 12;
          wd.mesh.position.set(wd.ox, wd.oy, wd.oz);
          if (weather === 'Hail') {
            wd.mesh.rotation.y += delta * 2.5;
          }
        }
      }
      if (weather === 'Thunderstorm') {
        lightningTimer -= delta;
        if (lightningTimer <= 0) {
          sunLight.intensity = baseSunIntensity * 3.4;
          lightningTimer = 4.2 + Math.random() * 6.5;
        } else {
          sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, baseSunIntensity, 10, delta);
        }
      }

      // Emote sprites
      trainerRig.alertSprite.visible = controller.alertTimer > 0;
      if (controller.alertTimer > 0) {
        const pop = 1 + Math.sin(elapsed * 26) * 0.12;
        trainerRig.alertSprite.scale.set(0.95 * pop, 0.95 * pop, 1);
      }
      trainerRig.heartSprite.visible = isHealingRef.current && controller.alertTimer <= 0;
      if (trainerRig.heartSprite.visible) {
        trainerRig.heartSprite.position.y = 2.25 + Math.sin(elapsed * 5) * 0.12;
      }

      // Animate Partner 3D GLB Pokémon trotting behind Trainer (+ joyful hop & heart bubble when petted!)
      let partnerHop = controller.partnerMoving ? Math.abs(Math.sin(controller.stridePhase + 0.9)) * 0.14 : 0;
      if (partnerPetTimer > 0) {
        partnerPetTimer = Math.max(0, partnerPetTimer - delta);
        partnerHop += Math.abs(Math.sin(partnerPetTimer * 10)) * 0.34;
        partnerHeart.visible = true;
        partnerHeart.position.y = 1.9 + Math.sin(elapsed * 8) * 0.14;
      } else {
        partnerHeart.visible = false;
      }
      partnerAnchor.position.set(controller.partnerX, partnerHop, controller.partnerZ);
      partnerAnchor.rotation.y = controller.partnerYaw;
      if (controller.partnerMoving !== lastPartnerMoving) {
        lastPartnerMoving = controller.partnerMoving;
        partnerGlbRef.current?.playAction(controller.partnerMoving ? 'walk' : 'idle');
      }
      partnerGlbRef.current?.update(delta * (controller.partnerMoving ? 1.25 : 1.0));

      // Animate 3D Kanto NPCs (gentle breathing & friendly arm wave when Trainer is nearby)
      for (const n of npcEntries) {
        n.bodyPivot.position.y = Math.sin(elapsed * 2.4 + n.phase) * 0.025;
        const distToTrainer = Math.hypot(controller.x - n.group.position.x, controller.z - n.group.position.z);
        if (distToTrainer < 4.5) {
          n.rightArm.rotation.z = -2.35 + Math.sin(elapsed * 9 + n.phase) * 0.32;
        } else {
          n.rightArm.rotation.z = THREE.MathUtils.damp(n.rightArm.rotation.z, 0, 6, delta);
        }
      }

      // Animate 3D Butterflies (day) & Glowing Fireflies (dusk/night)
      for (const c of ambientCritters) {
        const ang = elapsed * c.speed + c.phase;
        c.mesh.position.set(
          c.cx + Math.cos(ang) * c.rad,
          c.baseY + Math.sin(elapsed * 3.1 + c.phase) * 0.28,
          c.cz + Math.sin(ang * 0.85) * c.rad
        );
        if (!isDuskOrNight) {
          c.mesh.rotation.y = -ang;
          c.mesh.rotation.x = Math.sin(elapsed * 18 + c.phase) * 0.55;
        } else {
          const glowScale = 0.7 + Math.sin(elapsed * 4.5 + c.phase) * 0.45;
          c.mesh.scale.setScalar(glowScale);
        }
      }

      // Animate Drifting 3D Voxel Clouds
      for (const vc of voxelClouds) {
        vc.group.position.x += vc.speed * delta;
        if (vc.group.position.x > 24) vc.group.position.x = -24;
      }

      // Animate Chimney Smoke Puffs
      for (const sm of smokePuffs) {
        const t = (elapsed * 0.35 + sm.phase) % 1;
        sm.mesh.position.set(sm.ox + Math.sin(t * Math.PI * 2 + sm.phase) * 0.28, sm.oy + t * 2.1, sm.oz - t * 0.35);
        sm.mesh.scale.setScalar(0.55 + t * 1.45);
      }

      // Animate Road Footstep Dust Puffs
      for (const dp of dustPool) {
        if (dp.life > 0) {
          dp.life -= delta;
          dp.mesh.position.y += delta * 0.55;
          dp.mesh.scale.setScalar(0.6 + (1 - dp.life / 0.42) * 1.1);
          if (dp.life <= 0) dp.mesh.visible = false;
        }
      }

      // Animate water UV scrolling
      waterTex.offset.x = (elapsed * 0.14) % 1;
      waterTex.offset.y = (elapsed * 0.08) % 1;

      // Animate Instanced Swaying Tall Grass + Reactive Bending under Trainer & Partner!
      if (grassInstanced) {
        const windAmp = weather === 'Windy' || weather === 'Thunderstorm' ? 0.24 : 0.1;
        for (let i = 0; i < grassMeta.length; i++) {
          const g = grassMeta[i];
          const windX = Math.sin(elapsed * 2.6 + g.phase) * windAmp;
          const windZ = Math.cos(elapsed * 2.1 + g.phase) * (windAmp * 0.65);

          // Push grass outward when Trainer or Partner steps on it
          let bendX = 0;
          let bendZ = 0;
          const dtx = g.baseX - controller.x;
          const dtz = g.baseZ - controller.z;
          const distT = Math.hypot(dtx, dtz);
          if (distT < 1.25 && distT > 0.01) {
            const push = (1 - distT / 1.25) * 0.72;
            bendX += (dtz / distT) * push;
            bendZ -= (dtx / distT) * push;
          }
          const dpx = g.baseX - controller.partnerX;
          const dpz = g.baseZ - controller.partnerZ;
          const distP = Math.hypot(dpx, dpz);
          if (distP < 1.15 && distP > 0.01) {
            const push = (1 - distP / 1.15) * 0.58;
            bendX += (dpz / distP) * push;
            bendZ -= (dpx / distP) * push;
          }

          dummy.position.set(g.baseX, 0, g.baseZ);
          dummy.rotation.set(windX + bendX, g.rotY, windZ + bendZ);
          dummy.scale.set(1, g.scaleY, 1);
          dummy.updateMatrix();
          grassInstanced.setMatrixAt(i, dummy.matrix);
        }
        grassInstanced.instanceMatrix.needsUpdate = true;
      }

      // Animate Pokémon Center healing aura rings
      for (const hr of healRings) {
        hr.visible = isHealingRef.current;
        if (hr.visible) {
          hr.rotation.z = elapsed * 2.4;
          hr.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.14);
        }
      }

      // Animate Overworld Item PokéBalls
      for (const item of itemBallMeshes) {
        const isTaken = collectedRef.current.includes(item.idx);
        item.group.visible = !isTaken;
        if (!isTaken) {
          item.group.rotation.y = elapsed * 1.8 + item.idx;
          item.group.position.y = 0.34 + Math.sin(elapsed * 3.2 + item.idx) * 0.09;
        }
      }

      // Animate Ambient Wild Pokémon peeking in grass (+ Sparkling Shiny Halo!)
      for (const w of wildSprites) {
        const hop = Math.max(0, Math.sin(elapsed * 2.5 + w.phase)) * 0.28;
        const wx = w.baseX + Math.sin(elapsed * 0.9 + w.phase) * 0.25;
        const wz = w.baseZ + Math.cos(elapsed * 0.8 + w.phase) * 0.25;
        w.sprite.position.set(wx, 0.55 + hop, wz);
        if (w.shinyHalo) {
          w.shinyHalo.position.set(wx, 0.09, wz);
          w.shinyHalo.rotation.z = elapsed * 2.6;
          w.shinyHalo.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.16);
        }
        if (w.shinyTag) {
          w.shinyTag.position.set(wx, 1.65 + hop, wz);
        }
      }

      // Animate Leaf Rustle Particles
      for (const lp of leafPool) {
        if (lp.life > 0) {
          lp.life -= delta;
          lp.vy -= 5.8 * delta;
          lp.mesh.position.x += lp.vx * delta;
          lp.mesh.position.y = Math.max(0.05, lp.mesh.position.y + lp.vy * delta);
          lp.mesh.position.z += lp.vz * delta;
          lp.mesh.rotation.x += delta * 7;
          lp.mesh.rotation.y += delta * 5;
          if (lp.life <= 0) lp.mesh.visible = false;
        }
      }

      // Animate Click Destination Ring
      if (targetRingLife > 0) {
        targetRingLife -= delta;
        targetRing.scale.setScalar(0.85 + (1 - targetRingLife / 0.85) * 0.45);
        if (targetRingLife <= 0) targetRing.visible = false;
      }

      // Keep directional sun shadow frustum centered around Trainer for crisp shadows everywhere
      sunLight.position.set(controller.x + 14, 24, controller.z + 12);
      sunLight.target.position.set(controller.x, 0, controller.z);

      // Smooth 42° Stylized Diorama Follow-Camera (+ Cinematic Zoom-In on Wild "!" Encounter!)
      const isAlertZoom = controller.alertTimer > 0;
      const alertZoomScale = isAlertZoom ? 0.66 : 1.0;
      const camDist = 11.4 * camZoom * alertZoomScale;
      const camHeight = 10.6 * camZoom * alertZoomScale;
      const desiredCamX = controller.x + Math.sin(camYawOffset) * camDist;
      const desiredCamZ = controller.z + Math.cos(camYawOffset) * camDist;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, isAlertZoom ? 10 : 5.2, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, camHeight, isAlertZoom ? 10 : 5.2, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamZ, isAlertZoom ? 10 : 5.2, delta);

      const targetFov = isAlertZoom ? 34 : 44;
      const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 9, delta);
      if (Math.abs(nextFov - camera.fov) > 0.02) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      lookCurrent.x = THREE.MathUtils.damp(lookCurrent.x, controller.x, 7.0, delta);
      lookCurrent.y = THREE.MathUtils.damp(lookCurrent.y, isAlertZoom ? 1.15 : 0.85, 7.0, delta);
      lookCurrent.z = THREE.MathUtils.damp(lookCurrent.z, controller.z - 0.5, 7.0, delta);
      camera.lookAt(lookCurrent);

      // Update Live Clickable Minimap Radar (zero React re-renders!)
      const mmCanvas = minimapRef.current;
      if (mmCanvas) {
        const mCtx = mmCanvas.getContext('2d');
        if (mCtx) {
          const cw = mmCanvas.width;
          const ch = mmCanvas.height;
          const sx = cw / map.cols;
          const sz = ch / map.rows;
          for (let tz = 0; tz < map.rows; tz++) {
            for (let tx = 0; tx < map.cols; tx++) {
              const t = map.tiles[tz][tx];
              mCtx.fillStyle =
                t === 'water'
                  ? map.isWaterLava
                    ? '#dc2626'
                    : '#0284c7'
                  : t === 'bridge'
                  ? '#b45309'
                  : t === 'road'
                  ? '#d97706'
                  : t === 'plaza'
                  ? '#64748b'
                  : t === 'tall_grass'
                  ? '#15803d'
                  : t === 'tree_wall' || t === 'rock_wall'
                  ? '#0f172a'
                  : t === 'building'
                  ? '#334155'
                  : '#22c55e';
              mCtx.fillRect(tx * sx, tz * sz, Math.ceil(sx), Math.ceil(sz));
            }
          }
          // Buildings color-coded on radar
          for (const b of map.buildings) {
            mCtx.fillStyle =
              b.kind === 'pokecenter'
                ? '#ef4444'
                : b.kind === 'pokemart'
                ? '#3b82f6'
                : b.kind === 'gym' || b.kind === 'shrine'
                ? '#facc15'
                : b.kind === 'gate'
                ? '#4ade80'
                : '#e2e8f0';
            mCtx.fillRect(b.tx * sx, b.tz * sz, b.w * sx, b.d * sz);
          }
          // Uncollected Item PokéBalls (gold dots)
          mCtx.fillStyle = '#fde047';
          for (const item of itemBallMeshes) {
            if (!collectedRef.current.includes(item.idx)) {
              mCtx.beginPath();
              mCtx.arc((item.spot.tx + 0.5) * sx, (item.spot.tz + 0.5) * sz, 2.2, 0, Math.PI * 2);
              mCtx.fill();
            }
          }
          // NPCs (violet/amber pins)
          for (const n of npcEntries) {
            mCtx.fillStyle = n.npc.role === 'gym_leader' ? '#f59e0b' : n.npc.role === 'rocket' ? '#f43f5e' : '#c084fc';
            mCtx.beginPath();
            mCtx.arc((n.npc.tx + 0.5) * sx, (n.npc.tz + 0.5) * sz, 2.4, 0, Math.PI * 2);
            mCtx.fill();
          }
          // Sparkling Overworld Shiny beacon!
          if (shinyWildTarget) {
            mCtx.fillStyle = '#fef08a';
            mCtx.beginPath();
            mCtx.arc(
              (shinyWildTarget.tile.tx + 0.5) * sx,
              (shinyWildTarget.tile.tz + 0.5) * sz,
              2.6 + Math.sin(elapsed * 8) * 1.1,
              0,
              Math.PI * 2
            );
            mCtx.fill();
          }
          // Partner Pokémon (lime dot)
          const pTile = worldToTile(controller.partnerX, controller.partnerZ);
          mCtx.fillStyle = '#4ade80';
          mCtx.beginPath();
          mCtx.arc((pTile.tx + 0.5) * sx, (pTile.tz + 0.5) * sz, 2.6, 0, Math.PI * 2);
          mCtx.fill();

          // Trainer (pulsing cyan beacon)
          const tTile = worldToTile(controller.x, controller.z);
          mCtx.fillStyle = '#38bdf8';
          mCtx.beginPath();
          mCtx.arc((tTile.tx + 0.5) * sx, (tTile.tz + 0.5) * sz, 3.2, 0, Math.PI * 2);
          mCtx.fill();
          mCtx.strokeStyle = '#ffffff';
          mCtx.lineWidth = 1.2;
          mCtx.stroke();
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 720;
      const nh = container.clientHeight || 420;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      partnerCancelled = true;
      cancelAnimationFrame(frameId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      domCanvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domCanvas.removeEventListener('wheel', onWheel);
      domCanvas.removeEventListener('dblclick', onDblClick);

      // Save Trainer position before leaving Overworld for Battle!
      onSaveTrainerPosRef.current?.({
        routeId: routeNumber,
        x: controller.x,
        z: controller.z,
        yaw: controller.yaw
      });

      if (partnerGlbRef.current) {
        partnerAnchor.remove(partnerGlbRef.current.wrapper);
        partnerGlbRef.current.dispose();
        partnerGlbRef.current = null;
      }
      if (partnerAnchorRef.current === partnerAnchor) {
        partnerAnchorRef.current = null;
      }

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => {
            if ('map' in m && (m as THREE.MeshBasicMaterial).map) (m as THREE.MeshBasicMaterial).map?.dispose();
            m.dispose();
          });
        } else if (mat) {
          if ('map' in mat && (mat as THREE.MeshBasicMaterial).map) (mat as THREE.MeshBasicMaterial).map?.dispose();
          mat.dispose();
        }
      });

      terrainTex.dispose();
      waterTex.dispose();
      renderer.dispose();
    };
  }, [routeNumber, routeType, weather, timeOfDay]);

  const handleMinimapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    const map = mapRef.current;
    const ctrl = controllerRef.current;
    if (!map || !ctrl) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const rz = (e.clientY - rect.top) / rect.height;
    const tx = Math.max(0, Math.min(map.cols - 1, Math.floor(rx * map.cols)));
    const tz = Math.max(0, Math.min(map.rows - 1, Math.floor(rz * map.rows)));
    if (isWalkableTile(map.tiles[tz]?.[tx])) {
      ctrl.setManualTargetTile({ tx, tz });
    }
  };

  const routePoolSpecies = (ROUTES[routeNumber]?.encounterPool || []).map((e) => e.pokemonId);
  const caughtSet = new Set(caughtSpeciesIds || []);
  const caughtHereCount = routePoolSpecies.filter((id) => caughtSet.has(id)).length;

  return (
    <div className="absolute inset-0 w-full h-full z-0 overflow-hidden select-none">
      <div
        ref={mountRef}
        className="w-full h-full pointer-events-auto cursor-pointer"
        title="Clique no chão/prédios/NPCs/Pokémon para interagir · WASD/Setas para andar · C para Bicicleta · Arraste para girar câmera"
      />
      {/* Live Clickable Overworld Minimap Radar + DexNav Species Tracker (Bottom-Left) */}
      <div
        className="hidden sm:flex flex-col gap-1 absolute bottom-12 left-3 z-25 bg-zinc-950/90 border border-zinc-700/90 rounded-xl p-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.82)] backdrop-blur-md pointer-events-auto max-w-[164px]"
        title="Minimapa Radar de Kanto & DexNav — Clique no mapa para guiar o Treinador!"
      >
        <div className="flex items-center justify-between px-0.5 text-[8px] font-mono font-bold text-zinc-300 uppercase tracking-wider">
          <span className="text-cyan-300">🧭 Radar Kanto</span>
          <span className="text-emerald-300">{caughtHereCount}/{routePoolSpecies.length} Dex</span>
        </div>
        <canvas
          ref={minimapRef}
          width={148}
          height={114}
          onClick={handleMinimapClick}
          className="rounded-lg border border-zinc-800 cursor-crosshair block"
        />
        {/* ORAS-style DexNav Route Species Checklist */}
        <div className="flex flex-wrap items-center gap-0.5 pt-0.5 border-t border-zinc-800/90">
          {routePoolSpecies.slice(0, 7).map((specId) => {
            const isCaughtSpec = caughtSet.has(specId);
            const specName = POKEMON_DB[specId]?.name || `#${specId}`;
            return (
              <button
                key={specId}
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  onDexNavSpeciesClick?.(specId);
                }}
                title={`${specName} — ${isCaughtSpec ? 'Capturado na Pokédex ✓' : 'Ainda não capturado! (Procure na grama alta)'}`}
                className={`relative w-5 h-5 rounded-md border flex items-center justify-center transition cursor-pointer hover:scale-110 ${
                  isCaughtSpec
                    ? 'bg-emerald-950/80 border-emerald-500/60'
                    : 'bg-zinc-900/90 border-zinc-700/80 opacity-75'
                }`}
              >
                <img
                  src={getSprite(specId, false)}
                  alt={specName}
                  className={`w-4 h-4 object-contain ${isCaughtSpec ? '' : 'brightness-0 invert opacity-45'}`}
                />
                {isCaughtSpec && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-zinc-950" />
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-1 px-0.5 text-[8px] font-mono text-zinc-400">
          <span className="flex items-center gap-0.5"><i className="w-1.5 h-1.5 rounded-full bg-sky-400 inline-block" />Você</span>
          <span className="flex items-center gap-0.5"><i className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" />PC</span>
          <span className="flex items-center gap-0.5"><i className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />Gym</span>
          <span className="flex items-center gap-0.5"><i className="w-1.5 h-1.5 rounded-full bg-purple-400 inline-block" />NPC</span>
        </div>
      </div>
    </div>
  );
};
