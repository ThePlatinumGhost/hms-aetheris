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

function makeAsteroidTexture() {
  const rand = makeRand(60606);
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6b5a48';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 1 + rand() * 4;
    const shade = 70 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgba(${shade}, ${shade - 12}, ${shade - 28}, 0.5)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAsteroids() {
  const rand = makeRand(555);
  const tex = makeAsteroidTexture();
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xbfae9a,
    roughness: 1.0,
    metalness: 0.08,
    flatShading: true,
  });
  const rocks = [];
  for (let i = 0; i < 18; i++) {
    const r = 0.8 + rand() * 2.6;
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    const dist = 20 + rand() * 34;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    mesh.position.set(
      dist * Math.sin(phi) * Math.cos(theta),
      dist * Math.cos(phi) * 0.8,
      dist * Math.sin(phi) * Math.sin(theta)
    );
    // Deform vertices for a craggy, irregular rock silhouette
    const pos = mesh.geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      const n = 1 + (rand() - 0.5) * 0.45;
      v.multiplyScalar(n);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
    mesh.geometry.computeVertexNormals();
    mesh.scale.set(1 + rand() * 0.7, 0.65 + rand() * 0.5, 1 + rand() * 0.7);
    mesh.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    mesh.userData.spin = new THREE.Vector3((rand() - 0.5) * 0.22, (rand() - 0.5) * 0.28, (rand() - 0.5) * 0.22);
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
