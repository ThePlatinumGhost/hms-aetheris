import * as THREE from 'three';

/**
 * Procedural PBR CanvasTextures — 100% offline, deterministic (seeded RNG).
 * Albedo + bump maps for riveted gunmetal, brushed/patinated brass,
 * hammered copper, mahogany, plus a mullioned emissive map for warm glass.
 */

// Deterministic PRNG so renders are stable between runs.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return c;
}

function toTexture(canvas, { srgb = false, repeat = [1, 1] } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---- Riveted gunmetal plate (albedo) ----
function drawIronColor(ctx, S) {
  const rand = rng(1337);
  ctx.fillStyle = '#31363f'; ctx.fillRect(0, 0, S, S);
  const plate = 128;
  for (let y = 0; y < S; y += plate) {
    for (let x = 0; x < S; x += plate) {
      const v = rand();
      ctx.fillStyle = v < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(x, y, plate, plate);
      // per-plate grime streaks
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = `rgba(0,0,0,${0.04 + rand() * 0.06})`;
        ctx.fillRect(x + rand() * plate, y, 2 + rand() * 5, plate);
      }
    }
  }
  // Seams: dark groove + bright lower lip
  ctx.strokeStyle = 'rgba(8,10,14,0.9)'; ctx.lineWidth = 3;
  for (let i = 0; i <= S; i += plate) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
    ctx.strokeStyle = 'rgba(180,190,205,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(i + 2, 0); ctx.lineTo(i + 2, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i + 2); ctx.lineTo(S, i + 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(8,10,14,0.9)'; ctx.lineWidth = 3;
  }
  // Rivets along seams
  for (let i = 0; i <= S; i += plate) {
    for (let j = 16; j < S; j += 32) {
      for (const [x, y] of [[i, j], [j, i]]) {
        if (x > S - 4 || y > S - 4) continue;
        const g = ctx.createRadialGradient(x - 1.5, y - 1.5, 1, x, y, 5);
        g.addColorStop(0, '#c8cfd8'); g.addColorStop(0.6, '#5c646f'); g.addColorStop(1, '#14171c');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // Scratches + speckle
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = `rgba(200,210,220,${0.05 + rand() * 0.12})`;
    ctx.lineWidth = 1;
    const x = rand() * S, y = rand() * S;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 40, y + (rand() - 0.5) * 10); ctx.stroke();
  }
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rand() * S, rand() * S, 2, 2);
  }
}

// ---- Riveted gunmetal plate (bump: rivets high, seams low) ----
function drawIronBump(ctx, S) {
  const rand = rng(4242);
  ctx.fillStyle = '#7d7d7d'; ctx.fillRect(0, 0, S, S);
  const plate = 128;
  for (let i = 0; i < 900; i++) {
    const v = 110 + Math.floor(rand() * 40);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * S, rand() * S, 3, 3);
  }
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 4;
  for (let i = 0; i <= S; i += plate) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
  }
  for (let i = 0; i <= S; i += plate) {
    for (let j = 16; j < S; j += 32) {
      for (const [x, y] of [[i, j], [j, i]]) {
        if (x > S - 4 || y > S - 4) continue;
        const g = ctx.createRadialGradient(x, y, 1, x, y, 5);
        g.addColorStop(0, '#f2f2f2'); g.addColorStop(0.7, '#9a9a9a'); g.addColorStop(1, '#3a3a3a');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

// ---- Brushed, patinated brass (albedo) ----
function drawBrassColor(ctx, S) {
  const rand = rng(777);
  ctx.fillStyle = '#c89b45'; ctx.fillRect(0, 0, S, S);
  // Horizontal brushed streaks
  for (let i = 0; i < 900; i++) {
    const y = rand() * S, len = 40 + rand() * 200;
    ctx.strokeStyle = rand() < 0.5 ? `rgba(255,225,150,${0.05 + rand() * 0.1})` : `rgba(110,75,25,${0.05 + rand() * 0.1})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(rand() * S, y); ctx.lineTo(rand() * S + len * 0.5, y); ctx.stroke();
  }
  // Patina blotches (verdigris + soot)
  for (let i = 0; i < 26; i++) {
    const x = rand() * S, y = rand() * S, r = 12 + rand() * 38;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const verdigris = rand() < 0.55;
    g.addColorStop(0, verdigris ? 'rgba(86,116,84,0.30)' : 'rgba(60,44,22,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Bright scratches
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(255,240,190,${0.15 + rand() * 0.2})`;
    ctx.lineWidth = 1;
    const x = rand() * S, y = rand() * S;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 60, y + (rand() - 0.5) * 8); ctx.stroke();
  }
}

function drawBrassBump(ctx, S) {
  const rand = rng(31337);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1100; i++) {
    const v = 105 + Math.floor(rand() * 45);
    ctx.strokeStyle = `rgb(${v},${v},${v})`; ctx.lineWidth = 1;
    const y = rand() * S;
    ctx.beginPath(); ctx.moveTo(rand() * S, y); ctx.lineTo(rand() * S + 90, y); ctx.stroke();
  }
}

// ---- Hammered copper (albedo) ----
function drawCopperColor(ctx, S) {
  const rand = rng(2024);
  ctx.fillStyle = '#b8633a'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 20; i++) {
    const x = rand() * S, y = rand() * S, r = 30 + rand() * 70;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, rand() < 0.5 ? 'rgba(255,170,110,0.14)' : 'rgba(90,40,20,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Hammer dimples
  const step = 42;
  for (let y = step / 2; y < S + step; y += step) {
    for (let x = step / 2; x < S + step; x += step) {
      const cx = x + (rand() - 0.5) * 12, cy = y + (rand() - 0.5) * 12, r = 15 + rand() * 6;
      const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.2, cx, cy, r);
      g.addColorStop(0, 'rgba(255,200,150,0.55)'); g.addColorStop(0.55, 'rgba(184,99,58,0)');
      g.addColorStop(0.85, 'rgba(70,30,14,0.35)'); g.addColorStop(1, 'rgba(70,30,14,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCopperBump(ctx, S) {
  const rand = rng(6060);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, S, S);
  const step = 42;
  for (let y = step / 2; y < S + step; y += step) {
    for (let x = step / 2; x < S + step; x += step) {
      const cx = x + (rand() - 0.5) * 12, cy = y + (rand() - 0.5) * 12, r = 15 + rand() * 6;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
      g.addColorStop(0, '#3c3c3c'); g.addColorStop(0.6, '#8c8c8c'); g.addColorStop(1, '#e8e8e8');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---- Roughness maps (grayscale: dark = smooth/polished, light = rough) ----
function drawBrassRough(ctx, S) {
  const rand = rng(9001);
  ctx.fillStyle = '#4d4d4d'; ctx.fillRect(0, 0, S, S); // polished base
  for (let i = 0; i < 1200; i++) {
    const y = rand() * S;
    ctx.strokeStyle = rand() < 0.5 ? `rgba(30,30,30,${0.15 + rand() * 0.25})` : `rgba(170,170,170,${0.1 + rand() * 0.25})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(rand() * S, y); ctx.lineTo(rand() * S + 120, y); ctx.stroke();
  }
  for (let i = 0; i < 30; i++) { // dull patina patches
    const x = rand() * S, y = rand() * S, r = 18 + rand() * 46;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(200,200,200,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCopperRough(ctx, S) {
  const rand = rng(9002);
  ctx.fillStyle = '#8c8c8c'; ctx.fillRect(0, 0, S, S); // hammered, mid-rough
  const step = 42;
  for (let y = step / 2; y < S + step; y += step) {
    for (let x = step / 2; x < S + step; x += step) {
      const cx = x + (rand() - 0.5) * 12, cy = y + (rand() - 0.5) * 12, r = 15 + rand() * 6;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
      g.addColorStop(0, 'rgba(60,60,60,0.8)'); g.addColorStop(0.6, 'rgba(160,160,160,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 0; i < 16; i++) { // oxidized green-grey dull spots
    const x = rand() * S, y = rand() * S, r = 14 + rand() * 36;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(215,215,215,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawIronRough(ctx, S) {
  const rand = rng(9003);
  ctx.fillStyle = '#a6a6a6'; ctx.fillRect(0, 0, S, S); // worn matte iron
  const plate = 128;
  for (let i = 0; i <= S; i += plate) {
    ctx.strokeStyle = 'rgba(40,40,40,0.8)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    const v = 110 + Math.floor(rand() * 110);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * S, rand() * S, 3, 3);
  }
  for (let i = 0; i < 24; i++) { // polished wear streaks
    const y = rand() * S;
    ctx.strokeStyle = `rgba(60,60,60,${0.2 + rand() * 0.3})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(rand() * S, y); ctx.lineTo(rand() * S + 140, y); ctx.stroke();
  }
}

// ---- Mahogany deck trim (albedo) ----
function drawMahoganyColor(ctx, S) {
  const rand = rng(99);
  ctx.fillStyle = '#4a2818'; ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 2) {
    const shade = rand() < 0.5 ? 'rgba(255,190,120,0.06)' : 'rgba(0,0,0,0.12)';
    ctx.fillStyle = shade;
    ctx.fillRect(x + Math.sin(x * 0.05) * 3, 0, 2, S);
  }
  for (let i = 0; i < 7; i++) {
    const y = rand() * S;
    ctx.strokeStyle = 'rgba(20,8,3,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(S * 0.3, y + 8, S * 0.6, y - 8, S, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
  for (let i = 0; i <= S; i += 128) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke(); }
  for (let i = 0; i < 5; i++) {
    const x = rand() * S, y = rand() * S;
    ctx.strokeStyle = 'rgba(15,6,2,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, 7, 4, rand(), 0, Math.PI * 2); ctx.stroke();
  }
}

// ---- Victorian paned-glass emissive (white panes, dark mullions) ----
function drawWindowEmissive(ctx, S) {
  const rand = rng(555);
  ctx.fillStyle = '#f5e6c8'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = `rgba(255,255,255,${rand() * 0.15})`;
    ctx.fillRect(rand() * S, rand() * S, 4, 4);
  }
  ctx.fillStyle = '#181008';
  for (let x = 0; x <= S; x += 32) ctx.fillRect(x - 3, 0, 6, S); // vertical mullions
  ctx.fillRect(0, S / 2 - 4, S, 8); // horizontal transom
}

export function createTextures() {
  return {
    ironMap: toTexture(makeCanvas(512, drawIronColor), { srgb: true, repeat: [3, 2] }),
    ironBump: toTexture(makeCanvas(512, drawIronBump), { repeat: [3, 2] }),
    brassMap: toTexture(makeCanvas(512, drawBrassColor), { srgb: true, repeat: [2, 2] }),
    brassBump: toTexture(makeCanvas(512, drawBrassBump), { repeat: [2, 2] }),
    copperMap: toTexture(makeCanvas(512, drawCopperColor), { srgb: true, repeat: [2, 2] }),
    copperBump: toTexture(makeCanvas(512, drawCopperBump), { repeat: [2, 2] }),
    brassRough: toTexture(makeCanvas(512, drawBrassRough), { repeat: [2, 2] }),
    copperRough: toTexture(makeCanvas(512, drawCopperRough), { repeat: [2, 2] }),
    ironRough: toTexture(makeCanvas(512, drawIronRough), { repeat: [3, 2] }),
    mahoganyMap: toTexture(makeCanvas(512, drawMahoganyColor), { srgb: true, repeat: [2, 1] }),
    windowEmissive: toTexture(makeCanvas(256, drawWindowEmissive), { srgb: true, repeat: [4, 1] }),
  };
}
