import * as THREE from 'three';
import type { ChamberId, CorridorSpec } from '../core/types.ts';
import { RUINS_PALETTE } from '../core/constants.ts';
import {
  CHAMBER_ORDER,
  CHAMBER_SPECS,
  createInitialInteractables,
} from '../data/chambers.ts';

export interface RuinsAnimatedRefs {
  torchFlames: Array<{
    mesh: THREE.Mesh;
    baseScaleY: number;
    phase: number;
    light?: THREE.PointLight;
    halo?: THREE.Sprite;
  }>;
  musicNotes: Array<{ group: THREE.Group; baseY: number; phase: number }>;
  smokePuffs: Array<{ mesh: THREE.Mesh; origin: THREE.Vector3; phase: number }>;
  sunbeams: THREE.Mesh[];
  cityLights: Array<{ mesh: THREE.Mesh; phase: number }>;
  autumnTrees: THREE.Group[];
  saveStars: THREE.Group[];
  floatingPickups: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }>;
  chasmMistPlanes: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }>;
  infectedMistLayers: Map<ChamberId, THREE.Mesh>;
}

export interface RuinsArchitecture {
  root: THREE.Group;
  floorMeshes: THREE.Mesh[];
  cutawayWalls: THREE.Mesh[];
  spikeMeshes: Map<string, THREE.Group>;
  hiveMeshes: Map<ChamberId, THREE.Group>;
  chamberLights: Map<ChamberId, THREE.PointLight>;
  gooOverlays: Map<ChamberId, THREE.Mesh[]>;
  interactableMeshes: Map<string, THREE.Group>;
  heavyDoorGroup: THREE.Group;
  animated: RuinsAnimatedRefs;
}

// ---------------------------------------------------------------------------
// Deterministic mini-hash for procedural textures & props
// ---------------------------------------------------------------------------
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function configurePixelTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  nearest = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (nearest) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  } else {
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  tex.needsUpdate = true;
  return tex;
}

function configureLinearDataTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Procedural CanvasTexture Generators
// ---------------------------------------------------------------------------

/** Classic Undertale Ruins purple stone bricks (#5c3663 / #3b2242) with crisp beveled mortar */
export function createRuinsBrickTexture(repeatX = 2, repeatY = 1): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);

  // Recessed deep mortar base
  ctx.fillStyle = '#24132b';
  ctx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows; // 32
  const brickW = 64;

  for (let r = 0; r < rows; r++) {
    const offsetX = (r % 2) * (brickW / 2);
    const y = r * rowH;
    for (let c = -1; c <= 2; c++) {
      const x = c * brickW + offsetX;
      const v = hash2(c + 13, r + 7);
      const baseColors = ['#5c3663', '#54305b', '#633b6b', '#4d2c54'];
      const fill = baseColors[Math.floor(v * baseColors.length)];

      // Brick face inside mortar
      const bx = x + 3;
      const by = y + 3;
      const bw = brickW - 6;
      const bh = rowH - 6;

      ctx.fillStyle = fill;
      ctx.fillRect(bx, by, bw, bh);

      // Top & left crisp stone bevel highlight
      ctx.fillStyle = '#7d4c85';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillRect(bx, by, 3, bh);

      // Bottom & right deep bevel shadow
      ctx.fillStyle = '#3b2242';
      ctx.fillRect(bx, by + bh - 3, bw, 3);
      ctx.fillRect(bx + bw - 3, by, 3, bh);

      // Tactile pixel speckle & weathering
      for (let i = 0; i < 10; i++) {
        const px = bx + 4 + Math.floor(hash2(c * 17 + i, r * 29 + 1) * (bw - 8));
        const py = by + 4 + Math.floor(hash2(c * 31 + 2, r * 19 + i) * (bh - 8));
        ctx.fillStyle = i % 2 === 0 ? '#6e4277' : '#44264c';
        ctx.fillRect(px, py, 2, 2);
      }

      // Occasional hairline crack
      if (v > 0.72) {
        ctx.fillStyle = '#2e1836';
        const cx = bx + 14 + Math.floor(v * 20);
        ctx.fillRect(cx, by + 3, 2, 8);
        ctx.fillRect(cx + 2, by + 9, 4, 2);
        ctx.fillRect(cx + 4, by + 11, 2, 6);
      }
    }
  }

  // Subtle creeping violet-moss vines along mortar line
  ctx.fillStyle = '#3c5442';
  for (let i = 0; i < 6; i++) {
    const vx = Math.floor(hash2(i, 99) * size);
    const vy = Math.floor(hash2(99, i) * 4) * rowH;
    ctx.fillRect(vx, vy, 6, 3);
    ctx.fillRect(vx + 2, vy + 3, 4, 3);
  }

  return configurePixelTexture(canvas, repeatX, repeatY, true);
}

/** Purple Ruins flagstone tile floor with Undertale geometric inlaid borders */
export function createRuinsFloorTexture(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);

  ctx.fillStyle = '#291730';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles; // 32

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x = tx * step;
      const y = ty * step;
      const alt = (tx + ty) % 2 === 0;
      const jitter = hash2(tx * 5 + 3, ty * 11 + 1);

      ctx.fillStyle = alt ? '#4f2f58' : '#46284f';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);

      // Inner framed Ruins tile inset
      ctx.fillStyle = alt ? '#5b3665' : '#51305b';
      ctx.fillRect(x + 5, y + 5, step - 10, step - 10);

      // Subtle bevel
      ctx.fillStyle = '#6f4378';
      ctx.fillRect(x + 2, y + 2, step - 4, 2);
      ctx.fillRect(x + 2, y + 2, 2, step - 4);

      ctx.fillStyle = '#361d3e';
      ctx.fillRect(x + 2, y + step - 4, step - 4, 2);
      ctx.fillRect(x + step - 4, y + 2, 2, step - 4);

      // Occasional tiny geometric diamond engraving in center
      if (jitter > 0.65) {
        ctx.fillStyle = '#3f2247';
        ctx.fillRect(x + 14, y + 12, 4, 8);
        ctx.fillRect(x + 12, y + 14, 8, 4);
      }

      // Micro stone texture
      for (let i = 0; i < 4; i++) {
        const px = x + 6 + Math.floor(hash2(tx * 13 + i, ty * 7 + i) * 18);
        const py = y + 6 + Math.floor(hash2(tx * 19 + i, ty * 23 + i) * 18);
        ctx.fillStyle = i % 2 === 0 ? '#653d6f' : '#3d2146';
        ctx.fillRect(px, py, 2, 2);
      }
    }
  }

  return configurePixelTexture(canvas, repeatX, repeatY, true);
}

/** Matching procedural bump map for purple Ruins bricks (deep recessed mortar, chipped bevels, hairline cracks) */
export function createRuinsBrickBumpTexture(repeatX = 2, repeatY = 1): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);

  // Deep recessed mortar grooves
  ctx.fillStyle = '#141414';
  ctx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  const brickW = 64;

  for (let r = 0; r < rows; r++) {
    const offsetX = (r % 2) * (brickW / 2);
    const y = r * rowH;
    for (let c = -1; c <= 2; c++) {
      const x = c * brickW + offsetX;
      const v = hash2(c + 13, r + 7);
      const bx = x + 3;
      const by = y + 3;
      const bw = brickW - 6;
      const bh = rowH - 6;

      // Sloped outer stone bevel
      ctx.fillStyle = '#8a8a8a';
      ctx.fillRect(bx, by, bw, bh);

      // Raised chiseled face
      const faceVal = Math.floor(175 + v * 35);
      ctx.fillStyle = `rgb(${faceVal},${faceVal},${faceVal})`;
      ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

      // Crisp upper-left beveled edge ridge
      ctx.fillStyle = '#efefef';
      ctx.fillRect(bx + 2, by + 2, bw - 4, 2);
      ctx.fillRect(bx + 2, by + 2, 2, bh - 4);

      // Tactile chipped pits & rough stone grain
      for (let i = 0; i < 14; i++) {
        const px = bx + 4 + Math.floor(hash2(c * 17 + i, r * 29 + 1) * (bw - 8));
        const py = by + 4 + Math.floor(hash2(c * 31 + 2, r * 19 + i) * (bh - 8));
        ctx.fillStyle = i % 3 === 0 ? '#5c5c5c' : '#dcdcdc';
        ctx.fillRect(px, py, 2, 2);
      }

      // Matching recessed hairline crack
      if (v > 0.72) {
        ctx.fillStyle = '#202020';
        const cx = bx + 14 + Math.floor(v * 20);
        ctx.fillRect(cx, by + 3, 2, 8);
        ctx.fillRect(cx + 2, by + 9, 4, 2);
        ctx.fillRect(cx + 4, by + 11, 2, 6);
      }
    }
  }

  return configureLinearDataTexture(canvas, repeatX, repeatY);
}

/** Matching procedural roughness map for Ruins bricks (matte dusty mortar vs softly satin stone faces) */
export function createRuinsBrickRoughnessTexture(repeatX = 2, repeatY = 1): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);

  // Very matte mortar (~0.96 roughness)
  ctx.fillStyle = '#f5f5f5';
  ctx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  const brickW = 64;

  for (let r = 0; r < rows; r++) {
    const offsetX = (r % 2) * (brickW / 2);
    const y = r * rowH;
    for (let c = -1; c <= 2; c++) {
      const x = c * brickW + offsetX;
      const v = hash2(c + 13, r + 7);
      const bx = x + 3;
      const by = y + 3;
      const bw = brickW - 6;
      const bh = rowH - 6;

      // Damp satin stone faces (~0.58..0.76 roughness) catching crimson Soul & warm torch reflections
      const rVal = Math.floor(152 + v * 42);
      ctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);

      // Slightly smoother weathered stone centers
      const centerVal = Math.max(122, rVal - 24);
      ctx.fillStyle = `rgb(${centerVal},${centerVal},${centerVal})`;
      ctx.fillRect(bx + 7, by + 6, bw - 14, bh - 12);
    }
  }

  // Mossy seams stay extra matte
  ctx.fillStyle = '#fafafa';
  for (let i = 0; i < 6; i++) {
    const vx = Math.floor(hash2(i, 99) * size);
    const vy = Math.floor(hash2(99, i) * 4) * rowH;
    ctx.fillRect(vx, vy, 7, 5);
  }

  return configureLinearDataTexture(canvas, repeatX, repeatY);
}

/** Matching procedural bump map for Ruins flagstones (recessed tile seams, carved diamond inlays, chipped edges) */
export function createRuinsFloorBumpTexture(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);

  ctx.fillStyle = '#181818';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x = tx * step;
      const y = ty * step;
      const jitter = hash2(tx * 5 + 3, ty * 11 + 1);

      // Outer tile bevel
      ctx.fillStyle = '#9e9e9e';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);

      // Raised inlaid stone slab
      const slabVal = Math.floor(188 + jitter * 28);
      ctx.fillStyle = `rgb(${slabVal},${slabVal},${slabVal})`;
      ctx.fillRect(x + 4, y + 4, step - 8, step - 8);

      // Subtle inner inset groove
      ctx.strokeStyle = '#6c6c6c';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 5.5, y + 5.5, step - 11, step - 11);

      // Carved recessed diamond motif
      if (jitter > 0.65) {
        ctx.fillStyle = '#404040';
        ctx.fillRect(x + 14, y + 12, 4, 8);
        ctx.fillRect(x + 12, y + 14, 8, 4);
      }

      // Micro stone pitting
      for (let i = 0; i < 6; i++) {
        const px = x + 6 + Math.floor(hash2(tx * 13 + i, ty * 7 + i) * 18);
        const py = y + 6 + Math.floor(hash2(tx * 19 + i, ty * 23 + i) * 18);
        ctx.fillStyle = i % 2 === 0 ? '#dadada' : '#6e6e6e';
        ctx.fillRect(px, py, 2, 2);
      }
    }
  }

  return configureLinearDataTexture(canvas, repeatX, repeatY);
}

/** Matching procedural roughness map for Ruins flagstones (matte mossy grout vs faintly damp polished stone centers) */
export function createRuinsFloorRoughnessTexture(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);

  // Dusty grout seams (very matte)
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x = tx * step;
      const y = ty * step;
      const jitter = hash2(tx * 5 + 3, ty * 11 + 1);

      // Worn stone face (~0.56..0.72)
      const edgeVal = Math.floor(155 + jitter * 30);
      ctx.fillStyle = `rgb(${edgeVal},${edgeVal},${edgeVal})`;
      ctx.fillRect(x + 3, y + 3, step - 6, step - 6);

      // Faintly damp foot-polished center (~0.42..0.54) for gorgeous soft crimson Soul & torch sheen
      const dampVal = Math.floor(108 + jitter * 34);
      ctx.fillStyle = `rgb(${dampVal},${dampVal},${dampVal})`;
      ctx.fillRect(x + 7, y + 7, step - 14, step - 14);
    }
  }

  return configureLinearDataTexture(canvas, repeatX, repeatY);
}

/** Grounded linear gradient AO skirt texture hugging wall bases */
function createWallContactAoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(7, 2, 14, 0.78)');
  grad.addColorStop(0.35, 'rgba(10, 4, 18, 0.42)');
  grad.addColorStop(1, 'rgba(10, 4, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial AO contact shadow disc texture for columns, pedestals, and props */
function createRadialAoTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(7, 2, 14, 0.72)');
  grad.addColorStop(0.55, 'rgba(9, 3, 18, 0.34)');
  grad.addColorStop(1, 'rgba(9, 3, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Warm glowing radial halo sprite texture for wall torches and braziers */
function createTorchHaloTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, 'rgba(255, 246, 200, 0.95)');
  grad.addColorStop(0.24, 'rgba(255, 184, 84, 0.62)');
  grad.addColorStop(0.6, 'rgba(220, 96, 48, 0.18)');
  grad.addColorStop(1, 'rgba(180, 48, 32, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft swirling translucent mist veil texture for Balcony chasm & infected chambers */
function createMistVeilTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 16; i++) {
    const cx = 24 + hash2(i, 19) * 80;
    const cy = 24 + hash2(i, 37) * 80;
    const r = 22 + hash2(i, 59) * 32;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, 'rgba(180, 130, 235, 0.34)');
    g.addColorStop(0.6, 'rgba(110, 62, 165, 0.14)');
    g.addColorStop(1, 'rgba(60, 24, 96, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Carved / woven Delta Rune emblem banner tapestry */
export function createDeltaRuneBannerTexture(): THREE.CanvasTexture {
  const w = 64;
  const h = 112;
  const { canvas, ctx } = makeCanvas(w, h);

  // Deep royal violet cloth
  ctx.fillStyle = '#351c42';
  ctx.fillRect(0, 0, w, h);

  // Inner lighter velvet panel
  ctx.fillStyle = '#472559';
  ctx.fillRect(5, 5, w - 10, h - 14);

  // Golden border trim
  ctx.strokeStyle = '#d9b366';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, w - 8, h - 12);

  // Fringe at bottom
  for (let x = 2; x < w - 2; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? '#d9b366' : '#a8803c';
    ctx.fillRect(x, h - 8, 2, 8);
  }

  // Delta Rune Emblem (ivory / pale gold)
  ctx.fillStyle = '#f2e6ff';
  // Central orb
  ctx.beginPath();
  ctx.arc(32, 34, 8, 0, Math.PI * 2);
  ctx.fill();

  // Sweeping wings left & right
  ctx.beginPath();
  ctx.moveTo(22, 32);
  ctx.lineTo(10, 22);
  ctx.lineTo(13, 33);
  ctx.lineTo(17, 42);
  ctx.lineTo(24, 37);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(42, 32);
  ctx.lineTo(54, 22);
  ctx.lineTo(51, 33);
  ctx.lineTo(47, 42);
  ctx.lineTo(40, 37);
  ctx.closePath();
  ctx.fill();

  // Horizontal bar under orb
  ctx.fillRect(14, 48, 36, 3);

  // Three triangles: left up, center down, right up
  ctx.fillStyle = '#ffd98a';
  // Left triangle (up)
  ctx.beginPath();
  ctx.moveTo(18, 56);
  ctx.lineTo(11, 72);
  ctx.lineTo(25, 72);
  ctx.closePath();
  ctx.fill();

  // Center triangle (down)
  ctx.beginPath();
  ctx.moveTo(25, 56);
  ctx.lineTo(39, 56);
  ctx.lineTo(32, 72);
  ctx.closePath();
  ctx.fill();

  // Right triangle (up)
  ctx.beginPath();
  ctx.moveTo(46, 56);
  ctx.lineTo(39, 72);
  ctx.lineTo(53, 72);
  ctx.closePath();
  ctx.fill();

  // Subtle decorative bottom chevrons
  ctx.fillStyle = '#9f6eb5';
  ctx.fillRect(14, 82, 36, 2);
  ctx.fillRect(20, 88, 24, 2);

  return configurePixelTexture(canvas, 1, 1, true);
}

/** Toriel's cozy warm timber & stone cottage facade */
export function createCottageFacadeTexture(): THREE.CanvasTexture {
  const w = 192;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);

  // Warm cream-lavender plaster upper wall
  ctx.fillStyle = '#6f4e6d';
  ctx.fillRect(0, 0, w, h);

  // Warm cozy stone wainscoting bottom half
  ctx.fillStyle = '#533559';
  ctx.fillRect(0, 74, w, 54);
  for (let y = 76; y < h; y += 14) {
    for (let x = 0; x < w; x += 24) {
      const ox = ((y / 14) % 2) * 12;
      ctx.fillStyle = '#624069';
      ctx.fillRect(x + ox + 1, y + 1, 21, 11);
      ctx.fillStyle = '#402646';
      ctx.fillRect(x + ox + 1, y + 11, 21, 2);
    }
  }

  // Dark warm timber beams
  ctx.fillStyle = '#3b232a';
  ctx.fillRect(0, 0, w, 8);
  ctx.fillRect(0, 70, w, 6);
  for (let x = 0; x <= w; x += 48) {
    ctx.fillRect(Math.max(0, x - 3), 0, 6, h);
  }

  // Diagonal timber bracing
  ctx.strokeStyle = '#3b232a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, 70);
  ctx.lineTo(44, 10);
  ctx.moveTo(w - 4, 70);
  ctx.lineTo(w - 44, 10);
  ctx.stroke();

  // Cozy warm glowing amber windows (left & right)
  const drawWindow = (wx: number, wy: number) => {
    // Timber frame
    ctx.fillStyle = '#331c22';
    ctx.fillRect(wx - 4, wy - 4, 34, 38);
    // Warm amber glass glow
    const grad = ctx.createLinearGradient(wx, wy, wx, wy + 30);
    grad.addColorStop(0, '#ffe394');
    grad.addColorStop(0.5, '#ffb84d');
    grad.addColorStop(1, '#e87e38');
    ctx.fillStyle = grad;
    ctx.fillRect(wx, wy, 26, 30);
    // Panes
    ctx.fillStyle = '#47262d';
    ctx.fillRect(wx + 12, wy, 3, 30);
    ctx.fillRect(wx, wy + 14, 26, 3);
    // Sill
    ctx.fillStyle = '#5c373c';
    ctx.fillRect(wx - 6, wy + 31, 38, 5);
  };
  drawWindow(16, 24);
  drawWindow(150, 24);

  // Central arched warm oak door
  const dx = 76;
  const dy = 48;
  ctx.fillStyle = '#2d1820';
  ctx.fillRect(dx - 4, dy - 4, 48, 84);
  ctx.fillStyle = '#734435';
  ctx.fillRect(dx, dy, 40, 80);
  // Wood plank lines
  ctx.fillStyle = '#542f24';
  for (let px = dx + 8; px < dx + 40; px += 8) {
    ctx.fillRect(px, dy, 2, 80);
  }
  // Brass doorknob & tiny heart wreath
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(dx + 31, dy + 44, 4, 4);
  ctx.fillStyle = '#c94c5b';
  ctx.fillRect(dx + 16, dy + 22, 8, 8);
  ctx.fillStyle = '#ffd97d';
  ctx.fillRect(dx + 18, dy + 24, 4, 4);

  return configurePixelTexture(canvas, 1, 1, true);
}

/** Heavy Door of the Ruins carved stone relief texture */
export function createHeavyDoorTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 160;
  const { canvas, ctx } = makeCanvas(w, h);

  // Deep ancient purple-slate stone
  ctx.fillStyle = '#33203d';
  ctx.fillRect(0, 0, w, h);

  // Outer carved stone border
  ctx.fillStyle = '#4f335e';
  ctx.fillRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = '#2a1833';
  ctx.fillRect(14, 14, w - 28, h - 28);

  // Double door panels
  ctx.fillStyle = '#41284f';
  ctx.fillRect(18, 18, 43, h - 36);
  ctx.fillRect(67, 18, 43, h - 36);

  // Center split line
  ctx.fillStyle = '#180c1f';
  ctx.fillRect(62, 14, 4, h - 28);

  // Recessed stone panel carvings
  ctx.strokeStyle = '#6c4780';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 24, 35, 50);
  ctx.strokeRect(71, 24, 35, 50);
  ctx.strokeRect(22, 84, 35, 52);
  ctx.strokeRect(71, 84, 35, 52);

  // Monumental embossed Delta Rune spanning both doors
  ctx.fillStyle = '#7e5594';
  ctx.beginPath();
  ctx.arc(64, 58, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a87bbf';
  ctx.beginPath();
  ctx.arc(64, 58, 11, 0, Math.PI * 2);
  ctx.fill();

  // Carved wings
  ctx.fillStyle = '#9267a8';
  ctx.beginPath();
  ctx.moveTo(46, 56);
  ctx.lineTo(22, 38);
  ctx.lineTo(28, 60);
  ctx.lineTo(46, 66);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(82, 56);
  ctx.lineTo(106, 38);
  ctx.lineTo(100, 60);
  ctx.lineTo(82, 66);
  ctx.closePath();
  ctx.fill();

  // Carved triangles below
  ctx.fillStyle = '#9e72b5';
  ctx.beginPath();
  ctx.moveTo(42, 84);
  ctx.lineTo(30, 108);
  ctx.lineTo(54, 108);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(54, 84);
  ctx.lineTo(74, 84);
  ctx.lineTo(64, 108);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(86, 84);
  ctx.lineTo(74, 108);
  ctx.lineTo(98, 108);
  ctx.closePath();
  ctx.fill();

  // Iron bolts along edge
  ctx.fillStyle = '#211329';
  for (let y = 26; y < h - 20; y += 22) {
    ctx.fillRect(10, y, 4, 4);
    ctx.fillRect(w - 14, y, 4, 4);
  }

  return configurePixelTexture(canvas, 1, 1, true);
}

/** Crisp fallen crimson & gold autumn leaf carpet decal */
export function createAutumnLeafCarpetTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const leafColors = ['#b82236', '#d63344', '#8f192b', '#e05a3a', '#e8a238', '#9e2139'];
  for (let i = 0; i < 140; i++) {
    const angle = hash2(i, 1) * Math.PI * 2;
    const rad = Math.pow(hash2(i, 2), 0.55) * 52;
    const lx = size / 2 + Math.cos(angle) * rad;
    const ly = size / 2 + Math.sin(angle) * rad;
    const rot = hash2(i, 3) * Math.PI * 2;
    const lw = 5 + hash2(i, 4) * 5;
    const lh = 3 + hash2(i, 5) * 3;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = leafColors[Math.floor(hash2(i, 6) * leafColors.length)];
    ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
    ctx.fillStyle = '#ff8a75';
    ctx.fillRect(-lw / 4, -1, lw / 2, 1);
    ctx.restore();
  }

  const tex = configurePixelTexture(canvas, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Organic Viral Determination goo puddle texture */
export function createViralGooTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Outer crimson-white organic splatter
  const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 56);
  grad.addColorStop(0, 'rgba(255, 248, 232, 0.94)');
  grad.addColorStop(0.38, 'rgba(255, 206, 102, 0.85)');
  grad.addColorStop(0.72, 'rgba(212, 28, 66, 0.72)');
  grad.addColorStop(1, 'rgba(130, 12, 42, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  const lobes = 14;
  for (let i = 0; i <= lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const r = 40 + Math.sin(a * 3 + 1.2) * 10 + Math.cos(a * 5) * 7;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Glossy white-gold inner veins & droplets
  for (let i = 0; i < 16; i++) {
    const a = hash2(i, 71) * Math.PI * 2;
    const dist = 10 + hash2(i, 73) * 34;
    const r = 3 + hash2(i, 79) * 6;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,252,245,0.88)' : 'rgba(255,58,88,0.65)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = configurePixelTexture(canvas, 1, 1, false);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Delicate violet-white silk cobweb texture */
export function createSpiderWebTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(232, 214, 255, 0.78)';
  ctx.lineWidth = 1.5;

  const spokes = 8;
  for (let i = 0; i <= spokes; i++) {
    const a = (i / spokes) * (Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(4 + Math.cos(a) * 120, 4 + Math.sin(a) * 120);
    ctx.stroke();
  }

  for (let ring = 18; ring <= 112; ring += 18) {
    ctx.beginPath();
    for (let i = 0; i <= spokes; i++) {
      const a = (i / spokes) * (Math.PI / 2);
      const px = 4 + Math.cos(a) * ring;
      const py = 4 + Math.sin(a) * ring;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = configurePixelTexture(canvas, 1, 1, false);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// ---------------------------------------------------------------------------
// Geometry Helpers
// ---------------------------------------------------------------------------

function tagInteractable(obj: THREE.Object3D, id: string): void {
  obj.userData.interactableId = id;
  obj.traverse((child) => {
    child.userData.interactableId = id;
  });
}

/** Creates a solid stone prism whose top face smoothly ramps from yMinEnd to yMaxEnd along X or Z */
function createCorridorRampGeometry(
  w: number,
  d: number,
  axis: 'x' | 'z',
  yAtLow: number,
  yAtHigh: number,
  thickness = 2.6
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, thickness, d, axis === 'x' ? 6 : 1, 1, axis === 'z' ? 6 : 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const t = axis === 'x' ? (vx + w / 2) / w : (vz + d / 2) / d;
    const surfaceY = yAtLow + (yAtHigh - yAtLow) * t;
    if (vy > 0) {
      pos.setY(i, surfaceY);
    } else {
      pos.setY(i, surfaceY - thickness);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

interface WallOpening {
  start: number;
  end: number;
}

function subtractOpenings(spanStart: number, spanEnd: number, openings: WallOpening[]): WallOpening[] {
  if (openings.length === 0) return [{ start: spanStart, end: spanEnd }];
  const sorted = [...openings].sort((a, b) => a.start - b.start);
  const segments: WallOpening[] = [];
  let cursor = spanStart;
  for (const op of sorted) {
    const s = Math.max(spanStart, op.start);
    const e = Math.min(spanEnd, op.end);
    if (s > cursor + 0.2) {
      segments.push({ start: cursor, end: s });
    }
    cursor = Math.max(cursor, e);
  }
  if (spanEnd > cursor + 0.2) {
    segments.push({ start: cursor, end: spanEnd });
  }
  return segments;
}

/** Builds a classic Undertale 3D golden 4-pointed SAVE star */
function createSavePointGroup(animated: RuinsAnimatedRefs): THREE.Group {
  const group = new THREE.Group();

  // Pedestal shimmer ring on floor
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  // Star shape extruded
  const starShape = new THREE.Shape();
  const outerR = 0.56;
  const innerR = 0.16;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(px, py);
    else starShape.lineTo(px, py);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  starGeo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfff07a,
    emissive: 0xffc82e,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.15,
  });

  const starHolder = new THREE.Group();
  starHolder.position.y = 1.05;

  const starA = new THREE.Mesh(starGeo, starMat);
  const starB = new THREE.Mesh(starGeo, starMat);
  starB.rotation.y = Math.PI / 2;
  starHolder.add(starA, starB);

  // Soft golden aura halo
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffe46b,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), haloMat);
  starHolder.add(halo);

  group.add(starHolder);
  group.userData.starHolder = starHolder;
  animated.saveStars.push(starHolder);
  return group;
}

/** Builds a wall torch with flickering flame, glowing warm radial halo sprite, and optional PointLight */
function createWallTorch(
  animated: RuinsAnimatedRefs,
  withLight = false,
  haloTex?: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b2030, roughness: 0.55, metalness: 0.65 });
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.24), ironMat);
  g.add(bracket);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.22, 7), ironMat);
  cup.position.set(0, 0.16, 0.12);
  g.add(cup);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb84d,
    transparent: true,
    opacity: 0.94,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 7), flameMat);
  flame.position.set(0, 0.44, 0.12);
  g.add(flame);

  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.08, 0.25, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff7c8 })
  );
  innerFlame.position.set(0, 0.39, 0.12);
  g.add(innerFlame);

  let halo: THREE.Sprite | undefined;
  if (haloTex) {
    const spriteMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffc168,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    halo = new THREE.Sprite(spriteMat);
    halo.position.set(0, 0.46, 0.16);
    halo.scale.set(1.55, 1.55, 1);
    g.add(halo);
  }

  let light: THREE.PointLight | undefined;
  if (withLight) {
    light = new THREE.PointLight(0xff9c42, 1.85, 11.5, 1.75);
    light.position.set(0, 0.62, 0.48);
    g.add(light);
  }

  animated.torchFlames.push({
    mesh: flame,
    baseScaleY: 1,
    phase: Math.random() * Math.PI * 2,
    light,
    halo,
  });

  return g;
}

/** Builds a grotesque luminous Viral Determination Hive */
function createViralHive(): THREE.Group {
  const group = new THREE.Group();

  // Cracked purple floor base
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x381e42,
    roughness: 0.9,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 2.0, 0.35, 9), baseMat);
  base.position.y = 0.17;
  base.receiveShadow = true;
  group.add(base);

  // Active pulsing organic hive cluster
  const activeCluster = new THREE.Group();
  const whiteGooMat = new THREE.MeshStandardMaterial({
    color: RUINS_PALETTE.viralWhite,
    emissive: 0x5c3844,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.08,
  });
  const crimsonCoreMat = new THREE.MeshStandardMaterial({
    color: RUINS_PALETTE.viralCrimson,
    emissive: 0xff1f4b,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });
  const goldNoduleMat = new THREE.MeshStandardMaterial({
    color: RUINS_PALETTE.viralGold,
    emissive: 0xffa824,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Central distorted molten spire
  const spire = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), whiteGooMat);
  spire.scale.set(1.05, 1.45, 0.95);
  spire.position.y = 1.15;
  spire.castShadow = true;
  activeCluster.add(spire);

  // Glowing Determination core hovering at apex
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 1), crimsonCoreMat);
  core.position.y = 2.35;
  activeCluster.add(core);
  activeCluster.userData.core = core;

  // Surrounding dripping lobes & thorny crimson tendrils
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const rad = 0.82 + (i % 2) * 0.32;
    const lobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.42 + (i % 3) * 0.12, 10, 8),
      i % 3 === 0 ? goldNoduleMat : whiteGooMat
    );
    lobe.scale.set(1, 1.35, 1);
    lobe.position.set(Math.cos(a) * rad, 0.65 + (i % 2) * 0.35, Math.sin(a) * rad);
    lobe.castShadow = true;
    activeCluster.add(lobe);

    const vein = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.25, 6), crimsonCoreMat);
    vein.position.set(Math.cos(a + 0.35) * 1.15, 0.55, Math.sin(a + 0.35) * 1.15);
    vein.rotation.z = -Math.cos(a + 0.35) * 0.65;
    vein.rotation.x = Math.sin(a + 0.35) * 0.65;
    activeCluster.add(vein);
  }

  // Eerie crimson hive glow
  const hiveLight = new THREE.PointLight(0xff2b55, 2.2, 11, 1.7);
  hiveLight.position.y = 1.9;
  activeCluster.add(hiveLight);

  group.add(activeCluster);
  group.userData.activeCluster = activeCluster;

  // Purified floral remnant (hidden while hive is alive!)
  const purifiedRemnant = new THREE.Group();
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffdf5e,
    emissive: 0xffa824,
    emissiveIntensity: 0.45,
    roughness: 0.5,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bud = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), flowerMat);
    bud.position.set(Math.cos(a) * 0.6, 0.42, Math.sin(a) * 0.6);
    purifiedRemnant.add(bud);
  }
  purifiedRemnant.visible = false;
  group.add(purifiedRemnant);
  group.userData.purifiedRemnant = purifiedRemnant;

  return group;
}

/** Builds a tactical build pedestal */
function createPedestalGroup(stoneMat: THREE.Material, trimMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.34, 8), stoneMat);
  plinth.position.y = 0.17;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.12, 8), trimMat);
  cap.position.y = 0.38;
  cap.receiveShadow = true;
  g.add(cap);

  const runeMat = new THREE.MeshBasicMaterial({
    color: 0xd19eff,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const runeRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 16), runeMat);
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.46;
  g.add(runeRing);

  g.userData.runeRing = runeRing;
  return g;
}

/** Builds a golden buttercup cluster (used in Flowerbed) */
function createGoldenFlowerbed(): THREE.Group {
  const group = new THREE.Group();

  // Lush emerald grass / soil bed mound
  const moundMat = new THREE.MeshStandardMaterial({
    color: 0x2c4a2e,
    roughness: 0.92,
  });
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.1, 0.34, 18), moundMat);
  mound.position.y = 0.17;
  mound.receiveShadow = true;
  group.add(mound);

  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xffdb4d,
    emissive: 0xffa619,
    emissiveIntensity: 0.42,
    roughness: 0.45,
  });
  const centerMat = new THREE.MeshStandardMaterial({
    color: 0xc97b18,
    roughness: 0.7,
  });
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a38,
    roughness: 0.8,
  });

  const petalGeo = new THREE.CircleGeometry(0.14, 5);
  const centerGeo = new THREE.SphereGeometry(0.08, 6, 5);
  const stemGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.36, 5);

  const count = 48;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996; // golden angle phyllotaxis
    const r = Math.sqrt(i / count) * 3.35;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    const h = 0.24 + hash2(i, 12) * 0.26;

    const flower = new THREE.Group();
    flower.position.set(fx, 0.3, fz);
    flower.rotation.set(
      (hash2(i, 3) - 0.5) * 0.35,
      hash2(i, 4) * Math.PI * 2,
      (hash2(i, 5) - 0.5) * 0.35
    );

    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.scale.y = h / 0.36;
    stem.position.y = h / 2;
    flower.add(stem);

    const blossom = new THREE.Group();
    blossom.position.y = h;
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      const pet = new THREE.Mesh(petalGeo, petalMat);
      pet.rotation.x = -Math.PI / 2 + 0.25;
      pet.position.set(Math.cos(pa) * 0.13, 0.02, Math.sin(pa) * 0.13);
      blossom.add(pet);
    }
    const mid = new THREE.Mesh(centerGeo, centerMat);
    mid.position.y = 0.03;
    blossom.add(mid);

    flower.add(blossom);
    group.add(flower);
  }

  return group;
}

/** Builds a gnarled crooked dark-bark autumn tree with crimson leaf clusters */
function createCrookedAutumnTree(animated: RuinsAnimatedRefs): THREE.Group {
  const tree = new THREE.Group();

  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x2a1829,
    roughness: 0.92,
  });

  // Twisted trunk segments
  const trunk1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 2.4, 8), barkMat);
  trunk1.position.set(0, 1.2, 0);
  trunk1.rotation.z = -0.14;
  trunk1.castShadow = true;
  trunk1.receiveShadow = true;
  tree.add(trunk1);

  const trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.3, 8), barkMat);
  trunk2.position.set(0.38, 3.2, 0.15);
  trunk2.rotation.z = 0.22;
  trunk2.rotation.x = 0.12;
  trunk2.castShadow = true;
  tree.add(trunk2);

  // Exposed roots
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 1.3, 6), barkMat);
    root.position.set(Math.cos(a) * 0.55, 0.22, Math.sin(a) * 0.55);
    root.rotation.z = -Math.cos(a) * 1.1;
    root.rotation.x = Math.sin(a) * 1.1;
    tree.add(root);
  }

  // Crooked branches + crimson leaf tufts
  const canopyGroup = new THREE.Group();
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0xc2243b, emissive: 0x450914, emissiveIntensity: 0.25, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0xe03e4b, emissive: 0x520d19, emissiveIntensity: 0.2, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0x9c1b33, roughness: 0.8 }),
  ];

  const branchSpecs = [
    { pos: [0.95, 4.3, 0.55], rot: [0.35, 0, -0.78], len: 2.3, tuftR: 1.15 },
    { pos: [-0.85, 4.1, -0.35], rot: [-0.25, 0, 0.85], len: 2.1, tuftR: 1.05 },
    { pos: [0.35, 4.7, -0.85], rot: [-0.72, 0, 0.15], len: 1.9, tuftR: 0.95 },
    { pos: [-0.15, 4.9, 0.85], rot: [0.68, 0, 0.35], len: 1.85, tuftR: 0.9 },
    { pos: [0.15, 5.2, 0.05], rot: [0.05, 0, -0.1], len: 1.5, tuftR: 1.25 },
  ];

  branchSpecs.forEach((b, idx) => {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, b.len, 6), barkMat);
    br.position.set(b.pos[0] * 0.5, b.pos[1] - 0.55, b.pos[2] * 0.5);
    br.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
    br.castShadow = true;
    tree.add(br);

    const tuft = new THREE.Mesh(
      new THREE.DodecahedronGeometry(b.tuftR, 1),
      leafMats[idx % leafMats.length]
    );
    tuft.scale.set(1.2, 0.68, 1.15);
    tuft.position.set(b.pos[0], b.pos[1], b.pos[2]);
    tuft.castShadow = true;
    canopyGroup.add(tuft);
  });

  tree.add(canopyGroup);
  animated.autumnTrees.push(canopyGroup);
  return tree;
}

// ---------------------------------------------------------------------------
// Main Ruins Architecture Builder
// ---------------------------------------------------------------------------

export function buildRuinsArchitecture(corridors: CorridorSpec[]): RuinsArchitecture {
  const root = new THREE.Group();
  root.name = 'RuinsArchitecture';

  const floorMeshes: THREE.Mesh[] = [];
  const cutawayWalls: THREE.Mesh[] = [];
  const spikeMeshes = new Map<string, THREE.Group>();
  const hiveMeshes = new Map<ChamberId, THREE.Group>();
  const chamberLights = new Map<ChamberId, THREE.PointLight>();
  const gooOverlays = new Map<ChamberId, THREE.Mesh[]>();
  const interactableMeshes = new Map<string, THREE.Group>();

  const animated: RuinsAnimatedRefs = {
    torchFlames: [],
    musicNotes: [],
    smokePuffs: [],
    sunbeams: [],
    cityLights: [],
    autumnTrees: [],
    saveStars: [],
    floatingPickups: [],
    chasmMistPlanes: [],
    infectedMistLayers: new Map<ChamberId, THREE.Mesh>(),
  };

  // Shared procedural textures & matching bump/roughness/AO/glow maps
  const brickTexBase = createRuinsBrickTexture(2, 1);
  const brickBumpBase = createRuinsBrickBumpTexture(2, 1);
  const brickRoughBase = createRuinsBrickRoughnessTexture(2, 1);
  const floorTexBase = createRuinsFloorTexture(4, 4);
  const floorBumpBase = createRuinsFloorBumpTexture(4, 4);
  const floorRoughBase = createRuinsFloorRoughnessTexture(4, 4);
  const bannerTex = createDeltaRuneBannerTexture();
  const cottageTex = createCottageFacadeTexture();
  const heavyDoorTex = createHeavyDoorTexture();
  const leafCarpetTex = createAutumnLeafCarpetTexture();
  const viralGooTex = createViralGooTexture();
  const webTex = createSpiderWebTexture();
  const wallAoTex = createWallContactAoTexture();
  const radialAoTex = createRadialAoTexture();
  const torchHaloTex = createTorchHaloTexture();
  const mistVeilTex = createMistVeilTexture();

  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: RUINS_PALETTE.brickLight,
    bumpMap: brickBumpBase,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.06,
  });
  const stoneDarkMat = new THREE.MeshStandardMaterial({
    color: RUINS_PALETTE.brickDark,
    roughness: 0.9,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x693f73,
    bumpMap: brickBumpBase,
    bumpScale: 0.09,
    roughnessMap: brickRoughBase,
    roughness: 1.0,
    metalness: 0.06,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const leafCarpetMat = new THREE.MeshStandardMaterial({
    map: leafCarpetTex,
    transparent: true,
    alphaTest: 0.15,
    roughness: 0.85,
    depthWrite: false,
  });
  const wallAoMat = new THREE.MeshBasicMaterial({
    map: wallAoTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const radialAoMat = new THREE.MeshBasicMaterial({
    map: radialAoTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const rubbleMat = new THREE.MeshStandardMaterial({
    color: 0x4f2e59,
    bumpMap: brickBumpBase,
    bumpScale: 0.1,
    roughness: 0.88,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x35593f,
    roughness: 0.92,
  });
  const vineMat = new THREE.MeshStandardMaterial({
    color: 0x2d4f38,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });

  // Register a wall/arch mesh for smooth dynamic camera-to-Frisk cutaway
  let cutawaySeq = 0;
  const registerCutaway = (mesh: THREE.Mesh, groupId: string, cloneSharedMat = false): void => {
    if (cloneSharedMat && !Array.isArray(mesh.material)) {
      mesh.material = mesh.material.clone();
    }
    mesh.userData.isCutawayWall = true;
    mesh.userData.cutawayGroupId = groupId;
    mesh.userData.cutawayOpacity = 1.0;
    cutawayWalls.push(mesh);
  };

  // Helper to place grounded wall-floor AO contact trim skirt on floor
  const addWallAoStrip = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    length: number,
    side: 'north' | 'south' | 'west' | 'east',
    depth = 1.05
  ) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(length, depth), wallAoMat);
    strip.rotation.x = -Math.PI / 2;
    if (side === 'north') {
      strip.position.set(x, y + 0.016, z + depth / 2);
    } else if (side === 'south') {
      strip.rotation.z = Math.PI;
      strip.position.set(x, y + 0.016, z - depth / 2);
    } else if (side === 'west') {
      strip.rotation.z = -Math.PI / 2;
      strip.position.set(x + depth / 2, y + 0.016, z);
    } else {
      strip.rotation.z = Math.PI / 2;
      strip.position.set(x - depth / 2, y + 0.016, z);
    }
    parent.add(strip);
  };

  // Helper to place soft radial AO shadow disc beneath pillars, pedestals & props
  const addRadialAo = (parent: THREE.Object3D, x: number, y: number, z: number, radius: number) => {
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), radialAoMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, y + 0.018, z);
    parent.add(disc);
  };

  // Helper to get brick material with matching bumpMap + roughnessMap tiled cleanly
  const makeWallMat = (length: number, height: number): THREE.MeshStandardMaterial => {
    const rx = Math.max(1, length / 4.2);
    const ry = Math.max(0.5, height / 3.4);
    const tex = brickTexBase.clone();
    tex.repeat.set(rx, ry);
    tex.needsUpdate = true;
    const bump = brickBumpBase.clone();
    bump.repeat.set(rx, ry);
    bump.needsUpdate = true;
    const rough = brickRoughBase.clone();
    rough.repeat.set(rx, ry);
    rough.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bump,
      bumpScale: 0.14,
      roughnessMap: rough,
      roughness: 1.0,
      metalness: 0.06,
    });
  };

  const makeFloorMat = (w: number, d: number, tint = 0xffffff): THREE.MeshStandardMaterial => {
    const rx = Math.max(1, w / 4.2);
    const ry = Math.max(1, d / 4.2);
    const tex = floorTexBase.clone();
    tex.repeat.set(rx, ry);
    tex.needsUpdate = true;
    const bump = floorBumpBase.clone();
    bump.repeat.set(rx, ry);
    bump.needsUpdate = true;
    const rough = floorRoughBase.clone();
    rough.repeat.set(rx, ry);
    rough.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bump,
      bumpScale: 0.11,
      roughnessMap: rough,
      color: tint,
      roughness: 1.0,
      metalness: 0.06,
    });
  };

  // Build arch frame around a doorway opening (with cutaway support + warm torch halo!)
  let archCount = 0;
  const buildArchFrame = (
    x: number,
    y: number,
    z: number,
    openingWidth: number,
    sideName: 'north' | 'south' | 'west' | 'east',
    tall: boolean
  ) => {
    archCount++;
    const archCutawayId = `arch_${archCount}`;
    const isHoriz = sideName === 'north' || sideName === 'south';
    const inwardSign = sideName === 'north' || sideName === 'west' ? 1 : -1;

    const archGroup = new THREE.Group();
    archGroup.position.set(x, y, z);
    if (!isHoriz) archGroup.rotation.y = Math.PI / 2;

    const half = openingWidth / 2 + 0.32;
    const h = tall ? 3.8 : 1.65;

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.68, h, 0.86), pillarMat);
      post.position.set(side * half, h / 2, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      registerCutaway(post, archCutawayId, true);
      archGroup.add(post);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 1.02), stoneTrimMat);
      cap.position.set(side * half, h + 0.1, 0);
      registerCutaway(cap, archCutawayId, true);
      archGroup.add(cap);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, 1.02), stoneDarkMat);
      base.position.set(side * half, 0.14, 0);
      archGroup.add(base);

      // Soft contact AO under each arch pilaster
      addRadialAo(archGroup, side * half, 0, inwardSign * 0.15, 0.92);

      // Flanking torch sconce facing cleanly inward (add real warm PointLight on 1 of the pair for tall north/west arches)
      const grantRealLight = tall && side === 1 && (sideName === 'north' || sideName === 'west');
      const torch = createWallTorch(animated, grantRealLight, torchHaloTex);
      torch.position.set(side * (half + 0.02), tall ? 2.35 : 1.25, inwardSign * 0.45);
      if (inwardSign < 0) torch.rotation.y = Math.PI;
      archGroup.add(torch);
    }

    if (tall) {
      // Carved stone lintel & keystone overhead
      const lintel = new THREE.Mesh(
        new THREE.BoxGeometry(openingWidth + 1.5, 0.56, 0.96),
        stoneTrimMat
      );
      lintel.position.set(0, h + 0.38, 0);
      lintel.castShadow = true;
      registerCutaway(lintel, archCutawayId, true);
      archGroup.add(lintel);

      const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.74, 1.08), pillarMat);
      keystone.position.set(0, h + 0.42, 0);
      registerCutaway(keystone, archCutawayId, true);
      archGroup.add(keystone);
    }

    root.add(archGroup);
  };

  // =========================================================================
  // 1. BUILD ALL 8 CHAMBERS (Floors, Foundations, Walls with Corridor Openings,
  //    Baked AO, Storytelling Rubble & Vines, Ambient Chamber Lights, Goo, Hives)
  // =========================================================================
  const WALL_THICK = 0.7;
  const WALL_TALL = 3.7;
  const WALL_CUTAWAY = 0.88; // Diorama south cutaway parapet height

  for (const id of CHAMBER_ORDER) {
    const spec = CHAMBER_SPECS[id];
    const b = spec.bounds;
    const minX = b.x - b.w / 2;
    const maxX = b.x + b.w / 2;
    const minZ = b.z - b.d / 2;
    const maxZ = b.z + b.d / 2;
    const cIdx = CHAMBER_ORDER.indexOf(id);

    const chamberGroup = new THREE.Group();
    chamberGroup.name = `chamber_${id}`;

    // Deep diorama stone foundation + floor slab with bump/roughness maps
    const foundationDepth = spec.hasChasm || id === 'toriel_home' ? 16.5 : 4.2;
    const floorTint =
      id === 'napstablook' ? 0xd9d4ff : id === 'toriel_home' ? 0xffe8e0 : 0xffffff;
    const floorGeo = new THREE.BoxGeometry(b.w, foundationDepth, b.d);
    const floorMaterials = [
      stoneDarkMat,
      stoneDarkMat,
      makeFloorMat(b.w, b.d, floorTint), // top
      stoneDarkMat,
      stoneDarkMat,
      stoneDarkMat,
    ];
    const floorMesh = new THREE.Mesh(floorGeo, floorMaterials);
    floorMesh.position.set(b.x, b.y - foundationDepth / 2, b.z);
    floorMesh.receiveShadow = true;
    floorMesh.userData.chamberId = id;
    chamberGroup.add(floorMesh);
    floorMeshes.push(floorMesh);

    // Subtle decorative floor trim molding around chamber perimeter
    const trimRing = new THREE.Mesh(
      new THREE.BoxGeometry(b.w + 0.35, 0.22, b.d + 0.35),
      stoneDarkMat
    );
    trimRing.position.set(b.x, b.y - 0.14, b.z);
    chamberGroup.add(trimRing);

    // Gather corridor openings on all 4 sides
    const openings: Record<'north' | 'south' | 'west' | 'east', WallOpening[]> = {
      north: [],
      south: [],
      west: [],
      east: [],
    };

    for (const c of corridors) {
      if (c.from !== id && c.to !== id) continue;
      if (c.axis === 'z') {
        const cMinZ = c.z - c.d / 2;
        const cMaxZ = c.z + c.d / 2;
        const cMinX = c.x - c.w / 2;
        const cMaxX = c.x + c.w / 2;
        if (cMinZ < minZ && cMaxZ >= minZ - 0.9) {
          openings.north.push({ start: cMinX, end: cMaxX });
        }
        if (cMaxZ > maxZ && cMinZ <= maxZ + 0.9) {
          openings.south.push({ start: cMinX, end: cMaxX });
        }
      } else {
        const cMinX = c.x - c.w / 2;
        const cMaxX = c.x + c.w / 2;
        const cMinZ = c.z - c.d / 2;
        const cMaxZ = c.z + c.d / 2;
        if (cMinX < minX && cMaxX >= minX - 0.9) {
          openings.west.push({ start: cMinZ, end: cMaxZ });
        }
        if (cMaxX > maxX && cMinX <= maxX + 0.9) {
          openings.east.push({ start: cMinZ, end: cMaxZ });
        }
      }
    }

    let grantedChamberTorchLight = false;

    // Helper to build wall segments + wall-floor AO + vines + framed archways
    const buildSideWall = (
      side: 'north' | 'south' | 'west' | 'east',
      height: number,
      isBalustrade = false
    ) => {
      const isHoriz = side === 'north' || side === 'south';
      const spanStart = isHoriz ? minX : minZ;
      const spanEnd = isHoriz ? maxX : maxZ;
      const wallCoord =
        side === 'north'
          ? minZ - WALL_THICK / 2
          : side === 'south'
            ? maxZ + WALL_THICK / 2
            : side === 'west'
              ? minX - WALL_THICK / 2
              : maxX + WALL_THICK / 2;
      const innerEdge =
        side === 'north' ? minZ : side === 'south' ? maxZ : side === 'west' ? minX : maxX;

      const segs = subtractOpenings(spanStart, spanEnd, openings[side]);

      for (const seg of segs) {
        const len = seg.end - seg.start;
        const mid = (seg.start + seg.end) / 2;

        // Grounded wall-floor AO contact shadow skirt along every wall segment
        addWallAoStrip(
          chamberGroup,
          isHoriz ? mid : innerEdge,
          b.y,
          isHoriz ? innerEdge : mid,
          len,
          side,
          isBalustrade ? 0.65 : 1.15
        );

        if (isBalustrade) {
          // Ornate low balcony railing overlooking Old Ruins City chasm
          const railH = 1.05;
          const baseCurb = new THREE.Mesh(
            new THREE.BoxGeometry(isHoriz ? len : 0.45, 0.28, isHoriz ? 0.45 : len),
            stoneDarkMat
          );
          baseCurb.position.set(isHoriz ? mid : wallCoord, b.y + 0.14, isHoriz ? wallCoord : mid);
          chamberGroup.add(baseCurb);

          const topRail = new THREE.Mesh(
            new THREE.BoxGeometry(isHoriz ? len : 0.42, 0.18, isHoriz ? 0.42 : len),
            stoneTrimMat
          );
          topRail.position.set(isHoriz ? mid : wallCoord, b.y + railH, isHoriz ? wallCoord : mid);
          topRail.castShadow = true;
          chamberGroup.add(topRail);

          const postCount = Math.max(2, Math.floor(len / 2.2));
          for (let i = 0; i <= postCount; i++) {
            const pPos = seg.start + (i / postCount) * len;
            const baluster = new THREE.Mesh(
              new THREE.BoxGeometry(0.24, railH - 0.12, 0.24),
              pillarMat
            );
            baluster.position.set(
              isHoriz ? pPos : wallCoord,
              b.y + (railH - 0.12) / 2 + 0.12,
              isHoriz ? wallCoord : pPos
            );
            baluster.castShadow = true;
            chamberGroup.add(baluster);
          }
          continue;
        }

        const segGroupId = `wall_${id}_${side}_${++cutawaySeq}`;
        const wGeo = new THREE.BoxGeometry(
          isHoriz ? len : WALL_THICK,
          height,
          isHoriz ? WALL_THICK : len
        );
        const wMat = makeWallMat(len, height);
        const wallMesh = new THREE.Mesh(wGeo, wMat);
        wallMesh.position.set(
          isHoriz ? mid : wallCoord,
          b.y + height / 2,
          isHoriz ? wallCoord : mid
        );
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        if (height >= 1.5) {
          registerCutaway(wallMesh, segGroupId, false);
        }
        chamberGroup.add(wallMesh);

        // Top stone coping cornice
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(
            isHoriz ? len + 0.14 : WALL_THICK + 0.16,
            0.22,
            isHoriz ? WALL_THICK + 0.16 : len + 0.14
          ),
          stoneTrimMat
        );
        cap.position.set(
          isHoriz ? mid : wallCoord,
          b.y + height + 0.1,
          isHoriz ? wallCoord : mid
        );
        if (height >= 1.5) {
          registerCutaway(cap, segGroupId, true);
        }
        chamberGroup.add(cap);

        // Subtle creeping Ruins ivy vines draped down tall north & west masonry
        if ((side === 'north' || side === 'west') && height >= 3.0 && len >= 4.0) {
          const vineCount = Math.min(3, Math.floor(len / 4.2));
          for (let vi = 0; vi < vineCount; vi++) {
            const vOff = (hash2(cIdx * 13 + vi, len) - 0.5) * (len - 2.2);
            const vLen = 1.1 + hash2(vi + 5, cIdx * 19) * 1.85;
            const vine = new THREE.Mesh(new THREE.PlaneGeometry(0.42, vLen), vineMat);
            if (side === 'north') {
              vine.position.set(mid + vOff, b.y + height - vLen / 2 - 0.08, innerEdge + 0.04);
            } else {
              vine.rotation.y = Math.PI / 2;
              vine.position.set(innerEdge + 0.04, b.y + height - vLen / 2 - 0.08, mid + vOff);
            }
            chamberGroup.add(vine);
          }
        }

        // Add Delta Rune banners & warm glowing wall torches on tall North walls (away from cottage/door)
        if (
          side === 'north' &&
          height >= 3.0 &&
          len >= 5.0 &&
          !(id === 'toriel_home' && mid > 47.5)
        ) {
          const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.35), bannerMat);
          banner.position.set(mid, b.y + 2.1, wallCoord + WALL_THICK / 2 + 0.05);
          chamberGroup.add(banner);

          if (len >= 7.5) {
            for (const dir of [-1, 1]) {
              const useRealLight = !grantedChamberTorchLight && dir === 1;
              if (useRealLight) grantedChamberTorchLight = true;
              const torch = createWallTorch(animated, useRealLight, torchHaloTex);
              torch.position.set(
                mid + dir * Math.min(2.6, len * 0.3),
                b.y + 2.3,
                wallCoord + WALL_THICK / 2 + 0.08
              );
              chamberGroup.add(torch);
            }
          }
        }
      }

      // Build archways at each corridor opening
      for (const op of openings[side]) {
        const mid = (op.start + op.end) / 2;
        const width = op.end - op.start;
        buildArchFrame(
          isHoriz ? mid : wallCoord,
          b.y,
          isHoriz ? wallCoord : mid,
          width,
          side,
          height >= 2.5 || (id === 'balcony' && side === 'east')
        );
      }
    };

    buildSideWall('north', WALL_TALL, false);
    buildSideWall('south', WALL_CUTAWAY, Boolean(spec.hasChasm));
    buildSideWall('west', 3.1, false);
    buildSideWall(
      'east',
      id === 'toriel_home' ? 4.2 : spec.hasChasm ? 1.05 : 2.8,
      Boolean(spec.hasChasm)
    );

    // Corner decorative Ruins pillars + grounded radial AO + scattered mossy fallen rubble bricks
    const corners: Array<[number, number, number]> = [
      [minX, minZ, WALL_TALL + 0.45],
      [maxX, minZ, WALL_TALL + 0.45],
      [minX, maxZ, spec.hasChasm ? 3.5 : 1.55],
      [maxX, maxZ, spec.hasChasm ? 3.5 : 1.55],
    ];
    corners.forEach(([cx, cz, ch], ci) => {
      const colGroupId = `corner_${id}_${ci}`;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, ch, 0.95), pillarMat);
      col.position.set(cx, b.y + ch / 2, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      if (ch >= 2.0) registerCutaway(col, colGroupId, true);
      chamberGroup.add(col);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 1.15), stoneTrimMat);
      cap.position.set(cx, b.y + ch + 0.1, cz);
      if (ch >= 2.0) registerCutaway(cap, colGroupId, true);
      chamberGroup.add(cap);

      addRadialAo(chamberGroup, cx, b.y, cz, 1.15);

      // Tiny scattered fallen rubble bricks & moss tufts tucked gently into chamber corners
      if (ci < 2 || !spec.hasChasm) {
        const inX = cx === minX ? 0.95 : -0.95;
        const inZ = cz === minZ ? 0.95 : -0.95;
        const rubbleCount = 2 + ((cIdx + ci) % 2);
        for (let ri = 0; ri < rubbleCount; ri++) {
          const rw = 0.22 + hash2(cIdx * 7 + ci, ri * 3) * 0.28;
          const rh = 0.12 + hash2(ri * 5, cIdx * 11 + ci) * 0.16;
          const rd = 0.18 + hash2(ci * 13, ri * 9) * 0.24;
          const brick = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), ri === 0 ? mossMat : rubbleMat);
          brick.position.set(
            cx + inX + (hash2(ri, cIdx + ci) - 0.5) * 0.65,
            b.y + rh / 2,
            cz + inZ + (hash2(cIdx + ci, ri + 7) - 0.5) * 0.65
          );
          brick.rotation.y = hash2(ri * 17, ci * 23) * Math.PI;
          brick.castShadow = true;
          brick.receiveShadow = true;
          chamberGroup.add(brick);
        }
      }
    });

    // Chamber warm/moody point light (sculpted chiaroscuro reach)
    const cLight = new THREE.PointLight(spec.lightColor, 2.25, Math.max(b.w, b.d) * 1.4, 1.55);
    cLight.position.set(b.x, b.y + 6.2, b.z);
    chamberGroup.add(cLight);
    chamberLights.set(id, cLight);

    // Subtle drifting eerie ground mist plane in deeply infected chambers
    const infMistTex = mistVeilTex.clone();
    infMistTex.repeat.set(2, 2);
    infMistTex.needsUpdate = true;
    const infMistMat = new THREE.MeshBasicMaterial({
      map: infMistTex,
      color: 0xb3427a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const infMistMesh = new THREE.Mesh(new THREE.PlaneGeometry(b.w * 0.92, b.d * 0.92), infMistMat);
    infMistMesh.rotation.x = -Math.PI / 2;
    infMistMesh.position.set(b.x, b.y + 0.58, b.z);
    infMistMesh.visible = false;
    chamberGroup.add(infMistMesh);
    animated.infectedMistLayers.set(id, infMistMesh);

    // Layered organic translucent Viral Determination goo overlays
    const gooList: THREE.Mesh[] = [];
    const gooCount = 5;
    for (let i = 0; i < gooCount; i++) {
      const rx = (hash2(i * 11 + cIdx * 7, 31) - 0.5) * (b.w - 4.2);
      const rz = (hash2(i * 17 + cIdx * 13, 47) - 0.5) * (b.d - 4.2);
      const radius = 2.4 + hash2(i, 53) * 2.2;
      const gooMat = new THREE.MeshStandardMaterial({
        map: viralGooTex,
        color: 0xffffff,
        emissive: RUINS_PALETTE.viralCrimson,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.0,
        roughness: 0.2,
        metalness: 0.1,
        depthWrite: false,
      });
      const gooMesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), gooMat);
      gooMesh.rotation.x = -Math.PI / 2;
      gooMesh.rotation.z = hash2(i, 61) * Math.PI * 2;
      gooMesh.position.set(b.x + rx, b.y + 0.032 + i * 0.004, b.z + rz);
      gooMesh.userData.baseRadius = 1.0;
      gooMesh.userData.phase = hash2(i, 83) * Math.PI * 2;
      gooMesh.userData.threshold = i * 0.15;
      gooMesh.visible = false;
      chamberGroup.add(gooMesh);
      gooList.push(gooMesh);
    }
    gooOverlays.set(id, gooList);

    // Viral Determination Hive (if present)
    if (spec.hasHive && spec.hivePos) {
      const hive = createViralHive();
      hive.position.set(spec.hivePos.x, b.y, spec.hivePos.z);
      addRadialAo(chamberGroup, spec.hivePos.x, b.y, spec.hivePos.z, 2.35);
      tagInteractable(hive, `hive_${id}`);
      chamberGroup.add(hive);
      hiveMeshes.set(id, hive);
    }

    // Tactical Pedestals + grounded radial AO
    for (const ped of spec.pedestals) {
      const pedGroup = createPedestalGroup(pillarMat, stoneTrimMat);
      pedGroup.position.set(ped.x, ped.y, ped.z);
      addRadialAo(chamberGroup, ped.x, ped.y, ped.z, 1.55);
      tagInteractable(pedGroup, ped.id);
      chamberGroup.add(pedGroup);
      interactableMeshes.set(ped.id, pedGroup);
    }

    root.add(chamberGroup);
  }

  // =========================================================================
  // 2. BUILD ALL 9 CORRIDORS (Ramped Floors, Side Walls w/ Cutaway, Spike Gates)
  // =========================================================================
  for (const c of corridors) {
    const corGroup = new THREE.Group();
    corGroup.name = `corridor_${c.id}`;

    const fromB = CHAMBER_SPECS[c.from].bounds;
    const toB = CHAMBER_SPECS[c.to].bounds;

    let yAtLow: number;
    let yAtHigh: number;
    if (c.axis === 'x') {
      if (fromB.x <= toB.x) {
        yAtLow = c.yFrom;
        yAtHigh = c.yTo;
      } else {
        yAtLow = c.yTo;
        yAtHigh = c.yFrom;
      }
    } else {
      if (fromB.z <= toB.z) {
        yAtLow = c.yFrom;
        yAtHigh = c.yTo;
      } else {
        yAtLow = c.yTo;
        yAtHigh = c.yFrom;
      }
    }

    const corThickness = c.id === 'c_balcony_home' ? 16.5 : 3.2;
    const rampGeo = createCorridorRampGeometry(c.w, c.d, c.axis, yAtLow, yAtHigh, corThickness);
    const rampMat = makeFloorMat(c.w, c.d);
    const rampMesh = new THREE.Mesh(rampGeo, rampMat);
    rampMesh.position.set(c.x, 0, c.z);
    rampMesh.receiveShadow = true;
    corGroup.add(rampMesh);
    floorMeshes.push(rampMesh);

    const midY = (yAtLow + yAtHigh) / 2;

    // Subtle stone step risers along sloped corridors
    const steps = 4;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const sy = yAtLow + (yAtHigh - yAtLow) * t;
      const stepTrim = new THREE.Mesh(
        new THREE.BoxGeometry(
          c.axis === 'x' ? 0.22 : c.w - 0.3,
          0.06,
          c.axis === 'z' ? 0.22 : c.d - 0.3
        ),
        stoneTrimMat
      );
      stepTrim.position.set(
        c.axis === 'x' ? c.x - c.w / 2 + t * c.w : c.x,
        sy + 0.015,
        c.axis === 'z' ? c.z - c.d / 2 + t * c.d : c.z
      );
      corGroup.add(stepTrim);
    }

    // Corridor side walls (registered for smooth cutaway when player passes through!)
    if (c.axis === 'x') {
      const nWall = new THREE.Mesh(
        new THREE.BoxGeometry(c.w - 0.4, 3.0, 0.55),
        makeWallMat(c.w, 3.0)
      );
      nWall.position.set(c.x, midY + 1.5, c.z - c.d / 2 - 0.27);
      nWall.castShadow = true;
      nWall.receiveShadow = true;
      registerCutaway(nWall, `cor_${c.id}_n`, false);
      corGroup.add(nWall);

      const sWall = new THREE.Mesh(
        new THREE.BoxGeometry(c.w - 0.4, 0.78, 0.5),
        makeWallMat(c.w, 0.78)
      );
      sWall.position.set(c.x, midY + 0.39, c.z + c.d / 2 + 0.25);
      sWall.receiveShadow = true;
      corGroup.add(sWall);
    } else {
      for (const side of [-1, 1]) {
        const sideW = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 2.25, c.d - 0.4),
          makeWallMat(c.d, 2.25)
        );
        sideW.position.set(c.x + side * (c.w / 2 + 0.27), midY + 1.12, c.z);
        sideW.castShadow = true;
        sideW.receiveShadow = true;
        registerCutaway(sideW, `cor_${c.id}_${side}`, false);
        corGroup.add(sideW);
      }
    }

    // Retractable Spike Gates inside spike corridors!
    if (c.hasSpikeGate) {
      const gateGroup = new THREE.Group();
      gateGroup.position.set(c.x, midY, c.z);
      if (c.axis === 'x') gateGroup.rotation.y = Math.PI / 2;

      const span = c.axis === 'z' ? c.w - 0.6 : c.d - 0.6;
      const grateMat = new THREE.MeshStandardMaterial({
        color: 0x26172e,
        roughness: 0.65,
        metalness: 0.5,
      });
      const grate = new THREE.Mesh(new THREE.BoxGeometry(span, 0.14, 1.85), grateMat);
      grate.position.y = 0.05;
      grate.receiveShadow = true;
      gateGroup.add(grate);

      // Floor slot holes
      const holeMat = new THREE.MeshBasicMaterial({ color: 0x0b050f });
      const spikesHolder = new THREE.Group();
      const spikeBodyMat = new THREE.MeshStandardMaterial({
        color: 0x8f749c,
        roughness: 0.35,
        metalness: 0.72,
      });
      const spikeTipMat = new THREE.MeshStandardMaterial({
        color: 0xe3d6ec,
        emissive: 0x6b2242,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.85,
      });

      const cols = 5;
      const rows = 2;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const sx = -span / 2 + 0.5 + (col / (cols - 1)) * (span - 1.0);
          const sz = (r - 0.5) * 0.82;

          const hole = new THREE.Mesh(new THREE.CircleGeometry(0.24, 8), holeMat);
          hole.rotation.x = -Math.PI / 2;
          hole.position.set(sx, 0.13, sz);
          gateGroup.add(hole);

          const spike = new THREE.Group();
          spike.position.set(sx, 0, sz);

          const shaft = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.25, 6), spikeBodyMat);
          shaft.position.y = 0.65;
          shaft.castShadow = true;
          spike.add(shaft);

          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 6), spikeTipMat);
          tip.position.y = 1.2;
          spike.add(tip);

          spikesHolder.add(spike);
        }
      }

      const initialRaised = Boolean(c.spikesRaised);
      spikesHolder.position.y = initialRaised ? 0.05 : -1.32;
      gateGroup.add(spikesHolder);
      gateGroup.userData.spikesHolder = spikesHolder;
      gateGroup.userData.currentRaise = initialRaised ? 1 : 0;

      corGroup.add(gateGroup);
      spikeMeshes.set(c.id, gateGroup);
    }

    root.add(corGroup);
  }

  // =========================================================================
  // 3. ICONIC LANDMARKS FOR ALL 8 CHAMBERS
  // =========================================================================

  // --- A) FLOWERBED: Golden Flower Cluster + Tilted Volumetric Sunbeam Shaft ---
  {
    const b = CHAMBER_SPECS.flowerbed.bounds;
    const flowerbed = createGoldenFlowerbed();
    flowerbed.position.set(b.x, b.y, b.z);
    root.add(flowerbed);

    // Tilted volumetric sunbeam shaft (dual nested open-ended cones)
    const outerBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffe484,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfff6c4,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const beamGroup = new THREE.Group();
    beamGroup.position.set(b.x - 1.2, b.y + 9.2, b.z - 0.8);
    beamGroup.rotation.z = -0.18;
    beamGroup.rotation.x = 0.12;

    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(4.4, 20, 24, 1, true), outerBeamMat);
    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(2.3, 20, 20, 1, true), innerBeamMat);
    beamGroup.add(outerCone, innerCone);
    root.add(beamGroup);
    animated.sunbeams.push(outerCone, innerCone);

    // Warm golden glow disc on top of the flowers
    const sunPool = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffdf7a,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sunPool.rotation.x = -Math.PI / 2;
    sunPool.position.set(b.x, b.y + 0.04, b.z);
    root.add(sunPool);
  }

  // --- B) ENTRANCE: Symmetrical Double Steps/Balustrades + Crimson Leaf Pile + Wall Plaque ---
  {
    const b = CHAMBER_SPECS.entrance.bounds;
    // Symmetrical twin ornamental Ruins staircases flanking the north doorway (x=-35..-29)
    for (const side of [-1, 1]) {
      const stairGroup = new THREE.Group();
      const sx = b.x + side * 6.0;
      const sz = b.z - 5.2;
      stairGroup.position.set(sx, b.y, sz);

      // 4 stepped purple stone tiers climbing north
      for (let i = 0; i < 4; i++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.32, 0.82), pillarMat);
        step.position.set(0, 0.16 + i * 0.3, -i * 0.65);
        step.castShadow = true;
        step.receiveShadow = true;
        stairGroup.add(step);
      }

      // Upper landing platform & carved balustrade posts
      const landing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.35, 1.5), stoneDarkMat);
      landing.position.set(0, 0.67, -2.55);
      landing.receiveShadow = true;
      stairGroup.add(landing);

      for (const bx of [-1.6, 1.6]) {
        const newel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.4, 0.42), stoneTrimMat);
        newel.position.set(bx, 0.7, 0.4);
        newel.castShadow = true;
        stairGroup.add(newel);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 2.8), stoneTrimMat);
        rail.position.set(bx, 1.5, -1.0);
        rail.rotation.x = 0.38;
        stairGroup.add(rail);
      }

      root.add(stairGroup);
    }

    // Lush pile of crimson autumn leaves around save_entrance (-33, 0.6, 21)
    const leafPile = new THREE.Group();
    leafPile.position.set(-33, b.y, 21);
    const leafDecal = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.4), leafCarpetMat);
    leafDecal.rotation.x = -Math.PI / 2;
    leafDecal.position.y = 0.04;
    leafPile.add(leafDecal);

    // 3D sculpted crimson mound in center
    const moundLeafMat = new THREE.MeshStandardMaterial({
      color: RUINS_PALETTE.leafCrimson,
      roughness: 0.78,
    });
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), moundLeafMat);
    mound.scale.set(1.4, 0.35, 1.15);
    mound.position.y = 0.16;
    mound.receiveShadow = true;
    leafPile.add(mound);
    root.add(leafPile);

    // Wall / lectern stone plaque at (-32, 0.6, 9.2)
    const plaqueGroup = new THREE.Group();
    plaqueGroup.position.set(-32, b.y, 9.2);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.45), pillarMat);
    plinth.position.y = 0.45;
    plinth.castShadow = true;
    plaqueGroup.add(plinth);
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.72, 0.16), stoneTrimMat);
    tablet.position.set(0, 1.12, 0.04);
    tablet.rotation.x = -0.25;
    tablet.castShadow = true;
    plaqueGroup.add(tablet);
    const textGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.46),
      new THREE.MeshBasicMaterial({ color: 0xffdf9e, transparent: true, opacity: 0.65 })
    );
    textGlow.position.set(0, 1.14, 0.14);
    textGlow.rotation.x = -0.25;
    plaqueGroup.add(textGlow);
    tagInteractable(plaqueGroup, 'plaque_entrance');
    root.add(plaqueGroup);
    interactableMeshes.set('plaque_entrance', plaqueGroup);
  }

  // --- C) SPIKES: Glowing Switch Lever ---
  {
    const b = CHAMBER_SPECS.spikes.bounds;
    const switchGroup = new THREE.Group();
    switchGroup.position.set(-25.5, b.y, -5.5);

    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.75), pillarMat);
    stand.position.y = 0.6;
    stand.castShadow = true;
    switchGroup.add(stand);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.16), stoneDarkMat);
    plate.position.set(0, 0.9, 0.36);
    switchGroup.add(plate);

    const leverPivot = new THREE.Group();
    leverPivot.position.set(0, 0.95, 0.4);
    const leverRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.72, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b2c40, metalness: 0.6, roughness: 0.35 })
    );
    leverRod.position.y = 0.32;
    leverPivot.add(leverRod);

    const leverKnob = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xffa62b,
        emissiveIntensity: 1.0,
        roughness: 0.25,
      })
    );
    leverKnob.position.y = 0.68;
    leverPivot.add(leverKnob);
    leverPivot.rotation.x = 0.45;
    switchGroup.add(leverPivot);

    const indicatorMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      new THREE.MeshStandardMaterial({
        color: 0x62f5a8,
        emissive: 0x30d480,
        emissiveIntensity: 1.2,
      })
    );
    indicatorMesh.position.set(0, 1.55, 0);
    switchGroup.add(indicatorMesh);

    switchGroup.userData.leverPivot = leverPivot;
    switchGroup.userData.indicatorMesh = indicatorMesh;
    tagInteractable(switchGroup, 'switch_spikes_main');
    root.add(switchGroup);
    interactableMeshes.set('switch_spikes_main', switchGroup);
  }

  // --- D) FROGGIT HALL: Monster Candy Pedestal + Ancient Purple Pillars ---
  {
    const b = CHAMBER_SPECS.froggit_hall.bounds;

    // 4 ancient fluted purple pillars framing the grand hall (clear of walkways)
    const pillarPositions: Array<[number, number]> = [
      [b.x - 6.6, b.z - 4.6],
      [b.x + 6.6, b.z - 4.6],
      [b.x - 6.6, b.z + 4.6],
      [b.x + 6.6, b.z + 4.6],
    ];
    for (const [px, pz] of pillarPositions) {
      const col = new THREE.Group();
      col.position.set(px, b.y, pz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.35, 1.15), stoneDarkMat);
      base.position.y = 0.175;
      col.add(base);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.3, 10), pillarMat);
      shaft.position.y = 1.95;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      col.add(shaft);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 1.1), stoneTrimMat);
      cap.position.y = 3.65;
      col.add(cap);
      root.add(col);
    }

    // Iconic Monster Candy stone pedestal + colorful bowl at (-8.5, 1.0, 11.5)
    const candyGroup = new THREE.Group();
    candyGroup.position.set(-8.5, b.y, 11.5);

    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.25, 8), stoneDarkMat);
    pedBase.position.y = 0.125;
    candyGroup.add(pedBase);

    const pedShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.0, 8), pillarMat);
    pedShaft.position.y = 0.72;
    pedShaft.castShadow = true;
    candyGroup.add(pedShaft);

    const pedTop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.95), stoneTrimMat);
    pedTop.position.y = 1.26;
    candyGroup.add(pedTop);

    const bowlGroup = new THREE.Group();
    bowlGroup.position.y = 1.38;
    const bowlMat = new THREE.MeshStandardMaterial({
      color: 0xf4ecf7,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });
    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      bowlMat
    );
    bowl.position.y = 0.34;
    bowl.castShadow = true;
    bowlGroup.add(bowl);

    // Colorful wrapped Monster Candies inside bowl
    const candyColors = [0xff66b3, 0x66e0ff, 0xffe066, 0x7eff9b, 0xc77dff];
    const candies: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const cMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 6),
        new THREE.MeshStandardMaterial({
          color: candyColors[i],
          emissive: candyColors[i],
          emissiveIntensity: 0.25,
          roughness: 0.3,
        })
      );
      cMesh.scale.set(1.3, 0.85, 0.85);
      cMesh.position.set(Math.cos(a) * 0.14, 0.2 + (i % 2) * 0.08, Math.sin(a) * 0.14);
      bowlGroup.add(cMesh);
      candies.push(cMesh);
    }

    candyGroup.add(bowlGroup);
    candyGroup.userData.bowlGroup = bowlGroup;
    candyGroup.userData.candies = candies;
    tagInteractable(candyGroup, 'candy_bowl');
    root.add(candyGroup);
    interactableMeshes.set('candy_bowl', candyGroup);
  }

  // --- E) NAPSTABLOOK: Serene Sunken Pale-Violet Stones + Floating 3D Eighth-Notes + Faded Ribbon ---
  {
    const b = CHAMBER_SPECS.napstablook.bounds;

    // Serene sunken pale-violet circular stone clearing
    const clearingMat = new THREE.MeshStandardMaterial({
      color: 0x7664a3,
      roughness: 0.72,
    });
    const innerRing = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.08, 20), clearingMat);
    innerRing.position.set(b.x, b.y + 0.03, b.z);
    innerRing.receiveShadow = true;
    root.add(innerRing);

    const steppingMat = new THREE.MeshStandardMaterial({ color: 0x9987c9, roughness: 0.7 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.09, 7), steppingMat);
      stone.position.set(b.x + Math.cos(a) * 5.2, b.y + 0.04, b.z + Math.sin(a) * 4.4);
      stone.receiveShadow = true;
      root.add(stone);
    }

    // Floating 3D eighth-note music glyphs
    const noteMat = new THREE.MeshStandardMaterial({
      color: 0xd6e8ff,
      emissive: 0x7fb4ff,
      emissiveIntensity: 1.1,
      roughness: 0.25,
    });
    const noteCoords: Array<[number, number, number]> = [
      [b.x - 3.5, b.y + 2.4, b.z - 1.5],
      [b.x + 2.8, b.y + 2.9, b.z - 2.6],
      [b.x - 0.8, b.y + 3.2, b.z + 2.4],
      [b.x + 4.2, b.y + 2.3, b.z + 1.8],
      [b.x - 5.2, b.y + 2.6, b.z + 2.6],
    ];
    noteCoords.forEach(([nx, ny, nz], idx) => {
      const note = new THREE.Group();
      note.position.set(nx, ny, nz);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), noteMat);
      head.scale.set(1.25, 0.85, 0.65);
      head.rotation.z = 0.35;
      note.add(head);

      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), noteMat);
      stem.position.set(0.16, 0.36, 0);
      note.add(stem);

      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.06), noteMat);
      flag.position.set(0.3, 0.66, 0);
      flag.rotation.z = -0.35;
      note.add(flag);

      root.add(note);
      animated.musicNotes.push({ group: note, baseY: ny, phase: idx * 1.3 });
    });

    // Faded Ribbon pickup at (-10.5, 1.2, -16.5)
    const ribbonGroup = new THREE.Group();
    ribbonGroup.position.set(-10.5, b.y, -16.5);

    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.14, 12), steppingMat);
    cushion.position.y = 0.07;
    ribbonGroup.add(cushion);

    const bowHolder = new THREE.Group();
    bowHolder.position.y = 0.82;
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xff8ab8,
      emissive: 0xd94884,
      emissiveIntensity: 0.65,
      roughness: 0.4,
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), ribbonMat);
    bowHolder.add(knot);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 14), ribbonMat);
      loop.position.set(side * 0.22, 0.04, 0);
      loop.rotation.z = side * 0.3;
      bowHolder.add(loop);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.04), ribbonMat);
      tail.position.set(side * 0.14, -0.22, 0);
      tail.rotation.z = side * 0.28;
      bowHolder.add(tail);
    }

    const glint = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.6, 18),
      new THREE.MeshBasicMaterial({
        color: 0xffb3d6,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glint.rotation.x = -Math.PI / 2;
    glint.position.y = 0.16;
    ribbonGroup.add(glint, bowHolder);
    ribbonGroup.userData.pickupVisual = bowHolder;
    ribbonGroup.userData.pickupGlint = glint;
    animated.floatingPickups.push({ mesh: bowHolder, baseY: 0.82, phase: 0.7 });

    tagInteractable(ribbonGroup, 'pickup_ribbon');
    root.add(ribbonGroup);
    interactableMeshes.set('pickup_ribbon', ribbonGroup);
  }

  // --- F) SPIDER SALE: Stretched Silk Cobwebs + Bake-Sale Stall Awning & Lantern Jars ---
  {
    const b = CHAMBER_SPECS.spider_sale.bounds;
    const webMat = new THREE.MeshBasicMaterial({
      map: webTex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Corner cobwebs stretched across ceiling/wall corners
    const webCorners: Array<{ x: number; y: number; z: number; ry: number; rx: number }> = [
      { x: b.x - b.w / 2 + 1.8, y: b.y + 2.5, z: b.z - b.d / 2 + 1.8, ry: Math.PI / 4, rx: 0.45 },
      { x: b.x + b.w / 2 - 1.8, y: b.y + 2.5, z: b.z - b.d / 2 + 1.8, ry: -Math.PI / 4, rx: 0.45 },
      { x: b.x + b.w / 2 - 1.6, y: b.y + 1.2, z: b.z + b.d / 2 - 1.6, ry: -Math.PI * 0.75, rx: 0.35 },
    ];
    for (const wc of webCorners) {
      const web = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), webMat);
      web.position.set(wc.x, wc.y, wc.z);
      web.rotation.set(wc.rx, wc.ry, 0);
      root.add(web);
    }

    // Spider Bake-Sale Stall at (-2.5, 0.8, 43.5)
    const shopGroup = new THREE.Group();
    shopGroup.position.set(-2.5, b.y, 43.5);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4d2a3d, roughness: 0.85 });
    const awningMat = new THREE.MeshStandardMaterial({
      color: 0x8f338f,
      emissive: 0x3b0f47,
      emissiveIntensity: 0.3,
      roughness: 0.7,
    });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe688e0, roughness: 0.65 });

    // Counter
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 1.3), woodMat);
    counter.position.y = 0.525;
    counter.castShadow = true;
    counter.receiveShadow = true;
    shopGroup.add(counter);

    // 4 Corner poles
    for (const px of [-1.45, 1.45]) {
      for (const pz of [-0.55, 0.55]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.5, 6), woodMat);
        pole.position.set(px, 1.25, pz);
        pole.castShadow = true;
        shopGroup.add(pole);
      }
    }

    // Sloped purple-and-magenta striped awning
    const awning = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 1.85), awningMat);
    awning.position.set(0, 2.5, 0);
    awning.rotation.x = 0.22;
    awning.castShadow = true;
    shopGroup.add(awning);

    for (let sx = -1.4; sx <= 1.4; sx += 0.7) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 1.88), stripeMat);
      stripe.position.set(sx, 2.51, 0);
      stripe.rotation.x = 0.22;
      shopGroup.add(stripe);
    }

    // Spider donuts & glowing cider jars on counter
    const donutMat = new THREE.MeshStandardMaterial({ color: 0x733a6b, roughness: 0.6 });
    for (let i = 0; i < 3; i++) {
      const donut = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.07, 7, 12), donutMat);
      donut.rotation.x = Math.PI / 2;
      donut.position.set(-0.7 + i * 0.38, 1.12, 0.1);
      shopGroup.add(donut);
    }

    // Tiny glowing lantern jars hanging under awning
    const jarMat = new THREE.MeshStandardMaterial({
      color: 0xffd180,
      emissive: 0xff9e3d,
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.9,
    });
    for (const jx of [-1.1, 1.1]) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8), jarMat);
      jar.position.set(jx, 2.18, -0.72);
      shopGroup.add(jar);
    }

    // Subtle hanging cobweb drape on stall
    const stallWeb = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), webMat);
    stallWeb.position.set(1.05, 1.85, -0.58);
    shopGroup.add(stallWeb);

    tagInteractable(shopGroup, 'spider_shop');
    root.add(shopGroup);
    interactableMeshes.set('spider_shop', shopGroup);
  }

  // --- G) BALCONY: Grand Pillared Chasm + Miniature Old Ruins City Skyline + Toy Knife ---
  {
    const b = CHAMBER_SPECS.balcony.bounds;

    // Grand fluted pillars along the balcony overlook
    const balconyCols: Array<[number, number]> = [
      [b.x + 8.5, b.z - 12],
      [b.x + 8.5, b.z + 10],
      [b.x + 2.0, b.z + 15.6],
      [b.x - 5.5, b.z + 15.6],
    ];
    balconyCols.forEach(([cx, cz], bi) => {
      const colId = `balcony_col_${bi}`;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.55, 4.4, 10), pillarMat);
      col.position.set(cx, b.y + 2.2, cz);
      col.castShadow = true;
      registerCutaway(col, colId, true);
      root.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.3, 1.25), stoneTrimMat);
      cap.position.set(cx, b.y + 4.45, cz);
      registerCutaway(cap, colId, true);
      root.add(cap);
      addRadialAo(root, cx, b.y, cz, 1.12);
    });

    // Deep dark chasm abyss floor at y = -14
    const abyssFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshBasicMaterial({ color: 0x090410 })
    );
    abyssFloor.rotation.x = -Math.PI / 2;
    abyssFloor.position.set(42, -14, 22);
    root.add(abyssFloor);

    // Layered drifting purple-violet chasm mist veils for atmospheric 3D parallax depth
    const mistSpecs = [
      { y: -10.2, color: 0x381952, opacity: 0.42, speed: 0.45, phase: 0.0, rep: 3 },
      { y: -6.8, color: 0x5c2d82, opacity: 0.24, speed: -0.32, phase: 2.1, rep: 2 },
      { y: -3.2, color: 0x7b4aa8, opacity: 0.14, speed: 0.22, phase: 4.3, rep: 2 },
    ];
    for (const ms of mistSpecs) {
      const mTex = mistVeilTex.clone();
      mTex.repeat.set(ms.rep, ms.rep);
      mTex.needsUpdate = true;
      const veil = new THREE.Mesh(
        new THREE.PlaneGeometry(98, 98),
        new THREE.MeshBasicMaterial({
          map: mTex,
          color: ms.color,
          transparent: true,
          opacity: ms.opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      veil.rotation.x = -Math.PI / 2;
      veil.position.set(40, ms.y, 24);
      root.add(veil);
      animated.chasmMistPlanes.push({
        mesh: veil,
        baseX: 40,
        baseZ: 24,
        speed: ms.speed,
        phase: ms.phase,
      });
    }

    // Miniature Old Ruins City skyline silhouettes rising from y = -14!
    const cityGroup = new THREE.Group();
    const cityTowerMats = [
      new THREE.MeshStandardMaterial({ color: 0x271436, emissive: 0x160921, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x341c47, emissive: 0x1e0e2e, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: 0x412457, emissive: 0x241136, roughness: 0.85 }),
    ];
    const windowGoldMat = new THREE.MeshBasicMaterial({ color: 0xffd275 });
    const windowVioletMat = new THREE.MeshBasicMaterial({ color: 0xd49eff });

    // Place 34 stylized ancient towers/spires/aqueducts across south & east void (keeping clear of toriel_home!)
    const citySpots: Array<[number, number]> = [];
    for (let i = 0; i < 34; i++) {
      const zone = i % 3;
      let tx: number;
      let tz: number;
      if (zone === 0) {
        // South of balcony
        tx = 12 + hash2(i, 101) * 34;
        tz = 23 + hash2(i, 103) * 28;
      } else if (zone === 1) {
        // South-east beneath toriel_home overlook
        tx = 42 + hash2(i, 107) * 32;
        tz = 21 + hash2(i, 109) * 30;
      } else {
        // Far east vista beyond the Heavy Door
        tx = 68 + hash2(i, 113) * 22;
        tz = -18 + hash2(i, 127) * 52;
      }
      citySpots.push([tx, tz]);
    }

    citySpots.forEach(([tx, tz], idx) => {
      const tw = 1.8 + hash2(idx, 201) * 3.2;
      const td = 1.8 + hash2(idx, 203) * 3.2;
      const th = 3.5 + hash2(idx, 207) * 7.8;

      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(tw, th, td),
        cityTowerMats[idx % cityTowerMats.length]
      );
      tower.position.set(tx, -14 + th / 2, tz);
      cityGroup.add(tower);

      // Spire or dome roof on select towers
      if (idx % 3 === 0) {
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(tw * 0.65, 2.4, 6),
          cityTowerMats[(idx + 1) % cityTowerMats.length]
        );
        spire.position.set(tx, -14 + th + 1.2, tz);
        cityGroup.add(spire);
      } else if (idx % 3 === 1) {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(tw * 0.45, 8, 6),
          cityTowerMats[(idx + 2) % cityTowerMats.length]
        );
        dome.position.set(tx, -14 + th + 0.1, tz);
        cityGroup.add(dome);
      }

      // Tiny glowing miniature city windows & distant beacon lights
      const winCount = 2 + (idx % 3);
      for (let w = 0; w < winCount; w++) {
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.44, 0.32),
          (idx + w) % 4 === 0 ? windowVioletMat : windowGoldMat
        );
        win.position.set(
          tx + (hash2(idx * 5 + w, 301) - 0.5) * (tw * 0.65),
          -14 + th * (0.45 + w * 0.2),
          tz - td / 2 - 0.05
        );
        cityGroup.add(win);
        if (w === 0) {
          animated.cityLights.push({ mesh: win, phase: idx * 0.9 });
        }
      }
    });

    // Iconic distant aqueduct arch spanning the chasm
    const bridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(28, 0.9, 1.4), cityTowerMats[1]);
    bridgeBeam.position.set(34, -8.2, 32);
    bridgeBeam.rotation.y = 0.28;
    cityGroup.add(bridgeBeam);

    // Floating distant golden/violet firefly lights over the Old Ruins City
    for (let i = 0; i < 20; i++) {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 6, 6),
        i % 2 === 0 ? windowGoldMat : windowVioletMat
      );
      orb.position.set(
        16 + hash2(i, 401) * 52,
        -9.5 + hash2(i, 403) * 8.0,
        21 + hash2(i, 407) * 28
      );
      cityGroup.add(orb);
      animated.cityLights.push({ mesh: orb, phase: i * 1.4 });
    }

    root.add(cityGroup);

    // Gleaming Toy Knife pickup at (29.5, 1.5, 14.2)
    const knifeGroup = new THREE.Group();
    knifeGroup.position.set(29.5, b.y, 14.2);

    const knifeHolder = new THREE.Group();
    knifeHolder.position.y = 0.85;
    knifeHolder.rotation.z = -0.45;

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b6ea5, roughness: 0.4 })
    );
    handle.position.y = -0.22;
    knifeHolder.add(handle);

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.06, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x8cc9ff, roughness: 0.3 })
    );
    knifeHolder.add(guard);

    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.65, 4),
      new THREE.MeshStandardMaterial({
        color: 0xc2f0ff,
        emissive: 0x5cc8ff,
        emissiveIntensity: 0.95,
        roughness: 0.15,
        metalness: 0.4,
      })
    );
    blade.scale.set(1.0, 1.0, 0.25);
    blade.position.y = 0.34;
    knifeHolder.add(blade);

    const knifeGlint = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 18),
      new THREE.MeshBasicMaterial({
        color: 0x7ce3ff,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    knifeGlint.rotation.x = -Math.PI / 2;
    knifeGlint.position.y = 0.06;

    knifeGroup.add(knifeHolder, knifeGlint);
    knifeGroup.userData.pickupVisual = knifeHolder;
    knifeGroup.userData.pickupGlint = knifeGlint;
    animated.floatingPickups.push({ mesh: knifeHolder, baseY: 0.85, phase: 2.1 });

    tagInteractable(knifeGroup, 'pickup_knife');
    root.add(knifeGroup);
    interactableMeshes.set('pickup_knife', knifeGroup);
  }

  // --- H) TORIEL'S HOME: Crooked Autumn Tree + Warm Cottage + Pie Table + Heavy Ruins Door ---
  let heavyDoorGroup = new THREE.Group();
  {
    const b = CHAMBER_SPECS.toriel_home.bounds;

    // Iconic crooked dark-bark autumn tree in the courtyard beside the cottage
    const autumnTree = createCrookedAutumnTree(animated);
    autumnTree.position.set(44.8, b.y, -8.8);
    root.add(autumnTree);

    // Rich crimson autumn leaf carpet scattered beneath the tree & courtyard
    const carpetPositions: Array<[number, number, number]> = [
      [44.8, -8.5, 5.4],
      [47.0, 6.5, 3.8],
      [51.5, 11.2, 4.4],
    ];
    for (const [lx, lz, size] of carpetPositions) {
      const carpet = new THREE.Mesh(new THREE.PlaneGeometry(size, size), leafCarpetMat);
      carpet.rotation.x = -Math.PI / 2;
      carpet.rotation.z = lx;
      carpet.position.set(lx, b.y + 0.04, lz);
      root.add(carpet);
    }

    // Toriel's cozy warm storybook cottage facade along north wall (x=54.5, z=-12.0)
    const cottageGroup = new THREE.Group();
    cottageGroup.position.set(54.5, b.y, b.z - b.d / 2 + 0.04);

    const facadeMat = new THREE.MeshStandardMaterial({
      map: cottageTex,
      emissive: 0x3b2016,
      emissiveIntensity: 0.25,
      roughness: 0.82,
    });
    const sideWallMat = new THREE.MeshStandardMaterial({ color: 0x57375c, roughness: 0.88 });
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(10.8, 5.2, 4.4),
      [sideWallMat, sideWallMat, sideWallMat, sideWallMat, facadeMat, sideWallMat]
    );
    body.position.set(0, 2.6, -2.0);
    body.castShadow = true;
    body.receiveShadow = true;
    cottageGroup.add(body);

    // Pitched violet-slate storybook roof
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3a2042, roughness: 0.85 });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.15, 1, 0.65);
    roof.position.set(0, 6.75, -2.0);
    roof.castShadow = true;
    cottageGroup.add(roof);

    // Stone chimney + warm rising smoke puffs
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.0, 1.15), stoneDarkMat);
    chimney.position.set(3.4, 6.8, -2.2);
    chimney.castShadow = true;
    cottageGroup.add(chimney);

    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xe8dcf2,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42 + i * 0.08, 8, 6), smokeMat.clone());
      const origin = new THREE.Vector3(54.5 + 3.4, b.y + 8.5, b.z - b.d / 2 - 2.35);
      puff.position.copy(origin);
      root.add(puff);
      animated.smokePuffs.push({ mesh: puff, origin, phase: i / 6 });
    }

    // Warm golden amber window glow spill light in front of cottage
    const porchLight = new THREE.PointLight(0xffb454, 2.4, 15, 1.5);
    porchLight.position.set(0, 2.8, 1.8);
    cottageGroup.add(porchLight);

    // Cozy porch awning & lantern over door
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 1.6), roofMat);
    porchRoof.position.set(0, 3.3, 0.85);
    porchRoof.rotation.x = 0.18;
    cottageGroup.add(porchRoof);

    root.add(cottageGroup);

    // Cinnamon-Butterscotch Pie on a warm wooden table at (52.5, 2.0, -7.5)
    const pieTableGroup = new THREE.Group();
    pieTableGroup.position.set(52.5, b.y, -7.5);

    const oakMat = new THREE.MeshStandardMaterial({ color: 0x6e4332, roughness: 0.78 });
    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.14, 14), oakMat);
    tableTop.position.y = 0.86;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    pieTableGroup.add(tableTop);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.84, 6), oakMat);
      leg.position.set(Math.cos(a) * 0.62, 0.42, Math.sin(a) * 0.62);
      leg.castShadow = true;
      pieTableGroup.add(leg);
    }

    // Cream lace cloth
    const cloth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.74, 0.78, 0.04, 14),
      new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.85 })
    );
    cloth.position.y = 0.95;
    pieTableGroup.add(cloth);

    // Pie dish & golden Butterscotch-Cinnamon Pie
    const pieGroup = new THREE.Group();
    pieGroup.position.y = 1.02;
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.36, 0.12, 14),
      new THREE.MeshStandardMaterial({ color: 0xeae2dc, roughness: 0.35 })
    );
    pieGroup.add(dish);

    const crust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.4, 0.14, 14),
      new THREE.MeshStandardMaterial({
        color: 0xe6a145,
        emissive: 0x61320b,
        emissiveIntensity: 0.35,
        roughness: 0.55,
      })
    );
    crust.position.y = 0.06;
    pieGroup.add(crust);

    const crustRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.06, 7, 16),
      new THREE.MeshStandardMaterial({ color: 0xf2ba63, roughness: 0.5 })
    );
    crustRim.rotation.x = Math.PI / 2;
    crustRim.position.y = 0.13;
    pieGroup.add(crustRim);

    pieTableGroup.add(pieGroup);
    pieTableGroup.userData.pieGroup = pieGroup;
    tagInteractable(pieTableGroup, 'pie_table');
    root.add(pieTableGroup);
    interactableMeshes.set('pie_table', pieTableGroup);

    // Monumental Heavy Door of the Ruins at (62.5, 2.0, 2.0)
    heavyDoorGroup = new THREE.Group();
    heavyDoorGroup.name = 'HeavyDoorOfTheRuins';
    heavyDoorGroup.position.set(62.5, b.y, 2.0);

    // Massive carved stone buttresses framing the door
    for (const side of [-1, 1]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.4, 1.4), pillarMat);
      buttress.position.set(0.1, 3.2, side * 3.1);
      buttress.castShadow = true;
      buttress.receiveShadow = true;
      heavyDoorGroup.add(buttress);

      const finial = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.45, 1.65), stoneTrimMat);
      finial.position.set(0.1, 6.55, side * 3.1);
      heavyDoorGroup.add(finial);

      // Flanking ceremonial iron braziers burning warmly with radial glow halo
      const brazier = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.28, 1.25, 8),
        new THREE.MeshStandardMaterial({ color: 0x2a1d30, metalness: 0.65, roughness: 0.45 })
      );
      brazier.position.set(-1.15, 0.625, side * 3.1);
      brazier.castShadow = true;
      heavyDoorGroup.add(brazier);
      addRadialAo(heavyDoorGroup, -1.15, 0, side * 3.1, 0.95);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.85, 8),
        new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.92 })
      );
      flame.position.set(-1.15, 1.55, side * 3.1);
      heavyDoorGroup.add(flame);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: torchHaloTex,
          color: 0xffc168,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.set(-1.15, 1.62, side * 3.1);
      halo.scale.set(2.35, 2.35, 1);
      heavyDoorGroup.add(halo);

      let brazierLight: THREE.PointLight | undefined;
      if (side === 1) {
        brazierLight = new THREE.PointLight(0xff9f45, 2.1, 13, 1.65);
        brazierLight.position.set(-1.5, 2.2, 0);
        heavyDoorGroup.add(brazierLight);
      }

      animated.torchFlames.push({
        mesh: flame,
        baseScaleY: 1,
        phase: side * 2.1,
        light: brazierLight,
        halo,
      });
    }

    // Towering lintel arch over Heavy Door
    const topLintel = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.15, 7.9), stoneTrimMat);
    topLintel.position.set(0.1, 6.3, 0);
    topLintel.castShadow = true;
    heavyDoorGroup.add(topLintel);

    // Heavy Door relief slab (faces -X into Toriel's Home!)
    const doorFaceMat = new THREE.MeshStandardMaterial({
      map: heavyDoorTex,
      bumpMap: brickBumpBase,
      bumpScale: 0.08,
      emissive: 0x3b1f4f,
      emissiveIntensity: 0.25,
      roughness: 0.7,
      metalness: 0.16,
    });
    const doorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 5.75, 4.9),
      [stoneDarkMat, doorFaceMat, stoneDarkMat, stoneDarkMat, stoneDarkMat, stoneDarkMat]
    );
    doorSlab.position.set(0.25, 2.88, 0);
    doorSlab.castShadow = true;
    doorSlab.receiveShadow = true;
    heavyDoorGroup.add(doorSlab);
    heavyDoorGroup.userData.doorFaceMat = doorFaceMat;

    // 3D glowing Delta Rune medallion accent on the door
    const emblemMat = new THREE.MeshStandardMaterial({
      color: 0xd9b3ff,
      emissive: 0x9b5de5,
      emissiveIntensity: 0.7,
      roughness: 0.3,
    });
    const emblemOrb = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.08, 8, 18), emblemMat);
    emblemOrb.rotation.y = Math.PI / 2;
    emblemOrb.position.set(-0.22, 3.7, 0);
    heavyDoorGroup.add(emblemOrb);
    heavyDoorGroup.userData.emblemMat = emblemMat;

    // Faint chilly Snowdin cyan-white light seeping beneath the monumental door threshold!
    const snowdinSeep = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 4.6),
      new THREE.MeshBasicMaterial({
        color: 0xa8e0ff,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    snowdinSeep.rotation.x = -Math.PI / 2;
    snowdinSeep.position.set(-0.6, 0.05, 0);
    heavyDoorGroup.add(snowdinSeep);

    tagInteractable(heavyDoorGroup, 'heavy_door');
    root.add(heavyDoorGroup);
    interactableMeshes.set('heavy_door', heavyDoorGroup);
  }

  // =========================================================================
  // 4. REGISTER ALL SAVE POINTS FROM INITIAL INTERACTABLES
  // =========================================================================
  const initialInteractables = createInitialInteractables();
  for (const item of initialInteractables) {
    if (item.type === 'save_point') {
      const b = CHAMBER_SPECS[item.chamberId].bounds;
      const saveGroup = createSavePointGroup(animated);
      saveGroup.position.set(item.pos.x, b.y, item.pos.z);
      tagInteractable(saveGroup, item.id);
      root.add(saveGroup);
      interactableMeshes.set(item.id, saveGroup);
    }
  }

  return {
    root,
    floorMeshes,
    cutawayWalls,
    spikeMeshes,
    hiveMeshes,
    chamberLights,
    gooOverlays,
    interactableMeshes,
    heavyDoorGroup,
    animated,
  };
}
