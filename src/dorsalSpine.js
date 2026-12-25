import * as THREE from 'three';

/**
 * Dorsal aether-spine: a copper pressure main running along the dorsal
 * ridge, studded with instanced copper pressure vessels, brass equator
 * collars, pulsing warm-glow finial caps and cyan aether beads. Fills
 * the bare stretch of ridge between the observatory bridge and the
 * stern gallery. Orientation: +Z bow, -Z stern, +Y dorsal.
 * All repeated parts are InstancedMeshes (5 draw calls total).
 */
export function createDorsalSpine(materials, ship) {
  const M = materials;
  const dummy = new THREE.Object3D();

  // Copper aether main along the ridge. It passes through the bridge
  // base and the main-mast root, emerging as a manifold between stations.
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.62, -3.4),
    new THREE.Vector3(0, 1.62, -1.4),
    new THREE.Vector3(0, 1.62, 0.6),
    new THREE.Vector3(0, 1.62, 3.0),
    new THREE.Vector3(0, 1.62, 4.3),
  ]);
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 24, 0.07, 8), M.copper);
  pipe.castShadow = true;
  ship.add(pipe);

  // Vessel stations on the exposed ridge only — clear of the bridge
  // base (z<=2.1), main mast (z=-2.0), telescope strut (z~3.6) and the
  // stern gallery balcony (z<=-3.45).
  const stations = [-3.1, -1.4, 2.5, 3.3, 4.1];
  const vesselY = 1.78;

  const vessels = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.3, 18, 12), M.copper, stations.length);
  const collars = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.32, 0.05, 8, 22), M.brass, stations.length);
  // Dedicated pulsing warm-glow finial caps (cloned so only these pulse)
  const finialMat = M.warmGlass.clone();
  const orbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.12, 14, 10), finialMat, stations.length);

  stations.forEach((z, i) => {
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.position.set(0, vesselY, z); dummy.updateMatrix();
    vessels.setMatrixAt(i, dummy.matrix);
    dummy.rotation.set(Math.PI / 2, 0, 0); dummy.updateMatrix();
    collars.setMatrixAt(i, dummy.matrix);
    dummy.rotation.set(0, 0, 0); dummy.position.set(0, 2.14, z);
    dummy.updateMatrix(); orbs.setMatrixAt(i, dummy.matrix);
  });
  vessels.castShadow = true; collars.castShadow = true; orbs.castShadow = false;
  ship.add(vessels, collars, orbs);

  // Cyan aether beads riding the pipe between stations
  const beadMat = M.aetherCore.clone();
  const beads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.07, 10, 8), beadMat, 3);
  [-2.25, 2.9, 3.7].forEach((z, i) => {
    dummy.position.set(0, 1.76, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); beads.setMatrixAt(i, dummy.matrix);
  });
  beads.castShadow = false;
  ship.add(beads);

  return {
    update(dt, elapsed) {
      finialMat.emissiveIntensity =
        2.1 + Math.sin(elapsed * 2.4) * 0.7 + Math.sin(elapsed * 5.1) * 0.25;
      beadMat.emissiveIntensity = 1.7 + Math.sin(elapsed * 3.3 + 1.2) * 0.5;
    },
  };
}
