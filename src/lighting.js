import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Sets up cinematic space lighting and a procedural PMREM environment
 * so metallic brass, copper, and iron materials reflect realistically offline.
 */
export function createLighting(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  if ('environmentIntensity' in scene) {
    scene.environmentIntensity = 0.42;
  }
  pmrem.dispose();

  // Warm key starlight (kept below the clip threshold so brass highlights
  // stay modeled instead of blowing into a white hotspot on the bridge).
  const keyLight = new THREE.DirectionalLight(0xffe4b8, 1.5);
  keyLight.position.set(18, 14, 16);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 65;
  const d = 14;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  // Cool cosmic nebula rim light
  const rimLight = new THREE.DirectionalLight(0x64b5ff, 1.05);
  rimLight.position.set(-16, 6, -18);
  scene.add(rimLight);

  // Golden planet-direction key/rim light: lights asteroids and the ship's
  // far side from the ringed planet's direction (planet at -38, 7.5, -48),
  // so distant rocks rim-light instead of reading as black blobs.
  const planetRimLight = new THREE.DirectionalLight(0xffc98a, 0.85);
  planetRimLight.position.set(-30, 6, -38);
  scene.add(planetRimLight);

  // Subtle warm-vs-cool ambient fill
  const hemiLight = new THREE.HemisphereLight(0x88b4e8, 0x2a1d14, 0.55);
  scene.add(hemiLight);

  return { keyLight, rimLight, hemiLight, planetRimLight };
}
