import * as THREE from 'three';

/**
 * Shared PBR material library for the Steampunk spaceship.
 * Upgrade these with procedural CanvasTextures (albedo, bump, roughness, emissive)
 * in Phase 3 for riveted armor, brushed brass, patina, and Victorian paned glass.
 */
export function createMaterials() {
  const hullIron = new THREE.MeshStandardMaterial({
    color: 0x2c313b,
    metalness: 0.78,
    roughness: 0.48,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xc89b45,
    metalness: 0.88,
    roughness: 0.28,
  });

  const agedBrass = new THREE.MeshStandardMaterial({
    color: 0x8f6b2c,
    metalness: 0.82,
    roughness: 0.42,
  });

  const copper = new THREE.MeshStandardMaterial({
    color: 0xb8633a,
    metalness: 0.86,
    roughness: 0.32,
  });

  const mahogany = new THREE.MeshStandardMaterial({
    color: 0x4a2818,
    metalness: 0.12,
    roughness: 0.55,
  });

  const warmGlass = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: 0xff9b38,
    emissiveIntensity: 1.8,
    metalness: 0.1,
    roughness: 0.15,
  });

  const aetherCore = new THREE.MeshStandardMaterial({
    color: 0x8bf4ff,
    emissive: 0x2fd8ff,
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
    aetherCore,
  };
}
