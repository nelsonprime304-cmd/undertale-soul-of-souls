import * as THREE from 'three';
import type {
  BeaconMarker,
  ChamberId,
  RouteAlignment,
  Vec3,
  WorldEvent,
  WorldState,
} from '../core/types.ts';
import { CHAMBER_ORDER, CHAMBER_SPECS, getGroundElevation } from '../data/chambers.ts';

interface ParticleBurst {
  points: THREE.Points;
  velocities: Float32Array;
  mat: THREE.PointsMaterial;
  age: number;
  maxAge: number;
  gravity: number;
  drag: number;
}

interface ExpandingRingVfx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  riseSpeed: number;
  spinSpeed: number;
}

interface LightPillarVfx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  baseRadius: number;
}

interface SlashArcVfx {
  group: THREE.Group;
  matOuter: THREE.MeshBasicMaterial;
  matInner: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  startYaw: number;
  sweepAngle: number;
}

interface LeafInstance {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  phase: number;
  floorY: number;
  scale: number;
}

function createSoftGlowSpriteTexture(pixelated = false): THREE.CanvasTexture {
  const size = pixelated ? 16 : 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (pixelated) {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 4, 8, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(2, 6, 12, 4);
    ctx.fillRect(6, 2, 4, 12);
  } else {
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.2)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (pixelated) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  }
  tex.needsUpdate = true;
  return tex;
}

function createCrescentSlashGeometry(radius: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const outerR = radius;
  const innerR = radius * 0.64;
  const span = Math.PI * 0.72;
  const segs = 18;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = -span / 2 + t * span;
    const x = Math.sin(a) * outerR;
    const y = Math.cos(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const a = -span / 2 + t * span;
    const taper = Math.sin(t * Math.PI);
    const r = outerR - (outerR - innerR) * (0.25 + 0.75 * taper);
    shape.lineTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export class RuinsEffectsManager {
  public readonly root: THREE.Group;

  private readonly softGlowTex: THREE.CanvasTexture;
  private readonly pixelDustTex: THREE.CanvasTexture;

  // Ambient falling autumn leaves
  private readonly leafMesh: THREE.InstancedMesh;
  private readonly leaves: LeafInstance[] = [];
  private readonly dummyObj = new THREE.Object3D();

  // Ambient golden dust motes
  private readonly dustPoints: THREE.Points;
  private readonly dustPhases: Float32Array;
  private readonly dustBasePos: Float32Array;

  // Ambient rising Determination viral spores
  private readonly sporePoints: THREE.Points;
  private readonly sporeChambers: ChamberId[] = [];
  private readonly sporeAges: Float32Array;

  // Persistent active Domain visual
  private readonly domainGroup: THREE.Group;
  private readonly domainDomeMat: THREE.MeshBasicMaterial;
  private readonly domainRingMat: THREE.MeshBasicMaterial;
  private readonly domainRing: THREE.Mesh;
  private readonly domainInnerRing: THREE.Mesh;

  // Active transient VFX pools
  private readonly bursts: ParticleBurst[] = [];
  private readonly rings: ExpandingRingVfx[] = [];
  private readonly pillars: LightPillarVfx[] = [];
  private readonly slashes: SlashArcVfx[] = [];

  // RTS Ground Beacons
  private readonly beaconGroup: THREE.Group;
  private readonly beaconMeshes: Array<{
    group: THREE.Group;
    outerRing: THREE.Mesh;
    outerMat: THREE.MeshBasicMaterial;
    beam: THREE.Mesh;
    beamMat: THREE.MeshBasicMaterial;
  }> = [];

  // Glowing crimson ribbon trail streaming behind Frisk's Alma de las Almas
  private readonly soulRibbonPoints: THREE.Vector3[] = [];
  private readonly soulRibbonGeo: THREE.BufferGeometry;
  private readonly soulRibbonMat: THREE.MeshBasicMaterial;
  private readonly soulRibbonMesh: THREE.Mesh;
  private soulRibbonInit = false;

  // Camera shake state
  private shakeIntensity = 0;
  private shakeTime = 0;
  private readonly shakeOffset = new THREE.Vector3();

  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.root = new THREE.Group();
    this.root.name = 'RuinsEffects';
    scene.add(this.root);

    this.softGlowTex = createSoftGlowSpriteTexture(false);
    this.pixelDustTex = createSoftGlowSpriteTexture(true);

    // -----------------------------------------------------------------------
    // 1. Falling 3D Crimson & Gold Autumn Leaves (InstancedMesh)
    // -----------------------------------------------------------------------
    const leafCount = 150;
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0.16);
    leafShape.lineTo(0.11, 0.02);
    leafShape.lineTo(0, -0.16);
    leafShape.lineTo(-0.11, 0.02);
    leafShape.closePath();

    const leafGeo = new THREE.ShapeGeometry(leafShape);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    this.leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    this.leafMesh.frustumCulled = false;

    const leafPalette = [
      new THREE.Color(0xc9223b),
      new THREE.Color(0xe63b4e),
      new THREE.Color(0x9e1b32),
      new THREE.Color(0xe89b38),
      new THREE.Color(0xd95338),
    ];

    const leafChambers: ChamberId[] = ['flowerbed', 'entrance', 'froggit_hall', 'balcony', 'toriel_home'];
    for (let i = 0; i < leafCount; i++) {
      const cid = leafChambers[i % leafChambers.length];
      const b = CHAMBER_SPECS[cid].bounds;
      const inst: LeafInstance = {
        x: b.x + (Math.random() - 0.5) * b.w,
        y: b.y + 0.5 + Math.random() * 11,
        z: b.z + (Math.random() - 0.5) * b.d,
        vx: (Math.random() - 0.5) * 0.65,
        vy: -(0.7 + Math.random() * 0.75),
        vz: (Math.random() - 0.5) * 0.65,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        spinX: (Math.random() - 0.5) * 2.4,
        spinY: (Math.random() - 0.5) * 2.8,
        spinZ: (Math.random() - 0.5) * 2.2,
        phase: Math.random() * Math.PI * 2,
        floorY: b.y + 0.08,
        scale: 0.75 + Math.random() * 0.75,
      };
      this.leaves.push(inst);
      this.leafMesh.setColorAt(i, leafPalette[i % leafPalette.length]);
    }
    if (this.leafMesh.instanceColor) this.leafMesh.instanceColor.needsUpdate = true;
    this.root.add(this.leafMesh);

    // -----------------------------------------------------------------------
    // 2. Floating Golden Dust Motes across the Ruins
    // -----------------------------------------------------------------------
    const dustCount = 170;
    const dustPos = new Float32Array(dustCount * 3);
    this.dustBasePos = new Float32Array(dustCount * 3);
    this.dustPhases = new Float32Array(dustCount);

    for (let i = 0; i < dustCount; i++) {
      const cid = CHAMBER_ORDER[i % CHAMBER_ORDER.length];
      const b = CHAMBER_SPECS[cid].bounds;
      const dx = b.x + (Math.random() - 0.5) * (b.w - 1.5);
      const dy = b.y + 0.6 + Math.random() * 5.8;
      const dz = b.z + (Math.random() - 0.5) * (b.d - 1.5);
      dustPos[i * 3] = dx;
      dustPos[i * 3 + 1] = dy;
      dustPos[i * 3 + 2] = dz;
      this.dustBasePos[i * 3] = dx;
      this.dustBasePos[i * 3 + 1] = dy;
      this.dustBasePos[i * 3 + 2] = dz;
      this.dustPhases[i] = Math.random() * Math.PI * 2;
    }

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xffe49e,
      map: this.softGlowTex,
      size: 0.44,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustPoints.frustumCulled = false;
    this.root.add(this.dustPoints);

    // -----------------------------------------------------------------------
    // 3. Rising Viral Determination Spores in Infected Chambers
    // -----------------------------------------------------------------------
    const sporeCount = 120;
    const sporePos = new Float32Array(sporeCount * 3);
    const sporeCol = new Float32Array(sporeCount * 3);
    this.sporeAges = new Float32Array(sporeCount);

    const sporePalette = [
      new THREE.Color(0xfff2e0),
      new THREE.Color(0xffcf56),
      new THREE.Color(0xff2952),
    ];

    for (let i = 0; i < sporeCount; i++) {
      const cid = CHAMBER_ORDER[i % CHAMBER_ORDER.length];
      this.sporeChambers.push(cid);
      const b = CHAMBER_SPECS[cid].bounds;
      sporePos[i * 3] = b.x + (Math.random() - 0.5) * (b.w - 2);
      sporePos[i * 3 + 1] = b.y + Math.random() * 4.5;
      sporePos[i * 3 + 2] = b.z + (Math.random() - 0.5) * (b.d - 2);
      this.sporeAges[i] = Math.random();
      const c = sporePalette[i % sporePalette.length];
      sporeCol[i * 3] = c.r;
      sporeCol[i * 3 + 1] = c.g;
      sporeCol[i * 3 + 2] = c.b;
    }

    const sporeGeo = new THREE.BufferGeometry();
    sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
    sporeGeo.setAttribute('color', new THREE.BufferAttribute(sporeCol, 3));
    const sporeMat = new THREE.PointsMaterial({
      size: 0.42,
      map: this.softGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sporePoints = new THREE.Points(sporeGeo, sporeMat);
    this.sporePoints.frustumCulled = false;
    this.root.add(this.sporePoints);

    // -----------------------------------------------------------------------
    // 4. Persistent Translucent Glowing Domain Dome / Circle
    // -----------------------------------------------------------------------
    this.domainGroup = new THREE.Group();
    this.domainGroup.visible = false;

    this.domainDomeMat = new THREE.MeshBasicMaterial({
      color: 0xff3b5c,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const domeGeo = new THREE.SphereGeometry(7.2, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const domeMesh = new THREE.Mesh(domeGeo, this.domainDomeMat);
    this.domainGroup.add(domeMesh);

    this.domainRingMat = new THREE.MeshBasicMaterial({
      color: 0xff5e7e,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.domainRing = new THREE.Mesh(new THREE.RingGeometry(6.85, 7.25, 48), this.domainRingMat);
    this.domainRing.rotation.x = -Math.PI / 2;
    this.domainRing.position.y = 0.08;
    this.domainGroup.add(this.domainRing);

    this.domainInnerRing = new THREE.Mesh(new THREE.RingGeometry(4.4, 4.62, 6), this.domainRingMat);
    this.domainInnerRing.rotation.x = -Math.PI / 2;
    this.domainInnerRing.position.y = 0.09;
    this.domainGroup.add(this.domainInnerRing);

    this.root.add(this.domainGroup);

    // -----------------------------------------------------------------------
    // 5. RTS Ground Beacons Container
    // -----------------------------------------------------------------------
    this.beaconGroup = new THREE.Group();
    this.root.add(this.beaconGroup);

    // -----------------------------------------------------------------------
    // 6. Delicate Glowing Crimson Soul Ribbon Trail behind Frisk
    // -----------------------------------------------------------------------
    const ribbonSegs = 14;
    for (let i = 0; i < ribbonSegs; i++) {
      this.soulRibbonPoints.push(new THREE.Vector3(-56, 2.3, 16));
    }
    const vertCount = ribbonSegs * 2;
    const ribbonPos = new Float32Array(vertCount * 3);
    const ribbonCols = new Float32Array(vertCount * 3);
    const ribbonIndices: number[] = [];
    for (let i = 0; i < ribbonSegs - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ribbonIndices.push(a, b, c, b, d, c);
    }
    this.soulRibbonGeo = new THREE.BufferGeometry();
    this.soulRibbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPos, 3));
    this.soulRibbonGeo.setAttribute('color', new THREE.BufferAttribute(ribbonCols, 3));
    this.soulRibbonGeo.setIndex(ribbonIndices);

    this.soulRibbonMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.soulRibbonMesh = new THREE.Mesh(this.soulRibbonGeo, this.soulRibbonMat);
    this.soulRibbonMesh.frustumCulled = false;
    this.root.add(this.soulRibbonMesh);
  }

  public addShake(intensity: number): void {
    this.shakeIntensity = Math.min(0.65, Math.max(this.shakeIntensity, intensity));
  }

  public getShakeOffset(): THREE.Vector3 {
    return this.shakeOffset;
  }

  public handleEvents(events: WorldEvent[], state: WorldState): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'soul_pulse': {
          const color =
            ev.route === 'pacifist' ? 0xff7aa8 : ev.route === 'genocide' ? 0xd9001f : 0xff2244;
          const innerCol = ev.route === 'pacifist' ? 0xffe49e : 0xff4d6d;
          this.spawnExpandingRing(ev.pos, color, 0.5, ev.radius * 0.95, 0.55, 0.4, 2.2);
          this.spawnExpandingRing(ev.pos, innerCol, 0.3, ev.radius * 0.72, 0.42, 0.9, -3.0);
          this.spawnBurst(ev.pos, 26, color, innerCol, 5.5, 0.65, false, 0.4);
          this.addShake(0.18 + Math.min(0.15, ev.tier * 0.02));
          break;
        }

        case 'crimson_slash': {
          this.spawnCrimsonSlash(ev.pos, ev.facing, Math.max(2.6, ev.radius * 0.85));
          this.spawnBurst(
            { x: ev.pos.x + Math.sin(ev.facing) * 1.6, y: ev.pos.y + 0.9, z: ev.pos.z + Math.cos(ev.facing) * 1.6 },
            18,
            0xff1a3c,
            0xff99aa,
            6.5,
            0.42,
            false,
            0.35
          );
          this.addShake(0.24);
          break;
        }

        case 'purify_burst': {
          this.spawnLightPillar(ev.pos, 0xffe099, Math.min(3.5, ev.radius * 0.35), 0.9);
          this.spawnExpandingRing(ev.pos, 0xffd27d, 0.5, ev.radius * 0.85, 0.75, 0.6, 1.4);
          this.spawnBurst(ev.pos, 24, 0xffe699, 0xff9ec4, 4.2, 0.95, false, -1.5);
          break;
        }

        case 'chamber_purified': {
          const b = CHAMBER_SPECS[ev.chamberId].bounds;
          const center: Vec3 = { x: b.x, y: b.y, z: b.z };
          this.spawnLightPillar(center, 0xffe8a3, 4.2, 1.65);
          this.spawnExpandingRing(center, 0xffdf7a, 1.0, Math.max(b.w, b.d) * 0.55, 1.25, 0.8, 1.0);
          this.spawnExpandingRing(center, 0xffa6c9, 0.6, Math.max(b.w, b.d) * 0.42, 1.05, 1.8, -1.2);
          this.spawnBurst(center, 42, 0xffec99, 0xffa6c9, 7.2, 1.4, false, -2.0);
          this.addShake(0.22);
          break;
        }

        case 'domain_cast': {
          const col =
            ev.route === 'pacifist' ? 0xffc88a : ev.route === 'genocide' ? 0xcc001f : 0xff2b55;
          this.spawnExpandingRing(ev.pos, col, 0.6, ev.radius, 0.7, 0.25, 2.0);
          this.spawnLightPillar(ev.pos, col, 2.2, 0.85);
          this.addShake(0.2);
          break;
        }

        case 'awakening_cast': {
          const pos = state.frisk.pos;
          this.spawnAscensionRings(pos, ev.route, 5);
          this.spawnLightPillar(pos, 0xff2244, 2.6, 1.35);
          this.spawnBurst(pos, 40, 0xff1e3c, 0xff99b0, 7.5, 1.1, false, -1.8);
          this.addShake(0.38);
          break;
        }

        case 'minute_surge': {
          const pos = state.frisk.pos;
          this.spawnAscensionRings(pos, state.soul.route, 4);
          this.spawnLightPillar(pos, 0xff2b4e, 2.2, 1.25);
          this.spawnBurst(pos, 32, 0xff2446, 0xffe082, 6.2, 1.15, false, -1.6);
          this.addShake(0.32);
          break;
        }

        case 'tier_up': {
          const pos = state.frisk.pos;
          this.spawnAscensionRings(pos, ev.route, 5);
          this.spawnLightPillar(pos, 0xff3b5c, 2.8, 1.4);
          this.spawnBurst(pos, 38, 0xff1f44, 0xffd27d, 6.8, 1.2, false, -2.0);
          this.addShake(0.35);
          break;
        }

        case 'amalgam_mutate': {
          this.spawnExpandingRing(ev.pos, 0xf4eee6, 0.35, 3.6, 0.65, 1.6, 4.0);
          this.spawnExpandingRing(ev.pos, 0xff1c42, 0.25, 2.8, 0.55, 0.8, -3.5);
          this.spawnBurst(ev.pos, 30, 0xf7f1e8, 0xd9183c, 5.2, 0.85, false, 4.5);
          this.addShake(0.26);
          break;
        }

        case 'unit_death': {
          // Classic Undertale white dust dispersion!
          const count = ev.isBoss ? 52 : 28;
          this.spawnBurst(
            { x: ev.pos.x, y: ev.pos.y + 0.85, z: ev.pos.z },
            count,
            0xf7f5fa,
            0xc9c2d4,
            ev.isBoss ? 4.8 : 2.8,
            ev.isBoss ? 1.5 : 1.05,
            true,
            -1.45
          );
          if (ev.isBoss) {
            this.spawnExpandingRing(ev.pos, 0xffffff, 0.5, 4.5, 0.9, 0.5, 1.0);
            this.addShake(0.3);
          }
          break;
        }

        case 'unit_spare': {
          // Soft golden-heart sparkle burst!
          this.spawnExpandingRing(ev.pos, 0xffe484, 0.4, 2.8, 0.75, 1.1, 1.6);
          this.spawnBurst(
            { x: ev.pos.x, y: ev.pos.y + 0.9, z: ev.pos.z },
            24,
            0xffe47a,
            0xffa6c9,
            3.6,
            1.1,
            false,
            -2.1
          );
          break;
        }

        case 'save_chime': {
          const pos = state.frisk.pos;
          this.spawnExpandingRing(pos, 0xffe47a, 0.4, 4.2, 0.8, 0.8, 2.0);
          this.spawnBurst({ x: pos.x, y: pos.y + 0.9, z: pos.z }, 20, 0xfff08a, 0xffffff, 3.5, 0.9, false, -1.8);
          break;
        }

        case 'spike_toggle': {
          this.spawnBurst(ev.pos, 14, 0xd4b8e6, 0xffb366, 3.8, 0.45, false, 6.0);
          this.addShake(0.14);
          break;
        }

        default:
          break;
      }
    }
  }

  private spawnAscensionRings(pos: Vec3, route: RouteAlignment, count: number): void {
    const accent = route === 'pacifist' ? 0xffcf96 : route === 'genocide' ? 0x990014 : 0xff4d6d;
    for (let i = 0; i < count; i++) {
      const col = i % 2 === 0 ? 0xff1e3c : i === count - 1 ? accent : 0xb5001d;
      this.spawnExpandingRing(
        { x: pos.x, y: pos.y + 0.25 + i * 0.42, z: pos.z },
        col,
        0.55 + i * 0.2,
        4.4 + i * 1.15,
        0.95 + i * 0.14,
        3.2 + i * 0.65,
        (i % 2 === 0 ? 1 : -1) * 2.8
      );
    }
  }

  private spawnExpandingRing(
    pos: Vec3,
    color: number,
    startScale: number,
    endScale: number,
    maxAge: number,
    riseSpeed: number,
    spinSpeed: number
  ): void {
    const geo = new THREE.TorusGeometry(1.0, 0.085, 8, 36);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.3, pos.z);
    mesh.scale.setScalar(startScale);
    this.root.add(mesh);

    this.rings.push({
      mesh,
      mat,
      age: 0,
      maxAge,
      startScale,
      endScale,
      riseSpeed,
      spinSpeed,
    });
  }

  private spawnLightPillar(pos: Vec3, color: number, radius: number, maxAge: number): void {
    const geo = new THREE.CylinderGeometry(radius * 0.72, radius, 12, 20, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, pos.y + 6.0, pos.z);
    this.root.add(mesh);
    this.pillars.push({ mesh, mat, age: 0, maxAge, baseRadius: radius });
  }

  private spawnCrimsonSlash(pos: Vec3, facing: number, radius: number): void {
    const group = new THREE.Group();
    group.position.set(pos.x, pos.y + 1.05, pos.z);
    const startYaw = facing - 0.85;
    group.rotation.y = startYaw;
    group.rotation.z = (Math.random() - 0.5) * 0.25;

    const outerGeo = createCrescentSlashGeometry(radius);
    const matOuter = new THREE.MeshBasicMaterial({
      color: 0xc90022,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerMesh = new THREE.Mesh(outerGeo, matOuter);

    const innerGeo = createCrescentSlashGeometry(radius * 0.88);
    const matInner = new THREE.MeshBasicMaterial({
      color: 0xff4d6d,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerMesh = new THREE.Mesh(innerGeo, matInner);
    innerMesh.position.y = 0.04;

    group.add(outerMesh, innerMesh);
    this.root.add(group);

    this.slashes.push({
      group,
      matOuter,
      matInner,
      age: 0,
      maxAge: 0.34,
      startYaw,
      sweepAngle: 1.75,
    });
  }

  private spawnBurst(
    pos: Vec3,
    count: number,
    colorA: number,
    colorB: number,
    speed: number,
    maxAge: number,
    pixelDust: boolean,
    gravity: number
  ): void {
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const cA = new THREE.Color(colorA);
    const cB = new THREE.Color(colorB);

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.2) * Math.PI * 0.7;
      const spd = speed * (0.35 + Math.random() * 0.85);

      positions[i * 3] = pos.x + (Math.random() - 0.5) * 0.45;
      positions[i * 3 + 1] = pos.y + 0.35 + Math.random() * 0.45;
      positions[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.45;

      velocities[i * 3] = Math.cos(a) * Math.cos(elev) * spd;
      velocities[i * 3 + 1] = Math.abs(Math.sin(elev)) * spd + (pixelDust ? 1.2 : 0.6);
      velocities[i * 3 + 2] = Math.sin(a) * Math.cos(elev) * spd;

      const mix = Math.random();
      colors[i * 3] = cA.r + (cB.r - cA.r) * mix;
      colors[i * 3 + 1] = cA.g + (cB.g - cA.g) * mix;
      colors[i * 3 + 2] = cA.b + (cB.b - cA.b) * mix;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: pixelDust ? 0.34 : 0.48,
      map: pixelDust ? this.pixelDustTex : this.softGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: pixelDust ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.root.add(points);

    this.bursts.push({
      points,
      velocities,
      mat,
      age: 0,
      maxAge,
      gravity,
      drag: pixelDust ? 1.8 : 2.2,
    });
  }

  public update(dt: number, state: WorldState): void {
    this.elapsed += dt;

    // 1. Update falling 3D autumn leaves
    for (let i = 0; i < this.leaves.length; i++) {
      const l = this.leaves[i];
      l.y += l.vy * dt;
      l.x += (l.vx + Math.sin(this.elapsed * 1.6 + l.phase) * 0.65) * dt;
      l.z += (l.vz + Math.cos(this.elapsed * 1.3 + l.phase) * 0.55) * dt;
      l.rx += l.spinX * dt;
      l.ry += l.spinY * dt;
      l.rz += l.spinZ * dt;

      if (l.y < l.floorY) {
        l.y = l.floorY + 8.5 + Math.random() * 4.0;
      }

      this.dummyObj.position.set(l.x, l.y, l.z);
      this.dummyObj.rotation.set(l.rx, l.ry, l.rz);
      this.dummyObj.scale.setScalar(l.scale);
      this.dummyObj.updateMatrix();
      this.leafMesh.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.leafMesh.instanceMatrix.needsUpdate = true;

    // 2. Update floating golden dust motes
    const dustAttr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.dustPhases.length; i++) {
      const p = this.dustPhases[i];
      const bx = this.dustBasePos[i * 3];
      const by = this.dustBasePos[i * 3 + 1];
      const bz = this.dustBasePos[i * 3 + 2];
      dustAttr.setXYZ(
        i,
        bx + Math.sin(this.elapsed * 0.55 + p) * 0.6,
        by + Math.sin(this.elapsed * 0.85 + p * 1.7) * 0.45,
        bz + Math.cos(this.elapsed * 0.5 + p) * 0.6
      );
    }
    dustAttr.needsUpdate = true;

    // 3. Update rising Viral Determination spores in infected chambers
    const sporeAttr = this.sporePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.sporeChambers.length; i++) {
      const cid = this.sporeChambers[i];
      const ch = state.chambers[cid];
      const b = CHAMBER_SPECS[cid].bounds;
      if (!ch || ch.infection <= 14) {
        sporeAttr.setY(i, -999);
        continue;
      }
      this.sporeAges[i] += dt * (0.22 + (ch.infection / 100) * 0.35);
      if (this.sporeAges[i] >= 1) {
        this.sporeAges[i] = 0;
        sporeAttr.setX(i, b.x + (Math.random() - 0.5) * (b.w - 2.2));
        sporeAttr.setZ(i, b.z + (Math.random() - 0.5) * (b.d - 2.2));
      }
      const h = this.sporeAges[i] * 5.2;
      sporeAttr.setY(i, b.y + 0.15 + h);
    }
    sporeAttr.needsUpdate = true;

    // 4. Persistent Active Domain Dome
    const soul = state.soul;
    if (soul.activeDomainTimer > 0 && soul.activeDomainPos) {
      this.domainGroup.visible = true;
      const dy = getGroundElevation(soul.activeDomainPos.x, soul.activeDomainPos.z, state.corridors);
      this.domainGroup.position.set(soul.activeDomainPos.x, dy, soul.activeDomainPos.z);

      const fade = Math.min(1, soul.activeDomainTimer / 1.2);
      const pulse = 1 + Math.sin(this.elapsed * 4.0) * 0.035;
      this.domainGroup.scale.setScalar(pulse);
      this.domainRing.rotation.z = this.elapsed * 0.55;
      this.domainInnerRing.rotation.z = -this.elapsed * 0.9;

      if (soul.activeDomainType === 'pacifist') {
        this.domainDomeMat.color.setHex(0xffc987);
        this.domainRingMat.color.setHex(0xffe0a3);
      } else if (soul.activeDomainType === 'genocide') {
        this.domainDomeMat.color.setHex(0xc9001e);
        this.domainRingMat.color.setHex(0xff1a3c);
      } else {
        this.domainDomeMat.color.setHex(0xff2b55);
        this.domainRingMat.color.setHex(0xff6b8a);
      }
      this.domainDomeMat.opacity = 0.15 * fade;
      this.domainRingMat.opacity = 0.68 * fade;
    } else {
      this.domainGroup.visible = false;
    }

    // 5. Update Expanding Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.root.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const sc = r.startScale + (r.endScale - r.startScale) * easeOut;
      r.mesh.scale.setScalar(sc);
      r.mesh.position.y += r.riseSpeed * dt;
      r.mesh.rotation.z += r.spinSpeed * dt;
      r.mat.opacity = (1 - t) * 0.9;
    }

    // 6. Update Light Pillars
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const p = this.pillars[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.root.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mat.dispose();
        this.pillars.splice(i, 1);
        continue;
      }
      const t = p.age / p.maxAge;
      const expand = 0.75 + t * 0.65;
      p.mesh.scale.set(expand, 1 + t * 0.45, expand);
      p.mesh.rotation.y += dt * 1.4;
      p.mat.opacity = Math.sin(t * Math.PI) * 0.45;
    }

    // 7. Update Sweeping Crimson Slash Arcs
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.root.remove(s.group);
        s.group.traverse((c) => {
          if (c instanceof THREE.Mesh) c.geometry.dispose();
        });
        s.matOuter.dispose();
        s.matInner.dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const t = s.age / s.maxAge;
      const ease = 1 - Math.pow(1 - t, 2.5);
      s.group.rotation.y = s.startYaw + ease * s.sweepAngle;
      const sc = 0.85 + ease * 0.35;
      s.group.scale.setScalar(sc);
      const alpha = 1 - Math.pow(t, 1.4);
      s.matOuter.opacity = alpha * 0.85;
      s.matInner.opacity = alpha;
    }

    // 8. Update Particle Bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.root.remove(b.points);
        b.points.geometry.dispose();
        b.mat.dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const posAttr = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const dragFactor = Math.max(0.1, 1 - b.drag * dt);
      for (let k = 0; k < posAttr.count; k++) {
        b.velocities[k * 3] *= dragFactor;
        b.velocities[k * 3 + 1] = b.velocities[k * 3 + 1] * dragFactor - b.gravity * dt;
        b.velocities[k * 3 + 2] *= dragFactor;
        posAttr.setXYZ(
          k,
          posAttr.getX(k) + b.velocities[k * 3] * dt,
          posAttr.getY(k) + b.velocities[k * 3 + 1] * dt,
          posAttr.getZ(k) + b.velocities[k * 3 + 2] * dt
        );
      }
      posAttr.needsUpdate = true;
      b.mat.opacity = 1 - Math.pow(b.age / b.maxAge, 1.4);
    }

    // 9. Sync RTS Ground Beacons
    this.syncBeacons(state.beacons, state.corridors);

    // 9b. Update delicate glowing crimson ribbon trail behind Frisk's Alma de las Almas
    this.updateSoulRibbon(dt, state);

    // 10. Smooth exponentially-damped subtle camera shake
    if (this.shakeIntensity > 0.002) {
      this.shakeTime += dt * 42;
      this.shakeOffset.set(
        Math.sin(this.shakeTime * 1.1) * this.shakeIntensity,
        Math.cos(this.shakeTime * 1.45) * this.shakeIntensity * 0.65,
        Math.cos(this.shakeTime * 0.9) * this.shakeIntensity
      );
      this.shakeIntensity *= Math.exp(-dt * 8.5);
    } else {
      this.shakeIntensity = 0;
      this.shakeOffset.set(0, 0, 0);
    }
  }

  private updateSoulRibbon(dt: number, state: WorldState): void {
    const f = state.frisk;
    const soul = state.soul;
    const headX = f.pos.x - Math.sin(f.facing) * 0.38;
    const headY = f.pos.y + 2.38 + Math.sin(this.elapsed * 2.6) * 0.14;
    const headZ = f.pos.z - Math.cos(f.facing) * 0.38;

    if (!this.soulRibbonInit) {
      this.soulRibbonInit = true;
      for (const p of this.soulRibbonPoints) {
        p.set(headX, headY, headZ);
      }
    }

    // If Frisk teleported (e.g. save/load), reset ribbon cleanly
    const tdx = this.soulRibbonPoints[0].x - headX;
    const tdy = this.soulRibbonPoints[0].y - headY;
    const tdz = this.soulRibbonPoints[0].z - headZ;
    if (tdx * tdx + tdy * tdy + tdz * tdz > 64) {
      for (const p of this.soulRibbonPoints) {
        p.set(headX, headY, headZ);
      }
    }

    this.soulRibbonPoints[0].set(headX, headY, headZ);
    const followSpeed = f.dashingTimer > 0 ? 22 : 13;
    const alpha = Math.min(1, dt * followSpeed);
    for (let i = 1; i < this.soulRibbonPoints.length; i++) {
      this.soulRibbonPoints[i].lerp(this.soulRibbonPoints[i - 1], alpha);
    }

    const posAttr = this.soulRibbonGeo.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = this.soulRibbonGeo.getAttribute('color') as THREE.BufferAttribute;

    const dashBoost = f.dashingTimer > 0 ? 1.8 : 1.0;
    const surgeBoost = soul.recentSurgeTimer > 0 ? 1.4 : 1.0;
    const halfWidthBase = (0.17 + Math.min(0.12, (soul.tier - 1) * 0.02)) * dashBoost * surgeBoost;

    // Route-tinted crimson glow colors
    const headR = 1.0;
    const headG = soul.route === 'pacifist' ? 0.36 : soul.route === 'genocide' ? 0.08 : 0.18;
    const headB = soul.route === 'pacifist' ? 0.52 : soul.route === 'genocide' ? 0.16 : 0.32;

    const n = this.soulRibbonPoints.length;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const fade = Math.pow(1 - t, 1.65);
      const hw = halfWidthBase * fade;
      const p = this.soulRibbonPoints[i];
      const sway = Math.sin(this.elapsed * 4.5 - i * 0.55) * 0.04 * t;

      posAttr.setXYZ(i * 2, p.x, p.y + hw + sway, p.z);
      posAttr.setXYZ(i * 2 + 1, p.x, p.y - hw + sway, p.z);

      const intensity = fade * (f.dashingTimer > 0 ? 1.0 : 0.72);
      colAttr.setXYZ(i * 2, headR * intensity, headG * intensity, headB * intensity);
      colAttr.setXYZ(i * 2 + 1, 0.72 * intensity, 0.02 * intensity, 0.12 * intensity);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  private syncBeacons(beacons: BeaconMarker[], corridors: WorldState['corridors']): void {
    // Grow pool if needed
    while (this.beaconMeshes.length < beacons.length) {
      const g = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x7af0a8,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.92, 24), outerMat);
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = 0.08;
      g.add(outerRing);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x7af0a8,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 2.8, 10, 1, true), beamMat);
      beam.position.y = 1.45;
      g.add(beam);

      this.beaconGroup.add(g);
      this.beaconMeshes.push({ group: g, outerRing, outerMat, beam, beamMat });
    }

    for (let i = 0; i < this.beaconMeshes.length; i++) {
      const slot = this.beaconMeshes[i];
      if (i >= beacons.length) {
        slot.group.visible = false;
        continue;
      }
      const bk = beacons[i];
      slot.group.visible = true;
      const y = getGroundElevation(bk.pos.x, bk.pos.z, corridors);
      slot.group.position.set(bk.pos.x, y, bk.pos.z);

      const color =
        bk.kind === 'rally'
          ? 0x7af0a8
          : bk.kind === 'evacuate'
            ? 0x7cd4ff
            : bk.kind === 'purify'
              ? 0xffe082
              : 0xff2b55;
      const lifeRatio = Math.max(0, Math.min(1, bk.timer / Math.max(0.01, bk.maxTimer)));
      const pulse = 0.85 + Math.sin(this.elapsed * 8.0 + i) * 0.2;

      slot.outerMat.color.setHex(color);
      slot.outerMat.opacity = 0.75 * lifeRatio;
      slot.outerRing.scale.setScalar(pulse);
      slot.outerRing.rotation.z = this.elapsed * 2.2;

      slot.beamMat.color.setHex(color);
      slot.beamMat.opacity = 0.35 * lifeRatio;
    }
  }

  public dispose(): void {
    this.softGlowTex.dispose();
    this.pixelDustTex.dispose();

    this.leafMesh.geometry.dispose();
    (this.leafMesh.material as THREE.Material).dispose();
    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.sporePoints.geometry.dispose();
    (this.sporePoints.material as THREE.Material).dispose();

    this.soulRibbonGeo.dispose();
    this.soulRibbonMat.dispose();

    this.domainGroup.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.geometry.dispose();
      }
    });
    this.domainDomeMat.dispose();
    this.domainRingMat.dispose();

    for (const b of this.bursts) {
      b.points.geometry.dispose();
      b.mat.dispose();
    }
    for (const r of this.rings) {
      r.mesh.geometry.dispose();
      r.mat.dispose();
    }
    for (const p of this.pillars) {
      p.mesh.geometry.dispose();
      p.mat.dispose();
    }
    for (const s of this.slashes) {
      s.group.traverse((c) => {
        if (c instanceof THREE.Mesh) c.geometry.dispose();
      });
      s.matOuter.dispose();
      s.matInner.dispose();
    }
    for (const bk of this.beaconMeshes) {
      bk.outerRing.geometry.dispose();
      bk.outerMat.dispose();
      bk.beam.geometry.dispose();
      bk.beamMat.dispose();
    }

    this.root.parent?.remove(this.root);
  }
}
