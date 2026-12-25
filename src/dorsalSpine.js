import * as THREE from 'three';

/**
 * Dorsal aether-spine: a raised copper pressure main along the dorsal
 * ridge, carrying large instanced copper pressure vessels on brass
 * pedestals, double brass equator collars, copper caps with pulsing
 * warm-glow finials and cyan aether beads. Vessels rise well above the
 * ridge/decks so the spine breaks the silhouette in every view.
 * Orientation: +Z bow, -Z stern, +Y dorsal.
 * All repeated parts are InstancedMeshes (7 draw calls total).
 */
export function createDorsalSpine(materials, ship) {
  const M = materials;
  const dummy = new THREE.Object3D();

  // Raised copper aether main along the ridge, visible above the ridge fin.
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.9, -3.6),
    new THREE.Vector3(0, 1.9, -1.4),
    new THREE.Vector3(0, 1.9, 0.6),
    new THREE.Vector3(0, 1.9, 3.0),
    new THREE.Vector3(0, 1.9, 4.4),
  ]);
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 24, 0.12, 10), M.copper);
  pipe.castShadow = true;
  ship.add(pipe);

  // Vessel stations on the exposed ridge only — clear of the bridge
  // base (z<=2.1), main mast (z=-2.0), telescope strut (z~3.6) and the
  // stern gallery balcony (z<=-3.45).
  const stations = [-3.1, -1.4, 2.5, 3.3, 4.1];
  const vesselY = 2.62; // centre of the raised pressure vessel

  const vessels = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.52, 20, 14), M.copper, stations.length);
  const collars = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.52, 0.07, 8, 24), M.brass, stations.length * 2);
  const pedestals = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.17, 0.28, 0.85, 12), M.brass, stations.length);
  const caps = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.24, 0.3, 14), M.copper, stations.length);
  // Dedicated pulsing warm-glow finial orbs (cloned so only these pulse)
  const finialMat = M.warmGlass.clone();
  const orbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.15, 14, 10), finialMat, stations.length);
  const spikes = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.06, 0.34, 8), M.brass, stations.length);

  stations.forEach((z, i) => {
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1.18, 1);
    dummy.position.set(0, vesselY, z); dummy.updateMatrix();
    vessels.setMatrixAt(i, dummy.matrix);

    // Double brass equator collars, top and bottom of the vessel.
    dummy.scale.set(1, 1, 1); dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.position.set(0, vesselY + 0.34, z); dummy.updateMatrix();
    collars.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(0, vesselY - 0.34, z); dummy.updateMatrix();
    collars.setMatrixAt(i * 2 + 1, dummy.matrix);

    // Brass pedestal rising from the ridge into the vessel base.
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(0, 1.78, z); dummy.updateMatrix();
    pedestals.setMatrixAt(i, dummy.matrix);

    // Copper cap + warm glow orb + brass spike finial stack.
    dummy.position.set(0, vesselY + 0.72, z); dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0, vesselY + 0.95, z); dummy.updateMatrix();
    orbs.setMatrixAt(i, dummy.matrix);
    dummy.position.set(0, vesselY + 1.18, z); dummy.updateMatrix();
    spikes.setMatrixAt(i, dummy.matrix);
  });
  vessels.castShadow = true; collars.castShadow = true;
  pedestals.castShadow = true; caps.castShadow = true;
  ship.add(vessels, collars, pedestals, caps, orbs, spikes);

  // Cyan aether beads riding the raised main between stations.
  const beadMat = M.aetherCore.clone();
  const beads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.09, 10, 8), beadMat, 4);
  [-2.25, 0.4, 2.9, 3.7].forEach((z, i) => {
    dummy.position.set(0, 1.9, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); beads.setMatrixAt(i, dummy.matrix);
  });
  beads.castShadow = false;
  ship.add(beads);

  return {
    update(dt, elapsed) {
      finialMat.emissiveIntensity =
        2.4 + Math.sin(elapsed * 2.4) * 0.8 + Math.sin(elapsed * 5.1) * 0.3;
      beadMat.emissiveIntensity = 1.8 + Math.sin(elapsed * 3.3 + 1.2) * 0.6;
    },
  };
}
