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
    color: 0x9fb0c2,
    map: T.ironMap,
    bumpMap: T.ironBump,
    bumpScale: 0.6,
    roughnessMap: T.ironRough,
    metalness: 0.82,
    roughness: 1.0,
    envMapIntensity: 0.55,
  });

  // Burnished brass: golden, polished streaks, strong reflections.
  const brass = new THREE.MeshStandardMaterial({
    color: 0xffd98a,
    map: T.brassMap,
    bumpMap: T.brassBump,
    bumpScale: 0.22,
    roughnessMap: T.brassRough,
    metalness: 0.95,
    roughness: 1.0,
    envMapIntensity: 1.35,
  });

  // Aged brass: dull grey-green patina, matte, weak reflections.
  const agedBrass = new THREE.MeshStandardMaterial({
    color: 0x8f957e,
    map: T.brassMap,
    bumpMap: T.brassBump,
    bumpScale: 0.32,
    roughnessMap: T.brassRough,
    metalness: 0.78,
    roughness: 1.0,
    envMapIntensity: 0.5,
  });

  // Hammered copper: rosy red-orange, dimpled, mid roughness.
  const copper = new THREE.MeshStandardMaterial({
    color: 0xff9a66,
    map: T.copperMap,
    bumpMap: T.copperBump,
    bumpScale: 0.55,
    roughnessMap: T.copperRough,
    metalness: 0.92,
    roughness: 1.0,
    envMapIntensity: 0.95,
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
    emissiveIntensity: 2.1,
    metalness: 0.1,
    roughness: 0.18,
  });

  // Dimmer variant for large glowing surfaces (bridge window band, portholes)
  // so they read as warm lantern glass instead of blowing out to white.
  const warmGlassDim = new THREE.MeshStandardMaterial({
    color: 0xe8b878,
    emissive: 0xd98a2e,
    emissiveMap: T.windowEmissive,
    emissiveIntensity: 1.05,
    metalness: 0.1,
    roughness: 0.22,
  });

  // Dim, faceted glass for domes: flat shading + low emissive so the brass
  // mullion ribs read as structure instead of a smooth white hotspot.
  const domeGlass = new THREE.MeshStandardMaterial({
    color: 0xf2b264,
    emissive: 0xd98a2e,
    emissiveIntensity: 0.32,
    metalness: 0.1,
    roughness: 0.38,
    flatShading: true,
  });

  const aetherCore = new THREE.MeshStandardMaterial({
    color: 0x1fd0f2,
    emissive: 0x18b8e8,
    emissiveIntensity: 1.7,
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
    warmGlassDim,
    domeGlass,
    aetherCore,
  };
}
