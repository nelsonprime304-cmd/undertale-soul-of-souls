import * as THREE from 'three';
import type {
  ChamberId,
  RouteAlignment,
  Vec2,
  Vec3,
  WorldEvent,
  WorldState,
} from '../core/types.ts';
import { RUINS_PALETTE } from '../core/constants.ts';
import { CHAMBER_ORDER, CHAMBER_SPECS, INITIAL_CORRIDORS } from '../data/chambers.ts';
import { buildRuinsArchitecture, type RuinsArchitecture } from './ruinsGeometry.ts';
import {
  createFriskRig,
  createStructureRig,
  createUnitRig,
  disposeObject3D,
  updateFriskRig,
  updateStructureRig,
  updateUnitRig,
  type FriskRig,
  type StructureRig,
  type UnitRig,
} from './entities3d.ts';
import { RuinsEffectsManager } from './effects3d.ts';

const DEFAULT_YAW = 0.08;
const DEFAULT_PITCH = 0.78;
const DEFAULT_ZOOM = 20.5;
const MIN_PITCH = 0.44;
const MAX_PITCH = 1.18;
const MIN_ZOOM = 11.5;
const MAX_ZOOM = 34.0;

interface AtmospherePreset {
  bg: THREE.Color;
  fogDensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  dirColor: THREE.Color;
  dirIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
}

const ATMOSPHERE_PRESETS: Record<RouteAlignment, AtmospherePreset> = {
  neutral: {
    bg: new THREE.Color(0x0d0614),
    fogDensity: 0.0118,
    hemiSky: new THREE.Color(0xc299f2),
    hemiGround: new THREE.Color(0x0d0518),
    hemiIntensity: 0.44,
    dirColor: new THREE.Color(0xffe4c9),
    dirIntensity: 1.58,
    rimColor: new THREE.Color(0x8d63de),
    rimIntensity: 0.56,
  },
  pacifist: {
    bg: new THREE.Color(0x170d20),
    fogDensity: 0.0102,
    hemiSky: new THREE.Color(0xffe2c6),
    hemiGround: new THREE.Color(0x1c0d29),
    hemiIntensity: 0.54,
    dirColor: new THREE.Color(0xffebc2),
    dirIntensity: 1.72,
    rimColor: new THREE.Color(0xdca3f5),
    rimIntensity: 0.62,
  },
  genocide: {
    bg: new THREE.Color(0x10040b),
    fogDensity: 0.0148,
    hemiSky: new THREE.Color(0xb8587a),
    hemiGround: new THREE.Color(0x0a0208),
    hemiIntensity: 0.3,
    dirColor: new THREE.Color(0xffa6b8),
    dirIntensity: 1.46,
    rimColor: new THREE.Color(0xc41436),
    rimIntensity: 0.68,
  },
};

export class RuinsSceneController {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly fog: THREE.FogExp2;

  // Lighting rig
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly soulLight: THREE.PointLight;

  // World 3D subsystems
  private readonly architecture: RuinsArchitecture;
  private readonly friskRig: FriskRig;
  private readonly effects: RuinsEffectsManager;
  private readonly unitLayer: THREE.Group;
  private readonly structureLayer: THREE.Group;

  private readonly unitRigs = new Map<string, UnitRig>();
  private readonly structureRigs = new Map<string, StructureRig>();

  // Camera state
  private cameraYaw = DEFAULT_YAW;
  private targetYaw = DEFAULT_YAW;
  private cameraPitch = DEFAULT_PITCH;
  private targetPitch = DEFAULT_PITCH;
  private cameraZoom = DEFAULT_ZOOM;
  private targetZoom = DEFAULT_ZOOM;
  private readonly cameraTarget = new THREE.Vector3(-56, 0.8, 16);
  private titleCameraMode = true;

  // Helpers & Reusable Math Objects
  private readonly raycaster = new THREE.Raycaster();
  private readonly cutawayRaycaster = new THREE.Raycaster();
  private readonly occludedGroups = new Set<string>();
  private readonly friskTorsoVec = new THREE.Vector3();
  private readonly cutawayTargetVec = new THREE.Vector3();
  private readonly cutawayDirVec = new THREE.Vector3();
  private readonly cameraRightVec = new THREE.Vector3();
  private readonly ndc = new THREE.Vector2();
  private readonly projVec = new THREE.Vector3();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly planeHit = new THREE.Vector3();
  private readonly tmpColorA = new THREE.Color();
  private readonly tmpColorB = new THREE.Color();

  private elapsed = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;

    const width = Math.max(1, container.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, container.clientHeight || window.innerHeight || 720);

    // WebGLRenderer with crisp ACES Filmic tone mapping & soft shadows
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Deep Moody Ruins Fog
    this.scene = new THREE.Scene();
    const initAtmo = ATMOSPHERE_PRESETS.neutral;
    this.scene.background = initAtmo.bg.clone();
    this.fog = new THREE.FogExp2(initAtmo.bg.getHex(), initAtmo.fogDensity);
    this.scene.fog = this.fog;

    // Stylized Diorama Isometric-3D Camera
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.4, 240);

    // Dramatic Chiaroscuro Lighting Rig: Low Hemisphere Wash + Strong Angled Moonlight Shadow + Cool Rim + Crimson Soul Pool
    this.hemiLight = new THREE.HemisphereLight(
      initAtmo.hemiSky.getHex(),
      initAtmo.hemiGround.getHex(),
      initAtmo.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(initAtmo.dirColor.getHex(), initAtmo.dirIntensity);
    this.dirLight.position.set(-40, 26, 32);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 92;
    const shadowBound = 28;
    this.dirLight.shadow.camera.left = -shadowBound;
    this.dirLight.shadow.camera.right = shadowBound;
    this.dirLight.shadow.camera.top = shadowBound;
    this.dirLight.shadow.camera.bottom = -shadowBound;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.normalBias = 0.03;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(initAtmo.rimColor.getHex(), initAtmo.rimIntensity);
    this.rimLight.position.set(24, 15, -28);
    this.scene.add(this.rimLight);

    // Frisk's breathing crimson Alma de las Almas light pool illuminating nearby bump-mapped flagstones & walls
    this.soulLight = new THREE.PointLight(0xff2446, 3.0, 16.5, 1.45);
    this.soulLight.position.set(-56, 2.5, 16);
    this.scene.add(this.soulLight);

    // Build entire 8-chamber Ruins architecture
    this.architecture = buildRuinsArchitecture(INITIAL_CORRIDORS);
    this.scene.add(this.architecture.root);

    // Entity layers
    this.unitLayer = new THREE.Group();
    this.unitLayer.name = 'UnitsLayer';
    this.scene.add(this.unitLayer);

    this.structureLayer = new THREE.Group();
    this.structureLayer.name = 'StructuresLayer';
    this.scene.add(this.structureLayer);

    // Frisk & Alma de las Almas
    this.friskRig = createFriskRig();
    this.scene.add(this.friskRig.group);

    // Effects Manager
    this.effects = new RuinsEffectsManager(this.scene);
  }

  public setTitleCameraMode(active: boolean): void {
    this.titleCameraMode = active;
  }

  public orbitCamera(deltaYaw: number, deltaPitch = 0): void {
    this.targetYaw += deltaYaw;
    if (deltaPitch !== 0) {
      this.targetPitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.targetPitch + deltaPitch));
    }
  }

  public zoomCamera(delta: number): void {
    this.targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.targetZoom + delta));
  }

  public recenterCamera(): void {
    this.targetYaw = DEFAULT_YAW;
    this.targetPitch = DEFAULT_PITCH;
    this.targetZoom = DEFAULT_ZOOM;
  }

  public getCameraYaw(): number {
    return this.cameraYaw;
  }

  public handleWorldEvents(events: WorldEvent[], state: WorldState): void {
    if (this.disposed || events.length === 0) return;
    this.effects.handleEvents(events, state);
  }

  public syncWorld(state: WorldState, dtRaw: number): void {
    if (this.disposed) return;
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.1);
    this.elapsed += dt;

    // 1. Update Frisk & Alma de las Almas + Crimson Soul PointLight
    updateFriskRig(this.friskRig, state.frisk, state.soul, this.elapsed, dt, this.scene);
    this.updateSoulLight(state);

    // 2. Sync Units (create, swap on live Amalgamation mutation, update, remove dead)
    this.syncUnits(state, dt);

    // 3. Sync Tactical Structures
    this.syncStructures(state);

    // 4. Sync Corridors (retractable spike gates)
    this.syncSpikeGates(state, dt);

    // 5. Sync Chambers (goo overlays, hives, chamber lights)
    this.syncChambers(state);

    // 6. Sync Interactables (SAVE stars, candy bowl, pickups, switch lever, pedestals, Heavy Door)
    this.syncInteractables(state, dt);

    // 7. Animate Diorama Ambient Details (torches, music notes, smoke, sunbeam, city lights, trees)
    this.animateRuinsEnvironment();

    // 8. Route-Adaptive Atmospheric Lighting Shift
    this.syncAtmosphere(state.soul.route, dt);

    // 9. Update Particle & Event VFX + Beacons + Camera Shake
    this.effects.update(dt, state);

    // 10. Update Camera (Title Sweep vs Smooth Isometric-3D Follow) & Shadow Focus
    this.updateCamera(state, dt);

    // 11. Dynamic Foreground Wall Cutaway so Frisk & Alma de las Almas are NEVER occluded
    this.updateWallCutaway(state, dt);

    // 12. Render
    this.renderer.render(this.scene, this.camera);
  }

  private updateSoulLight(state: WorldState): void {
    const f = state.frisk.pos;
    const soul = state.soul;
    const surge = soul.recentSurgeTimer > 0 ? Math.min(1, soul.recentSurgeTimer / 2) : 0;
    const awake = soul.awakeningTimer > 0 ? 1 : 0;
    this.soulLight.position.set(f.x, f.y + 2.48, f.z);

    if (soul.route === 'pacifist') {
      this.soulLight.color.setHex(0xff527c);
    } else if (soul.route === 'genocide') {
      this.soulLight.color.setHex(0xff0a28);
    } else {
      this.soulLight.color.setHex(0xff2044);
    }

    const heartbeat = Math.pow(Math.max(0, Math.sin(this.elapsed * 3.4)), 4) * 0.65;
    const wave = Math.sin(this.elapsed * 2.1) * 0.25;
    this.soulLight.intensity =
      2.95 + Math.min(2.4, (soul.tier - 1) * 0.34) + surge * 3.0 + awake * 1.45 + heartbeat + wave;
    this.soulLight.distance = 16.5 + Math.min(10.5, (soul.tier - 1) * 1.35) + surge * 6.5;
  }

  private syncUnits(state: WorldState, dt: number): void {
    const aliveIds = new Set<string>();

    for (const unit of state.units) {
      if (!unit.alive) continue;
      aliveIds.add(unit.id);

      let rig = this.unitRigs.get(unit.id);
      if (rig && rig.kind !== unit.kind) {
        // Unit mutated LIVE into an Amalgamation (or was cured back!) — swap mesh cleanly
        const prevPos = rig.group.position.clone();
        this.unitLayer.remove(rig.group);
        disposeObject3D(rig.group);
        rig = createUnitRig(unit);
        rig.group.position.copy(prevPos);
        this.unitLayer.add(rig.group);
        this.unitRigs.set(unit.id, rig);
      } else if (!rig) {
        rig = createUnitRig(unit);
        rig.group.position.set(unit.pos.x, unit.pos.y, unit.pos.z);
        rig.modelGroup.rotation.y = unit.facing;
        this.unitLayer.add(rig.group);
        this.unitRigs.set(unit.id, rig);
      }

      updateUnitRig(rig, unit, this.elapsed, dt);
    }

    // Remove & dispose rigs of dead/despawned units
    for (const [id, rig] of this.unitRigs.entries()) {
      if (!aliveIds.has(id)) {
        this.unitLayer.remove(rig.group);
        disposeObject3D(rig.group);
        this.unitRigs.delete(id);
      }
    }
  }

  private syncStructures(state: WorldState): void {
    const activeIds = new Set<string>();
    for (const st of state.structures) {
      if (st.hp <= 0) continue;
      activeIds.add(st.id);
      let rig = this.structureRigs.get(st.id);
      if (!rig || rig.type !== st.type) {
        if (rig) {
          this.structureLayer.remove(rig.group);
          disposeObject3D(rig.group);
        }
        rig = createStructureRig(st);
        this.structureLayer.add(rig.group);
        this.structureRigs.set(st.id, rig);
      }
      updateStructureRig(rig, st, this.elapsed);
    }

    for (const [id, rig] of this.structureRigs.entries()) {
      if (!activeIds.has(id)) {
        this.structureLayer.remove(rig.group);
        disposeObject3D(rig.group);
        this.structureRigs.delete(id);
      }
    }
  }

  private syncSpikeGates(state: WorldState, dt: number): void {
    for (const cor of state.corridors) {
      if (!cor.hasSpikeGate) continue;
      const gate = this.architecture.spikeMeshes.get(cor.id);
      if (!gate) continue;

      const targetRaise = cor.spikesRaised ? 1 : 0;
      const current = (gate.userData.currentRaise as number | undefined) ?? targetRaise;
      const next = current + (targetRaise - current) * Math.min(1, dt * 8.5);
      gate.userData.currentRaise = next;

      const holder = gate.userData.spikesHolder as THREE.Group | undefined;
      if (holder) {
        holder.position.y = -1.32 + next * 1.37;
      }
    }
  }

  private syncChambers(state: WorldState): void {
    for (const id of CHAMBER_ORDER) {
      const ch = state.chambers[id];
      const spec = CHAMBER_SPECS[id];
      if (!ch) continue;

      const infNorm = Math.max(0, Math.min(1, ch.infection / 100));

      // 1) Organic Viral Determination goo overlays
      const goos = this.architecture.gooOverlays.get(id);
      if (goos) {
        for (const goo of goos) {
          const threshold = (goo.userData.threshold as number) ?? 0;
          const phase = (goo.userData.phase as number) ?? 0;
          const localDensity = Math.max(0, Math.min(1, (infNorm - threshold * 0.65) / (1 - threshold * 0.65)));

          if (ch.infection <= 0.5 || localDensity <= 0.01) {
            goo.visible = false;
          } else {
            goo.visible = true;
            const pulse = 1 + Math.sin(this.elapsed * 2.4 + phase) * 0.055;
            const sc = (0.35 + localDensity * 0.78) * pulse;
            goo.scale.set(sc, sc, 1);
            const mat = goo.material as THREE.MeshStandardMaterial;
            mat.opacity = Math.min(0.88, localDensity * 0.85);
            mat.emissiveIntensity = 0.28 + localDensity * 0.65 + Math.sin(this.elapsed * 3.2 + phase) * 0.12;
          }
        }
      }

      // 2) Viral Determination Hives
      const hive = this.architecture.hiveMeshes.get(id);
      if (hive) {
        const activeCluster = hive.userData.activeCluster as THREE.Group | undefined;
        const purifiedRemnant = hive.userData.purifiedRemnant as THREE.Group | undefined;
        if (activeCluster && purifiedRemnant) {
          if (ch.hiveAlive) {
            activeCluster.visible = true;
            purifiedRemnant.visible = false;
            const hpRatio = ch.hiveMaxHp > 0 ? Math.max(0.25, ch.hiveHp / ch.hiveMaxHp) : 1;
            const throb = 1 + Math.sin(this.elapsed * 3.8 + id.length) * 0.06;
            activeCluster.scale.setScalar((0.55 + hpRatio * 0.45) * throb);
            const core = activeCluster.userData.core as THREE.Mesh | undefined;
            if (core) {
              core.rotation.y = this.elapsed * 1.4;
              core.position.y = 2.35 + Math.sin(this.elapsed * 2.8) * 0.14;
            }
          } else {
            activeCluster.visible = false;
            purifiedRemnant.visible = true;
          }
        }
      }

      // 3) Chamber Point Lights (subtle flicker + infection tint vs purified warm sanctuary glow!)
      const light = this.architecture.chamberLights.get(id);
      if (light) {
        const flicker = Math.sin(this.elapsed * 5.2 + spec.bounds.x) * 0.09;
        this.tmpColorA.setHex(spec.lightColor);
        if (ch.purified) {
          this.tmpColorB.setHex(RUINS_PALETTE.sanctuaryWarm);
          this.tmpColorA.lerp(this.tmpColorB, 0.5);
          light.intensity = 2.65 + flicker;
        } else if (infNorm > 0.35) {
          this.tmpColorB.setHex(0xff426c);
          this.tmpColorA.lerp(this.tmpColorB, (infNorm - 0.35) * 0.78);
          light.intensity = 2.0 + infNorm * 0.45 + flicker;
        } else {
          light.intensity = 2.25 + flicker;
        }
        light.color.copy(this.tmpColorA);
      }

      // 4) Subtle eerie purple-crimson drifting floor mist in deeply infected chambers
      const mist = this.architecture.animated.infectedMistLayers.get(id);
      if (mist) {
        if (ch.infection <= 22) {
          mist.visible = false;
        } else {
          mist.visible = true;
          const mistStrength = Math.min(1, (ch.infection - 22) / 78);
          const mat = mist.material as THREE.MeshBasicMaterial;
          mat.opacity = (0.08 + mistStrength * 0.22) * (0.88 + Math.sin(this.elapsed * 1.4 + spec.bounds.z) * 0.12);
          if (mat.map) {
            mat.map.offset.x = (this.elapsed * 0.022 + spec.bounds.x * 0.03) % 1;
            mat.map.offset.y = (this.elapsed * 0.014 + spec.bounds.z * 0.03) % 1;
          }
        }
      }
    }
  }

  private syncInteractables(state: WorldState, dt: number): void {
    const occupiedPedestals = new Set(state.structures.filter((s) => s.hp > 0).map((s) => s.pedestalId));

    // Check if spike gates are currently raised for the switch visual
    const spikesRaised = state.corridors.some((c) => c.hasSpikeGate && c.spikesRaised);

    for (const item of state.interactables) {
      const group = this.architecture.interactableMeshes.get(item.id);
      if (!group) continue;

      switch (item.type) {
        case 'pickup_ribbon':
        case 'pickup_knife': {
          const vis = group.userData.pickupVisual as THREE.Object3D | undefined;
          const glint = group.userData.pickupGlint as THREE.Object3D | undefined;
          if (vis) vis.visible = !item.activated;
          if (glint) glint.visible = !item.activated;
          break;
        }

        case 'pie_table': {
          const pie = group.userData.pieGroup as THREE.Object3D | undefined;
          if (pie) pie.visible = !item.activated;
          break;
        }

        case 'candy_bowl': {
          const candies = group.userData.candies as THREE.Mesh[] | undefined;
          const bowlGroup = group.userData.bowlGroup as THREE.Group | undefined;
          if (candies) {
            const remaining = Math.max(0, candies.length - item.uses);
            candies.forEach((c, idx) => {
              c.visible = idx < remaining;
            });
          }
          if (bowlGroup) {
            const tipped = item.uses >= 4 ? 0.55 : 0;
            bowlGroup.rotation.z += (tipped - bowlGroup.rotation.z) * Math.min(1, dt * 6);
          }
          break;
        }

        case 'puzzle_switch': {
          const pivot = group.userData.leverPivot as THREE.Group | undefined;
          const ind = group.userData.indicatorMesh as THREE.Mesh | undefined;
          if (pivot) {
            const targetAngle = spikesRaised ? -0.55 : 0.45;
            pivot.rotation.x += (targetAngle - pivot.rotation.x) * Math.min(1, dt * 9);
          }
          if (ind) {
            ind.rotation.y = this.elapsed * 2.2;
            const mat = ind.material as THREE.MeshStandardMaterial;
            if (spikesRaised) {
              mat.color.setHex(0xff5470);
              mat.emissive.setHex(0xff1e46);
            } else {
              mat.color.setHex(0x62f5a8);
              mat.emissive.setHex(0x30d480);
            }
          }
          break;
        }

        case 'pedestal': {
          const runeRing = group.userData.runeRing as THREE.Mesh | undefined;
          if (runeRing) {
            const occupied = occupiedPedestals.has(item.id);
            const selected = state.selectedPedestalId === item.id;
            runeRing.visible = !occupied;
            if (!occupied) {
              runeRing.rotation.z = this.elapsed * (selected ? 2.4 : 0.7);
              const mat = runeRing.material as THREE.MeshBasicMaterial;
              mat.color.setHex(selected ? 0xffe066 : 0xd19eff);
              mat.opacity = selected ? 0.85 : 0.45 + Math.sin(this.elapsed * 3) * 0.12;
              const s = selected ? 1.18 + Math.sin(this.elapsed * 6) * 0.08 : 1.0;
              runeRing.scale.setScalar(s);
            }
          }
          break;
        }

        case 'heavy_door': {
          const emblemMat = this.architecture.heavyDoorGroup.userData
            .emblemMat as THREE.MeshStandardMaterial | undefined;
          if (emblemMat) {
            const purifiedCount = CHAMBER_ORDER.filter((cid) => state.chambers[cid]?.purified).length;
            const pulse = 0.65 + Math.sin(this.elapsed * 2.6) * 0.25 + purifiedCount * 0.14;
            emblemMat.emissiveIntensity = pulse;
            if (state.soul.route === 'genocide') {
              emblemMat.emissive.setHex(0xff1e3c);
            } else if (state.soul.route === 'pacifist') {
              emblemMat.emissive.setHex(0xffd27d);
            } else {
              emblemMat.emissive.setHex(0x9b5de5);
            }
          }
          break;
        }

        default:
          break;
      }
    }
  }

  private animateRuinsEnvironment(): void {
    const anim = this.architecture.animated;
    const t = this.elapsed;

    // Flickering torch & brazier flames + radial halo sprites + warm PointLight pools
    for (const tf of anim.torchFlames) {
      const f =
        0.9 +
        Math.sin(t * 10.5 + tf.phase) * 0.13 +
        Math.cos(t * 17.3 + tf.phase * 1.7) * 0.08 +
        Math.sin(t * 5.1 + tf.phase * 0.6) * 0.05;
      tf.mesh.scale.set(0.95 + (f - 0.9) * 0.42, tf.baseScaleY * f, 0.95 + (f - 0.9) * 0.42);
      if (tf.halo) {
        const baseS = tf.halo.userData.baseScale ?? (tf.halo.userData.baseScale = tf.halo.scale.x);
        const hs = baseS * (0.92 + (f - 0.85) * 0.55);
        tf.halo.scale.set(hs, hs, 1);
        (tf.halo.material as THREE.SpriteMaterial).opacity = 0.56 + (f - 0.75) * 0.5;
      }
      if (tf.light) {
        tf.light.intensity = 1.55 + (f - 0.75) * 1.35;
      }
    }

    // Subtle drifting purple-violet mist layers in the Balcony chasm
    for (const cm of anim.chasmMistPlanes) {
      const mat = cm.mesh.material as THREE.MeshBasicMaterial;
      if (mat.map) {
        mat.map.offset.x = (t * 0.018 * cm.speed + cm.phase * 0.1) % 1;
        mat.map.offset.y = (t * 0.011 * cm.speed + cm.phase * 0.07) % 1;
      }
      cm.mesh.position.x = cm.baseX + Math.sin(t * 0.14 + cm.phase) * 2.2;
      cm.mesh.position.z = cm.baseZ + Math.cos(t * 0.11 + cm.phase) * 1.6;
    }

    // Floating 3D eighth-note music glyphs in Napstablook's clearing
    for (const note of anim.musicNotes) {
      note.group.position.y = note.baseY + Math.sin(t * 1.9 + note.phase) * 0.28;
      note.group.rotation.y = Math.sin(t * 0.8 + note.phase) * 0.45;
    }

    // Toriel's cozy chimney smoke puffs drifting upward
    for (const sp of anim.smokePuffs) {
      const cycle = (t * 0.18 + sp.phase) % 1;
      sp.mesh.position.set(
        sp.origin.x + Math.sin(t * 0.9 + sp.phase * 6) * (0.25 + cycle * 0.65),
        sp.origin.y + cycle * 3.8,
        sp.origin.z + Math.cos(t * 0.7 + sp.phase * 5) * (0.2 + cycle * 0.4)
      );
      const sc = 0.6 + cycle * 1.35;
      sp.mesh.scale.setScalar(sc);
      const mat = sp.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(cycle * Math.PI) * 0.3;
    }

    // Flowerbed volumetric sunbeam gentle shimmer
    anim.sunbeams.forEach((beam, idx) => {
      const mat = beam.material as THREE.MeshBasicMaterial;
      mat.opacity = (idx === 0 ? 0.14 : 0.21) + Math.sin(t * 1.3 + idx) * 0.03;
    });

    // Distant Old Ruins City lights gentle twinkle
    for (const cl of anim.cityLights) {
      const s = 0.85 + Math.sin(t * 2.2 + cl.phase) * 0.25;
      cl.mesh.scale.setScalar(s);
    }

    // Autumn tree canopy gentle breeze sway
    for (const canopy of anim.autumnTrees) {
      canopy.rotation.z = Math.sin(t * 1.1) * 0.035;
      canopy.rotation.x = Math.cos(t * 0.85) * 0.025;
    }

    // Iconic spinning golden SAVE stars
    for (const star of anim.saveStars) {
      star.rotation.y = t * 1.5;
      star.position.y = 1.05 + Math.sin(t * 2.8) * 0.12;
    }

    // Floating pickup props (Faded Ribbon, Toy Knife)
    for (const fp of anim.floatingPickups) {
      fp.mesh.rotation.y = t * 1.6 + fp.phase;
      fp.mesh.position.y = fp.baseY + Math.sin(t * 2.6 + fp.phase) * 0.12;
    }
  }

  private syncAtmosphere(route: RouteAlignment, dt: number): void {
    const preset = ATMOSPHERE_PRESETS[route];
    const alpha = Math.min(1, dt * 1.6);

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(preset.bg, alpha);
    }
    this.fog.color.lerp(preset.bg, alpha);
    this.fog.density += (preset.fogDensity - this.fog.density) * alpha;

    this.hemiLight.color.lerp(preset.hemiSky, alpha);
    this.hemiLight.groundColor.lerp(preset.hemiGround, alpha);
    this.hemiLight.intensity += (preset.hemiIntensity - this.hemiLight.intensity) * alpha;

    this.dirLight.color.lerp(preset.dirColor, alpha);
    this.dirLight.intensity += (preset.dirIntensity - this.dirLight.intensity) * alpha;

    this.rimLight.color.lerp(preset.rimColor, alpha);
    this.rimLight.intensity += (preset.rimIntensity - this.rimLight.intensity) * alpha;
  }

  private updateCamera(state: WorldState, dt: number): void {
    const smooth = Math.min(1, dt * 7.0);

    if (this.titleCameraMode) {
      // Cinematic sweeping diorama orbit overlooking Flowerbed sunbeam + Entrance double steps!
      const sweepAngle = Math.sin(this.elapsed * 0.22) * 0.48 + 0.12;
      const focusX = -44.5 + Math.sin(this.elapsed * 0.16) * 8.5;
      const focusY = 1.2;
      const focusZ = 15.8 + Math.cos(this.elapsed * 0.18) * 2.2;
      this.cameraTarget.lerp(this.projVec.set(focusX, focusY, focusZ), Math.min(1, dt * 2.5));

      const dist = 25.5;
      const pitch = 0.62 + Math.sin(this.elapsed * 0.14) * 0.08;
      const horiz = Math.cos(pitch) * dist;
      this.camera.position.set(
        this.cameraTarget.x + Math.sin(sweepAngle) * horiz,
        this.cameraTarget.y + Math.sin(pitch) * dist,
        this.cameraTarget.z + Math.cos(sweepAngle) * horiz
      );
      this.camera.lookAt(this.cameraTarget);
    } else {
      // Smooth damped isometric-3D follow camera tracking Frisk
      this.cameraYaw += (this.targetYaw - this.cameraYaw) * smooth;
      this.cameraPitch += (this.targetPitch - this.cameraPitch) * smooth;
      this.cameraZoom += (this.targetZoom - this.cameraZoom) * smooth;

      const f = state.frisk.pos;
      const followSmooth = Math.min(1, dt * 6.5);
      this.cameraTarget.x += (f.x - this.cameraTarget.x) * followSmooth;
      this.cameraTarget.y += (f.y + 0.85 - this.cameraTarget.y) * followSmooth;
      this.cameraTarget.z += (f.z - this.cameraTarget.z) * followSmooth;

      const horizDist = Math.cos(this.cameraPitch) * this.cameraZoom;
      const vertDist = Math.sin(this.cameraPitch) * this.cameraZoom;
      const shake = this.effects.getShakeOffset();

      this.camera.position.set(
        this.cameraTarget.x + Math.sin(this.cameraYaw) * horizDist + shake.x,
        this.cameraTarget.y + vertDist + shake.y,
        this.cameraTarget.z + Math.cos(this.cameraYaw) * horizDist + shake.z
      );
      this.camera.lookAt(
        this.cameraTarget.x + shake.x * 0.35,
        this.cameraTarget.y + shake.y * 0.35,
        this.cameraTarget.z + shake.z * 0.35
      );
    }

    this.camera.updateMatrixWorld();

    // Keep shadow map frustum tightly centered on active view area for tack-sharp shadows everywhere!
    this.dirLight.target.position.copy(this.cameraTarget);
    this.dirLight.position.set(
      this.cameraTarget.x - 15,
      this.cameraTarget.y + 25,
      this.cameraTarget.z + 15
    );
  }

  /**
   * Raycasts from camera toward Frisk's torso (plus subtle shoulder offsets) every frame and
   * smoothly fades any obstructing room/corridor walls or doorway archways down to ~0.24 opacity
   * so Frisk and the Alma de las Almas are NEVER occluded.
   */
  private updateWallCutaway(state: WorldState, dt: number): void {
    this.occludedGroups.clear();

    if (!this.titleCameraMode && this.architecture.cutawayWalls.length > 0) {
      const f = state.frisk.pos;
      this.friskTorsoVec.set(f.x, f.y + 1.1, f.z);

      // Camera right vector for gentle shoulder-width sightline clearance
      this.cameraRightVec.set(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();

      const offsets = [0, -0.5, 0.5];
      for (const off of offsets) {
        this.cutawayTargetVec.copy(this.friskTorsoVec).addScaledVector(this.cameraRightVec, off);
        this.cutawayDirVec.subVectors(this.cutawayTargetVec, this.camera.position);
        const dist = this.cutawayDirVec.length();
        if (dist <= 0.8) continue;
        this.cutawayDirVec.divideScalar(dist);

        this.cutawayRaycaster.set(this.camera.position, this.cutawayDirVec);
        this.cutawayRaycaster.near = 0.2;
        this.cutawayRaycaster.far = Math.max(0.5, dist - 0.55);

        const hits = this.cutawayRaycaster.intersectObjects(this.architecture.cutawayWalls, false);
        for (const hit of hits) {
          const gid = hit.object.userData.cutawayGroupId;
          if (typeof gid === 'string') {
            this.occludedGroups.add(gid);
          }
        }
      }
    }

    const fadeLerp = Math.min(1, dt * 10.5);
    for (const wall of this.architecture.cutawayWalls) {
      const gid = wall.userData.cutawayGroupId as string | undefined;
      const targetOp = gid && this.occludedGroups.has(gid) ? 0.24 : 1.0;
      const prevOp = (wall.userData.cutawayOpacity as number | undefined) ?? 1.0;
      const nextOp = prevOp + (targetOp - prevOp) * fadeLerp;
      if (Math.abs(nextOp - prevOp) < 0.0005 && (nextOp === 1.0 || Math.abs(nextOp - targetOp) < 0.002)) {
        continue;
      }
      wall.userData.cutawayOpacity = nextOp;

      const mat = wall.material;
      if (!Array.isArray(mat) && mat instanceof THREE.MeshStandardMaterial) {
        if (nextOp < 0.985) {
          const wasOpaque = !mat.transparent;
          mat.transparent = true;
          mat.depthWrite = false;
          mat.opacity = nextOp;
          if (wasOpaque) mat.needsUpdate = true;
        } else {
          mat.opacity = 1.0;
          if (mat.transparent) {
            mat.transparent = false;
            mat.depthWrite = true;
            mat.needsUpdate = true;
          }
        }
      }
    }
  }

  public pickWorldTarget(
    clientX: number,
    clientY: number,
    state: WorldState
  ): { groundPoint: Vec2 | null; unitId: string | null; interactableId: string | null } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { groundPoint: null, unitId: null, interactableId: null };
    }

    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);

    let unitId: string | null = null;
    let interactableId: string | null = null;
    let groundPoint: Vec2 | null = null;

    // 1) Raycast alive unit meshes
    const unitHits = this.raycaster.intersectObjects(this.unitLayer.children, true);
    for (const hit of unitHits) {
      let cur: THREE.Object3D | null = hit.object;
      while (cur && cur !== this.unitLayer) {
        if (typeof cur.userData.unitId === 'string') {
          unitId = cur.userData.unitId;
          const unit = state.units.find((u) => u.id === unitId);
          groundPoint = unit ? { x: unit.pos.x, z: unit.pos.z } : { x: hit.point.x, z: hit.point.z };
          break;
        }
        cur = cur.parent;
      }
      if (unitId) break;
    }

    // 2) Raycast visible interactable meshes & active hives
    if (!unitId) {
      const interactableRoots: THREE.Object3D[] = [];
      for (const item of state.interactables) {
        if ((item.type === 'pickup_ribbon' || item.type === 'pickup_knife') && item.activated) {
          continue;
        }
        const g = this.architecture.interactableMeshes.get(item.id);
        if (g && g.visible) interactableRoots.push(g);
      }
      for (const cid of CHAMBER_ORDER) {
        if (state.chambers[cid]?.hiveAlive) {
          const h = this.architecture.hiveMeshes.get(cid);
          if (h && h.visible) interactableRoots.push(h);
        }
      }

      const intHits = this.raycaster.intersectObjects(interactableRoots, true);
      for (const hit of intHits) {
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (typeof cur.userData.interactableId === 'string') {
            interactableId = cur.userData.interactableId;
            const foundInt = state.interactables.find((it) => it.id === interactableId);
            groundPoint = foundInt
              ? { x: foundInt.pos.x, z: foundInt.pos.z }
              : { x: hit.point.x, z: hit.point.z };
            break;
          }
          cur = cur.parent;
        }
        if (interactableId) break;
      }
    }

    // 3) Raycast floor meshes when ground was clicked directly
    if (!groundPoint) {
      const floorHits = this.raycaster.intersectObjects(this.architecture.floorMeshes, false);
      if (floorHits.length > 0) {
        groundPoint = { x: floorHits[0].point.x, z: floorHits[0].point.z };
      } else {
        // Clean fallback onto horizontal plane at current chamber's elevation
        const chamberY = CHAMBER_SPECS[state.frisk.currentChamber]?.bounds.y ?? state.frisk.pos.y;
        this.groundPlane.constant = -chamberY;
        if (this.raycaster.ray.intersectPlane(this.groundPlane, this.planeHit)) {
          groundPoint = { x: this.planeHit.x, z: this.planeHit.z };
        }
      }
    }

    return { groundPoint, unitId, interactableId };
  }

  public projectToScreen(pos: Vec3): { x: number; y: number; visible: boolean } {
    const width = this.container.clientWidth || this.renderer.domElement.clientWidth || 1;
    const height = this.container.clientHeight || this.renderer.domElement.clientHeight || 1;

    this.projVec.set(pos.x, pos.y, pos.z).project(this.camera);
    const x = (this.projVec.x * 0.5 + 0.5) * width;
    const y = (-this.projVec.y * 0.5 + 0.5) * height;
    const visible =
      this.projVec.z >= -1 &&
      this.projVec.z <= 1 &&
      x >= -100 &&
      x <= width + 100 &&
      y >= -100 &&
      y <= height + 100;

    return { x, y, visible };
  }

  public resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.effects.dispose();

    for (const rig of this.unitRigs.values()) {
      disposeObject3D(rig.group);
    }
    this.unitRigs.clear();

    for (const rig of this.structureRigs.values()) {
      disposeObject3D(rig.group);
    }
    this.structureRigs.clear();

    disposeObject3D(this.friskRig.group);
    for (const g of this.friskRig.dashAfterimages) {
      g.mesh.geometry.dispose();
      g.mat.dispose();
      g.mesh.parent?.remove(g.mesh);
    }
    const disposedTrailGeos = new Set<THREE.BufferGeometry>();
    for (const m of this.friskRig.soulTrailMotes) {
      if (!disposedTrailGeos.has(m.mesh.geometry)) {
        m.mesh.geometry.dispose();
        disposedTrailGeos.add(m.mesh.geometry);
      }
      m.mat.dispose();
      m.mesh.parent?.remove(m.mesh);
    }

    disposeObject3D(this.architecture.root);

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
