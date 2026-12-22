import * as THREE from 'three';

/**
 * Phase 4/9 — Engine bay dressing.
 * Recessed dark throat liners, flared brass exhaust skirts and copper
 * coil collars so the aether plumes emerge from real machined nozzles
 * instead of flat bright discs. Static geometry (no per-frame cost).
 */
export function createEngineBay(materials, shipData) {
  const M = materials;
  const shipGroup = shipData.group;

  const throatMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d11, metalness: 0.85, roughness: 0.5, side: THREE.BackSide,
  });

  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    shipGroup.add(m);
    return m;
  };
  // CylinderGeometry axis (Y) -> ship axis (Z), top radius faces +Z (bow).
  const axisZ = (geo) => { geo.rotateX(Math.PI / 2); return geo; };

  // --- Recessed dark throat liners (inner wall of each nozzle) ---
  for (const s of [-1, 1]) {
    const liner = add(
      axisZ(new THREE.CylinderGeometry(0.72, 0.72, 0.55, 20, 1, true)),
      throatMat, s * 2.65, -0.15, -4.5
    );
    liner.castShadow = false;
  }
  const mainLiner = add(
    axisZ(new THREE.CylinderGeometry(1.28, 1.28, 0.7, 24, 1, true)),
    throatMat, 0, 0, -6.6
  );
  mainLiner.castShadow = false;

  // --- Flared brass exhaust skirts + rolled lip rims ---
  for (const s of [-1, 1]) {
    add(axisZ(new THREE.CylinderGeometry(0.8, 0.92, 0.4, 18)), M.brass, s * 2.65, -0.15, -4.9);
    add(new THREE.TorusGeometry(0.92, 0.05, 8, 22), M.brass, s * 2.65, -0.15, -5.1);
  }
  add(axisZ(new THREE.CylinderGeometry(1.42, 1.6, 0.45, 22)), M.brass, 0, 0, -7.15);
  add(new THREE.TorusGeometry(1.6, 0.07, 8, 26), M.agedBrass, 0, 0, -7.375);

  // --- Copper coil collars on the twin nacelle aft sections (instanced) ---
  const coilGeo = new THREE.TorusGeometry(0.68, 0.05, 8, 22);
  const coils = new THREE.InstancedMesh(coilGeo, M.copper, 8);
  const dummy = new THREE.Object3D();
  let ci = 0;
  for (const s of [-1, 1]) {
    for (const z of [-1.3, -1.95, -2.6, -3.25]) {
      dummy.position.set(s * 2.65, -0.15, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      coils.setMatrixAt(ci++, dummy.matrix);
    }
  }
  coils.castShadow = true;
  coils.receiveShadow = true;
  shipGroup.add(coils);

  // Narrow the nozzle glow cores slightly so they read as recessed
  // sources inside the throat instead of flat bright discs. (The
  // per-frame pulse in effects.js only overrides scale.z, so x/y persist.)
  for (const t of shipData.animated.thrusters) {
    t.scale.x = 0.85;
    t.scale.y = 0.85;
  }

  return { group: shipGroup };
}
