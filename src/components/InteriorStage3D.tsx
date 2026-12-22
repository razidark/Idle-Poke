import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { loadPokemonGlbInstance, LoadedPokemonGlb } from '../utils/pokemonGlbLoader';
import {
  playDialogueBlipSound,
  playDoorSlideSound,
  playFootstepSound,
  playHealSound,
  playPokemonCry
} from '../utils/audio';

export type InteriorKind = 'pokecenter' | 'pokemart';

export interface InteriorStage3DProps {
  kind: InteriorKind;
  cityHub?: string;
  routeName: string;
  partyCount: number;
  playerPokemonId: number;
  playerIsShiny: boolean;
  isHealing: boolean;
  autoWalk: boolean;
  autoHealSession?: boolean;
  onStartHeal: () => void;
  onFinishHealAndExit: () => void;
  onExitToOverworld: () => void;
  onOpenShop: () => void;
  onOpenPartyPc: () => void;
}

function createInteriorFloorTexture(kind: InteriorKind): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const tilePx = 64;
  for (let y = 0; y < size; y += tilePx) {
    for (let x = 0; x < size; x += tilePx) {
      const even = ((x / tilePx) + (y / tilePx)) % 2 === 0;
      if (kind === 'pokecenter') {
        ctx.fillStyle = even ? '#f8fafc' : '#ffe4e6';
      } else {
        ctx.fillStyle = even ? '#f8fafc' : '#e0f2fe';
      }
      ctx.fillRect(x, y, tilePx, tilePx);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, tilePx - 2, tilePx - 2);
    }
  }

  // Iconic Center Rug Emblem
  const cx = size / 2;
  const cy = size / 2 + 20;
  if (kind === 'pokecenter') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#e11d48';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 93, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 95, cy - 8, 190, 16);

    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(cx - 110, cy - 55, 220, 110, 22);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POKÉMART', cx, cy + 2);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createSignSprite(text: string, bg: string, border: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 10, 244, 44, 14);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.9, 0.72, 1);
  sp.renderOrder = 30;
  return sp;
}

function buildInteriorTrainer3D() {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.65 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.5 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });

  const makeLeg = (xOff: number) => {
    const piv = new THREE.Group();
    piv.position.set(xOff, 0.52, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.2), jeansMat);
    leg.position.y = -0.2;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.3), shoeMat);
    shoe.position.set(0, -0.44, 0.04);
    piv.add(leg, shoe);
    return piv;
  };
  const leftLeg = makeLeg(0.13);
  const rightLeg = makeLeg(-0.13);
  bodyPivot.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.28), jacketMat);
  torso.position.y = 0.82;
  torso.castShadow = true;
  const tee = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.3), shirtMat);
  tee.position.set(0, 0.82, 0.01);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.18), packMat);
  pack.position.set(0, 0.84, -0.2);
  pack.castShadow = true;
  bodyPivot.add(torso, tee, pack);

  const makeArm = (xOff: number) => {
    const piv = new THREE.Group();
    piv.position.set(xOff, 1.02, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, 0.16), jacketMat);
    sleeve.position.y = -0.17;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat);
    hand.position.y = -0.38;
    piv.add(sleeve, hand);
    return piv;
  };
  const leftArm = makeArm(0.31);
  const rightArm = makeArm(-0.31);
  bodyPivot.add(leftArm, rightArm);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), skinMat);
  head.position.y = 1.32;
  head.castShadow = true;
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.245, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), hairMat);
  hairBack.position.set(0, 1.33, -0.04);
  const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
  capDome.position.set(0, 1.36, 0);
  const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.24), capMat);
  capVisor.position.set(0, 1.41, 0.24);
  capVisor.rotation.x = 0.14;
  bodyPivot.add(head, hairBack, capDome, capVisor);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  return { group, bodyPivot, leftLeg, rightLeg, leftArm, rightArm };
}

function buildStaffNpc3D(kind: InteriorKind) {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.6 });
  const isNurse = kind === 'pokecenter';
  const dressMat = new THREE.MeshStandardMaterial({ color: isNurse ? 0xf9a8d4 : 0x2563eb, roughness: 0.45 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const hairMat = new THREE.MeshStandardMaterial({ color: isNurse ? 0xf472b6 : 0x1e293b, roughness: 0.55 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.85, 12), dressMat);
  body.position.y = 0.62;
  body.castShadow = true;
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.58, 0.06), apronMat);
  apron.position.set(0, 0.58, 0.25);
  bodyPivot.add(body, apron);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), dressMat);
  armL.position.set(0.3, 0.82, 0);
  const armR = new THREE.Group();
  armR.position.set(-0.3, 0.96, 0);
  const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), dressMat);
  armRMesh.position.y = -0.15;
  armR.add(armRMesh);
  bodyPivot.add(armL, armR);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), skinMat);
  head.position.y = 1.28;
  head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.255, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.set(0, 1.31, -0.02);
  bodyPivot.add(head, hair);

  if (isNurse) {
    // Iconic Nurse Joy pink side hair loops + white nurse cap with red cross!
    const loopGeo = new THREE.TorusGeometry(0.14, 0.055, 8, 14);
    const lLoop = new THREE.Mesh(loopGeo, hairMat);
    lLoop.position.set(0.26, 1.24, -0.02);
    const rLoop = new THREE.Mesh(loopGeo, hairMat);
    rLoop.position.set(-0.26, 1.24, -0.02);
    const nurseCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.12), apronMat);
    nurseCap.position.set(0, 1.54, 0.06);
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.035, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xe11d48 })
    );
    crossH.position.set(0, 1.54, 0.13);
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.12, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xe11d48 })
    );
    crossV.position.set(0, 1.54, 0.13);
    bodyPivot.add(lLoop, rLoop, nurseCap, crossH, crossV);
  } else {
    // PokéMart Clerk blue cap
    const clerkCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })
    );
    clerkCap.position.set(0, 1.36, 0);
    bodyPivot.add(clerkCap);
  }

  return { group, bodyPivot, armR };
}

export const InteriorStage3D: React.FC<InteriorStage3DProps> = ({
  kind,
  cityHub,
  routeName,
  partyCount,
  playerPokemonId,
  playerIsShiny,
  isHealing,
  autoWalk,
  autoHealSession = false,
  onStartHeal,
  onFinishHealAndExit,
  onExitToOverworld,
  onOpenShop,
  onOpenPartyPc
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [bannerText, setBannerText] = useState<string>(
    kind === 'pokecenter'
      ? '🏥 Entrando no Centro Pokémon... Indo até o balcão da Enfermeira Joy!'
      : '🛒 Bem-vindo à Loja PokéMart! Fale com o atendente ou clique nas prateleiras!'
  );
  const [healActiveVisual, setHealActiveVisual] = useState<boolean>(isHealing);

  const isHealingRef = useRef(isHealing);
  isHealingRef.current = isHealing;
  const autoWalkRef = useRef(autoWalk);
  autoWalkRef.current = autoWalk;
  const autoHealSessionRef = useRef(autoHealSession);
  autoHealSessionRef.current = autoHealSession;
  const onStartHealRef = useRef(onStartHeal);
  onStartHealRef.current = onStartHeal;
  const onFinishHealRef = useRef(onFinishHealAndExit);
  onFinishHealRef.current = onFinishHealAndExit;
  const onExitRef = useRef(onExitToOverworld);
  onExitRef.current = onExitToOverworld;
  const onOpenShopRef = useRef(onOpenShop);
  onOpenShopRef.current = onOpenShop;
  const onOpenPcRef = useRef(onOpenPartyPc);
  onOpenPcRef.current = onOpenPartyPc;

  useEffect(() => {
    setHealActiveVisual(isHealing);
  }, [isHealing]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;
    const isCenter = kind === 'pokecenter';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isCenter ? 0x1c1219 : 0x0c1a2e);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
    camera.position.set(0, 9.6, 10.2);
    camera.lookAt(0, 0.8, -0.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Warm Clinic / Crisp Shop Lighting
    scene.add(new THREE.HemisphereLight(0xffffff, isCenter ? 0xfda4af : 0x7dd3fc, 1.15));
    const mainLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    mainLight.position.set(5, 14, 8);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.set(1024, 1024);
    mainLight.shadow.camera.left = -10;
    mainLight.shadow.camera.right = 10;
    mainLight.shadow.camera.top = 10;
    mainLight.shadow.camera.bottom = -10;
    scene.add(mainLight);

    const healGlowLight = new THREE.PointLight(0xf472b6, 0, 8);
    healGlowLight.position.set(-1.7, 1.8, -3.2);
    scene.add(healGlowLight);

    // 1. Floor & Walls (14 × 10 interior diorama)
    const roomW = 14;
    const roomD = 10;
    const floorTex = createInteriorFloorTexture(kind);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: isCenter ? 0xfff1f2 : 0xf0f9ff, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isCenter ? 0xe11d48 : 0x0284c7,
      emissive: isCenter ? 0x9f1239 : 0x0369a1,
      emissiveIntensity: 0.25,
      roughness: 0.35
    });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.4, 3.8, 0.3), wallMat);
    backWall.position.set(0, 1.9, -roomD / 2);
    backWall.receiveShadow = true;
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.42, 0.35, 0.34), trimMat);
    backTrim.position.set(0, 3.35, -roomD / 2);
    scene.add(backWall, backTrim);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.8, roomD), wallMat);
    leftWall.position.set(-roomW / 2, 1.9, 0);
    const rightWall = leftWall.clone();
    rightWall.position.x = roomW / 2;
    scene.add(leftWall, rightWall);

    // South Exit Welcome Mat (clickable!)
    const exitMatMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.06, 1.1),
      new THREE.MeshStandardMaterial({ color: isCenter ? 0xef4444 : 0x0284c7, roughness: 0.7 })
    );
    exitMatMesh.position.set(0, 0.03, 4.35);
    exitMatMesh.userData = { interact: 'exit' };
    scene.add(exitMatMesh);
    const exitLbl = createSignSprite('🚪 Sair para Kanto', 'rgba(9,13,22,0.88)', '#4ade80');
    exitLbl.scale.set(2.4, 0.58, 1);
    exitLbl.position.set(0, 0.95, 4.4);
    scene.add(exitLbl);

    // Potted Corner Plants
    const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
    const plantMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
    for (const [px, pz] of [[-6.1, -4.1], [6.1, -4.1], [-6.1, 3.8], [6.1, 3.8]]) {
      const pg = new THREE.Group();
      pg.position.set(px, 0, pz);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.52, 10), potMat);
      pot.position.y = 0.26;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.54, 0), plantMat);
      bush.position.y = 0.88;
      bush.castShadow = true;
      pg.add(pot, bush);
      scene.add(pg);
    }

    const clickables: THREE.Object3D[] = [exitMatMesh];
    const healBalls: THREE.Mesh[] = [];
    const healHaloRings: THREE.Mesh[] = [];
    let staffRig: ReturnType<typeof buildStaffNpc3D> | null = null;
    let chanseyGlb: LoadedPokemonGlb | null = null;
    const chanseyAnchor = new THREE.Group();

    if (isCenter) {
      // ====================================================================
      // 3D POKÉMON CENTER CLINIC: Counter, Nurse Joy, Chansey 3D, Healing Machine, Bill's PC, Sofa
      // ====================================================================
      const counterGroup = new THREE.Group();
      counterGroup.userData = { interact: 'nurse' };
      const counterBody = new THREE.Mesh(
        new THREE.BoxGeometry(6.6, 1.05, 1.25),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
      );
      counterBody.position.set(0, 0.52, -2.55);
      counterBody.castShadow = true;
      counterBody.receiveShadow = true;
      const counterTop = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.14, 1.4),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.25 })
      );
      counterTop.position.set(0, 1.08, -2.55);
      counterGroup.add(counterBody, counterTop);
      scene.add(counterGroup);
      clickables.push(counterGroup);

      // Nurse Joy 3D behind center of counter
      staffRig = buildStaffNpc3D('pokecenter');
      staffRig.group.position.set(0.3, 0, -3.55);
      staffRig.group.userData = { interact: 'nurse' };
      scene.add(staffRig.group);
      clickables.push(staffRig.group);

      const nurseLbl = createSignSprite('👩‍⚕️ Enfermeira Joy (Curar)', 'rgba(136,19,55,0.88)', '#fb7185');
      nurseLbl.position.set(0.3, 2.35, -3.4);
      scene.add(nurseLbl);

      // Real 3D GLB Chansey (#113) standing beside Nurse Joy!
      chanseyAnchor.position.set(2.1, 0, -3.55);
      scene.add(chanseyAnchor);
      loadPokemonGlbInstance(113, false, 1.25)
        .then((loaded) => {
          chanseyGlb = loaded;
          chanseyAnchor.add(loaded.wrapper);
        })
        .catch(() => {});

      // 6-Slot Bio-Healing PokéBall Machine on the left side of the counter
      const machineBase = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.35, 1.0),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.3 })
      );
      machineBase.position.set(-1.85, 1.28, -2.65);
      scene.add(machineBase);

      const slotsCount = Math.max(1, Math.min(6, partyCount || 3));
      const ballGeo = new THREE.SphereGeometry(0.14, 12, 10);
      for (let i = 0; i < slotsCount; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const bm = new THREE.Mesh(
          ballGeo,
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xfacc15,
            emissiveIntensity: 0.15,
            roughness: 0.25
          })
        );
        bm.position.set(-2.3 + col * 0.45, 1.54, -2.85 + row * 0.4);
        scene.add(bm);
        healBalls.push(bm);
      }

      // Rising pink healing rings above machine & counter
      for (let r = 0; r < 2; r++) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.6, 0.85, 28),
          new THREE.MeshBasicMaterial({ color: r === 0 ? 0xf472b6 : 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(-1.85, 1.65 + r * 0.5, -2.65);
        ring.visible = false;
        scene.add(ring);
        healHaloRings.push(ring);
      }

      // Interactive Bill's PC Box Terminal on the East Wall!
      const pcGroup = new THREE.Group();
      pcGroup.position.set(5.6, 0, -1.5);
      pcGroup.userData = { interact: 'pc' };
      const pcTower = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.65, 0.9),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
      );
      pcTower.position.y = 0.82;
      pcTower.castShadow = true;
      const pcScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.78, 0.72),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.95 })
      );
      pcScreen.position.set(-0.56, 1.18, 0);
      pcGroup.add(pcTower, pcScreen);
      scene.add(pcGroup);
      clickables.push(pcGroup);

      const pcLbl = createSignSprite('💻 PC do Bill (Equipe)', 'rgba(12,74,110,0.88)', '#38bdf8');
      pcLbl.scale.set(2.5, 0.62, 1);
      pcLbl.position.set(5.2, 2.25, -1.5);
      scene.add(pcLbl);

      // Cozy Trainer Waiting Couch on the West Wall
      const couchMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.7 });
      const couchSeat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 2.8), couchMat);
      couchSeat.position.set(-5.7, 0.25, 0.2);
      couchSeat.castShadow = true;
      const couchBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 2.8), couchMat);
      couchBack.position.set(-6.15, 0.62, 0.2);
      scene.add(couchSeat, couchBack);
    } else {
      // ====================================================================
      // 3D POKÉMART SHOP: Blue Counter, Clerk 3D, Stocked Shelves with PokéBalls, Potions & Stones!
      // ====================================================================
      const counterGroup = new THREE.Group();
      counterGroup.userData = { interact: 'shop' };
      const cBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.05, 4.6),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
      );
      cBody.position.set(-3.4, 0.52, -1.2);
      cBody.castShadow = true;
      const cTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.14, 4.8),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25 })
      );
      cTop.position.set(-3.4, 1.08, -1.2);
      counterGroup.add(cBody, cTop);
      scene.add(counterGroup);
      clickables.push(counterGroup);

      staffRig = buildStaffNpc3D('pokemart');
      staffRig.group.position.set(-4.65, 0, -1.2);
      staffRig.group.rotation.y = Math.PI / 2;
      staffRig.group.userData = { interact: 'shop' };
      scene.add(staffRig.group);
      clickables.push(staffRig.group);

      const clerkLbl = createSignSprite('🛒 Atendente PokéMart', 'rgba(12,74,110,0.9)', '#38bdf8');
      clerkLbl.position.set(-4.3, 2.35, -1.2);
      scene.add(clerkLbl);

      // Stocked 3D Supermarket Item Shelves!
      const shelfMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
      const itemColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xa855f7, 0x22c55e, 0xf97316];
      for (const [sx, sz] of [[2.8, -2.4], [2.8, 0.6], [5.4, -1.0]]) {
        const sg = new THREE.Group();
        sg.position.set(sx, 0, sz);
        sg.userData = { interact: 'shop' };
        const rack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 0.72), shelfMat);
        rack.position.y = 0.85;
        rack.castShadow = true;
        sg.add(rack);

        // Stocked 3D PokéBalls, Potions & Glowing Stones on two shelf tiers!
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 5; col++) {
            const colHex = itemColors[(col + row * 3) % itemColors.length];
            const itemMesh = new THREE.Mesh(
              row === 0 ? new THREE.SphereGeometry(0.14, 10, 10) : new THREE.CylinderGeometry(0.1, 0.1, 0.28, 8),
              new THREE.MeshStandardMaterial({ color: colHex, emissive: colHex, emissiveIntensity: 0.22, roughness: 0.3 })
            );
            itemMesh.position.set(-0.9 + col * 0.45, 0.95 + row * 0.65, 0.38);
            sg.add(itemMesh);
          }
        }
        scene.add(sg);
        clickables.push(sg);
      }

      const shelfLbl = createSignSprite('🎒 Prateleiras de Itens', 'rgba(30,41,59,0.88)', '#fbbf24');
      shelfLbl.scale.set(2.6, 0.62, 1);
      shelfLbl.position.set(3.4, 2.35, -0.9);
      scene.add(shelfLbl);
    }

    // 2. Trainer 3D + Lead 3D GLB Partner inside the interior!
    const trainer = buildInteriorTrainer3D();
    trainer.group.scale.setScalar(1.22);
    let tx = 0;
    let tz = 3.5;
    let tYaw = Math.PI; // Facing North into the room
    let stride = 0;
    trainer.group.position.set(tx, 0, tz);
    trainer.group.rotation.y = tYaw;
    scene.add(trainer.group);

    const partnerAnchor = new THREE.Group();
    let px = 1.1;
    let pz = 3.9;
    let pYaw = Math.PI;
    partnerAnchor.position.set(px, 0, pz);
    scene.add(partnerAnchor);
    let partnerGlb: LoadedPokemonGlb | null = null;
    let disposed = false;
    if (playerPokemonId) {
      loadPokemonGlbInstance(playerPokemonId, playerIsShiny, 1.52)
        .then((loaded) => {
          if (disposed) {
            loaded.dispose();
            return;
          }
          partnerGlb = loaded;
          partnerAnchor.add(loaded.wrapper);
        })
        .catch(() => {});
    }

    // Interior goal state machine (enter -> walk to counter -> heal / shop -> optional auto-exit!)
    let targetX: number | null = isCenter ? 0.2 : -1.8;
    let targetZ: number | null = isCenter ? -1.25 : -1.1;
    let phase: 'walking_in' | 'at_counter' | 'healing_anim' | 'walking_out' | 'free' = 'walking_in';
    let healAnimTimer = 0;
    let shopAutoOpened = false;
    let stepAccum = 0;

    // Keyboard WASD + Click Raycasting inside room
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keys.add(k);
        phase = 'free';
        targetX = null;
        targetZ = null;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    const domCanvas = renderer.domElement;

    const onClick = (e: MouseEvent) => {
      const rect = domCanvas.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ptr, camera);

      const hits = raycaster.intersectObjects(clickables, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData?.interact) obj = obj.parent;
        const action = obj?.userData?.interact;
        if (action === 'exit') {
          playDoorSlideSound();
          onExitRef.current();
          return;
        }
        if (action === 'pc') {
          playDialogueBlipSound();
          onOpenPcRef.current();
          return;
        }
        if (action === 'shop') {
          playDialogueBlipSound();
          onOpenShopRef.current();
          return;
        }
        if (action === 'nurse') {
          targetX = 0.2;
          targetZ = -1.25;
          phase = 'walking_in';
          return;
        }
      }

      const floorHits = raycaster.intersectObject(floor, false);
      if (floorHits.length > 0) {
        const pt = floorHits[0].point;
        targetX = THREE.MathUtils.clamp(pt.x, -5.4, 5.4);
        targetZ = THREE.MathUtils.clamp(pt.z, -1.35, 4.1);
        phase = 'free';
      }
    };
    domCanvas.addEventListener('click', onClick);

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastPartnerMoving = false;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const now = performance.now();
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += delta;

      let moving = false;
      const moveSpeed = 3.8;

      let kdx = 0;
      let kdz = 0;
      if (keys.has('w') || keys.has('arrowup')) kdz -= 1;
      if (keys.has('s') || keys.has('arrowdown')) kdz += 1;
      if (keys.has('a') || keys.has('arrowleft')) kdx -= 1;
      if (keys.has('d') || keys.has('arrowright')) kdx += 1;

      if (kdx !== 0 || kdz !== 0) {
        const len = Math.hypot(kdx, kdz);
        tx = THREE.MathUtils.clamp(tx + (kdx / len) * moveSpeed * delta, -5.4, 5.4);
        tz = THREE.MathUtils.clamp(tz + (kdz / len) * moveSpeed * delta, -1.35, 4.35);
        tYaw = Math.atan2(kdx, kdz);
        moving = true;
        // Walk onto South Exit Mat manually -> exit back to Kanto!
        if (tz > 4.15 && Math.abs(tx) < 1.35) {
          playDoorSlideSound();
          onExitRef.current();
          return;
        }
      } else if (targetX !== null && targetZ !== null) {
        const dx = targetX - tx;
        const dz = targetZ - tz;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.14) {
          const step = Math.min(dist, moveSpeed * delta);
          tx += (dx / dist) * step;
          tz += (dz / dist) * step;
          tYaw = Math.atan2(dx, dz);
          moving = true;
        } else {
          tx = targetX;
          tz = targetZ;
          targetX = null;
          targetZ = null;
          if (phase === 'walking_in') {
            tYaw = isCenter ? Math.PI : -Math.PI / 2;
            if (isCenter) {
              phase = 'healing_anim';
              healAnimTimer = 2.65;
              setHealActiveVisual(true);
              setBannerText('🏥 Enfermeira Joy: "Restaurando HP e PP de toda a sua equipe! ♪ Ding-ding-ding-ding-ding! ♪"');
              playHealSound(partyCount || 3);
              onStartHealRef.current();
            } else {
              phase = 'at_counter';
              setBannerText('🛒 Atendente PokéMart: "Olá! Temos PokéBolas, Poções, Pedras e Itens Equipáveis!"');
              if (!shopAutoOpened) {
                shopAutoOpened = true;
                playDialogueBlipSound();
                onOpenShopRef.current();
              }
            }
          } else if (phase === 'walking_out') {
            playDoorSlideSound();
            onFinishHealRef.current();
            return;
          }
        }
      }

      // Handle healing timer inside Pokémon Center
      if (phase === 'healing_anim') {
        healAnimTimer -= delta;
        if (healAnimTimer <= 0) {
          setHealActiveVisual(false);
          setBannerText('✨ Enfermeira Joy: "Sua equipe está 100% recuperada! Esperamos vê-lo novamente!"');
          playPokemonCry(playerPokemonId || 4, { pan: 0, volume: 0.25 });
          if (autoHealSessionRef.current || autoWalkRef.current) {
            phase = 'walking_out';
            targetX = 0;
            targetZ = 4.25;
          } else {
            phase = 'free';
          }
        }
      }

      // Footsteps & Trainer limbs
      trainer.group.position.set(tx, 0, tz);
      trainer.group.rotation.y = tYaw;
      if (moving) {
        stride += delta * 9.5;
        stepAccum += moveSpeed * delta;
        if (stepAccum >= 1.1) {
          stepAccum = 0;
          playFootstepSound('stone');
        }
        const sw = Math.sin(stride) * 0.58;
        trainer.leftLeg.rotation.x = sw;
        trainer.rightLeg.rotation.x = -sw;
        trainer.leftArm.rotation.x = -sw * 0.75;
        trainer.rightArm.rotation.x = sw * 0.75;
        trainer.bodyPivot.position.y = Math.abs(Math.sin(stride)) * 0.08;
      } else {
        trainer.leftLeg.rotation.x = THREE.MathUtils.damp(trainer.leftLeg.rotation.x, 0, 10, delta);
        trainer.rightLeg.rotation.x = THREE.MathUtils.damp(trainer.rightLeg.rotation.x, 0, 10, delta);
        trainer.leftArm.rotation.x = THREE.MathUtils.damp(trainer.leftArm.rotation.x, 0, 10, delta);
        trainer.rightArm.rotation.x = THREE.MathUtils.damp(trainer.rightArm.rotation.x, 0, 10, delta);
        trainer.bodyPivot.position.y = Math.sin(elapsed * 2.8) * 0.02;
      }

      // Partner Pokémon follows slightly beside/behind Trainer inside the room
      const desiredPx = tx + 1.15;
      const desiredPz = Math.min(4.2, tz + 0.65);
      const pdx = desiredPx - px;
      const pdz = desiredPz - pz;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist > 0.08) {
        px += pdx * Math.min(1, delta * 5.2);
        pz += pdz * Math.min(1, delta * 5.2);
        pYaw = Math.atan2(pdx, pdz);
      } else {
        pYaw = tYaw;
      }
      const pMovingNow = pDist > 0.15;
      if (pMovingNow !== lastPartnerMoving) {
        lastPartnerMoving = pMovingNow;
        partnerGlb?.playAction(pMovingNow ? 'walk' : 'idle');
      }
      partnerAnchor.position.set(px, pMovingNow ? Math.abs(Math.sin(stride + 0.8)) * 0.1 : 0, pz);
      partnerAnchor.rotation.y = pYaw;
      partnerGlb?.update(delta);

      // Animate Staff NPC & Chansey 3D & Bio-Healing Machine PokéBalls!
      if (staffRig) {
        staffRig.bodyPivot.position.y = Math.sin(elapsed * 2.5) * 0.025;
        staffRig.armR.rotation.z =
          phase === 'healing_anim' || phase === 'at_counter'
            ? -2.35 + Math.sin(elapsed * 8.5) * 0.28
            : THREE.MathUtils.damp(staffRig.armR.rotation.z, 0, 6, delta);
      }
      chanseyGlb?.update(delta);

      const healingGlowNow = phase === 'healing_anim' || isHealingRef.current;
      healGlowLight.intensity = healingGlowNow ? 2.6 + Math.sin(elapsed * 10) * 1.2 : 0;
      for (let i = 0; i < healBalls.length; i++) {
        const bm = healBalls[i];
        const mat = bm.material as THREE.MeshStandardMaterial;
        if (healingGlowNow) {
          const pulse = Math.max(0, Math.sin(elapsed * 9 - i * 0.7));
          mat.emissiveIntensity = 0.35 + pulse * 1.65;
          bm.scale.setScalar(1 + pulse * 0.16);
        } else {
          mat.emissiveIntensity = 0.15;
          bm.scale.setScalar(1);
        }
      }
      for (let r = 0; r < healHaloRings.length; r++) {
        const ring = healHaloRings[r];
        ring.visible = healingGlowNow;
        if (healingGlowNow) {
          const cycle = (elapsed * 0.9 + r * 0.5) % 1;
          ring.position.y = 1.45 + cycle * 1.4;
          ring.scale.setScalar(0.85 + cycle * 0.65);
          ring.rotation.z = elapsed * 2.5;
        }
      }

      // Gentle breathing camera tracking Trainer slightly
      camera.position.x = THREE.MathUtils.damp(camera.position.x, tx * 0.35, 4, delta);
      camera.lookAt(tx * 0.25, 0.85, -0.6);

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
      disposed = true;
      cancelAnimationFrame(frameId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      domCanvas.removeEventListener('click', onClick);
      if (partnerGlb) {
        partnerAnchor.remove(partnerGlb.wrapper);
        partnerGlb.dispose();
      }
      if (chanseyGlb) {
        chanseyAnchor.remove(chanseyGlb.wrapper);
        chanseyGlb.dispose();
      }
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else if (mat) mat.dispose();
      });
      floorTex.dispose();
      renderer.dispose();
    };
  }, [kind, partyCount, playerPokemonId, playerIsShiny]);

  return (
    <div className="absolute inset-0 w-full h-full z-10 overflow-hidden select-none">
      <div
        ref={mountRef}
        className="w-full h-full pointer-events-auto cursor-pointer"
        title="Clique no balcão, PC, prateleiras ou tapete de saída · WASD para andar dentro do prédio"
      />

      {/* Top-Left Interior Location Badge */}
      <div className="absolute top-12 sm:top-3.5 left-3 z-25 pointer-events-none">
        <div
          className={`hud-glass-panel border rounded-xl px-3 py-1.5 shadow-xl ${
            kind === 'pokecenter' ? 'border-rose-500/60' : 'border-sky-500/60'
          }`}
        >
          <div className="text-[10px] font-mono uppercase tracking-wider font-extrabold text-amber-300">
            {kind === 'pokecenter' ? '🏥 Interior • Centro Pokémon' : '🛒 Interior • Loja PokéMart'}
          </div>
          <div className="text-xs font-black text-white">
            {cityHub || routeName}
          </div>
        </div>
      </div>

      {/* Bottom Interactive Interior Bar */}
      <div className="absolute bottom-11 left-1/2 -translate-x-1/2 z-25 w-[94%] max-w-2xl pointer-events-auto">
        <div
          className={`hud-glass-panel border rounded-2xl px-3.5 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.85)] flex flex-wrap items-center justify-between gap-2 ${
            kind === 'pokecenter' ? 'border-rose-400/60' : 'border-sky-400/60'
          }`}
        >
          <span className="text-[11px] sm:text-xs font-bold text-zinc-100 flex-1 min-w-[200px]">
            {bannerText}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {kind === 'pokecenter' ? (
              <>
                <button
                  onClick={() => {
                    playHealSound(partyCount || 3);
                    setHealActiveVisual(true);
                    onStartHeal();
                  }}
                  disabled={healActiveVisual}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] sm:text-xs font-extrabold cursor-pointer transition active:scale-95 disabled:opacity-50"
                >
                  💗 Curar Equipe
                </button>
                <button
                  onClick={() => {
                    playDialogueBlipSound();
                    onOpenPartyPc();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-sky-600/35 hover:bg-sky-600/55 border border-sky-400/70 text-sky-100 text-[10px] sm:text-xs font-extrabold cursor-pointer transition active:scale-95"
                >
                  💻 PC do Bill
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  playDialogueBlipSound();
                  onOpenShop();
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] sm:text-xs font-extrabold cursor-pointer transition active:scale-95"
              >
                🛒 Abrir Catálogo PokéMart
              </button>
            )}
            <button
              onClick={() => {
                playDoorSlideSound();
                onExitToOverworld();
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-600/35 hover:bg-emerald-600/55 border border-emerald-400/70 text-emerald-100 text-[10px] sm:text-xs font-extrabold cursor-pointer transition active:scale-95"
            >
              🚪 Sair p/ Kanto
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
