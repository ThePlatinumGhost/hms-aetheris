import * as THREE from 'three';

/**
 * Stern astrolabe gyroscope + escort scout drones.
 *
 * The astrolabe hangs on struts behind the central stern nozzle (z ≈ -8.6):
 * a large spinning outer ring with instanced spokes and amber rim beacons,
 * precessing mid / inner rings and a pulsing aether hub — clearly outside
 * the hull silhouette in the Hero and Stern cameras.
 *
 * Two oversized brass scout drones fly wide elliptical orbits locked to the
 * hero / top framing (rx ≈ 8–8.5, rz ≈ 9–9.5), banking into their turns
 * with flickering cyan thrusters, so they read as companions, not specks.
 */
export function createEscort(materials, ship) {
  const M = materials;
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);

  const strut = (p1, p2, r, mat, parent = ship) => {
    const a = new THREE.Vector3(...p1);
    const b = new THREE.Vector3(...p2);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(up, dir.normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // Dedicated emissive materials for the astrolabe hub / drone thrusters.
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x0a2a33, emissive: 0x4ee8ff, emissiveIntensity: 2.2,
    metalness: 0.2, roughness: 0.3,
  });
  const rimBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xffdfa8, emissive: 0xffb040, emissiveIntensity: 2.4,
    metalness: 0.1, roughness: 0.15,
  });
  const droneGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffd9a0, emissive: 0xffa83e, emissiveIntensity: 1.6,
    metalness: 0.1, roughness: 0.18,
  });

  // ================= Stern astrolabe =================
  // Mount struts from the central nozzle cone out to the ring plane.
  strut([-0.9, -0.4, -6.2], [-2.4, -0.5, -9.35], 0.09, M.brass);
  strut([0.9, -0.4, -6.2], [2.4, -0.5, -9.35], 0.09, M.brass);
  strut([0, -1.0, -6.2], [0, -0.95, -9.35], 0.09, M.brass);
  strut([0, 1.0, -6.2], [0, 0.95, -9.35], 0.09, M.brass);

  const astro = new THREE.Group();
  astro.position.set(0, 0, -9.4);
  astro.scale.setScalar(1.4);
  ship.add(astro);

  // Outer ring + instanced spokes + instanced rim beacons (one spin group).
  const spinOuter = new THREE.Group();
  astro.add(spinOuter);
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.09, 12, 48), M.brass);
  outerRing.castShadow = true;
  spinOuter.add(outerRing);
  const SPOKES = 16;
  const spokes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1.82, 8), M.agedBrass, SPOKES);
  for (let i = 0; i < SPOKES; i++) {
    const th = (i / SPOKES) * Math.PI * 2;
    dummy.position.set(Math.cos(th) * 0.97, Math.sin(th) * 0.97, 0);
    dummy.rotation.set(0, 0, th - Math.PI / 2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    spokes.setMatrixAt(i, dummy.matrix);
  }
  spokes.castShadow = true;
  spinOuter.add(spokes);
  const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 12, 10), rimBeaconMat, 8);
  for (let i = 0; i < 8; i++) {
    const th = (i / 8) * Math.PI * 2 + Math.PI / 8;
    dummy.position.set(Math.cos(th) * 1.9, Math.sin(th) * 1.9, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beacons.setMatrixAt(i, dummy.matrix);
  }
  beacons.castShadow = false;
  spinOuter.add(beacons);

  // Counter-rotating halo ring just outside the outer ring.
  const spinHalo = new THREE.Group();
  astro.add(spinHalo);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.045, 8, 56), M.copper);
  haloRing.castShadow = true;
  spinHalo.add(haloRing);
  const haloBeacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), rimBeaconMat, 6);
  for (let i = 0; i < 6; i++) {
    const th = (i / 6) * Math.PI * 2;
    dummy.position.set(Math.cos(th) * 2.25, Math.sin(th) * 2.25, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    haloBeacons.setMatrixAt(i, dummy.matrix);
  }
  haloBeacons.castShadow = false;
  spinHalo.add(haloBeacons);

  // Precessing mid ring.
  const tiltMid = new THREE.Group();
  astro.add(tiltMid);
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.07, 10, 40), M.agedBrass);
  midRing.castShadow = true;
  tiltMid.add(midRing);
  const midHub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 12), M.copper);
  midHub.rotation.x = Math.PI / 2;
  midHub.castShadow = true;
  tiltMid.add(midHub);

  // Precessing inner ring + pulsing aether hub core.
  const tiltInner = new THREE.Group();
  astro.add(tiltInner);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 10, 36), M.copper);
  innerRing.castShadow = true;
  tiltInner.add(innerRing);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), hubMat);
  hub.castShadow = false;
  tiltInner.add(hub);


  // ================= Scout drones =================
  function buildDrone() {
    const g = new THREE.Group();
    const add = (geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    const hull = add(new THREE.SphereGeometry(0.42, 18, 12), M.brass);
    hull.scale.set(1, 0.85, 1.6);
    const nose = add(new THREE.ConeGeometry(0.3, 0.9, 14), M.copper, 0, 0, 0.95);
    nose.rotation.x = Math.PI / 2;
    const collar = add(new THREE.TorusGeometry(0.4, 0.05, 8, 20), M.copper, 0, 0, 0.35);
    collar.scale.set(1, 0.85, 1);
    add(new THREE.BoxGeometry(1.7, 0.08, 0.6), M.agedBrass, 0, -0.05, -0.1); // wing
    const tips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), droneGlassMat, 2);
    [-0.85, 0.85].forEach((x, i) => {
      dummy.position.set(x, -0.05, -0.1);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tips.setMatrixAt(i, dummy.matrix);
    });
    tips.castShadow = false;
    g.add(tips);
    const engine = add(new THREE.CylinderGeometry(0.24, 0.3, 0.55, 14), M.brass, 0, 0, -0.85);
    engine.rotation.x = Math.PI / 2;
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x0a2a33, emissive: 0x4ee8ff, emissiveIntensity: 2.0,
      metalness: 0.2, roughness: 0.3,
    });
    const glow = add(new THREE.SphereGeometry(0.22, 12, 10), glowMat, 0, 0, -1.2);
    glow.scale.set(1, 1, 1.8);
    glow.castShadow = false;
    const cabin = add(new THREE.SphereGeometry(0.24, 14, 10), droneGlassMat, 0, 0.38, 0.25);
    cabin.scale.set(1, 0.75, 1.2);
    const gyro = add(new THREE.TorusGeometry(0.3, 0.035, 8, 20), M.brass, 0, 0.55, 0.1);
    gyro.rotation.x = Math.PI / 2.6;
    const beacon = add(new THREE.SphereGeometry(0.09, 10, 8), droneGlassMat, 0, 0.88, -0.3);
    beacon.castShadow = false;
    return { group: g, glow, glowMat, gyro };
  }

  const drones = [
    { ...buildDrone(), cx: 0, cy: 2.2, cz: 0, rx: 8.5, rz: 9.5, speed: 0.16, phase: 0.6, prev: null, prevYaw: 0 },
    { ...buildDrone(), cx: 0, cy: -2.6, cz: 0, rx: 8.0, rz: 9.0, speed: -0.13, phase: 3.4, prev: null, prevYaw: 0 },
  ];
  for (const d of drones) {
    d.group.scale.setScalar(1.45);
    ship.add(d.group);
  }

  function updateDrone(d, dt, elapsed) {
    const a = d.phase + elapsed * d.speed;
    const pos = new THREE.Vector3(
      d.cx + Math.cos(a) * d.rx,
      d.cy + Math.sin(a * 3 + d.phase) * 0.35,
      d.cz + Math.sin(a) * d.rz
    );
    if (d.prev) {
      const v = pos.clone().sub(d.prev);
      if (v.lengthSq() > 1e-8) {
        const yaw = Math.atan2(v.x, v.z);
        d.group.rotation.y = yaw;
        const roll = THREE.MathUtils.clamp((yaw - d.prevYaw) * 3, -0.6, 0.6);
        d.group.rotation.z = THREE.MathUtils.lerp(d.group.rotation.z, roll, 0.15);
      }
    }
    d.prev = pos.clone();
    d.prevYaw = d.group.rotation.y;
    d.group.position.copy(pos);
    d.gyro.rotation.z += dt * 4;
    d.glowMat.emissiveIntensity = 1.8 + Math.sin(elapsed * 22 + d.phase) * 0.4 + Math.sin(elapsed * 9.3) * 0.2;
    d.glow.scale.z = 1.8 + Math.sin(elapsed * 18 + d.phase) * 0.25;
  }

  return {
    update(dt, elapsed) {
      // Astrolabe: outer ring spins, mid/inner rings precess on independent
      // axes, hub breathes.
      spinOuter.rotation.z += dt * 0.6;
      spinHalo.rotation.z -= dt * 0.85;
      tiltMid.rotation.x = Math.sin(elapsed * 0.4) * 0.5;
      tiltMid.rotation.y = Math.cos(elapsed * 0.3) * 0.45;
      tiltInner.rotation.x = Math.sin(elapsed * 0.55 + 1.2) * 0.6;
      tiltInner.rotation.y = Math.cos(elapsed * 0.45 + 0.5) * 0.5;
      tiltInner.rotation.z += dt * 0.9;
      hubMat.emissiveIntensity = 2.0 + Math.sin(elapsed * 3.0) * 0.7;
      const hs = 1 + Math.sin(elapsed * 3.0) * 0.12;
      hub.scale.set(hs, hs, hs);
      rimBeaconMat.emissiveIntensity = 2.2 + Math.sin(elapsed * 2.4) * 0.5;
      for (const d of drones) updateDrone(d, dt, elapsed);
    },
  };
}
