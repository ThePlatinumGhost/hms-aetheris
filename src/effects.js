import * as THREE from 'three';

/**
 * Phase 4 — Propulsion, clockwork & VFX.
 * GLSL aether-plasma plumes (bright inner core + translucent outer cone),
 * spinning turbine fans inside the nozzles, trailing steam/ember particles,
 * and pulsing port/starboard/mast navigation beacons. Also drives the
 * gentle cruise bob and the interlocking clockwork gears.
 */

// ---------------------------------------------------------------- plume shader
const plumeVert = /* glsl */ `
  uniform float uLength;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vT;
  void main() {
    // Geometry is pre-rotated so the axis lies on Z, nozzle end at +L/2.
    vT = clamp(0.5 - position.z / uLength, 0.0, 1.0); // 0 = nozzle, 1 = tail
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalMatrix * normal;
    vViewDir = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const plumeFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vT;
  void main() {
    float axial = pow(max(1.0 - vT, 1e-4), 1.5);
    float bands = 0.72 + 0.28 * sin(vT * 34.0 - uTime * 16.0
      + sin(vT * 12.0 - uTime * 9.0) * 1.5);
    float flick = 0.85 + 0.15 * sin(uTime * 22.0 + uSeed * 7.0);
    // Soft silhouette: safe normalize to prevent NaN pixels in HDR bloom.
    vec3 n = vNormal / max(length(vNormal), 1e-4);
    vec3 v = vViewDir / max(length(vViewDir), 1e-4);
    float rim = abs(dot(n, v));
    float edge = smoothstep(0.0, 0.45, rim);
    float alpha = clamp(axial * bands * flick * edge * uIntensity, 0.0, 1.0);
    gl_FragColor = vec4(uColor, alpha);
  }
`;

function makePlume(length, rNozzle, rTail, color, intensity, seed) {
  const geo = new THREE.CylinderGeometry(rTail, rNozzle, length, 20, 1, true);
  geo.rotateX(-Math.PI / 2); // top (rTail) -> -Z (aft), bottom (rNozzle) -> +Z
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uSeed: { value: seed },
      uLength: { value: length },
    },
    vertexShader: plumeVert,
    fragmentShader: plumeFrag,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 5;
  return mesh;
}

// ---------------------------------------------------------------- turbine fan
function makeFan(radius, blades, bladeMat, hubMat, ringMat) {
  const group = new THREE.Group();
  const back = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 24),
    new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: 0.7, roughness: 0.6, side: THREE.DoubleSide })
  );
  group.add(back);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 0.14, 14), hubMat);
  hub.rotation.x = Math.PI / 2;
  group.add(hub);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.92, radius * 0.045, 8, 28), ringMat);
  group.add(ring);
  for (let i = 0; i < blades; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / blades) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.78, radius * 0.24, 0.045), bladeMat);
    blade.position.x = radius * 0.52;
    blade.rotation.y = 0.55; // pitch the blade like a turbine vane
    pivot.add(blade);
    group.add(pivot);
  }
  return group;
}

// ---------------------------------------------------------------- ember sprite
function makeSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createEffects(scene, shipData) {
  const { group: ship, animated } = shipData;

  const brassFan = new THREE.MeshStandardMaterial({ color: 0xc89b45, metalness: 0.9, roughness: 0.35 });
  const copperFan = new THREE.MeshStandardMaterial({ color: 0xb8633a, metalness: 0.9, roughness: 0.35 });
  const tealRing = new THREE.MeshStandardMaterial({
    color: 0x0a3d4a, emissive: 0x19d3ff, emissiveIntensity: 1.1, metalness: 0.2, roughness: 0.3,
  });

  // ---- Aether plumes: outer teal cone + bright cyan-white inner core ----
  const plumes = [];
  const addPlumePair = (x, y, baseZ, length, rOuter, rCore, seed) => {
    const outer = makePlume(length, rOuter, rOuter * 0.18, 0x18c8ff, 0.34, seed);
    outer.position.set(x, y, baseZ - length / 2);
    ship.add(outer);
    const coreLen = length * 0.68;
    const core = makePlume(coreLen, rCore, rCore * 0.12, 0xbffbff, 0.62, seed + 1.7);
    core.position.set(x, y, baseZ - coreLen / 2);
    ship.add(core);
    plumes.push({ outer, core, seed, baseLen: length });
  };
  addPlumePair(-2.65, -0.15, -4.65, 2.1, 0.55, 0.3, 0.3);
  addPlumePair(2.65, -0.15, -4.65, 2.1, 0.55, 0.3, 2.1);
  addPlumePair(0, 0, -6.85, 2.9, 0.92, 0.5, 4.4);

  // ---- Turbine fans inside the nozzles ----
  const fans = [];
  for (const s of [-1, 1]) {
    const fan = makeFan(0.55, 6, brassFan, copperFan, tealRing);
    fan.position.set(s * 2.65, -0.15, -4.5);
    ship.add(fan);
    fans.push({ mesh: fan, speed: s * 14 });
  }
  const mainFan = makeFan(1.05, 8, brassFan, copperFan, tealRing);
  mainFan.position.set(0, 0, -6.55);
  ship.add(mainFan);
  fans.push({ mesh: mainFan, speed: -11 });

  // ---- Trailing steam / aether-ember particles ----
  const COUNT = 240;
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const seeds = [];
  const cyan = new THREE.Color(0.3, 0.9, 1.0);
  const amber = new THREE.Color(1.0, 0.68, 0.32);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 4.4;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 2.4;
    positions[i * 3 + 2] = -4 - Math.random() * 8;
    const c = Math.random() < 0.7 ? cyan : amber;
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    seeds.push({ speed: 1.3 + Math.random() * 1.5, wob: Math.random() * Math.PI * 2, amp: 0.2 + Math.random() * 0.35 });
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.13, map: makeSpriteTexture(), vertexColors: true, transparent: true,
    opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  points.frustumCulled = false;
  ship.add(points);

  // ---- Navigation beacons: port red, starboard green, bowsprit amber ----
  const beacons = [];
  const addBeacon = (x, y, z, color, phase) => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x111111, emissive: color, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.1,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    ship.add(m);
    beacons.push({ mat, phase });
  };
  addBeacon(-3.95, 0.38, -0.9, 0xff3b30, 0.0);
  addBeacon(3.95, 0.38, -0.9, 0x3bff7a, 2.1);
  addBeacon(0, 1.32, 8.35, 0xffb85c, 4.2);

  return {
    update(dt, elapsed) {
      // Gentle majestic cruise bob & roll
      ship.position.y = Math.sin(elapsed * 0.65) * 0.16;
      ship.rotation.z = Math.sin(elapsed * 0.4) * 0.035;

      // Interlocking clockwork gears
      for (const g of animated.gears) {
        g.mesh.rotation[g.axis] += dt * g.speed;
      }

      // Astrolabe gyro rings precess slowly on independent axes
      for (const g of animated.gyros) {
        g.group.rotation.y += dt * 0.35;
        g.ring1.rotation.x += dt * 0.5;
        g.ring1.rotation.y += dt * 0.28;
        g.ring2.rotation.z += dt * 0.42;
        g.ring2.rotation.x += dt * 0.3;
      }

      // Turbine fans spin hard; plumes breathe with engine pulse
      for (const f of fans) f.mesh.rotation.z += dt * f.speed;
      const pulse = 1.0 + Math.sin(elapsed * 8.0) * 0.08;
      for (const t of animated.thrusters) t.scale.z = 1.75 * pulse;
      for (const p of plumes) {
        const s = 1.0 + Math.sin(elapsed * 9.0 + p.seed * 3.0) * 0.1;
        p.outer.scale.z = s;
        p.core.scale.z = 1.0 + Math.sin(elapsed * 11.0 + p.seed * 5.0) * 0.14;
        p.outer.material.uniforms.uTime.value = elapsed;
        p.core.material.uniforms.uTime.value = elapsed;
      }

      // Ember drift: stream aft (-Z) with a lazy sinusoidal wobble
      const arr = pGeo.attributes.position.array;
      for (let i = 0; i < COUNT; i++) {
        const sd = seeds[i];
        arr[i * 3 + 2] -= sd.speed * dt;
        arr[i * 3] += Math.sin(elapsed * 1.8 + sd.wob) * sd.amp * dt;
        arr[i * 3 + 1] += Math.cos(elapsed * 1.4 + sd.wob) * sd.amp * 0.6 * dt;
        if (arr[i * 3 + 2] < -12.5) {
          arr[i * 3 + 2] = -4.5;
          arr[i * 3] = (Math.random() - 0.5) * 4.4;
          arr[i * 3 + 1] = (Math.random() - 0.5) * 2.4;
        }
      }
      pGeo.attributes.position.needsUpdate = true;

      // Beacons pulse in a slow, unhurried Victorian rhythm
      for (const b of beacons) {
        const p = 0.5 + 0.5 * Math.sin(elapsed * 2.4 + b.phase);
        b.mat.emissiveIntensity = 0.4 + 1.5 * p * p;
      }
    },
  };
}
