import * as THREE from 'three';

/**
 * Underbelly Keel Gondola — a Victorian observation gallery slung beneath the
 * mid-hull on brass struts: a gunmetal capsule body with a copper roof dome,
 * an arched warm-glass window band, a copper aether boiler with chimney, and
 * glowing amber lanterns. Extends the silhouette downward (y ≈ -4.6) and
 * gives the ventral side the same richness as the dorsal spire.
 */
export function createKeelGondola(materials, ship) {
  const M = materials;
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    ship.add(m);
    return m;
  };
  const cyl = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const sph = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
  const dummy = new THREE.Object3D();

  // Dedicated lantern glow material (pulsed in update).
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffdfa8, emissive: 0xffb040, emissiveIntensity: 2.6,
    metalness: 0.1, roughness: 0.15,
  });

  const CY = -3.4; // gondola center height — hangs visibly below the keel
  const CZ = 0.2;   // gondola center along the keel

  // ---- Hull: elongated capsule body + brass keel fin ----
  const body = add(sph(1.05, 22, 16), M.hullIron, 0, CY, CZ);
  body.scale.set(0.85, 0.78, 2.1);          // long along z
  add(cyl(0.09, 0.16, 1.5, 10), M.brass, 0, CY - 0.85, CZ).rotation.x = Math.PI / 2; // keel spike

  // ---- Copper roof dome + brass finial on the capsule top ----
  const roof = add(new THREE.SphereGeometry(0.78, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.copper, 0, CY + 0.55, CZ);
  roof.scale.set(1.05, 0.62, 2.0);
  add(sph(0.11, 12, 10), lanternMat, 0, CY + 1.45, CZ).castShadow = false;

  // ---- Window band: instanced arched warm-glass frames on both flanks ----
  // Each window = a brass ring frame + glowing glass pane (two instanced meshes).
  const WIN = 8;
  const frames = new THREE.InstancedMesh(new THREE.TorusGeometry(0.24, 0.045, 8, 14), M.brass, WIN * 2);
  const panes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12), M.warmGlassDim, WIN * 2);
  let idx = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < WIN; i++) {
      const z = CZ - 1.55 + i * 0.44;
      const x = side * 0.72;
      dummy.position.set(x, CY + 0.08, z);
      dummy.rotation.set(0, 0, Math.PI / 2);          // ring faces outward
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      frames.setMatrixAt(idx, dummy.matrix);
      dummy.rotation.set(0, 0, Math.PI / 2);        // pane faces outward (axis along x)
      dummy.updateMatrix();
      panes.setMatrixAt(idx, dummy.matrix);
      idx++;
    }
  }
  frames.castShadow = true;
  ship.add(frames, panes);

  // ---- Diagonal struts: gondola top → hull flanks (instanced) ----
  const strutPairs = [
    [[0, CY + 0.55, CZ - 1.4], [-1.15, -1.0, CZ - 1.4]],
    [[0, CY + 0.55, CZ - 1.4], [1.15, -1.0, CZ - 1.4]],
    [[0, CY + 0.55, CZ + 1.4], [-1.15, -1.0, CZ + 1.4]],
    [[0, CY + 0.55, CZ + 1.4], [1.15, -1.0, CZ + 1.4]],
  ];
  const struts = new THREE.InstancedMesh(cyl(1, 1, 1, 8), M.brass, strutPairs.length);
  const up = new THREE.Vector3(0, 1, 0);
  strutPairs.forEach(([p1, p2], i) => {
    const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
    const dir = b.clone().sub(a);
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    dummy.scale.set(0.055, dir.length(), 0.055);
    dummy.updateMatrix();
    struts.setMatrixAt(i, dummy.matrix);
  });
  struts.castShadow = true;
  ship.add(struts);

  // ---- Copper aether boiler + chimney below the gondola ----
  const boiler = add(cyl(0.34, 0.38, 0.7, 14), M.copper, 0, CY - 0.95, CZ - 1.1);
  add(sph(0.36, 14, 10), M.copper, 0, CY - 1.32, CZ - 1.1);

  // ---- End lanterns + aether bead (instanced glow spheres) ----
  const lanterns = new THREE.InstancedMesh(sph(0.11, 12, 10), lanternMat, 3);
  [[-0.72, CY + 0.1, CZ - 1.9], [0.72, CY + 0.1, CZ - 1.9], [0, CY - 1.35, CZ + 1.5]]
    .forEach((p, i) => {
      dummy.position.set(...p);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lanterns.setMatrixAt(i, dummy.matrix);
    });
  ship.add(lanterns);

  return {
    update(dt, elapsed) {
      lanternMat.emissiveIntensity = 2.4 + Math.sin(elapsed * 2.6) * 0.5;
      // Gentle boiler breathing as the aether heats.
      boiler.scale.set(1 + Math.sin(elapsed * 1.8) * 0.02, 1, 1);
    },
  };
}
