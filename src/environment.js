import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Deterministic PRNG (so the backdrop is stable between reloads)     */
/* ------------------------------------------------------------------ */
function makeRand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ------------------------------------------------------------------ */
/*  Nebula sky — domain-warped FBM value-noise GLSL sky dome           */
/* ------------------------------------------------------------------ */
function createNebulaSky() {
  const geo = new THREE.SphereGeometry(280, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash(i);
        float n100 = hash(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash(i + vec3(1.0, 1.0, 1.0));
        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int k = 0; k < 4; k++) {
          v += a * noise(p);
          p = p * 2.03 + vec3(11.3, 7.7, 5.1);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 p = d * 1.7;

        // Domain warp for billowing, filamentary clouds
        vec3 q = vec3(
          fbm(p),
          fbm(p + vec3(5.2, 1.3, 2.8)),
          fbm(p + vec3(1.1, 4.7, 3.9))
        );
        float density = fbm(p + 2.6 * q + vec3(1.7, 9.2, 3.3));
        float detail = fbm(p * 2.6 + 1.5 * q);

        vec3 base   = vec3(0.012, 0.016, 0.038);   // velvety deep space
        vec3 indigo = vec3(0.10, 0.15, 0.34);
        vec3 teal   = vec3(0.05, 0.34, 0.37);
        vec3 gold   = vec3(0.48, 0.26, 0.09);
        vec3 rust   = vec3(0.34, 0.13, 0.05);

        vec3 col = mix(base, indigo, smoothstep(0.32, 0.85, density) * 0.95);
        col = mix(col, teal, smoothstep(0.58, 0.95, q.x + detail * 0.25) * 0.55);
        col = mix(col, gold, smoothstep(0.62, 0.95, q.y + detail * 0.2) * 0.5);
        col = mix(col, rust, smoothstep(0.55, 0.92, density * 0.85 + detail * 0.35) * 0.38);

        // Faint cyan galactic rift band (guard pow base > 0 to avoid NaN in bloom)
        float rift = pow(max(1e-4, 1.0 - abs(d.y + 0.18 * sin(d.x * 2.0 + 1.0))), 7.0);
        col += vec3(0.10, 0.45, 0.55) * rift * 0.10;

        col *= 0.85 + 0.35 * density;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'NebulaSky';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/* ------------------------------------------------------------------ */
/*  Multi-layer twinkling starfield (custom point shader)              */
/* ------------------------------------------------------------------ */
function createStarLayer({ count, radius, sizeMin, sizeMax, seed, speed }) {
  const rand = makeRand(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xcce4ff),
    new THREE.Color(0xffe6bf),
    new THREE.Color(0xffc9a6),
    new THREE.Color(0x9fd8ff),
  ];

  for (let i = 0; i < count; i++) {
    const r = radius * (0.85 + rand() * 0.3);
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const col = palette[Math.floor(rand() * palette.length)];
    const b = 0.55 + rand() * 0.45;
    colors[i * 3] = col.r * b;
    colors[i * 3 + 1] = col.g * b;
    colors[i * 3 + 2] = col.b * b;
    scales[i] = sizeMin + rand() * (sizeMax - sizeMin);
    phases[i] = rand() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: speed },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      uniform float uSpeed;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        float tw = 0.78 + 0.22 * sin(uTime * uSpeed + aPhase);
        vTwinkle = tw;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = aScale * tw * uPixelRatio * (160.0 / dist);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float alpha = smoothstep(0.5, 0.08, d) * vTwinkle;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, mat };
}

/* ------------------------------------------------------------------ */
/*  Procedural gas-giant planet (canvas texture)                       */
/* ------------------------------------------------------------------ */
function makePlanetTexture() {
  const rand = makeRand(4242);
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Vertical banded gradient
  const stops = [
    [0.0, '#2e4a6b'], [0.12, '#6b7a94'], [0.25, '#a8875e'], [0.38, '#5d6f8c'],
    [0.5, '#c2a06a'], [0.62, '#4a5a78'], [0.75, '#8a6f52'], [0.88, '#5d7490'], [1.0, '#31486a'],
  ];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  for (const [o, c] of stops) grad.addColorStop(o, c);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Wavy horizontal cloud bands
  const bandCols = ['rgba(255,235,200,0.16)', 'rgba(40,55,90,0.18)', 'rgba(210,160,110,0.14)', 'rgba(90,120,160,0.14)'];
  for (let b = 0; b < 46; b++) {
    const y = rand() * H;
    const h = 6 + rand() * 22;
    const phase = rand() * Math.PI * 2;
    ctx.fillStyle = bandCols[b % bandCols.length];
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const yy = y + Math.sin(x * 0.008 + phase) * 7 + Math.sin(x * 0.03 + phase * 2.0) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    for (let x = W; x >= 0; x -= 16) {
      const yy = y + h + Math.sin(x * 0.008 + phase) * 7 + Math.sin(x * 0.03 + phase * 2.0) * 3;
      ctx.lineTo(x, yy);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Turbulent blotches
  for (let i = 0; i < 900; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 3 + rand() * 14;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,240,210,0.10)' : 'rgba(30,45,80,0.10)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * (1.4 + rand()), r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Great storm with spiral arcs
  const sx = W * 0.68;
  const sy = H * 0.62;
  const storm = ctx.createRadialGradient(sx, sy, 4, sx, sy, 58);
  storm.addColorStop(0, '#e8b878');
  storm.addColorStop(0.55, '#c98d4e');
  storm.addColorStop(1, 'rgba(160,90,50,0)');
  ctx.fillStyle = storm;
  ctx.beginPath();
  ctx.ellipse(sx, sy, 58, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,190,0.5)';
  for (let k = 0; k < 4; k++) {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 50 - k * 11, 26 - k * 5.5, 0, k * 0.6, k * 0.6 + Math.PI * 1.35);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeRingTexture() {
  const rand = makeRand(777);
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;
  // RingGeometry UVs map the outer radius to the texture edge.
  const innerR = S * 0.5 * 0.62;
  const outerR = S * 0.5 * 0.99;
  for (let r = innerR; r < outerR; r += 1 + rand() * 2.2) {
    const t = (r - innerR) / (outerR - innerR);
    // Cassini-like gap near 55%
    if (t > 0.52 && t < 0.58) continue;
    const alpha = 0.25 + rand() * 0.55 * (1 - Math.abs(t - 0.45) * 0.7);
    const shade = 170 + Math.floor(rand() * 70);
    ctx.strokeStyle = `rgba(${shade}, ${shade - 18}, ${shade - 55}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeMoonTexture() {
  const rand = makeRand(31337);
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a8adb8';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 120; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 2 + rand() * 12;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(230,235,240,0.7)');
    g.addColorStop(0.7, 'rgba(140,148,160,0.55)');
    g.addColorStop(1, 'rgba(90,96,106,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlanet() {
  const group = new THREE.Group();
  // Framed inside the hero FOV: lower elevation, closer, upper-left behind the bow.
  group.position.set(-38, 7.5, -48);
  group.rotation.z = 0.35;

  const R = 13;
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(R, 48, 32),
    new THREE.MeshStandardMaterial({
      map: makePlanetTexture(),
      roughness: 0.9,
      metalness: 0.05,
    })
  );
  group.add(planet);

  // Fresnel atmosphere halo (back-side shell)
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.18, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color(0x4ee8ff) } },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec3 vNormal;
        void main() {
          vec3 n = vNormal / max(length(vNormal), 1e-4);
          float fresnel = max(1e-4, 0.62 - dot(n, vec3(0.0, 0.0, 1.0)));
          float intensity = pow(fresnel, 2.4);
          gl_FragColor = vec4(uColor, 1.0) * intensity * 0.85;
        }
      `,
    })
  );
  group.add(atmo);

  // Translucent banded rings — tilted toward the hero camera so they read
  // as a broad ellipse sweeping across the planet, not a hairline.
  const rings = new THREE.Mesh(
    new THREE.RingGeometry(R * 1.45, R * 2.3, 96, 1),
    new THREE.MeshBasicMaterial({
      map: makeRingTexture(),
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      opacity: 0.92,
    })
  );
  rings.rotation.x = -Math.PI / 2.6;
  rings.rotation.y = 0.35;
  group.add(rings);

  // Companion moon orbiting the planet (visible near side, in front of the rings)
  const moonOrbit = new THREE.Group();
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 28, 20),
    new THREE.MeshStandardMaterial({ map: makeMoonTexture(), roughness: 0.95, metalness: 0.05 })
  );
  moon.position.set(R * 2.35, 5.5, 7.5);
  moonOrbit.add(moon);
  group.add(moonOrbit);

  // Faint orbital guide ring for the moon
  const orbitGuide = new THREE.Mesh(
    new THREE.RingGeometry(R * 2.3, R * 2.32, 96, 1),
    new THREE.MeshBasicMaterial({ color: 0x8899bb, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  orbitGuide.rotation.x = Math.PI / 2.1;
  orbitGuide.rotation.y = 0.2;
  group.add(orbitGuide);

  // Dim point light from the planet so the ship's backside picks up a cool fill
  const planetLight = new THREE.PointLight(0x8fb8ff, 120, 60, 2);
  planetLight.position.set(0, 0, 0);
  group.add(planetLight);

  return { group, planet, moon, moonOrbit };
}

/* ------------------------------------------------------------------ */
/*  Drifting cosmic dust + distant asteroids                           */
/* ------------------------------------------------------------------ */
function createDust() {
  const rand = makeRand(2024);
  // Two populations: a dense near-field shell around the ship and a sparse far field
  const count = 900;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [
    new THREE.Color(0xffe0b0), // warm amber
    new THREE.Color(0x9fd8ff), // cool cyan
    new THREE.Color(0xffffff), // neutral
  ];
  for (let i = 0; i < count; i++) {
    const near = i < 620;
    const r = near ? 12 + rand() * 22 : 34 + rand() * 46;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const c = palette[Math.floor(rand() * palette.length)];
    const b = 0.35 + rand() * 0.65;
    colors[i * 3] = c.r * b;
    colors[i * 3 + 1] = c.g * b;
    colors[i * 3 + 2] = c.b * b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.2,
    vertexColors: true,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

/* ------------------------------------------------------------------ */
/*  Asteroids — faceted fractured rocks with crater/strata PBR         */
/* ------------------------------------------------------------------ */
// Deterministic 3D value noise (function of position only, so duplicate
// vertices of the non-indexed icosahedron displace identically — no cracks).
function hash3(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);
  const lerp = (a, b, t) => a + (b - a) * t;
  const c000 = hash3(xi, yi, zi), c100 = hash3(xi + 1, yi, zi);
  const c010 = hash3(xi, yi + 1, zi), c110 = hash3(xi + 1, yi + 1, zi);
  const c001 = hash3(xi, yi, zi + 1), c101 = hash3(xi + 1, yi, zi + 1);
  const c011 = hash3(xi, yi + 1, zi + 1), c111 = hash3(xi + 1, yi + 1, zi + 1);
  return lerp(
    lerp(lerp(c000, c100, u), lerp(c010, c110, u), v),
    lerp(lerp(c001, c101, u), lerp(c011, c111, u), v),
    w
  );
}

function fbm3(x, y, z, octaves) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise3(x, y, z);
    norm += amp;
    x = x * 2.03 + 11.3; y = y * 2.03 + 7.7; z = z * 2.03 + 5.1;
    amp *= 0.5;
  }
  return sum / norm;
}

function makeAsteroidMaps() {
  const rand = makeRand(60606);
  const S = 512;

  // ---- Albedo: strata bands, cratered rims, angular fractures, speckle ----
  const albedo = document.createElement('canvas');
  albedo.width = S; albedo.height = S;
  const ctx = albedo.getContext('2d');
  ctx.fillStyle = '#6e5b47';
  ctx.fillRect(0, 0, S, S);
  const strata = ['#7a654e', '#5d4c3c', '#8a7156', '#4e4238', '#75604a', '#6a5a4c'];
  let y = 0;
  while (y < S) {
    const h = 14 + rand() * 34;
    const phase = rand() * Math.PI * 2;
    ctx.fillStyle = strata[Math.floor(rand() * strata.length)];
    ctx.globalAlpha = 0.35 + rand() * 0.3;
    ctx.beginPath();
    for (let x = 0; x <= S; x += 16) {
      const yy = y + Math.sin(x * 0.02 + phase) * 6 + Math.sin(x * 0.05 + phase * 2) * 3;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    for (let x = S; x >= 0; x -= 16) {
      const yy = y + h + Math.sin(x * 0.02 + phase) * 6 + Math.sin(x * 0.05 + phase * 2) * 3;
      ctx.lineTo(x, yy);
    }
    ctx.closePath();
    ctx.fill();
    y += h * 0.8;
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 120; i++) {
    const cx = rand() * S, cy = rand() * S, r = 4 + rand() * 22;
    const g = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    g.addColorStop(0, 'rgba(30,24,18,0.75)');
    g.addColorStop(0.7, 'rgba(52,42,32,0.55)');
    g.addColorStop(1, 'rgba(52,42,32,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(214,188,150,0.65)'; // lit upper rim
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.strokeStyle = 'rgba(20,15,10,0.6)'; // dark lower rim
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
  }
  for (let i = 0; i < 26; i++) { // angular fracture lines
    let x = rand() * S, yy = rand() * S;
    const pts = [[x, yy]];
    const segs = 3 + Math.floor(rand() * 4);
    for (let s = 0; s < segs; s++) {
      x += (rand() - 0.5) * 90; yy += (rand() - 0.5) * 90;
      pts.push([x, yy]);
    }
    ctx.strokeStyle = 'rgba(18,13,9,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,196,160,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pts[0][0] + 2, pts[0][1] + 2);
    for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0] + 2, pts[s][1] + 2);
    ctx.stroke();
  }
  for (let i = 0; i < 6000; i++) {
    const shade = 60 + Math.floor(rand() * 140);
    ctx.fillStyle = `rgba(${shade}, ${shade - 10}, ${shade - 24}, 0.5)`;
    ctx.fillRect(rand() * S, rand() * S, 1.5, 1.5);
  }

  // ---- Bump: strata relief, crater bowls with raised rims, speckle ----
  const bump = document.createElement('canvas');
  bump.width = S; bump.height = S;
  const bctx = bump.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);
  let by = 0;
  while (by < S) {
    const h = 14 + rand() * 34;
    const shade = 100 + Math.floor(rand() * 60);
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.globalAlpha = 0.5;
    bctx.fillRect(0, by, S, h);
    by += h * 0.85;
  }
  bctx.globalAlpha = 1;
  for (let i = 0; i < 120; i++) {
    const cx = rand() * S, cy = rand() * S, r = 4 + rand() * 22;
    bctx.fillStyle = 'rgba(40,40,40,0.9)';
    bctx.beginPath(); bctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2); bctx.fill();
    bctx.strokeStyle = 'rgba(230,230,230,0.9)';
    bctx.lineWidth = 3;
    bctx.beginPath(); bctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2); bctx.stroke();
  }
  for (let i = 0; i < 4000; i++) {
    const shade = 70 + Math.floor(rand() * 120);
    bctx.fillStyle = `rgba(${shade},${shade},${shade},0.5)`;
    bctx.fillRect(rand() * S, rand() * S, 1.5, 1.5);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.anisotropy = 4;
  return { map, bumpMap };
}

function makeFracturedRock(radius, detail, seed) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  // Position-hash FBM displacement: strong bulk + sharp protruding facets.
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k);
    const dir = v.clone().normalize();
    const bulk = fbm3(dir.x * 1.5 + seed * 7.31, dir.y * 1.5 + seed * 3.17, dir.z * 1.5 + seed * 5.53, 4);
    const facet = fbm3(dir.x * 4.3 + seed * 13.7, dir.y * 4.3 + seed * 9.1, dir.z * 4.3 + seed * 11.3, 3);
    let radial = 1 + (bulk - 0.5) * 0.8 + (facet - 0.5) * 0.26;
    radial = Math.max(radial, 0.6);
    v.copy(dir).multiplyScalar(radius * radial);
    pos.setXYZ(k, v.x, v.y, v.z);
  }
  // Per-face warm/cool/dark tint so each facet reads as a distinct crystal.
  const colors = new Float32Array(pos.count * 3);
  const cWarm = new THREE.Color(1.05, 0.88, 0.68);
  const cCool = new THREE.Color(0.80, 0.84, 0.92);
  const cDark = new THREE.Color(0.58, 0.52, 0.46);
  const tmp = new THREE.Color();
  for (let f = 0; f < pos.count; f += 3) {
    const cx = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3;
    const cy = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3;
    const cz = (pos.getZ(f) + pos.getZ(f + 1) + pos.getZ(f + 2)) / 3;
    const t1 = fbm3(cx * 1.4 + seed * 21.7, cy * 1.4 + seed * 4.3, cz * 1.4 + seed * 8.9, 2);
    const t2 = fbm3(cx * 3.1 + seed * 6.1, cy * 3.1 + seed * 12.3, cz * 3.1 + seed * 2.7, 2);
    tmp.copy(cWarm).lerp(cCool, THREE.MathUtils.clamp((t1 - 0.35) * 1.6, 0, 1));
    tmp.lerp(cDark, THREE.MathUtils.clamp((0.5 - t2) * 1.4, 0, 0.6));
    const b = 0.95 + t2 * 0.55;
    for (let j = 0; j < 3; j++) {
      colors[(f + j) * 3] = tmp.r * b;
      colors[(f + j) * 3 + 1] = tmp.g * b;
      colors[(f + j) * 3 + 2] = tmp.b * b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Smooth shading (no flatShading on material) removes harsh facet edges.
  geo.computeVertexNormals();
  return geo;
}

function createAsteroids() {
  const rand = makeRand(555);
  const { map, bumpMap } = makeAsteroidMaps();
  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 1.1,
    vertexColors: true,
    color: 0xfff2dd,
    roughness: 0.92,
    metalness: 0.08,
    flatShading: false,
    envMapIntensity: 1.0,
    emissive: 0x241a10,
    emissiveIntensity: 0.55,
  });
  // Keep the planet's sightline (hero backdrop) clear of rock occluders.
  const planetDir = new THREE.Vector3(-38, 7.5, -48).normalize();
  const place = (mesh, minDist, maxDist) => {
    for (let attempt = 0; attempt < 24; attempt++) {
      const dist = minDist + rand() * (maxDist - minDist);
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const dir = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi) * 0.85,
        Math.sin(phi) * Math.sin(theta)
      ).normalize();
      if (dir.dot(planetDir) > 0.55) continue;
      mesh.position.copy(dir.multiplyScalar(dist));
      return;
    }
    mesh.position.set(30, 8, 20);
  };
  const rocks = [];
  for (let i = 0; i < 16; i++) { // distant boulders — kept well outside camera orbits
    const r = 0.8 + rand() * 1.3;
    const mesh = new THREE.Mesh(makeFracturedRock(r, 3, 100 + i * 17.3), mat);
    place(mesh, 30, 62);
    mesh.scale.set(1.25 + rand() * 0.5, 0.8 + rand() * 0.35, 1.0 + rand() * 0.35);
    mesh.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    mesh.userData.spin = new THREE.Vector3((rand() - 0.5) * 0.18, (rand() - 0.5) * 0.24, (rand() - 0.5) * 0.18);
    rocks.push(mesh);
  }
  for (let i = 0; i < 6; i++) { // small mid-range shards for depth
    const r = 0.3 + rand() * 0.35;
    const mesh = new THREE.Mesh(makeFracturedRock(r, 2, 500 + i * 23.7), mat);
    place(mesh, 24, 34);
    mesh.scale.set(1.2 + rand() * 0.4, 0.8 + rand() * 0.3, 1.0 + rand() * 0.3);
    mesh.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    mesh.userData.spin = new THREE.Vector3((rand() - 0.5) * 0.25, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.25);
    rocks.push(mesh);
  }
  return rocks;
}

/* ------------------------------------------------------------------ */
/*  Public entry                                                       */
/* ------------------------------------------------------------------ */
export function createEnvironment(scene) {
  const envGroup = new THREE.Group();
  envGroup.name = 'SpaceEnvironment';

  const sky = createNebulaSky();
  envGroup.add(sky);

  const layerA = createStarLayer({ count: 2200, radius: 190, sizeMin: 1.1, sizeMax: 2.0, seed: 1337, speed: 1.4 });
  const layerB = createStarLayer({ count: 900, radius: 170, sizeMin: 1.8, sizeMax: 3.0, seed: 4242, speed: 2.1 });
  const layerC = createStarLayer({ count: 260, radius: 150, sizeMin: 3.0, sizeMax: 4.6, seed: 9001, speed: 3.0 });
  envGroup.add(layerA.points, layerB.points, layerC.points);

  const { group: planetGroup, planet, moon, moonOrbit } = createPlanet();
  envGroup.add(planetGroup);

  const dust = createDust();
  envGroup.add(dust);

  const asteroids = createAsteroids();
  for (const rock of asteroids) envGroup.add(rock);

  scene.add(envGroup);

  return {
    group: envGroup,
    update(dt, elapsed) {
      sky.material.uniforms.uTime.value = elapsed;
      layerA.mat.uniforms.uTime.value = elapsed;
      layerB.mat.uniforms.uTime.value = elapsed;
      layerC.mat.uniforms.uTime.value = elapsed;
      layerA.points.rotation.y += dt * 0.0035;
      layerB.points.rotation.y += dt * 0.0022;
      layerC.points.rotation.y += dt * 0.0012;
      dust.rotation.y += dt * 0.008;
      dust.rotation.x = Math.sin(elapsed * 0.05) * 0.04;
      planet.rotation.y += dt * 0.015;
      moonOrbit.rotation.y += dt * 0.008;
      moon.rotation.y += dt * 0.03;
      for (const rock of asteroids) {
        rock.rotation.x += dt * rock.userData.spin.x;
        rock.rotation.y += dt * rock.userData.spin.y;
        rock.rotation.z += dt * rock.userData.spin.z;
      }
    },
  };
}
