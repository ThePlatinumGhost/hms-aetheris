import * as THREE from 'three';

/**
 * Grand Aether-Spire — a tall ceremonial spire rising from the observatory
 * dome (z = 0.6), giving the dorsal silhouette an unmistakable vertical
 * accent: tiered brass/copper shaft, instanced copper coil rings, a
 * glowing aether core chamber in a brass cage, precessing gyroscopic
 * rings and a glowing finial. Top reaches y ≈ 8.7 (was ≈ 6.2).
 */
export function createSpire(materials, ship) {
  const M = materials;
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = ship) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const cyl = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
  const dummy = new THREE.Object3D();
  const Z = 0.6;

  // Dedicated core material so the pulse never bleeds into shared materials.
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x0a2a33, emissive: 0x4ee8ff, emissiveIntensity: 2.4,
    metalness: 0.2, roughness: 0.3,
  });
  const finialMat = new THREE.MeshStandardMaterial({
    color: 0xffdfa8, emissive: 0xffb040, emissiveIntensity: 2.6,
    metalness: 0.1, roughness: 0.15,
  });

  // ---- Tiered shaft: base collar, copper mid, brass upper ----
  add(cyl(0.38, 0.46, 0.55, 18), M.brass, 0, 4.25, Z);       // collar on dome tip
  add(cyl(0.22, 0.32, 1.3, 16), M.copper, 0, 5.1, Z);        // copper mid shaft
  add(cyl(0.15, 0.21, 1.1, 14), M.brass, 0, 6.3, Z);          // brass upper shaft

  // Instanced copper coil rings wrapping the mid shaft
  const coils = new THREE.InstancedMesh(new THREE.TorusGeometry(0.3, 0.045, 8, 20), M.copper, 7);
  for (let i = 0; i < 7; i++) {
    dummy.position.set(0, 4.65 + i * 0.19, Z);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); coils.setMatrixAt(i, dummy.matrix);
  }
  coils.castShadow = true;
  ship.add(coils);

  // ---- Aether core chamber: glowing orb in a brass cage ----
  const core = add(sph(0.42, 18, 14), coreMat, 0, 7.0, Z);
  core.castShadow = false;
  for (const [r, y] of [[0.52, 6.72], [0.52, 7.28]]) {
    const hoop = add(new THREE.TorusGeometry(r, 0.05, 8, 24), M.brass, 0, y, Z);
    hoop.rotation.x = Math.PI / 2;
  }
  // Instanced vertical cage struts around the chamber
  const cage = new THREE.InstancedMesh(cyl(0.04, 0.04, 0.62, 8), M.brass, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    dummy.position.set(Math.sin(a) * 0.52, 7.0, Z + Math.cos(a) * 0.52);
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); cage.setMatrixAt(i, dummy.matrix);
  }
  cage.castShadow = true;
  ship.add(cage);
  // Cage roof + finial rod
  add(cyl(0.1, 0.16, 0.25, 12), M.copper, 0, 7.42, Z);
  add(cyl(0.035, 0.045, 0.85, 8), M.brass, 0, 7.9, Z);

  // ---- Precessing gyroscopic rings (animated) ----
  const gyro = new THREE.Group();
  gyro.position.set(0, 8.28, Z);
  const g1 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 28), M.brass);
  const g2 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 8, 28), M.agedBrass);
  g2.rotation.x = Math.PI / 2.4;
  const g3 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 24), M.copper);
  g3.rotation.y = Math.PI / 3;
  for (const r of [g1, g2, g3]) r.castShadow = true;
  gyro.add(g1, g2, g3);
  ship.add(gyro);

  // ---- Finial: glowing amber orb + spike, the ship's new highest point ----
  add(sph(0.16, 14, 10), finialMat, 0, 8.68, Z).castShadow = false;
  add(new THREE.ConeGeometry(0.07, 0.4, 10), M.brass, 0, 8.95, Z);

  // ---- Instanced diagonal braces from spire base to dome shoulders ----
  const bracePairs = [
    [[0, 4.35, Z], [-0.78, 3.15, Z - 0.7]],
    [[0, 4.35, Z], [0.78, 3.15, Z - 0.7]],
    [[0, 4.35, Z], [-0.78, 3.15, Z + 0.7]],
    [[0, 4.35, Z], [0.78, 3.15, Z + 0.7]],
  ];
  const braces = new THREE.InstancedMesh(cyl(1, 1, 1, 8), M.brass, bracePairs.length);
  const upVec = new THREE.Vector3(0, 1, 0);
  bracePairs.forEach(([p1, p2], i) => {
    const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
    const dir = b.clone().sub(a); const len = dir.length();
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(upVec, dir.normalize());
    dummy.scale.set(0.05, len, 0.05);
    dummy.updateMatrix(); braces.setMatrixAt(i, dummy.matrix);
  });
  braces.castShadow = true;
  ship.add(braces);

  return {
    update(dt, elapsed) {
      // Aether core breathing + gyroscopic precession
      coreMat.emissiveIntensity = 2.2 + Math.sin(elapsed * 3.2) * 0.8 + Math.sin(elapsed * 11.0) * 0.25;
      const cs = 1 + Math.sin(elapsed * 3.2) * 0.08;
      core.scale.set(cs, cs, cs);
      finialMat.emissiveIntensity = 2.4 + Math.sin(elapsed * 2.1) * 0.5;
      gyro.rotation.y += dt * 0.5;
      g1.rotation.x += dt * 0.6;
      g2.rotation.z += dt * 0.8;
      g3.rotation.x += dt * 0.45;
      g3.rotation.y += dt * 0.3;
    },
  };
}
