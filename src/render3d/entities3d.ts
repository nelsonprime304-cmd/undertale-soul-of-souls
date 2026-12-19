import * as THREE from 'three';
import type {
  FriskState,
  RouteAlignment,
  SoulState,
  StructureState,
  StructureType,
  UnitKind,
  UnitState,
} from '../core/types.ts';
import { RUINS_PALETTE } from '../core/constants.ts';

// ---------------------------------------------------------------------------
// Shared Procedural Geometries & Crisp Textures
// ---------------------------------------------------------------------------

let sharedHeartGeo: THREE.ExtrudeGeometry | null = null;
let sharedMiniHeartGeo: THREE.ExtrudeGeometry | null = null;
let sharedFriskFaceTex: THREE.CanvasTexture | null = null;
let sharedFriskSweaterTex: THREE.CanvasTexture | null = null;
let sharedTorielRobeTex: THREE.CanvasTexture | null = null;
let sharedFloweyFaceTex: THREE.CanvasTexture | null = null;
let sharedContactShadowTex: THREE.CanvasTexture | null = null;
let sharedSoulHaloTex: THREE.CanvasTexture | null = null;

function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 3, half, half, half);
  grad.addColorStop(0, 'rgba(6, 2, 12, 0.84)');
  grad.addColorStop(0.45, 'rgba(8, 3, 16, 0.56)');
  grad.addColorStop(0.78, 'rgba(10, 4, 18, 0.18)');
  grad.addColorStop(1, 'rgba(10, 4, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedContactShadowTex = tex;
  return tex;
}

function getSoulHaloTexture(): THREE.CanvasTexture {
  if (sharedSoulHaloTex) return sharedSoulHaloTex;
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, 'rgba(255, 110, 130, 0.92)');
  grad.addColorStop(0.28, 'rgba(255, 24, 58, 0.62)');
  grad.addColorStop(0.62, 'rgba(176, 0, 28, 0.24)');
  grad.addColorStop(1, 'rgba(120, 0, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedSoulHaloTex = tex;
  return tex;
}

/** Crisp beveled 3D Heart (tip pointing down in -Y, cleft in +Y) */
export function getSharedHeartGeometry(): THREE.ExtrudeGeometry {
  if (sharedHeartGeo) return sharedHeartGeo;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.46);
  shape.bezierCurveTo(-0.08, -0.34, -0.52, -0.02, -0.48, 0.22);
  shape.bezierCurveTo(-0.45, 0.44, -0.18, 0.52, 0, 0.26);
  shape.bezierCurveTo(0.18, 0.52, 0.45, 0.44, 0.48, 0.22);
  shape.bezierCurveTo(0.52, -0.02, 0.08, -0.34, 0, -0.46);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.center();
  sharedHeartGeo = geo;
  return geo;
}

function getSharedMiniHeartGeometry(): THREE.ExtrudeGeometry {
  if (sharedMiniHeartGeo) return sharedMiniHeartGeo;
  const geo = getSharedHeartGeometry().clone();
  geo.scale(0.26, 0.26, 0.26);
  sharedMiniHeartGeo = geo;
  return geo;
}

function makePixelTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function getFriskFaceTexture(): THREE.CanvasTexture {
  if (sharedFriskFaceTex) return sharedFriskFaceTex;
  sharedFriskFaceTex = makePixelTex(32, 32, (ctx) => {
    // Warm ochre Undertale skin
    ctx.fillStyle = '#f2c863';
    ctx.fillRect(0, 0, 32, 32);
    // Hair fringe across forehead
    ctx.fillStyle = '#47281a';
    ctx.fillRect(0, 0, 32, 9);
    ctx.fillRect(0, 9, 4, 8);
    ctx.fillRect(28, 9, 4, 8);
    ctx.fillRect(10, 9, 5, 3);
    ctx.fillRect(20, 9, 4, 2);
    // Iconic calm neutral horizontal eyes (- _ -)
    ctx.fillStyle = '#24140d';
    ctx.fillRect(7, 17, 6, 2);
    ctx.fillRect(19, 17, 6, 2);
    // Subtle neutral mouth
    ctx.fillRect(13, 23, 6, 2);
    // Faint warm cheek warmth
    ctx.fillStyle = '#e5a356';
    ctx.fillRect(6, 20, 3, 2);
    ctx.fillRect(23, 20, 3, 2);
  });
  return sharedFriskFaceTex;
}

function getFriskSweaterTexture(): THREE.CanvasTexture {
  if (sharedFriskSweaterTex) return sharedFriskSweaterTex;
  sharedFriskSweaterTex = makePixelTex(32, 32, (ctx) => {
    // Classic cobalt-blue sweater
    ctx.fillStyle = '#2e57cc';
    ctx.fillRect(0, 0, 32, 32);
    // Two vivid magenta horizontal stripes
    ctx.fillStyle = '#d93ea3';
    ctx.fillRect(0, 9, 32, 5);
    ctx.fillRect(0, 19, 32, 5);
    // Subtle woven shading
    ctx.fillStyle = '#2345a6';
    ctx.fillRect(0, 29, 32, 3);
  });
  return sharedFriskSweaterTex;
}

function getTorielRobeTexture(): THREE.CanvasTexture {
  if (sharedTorielRobeTex) return sharedTorielRobeTex;
  sharedTorielRobeTex = makePixelTex(64, 64, (ctx) => {
    // Deep regal Ruins purple robe
    ctx.fillStyle = '#4f286e';
    ctx.fillRect(0, 0, 64, 64);
    // Soft vertical robe folds
    ctx.fillStyle = '#3f1e59';
    ctx.fillRect(8, 0, 5, 64);
    ctx.fillRect(51, 0, 5, 64);
    // White Delta Rune emblem on chest
    ctx.fillStyle = '#f8f2ff';
    ctx.beginPath();
    ctx.arc(32, 20, 5, 0, Math.PI * 2);
    ctx.fill();
    // Wings
    ctx.beginPath();
    ctx.moveTo(26, 20);
    ctx.lineTo(15, 13);
    ctx.lineTo(18, 23);
    ctx.lineTo(26, 24);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(38, 20);
    ctx.lineTo(49, 13);
    ctx.lineTo(46, 23);
    ctx.lineTo(38, 24);
    ctx.closePath();
    ctx.fill();
    // Three triangles
    ctx.fillRect(21, 29, 22, 2);
    ctx.beginPath();
    ctx.moveTo(23, 34);
    ctx.lineTo(18, 44);
    ctx.lineTo(28, 44);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(28, 34);
    ctx.lineTo(36, 34);
    ctx.lineTo(32, 44);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(41, 34);
    ctx.lineTo(36, 44);
    ctx.lineTo(46, 44);
    ctx.closePath();
    ctx.fill();
  });
  return sharedTorielRobeTex;
}

function getFloweyFaceTexture(): THREE.CanvasTexture {
  if (sharedFloweyFaceTex) return sharedFloweyFaceTex;
  sharedFloweyFaceTex = makePixelTex(48, 48, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 48, 48);
    // Mischievous dark oval eyes
    ctx.fillStyle = '#140b18';
    ctx.fillRect(14, 13, 5, 11);
    ctx.fillRect(29, 13, 5, 11);
    // Wide mischievous grin
    ctx.strokeStyle = '#140b18';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(24, 24, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // Cheek highlights
    ctx.fillStyle = '#ff9cb0';
    ctx.fillRect(8, 24, 4, 3);
    ctx.fillRect(36, 24, 4, 3);
  });
  return sharedFloweyFaceTex;
}

function tagUnit(obj: THREE.Object3D, unitId: string): void {
  obj.userData.unitId = unitId;
  obj.traverse((child) => {
    child.userData.unitId = unitId;
  });
}

// ---------------------------------------------------------------------------
// 1. FRISK & THE "ALMA DE LAS ALMAS" (Rojita con rojo encima y alrededor)
// ---------------------------------------------------------------------------

export interface FriskRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  weaponStick: THREE.Object3D;
  weaponKnife: THREE.Object3D;
  weaponCrimson: THREE.Object3D;
  ribbonArmor: THREE.Object3D;
  mantleArmor: THREE.Object3D;
  soulGroup: THREE.Group;
  soulCoreMat: THREE.MeshStandardMaterial;
  soulOverlay1: THREE.Mesh;
  soulOverlay1Mat: THREE.MeshStandardMaterial;
  soulOverlay2: THREE.Mesh;
  soulOverlay2Mat: THREE.MeshBasicMaterial;
  soulHaloSprite: THREE.Sprite;
  orbitRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseRadius: number; tiltX: number; tiltZ: number; speed: number }>;
  shardClusters: Array<{ group: THREE.Group; minLayer: number; speed: number; radius: number; mats: THREE.MeshStandardMaterial[] }>;
  dashAfterimages: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; pos: THREE.Vector3; life: number }>;
  soulTrailMotes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; vel: THREE.Vector3; life: number; maxLife: number }>;
  lastDashSpawn: number;
  lastTrailSpawn: number;
}

export function createFriskRig(): FriskRig {
  const group = new THREE.Group();
  group.name = 'FriskRig';

  // Soft feathered radial contact shadow disc directly beneath Frisk
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 1.48),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  group.add(contactShadow);

  // Subtle crimson determination foot-ring
  const footAura = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.69, 28),
    new THREE.MeshBasicMaterial({
      color: 0xff2b4e,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  footAura.rotation.x = -Math.PI / 2;
  footAura.position.y = 0.04;
  group.add(footAura);

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const hairMat = new THREE.MeshStandardMaterial({ color: 0x47281a, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2c863, roughness: 0.68 });
  const faceMat = new THREE.MeshStandardMaterial({ map: getFriskFaceTexture(), roughness: 0.68 });
  const sweaterMat = new THREE.MeshStandardMaterial({ map: getFriskSweaterTexture(), roughness: 0.78 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2e57cc, roughness: 0.78 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xd93ea3, roughness: 0.75 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x1e2545, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2218, roughness: 0.82 });

  // Legs (pivot at hip)
  const makeLeg = (sx: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.44, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.2), shortsMat);
    upper.position.y = -0.12;
    upper.castShadow = true;
    leg.add(upper);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.22, 0.26), bootMat);
    boot.position.set(0, -0.33, 0.03);
    boot.castShadow = true;
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso (iconic cobalt-blue sweater with two vivid magenta stripes!)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.34), sweaterMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Arms (pivot at shoulder)
  const makeArm = (sx: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(sx, 0.94, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), sleeveMat);
    sleeve.position.y = -0.16;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.17), cuffMat);
    cuff.position.y = -0.27;
    arm.add(cuff);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), skinMat);
    hand.position.y = -0.36;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-0.36);
  const rightArm = makeArm(0.36);
  bodyGroup.add(leftArm, rightArm);

  // Equipped weapon props attached to right hand
  const weaponStick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.035, 0.65, 6),
    new THREE.MeshStandardMaterial({ color: 0x6e4a63, roughness: 0.85 })
  );
  weaponStick.position.set(0, -0.38, 0.26);
  weaponStick.rotation.x = Math.PI / 2 - 0.35;
  rightArm.add(weaponStick);

  const weaponKnife = new THREE.Group();
  weaponKnife.position.set(0, -0.36, 0.22);
  weaponKnife.rotation.x = Math.PI / 2 - 0.2;
  const kBlade = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.48, 4),
    new THREE.MeshStandardMaterial({
      color: 0xade8ff,
      emissive: 0x52c4ff,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    })
  );
  kBlade.scale.set(1, 1, 0.25);
  kBlade.position.y = 0.24;
  weaponKnife.add(kBlade);
  weaponKnife.visible = false;
  rightArm.add(weaponKnife);

  const weaponCrimson = new THREE.Group();
  weaponCrimson.position.set(0, -0.36, 0.28);
  weaponCrimson.rotation.x = Math.PI / 2 - 0.15;
  const cBlade = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.82, 4),
    new THREE.MeshStandardMaterial({
      color: 0xff2e55,
      emissive: 0xff0a2e,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    })
  );
  cBlade.scale.set(1, 1, 0.22);
  cBlade.position.y = 0.42;
  weaponCrimson.add(cBlade);
  weaponCrimson.visible = false;
  rightArm.add(weaponCrimson);

  // Head + Bob Hair
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.24;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.46, 0.44),
    [skinMat, skinMat, hairMat, skinMat, faceMat, hairMat]
  );
  head.castShadow = true;
  headGroup.add(head);

  // Sculpted dark brown bob hair cap & side locks
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.5), hairMat);
  hairTop.position.set(0, 0.21, -0.02);
  hairTop.castShadow = true;
  headGroup.add(hairTop);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.14), hairMat);
  hairBack.position.set(0, -0.01, -0.22);
  hairBack.castShadow = true;
  headGroup.add(hairBack);

  for (const sx of [-0.26, 0.26]) {
    const sideBob = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.34), hairMat);
    sideBob.position.set(sx, -0.03, -0.04);
    sideBob.castShadow = true;
    headGroup.add(sideBob);
  }

  // Armor prop 1: Faded Ribbon bow on hair
  const ribbonArmor = new THREE.Group();
  ribbonArmor.position.set(0.22, 0.28, 0.12);
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0xff8ab8,
    emissive: 0xc93b76,
    emissiveIntensity: 0.4,
  });
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.03, 6, 10), ribMat);
    loop.position.x = s * 0.08;
    ribbonArmor.add(loop);
  }
  ribbonArmor.visible = false;
  headGroup.add(ribbonArmor);

  bodyGroup.add(headGroup);

  // Armor prop 2: Crimson Resonance Mantle (flowing translucent crimson scarf/cape)
  const mantleArmor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.48, 0.62, 10, 1, true, Math.PI * 0.65, Math.PI * 0.7),
    new THREE.MeshBasicMaterial({
      color: 0xff2b55,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  mantleArmor.position.set(0, 0.72, -0.08);
  mantleArmor.visible = false;
  bodyGroup.add(mantleArmor);

  // =========================================================================
  // CENTERPIECE: EL ALMA DE LAS ALMAS ("Rojita con rojo encima y alrededor")
  // =========================================================================
  const soulGroup = new THREE.Group();
  soulGroup.name = 'AlmaDeLasAlmas';
  soulGroup.position.set(0, 2.38, -0.34);
  group.add(soulGroup);

  const heartGeo = getSharedHeartGeometry();
  const miniHeartGeo = getSharedMiniHeartGeometry();

  // 1) Inner bright scarlet heart (#ff2244) — bold sculptural centerpiece
  const soulCoreMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xff1638,
    emissiveIntensity: 1.85,
    roughness: 0.14,
    metalness: 0.12,
  });
  const soulCore = new THREE.Mesh(heartGeo, soulCoreMat);
  soulCore.scale.setScalar(0.78);
  soulGroup.add(soulCore);

  // 2) Slightly larger translucent deeper crimson heart layered DIRECTLY OVER IT ("rojo encima")
  const soulOverlay1Mat = new THREE.MeshStandardMaterial({
    color: 0xb5001d,
    emissive: 0xff0028,
    emissiveIntensity: 1.25,
    transparent: true,
    opacity: 0.5,
    roughness: 0.1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const soulOverlay1 = new THREE.Mesh(heartGeo, soulOverlay1Mat);
  soulOverlay1.scale.setScalar(1.08);
  soulGroup.add(soulOverlay1);

  // 2b) Second ethereal crimson halo-heart shell wrapping over that
  const soulOverlay2Mat = new THREE.MeshBasicMaterial({
    color: 0xd90024,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const soulOverlay2 = new THREE.Mesh(heartGeo, soulOverlay2Mat);
  soulOverlay2.scale.setScalar(1.38);
  soulGroup.add(soulOverlay2);

  // 2c) Painterly glowing scarlet-crimson bloom sprite radiating from the heart core
  const soulHaloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getSoulHaloTexture(),
      color: 0xff2448,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  soulHaloSprite.scale.set(2.1, 2.1, 1);
  soulGroup.add(soulHaloSprite);

  // 3) Dynamic orbiting crimson rings ("y alrededor") — thicker sculptural rings readable from 3D camera
  const ringConfigs = [
    { r: 0.64, tube: 0.032, tiltX: 0.62, tiltZ: 0.25, speed: 1.45, color: 0xff264a },
    { r: 0.86, tube: 0.026, tiltX: -0.78, tiltZ: 0.52, speed: -1.15, color: 0xc90022 },
    { r: 1.08, tube: 0.022, tiltX: 0.28, tiltZ: -0.82, speed: 0.88, color: 0xff4d6d },
  ];
  const orbitRings = ringConfigs.map((cfg) => {
    const mat = new THREE.MeshBasicMaterial({
      color: cfg.color,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.tube, 8, 40), mat);
    mesh.rotation.set(cfg.tiltX, 0, cfg.tiltZ);
    soulGroup.add(mesh);
    return {
      mesh,
      mat,
      baseRadius: cfg.r,
      tiltX: cfg.tiltX,
      tiltZ: cfg.tiltZ,
      speed: cfg.speed,
    };
  });

  // 4) Orbiting miniature crimson soul-shards & micro-hearts for layers 2..7
  const shardClusters: FriskRig['shardClusters'] = [];
  const clusterSpecs = [
    { minLayer: 2, count: 4, radius: 0.72, speed: 1.7, useHeart: true, tilt: 0.25 },
    { minLayer: 3, count: 5, radius: 0.92, speed: -1.35, useHeart: false, tilt: -0.45 },
    { minLayer: 4, count: 6, radius: 1.1, speed: 1.1, useHeart: true, tilt: 0.65 },
    { minLayer: 5, count: 6, radius: 1.24, speed: -1.65, useHeart: false, tilt: -0.75 },
    { minLayer: 6, count: 8, radius: 1.38, speed: 2.0, useHeart: true, tilt: 0.4 },
    { minLayer: 7, count: 10, radius: 1.54, speed: -2.35, useHeart: false, tilt: -0.2 },
  ];

  const shardGeo = new THREE.OctahedronGeometry(0.095, 0);
  for (const spec of clusterSpecs) {
    const cGroup = new THREE.Group();
    cGroup.rotation.x = spec.tilt;
    const mats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < spec.count; i++) {
      const a = (i / spec.count) * Math.PI * 2;
      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xff2446 : 0xb8001f,
        emissive: 0xff1136,
        emissiveIntensity: 1.45,
        roughness: 0.18,
      });
      mats.push(mat);
      const piece = new THREE.Mesh(spec.useHeart ? miniHeartGeo : shardGeo, mat);
      piece.position.set(Math.cos(a) * spec.radius, Math.sin(a * 2) * 0.14, Math.sin(a) * spec.radius);
      if (!spec.useHeart) piece.scale.set(0.8, 1.6, 0.8);
      cGroup.add(piece);
    }
    soulGroup.add(cGroup);
    shardClusters.push({
      group: cGroup,
      minLayer: spec.minLayer,
      speed: spec.speed,
      radius: spec.radius,
      mats,
    });
  }

  // Dash crimson afterimages (world-space ghosts)
  const dashAfterimages: FriskRig['dashAfterimages'] = [];
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff1e3c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.78, 4, 8), mat);
    ghost.visible = false;
    dashAfterimages.push({ mesh: ghost, mat, pos: new THREE.Vector3(), life: 0 });
  }

  // Delicate glowing crimson soul-mote / ribbon trail behind Frisk while walking & dashing
  const soulTrailMotes: FriskRig['soulTrailMotes'] = [];
  const trailGeo = new THREE.OctahedronGeometry(0.075, 0);
  for (let i = 0; i < 20; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xff264a : 0xff6e8a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mote = new THREE.Mesh(trailGeo, mat);
    mote.visible = false;
    soulTrailMotes.push({
      mesh: mote,
      mat,
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 0.7,
    });
  }

  return {
    group,
    bodyGroup,
    contactShadow,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponStick,
    weaponKnife,
    weaponCrimson,
    ribbonArmor,
    mantleArmor,
    soulGroup,
    soulCoreMat,
    soulOverlay1,
    soulOverlay1Mat,
    soulOverlay2,
    soulOverlay2Mat,
    soulHaloSprite,
    orbitRings,
    shardClusters,
    dashAfterimages,
    soulTrailMotes,
    lastDashSpawn: 0,
    lastTrailSpawn: 0,
  };
}

export function updateFriskRig(
  rig: FriskRig,
  frisk: FriskState,
  soul: SoulState,
  time: number,
  dt: number,
  sceneRoot?: THREE.Object3D
): void {
  // Position & smooth facing
  rig.group.position.set(frisk.pos.x, frisk.pos.y, frisk.pos.z);
  rig.bodyGroup.rotation.y = frisk.facing;

  // Walk bob & limb swing
  const speedSq = frisk.vel.x * frisk.vel.x + frisk.vel.z * frisk.vel.z;
  const moving = speedSq > 0.08;
  const swing = moving ? Math.sin(frisk.walkCycle * 1.15) * 0.62 : 0;
  const bob = moving ? Math.abs(Math.sin(frisk.walkCycle * 1.15)) * 0.09 : Math.sin(time * 2.5) * 0.025;

  rig.bodyGroup.position.y = bob;
  // Subtle contact shadow breathing with walk step height
  const shadowScale = 1 - Math.max(0, bob) * 0.55;
  rig.contactShadow.scale.setScalar(shadowScale);
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = -swing * 0.8;

  // Attack swing animation
  if (frisk.attackAnimTimer > 0) {
    const atkPhase = Math.sin(Math.min(1, frisk.attackAnimTimer * 5) * Math.PI);
    rig.rightArm.rotation.x = -1.65 * atkPhase;
    rig.rightArm.rotation.z = -0.35 * atkPhase;
  } else {
    rig.rightArm.rotation.x = swing * 0.8;
    rig.rightArm.rotation.z = 0;
  }

  // Invulnerability brief flicker
  if (frisk.invulnTimer > 0) {
    rig.bodyGroup.visible = Math.floor(time * 22) % 2 === 0;
  } else {
    rig.bodyGroup.visible = true;
  }

  // Equipped weapon & armor visuals
  rig.weaponStick.visible = soul.weaponId === 'stick';
  rig.weaponKnife.visible = soul.weaponId === 'toy_knife';
  rig.weaponCrimson.visible = soul.weaponId === 'crimson_edge';
  rig.ribbonArmor.visible = soul.armorId === 'faded_ribbon';
  rig.mantleArmor.visible = soul.armorId === 'crimson_mantle';

  // Dash crimson afterimages & delicate glowing crimson Soul ribbon trail on walk/dash
  if (sceneRoot) {
    for (const ghost of rig.dashAfterimages) {
      if (!ghost.mesh.parent) sceneRoot.add(ghost.mesh);
      if (ghost.life > 0) {
        ghost.life = Math.max(0, ghost.life - dt * 3.6);
        ghost.mat.opacity = ghost.life * 0.58;
        ghost.mesh.scale.setScalar(0.85 + (1 - ghost.life) * 0.4);
        ghost.mesh.visible = ghost.life > 0.01;
      } else {
        ghost.mesh.visible = false;
      }
    }
    if (frisk.dashingTimer > 0 && time - rig.lastDashSpawn > 0.04) {
      rig.lastDashSpawn = time;
      const slot = rig.dashAfterimages.find((g) => g.life <= 0.02) ?? rig.dashAfterimages[0];
      slot.pos.set(frisk.pos.x, frisk.pos.y + 0.82, frisk.pos.z);
      slot.mesh.position.copy(slot.pos);
      slot.life = 1.0;
      slot.mesh.visible = true;
    }

    // Update & spawn delicate crimson Soul motes trailing Frisk
    for (const mote of rig.soulTrailMotes) {
      if (!mote.mesh.parent) sceneRoot.add(mote.mesh);
      if (mote.life > 0) {
        mote.life = Math.max(0, mote.life - dt);
        const ratio = mote.life / mote.maxLife;
        mote.mesh.position.addScaledVector(mote.vel, dt);
        mote.mesh.rotation.y += dt * 4.2;
        mote.mesh.rotation.x += dt * 2.8;
        mote.mesh.scale.setScalar(0.45 + ratio * 0.95);
        mote.mat.opacity = ratio * 0.78;
        mote.mesh.visible = ratio > 0.02;
      } else {
        mote.mesh.visible = false;
      }
    }

    const trailInterval = frisk.dashingTimer > 0 ? 0.022 : moving ? 0.075 : 0.24;
    if (time - rig.lastTrailSpawn >= trailInterval) {
      rig.lastTrailSpawn = time;
      const slot = rig.soulTrailMotes.find((m) => m.life <= 0.02);
      if (slot) {
        const backX = -Math.sin(frisk.facing) * 0.42;
        const backZ = -Math.cos(frisk.facing) * 0.42;
        slot.mesh.position.set(
          frisk.pos.x + backX + (Math.random() - 0.5) * 0.34,
          frisk.pos.y + (frisk.dashingTimer > 0 ? 1.55 : 2.15) + (Math.random() - 0.5) * 0.35,
          frisk.pos.z + backZ + (Math.random() - 0.5) * 0.34
        );
        slot.vel.set(
          (Math.random() - 0.5) * 0.45 - frisk.vel.x * 0.08,
          0.35 + Math.random() * 0.45,
          (Math.random() - 0.5) * 0.45 - frisk.vel.z * 0.08
        );
        slot.maxLife = frisk.dashingTimer > 0 ? 0.55 : 0.78;
        slot.life = slot.maxLife;
        slot.mat.color.setHex(
          soul.route === 'pacifist' && Math.random() > 0.65
            ? 0xffcf9e
            : soul.route === 'genocide'
              ? 0xd9001e
              : 0xff284d
        );
        slot.mesh.visible = true;
      }
    }
  }

  // =========================================================================
  // ANIMATE THE ALMA DE LAS ALMAS
  // =========================================================================
  const surgeBoost = soul.recentSurgeTimer > 0 ? Math.min(1, soul.recentSurgeTimer / 2.0) : 0;
  const awakeBoost = soul.awakeningTimer > 0 ? 1 : 0;
  const powerScale =
    1.04 +
    Math.min(0.68, (soul.tier - 1) * 0.085 + soul.minuteTicks * 0.042) +
    surgeBoost * 0.36 +
    awakeBoost * 0.24;
  const spinFactor =
    1.0 +
    (soul.tier - 1) * 0.16 +
    soul.minuteTicks * 0.1 +
    surgeBoost * 2.2 +
    awakeBoost * 1.4;

  // Hover gracefully above & slightly behind Frisk relative to facing
  const backX = -Math.sin(frisk.facing) * 0.38;
  const backZ = -Math.cos(frisk.facing) * 0.38;
  const heartbeat = 1 + Math.pow(Math.max(0, Math.sin(time * (3.2 + surgeBoost * 3.0))), 6) * 0.15;
  rig.soulGroup.position.set(backX, 2.38 + Math.sin(time * 2.6) * 0.14, backZ);
  rig.soulGroup.scale.setScalar(powerScale);

  // Inner bright scarlet heart + layered crimson shells ("rojita con rojo encima")
  rig.soulGroup.children[0].rotation.y = Math.sin(time * 1.4) * 0.42;
  rig.soulGroup.children[0].scale.setScalar(0.78 * heartbeat);

  const shellPulse = 1 + Math.sin(time * 3.8 + 0.9) * 0.08 + surgeBoost * 0.16;
  rig.soulOverlay1.rotation.y = Math.sin(time * 1.4 - 0.3) * 0.45;
  rig.soulOverlay1.scale.setScalar(1.08 * shellPulse);
  rig.soulOverlay1Mat.opacity = Math.min(0.8, 0.48 + (soul.layers - 2) * 0.045 + surgeBoost * 0.24);

  rig.soulOverlay2.rotation.y = -Math.sin(time * 1.1) * 0.38;
  rig.soulOverlay2.scale.setScalar(1.38 + Math.sin(time * 2.4) * 0.09 + surgeBoost * 0.22);
  rig.soulOverlay2Mat.opacity = Math.min(0.55, 0.24 + (soul.layers - 2) * 0.035 + surgeBoost * 0.24);

  // Volumetric crimson core halo sprite breathing with heartbeat & tier
  const haloSize = (2.05 + Math.min(0.95, (soul.tier - 1) * 0.14) + surgeBoost * 1.1) * heartbeat;
  rig.soulHaloSprite.scale.set(haloSize, haloSize, 1);
  (rig.soulHaloSprite.material as THREE.SpriteMaterial).opacity = Math.min(
    0.92,
    0.58 + (soul.layers - 2) * 0.04 + surgeBoost * 0.28 + awakeBoost * 0.18
  );

  // Route-adaptive rim accents while preserving unmistakable crimson-on-red core
  let rimColor = 0xff4d6d;
  let ringColor = 0xff1f44;
  let coreEmissive = 0xff1436;
  if (soul.route === 'pacifist') {
    rimColor = 0xffcf9e; // warm rose-gold outer rim accent
    ringColor = 0xff5c8a;
    coreEmissive = 0xff294d;
  } else if (soul.route === 'genocide') {
    rimColor = 0xa80018; // jagged dark-scarlet flare
    ringColor = 0xff0822;
    coreEmissive = 0xd9001b;
  }
  rig.soulCoreMat.emissive.setHex(coreEmissive);
  rig.soulCoreMat.emissiveIntensity = 1.85 + surgeBoost * 1.5 + awakeBoost * 0.9;
  (rig.soulHaloSprite.material as THREE.SpriteMaterial).color.setHex(ringColor);

  // Orbiting crimson rings
  rig.orbitRings.forEach((ring, idx) => {
    const visible = idx === 0 || soul.layers >= idx + 2 || surgeBoost > 0.1;
    ring.mesh.visible = visible;
    if (!visible) return;
    ring.mesh.rotation.y = time * ring.speed * spinFactor;
    ring.mesh.rotation.x = ring.tiltX + Math.sin(time * 0.9 + idx) * 0.18;
    ring.mat.color.setHex(idx === 2 ? rimColor : ringColor);
    ring.mat.opacity = Math.min(0.96, 0.64 + surgeBoost * 0.32 + awakeBoost * 0.2);
  });

  // Orbiting crimson soul-shards & mini-hearts ("y alrededor") scaled to soul.layers (2..7)
  const effectiveLayers = Math.max(2, Math.min(7, soul.layers + (surgeBoost > 0.2 ? 1 : 0)));
  for (const cluster of rig.shardClusters) {
    const active = effectiveLayers >= cluster.minLayer;
    cluster.group.visible = active;
    if (!active) continue;
    cluster.group.rotation.y = time * cluster.speed * spinFactor;
    cluster.group.rotation.z = Math.sin(time * 0.8 + cluster.minLayer) * 0.22;
    const isOuter = cluster.minLayer >= effectiveLayers;
    for (let i = 0; i < cluster.mats.length; i++) {
      const m = cluster.mats[i];
      if (isOuter && i % 2 === 1) {
        m.color.setHex(rimColor);
        m.emissive.setHex(rimColor);
      } else {
        m.color.setHex(0xff2244);
        m.emissive.setHex(0xd90022);
      }
      m.emissiveIntensity = 1.35 + surgeBoost * 1.2 + awakeBoost * 0.65;
    }
  }
}

// ---------------------------------------------------------------------------
// 2. ALL 17 MONSTER / BOSS / AMALGAMATION UNIT RIGS
// ---------------------------------------------------------------------------

export interface UnitRig {
  group: THREE.Group;
  modelGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  factionRing: THREE.Mesh;
  factionRingMat: THREE.MeshBasicMaterial;
  bossOuterRing: THREE.Mesh | null;
  contagionGroup: THREE.Group;
  animatedParts: THREE.Object3D[];
  amalgamParts: Array<{ obj: THREE.Object3D; basePos: THREE.Vector3; baseScale: THREE.Vector3; phase: number }>;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseEmissives: Array<{ color: number; intensity: number }>;
  kind: UnitKind;
}

function isAmalgamKind(kind: UnitKind): boolean {
  return (
    kind === 'dummy_amalgam' ||
    kind === 'amalgam_froggit' ||
    kind === 'amalgam_ooze' ||
    kind === 'amalgam_stalker' ||
    kind === 'amalgam_colossus'
  );
}

/** Creates glossy white-gold-crimson dripping Viral Determination nodules attached to healthy monsters */
function createContagionOverlay(radius: number): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({
    color: RUINS_PALETTE.viralWhite,
    emissive: 0x6e3a4c,
    emissiveIntensity: 0.4,
    roughness: 0.18,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: RUINS_PALETTE.viralCrimson,
    emissive: 0xff1e46,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: RUINS_PALETTE.viralGold,
    emissive: 0xffb326,
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const mat = i % 3 === 0 ? whiteMat : i % 3 === 1 ? crimsonMat : goldMat;
    const drip = new THREE.Mesh(new THREE.SphereGeometry(0.14 + (i % 2) * 0.05, 7, 6), mat);
    drip.scale.set(0.85, 1.45, 0.85);
    drip.position.set(
      Math.cos(a) * radius * 0.52,
      0.45 + (i % 3) * 0.26,
      Math.sin(a) * radius * 0.52
    );
    g.add(drip);
  }
  g.visible = false;
  return g;
}

function addEyes(
  parent: THREE.Object3D,
  y: number,
  z: number,
  spread: number,
  size = 0.08,
  asymmetric = false
): void {
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x120917 });
  const left = new THREE.Mesh(new THREE.SphereGeometry(size, 7, 6), eyeMat);
  left.position.set(-spread, y, z);
  const right = new THREE.Mesh(new THREE.SphereGeometry(asymmetric ? size * 0.75 : size, 7, 6), eyeMat);
  right.position.set(spread, asymmetric ? y - 0.05 : y, z);
  if (asymmetric) {
    left.scale.set(1.5, 0.55, 0.6);
    right.scale.set(0.6, 1.5, 0.6);
  }
  parent.add(left, right);
}

export function createUnitRig(unit: UnitState): UnitRig {
  const group = new THREE.Group();
  group.name = `unit_${unit.id}_${unit.kind}`;

  const modelGroup = new THREE.Group();
  group.add(modelGroup);

  const animatedParts: THREE.Object3D[] = [];
  const amalgamParts: UnitRig['amalgamParts'] = [];

  // Ground diegetic faction ring
  const ringR = Math.max(0.58, unit.radius * 0.88);
  const factionRingMat = new THREE.MeshBasicMaterial({
    color: 0xffe394,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const factionRing = new THREE.Mesh(new THREE.RingGeometry(ringR * 0.8, ringR, 24), factionRingMat);
  factionRing.rotation.x = -Math.PI / 2;
  factionRing.position.y = 0.04;
  group.add(factionRing);

  // Extra radiant starlight outer ring for Bosses & key NPCs
  let bossOuterRing: THREE.Mesh | null = null;
  if (unit.isBoss || unit.faction === 'boss_neutral') {
    const outerMat = new THREE.MeshBasicMaterial({
      color: unit.faction === 'infected' ? 0xff4d79 : 0xffe484,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    bossOuterRing = new THREE.Mesh(new THREE.RingGeometry(ringR + 0.14, ringR + 0.28, 6), outerMat);
    bossOuterRing.rotation.x = -Math.PI / 2;
    bossOuterRing.position.y = 0.045;
    group.add(bossOuterRing);
  }

  // Soft feathered radial contact shadow disc so no monster ever looks floaty
  const shadowSize = Math.max(1.25, ringR * 2.15);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: unit.kind === 'napstablook' ? 0.52 : 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.024;
  group.add(contactShadow);

  // Build bespoke stylized 3D diorama model per UnitKind
  const registerAmalgam = (obj: THREE.Object3D, phase: number) => {
    amalgamParts.push({
      obj,
      basePos: obj.position.clone(),
      baseScale: obj.scale.clone(),
      phase,
    });
  };

  switch (unit.kind) {
    case 'froggit': {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf4eff7, roughness: 0.72 });
      const bellyMat = new THREE.MeshStandardMaterial({ color: 0xded3e8, roughness: 0.75 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), bodyMat);
      body.scale.set(1.15, 0.85, 1.0);
      body.position.y = 0.56;
      body.castShadow = true;
      modelGroup.add(body);

      // Iconic crouching frog legs
      for (const sx of [-0.46, 0.46]) {
        const leg = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), bellyMat);
        leg.scale.set(0.85, 0.7, 1.3);
        leg.position.set(sx, 0.24, 0.08);
        leg.castShadow = true;
        modelGroup.add(leg);
      }
      // Expressive top eye bumps
      for (const sx of [-0.22, 0.22]) {
        const bump = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), bodyMat);
        bump.position.set(sx, 0.96, 0.25);
        modelGroup.add(bump);
      }
      addEyes(modelGroup, 0.98, 0.39, 0.22, 0.07);
      // Iconic second tiny Undertale eyes on Froggit's chest!
      addEyes(modelGroup, 0.44, 0.54, 0.14, 0.045);
      break;
    }

    case 'whimsun': {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf0e4ff, roughness: 0.6 });
      const wingMat = new THREE.MeshStandardMaterial({
        color: 0xd9c2ff,
        emissive: 0x5c3d8f,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
      });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.34, 6, 10), bodyMat);
      body.position.y = 0.85;
      body.castShadow = true;
      modelGroup.add(body);

      addEyes(modelGroup, 0.94, 0.23, 0.09, 0.045);
      // Drooping moth wings
      for (const sx of [-1, 1]) {
        const wingPivot = new THREE.Group();
        wingPivot.position.set(sx * 0.2, 0.92, -0.05);
        const wing = new THREE.Mesh(new THREE.CircleGeometry(0.42, 8), wingMat);
        wing.scale.set(1.25, 0.75, 1);
        wing.position.set(sx * 0.32, -0.05, 0);
        wingPivot.add(wing);
        modelGroup.add(wingPivot);
        animatedParts.push(wingPivot);
      }
      break;
    }

    case 'moldsmal': {
      const jellyMat = new THREE.MeshStandardMaterial({
        color: 0xd7f0b8,
        emissive: 0x3b592c,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.86,
        roughness: 0.2,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), jellyMat);
      dome.position.y = 0.28;
      dome.castShadow = true;
      modelGroup.add(dome);
      // Scalloped jelly skirt
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), jellyMat);
        lobe.position.set(Math.cos(a) * 0.45, 0.2, Math.sin(a) * 0.45);
        modelGroup.add(lobe);
      }
      addEyes(modelGroup, 0.52, 0.56, 0.16, 0.05);
      break;
    }

    case 'vegetoid': {
      const turnipMat = new THREE.MeshStandardMaterial({ color: 0xf7ebd2, roughness: 0.65 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x4db85c, roughness: 0.7 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), turnipMat);
      body.scale.set(1.0, 1.12, 1.0);
      body.position.y = 0.62;
      body.castShadow = true;
      modelGroup.add(body);

      // Joyful leafy carrot-crown tuft on top!
      const crown = new THREE.Group();
      crown.position.y = 1.18;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 5), leafMat);
        leaf.position.set(Math.cos(a) * 0.16, 0.22, Math.sin(a) * 0.16);
        leaf.rotation.z = -Math.cos(a) * 0.45;
        leaf.rotation.x = Math.sin(a) * 0.45;
        crown.add(leaf);
      }
      modelGroup.add(crown);
      animatedParts.push(crown);
      addEyes(modelGroup, 0.72, 0.48, 0.16, 0.06);
      break;
    }

    case 'loox': {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdfb8d6, roughness: 0.65 });
      const hornMat = new THREE.MeshStandardMaterial({ color: 0x875c8f, roughness: 0.55 });
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.65, 6, 12), bodyMat);
      torso.position.y = 0.92;
      torso.castShadow = true;
      modelGroup.add(torso);

      // Sturdy legs
      for (const sx of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.45, 7), bodyMat);
        leg.position.set(sx, 0.22, 0);
        modelGroup.add(leg);
      }
      // Twin curved horns
      for (const sx of [-0.24, 0.24]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 6), hornMat);
        horn.position.set(sx, 1.54, 0);
        horn.rotation.z = -sx * 1.4;
        modelGroup.add(horn);
      }
      // Giant expressive single cyclops eye
      const sclera = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
      );
      sclera.scale.set(1.1, 0.95, 0.55);
      sclera.position.set(0, 1.05, 0.32);
      modelGroup.add(sclera);

      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x1a0b24 })
      );
      pupil.position.set(0, 1.05, 0.44);
      modelGroup.add(pupil);
      break;
    }

    case 'spider': {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b1c4f, roughness: 0.35, metalness: 0.12 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd968d9, emissive: 0x5c1869, emissiveIntensity: 0.35 });
      const abd = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), bodyMat);
      abd.scale.set(1.0, 0.85, 1.2);
      abd.position.set(0, 0.46, -0.18);
      abd.castShadow = true;
      modelGroup.add(abd);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), bodyMat);
      head.position.set(0, 0.48, 0.22);
      modelGroup.add(head);

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 6, 12), stripeMat);
      band.position.set(0, 0.48, -0.18);
      modelGroup.add(band);

      // 6 cute scuttling arachnid legs
      for (const sx of [-1, 1]) {
        for (let l = 0; l < 3; l++) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.65, 5), bodyMat);
          leg.position.set(sx * 0.42, 0.28, -0.18 + l * 0.24);
          leg.rotation.z = sx * 0.85;
          modelGroup.add(leg);
          animatedParts.push(leg);
        }
      }
      // 5 tiny shining magenta-white eyes
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffb3ff });
      for (let i = -2; i <= 2; i++) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
        e.position.set(i * 0.075, 0.54 + (Math.abs(i) === 1 ? 0.05 : 0), 0.44);
        modelGroup.add(e);
      }
      break;
    }

    case 'toriel_guard': {
      const cloakMat = new THREE.MeshStandardMaterial({ color: 0x592d78, roughness: 0.8 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xf0e6ff, roughness: 0.6 });
      const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.45, 10), cloakMat);
      cloak.position.y = 0.725;
      cloak.castShadow = true;
      modelGroup.add(cloak);

      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), cloakMat);
      hood.position.y = 1.48;
      hood.castShadow = true;
      modelGroup.add(hood);

      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.58), trimMat);
      sash.position.y = 0.92;
      modelGroup.add(sash);

      // Two floating golden fire-wisps at hands
      const wispMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
      for (const sx of [-0.58, 0.58]) {
        const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), wispMat);
        wisp.position.set(sx, 1.05, 0.22);
        modelGroup.add(wisp);
        animatedParts.push(wisp);
      }
      break;
    }

    case 'toriel': {
      // Tall regal goat-mother (~2.35u) with curved horns, drooping ears, deep purple Delta Rune robe & fire wisps!
      const furMat = new THREE.MeshStandardMaterial({ color: 0xf7f2fa, roughness: 0.68 });
      const robeMat = new THREE.MeshStandardMaterial({ map: getTorielRobeTexture(), roughness: 0.78 });
      const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xf4eef8, roughness: 0.72 });
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xe2d5cc, roughness: 0.5 });

      const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.66, 1.58, 12), robeMat);
      robe.position.y = 0.8;
      robe.rotation.y = Math.PI;
      robe.castShadow = true;
      robe.receiveShadow = true;
      modelGroup.add(robe);

      // Crisp 3D Delta Rune white emblem relief on Toriel's chest
      const chestCrest = new THREE.Group();
      chestCrest.position.set(0, 1.18, 0.43);
      const crestMat = new THREE.MeshBasicMaterial({ color: 0xf8f2ff });
      const crestOrb = new THREE.Mesh(new THREE.CircleGeometry(0.08, 10), crestMat);
      chestCrest.add(crestOrb);
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.02), crestMat);
        wing.position.set(sx * 0.13, 0.02, 0);
        wing.rotation.z = sx * 0.35;
        chestCrest.add(wing);
      }
      const crestTri = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.12, 3), crestMat);
      crestTri.rotation.z = Math.PI;
      crestTri.position.set(0, -0.14, 0);
      chestCrest.add(crestTri);
      modelGroup.add(chestCrest);

      // Wide flowing white robe sleeves
      for (const sx of [-0.46, 0.46]) {
        const sleeve = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.68, 8), sleeveMat);
        sleeve.position.set(sx, 1.24, 0.08);
        sleeve.rotation.z = sx > 0 ? 0.48 : -0.48;
        sleeve.castShadow = true;
        modelGroup.add(sleeve);
      }

      // Snout & gentle goat head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), furMat);
      head.scale.set(0.95, 1.0, 1.1);
      head.position.y = 1.88;
      head.castShadow = true;
      modelGroup.add(head);

      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.34), furMat);
      snout.position.set(0, 1.8, 0.28);
      modelGroup.add(snout);

      // Drooping soft white goat ears
      for (const sx of [-0.36, 0.36]) {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.48, 5, 8), furMat);
        ear.position.set(sx, 1.72, -0.02);
        ear.rotation.z = sx * 0.42;
        ear.castShadow = true;
        modelGroup.add(ear);
      }

      // Small curved ivory horns
      for (const sx of [-0.18, 0.18]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.32, 7), hornMat);
        horn.position.set(sx, 2.26, -0.04);
        horn.rotation.z = -sx * 1.1;
        horn.rotation.x = -0.25;
        modelGroup.add(horn);
      }

      addEyes(modelGroup, 1.94, 0.36, 0.14, 0.055);

      // Orbiting warm golden-orange fire wisps around Toriel's hands!
      const fireOrbit = new THREE.Group();
      fireOrbit.position.y = 1.32;
      const fireMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
      const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), fireMat);
        orb.position.set(Math.cos(a) * 0.85, Math.sin(a * 2) * 0.16, Math.sin(a) * 0.85);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), fireCoreMat);
        orb.add(core);
        fireOrbit.add(orb);
      }
      modelGroup.add(fireOrbit);
      animatedParts.push(fireOrbit);
      break;
    }

    case 'napstablook': {
      // Translucent floating pearlescent sheet-ghost with melancholic eyes & cute headphones!
      const ghostMat = new THREE.MeshStandardMaterial({
        color: 0xf4f7ff,
        emissive: 0x7398d9,
        emissiveIntensity: 0.38,
        transparent: true,
        opacity: 0.82,
        roughness: 0.25,
      });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.65, 8, 14), ghostMat);
      body.position.y = 1.18;
      modelGroup.add(body);

      // Wavy sheet hem lobes
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const hem = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), ghostMat);
        hem.position.set(Math.cos(a) * 0.34, 0.68 + (i % 2) * 0.06, Math.sin(a) * 0.34);
        modelGroup.add(hem);
      }

      // Melancholic dark oval eyes
      addEyes(modelGroup, 1.38, 0.4, 0.14, 0.065);

      // Cute over-ear music headphones!
      const hpBandMat = new THREE.MeshStandardMaterial({ color: 0x3b4866, roughness: 0.4 });
      const hpCupMat = new THREE.MeshStandardMaterial({
        color: 0x6ce0ff,
        emissive: 0x2692c9,
        emissiveIntensity: 0.5,
        roughness: 0.3,
      });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 7, 18, Math.PI), hpBandMat);
      band.position.y = 1.48;
      modelGroup.add(band);
      for (const sx of [-0.46, 0.46]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), hpCupMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sx, 1.45, 0);
        modelGroup.add(cup);
      }
      break;
    }

    case 'spider_envoy': {
      // Regal five-eyed purple spider-matron with lavender bustle dress & teacup/parasol motif
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xc29ae6, roughness: 0.55 });
      const dressMat = new THREE.MeshStandardMaterial({ color: 0x5c1f6e, roughness: 0.65 });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: 0xff66cc,
        emissive: 0x731954,
        emissiveIntensity: 0.35,
      });

      const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 10), dressMat);
      skirt.position.y = 0.62;
      skirt.castShadow = true;
      modelGroup.add(skirt);

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.52, 10), dressMat);
      torso.position.y = 1.32;
      modelGroup.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), skinMat);
      head.position.y = 1.78;
      head.castShadow = true;
      modelGroup.add(head);

      // Twin high buns with magenta bows
      for (const sx of [-0.28, 0.28]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), dressMat);
        bun.position.set(sx, 2.04, -0.04);
        modelGroup.add(bun);
        const bow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.08), ribbonMat);
        bow.position.set(sx, 2.08, 0.1);
        modelGroup.add(bow);
      }

      // 5 expressive eyes
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a0824 });
      for (let i = -2; i <= 2; i++) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeMat);
        e.position.set(i * 0.085, 1.78 + (Math.abs(i) === 1 ? 0.06 : 0), 0.3);
        modelGroup.add(e);
      }

      // Regal parasol held aloft
      const parasol = new THREE.Group();
      parasol.position.set(0.45, 1.55, 0.15);
      parasol.rotation.z = -0.25;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 6), ribbonMat);
      shaft.position.y = 0.55;
      parasol.add(shaft);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.3, 8), ribbonMat);
      canopy.position.y = 1.15;
      parasol.add(canopy);
      modelGroup.add(parasol);
      animatedParts.push(parasol);
      break;
    }

    case 'flowey_root':
    case 'flowey_sprout': {
      const isRoot = unit.kind === 'flowey_root';
      const s = isRoot ? 1.48 : 0.95;

      const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f8a3e, roughness: 0.65 });
      const thornMat = new THREE.MeshStandardMaterial({
        color: 0xb81938,
        emissive: 0x6b0b20,
        emissiveIntensity: isRoot ? 0.65 : 0.25,
      });
      const petalMat = new THREE.MeshStandardMaterial({
        color: 0xffd93b,
        emissive: 0xe69500,
        emissiveIntensity: 0.35,
        roughness: 0.45,
      });
      const faceMat = new THREE.MeshStandardMaterial({ map: getFloweyFaceTexture(), roughness: 0.5 });

      // Writhing thorny emerald/crimson tendrils at base
      const tendrilCount = isRoot ? 6 : 3;
      for (let i = 0; i < tendrilCount; i++) {
        const a = (i / tendrilCount) * Math.PI * 2;
        const vine = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06 * s, 0.12 * s, 0.95 * s, 6),
          i % 2 === 0 ? stemMat : thornMat
        );
        vine.position.set(Math.cos(a) * 0.42 * s, 0.34 * s, Math.sin(a) * 0.42 * s);
        vine.rotation.z = -Math.cos(a) * 0.72;
        vine.rotation.x = Math.sin(a) * 0.72;
        vine.castShadow = true;
        modelGroup.add(vine);
        animatedParts.push(vine);
      }

      // Main sinuous stem
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 1.05 * s, 8), stemMat);
      stem.position.y = 0.56 * s;
      stem.castShadow = true;
      modelGroup.add(stem);

      // Golden 6-petal flower head with expressive mischievous face!
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.15 * s, 0.08);
      const faceBackMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
      const faceDisk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32 * s, 0.32 * s, 0.14 * s, 14),
        [stemMat, faceBackMat, stemMat]
      );
      faceDisk.rotation.x = Math.PI / 2;
      faceDisk.castShadow = true;
      headGroup.add(faceDisk);

      const facePlate = new THREE.Mesh(new THREE.CircleGeometry(0.315 * s, 16), faceMat);
      facePlate.position.z = 0.075 * s;
      headGroup.add(facePlate);

      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.21 * s, 8, 8), petalMat);
        petal.scale.set(1.0, 1.25, 0.35);
        petal.position.set(Math.cos(a) * 0.42 * s, Math.sin(a) * 0.42 * s, -0.04);
        petal.rotation.z = a - Math.PI / 2;
        headGroup.add(petal);
      }
      modelGroup.add(headGroup);
      animatedParts.push(headGroup);
      break;
    }

    case 'dummy_amalgam': {
      // Stitched Ruins training dummy melting into glossy white-gold-crimson Determination lobes!
      const dummyMat = new THREE.MeshStandardMaterial({ color: 0xe6d6bc, roughness: 0.72 });
      const meltWhite = new THREE.MeshStandardMaterial({
        color: RUINS_PALETTE.viralWhite,
        emissive: 0x5c3648,
        emissiveIntensity: 0.4,
        roughness: 0.18,
      });
      const meltCrimson = new THREE.MeshStandardMaterial({
        color: RUINS_PALETTE.viralCrimson,
        emissive: 0xff1c42,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.65, 8), dummyMat);
      pole.position.y = 0.32;
      modelGroup.add(pole);

      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 0.65, 8, 12), dummyMat);
      torso.position.y = 1.05;
      torso.castShadow = true;
      modelGroup.add(torso);
      registerAmalgam(torso, 0.2);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), meltWhite);
      head.scale.set(1.05, 1.18, 0.95);
      head.position.set(0.05, 1.72, 0);
      head.castShadow = true;
      modelGroup.add(head);
      registerAmalgam(head, 1.6);

      addEyes(head, 0.04, 0.34, 0.14, 0.075, true);

      // Melting glossy crimson-white Determination lobes dripping off dummy
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const lobe = new THREE.Mesh(
          new THREE.SphereGeometry(0.24 + (i % 2) * 0.08, 8, 8),
          i % 2 === 0 ? meltWhite : meltCrimson
        );
        lobe.scale.set(0.85, 1.55, 0.85);
        lobe.position.set(Math.cos(a) * 0.46, 0.72 + (i % 3) * 0.32, Math.sin(a) * 0.46);
        modelGroup.add(lobe);
        registerAmalgam(lobe, i * 1.1);
      }
      break;
    }

    case 'amalgam_froggit':
    case 'amalgam_ooze':
    case 'amalgam_stalker':
    case 'amalgam_colossus': {
      const meltWhite = new THREE.MeshStandardMaterial({
        color: RUINS_PALETTE.viralWhite,
        emissive: 0x633b4d,
        emissiveIntensity: 0.42,
        roughness: 0.16,
        metalness: 0.08,
      });
      const meltGold = new THREE.MeshStandardMaterial({
        color: RUINS_PALETTE.viralGold,
        emissive: 0xffa824,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      });
      const meltCrimson = new THREE.MeshStandardMaterial({
        color: RUINS_PALETTE.viralCrimson,
        emissive: 0xff1940,
        emissiveIntensity: 1.05,
        roughness: 0.18,
      });

      if (unit.kind === 'amalgam_colossus') {
        // Towering multi-lobed Amalgamation titan (~2.8u)
        const baseMass = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), meltWhite);
        baseMass.scale.set(1.2, 1.15, 1.05);
        baseMass.position.y = 1.05;
        baseMass.castShadow = true;
        modelGroup.add(baseMass);
        registerAmalgam(baseMass, 0.0);

        const upperMass = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 10), meltWhite);
        upperMass.scale.set(1.25, 1.0, 0.95);
        upperMass.position.set(0, 2.05, 0.05);
        upperMass.castShadow = true;
        modelGroup.add(upperMass);
        registerAmalgam(upperMass, 1.4);

        // Exposed glowing Determination heart-core in chest
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), meltCrimson);
        core.position.set(0, 1.42, 0.72);
        modelGroup.add(core);
        registerAmalgam(core, 2.7);

        // Multiple asymmetrical staring eyes
        addEyes(upperMass, 0.14, 0.68, 0.26, 0.095, true);
        addEyes(baseMass, 0.15, 0.88, 0.34, 0.075, true);

        // Dripping shoulder/limb lobes
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const lobe = new THREE.Mesh(
            new THREE.SphereGeometry(0.36 + (i % 3) * 0.1, 8, 8),
            i % 3 === 0 ? meltCrimson : i % 3 === 1 ? meltGold : meltWhite
          );
          lobe.scale.set(0.9, 1.65, 0.9);
          lobe.position.set(Math.cos(a) * 0.96, 0.85 + (i % 3) * 0.55, Math.sin(a) * 0.86);
          lobe.castShadow = true;
          modelGroup.add(lobe);
          registerAmalgam(lobe, i * 0.85);
        }
      } else if (unit.kind === 'amalgam_stalker') {
        // Gaunt stretched hunched horror with dripping limbs & crimson spine nodules
        const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.15, 6, 10), meltWhite);
        torso.position.set(0, 1.25, 0.1);
        torso.rotation.x = 0.28;
        torso.castShadow = true;
        modelGroup.add(torso);
        registerAmalgam(torso, 0.4);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 9, 8), meltWhite);
        head.scale.set(0.85, 1.35, 1.0);
        head.position.set(0, 2.02, 0.32);
        modelGroup.add(head);
        registerAmalgam(head, 1.9);
        addEyes(head, 0.04, 0.28, 0.11, 0.065, true);

        for (const sx of [-0.42, 0.42]) {
          const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.04, 1.25, 6), meltWhite);
          limb.position.set(sx, 0.82, 0.2);
          limb.rotation.z = sx * 0.35;
          modelGroup.add(limb);
          registerAmalgam(limb, sx > 0 ? 1.2 : 2.6);
        }
        for (let i = 0; i < 4; i++) {
          const spine = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 6), i % 2 === 0 ? meltCrimson : meltGold);
          spine.position.set(0, 0.85 + i * 0.3, -0.22);
          modelGroup.add(spine);
          registerAmalgam(spine, i * 1.1);
        }
      } else if (unit.kind === 'amalgam_ooze') {
        // Bubbling melting cluster of fused dust & glowing Determination cores
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const r = i === 0 ? 0 : 0.44;
          const blob = new THREE.Mesh(
            new THREE.SphereGeometry(i === 0 ? 0.56 : 0.32 + (i % 2) * 0.08, 10, 8),
            i % 3 === 1 ? meltCrimson : i % 3 === 2 ? meltGold : meltWhite
          );
          blob.scale.set(1.1, 0.9 + (i % 2) * 0.35, 1.1);
          blob.position.set(Math.cos(a) * r, 0.42 + (i === 0 ? 0.18 : 0), Math.sin(a) * r);
          blob.castShadow = true;
          modelGroup.add(blob);
          registerAmalgam(blob, i * 0.9);
        }
        addEyes(modelGroup, 0.72, 0.48, 0.16, 0.065, true);
      } else {
        // amalgam_froggit: distorted sagging melting Froggit
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 9), meltWhite);
        body.scale.set(1.22, 0.92, 1.05);
        body.position.y = 0.62;
        body.castShadow = true;
        modelGroup.add(body);
        registerAmalgam(body, 0.3);

        addEyes(body, 0.22, 0.5, 0.2, 0.075, true);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const drip = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 7, 6),
            i % 2 === 0 ? meltCrimson : meltGold
          );
          drip.scale.set(0.85, 1.45, 0.85);
          drip.position.set(Math.cos(a) * 0.52, 0.44 + (i % 2) * 0.24, Math.sin(a) * 0.48);
          modelGroup.add(drip);
          registerAmalgam(drip, i * 1.2);
        }
      }
      break;
    }
  }

  // Diegetic Viral Determination contagion drips (for healthy units when determinationLoad > 25)
  const contagionGroup = createContagionOverlay(unit.radius);
  modelGroup.add(contagionGroup);

  // Collect MeshStandardMaterials for hit/purify emissive flashes
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissives: Array<{ color: number; intensity: number }> = [];
  modelGroup.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
      if (!flashMaterials.includes(child.material)) {
        flashMaterials.push(child.material);
        baseEmissives.push({
          color: child.material.emissive.getHex(),
          intensity: child.material.emissiveIntensity,
        });
      }
    }
  });

  tagUnit(group, unit.id);

  return {
    group,
    modelGroup,
    contactShadow,
    factionRing,
    factionRingMat,
    bossOuterRing,
    contagionGroup,
    animatedParts,
    amalgamParts,
    flashMaterials,
    baseEmissives,
    kind: unit.kind,
  };
}

export function updateUnitRig(rig: UnitRig, unit: UnitState, time: number, dt: number): void {
  // Smooth world position & facing interpolation
  const lerpAlpha = Math.min(1, dt * 16);
  rig.group.position.x += (unit.pos.x - rig.group.position.x) * lerpAlpha;
  rig.group.position.y += (unit.pos.y - rig.group.position.y) * lerpAlpha;
  rig.group.position.z += (unit.pos.z - rig.group.position.z) * lerpAlpha;

  // Shortest-angle facing lerp
  let diff = unit.facing - rig.modelGroup.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  rig.modelGroup.rotation.y += diff * Math.min(1, dt * 12);

  const phase = time * 4.5 + unit.animPhase;
  const speed = Math.hypot(unit.vel.x, unit.vel.z);

  // Character-specific organic diorama animation
  let bobY = 0;
  let scaleY = 1;
  let scaleXZ = 1;

  if (unit.kind === 'froggit' || unit.kind === 'amalgam_froggit') {
    const hop = Math.abs(Math.sin(phase * (speed > 0.3 ? 1.5 : 0.7)));
    bobY = hop * (speed > 0.3 ? 0.32 : 0.1);
    scaleY = 0.92 + hop * 0.16;
    scaleXZ = 1.06 - hop * 0.08;
  } else if (unit.kind === 'napstablook') {
    bobY = 0.14 + Math.sin(time * 2.2 + unit.animPhase) * 0.16;
  } else if (unit.kind === 'whimsun') {
    bobY = 0.12 + Math.sin(time * 6.5 + unit.animPhase) * 0.1;
    // Flutter moth wings
    rig.animatedParts.forEach((wing, i) => {
      wing.rotation.y = (i === 0 ? 1 : -1) * (0.35 + Math.sin(time * 18 + unit.animPhase) * 0.42);
    });
  } else if (unit.kind === 'moldsmal') {
    const wobble = Math.sin(time * 3.8 + unit.animPhase);
    scaleY = 1 + wobble * 0.14;
    scaleXZ = 1 - wobble * 0.1;
  } else if (unit.kind === 'toriel') {
    bobY = Math.sin(time * 2.1 + unit.animPhase) * 0.05;
    if (rig.animatedParts[0]) {
      rig.animatedParts[0].rotation.y = time * 1.35;
    }
  } else if (unit.kind === 'toriel_guard') {
    bobY = Math.sin(time * 2.8 + unit.animPhase) * 0.05;
    rig.animatedParts.forEach((wisp, i) => {
      wisp.position.y = 1.05 + Math.sin(time * 4.5 + i * Math.PI) * 0.14;
    });
  } else if (unit.kind === 'spider') {
    bobY = speed > 0.2 ? Math.abs(Math.sin(time * 14 + unit.animPhase)) * 0.08 : 0.02;
    rig.animatedParts.forEach((leg, i) => {
      leg.rotation.x = Math.sin(time * (speed > 0.2 ? 16 : 4) + i * 1.2) * 0.25;
    });
  } else if (unit.kind === 'spider_envoy') {
    bobY = Math.sin(time * 2.6 + unit.animPhase) * 0.05;
    if (rig.animatedParts[0]) {
      rig.animatedParts[0].rotation.y = time * 1.4;
    }
  } else if (unit.kind === 'flowey_root' || unit.kind === 'flowey_sprout') {
    const head = rig.animatedParts[rig.animatedParts.length - 1];
    if (head) {
      head.rotation.z = Math.sin(time * 2.8 + unit.animPhase) * 0.16;
      head.rotation.y = Math.sin(time * 1.7 + unit.animPhase) * 0.28;
    }
  } else {
    bobY = speed > 0.2 ? Math.abs(Math.sin(phase * 1.2)) * 0.12 : Math.sin(time * 2.5 + unit.animPhase) * 0.04;
  }

  // Jittering melting vertex/part wobble on Amalgamations
  if (rig.amalgamParts.length > 0) {
    for (const part of rig.amalgamParts) {
      const p = time * 5.2 + part.phase + unit.animPhase;
      part.obj.position.set(
        part.basePos.x + Math.sin(p * 1.7) * 0.055,
        part.basePos.y + Math.cos(p * 2.3) * 0.06,
        part.basePos.z + Math.cos(p * 1.3) * 0.055
      );
      part.obj.scale.set(
        part.baseScale.x * (1 + Math.sin(p * 2.1) * 0.1),
        part.baseScale.y * (1 + Math.cos(p * 1.9) * 0.12),
        part.baseScale.z * (1 + Math.sin(p * 2.7) * 0.1)
      );
    }
  }

  // Diegetic Contagion Visuals for healthy monsters with determinationLoad > 25!
  let shiverX = 0;
  let shiverZ = 0;
  if (!isAmalgamKind(unit.kind) && unit.determinationLoad > 25) {
    const severity = Math.min(1, (unit.determinationLoad - 25) / 75);
    rig.contagionGroup.visible = true;
    const pulse = 1 + Math.sin(time * (6 + severity * 8)) * 0.12;
    rig.contagionGroup.scale.setScalar((0.28 + severity * 0.85) * pulse);
    rig.contagionGroup.rotation.y = time * (0.6 + severity * 1.5);
    const amp = 0.03 + severity * 0.075 + (unit.state === 'mutating' ? 0.1 : 0);
    shiverX = Math.sin(time * 38 + unit.animPhase) * amp;
    shiverZ = Math.cos(time * 43 + unit.animPhase) * amp;
  } else {
    rig.contagionGroup.visible = false;
  }

  rig.modelGroup.position.set(shiverX, bobY, shiverZ);
  rig.modelGroup.scale.set(scaleXZ, scaleY, scaleXZ);

  // Grounded contact shadow contracts softly as frogs hop or ghosts hover
  const sFactor = Math.max(0.68, 1 - Math.max(0, bobY) * 0.55);
  rig.contactShadow.scale.setScalar(sFactor);
  const baseShadowOp = unit.kind === 'napstablook' ? 0.52 : 0.88;
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = baseShadowOp * sFactor;

  // Diegetic Faction Ground Ring color & pulse
  if (unit.faction === 'infected') {
    rig.factionRingMat.color.setHex(0xff2e55);
    rig.factionRingMat.opacity = 0.52 + Math.sin(time * 6 + unit.animPhase) * 0.22;
  } else if (unit.faction === 'boss_neutral') {
    rig.factionRingMat.color.setHex(0xffe484);
    rig.factionRingMat.opacity = 0.65 + Math.sin(time * 3.5) * 0.18;
  } else if (unit.faction === 'ally') {
    rig.factionRingMat.color.setHex(0x7af0a8);
    rig.factionRingMat.opacity = 0.56;
  } else {
    // civilian
    rig.factionRingMat.color.setHex(unit.determinationLoad > 40 ? 0xff9f66 : 0xffdf8a);
    rig.factionRingMat.opacity = 0.48;
  }

  if (rig.bossOuterRing) {
    rig.bossOuterRing.rotation.z = time * 0.65;
  }

  // Hit Flash & Purify Flash emissive feedback
  for (let i = 0; i < rig.flashMaterials.length; i++) {
    const mat = rig.flashMaterials[i];
    const base = rig.baseEmissives[i];
    if (unit.hitFlash > 0) {
      mat.emissive.setHex(0xff385c);
      mat.emissiveIntensity = 1.4;
    } else if (unit.purifyFlash > 0) {
      mat.emissive.setHex(0xffe082);
      mat.emissiveIntensity = 1.3;
    } else if (unit.state === 'mutating') {
      mat.emissive.setHex(0xff2b55);
      mat.emissiveIntensity = 0.7 + Math.sin(time * 18) * 0.5;
    } else {
      mat.emissive.setHex(base.color);
      mat.emissiveIntensity = base.intensity;
    }
  }
}

// ---------------------------------------------------------------------------
// 3. ALL 4 TACTICAL STRUCTURE RIGS
// ---------------------------------------------------------------------------

export interface StructureRig {
  group: THREE.Group;
  type: StructureType;
  animatedParts: THREE.Object3D[];
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight | null;
}

export function createStructureRig(structure: StructureState): StructureRig {
  const group = new THREE.Group();
  group.name = `structure_${structure.id}_${structure.type}`;
  group.position.set(structure.pos.x, structure.pos.y, structure.pos.z);

  const animatedParts: THREE.Object3D[] = [];
  let light: THREE.PointLight | null = null;
  let auraColor = 0xffd27d;

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c3663, roughness: 0.78 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x351e3d, roughness: 0.85 });

  // Grounded radial contact shadow beneath tactical structure
  const structShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 2.35),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  structShadow.rotation.x = -Math.PI / 2;
  structShadow.position.y = 0.03;
  group.add(structShadow);

  switch (structure.type) {
    case 'purification_hearth': {
      auraColor = 0xffd27d;
      // Glowing carved stone brazier with rising warm golden-rose flame!
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.76, 0.85, 8), stoneMat);
      pedestal.position.y = 0.42;
      pedestal.castShadow = true;
      group.add(pedestal);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.45, 0.42, 8), darkStoneMat);
      bowl.position.y = 0.98;
      bowl.castShadow = true;
      group.add(bowl);

      const outerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.52, 1.35, 8),
        new THREE.MeshBasicMaterial({
          color: 0xffb35c,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      outerFlame.position.y = 1.65;
      group.add(outerFlame);
      animatedParts.push(outerFlame);

      const innerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.92, 7),
        new THREE.MeshBasicMaterial({ color: 0xfff5cc })
      );
      innerFlame.position.y = 1.5;
      group.add(innerFlame);
      animatedParts.push(innerFlame);

      light = new THREE.PointLight(0xffca7a, 2.2, 12, 1.5);
      light.position.y = 2.0;
      group.add(light);
      break;
    }

    case 'spike_ward': {
      auraColor = 0xb388ff;
      // Ring of sharpened purple stone & iron spears around banded turret core
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.3, 8), stoneMat);
      core.position.y = 0.65;
      core.castShadow = true;
      group.add(core);

      const spearMat = new THREE.MeshStandardMaterial({
        color: 0xa682ba,
        emissive: 0x421f5c,
        emissiveIntensity: 0.35,
        metalness: 0.55,
        roughness: 0.32,
      });

      const spearRing = new THREE.Group();
      spearRing.position.y = 0.55;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.5, 6), spearMat);
        spear.position.set(Math.cos(a) * 0.78, 0.25, Math.sin(a) * 0.78);
        spear.rotation.z = -Math.cos(a) * 0.55;
        spear.rotation.x = Math.sin(a) * 0.55;
        spear.castShadow = true;
        spearRing.add(spear);
      }
      group.add(spearRing);
      animatedParts.push(spearRing);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 0),
        new THREE.MeshStandardMaterial({
          color: 0xd4a6ff,
          emissive: 0x8f4dff,
          emissiveIntensity: 1.0,
        })
      );
      crystal.position.y = 1.62;
      group.add(crystal);
      animatedParts.push(crystal);
      break;
    }

    case 'web_beacon': {
      auraColor = 0xd980ff;
      // Glowing violet silk loom frame with spinning luminous spindle
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x4c2459, roughness: 0.7 });
      for (const sx of [-0.62, 0.62]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.0, 7), frameMat);
        post.position.set(sx, 1.0, 0);
        post.castShadow = true;
        group.add(post);
      }
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 7, 16, Math.PI), frameMat);
      arch.position.y = 1.95;
      group.add(arch);

      const silkMat = new THREE.MeshBasicMaterial({
        color: 0xe9b8ff,
        transparent: true,
        opacity: 0.72,
        wireframe: true,
      });
      const webDisc = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 1), silkMat);
      webDisc.position.y = 1.32;
      group.add(webDisc);
      animatedParts.push(webDisc);

      light = new THREE.PointLight(0xd980ff, 1.8, 11, 1.6);
      light.position.y = 1.6;
      group.add(light);
      break;
    }

    case 'crimson_pyre': {
      auraColor = 0xff2244;
      // Dark crimson obelisk burning with jagged scarlet fire!
      const obeliskMat = new THREE.MeshStandardMaterial({
        color: 0x260b14,
        emissive: 0x6b081b,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0.25,
      });
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.62, 2.15, 4), obeliskMat);
      obelisk.position.y = 1.08;
      obelisk.castShadow = true;
      group.add(obelisk);

      const flameMat = new THREE.MeshBasicMaterial({
        color: 0xff1e3c,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.25, 5), flameMat);
      spire.position.y = 2.55;
      group.add(spire);
      animatedParts.push(spire);

      // Orbiting scarlet shards
      const shardRing = new THREE.Group();
      shardRing.position.y = 1.45;
      const shardMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), shardMat);
        sh.position.set(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85);
        shardRing.add(sh);
      }
      group.add(shardRing);
      animatedParts.push(shardRing);

      light = new THREE.PointLight(0xff2244, 2.4, 12, 1.5);
      light.position.y = 2.3;
      group.add(light);
      break;
    }
  }

  const auraMat = new THREE.MeshBasicMaterial({
    color: auraColor,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.4, 24), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  group.add(auraRing);

  return { group, type: structure.type, animatedParts, auraRing, auraMat, light };
}

export function updateStructureRig(rig: StructureRig, structure: StructureState, time: number): void {
  rig.group.position.set(structure.pos.x, structure.pos.y, structure.pos.z);
  const scale = 1 + Math.min(0.35, (structure.level - 1) * 0.12);
  rig.group.scale.setScalar(scale);

  const pulse = 1 + Math.sin(time * 4.2) * 0.1;
  if (rig.type === 'purification_hearth') {
    if (rig.animatedParts[0]) {
      rig.animatedParts[0].scale.set(1, 0.92 + Math.sin(time * 9) * 0.16, 1);
      rig.animatedParts[0].rotation.y = time * 2.0;
    }
    if (rig.animatedParts[1]) {
      rig.animatedParts[1].scale.set(1, 0.9 + Math.cos(time * 12) * 0.18, 1);
    }
  } else if (rig.type === 'spike_ward') {
    if (rig.animatedParts[1]) {
      rig.animatedParts[1].rotation.y = time * 1.8;
      rig.animatedParts[1].position.y = 1.62 + Math.sin(time * 3.2) * 0.12;
    }
  } else if (rig.type === 'web_beacon') {
    if (rig.animatedParts[0]) {
      rig.animatedParts[0].rotation.y = time * 1.4;
      rig.animatedParts[0].rotation.x = time * 0.7;
    }
  } else if (rig.type === 'crimson_pyre') {
    if (rig.animatedParts[0]) {
      rig.animatedParts[0].scale.set(1, 0.92 + Math.sin(time * 11) * 0.2, 1);
      rig.animatedParts[0].rotation.y = -time * 2.5;
    }
    if (rig.animatedParts[1]) {
      rig.animatedParts[1].rotation.y = time * 2.4;
    }
  }

  rig.auraRing.rotation.z = time * 0.6;
  rig.auraRing.scale.setScalar(pulse);
  rig.auraMat.opacity = structure.active ? 0.34 + Math.sin(time * 3.5) * 0.1 : 0.1;
  if (rig.light) {
    rig.light.intensity = structure.active ? 2.0 + Math.sin(time * 7.5) * 0.35 : 0.4;
  }
}

export function disposeObject3D(root: THREE.Object3D): void {
  const sharedGeos = new Set<THREE.BufferGeometry | null>([sharedHeartGeo, sharedMiniHeartGeo]);
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry && !sharedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m) m.dispose();
      }
    }
  });
}
