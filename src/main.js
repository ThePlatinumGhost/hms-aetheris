import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildScene } from './scene.js';

const container = document.getElementById('app');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(
  45,
  container.clientWidth / container.clientHeight,
  0.1,
  600
);
camera.position.set(8.5, 4.2, 10.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 0.2, 0);
controls.minDistance = 2.5;
controls.maxDistance = 60;
controls.update();

const app = buildScene(renderer, camera);

let elapsed = 0;
let lastTime = performance.now();

function renderFrame(dt) {
  elapsed += dt;
  app.update(dt, elapsed);
  controls.update();
  app.postfx.render();
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  renderFrame(dt);
}

window.addEventListener('resize', () => {
  const w = container.clientWidth;
  const h = container.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  app.postfx.resize(w, h);
});

// Verification contract used by verify.mjs (Playwright) — DO NOT REMOVE
window.__VERIFY__ = {
  ready: true,
  setCamera(pos, target = [0, 0, 0]) {
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    camera.lookAt(target[0], target[1], target[2]);
    controls.update();
    app.postfx.render();
  },
  advanceTime(seconds = 0.5) {
    const steps = Math.max(1, Math.ceil(seconds / 0.05));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      renderFrame(dt);
    }
  },
  getMetrics() {
    app.shipGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(app.shipGroup);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const radius = Math.max(size.length() * 0.5, 2.0);
    return {
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      shipBounds: {
        center: [center.x, center.y, center.z],
        size: [size.x, size.y, size.z],
        radius,
      },
    };
  },
};

// Initial synchronous render before rAF starts
renderFrame(0.016);
requestAnimationFrame(animate);
