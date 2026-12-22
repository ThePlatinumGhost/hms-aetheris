import * as THREE from 'three';

/**
 * Phase 8 — Grand Expansion: bold new architectural sections for HMS Aetheris.
 * Underbelly Victorian observation gondola, stern captain's gallery, twin
 * masts with rigging + copper Tesla coils, brass-framed solar-sail wings,
 * a rotating stern gyroscope ring, and two orbiting steam-scout drones.
 * Orientation: +Z bow, -Z stern, +Y dorsal, +X starboard.
 */
export function createExpansion(materials, ship) {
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
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const lerp3 = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t,
  ];

  function strut(p1, p2, r, mat, parent = ship, seg = 10) {
    const a = new THREE.Vector3(...p1);
    const b = new THREE.Vector3(...p2);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const m = new THREE.Mesh(cyl(r, r, len, seg), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  const membrane = new THREE.MeshStandardMaterial({
    color: 0xffc25e, emissive: 0xff9a2e, emissiveIntensity: 0.5,
    transparent: true, opacity: 0.5, depthWrite: false,
    side: THREE.DoubleSide, metalness: 0.3, roughness: 0.4,
  });
  const teslaMat = new THREE.MeshStandardMaterial({
    color: 0x0a2a33, emissive: 0x7ef2ff, emissiveIntensity: 1.6,
    metalness: 0.2, roughness: 0.3,
  });

  // ---- Underbelly observation gondola (slung beneath the mid-hull) ----
  const gondola = new THREE.Group();
  gondola.position.set(0, -1.62, 1.2);
  ship.add(gondola);
  const gBody = add(cyl(0.55, 0.55, 3.2, 18), M.copper, 0, 0, 0, gondola);
  gBody.rotation.x = Math.PI / 2;
  const gCapF = add(sph(0.55, 16, 12), M.copper, 0, 0, 1.6, gondola);
  gCapF.scale.set(1, 1, 0.55);
  const gCapA = add(sph(0.55, 16, 12), M.copper, 0, 0, -1.6, gondola);
  gCapA.scale.set(1, 1, 0.55);
  const dummy = new THREE.Object3D();
  const gRings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.56, 0.06, 8, 20), M.brass, 3);
  [-1.1, 0, 1.1].forEach((z, i) => {
    dummy.position.set(0, 0, z); dummy.rotation.set(0, Math.PI / 2, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); gRings.setMatrixAt(i, dummy.matrix);
  });
  gRings.castShadow = true;
  gondola.add(gRings);
  add(new THREE.SphereGeometry(0.34, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), M.domeGlass, 0, 0.42, 0.7, gondola);
  // Warm arched windows along both flanks (instanced)
  const winGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12);
  const wins = new THREE.InstancedMesh(winGeo, M.warmGlass, 8);
  let wi = 0;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      dummy.position.set(s * 0.53, 0.02, -1.2 + k * 0.8);
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      wins.setMatrixAt(wi++, dummy.matrix);
    }
  }
  wins.castShadow = false;
  gondola.add(wins);
  // Brass suspension struts up into the hull belly
  for (const s of [-1, 1]) {
    strut([s * 0.75, -1.35, 0.0], [s * 0.45, -1.15, 1.2], 0.07, M.brass);
    strut([s * 0.75, -1.35, 2.4], [s * 0.45, -1.15, 2.4], 0.07, M.brass);
    strut([s * 1.1, -1.1, 1.2], [s * 0.45, -1.15, 1.2], 0.06, M.brass);
  }
  // Copper feed pipe along the gondola spine
  const gPipe = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.55, -1.5), new THREE.Vector3(0.2, 0.62, 0),
    new THREE.Vector3(0, 0.55, 1.5),
  ]);
  add(new THREE.TubeGeometry(gPipe, 12, 0.05, 8), M.copper, 0, 0, 0, gondola);

  // ---- Stern captain's gallery: raised balcony, lanterns, canopy ----
  add(box(2.2, 0.28, 1.9), M.mahogany, 0, 1.72, -4.4);
  add(box(2.36, 0.09, 2.06), M.brass, 0, 1.9, -4.4);
  for (const s of [-1, 1]) {
    add(box(0.06, 0.7, 1.5), M.warmGlass, s * 1.04, 2.28, -4.4).castShadow = false;
    strut([s * 1.2, 0.6, -4.9], [s * 1.0, 1.6, -4.9], 0.07, M.brass);
    strut([s * 1.2, 0.6, -3.9], [s * 1.0, 1.6, -3.9], 0.07, M.brass);
  }
  // Railing posts (instanced) + top rails around three open sides
  const postPos = [];
  for (let i = 0; i < 4; i++) {
    postPos.push([-1.02, 2.25, -5.28 + i * 0.6], [1.02, 2.25, -5.28 + i * 0.6]);
  }
  for (let i = 0; i < 3; i++) postPos.push([-0.85 + i * 0.85, 2.25, -5.28]);
  const posts = new THREE.InstancedMesh(cyl(0.032, 0.032, 0.55, 8), M.brass, postPos.length);
  postPos.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix);
  });
  posts.castShadow = true;
  ship.add(posts);
  add(box(0.05, 0.05, 1.9), M.brass, -1.02, 2.53, -4.4);
  add(box(0.05, 0.05, 1.9), M.brass, 1.02, 2.53, -4.4);
  add(box(2.1, 0.05, 0.05), M.brass, 0, 2.53, -5.28);
  // Canopy + hanging lanterns + finial
  for (const s of [-1, 1]) {
    strut([s * 1.0, 1.95, -5.2], [s * 0.85, 3.05, -5.2], 0.045, M.brass);
    strut([s * 1.0, 1.95, -3.6], [s * 0.85, 3.05, -3.6], 0.045, M.brass);
  }
  add(cyl(0.85, 1.25, 0.35, 18), M.agedBrass, 0, 3.1, -4.4);
  const lanterns = new THREE.InstancedMesh(sph(0.1, 10, 8), M.warmGlass, 4);
  [[-0.8, 2.85, -5.15], [0.8, 2.85, -5.15], [-0.8, 2.85, -3.65], [0.8, 2.85, -3.65]]
    .forEach(([x, y, z], i) => {
      dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      dummy.updateMatrix(); lanterns.setMatrixAt(i, dummy.matrix);
    });
  lanterns.castShadow = false;
  ship.add(lanterns);
  add(sph(0.12, 12, 10), M.aetherCore, 0, 3.38, -4.4).castShadow = false;

  // ---- Twin masts: fore mast + main mast with Tesla coil ----
  // Fore mast (forecastle)
  add(cyl(0.07, 0.11, 3.85, 12), M.brass, 0, 3.27, 4.6);
  add(cyl(0.42, 0.42, 0.16, 14), M.agedBrass, 0, 4.3, 4.6); // crow's nest deck
  add(new THREE.TorusGeometry(0.42, 0.03, 6, 18), M.brass, 0, 4.52, 4.6).rotation.x = Math.PI / 2;
  add(box(2.4, 0.07, 0.07), M.brass, 0, 3.3, 4.6); // yard arms
  add(box(1.8, 0.07, 0.07), M.brass, 0, 4.7, 4.6);
  for (const dy of [4.86, 5.0]) { // small coil rings
    add(new THREE.TorusGeometry(0.15, 0.04, 6, 14), M.copper, 0, dy, 4.6).rotation.x = Math.PI / 2;
  }
  add(sph(0.13, 12, 10), teslaMat, 0, 5.28, 4.6).castShadow = false;
  // Main mast (mid-aft) with grand copper Tesla coil
  add(cyl(0.08, 0.12, 3.3, 12), M.brass, 0, 2.95, -2.0);
  add(box(2.0, 0.07, 0.07), M.brass, 0, 3.9, -2.0);
  add(cyl(0.22, 0.28, 0.35, 14), M.copper, 0, 4.85, -2.0);
  for (let i = 0; i < 4; i++) {
    add(new THREE.TorusGeometry(0.3, 0.05, 8, 18), M.copper, 0, 5.12 + i * 0.15, -2.0).rotation.x = Math.PI / 2;
  }
  add(cyl(0.04, 0.04, 0.9, 8), M.brass, 0, 5.45, -2.0);
  const teslaOrb = add(sph(0.19, 14, 12), teslaMat, 0, 5.95, -2.0);
  teslaOrb.castShadow = false;
  // Rigging lines (single LineSegments draw call)
  const rigPairs = [
    [[0, 5.2, 4.6], [0, 0.9, 8.4]], [[0, 5.2, 4.6], [-1.4, 1.3, 3.0]],
    [[0, 5.2, 4.6], [1.4, 1.3, 3.0]], [[0, 5.2, 4.6], [0, 4.6, -2.0]],
    [[0, 4.6, -2.0], [0, 1.2, -5.8]], [[0, 4.6, -2.0], [-2.65, 0.6, -2.2]],
    [[0, 4.6, -2.0], [2.65, 0.6, -2.2]], [[0, 4.6, -2.0], [0, 3.9, 0.6]],
  ];
  const rigArr = new Float32Array(rigPairs.length * 6);
  rigPairs.forEach(([a, b], i) => rigArr.set([...a, ...b], i * 6));
  const rigGeo = new THREE.BufferGeometry();
  rigGeo.setAttribute('position', new THREE.BufferAttribute(rigArr, 3));
  ship.add(new THREE.LineSegments(rigGeo, new THREE.LineBasicMaterial({
    color: 0x9a8658, transparent: true, opacity: 0.55,
  })));

  // ---- Dihedral scalloped solar-sail wings (port & starboard) ----
  // Tall, cambered, petal-shaped translucent amber panels on twin dihedral
  // spars, rising ABOVE the hull. Scalloped geometry is generated once and
  // instanced (10 panels) so the wings read as sails, not solar-panel boxes.
  function scallopPanelGeo(w, h) {
    const SEG = 8;
    const pos = [], idx = [];
    const camber = (u, v) => 0.18 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    const scallop = (u, v) => {
      const edge = Math.min(u, 1 - u, v, 1 - v) < 1e-6;
      if (!edge) return 0;
      const along = u < 0.5 || u > 0.5 ? u : v; // along the free edges
      return 0.12 * Math.cos(along * Math.PI * 4);
    };
    for (let j = 0; j <= SEG; j++) {
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, v = j / SEG;
        pos.push((u - 0.5) * w, (v - 0.5) * h, camber(u, v) + scallop(u, v) * 0.35);
      }
    }
    for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) {
      const a = j * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const panelGeo = scallopPanelGeo(1.35, 2.15);
  const sailPanels = new THREE.InstancedMesh(panelGeo, membrane, 10);
  const sailRibs = new THREE.InstancedMesh(box(0.06, 0.06, 2.3), M.brass, 10);
  let panelIdx = 0;
  for (const s of [-1, 1]) {
    // Twin dihedral spars rising well above the hull line (y 0.6 -> 3.3)
    const root = [s * 1.6, 0.6, 1.1], tipPt = [s * 10.6, 3.35, 1.1];
    const root2 = [s * 1.6, 0.6, 2.5], tipPt2 = [s * 9.9, 3.1, 2.5];
    strut(root, tipPt, 0.09, M.brass);
    strut(root2, tipPt2, 0.09, M.brass);
    for (const t of [0.25, 0.5, 0.75]) {
      strut(lerp3(root, tipPt, t), lerp3(root2, tipPt2, t), 0.05, M.brass);
    }
    strut([s * 1.5, -0.3, 1.8], [s * 4.5, 1.6, 1.8], 0.07, M.brass); // under-brace
    // Five cambered scalloped panels along the span, tilted to face up/out
    for (let k = 0; k < 5; k++) {
      const t = 0.14 + k * 0.2;
      const px = lerp3(root, tipPt, t)[0], py = lerp3(root, tipPt, t)[1];
      const pz = lerp3(root, tipPt, t)[2] + 0.7;
      const yaw = s * -0.12;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(-0.5, yaw, s * 0.28);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sailPanels.setMatrixAt(panelIdx, dummy.matrix);
      // Lattice rib riding the panel centre
      dummy.position.set(px, py + 0.12, pz);
      dummy.rotation.set(-0.5, yaw, s * 0.28);
      dummy.updateMatrix();
      sailRibs.setMatrixAt(panelIdx, dummy.matrix);
      panelIdx++;
    }
    // Raised tip lantern on a finial mast at the wing tip
    const finial = add(cyl(0.05, 0.07, 0.8, 8), M.brass, s * 10.4, 3.6, 1.8);
    finial.rotation.z = s * -0.18;
    add(sph(0.14, 12, 10), M.warmGlass, s * 10.45, 4.05, 1.8).castShadow = false;
    add(sph(0.06, 10, 8), M.aetherCore, s * 10.45, 4.28, 1.8).castShadow = false;
  }
  sailPanels.castShadow = false; sailPanels.renderOrder = 3;
  sailRibs.castShadow = true;
  ship.add(sailPanels, sailRibs);

  // ---- Rotating gyroscope ring encircling the main stern nozzle ----
  const gyroRing = new THREE.Group();
  gyroRing.position.set(0, 0, -6.3);
  const gr1 = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.09, 10, 36), M.brass);
  const gr2 = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.06, 8, 32), M.agedBrass);
  gr2.rotation.x = 0.6;
  gr1.castShadow = gr2.castShadow = true;
  gyroRing.add(gr1, gr2);
  ship.add(gyroRing);
  strut([-1.3, 0, -5.6], [-1.9, 0, -6.3], 0.06, M.brass);
  strut([1.3, 0, -5.6], [1.9, 0, -6.3], 0.06, M.brass);

  // ---- Escort steam-scout drones (animated orbit) ----
  function makeDrone() {
    const d = new THREE.Group();
    const body = new THREE.Mesh(cyl(0.26, 0.3, 1.3, 12), M.brass);
    body.rotation.x = Math.PI / 2;
    d.add(body);
    const boiler = new THREE.Mesh(sph(0.3, 14, 10), M.copper);
    boiler.position.set(0, 0.28, 0.1);
    d.add(boiler);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(box(0.5, 0.05, 0.4), M.agedBrass);
      fin.position.set(s * 0.5, 0, -0.45);
      fin.rotation.z = s * -0.25;
      d.add(fin);
    }
    const plume = new THREE.Mesh(sph(0.14, 12, 10), M.aetherCore);
    plume.position.set(0, 0, -0.85);
    plume.scale.set(1, 1, 1.6);
    d.add(plume);
    const mast = new THREE.Mesh(cyl(0.03, 0.04, 0.5, 8), M.brass);
    mast.position.set(0, 0.6, 0.3);
    d.add(mast);
    const lamp = new THREE.Mesh(sph(0.07, 10, 8), M.warmGlass);
    lamp.position.set(0, 0.88, 0.3);
    d.add(lamp);
    d.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    return d;
  }
  const drones = [];
  for (const [phase, radius, speed] of [[0, 5.6, 0.28], [Math.PI, 6.3, -0.22]]) {
    const d = makeDrone();
    ship.add(d);
    drones.push({ mesh: d, phase, radius, speed });
  }

  // ---- Twin side outrigger auxiliary hulls (true width extension) ----
  // Copper barrels with brass bow cones, mahogany decks, pressure tanks,
  // instanced collar rings + warm portholes, outward brass rams and
  // aether stern glows, braced by diagonal brass struts to the main hull.
  const outr = { x: 7.05, y: -0.15, z: 0.6 };
  // Instanced pairs (one InstancedMesh per part type, 2 instances each)
  const oPairs = [
    { geo: cyl(0.66, 0.66, 4.8, 20), mat: M.copper, pos: [outr.x, outr.y, outr.z], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 1] },
    { geo: new THREE.ConeGeometry(0.66, 1.15, 20), mat: M.brass, pos: [outr.x, outr.y, outr.z + 2.97], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 1] },
    { geo: sph(0.66, 16, 12), mat: M.copper, pos: [outr.x, outr.y, outr.z - 2.4], rot: [0, 0, 0], scale: [1, 1, 0.55] },
    { geo: new THREE.ConeGeometry(0.4, 0.95, 14), mat: M.brass, pos: [outr.x + 0.66 + 0.45, outr.y, outr.z], rot: [0, 0, -Math.PI / 2], scale: [1, 1, 1] },
    { geo: box(1.5, 0.12, 3.6), mat: M.mahogany, pos: [outr.x, outr.y + 0.68, outr.z], rot: [0, 0, 0], scale: [1, 1, 1] },
    { geo: sph(0.16, 12, 10), mat: M.aetherCore, pos: [outr.x, outr.y, outr.z - 2.85], rot: [0, 0, 0], scale: [1, 1, 2.0] },
    { geo: sph(0.12, 10, 8), mat: M.warmGlass, pos: [outr.x, outr.y + 0.82, outr.z + 1.55], rot: [0, 0, 0], scale: [1, 1, 1] },
  ];
  for (const p of oPairs) {
    const im = new THREE.InstancedMesh(p.geo, p.mat, 2);
    [-1, 1].forEach((s, i) => {
      dummy.position.set(s * p.pos[0], p.pos[1], p.pos[2]);
      dummy.rotation.set(p.rot[0], p.rot[1], s * p.rot[2]);
      dummy.scale.set(p.scale[0], p.scale[1], p.scale[2]);
      dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    });
    im.castShadow = true; im.receiveShadow = true;
    ship.add(im);
  }
  // Diagonal + horizontal brass braces into the main hull
  for (const s of [-1, 1]) {
    strut([s * 2.2, 0.9, 1.8], [s * 6.5, outr.y - 0.1, 1.8], 0.08, M.brass);
    strut([s * 2.2, 0.9, -0.6], [s * 6.5, outr.y - 0.1, -0.6], 0.08, M.brass);
    strut([s * 1.4, 0.3, outr.z], [s * outr.x, 0.3, outr.z], 0.08, M.brass);
  }
  // Instanced collar rings (3 per hull) + pressure tanks (2 per hull)
  const ringGeo = new THREE.TorusGeometry(0.67, 0.06, 8, 20);
  const rings = new THREE.InstancedMesh(ringGeo, M.brass, 6);
  let ri = 0;
  for (const s of [-1, 1]) for (const dz of [-1.6, 0, 1.6]) {
    dummy.position.set(s * outr.x, outr.y, outr.z + dz);
    dummy.rotation.set(0, Math.PI / 2, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); rings.setMatrixAt(ri++, dummy.matrix);
  }
  rings.castShadow = true; ship.add(rings);
  const tanks = new THREE.InstancedMesh(sph(0.32, 14, 10), M.copper, 4);
  let ti = 0;
  for (const s of [-1, 1]) for (const dz of [-1.1, 1.1]) {
    dummy.position.set(s * outr.x, outr.y + 0.95, outr.z + dz);
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); tanks.setMatrixAt(ti++, dummy.matrix);
  }
  tanks.castShadow = true; ship.add(tanks);
  // Instanced warm portholes on the outer faces of both hulls
  const phGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12);
  const pholes = new THREE.InstancedMesh(phGeo, M.warmGlass, 8);
  let pi = 0;
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    dummy.position.set(s * (outr.x + 0.64), outr.y, outr.z - 1.5 + k * 1.0);
    dummy.rotation.set(0, 0, Math.PI / 2); dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); pholes.setMatrixAt(pi++, dummy.matrix);
  }
  pholes.castShadow = false; ship.add(pholes);

  return {
    update(dt, elapsed) {
      // Tesla coils crackle: pulsing glow + breathing orb
      const crackle = 2.3 + Math.sin(elapsed * 6.0) * 1.1 + Math.sin(elapsed * 17.0) * 0.5;
      teslaMat.emissiveIntensity = Math.max(0.6, crackle);
      const sc = 1 + Math.sin(elapsed * 9.0) * 0.12;
      teslaOrb.scale.set(sc, sc, sc);
      // Stern gyroscope precession
      gyroRing.rotation.z += dt * 0.3;
      gr2.rotation.x += dt * 0.4;
      gr2.rotation.y += dt * 0.22;
      // Drones orbit the flagship, always facing their velocity
      for (const d of drones) {
        const a = d.phase + elapsed * d.speed;
        const pos = new THREE.Vector3(
          Math.cos(a) * d.radius,
          0.6 + Math.sin(elapsed * 0.7 + d.phase) * 0.8,
          Math.sin(a) * d.radius - 0.5
        );
        const nextA = a + 0.08 * Math.sign(d.speed);
        const next = new THREE.Vector3(
          Math.cos(nextA) * d.radius,
          pos.y,
          Math.sin(nextA) * d.radius - 0.5
        );
        d.mesh.position.copy(pos);
        d.mesh.lookAt(next);
      }
    },
  };
}
