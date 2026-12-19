import type {
  BattleBullet,
  BattleMenuVerb,
  BattleState,
  PortraitId,
  WorldState,
} from '../core/types.ts';

function romanTier(tier: number): string {
  const map: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, Math.floor(tier));
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const s = size;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.72);
  ctx.bezierCurveTo(cx - s * 1.15, cy + s * 0.05, cx - s * 1.05, cy - s * 0.9, cx, cy - s * 0.28);
  ctx.bezierCurveTo(cx + s * 1.05, cy - s * 0.9, cx + s * 1.15, cy + s * 0.05, cx, cy + s * 0.72);
  ctx.closePath();
}

/**
 * Draws Frisk's signature Alma de las Almas:
 * outer crimson halo ring + larger crimson heart + bright red core heart layered on top.
 */
function drawSoulOfSouls(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  layers: number,
  timeSec: number,
  flashing = false,
  resonanceReady = false
): void {
  if (flashing && Math.floor(timeSec * 18) % 2 === 0) return;

  ctx.save();
  const pulse = 1 + Math.sin(timeSec * 5.2) * 0.09;

  // Soft crimson ambient glow beneath the layered Soul
  const auraR = radius * (resonanceReady ? 2.85 : 2.35) * pulse;
  const glow = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, auraR);
  glow.addColorStop(0, 'rgba(255, 36, 66, 0.52)');
  glow.addColorStop(0.55, 'rgba(181, 0, 29, 0.22)');
  glow.addColorStop(1, 'rgba(181, 0, 29, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Outer pulsing crimson halo ring(s)
  const ringCount = Math.max(1, Math.min(3, Math.ceil(layers / 2)));
  for (let i = 0; i < ringCount; i++) {
    const r = radius * (1.48 + i * 0.4) * pulse;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      i === 0
        ? resonanceReady
          ? 'rgba(255, 110, 132, 0.96)'
          : 'rgba(255, 46, 78, 0.88)'
        : 'rgba(181, 0, 29, 0.52)';
    ctx.lineWidth = i === 0 ? 1.85 : 1.15;
    ctx.stroke();
  }

  // Counter-rotating subtle crimson arc segments around the halo
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-timeSec * 1.45);
  ctx.strokeStyle = 'rgba(255, 92, 114, 0.65)';
  ctx.lineWidth = 1.25;
  const arcR = radius * 1.72 * pulse;
  for (let k = 0; k < 3; k++) {
    const start = (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(0, 0, arcR, start, start + 0.65);
    ctx.stroke();
  }
  ctx.restore();

  // Orbiting crimson motes on the outer halo
  const orbCount = Math.min(6, Math.max(2, layers));
  for (let i = 0; i < orbCount; i++) {
    const a = timeSec * 2.5 + (i * Math.PI * 2) / orbCount;
    const ox = cx + Math.cos(a) * radius * 1.5 * pulse;
    const oy = cy + Math.sin(a) * radius * 1.5 * pulse;
    ctx.fillStyle = resonanceReady ? '#ffd6de' : '#ff6b81';
    ctx.beginPath();
    ctx.arc(ox, oy, resonanceReady ? 2.0 : 1.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep crimson outer heart ("rojo alrededor")
  drawHeartPath(ctx, cx, cy, radius * 1.18);
  ctx.fillStyle = '#9e0019';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 116, 136, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Bright red inner heart ("rojita")
  drawHeartPath(ctx, cx, cy, radius * 0.88);
  ctx.fillStyle = '#ff1e3c';
  ctx.fill();

  // Layered crimson-red top heart ("con rojo encima")
  drawHeartPath(ctx, cx, cy - radius * 0.1, radius * 0.56);
  ctx.fillStyle = '#ff546e';
  ctx.fill();

  // Crisp heart specular highlight
  drawHeartPath(ctx, cx, cy - radius * 0.14, radius * 0.28);
  ctx.fillStyle = 'rgba(255, 224, 230, 0.72)';
  ctx.fill();

  ctx.restore();
}

function drawPortraitArt(
  ctx: CanvasRenderingContext2D,
  portrait: PortraitId,
  timeSec: number
): void {
  if (portrait === 'none') return;
  ctx.save();
  const bob = Math.sin(timeSec * 3.2) * 1.2;

  switch (portrait) {
    case 'frisk_soul': {
      drawSoulOfSouls(ctx, 32, 32 + bob * 0.5, 13, 4, timeSec);
      break;
    }

    case 'toriel':
    case 'toriel_worried':
    case 'toriel_sad': {
      ctx.translate(0, bob * 0.4);
      // Robe shoulders
      ctx.fillStyle = '#5c2d73';
      ctx.fillRect(14, 46, 36, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(24, 46, 16, 16);
      // Long goat ears
      ctx.fillStyle = '#f5f2f7';
      ctx.beginPath();
      ctx.ellipse(15, 32, 6, 14, 0.28, 0, Math.PI * 2);
      ctx.ellipse(49, 32, 6, 14, -0.28, 0, Math.PI * 2);
      ctx.fill();
      // Horns
      ctx.fillStyle = '#e8dfef';
      ctx.fillRect(21, 9, 4, 8);
      ctx.fillRect(39, 9, 4, 8);
      // Head
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(32, 29, 14, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      // Snout crease
      ctx.strokeStyle = '#18101f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(28, 34);
      ctx.lineTo(32, 36);
      ctx.lineTo(36, 34);
      ctx.stroke();
      // Eyes
      ctx.fillStyle = '#18101f';
      if (portrait === 'toriel_sad') {
        ctx.fillRect(23, 27, 5, 2);
        ctx.fillRect(36, 27, 5, 2);
        ctx.fillStyle = '#8cc8ff';
        ctx.fillRect(24, 30, 2, 4);
        ctx.fillRect(38, 30, 2, 4);
      } else {
        ctx.fillRect(24, 24, 4, 5);
        ctx.fillRect(36, 24, 4, 5);
        if (portrait === 'toriel_worried') {
          ctx.strokeStyle = '#18101f';
          ctx.beginPath();
          ctx.moveTo(22, 22);
          ctx.lineTo(29, 20);
          ctx.moveTo(42, 22);
          ctx.lineTo(35, 20);
          ctx.stroke();
        }
      }
      // Mouth
      ctx.strokeStyle = '#18101f';
      ctx.beginPath();
      if (portrait === 'toriel') {
        ctx.arc(32, 37, 4, 0.15 * Math.PI, 0.85 * Math.PI);
      } else {
        ctx.arc(32, 41, 4, 1.15 * Math.PI, 1.85 * Math.PI);
      }
      ctx.stroke();
      break;
    }

    case 'flowey':
    case 'flowey_evil':
    case 'flowey_scared': {
      const jitterX = portrait === 'flowey_scared' ? Math.sin(timeSec * 38) * 1.1 : 0;
      ctx.translate(jitterX, bob * 0.5);
      // Stem
      ctx.fillStyle = '#33a84a';
      ctx.fillRect(30, 44, 4, 16);
      // 6 Golden petals
      ctx.fillStyle = portrait === 'flowey_evil' ? '#ffcf33' : '#ffe45c';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + Math.sin(timeSec * 2) * 0.04;
        const px = 32 + Math.cos(a) * 16;
        const py = 29 + Math.sin(a) * 16;
        ctx.beginPath();
        ctx.arc(px, py, 8.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // White face
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(32, 29, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Face expression
      ctx.fillStyle = '#111111';
      if (portrait === 'flowey_evil') {
        ctx.fillRect(25, 23, 4, 7);
        ctx.fillRect(35, 23, 4, 7);
        ctx.fillStyle = '#ff2442';
        ctx.fillRect(26, 25, 2, 3);
        ctx.fillRect(36, 25, 2, 3);
        ctx.strokeStyle = '#111111';
        ctx.beginPath();
        ctx.arc(32, 31, 8, 0.05 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
      } else if (portrait === 'flowey_scared') {
        ctx.fillRect(25, 24, 3, 5);
        ctx.fillRect(36, 24, 3, 5);
        ctx.beginPath();
        ctx.ellipse(32, 35, 3, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(26, 23, 3, 6);
        ctx.fillRect(35, 23, 3, 6);
        ctx.beginPath();
        ctx.arc(32, 31, 6, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
      }
      break;
    }

    case 'napstablook': {
      ctx.translate(0, Math.sin(timeSec * 2.4) * 2.5);
      ctx.fillStyle = '#f2f6ff';
      ctx.beginPath();
      ctx.arc(32, 24, 15, Math.PI, 0);
      ctx.lineTo(47, 52);
      ctx.lineTo(41, 47);
      ctx.lineTo(35, 53);
      ctx.lineTo(29, 47);
      ctx.lineTo(23, 53);
      ctx.lineTo(17, 48);
      ctx.closePath();
      ctx.fill();
      // Eyes & bashful mouth
      ctx.fillStyle = '#111119';
      ctx.fillRect(25, 22, 4, 7);
      ctx.fillRect(35, 22, 4, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(26, 23, 1.5, 2);
      ctx.fillRect(36, 23, 1.5, 2);
      ctx.fillStyle = '#111119';
      ctx.fillRect(29, 34, 6, 2);
      // Tears
      ctx.fillStyle = '#9ac8ff';
      ctx.fillRect(24, 30, 2, 6);
      ctx.fillRect(38, 30, 2, 6);
      break;
    }

    case 'froggit': {
      ctx.translate(0, Math.abs(Math.sin(timeSec * 3.5)) * -2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(32, 36, 19, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(21, 22, 7, 0, Math.PI * 2);
      ctx.arc(43, 22, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.fillRect(19, 20, 4, 4);
      ctx.fillRect(41, 20, 4, 4);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, 36);
      ctx.quadraticCurveTo(32, 42, 42, 36);
      ctx.stroke();
      // Tiny second face on belly (classic Undertale Froggit!)
      ctx.fillRect(29, 43, 2, 2);
      ctx.fillRect(34, 43, 2, 2);
      break;
    }

    case 'spider': {
      ctx.translate(0, bob);
      // Legs
      ctx.strokeStyle = '#d69cff';
      ctx.lineWidth = 2.2;
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(32 + side * 10, 30 + i * 5);
          ctx.lineTo(32 + side * 24, 24 + i * 7);
          ctx.lineTo(32 + side * 27, 36 + i * 6);
          ctx.stroke();
        }
      }
      // Body & head
      ctx.fillStyle = '#e7d2f7';
      ctx.beginPath();
      ctx.arc(32, 31, 13, 0, Math.PI * 2);
      ctx.fill();
      // Hair buns
      ctx.fillStyle = '#291538';
      ctx.beginPath();
      ctx.arc(19, 20, 6, 0, Math.PI * 2);
      ctx.arc(45, 20, 6, 0, Math.PI * 2);
      ctx.fill();
      // 5 cute spider eyes
      ctx.fillStyle = '#180c24';
      const eyes = [
        [26, 29],
        [38, 29],
        [29, 25],
        [35, 25],
        [32, 23],
      ];
      for (const [ex, ey] of eyes) {
        ctx.beginPath();
        ctx.arc(ex, ey, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Smile
      ctx.strokeStyle = '#180c24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(32, 34, 5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'dummy': {
      const melt = Math.sin(timeSec * 4) * 1.4;
      // Stand post
      ctx.fillStyle = '#c8b6d4';
      ctx.fillRect(29, 44, 6, 15);
      ctx.fillRect(20, 56, 24, 4);
      // Melting body
      ctx.fillStyle = '#f4eee6';
      ctx.beginPath();
      ctx.ellipse(32, 34 + melt * 0.3, 14, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(32, 19, 10, 0, Math.PI * 2);
      ctx.fill();
      // Viral white drips
      ctx.fillStyle = '#fff9f0';
      ctx.fillRect(21, 39, 4, 8 + Math.sin(timeSec * 5) * 3);
      ctx.fillRect(39, 37, 4, 10 + Math.cos(timeSec * 4.2) * 3);
      // Stitched face
      ctx.fillStyle = '#1b1124';
      ctx.fillRect(27, 17, 3, 3);
      ctx.fillRect(34, 17, 3, 3);
      ctx.fillRect(29, 23, 6, 2);
      break;
    }
  }

  ctx.restore();
}

export function renderPortraitToCanvas(
  ctx: CanvasRenderingContext2D,
  portrait: PortraitId,
  timeSec: number
): void {
  const w = ctx.canvas.width || 64;
  const h = ctx.canvas.height || 64;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  if (portrait !== 'none') {
    ctx.scale(w / 64, h / 64);
    drawPortraitArt(ctx, portrait, timeSec);
  }
  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const result: string[] = [];
  for (const rawLine of text.split('\n')) {
    const words = rawLine.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        result.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string
): void {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  // Pointer tail toward enemy on the left
  ctx.beginPath();
  ctx.moveTo(x, y + 22);
  ctx.lineTo(x - 14, y + 30);
  ctx.lineTo(x, y + 36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0d0914';
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const lines = wrapLines(ctx, text, w - 20);
  lines.slice(0, 4).forEach((line, idx) => {
    ctx.fillText(line, x + 10, y + 20 + idx * 17);
  });
  ctx.restore();
}

function drawBullet(ctx: CanvasRenderingContext2D, b: BattleBullet, timeSec: number): void {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = b.color;

  if (b.kind === 'green_spark' || b.convertedGreen) {
    ctx.fillStyle = '#4dff88';
    ctx.rotate(timeSec * 4);
    ctx.fillRect(-b.radius * 0.75, -b.radius * 0.75, b.radius * 1.5, b.radius * 1.5);
  } else if (b.kind === 'crimson_shard' || b.shattered) {
    ctx.fillStyle = '#ff2442';
    ctx.rotate(timeSec * 12);
    ctx.beginPath();
    ctx.moveTo(0, -b.radius);
    ctx.lineTo(b.radius * 0.7, b.radius);
    ctx.lineTo(-b.radius * 0.7, b.radius);
    ctx.closePath();
    ctx.fill();
  } else if (b.kind === 'fireball') {
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, 1, b.radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.kind === 'tear') {
    ctx.beginPath();
    ctx.moveTo(0, -b.radius * 1.2);
    ctx.quadraticCurveTo(b.radius, 0, 0, b.radius);
    ctx.quadraticCurveTo(-b.radius, 0, 0, -b.radius * 1.2);
    ctx.fill();
  } else if (b.kind === 'thorn') {
    ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.beginPath();
    ctx.moveTo(b.radius * 1.4, 0);
    ctx.lineTo(-b.radius, -b.radius * 0.7);
    ctx.lineTo(-b.radius, b.radius * 0.7);
    ctx.closePath();
    ctx.fill();
  } else if (b.kind === 'web_orb') {
    ctx.strokeStyle = '#f5c2ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEncounterStageBackdrop(
  ctx: CanvasRenderingContext2D,
  battle: BattleState,
  state: WorldState,
  timeSec: number
): void {
  const W = 640;
  const stageH = 224;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, stageH);
  ctx.clip();

  // Faint classic Undertale stage perspective grid behind enemy
  ctx.strokeStyle =
    state.soul.route === 'genocide'
      ? 'rgba(205, 42, 74, 0.085)'
      : 'rgba(166, 118, 212, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < W; gx += 60) {
    ctx.beginPath();
    ctx.moveTo(gx, 14);
    ctx.lineTo(gx, stageH - 12);
    ctx.stroke();
  }
  for (let gy = 38; gy < stageH; gy += 44) {
    ctx.beginPath();
    ctx.moveTo(28, gy);
    ctx.lineTo(W - 28, gy);
    ctx.stroke();
  }

  const encId = battle.encounter.id;

  if (encId === 'toriel') {
    // Drifting warm golden fire embers rising behind Toriel
    const emberCount = state.soul.route === 'genocide' ? 11 : 22;
    for (let i = 0; i < emberCount; i++) {
      const seed = i * 73.17;
      const cycle = ((timeSec * (0.28 + (i % 4) * 0.07) + seed) % 1 + 1) % 1;
      const x = 68 + ((seed * 31) % (W - 136)) + Math.sin(timeSec * 1.9 + i) * 14;
      const y = stageH - cycle * (stageH - 12);
      const alpha = Math.sin(cycle * Math.PI) * (state.soul.route === 'genocide' ? 0.32 : 0.62);
      const r = 1.6 + (i % 3) * 0.9;
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(255, 240, 178, ${alpha.toFixed(2)})`
          : `rgba(255, 162, 74, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (encId === 'napstablook') {
    // Soft spectral equalizer lines + floating translucent musical notes
    ctx.strokeStyle = 'rgba(156, 198, 255, 0.14)';
    ctx.lineWidth = 1.5;
    for (let wIdx = 0; wIdx < 2; wIdx++) {
      ctx.beginPath();
      const baseY = 128 + wIdx * 36;
      for (let x = 44; x <= W - 44; x += 12) {
        const y = baseY + Math.sin(x * 0.03 + timeSec * (2.2 + wIdx) + wIdx) * (7 + wIdx * 3);
        if (x === 44) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const cycle = ((timeSec * 0.18 + i * 0.11) % 1 + 1) % 1;
      const x = 76 + ((i * 57) % (W - 152)) + Math.sin(timeSec * 1.6 + i) * 10;
      const y = stageH - 12 - cycle * (stageH - 36);
      const alpha = Math.sin(cycle * Math.PI) * 0.44;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = `rgba(186, 214, 255, ${alpha.toFixed(2)})`;
      ctx.strokeStyle = `rgba(186, 214, 255, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.8, 2.7, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.lineTo(3, -12);
      ctx.lineTo(9, -9);
      ctx.stroke();
      ctx.restore();
    }
  } else if (encId === 'flowey_root') {
    // Subtle creeping thorny vine silhouettes from corners + viral pollen motes
    ctx.strokeStyle = 'rgba(116, 174, 96, 0.24)';
    ctx.lineWidth = 3;
    for (let side = -1; side <= 1; side += 2) {
      const ox = side === -1 ? 0 : W;
      for (let v = 0; v < 3; v++) {
        const sway = Math.sin(timeSec * 1.7 + v * 1.4) * 10;
        ctx.beginPath();
        ctx.moveTo(ox, 26 + v * 66);
        ctx.bezierCurveTo(
          ox - side * 78,
          44 + v * 52 + sway,
          ox - side * 145,
          12 + v * 62 - sway,
          ox - side * (196 - v * 20),
          58 + v * 46 + sway * 0.6
        );
        ctx.stroke();
      }
    }
    for (let i = 0; i < 16; i++) {
      const cycle = ((timeSec * 0.22 + i * 0.13) % 1 + 1) % 1;
      const x = 60 + ((i * 89) % (W - 120)) + Math.cos(timeSec * 1.4 + i) * 16;
      const y = 20 + cycle * (stageH - 30);
      const alpha = Math.sin(cycle * Math.PI) * 0.42;
      ctx.fillStyle =
        i % 2 === 0
          ? `rgba(255, 214, 96, ${alpha.toFixed(2)})`
          : `rgba(244, 238, 230, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (encId === 'spider_envoy') {
    // Translucent violet corner cobwebs + hanging silk threads
    ctx.strokeStyle = 'rgba(214, 152, 255, 0.22)';
    ctx.lineWidth = 1.2;
    for (let side = -1; side <= 1; side += 2) {
      const cx = side === -1 ? 18 : W - 18;
      const cy = 12;
      for (let spoke = 0; spoke < 5; spoke++) {
        const a = (side === -1 ? 0.12 : Math.PI - 0.12) - side * spoke * 0.34;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * 135, cy + Math.sin(a) * 135);
        ctx.stroke();
      }
      for (let ring = 1; ring <= 3; ring++) {
        const r = ring * 36;
        ctx.beginPath();
        ctx.arc(cx, cy, r, side === -1 ? 0.08 : Math.PI * 0.56, side === -1 ? Math.PI * 0.44 : Math.PI - 0.08);
        ctx.stroke();
      }
    }
    // Delicate vertical shimmer threads
    ctx.strokeStyle = 'rgba(235, 198, 255, 0.14)';
    for (let s = 0; s < 5; s++) {
      const sx = 124 + s * 98 + Math.sin(timeSec + s) * 3;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, 68 + (s % 2) * 34);
      ctx.stroke();
    }
  } else {
    // Dummy Amalgam / Ruins Amalgam: slow pale Viral Determination droplets & shivering mist
    for (let i = 0; i < 14; i++) {
      const cycle = ((timeSec * (0.24 + (i % 3) * 0.08) + i * 0.19) % 1 + 1) % 1;
      const x = 90 + ((i * 67) % (W - 180));
      const y = 14 + cycle * (stageH - 28);
      const stretch = 5 + Math.sin(timeSec * 3.5 + i) * 2.5;
      const alpha = Math.sin(cycle * Math.PI) * 0.34;
      ctx.fillStyle = `rgba(244, 238, 230, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 2.4, stretch, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function renderBattleCanvas(
  ctx: CanvasRenderingContext2D,
  battle: BattleState,
  state: WorldState,
  timeSec: number
): void {
  const W = 640;
  const H = 480;
  ctx.save();

  // Pure Undertale black background + subtle atmospheric crimson/purple scanline tint
  ctx.fillStyle = '#06030a';
  ctx.fillRect(0, 0, W, H);

  const tintGrad = ctx.createRadialGradient(W / 2, 120, 20, W / 2, 160, 360);
  if (state.soul.route === 'genocide') {
    tintGrad.addColorStop(0, 'rgba(181, 0, 29, 0.22)');
    tintGrad.addColorStop(1, 'rgba(6, 3, 10, 0)');
  } else if (state.soul.route === 'pacifist') {
    tintGrad.addColorStop(0, 'rgba(116, 68, 156, 0.20)');
    tintGrad.addColorStop(1, 'rgba(6, 3, 10, 0)');
  } else {
    tintGrad.addColorStop(0, 'rgba(128, 36, 84, 0.18)');
    tintGrad.addColorStop(1, 'rgba(6, 3, 10, 0)');
  }
  ctx.fillStyle = tintGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle retro horizontal scanlines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 1);
  }

  // Boss-specific atmospheric upper stage backdrop
  drawEncounterStageBackdrop(ctx, battle, state, timeSec);

  // --- Top Enemy Area ---
  const shakeX =
    battle.enemyShakeTimer > 0 ? Math.sin(timeSec * 65) * 9 * battle.enemyShakeTimer : 0;
  const isAmalgam =
    battle.encounter.id === 'dummy_amalgam' || battle.encounter.id === 'amalgam_scout';
  const meltScaleY = isAmalgam ? 1 + Math.sin(timeSec * 3.8) * 0.045 : 1;

  // Golden spareable halo behind enemy
  if (battle.spareable) {
    const spareGlow = ctx.createRadialGradient(W / 2, 118, 12, W / 2, 118, 92);
    spareGlow.addColorStop(0, 'rgba(255, 228, 77, 0.34)');
    spareGlow.addColorStop(1, 'rgba(255, 228, 77, 0)');
    ctx.fillStyle = spareGlow;
    ctx.beginPath();
    ctx.arc(W / 2, 118, 92, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw enlarged enemy portrait centered at top
  ctx.save();
  ctx.translate(W / 2 - 74 + shakeX, 34);
  ctx.scale(2.3, 2.3 * meltScaleY);
  drawPortraitArt(ctx, battle.encounter.portrait, timeSec);
  ctx.restore();

  // Enemy name & thin HP bar
  ctx.fillStyle = battle.spareable ? '#ffe44d' : '#f4eef8';
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    battle.spareable ? `★ ${battle.encounter.name}` : battle.encounter.name,
    W / 2,
    24
  );

  const isTerminalPhase =
    battle.phase === 'defeat' ||
    battle.phase === 'victory_spare' ||
    battle.phase === 'victory_kill' ||
    battle.phase === 'fled';

  // Enemy HP bar (shown cleanly during attack/hit feedback, never overlapping enemy_turn Resonance gauge or defeat)
  const showEnemyHpBar =
    !isTerminalPhase &&
    battle.phase !== 'enemy_turn' &&
    (battle.slashAnimTimer > 0 ||
      battle.enemyShakeTimer > 0 ||
      battle.phase === 'fight_bar' ||
      (battle.phase === 'dialogue' && battle.enemyHp < battle.enemyMaxHp));

  if (showEnemyHpBar) {
    const barW = 160;
    const barX = W / 2 - barW / 2;
    const barY = 194;
    const pct = Math.max(0, battle.enemyHp / Math.max(1, battle.enemyMaxHp));
    ctx.fillStyle = '#3a1420';
    ctx.fillRect(barX, barY, barW, 10);
    ctx.fillStyle = '#38e86b';
    ctx.fillRect(barX, barY, barW * pct, 10);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, 10);
  }

  // Multi-slash visual + floating crimson damage number on enemy
  if (battle.slashAnimTimer > 0) {
    const t = 1 - battle.slashAnimTimer / 0.72;
    ctx.save();
    ctx.strokeStyle = '#ff2442';
    ctx.lineWidth = 5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 - 58 + i * 16, 56 + i * 8);
      ctx.lineTo(W / 2 - 58 + i * 16 + 116 * Math.min(1, t * 2.2), 56 + i * 8 + 112 * Math.min(1, t * 2.2));
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 54, 58);
    ctx.lineTo(W / 2 - 54 + 108 * Math.min(1, t * 2.2), 58 + 104 * Math.min(1, t * 2.2));
    ctx.stroke();

    if (battle.lastDamageDealt > 0) {
      ctx.fillStyle = '#ff3855';
      ctx.font = 'bold 28px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`-${battle.lastDamageDealt}`, W / 2, 106 - t * 28);
    }
    ctx.restore();
  }

  // Enemy speech bubble on the right (hidden on terminal defeat/victory screens)
  if (battle.enemyBubbleText && !isTerminalPhase) {
    drawSpeechBubble(ctx, 412, 46, 206, 92, battle.enemyBubbleText);
  }

  // --- Classic White-Bordered Battle Box ---
  const { box } = battle;
  ctx.fillStyle = '#000000';
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(box.x, box.y, box.w, box.h);

  ctx.textAlign = 'left';

  if (battle.phase === 'fight_bar') {
    // Classic elliptical precision target + sliding bar
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const targetW = box.w - 64;
    const targetH = box.h - 44;

    const grad = ctx.createLinearGradient(cx - targetW / 2, cy, cx + targetW / 2, cy);
    grad.addColorStop(0, '#5a1024');
    grad.addColorStop(0.35, '#ff944d');
    grad.addColorStop(0.5, '#ff2442');
    grad.addColorStop(0.65, '#ff944d');
    grad.addColorStop(1, '#5a1024');

    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, targetW / 2, targetH / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sweet-spot center band
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(cx - 10, cy - targetH / 2, 20, targetH);

    // Sliding cursor bar
    const barX = box.x + 32 + battle.fightBarPos * targetW;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(barX - 4, box.y + 14, 8, box.h - 28);
    ctx.strokeStyle = '#ff2442';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX - 4, box.y + 14, 8, box.h - 28);
    ctx.restore();
  } else if (battle.phase === 'enemy_turn') {
    // Clip inside box for bullets & pulse
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x + 2, box.y + 2, box.w - 4, box.h - 4);
    ctx.clip();

    // Resonance shockwave ring
    if (battle.resonancePulseTimer > 0) {
      const progress = 1 - battle.resonancePulseTimer / 0.65;
      const r = 16 + progress * (90 + state.soul.tier * 8);
      ctx.beginPath();
      ctx.arc(battle.soulX, battle.soulY, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        state.soul.route === 'pacifist'
          ? `rgba(77, 255, 136, ${1 - progress})`
          : state.soul.route === 'genocide'
          ? `rgba(255, 36, 66, ${1 - progress})`
          : `rgba(255, 180, 90, ${1 - progress})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    for (const b of battle.bullets) {
      drawBullet(ctx, b, timeSec);
    }

    // Frisk's Alma de las Almas inside the dodging box
    drawSoulOfSouls(
      ctx,
      battle.soulX,
      battle.soulY,
      7.5,
      state.soul.layers,
      timeSec,
      battle.soulInvuln > 0,
      battle.resonanceCharge >= 45
    );
    ctx.restore();

    // Compact Resonance bar just above the arena box
    const resW = 160;
    const resX = W / 2 - resW / 2;
    const resY = box.y - 18;
    const ready = battle.resonanceCharge >= 45;
    ctx.fillStyle = '#1b0f22';
    ctx.fillRect(resX, resY, resW, 9);
    ctx.fillStyle = ready
      ? state.soul.route === 'pacifist'
        ? '#4dff88'
        : '#ff2442'
      : '#9e475d';
    ctx.fillRect(resX, resY, (resW * battle.resonanceCharge) / 100, 9);
    ctx.strokeStyle = ready ? '#ffffff' : '#7a5a7f';
    ctx.lineWidth = 1;
    ctx.strokeRect(resX, resY, resW, 9);
    ctx.fillStyle = ready ? '#ffffff' : '#b79ec4';
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      ready ? 'RESONANCIA LISTA [ESPACIO]' : `RESONANCIA ${Math.floor(battle.resonanceCharge)}%`,
      W / 2,
      resY - 4
    );
    ctx.textAlign = 'left';
  } else if (battle.phase === 'act_select') {
    const entries = [
      { label: 'Inspeccionar', desc: 'Analiza ATK, DEF y estado del enemigo.' },
      ...battle.encounter.acts.map((a) => ({ label: a.label, desc: a.description })),
    ];
    ctx.font = 'bold 17px "Courier New", monospace';
    entries.forEach((entry, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const ex = box.x + 36 + col * 265;
      const ey = box.y + 34 + row * 34;
      const selected = idx === battle.subMenuIndex;
      if (selected) {
        drawSoulOfSouls(ctx, ex - 16, ey - 5, 5.5, state.soul.layers, timeSec);
      }
      ctx.fillStyle = selected ? '#ffe44d' : '#ffffff';
      ctx.fillText(`* ${entry.label}`, ex, ey);
    });
    const activeEntry = entries[battle.subMenuIndex];
    if (activeEntry) {
      ctx.fillStyle = '#c9b3d6';
      ctx.font = '13px "Courier New", monospace';
      ctx.fillText(activeEntry.desc, box.x + 22, box.y + box.h - 14);
    }
  } else if (battle.phase === 'item_select') {
    ctx.font = 'bold 16px "Courier New", monospace';
    const items = state.frisk.inventory.slice(0, 6);
    items.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const ix = box.x + 36 + col * 265;
      const iy = box.y + 34 + row * 34;
      const selected = idx === battle.subMenuIndex;
      if (selected) {
        drawSoulOfSouls(ctx, ix - 16, iy - 5, 5.5, state.soul.layers, timeSec);
      }
      ctx.fillStyle = selected ? '#ffe44d' : '#ffffff';
      ctx.fillText(`* ${item.name}`, ix, iy);
    });
    const activeItem = state.frisk.inventory[battle.subMenuIndex];
    if (activeItem) {
      ctx.fillStyle = '#c9b3d6';
      ctx.font = '13px "Courier New", monospace';
      ctx.fillText(`${activeItem.shortDesc} — ${activeItem.description}`, box.x + 22, box.y + box.h - 14);
    }
  } else if (battle.phase === 'mercy_select') {
    const mercyItems = [
      { label: battle.spareable ? '★ PERDONAR' : 'PERDONAR', highlight: battle.spareable },
      ...(battle.encounter.canFlee ? [{ label: 'HUIR', highlight: false }] : []),
    ];
    ctx.font = 'bold 19px "Courier New", monospace';
    mercyItems.forEach((item, idx) => {
      const mx = box.x + 48;
      const my = box.y + 44 + idx * 42;
      const selected = idx === battle.subMenuIndex;
      if (selected) {
        drawSoulOfSouls(ctx, mx - 18, my - 6, 6, state.soul.layers, timeSec);
      }
      ctx.fillStyle = item.highlight ? '#ffe44d' : selected ? '#ffffff' : '#cccccc';
      ctx.fillText(`* ${item.label}`, mx, my);
    });
  } else {
    // Flavor / dialogue text inside the box
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px "Courier New", monospace';
    const lines = wrapLines(ctx, battle.flavorText, box.w - 40);
    lines.slice(0, 4).forEach((line, idx) => {
      ctx.fillText(line, box.x + 20, box.y + 34 + idx * 28);
    });
  }

  // --- Classic Undertale Bottom Status Bar ---
  const statusY = 414;
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`FRISK`, 42, statusY);
  ctx.fillText(`LV ${state.soul.lv}`, 128, statusY);
  ctx.fillText(`HP`, 208, statusY);

  const hpBarX = 240;
  const hpBarW = 104;
  const hpPct = Math.max(0, Math.min(1, state.soul.hp / Math.max(1, state.soul.maxHp)));
  ctx.fillStyle = '#c71f2e';
  ctx.fillRect(hpBarX, statusY - 14, hpBarW, 16);
  ctx.fillStyle = '#ffe44d';
  ctx.fillRect(hpBarX, statusY - 14, hpBarW * hpPct, 16);

  ctx.fillStyle = '#ffffff';
  const displayHp = Math.max(0, Math.ceil(state.soul.hp));
  const displayMaxHp = Math.max(1, Math.round(state.soul.maxHp));
  ctx.fillText(`${displayHp} / ${displayMaxHp}`, hpBarX + hpBarW + 12, statusY);

  ctx.fillStyle = '#ff546e';
  ctx.textAlign = 'right';
  ctx.fillText(`ALMA ${romanTier(state.soul.tier)}`, 598, statusY);
  ctx.textAlign = 'left';

  // --- 4 Classic Undertale Action Buttons ---
  const buttons: Array<{ verb: BattleMenuVerb; label: string }> = [
    { verb: 'FIGHT', label: 'LUCHAR' },
    { verb: 'ACT', label: 'ACTUAR' },
    { verb: 'ITEM', label: 'OBJETO' },
    { verb: 'MERCY', label: 'PIEDAD' },
  ];
  const btnW = 128;
  const btnH = 38;
  const btnGap = 14;
  const startX = 42;
  const btnY = 430;

  buttons.forEach((b, i) => {
    const bx = startX + i * (btnW + btnGap);
    const active = battle.selectedVerb === b.verb && battle.phase !== 'enemy_turn';
    const spareGlow = b.verb === 'MERCY' && battle.spareable;
    const borderCol = active || spareGlow ? '#ffe44d' : '#ff8c2e';

    ctx.fillStyle = '#08050c';
    ctx.fillRect(bx, btnY, btnW, btnH);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = active ? 3 : 2;
    ctx.strokeRect(bx, btnY, btnW, btnH);

    if (active) {
      drawSoulOfSouls(ctx, bx + 20, btnY + btnH / 2, 6, state.soul.layers, timeSec);
    }

    ctx.fillStyle = borderCol;
    ctx.font = 'bold 17px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, bx + btnW / 2 + (active ? 10 : 0), btnY + 25);
  });

  ctx.restore();
}
