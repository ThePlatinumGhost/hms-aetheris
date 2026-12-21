import * as THREE from 'three';

/**
 * Iteration 0 starter Steampunk spaceship silhouette.
 * Orientation convention:
 *   +Z = Bow / Front (prow)
 *   -Z = Stern / Rear (engines)
 *   +Y = Dorsal / Top
 *   +X = Starboard / Right
 */
export function createShip(materials) {
  const ship = new THREE.Group();
  ship.name = 'SteampunkSpaceship';

  const animated = {
    gears: [],
    thrusters: [],
  };

  // Main elongated iron hull core
  const hullGeo = new THREE.CapsuleGeometry(1.55, 6.2, 12, 24);
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.scale(1.0, 0.82, 1.0);
  const hull = new THREE.Mesh(hullGeo, materials.hullIron);
  hull.castShadow = true;
  hull.receiveShadow = true;
  ship.add(hull);

  // Brass structural ribs wrapping the hull
  for (const z of [-2.4, -0.8, 0.8, 2.4]) {
    const ribGeo = new THREE.TorusGeometry(1.58, 0.085, 10, 32);
    ribGeo.scale(1.0, 0.84, 1.0);
    const rib = new THREE.Mesh(ribGeo, materials.brass);
    rib.position.z = z;
    rib.castShadow = true;
    ship.add(rib);
  }

  // Sharp brass prow nose cone
  const prowGeo = new THREE.ConeGeometry(0.9, 2.6, 16);
  prowGeo.rotateX(Math.PI / 2);
  const prow = new THREE.Mesh(prowGeo, materials.brass);
  prow.position.set(0, 0, 5.2);
  prow.castShadow = true;
  ship.add(prow);

  // Dorsal Victorian observatory bridge dome
  const bridgeBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.15, 0.85, 16),
    materials.agedBrass
  );
  bridgeBase.position.set(0, 1.4, -0.6);
  bridgeBase.castShadow = true;
  ship.add(bridgeBase);

  const bridgeDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.88, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    materials.warmGlass
  );
  bridgeDome.position.set(0, 1.82, -0.6);
  ship.add(bridgeDome);

  // Side copper engine nacelles + sturdy struts
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.28, 0.85),
      materials.agedBrass
    );
    strut.position.set(side * 1.9, -0.1, -1.6);
    strut.castShadow = true;
    ship.add(strut);

    const nacelle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.68, 3.4, 18),
      materials.copper
    );
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side * 2.65, -0.1, -1.8);
    nacelle.castShadow = true;
    ship.add(nacelle);

    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.62, 0.65, 18),
      materials.brass
    );
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 2.65, -0.1, -3.7);
    ship.add(nozzle);

    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 12),
      materials.aetherCore
    );
    glow.scale.set(1, 1, 1.7);
    glow.position.set(side * 2.65, -0.1, -4.05);
    ship.add(glow);
    animated.thrusters.push(glow);
  }

  // Main stern aether thruster
  const mainNozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 1.05, 1.1, 20),
    materials.brass
  );
  mainNozzle.rotation.x = Math.PI / 2;
  mainNozzle.position.set(0, 0, -4.55);
  ship.add(mainNozzle);

  const mainGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 18, 14),
    materials.aetherCore
  );
  mainGlow.scale.set(1, 1, 1.9);
  mainGlow.position.set(0, 0, -5.05);
  ship.add(mainGlow);
  animated.thrusters.push(mainGlow);

  // Starter lateral clockwork ring
  const gearRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.08, 8, 20),
    materials.brass
  );
  gearRing.rotation.y = Math.PI / 2;
  gearRing.position.set(1.62, 0.35, 0.6);
  ship.add(gearRing);
  animated.gears.push({ mesh: gearRing, axis: 'x', speed: 1.2 });

  return { group: ship, animated };
}
