import * as THREE from 'three';
import { createTextures } from './textures.js';

/**
 * PBR material library — all surfaces now carry procedural CanvasTextures
 * (riveted iron, brushed/patinated brass, hammered copper, mahogany,
 * mullioned emissive glass) generated in src/textures.js.
 */
export function createMaterials() {
  const T = createTextures();

  const hullIron = new THREE.MeshStandardMaterial({
    color: 0xdde2e8,
    map: T.ironMap,
    bumpMap: T.ironBump,
    bumpScale: 0.6,
    metalness: 0.85,
    roughness: 0.42,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: T.brassMap,
    bumpMap: T.brassBump,
    bumpScale: 0.25,
    metalness: 0.9,
    roughness: 0.3,
  });

  const agedBrass = new THREE.MeshStandardMaterial({
    color: 0xa8946e,
    map: T.brassMap,
    bumpMap: T.brassBump,
    bumpScale: 0.3,
    metalness: 0.85,
    roughness: 0.46,
  });

  const copper = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: T.copperMap,
    bumpMap: T.copperBump,
    bumpScale: 0.45,
    metalness: 0.9,
    roughness: 0.32,
  });

  const mahogany = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: T.mahoganyMap,
    metalness: 0.05,
    roughness: 0.58,
  });

  const warmGlass = new THREE.MeshStandardMaterial({
    color: 0xffd9a0,
    emissive: 0xffa83e,
    emissiveMap: T.windowEmissive,
    emissiveIntensity: 3.6,
    metalness: 0.1,
    roughness: 0.18,
  });

  // Dimmer, pane-free glass for domes so they read as lanterns, not white blobs
  const domeGlass = new THREE.MeshStandardMaterial({
    color: 0xffd9a0,
    emissive: 0xffa83e,
    emissiveIntensity: 1.35,
    metalness: 0.1,
    roughness: 0.15,
  });

  const aetherCore = new THREE.MeshStandardMaterial({
    color: 0x1fd0f2,
    emissive: 0x18b8e8,
    emissiveIntensity: 2.6,
    metalness: 0.0,
    roughness: 0.1,
  });

  return {
    hullIron,
    brass,
    agedBrass,
    copper,
    mahogany,
    warmGlass,
    domeGlass,
    aetherCore,
  };
}
