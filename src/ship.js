import * as THREE from 'three';

/**
 * HMS Aetheris — Phase 1 hero silhouette.
 * Orientation: +Z bow, -Z stern, +Y dorsal, +X starboard.
 * Layered Victorian galleon: lathe hull, armored decks, tiered
 * observatory bridge, twin copper nacelles, fins & bowsprit.
 */
export function createShip(materials) {
  const ship = new THREE.Group();
  ship.name = 'SteampunkSpaceship';
  const animated = { gears: [], thrusters: [], gyros: [] };

  const M = materials;
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = ship) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const cyl = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const sph = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // Strut / pipe between two points (cylinder aligned along the segment)
  function strut(p1, p2, r, mat, seg = 10) {
    const a = new THREE.Vector3(...p1);
    const b = new THREE.Vector3(...p2);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const m = new THREE.Mesh(cyl(r, r, len, seg), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    ship.add(m);
    return m;
  }

  // Toothed clockwork gear (extruded, axis = local Z)
  function gearMesh(radius, teeth, depth, mat) {
    const shape = new THREE.Shape();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.82;
      const a = (i * step) / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, radius * 0.22, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geo.translate(0, 0, -depth / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  // ---- Main hull: lathe profile, stern -> bow, flattened vertically ----
  const profile = [
    [0.0, -6.0], [0.55, -5.9], [1.05, -5.5], [1.35, -4.8], [1.5, -3.5],
    [1.55, -1.5], [1.52, 0.5], [1.45, 2.0], [1.25, 3.2], [0.95, 4.2],
    [0.6, 4.9], [0.25, 5.4], [0.0, 5.6],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const hullGeo = new THREE.LatheGeometry(profile, 28);
  hullGeo.rotateX(Math.PI / 2); // lathe Y -> +Z (bow)
  hullGeo.scale(1.0, 0.86, 1.0);
  add(hullGeo, M.hullIron);

  // Brass keel ribs following the hull taper
  const ribs = [[-4.6, 1.38], [-3.1, 1.52], [-1.5, 1.57], [0.1, 1.55], [1.6, 1.5], [3.1, 1.34]];
  for (const [z, r] of ribs) {
    const g = new THREE.TorusGeometry(r, 0.075, 10, 36);
    g.scale(1.0, 0.86, 1.0);
    add(g, M.brass, 0, 0, z);
  }

  // Armored deck tiers (forecastle, mid-deck, aft deck) + brass trim
  const decks = [
    { w: 2.0, h: 0.34, d: 2.2, y: 1.08, z: 3.3, mat: M.mahogany },
    { w: 2.6, h: 0.5, d: 4.0, y: 1.1, z: -0.3, mat: M.hullIron },
    { w: 2.4, h: 0.44, d: 2.6, y: 1.08, z: -3.3, mat: M.hullIron },
  ];
  for (const d of decks) {
    add(box(d.w, d.h, d.d), d.mat, 0, d.y, d.z);
    add(box(d.w + 0.14, 0.1, d.d + 0.14), M.brass, 0, d.y + d.h / 2 + 0.03, d.z);
  }

  // Dorsal keel ridge fin running bow -> stern along the deck centreline
  const ridgeShape = new THREE.Shape();
  ridgeShape.moveTo(4.6, 0.0); ridgeShape.lineTo(-5.6, 0.0);
  ridgeShape.lineTo(-5.6, 0.42); ridgeShape.lineTo(4.2, 0.3); ridgeShape.closePath();
  const ridgeGeo = new THREE.ExtrudeGeometry(ridgeShape, { depth: 0.22, bevelEnabled: false });
  ridgeGeo.rotateY(-Math.PI / 2); // shape X -> world Z
  ridgeGeo.translate(0.11, 0, 0);
  add(ridgeGeo, M.agedBrass, 0, 1.28, 0);

  // ---- Prow: ram cone, bowsprit, sensor spire, bow fins ----
  const ram = add(new THREE.ConeGeometry(0.55, 1.9, 18), M.brass, 0, 0.05, 6.3);
  ram.rotation.x = Math.PI / 2;
  strut([0, 0.25, 5.2], [0, 0.85, 8.4], 0.09, M.brass); // bowsprit
  add(sph(0.14, 12, 10), M.aetherCore, 0, 0.88, 8.45);
  add(new THREE.ConeGeometry(0.12, 0.6, 10), M.brass, 0, 1.25, 8.3).rotation.x = -0.15;
  for (const s of [-1, 1]) {
    const fin = add(box(0.9, 0.08, 1.5), M.agedBrass, s * 1.05, 0.35, 4.6);
    fin.rotation.z = s * -0.28;
    fin.rotation.y = s * 0.3;
  }

  // ---- Tiered Victorian observatory bridge (forward-mid) ----
  add(cyl(1.25, 1.5, 0.4, 20), M.agedBrass, 0, 1.55, 0.6);
  add(cyl(1.12, 1.18, 0.7, 20), M.hullIron, 0, 2.05, 0.6);
  // Window band: 10 mullioned panes (glass inset between brass verticals)
  // instanced, so the band reads as Victorian paned windows, not one
  // unbroken emissive cylinder.
  const bandPanes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.3, 0.1), M.warmGlassDim, 10);
  const bandMullions = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.38, 0.1), M.brass, 10);
  const bandDummy = new THREE.Object3D();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    bandDummy.position.set(Math.sin(a) * 1.16, 2.08, 0.6 + Math.cos(a) * 1.16);
    bandDummy.rotation.set(0, a, 0); bandDummy.scale.set(1, 1, 1);
    bandDummy.updateMatrix(); bandPanes.setMatrixAt(i, bandDummy.matrix);
    const ma = a + Math.PI / 10;
    bandDummy.position.set(Math.sin(ma) * 1.22, 2.08, 0.6 + Math.cos(ma) * 1.22);
    bandDummy.rotation.set(0, ma, 0); bandDummy.updateMatrix();
    bandMullions.setMatrixAt(i, bandDummy.matrix);
  }
  bandPanes.castShadow = false; bandMullions.castShadow = true;
  ship.add(bandPanes, bandMullions);
  add(cyl(1.28, 1.28, 0.12, 20), M.brass, 0, 2.28, 0.6); // brass sill lip above band
  add(cyl(0.85, 0.95, 0.5, 18), M.brass, 0, 2.66, 0.6);
  // Framed astrolabe dome: faceted dim glass under 8 brass meridian ribs
  // (instanced) + 3 latitude hoops, so the dome reads as a framed lantern.
  const dome = add(new THREE.SphereGeometry(0.82, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), M.domeGlass, 0, 2.9, 0.6);
  dome.castShadow = false;
  const ribGeo = new THREE.TorusGeometry(0.82, 0.045, 6, 14);
  const domeRibs = new THREE.InstancedMesh(ribGeo, M.brass, 8);
  const dummyR = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    dummyR.position.set(0, 2.9, 0.6);
    dummyR.rotation.set(0, (i / 8) * Math.PI, 0);
    dummyR.scale.set(1, 1, 1);
    dummyR.updateMatrix();
    domeRibs.setMatrixAt(i, dummyR.matrix);
  }
  domeRibs.castShadow = true;
  ship.add(domeRibs);
  for (const [r, y] of [[0.79, 3.2], [0.7, 3.45], [0.56, 3.66]]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, 0.04, 6, 20), M.brass);
    hoop.position.set(0, y, 0.6);
    hoop.rotation.x = Math.PI / 2;
    hoop.castShadow = true;
    ship.add(hoop);
  }
  const meridian = add(new THREE.TorusGeometry(0.88, 0.04, 8, 24), M.brass, 0, 2.9, 0.6);
  meridian.rotation.z = 0.4; // tilted astrolabe ring
  add(new THREE.TorusGeometry(0.88, 0.035, 8, 24), M.agedBrass, 0, 2.9, 0.6).rotation.x = 0.5;
  const domeTip = add(new THREE.ConeGeometry(0.16, 0.55, 10), M.brass, 0, 3.72, 0.6);
  domeTip.castShadow = true;
  add(sph(0.11, 12, 10), M.warmGlass, 0, 4.05, 0.6);
  // Gyroscopic astrolabe rings (animated precession in effects.update)
  const gyro = new THREE.Group();
  gyro.position.set(0, 2.9, 0.6);
  const gyroRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.035, 8, 28), M.brass);
  const gyroRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.03, 8, 28), M.agedBrass);
  gyroRing2.rotation.x = Math.PI / 2;
  gyro.add(gyroRing1, gyroRing2);
  ship.add(gyro);
  animated.gyros.push({ group: gyro, ring1: gyroRing1, ring2: gyroRing2 });
  // Bridge support struts
  strut([-1.25, 0.9, -0.1], [-0.7, 1.6, 0.35], 0.09, M.brass);
  strut([1.25, 0.9, -0.1], [0.7, 1.6, 0.35], 0.09, M.brass);
  strut([-1.25, 0.9, 1.3], [-0.7, 1.6, 0.85], 0.09, M.brass);
  strut([1.25, 0.9, 1.3], [0.7, 1.6, 0.85], 0.09, M.brass);

  // Telescope mast on the forecastle
  strut([0, 1.25, 3.6], [0, 2.9, 3.55], 0.07, M.brass);
  const scope = add(cyl(0.09, 0.13, 1.1, 12), M.brass, 0, 2.95, 3.3);
  scope.rotation.x = Math.PI / 2 - 0.35;
  add(sph(0.09, 10, 8), M.warmGlass, 0, 3.0, 3.6);

  // ---- Twin copper engine nacelles on sturdy struts ----
  for (const s of [-1, 1]) {
    strut([s * 1.4, 0.35, -1.1], [s * 2.6, -0.15, -1.3], 0.14, M.agedBrass);
    strut([s * 1.4, 0.35, -3.3], [s * 2.6, -0.15, -3.1], 0.14, M.agedBrass);
    strut([s * 1.4, -0.5, -2.2], [s * 2.6, -0.3, -2.2], 0.11, M.agedBrass);

    const body = add(cyl(0.6, 0.66, 3.3, 18), M.copper, s * 2.65, -0.15, -2.2);
    body.rotation.x = Math.PI / 2;
    const capF = add(sph(0.6, 18, 12), M.copper, s * 2.65, -0.15, -0.55);
    capF.scale.set(1, 1, 0.6);
    const capA = add(sph(0.6, 18, 12), M.copper, s * 2.65, -0.15, -3.85);
    capA.scale.set(1, 1, 0.6);
    for (const z of [-1.05, -2.2, -3.35]) {
      const ring = add(new THREE.TorusGeometry(0.65, 0.08, 10, 22), M.brass, s * 2.65, -0.15, z);
      ring.rotation.y = Math.PI / 2;
    }
    add(sph(0.32, 14, 10), M.copper, s * 2.65, 0.62, -2.2); // top pressure tank
    const nozzle = add(cyl(0.5, 0.8, 0.85, 18), M.brass, s * 2.65, -0.15, -4.3);
    nozzle.rotation.x = Math.PI / 2;
    const glow = add(sph(0.42, 16, 12), M.aetherCore, s * 2.65, -0.15, -4.85);
    glow.scale.set(1, 1, 1.7);
    glow.castShadow = false;
    animated.thrusters.push(glow);
  }

  // Central stern turbine nozzle + glow
  const mainNozzle = add(cyl(1.05, 1.42, 1.25, 22), M.brass, 0, 0, -6.35);
  mainNozzle.rotation.x = Math.PI / 2;
  const ring1 = add(new THREE.TorusGeometry(1.28, 0.1, 10, 28), M.agedBrass, 0, 0, -5.5);
  ring1.scale.set(1, 0.86, 1);
  const mainGlow = add(sph(0.68, 18, 14), M.aetherCore, 0, 0, -7.05);
  mainGlow.scale.set(1, 1, 1.9);
  mainGlow.castShadow = false;
  animated.thrusters.push(mainGlow);

  // ---- Fins: dorsal + ventral stern stabilizers, side wing spars ----
  const finShape = new THREE.Shape();
  finShape.moveTo(-4.0, 0.0); finShape.lineTo(-6.6, 0.0);
  finShape.lineTo(-6.8, 3.2); finShape.lineTo(-5.1, 3.5); finShape.lineTo(-4.3, 1.0);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.18, bevelEnabled: false });
  finGeo.rotateY(-Math.PI / 2);
  finGeo.translate(0.09, 0, 0);
  add(finGeo, M.agedBrass, 0, 0, 0);
  const ventFin = add(finGeo, M.agedBrass, 0, 0, 0);
  ventFin.rotation.z = Math.PI; // mirror about Z axis: dorsal -> ventral, normals intact
  for (const s of [-1, 1]) {
    const wing = add(box(2.5, 0.12, 1.15), M.agedBrass, s * 2.7, 0.15, -0.9);
    wing.rotation.z = s * 0.12;
    add(box(0.14, 0.55, 1.0), M.brass, s * 3.9, 0.32, -0.9); // tip finlet
    strut([s * 1.45, -0.2, -0.9], [s * 3.0, 0.15, -0.9], 0.08, M.brass);
  }

  // ---- Portholes: brass rings + warm glass along both flanks ----
  // Instanced (2 meshes, 12 instances each) instead of 24 individual meshes.
  const portZ = [-3.5, -2.2, -0.9, 0.4, 1.7, 3.0];
  const phRings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.17, 0.045, 8, 16), M.brass, portZ.length * 2);
  const phGlass = new THREE.InstancedMesh(cyl(0.15, 0.15, 0.06, 14), M.warmGlassDim, portZ.length * 2);
  const phDummy = new THREE.Object3D();
  let phi = 0;
  for (const s of [-1, 1]) {
    for (const z of portZ) {
      phDummy.position.set(s * 1.5, 0.35, z);
      phDummy.rotation.set(0, Math.PI / 2, 0);
      phDummy.scale.set(1, 1, 1);
      phDummy.updateMatrix(); phRings.setMatrixAt(phi, phDummy.matrix);
      phDummy.position.set(s * 1.48, 0.35, z);
      phDummy.rotation.set(0, 0, Math.PI / 2);
      phDummy.updateMatrix(); phGlass.setMatrixAt(phi, phDummy.matrix);
      phi++;
    }
  }
  phRings.castShadow = true;
  phGlass.castShadow = false;
  ship.add(phRings, phGlass);

  // ---- Copper pipe runs curving along the hull flanks ----
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.85, 0.3, 4.3),
      new THREE.Vector3(s * 1.35, 0.45, 2.0),
      new THREE.Vector3(s * 1.5, 0.05, 0.0),
      new THREE.Vector3(s * 1.45, -0.4, -2.2),
      new THREE.Vector3(s * 1.25, -0.5, -4.2),
    ]);
    add(new THREE.TubeGeometry(curve, 24, 0.085, 8), M.copper);
    for (const t of [0.25, 0.55, 0.85]) {
      const p = curve.getPoint(t);
      add(sph(0.13, 10, 8), M.brass, p.x, p.y, p.z);
    }
  }

  // ---- Dorsal funnels + secondary observatory dome (aft deck) ----
  for (const s of [-1, 1]) {
    add(cyl(0.27, 0.34, 1.15, 14), M.copper, s * 0.75, 1.9, -3.6);
    add(cyl(0.36, 0.36, 0.14, 14), M.brass, s * 0.75, 2.5, -3.6);
    add(cyl(0.24, 0.24, 0.1, 14), M.hullIron, s * 0.75, 2.61, -3.6);
    add(sph(0.12, 10, 8), M.aetherCore, s * 0.75, 2.7, -3.6); // vent cap ember glow
  }
  add(cyl(0.5, 0.58, 0.3, 16), M.agedBrass, 0, 1.5, -3.9);
  add(new THREE.SphereGeometry(0.44, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), M.warmGlass, 0, 1.65, -3.9);

  // ---- Interlocking clockwork gears on the starboard flank ----
  const gearGroup = new THREE.Group();
  gearGroup.position.set(1.56, 0.55, 1.6);
  gearGroup.rotation.y = Math.PI / 2;
  ship.add(gearGroup);
  const g1 = gearMesh(0.42, 10, 0.12, M.brass);
  gearGroup.add(g1);
  const g2 = gearMesh(0.3, 8, 0.12, M.agedBrass);
  g2.position.set(0.62, 0.28, 0.1);
  gearGroup.add(g2);
  const hub = new THREE.Mesh(cyl(0.1, 0.1, 0.3, 10), M.copper);
  hub.rotation.x = Math.PI / 2;
  gearGroup.add(hub);
  animated.gears.push({ mesh: g1, axis: 'z', speed: 1.5 });
  animated.gears.push({ mesh: g2, axis: 'z', speed: -1.5 * (10 / 8) });

  // Aft-deck brass railing (posts + top rail)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      add(cyl(0.035, 0.035, 0.5, 8), M.brass, s * 1.05, 1.58, -2.3 - i * 0.7);
    }
    add(box(0.06, 0.06, 2.6), M.brass, s * 1.05, 1.85, -3.25);
  }

  // ---- Instanced deck dressing: rivets, lamp posts, deck cargo ----
  // Hull rivet field (one InstancedMesh, static — 1 draw call)
  const rivetGeo = new THREE.SphereGeometry(0.055, 8, 6);
  const rivets = new THREE.InstancedMesh(rivetGeo, M.brass, 240);
  const dummy = new THREE.Object3D();
  let rivetCount = 0;
  for (let row = 0; row < 4; row++) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 14; i++) {
        const z = -5.2 + i * 0.78;
        const taper = 1 - Math.max(0, (Math.abs(z) - 3.6) * 0.11);
        const x = s * 1.38 * taper;
        const y = -0.75 + row * 0.5;
        if (Math.abs(x) < 0.5 || rivetCount >= 240) continue;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, s * Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rivets.setMatrixAt(rivetCount++, dummy.matrix);
      }
    }
  }
  rivets.count = rivetCount;
  rivets.castShadow = false;
  rivets.receiveShadow = true;
  ship.add(rivets);

  // Deck lamp posts: brass pole + warm glass sphere (instanced)
  const lampPosts = [
    [-1.1, 1.35, 4.0], [1.1, 1.35, 4.0],
    [-1.2, 1.35, -1.0], [1.2, 1.35, -1.0],
    [-1.1, 1.35, -4.4], [1.1, 1.35, -4.4],
  ];
  const poleGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.62, 8);
  const poles = new THREE.InstancedMesh(poleGeo, M.brass, lampPosts.length);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 12, 10), M.warmGlass, lampPosts.length);
  lampPosts.forEach(([x, y, z], i) => {
    dummy.position.set(x, y + 0.31, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, y + 0.68, z); dummy.updateMatrix(); lamps.setMatrixAt(i, dummy.matrix);
  });
  poles.castShadow = true; lamps.castShadow = false;
  ship.add(poles, lamps);

  // Deck cargo: copper pressure tanks + mahogany crates (instanced)
  const tankGeo = new THREE.SphereGeometry(0.34, 14, 10);
  const tanks = new THREE.InstancedMesh(tankGeo, M.copper, 8);
  const tankPos = [[-0.9, 1.6, 2.4], [0.85, 1.6, 2.1], [-1.0, 1.6, -1.5], [1.0, 1.6, -1.9], [-0.95, 1.6, -4.2], [0.95, 1.6, -4.0], [0.0, 1.62, 3.1], [-0.55, 1.6, -0.6]];
  tankPos.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z); dummy.rotation.set(0, i * 0.7, 0); dummy.scale.set(1, 0.85, 1);
    dummy.updateMatrix(); tanks.setMatrixAt(i, dummy.matrix);
  });
  tanks.castShadow = true; tanks.receiveShadow = true; ship.add(tanks);
  const crateGeo = new THREE.BoxGeometry(0.55, 0.4, 0.5);
  const crates = new THREE.InstancedMesh(crateGeo, M.mahogany, 4);
  [[-0.75, 1.55, 1.15], [0.8, 1.55, 1.4], [-0.8, 1.55, -2.7], [0.75, 1.55, -3.1]].forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z); dummy.rotation.set(0, (i % 2 ? 0.25 : -0.2), 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); crates.setMatrixAt(i, dummy.matrix);
  });
  crates.castShadow = true; crates.receiveShadow = true; ship.add(crates);

  // Port-side gear cluster (mirror of starboard, smaller) for symmetric detail
  const portGears = new THREE.Group();
  portGears.position.set(-1.56, 0.55, 1.6);
  portGears.rotation.y = -Math.PI / 2;
  ship.add(portGears);
  const pg1 = gearMesh(0.36, 9, 0.12, M.agedBrass);
  portGears.add(pg1);
  const pg2 = gearMesh(0.26, 7, 0.12, M.brass);
  pg2.position.set(0.52, 0.24, 0.1);
  portGears.add(pg2);
  animated.gears.push({ mesh: pg1, axis: 'z', speed: -1.4 });
  animated.gears.push({ mesh: pg2, axis: 'z', speed: 1.4 * (9 / 7) });

  return { group: ship, animated };
}
