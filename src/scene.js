import * as THREE from 'three';
import { createMaterials } from './materials.js';
import { createLighting } from './lighting.js';
import { createEnvironment } from './environment.js';
import { createShip } from './ship.js';
import { createExpansion } from './shipExpansion.js';
import { createEngineBay } from './engineBay.js';
import { createSpire } from './spire.js';
import { createEscort } from './escort.js';
import { createDorsalSpine } from './dorsalSpine.js';
import { createKeelGondola } from './keelGondola.js';
import { createEffects } from './effects.js';
import { createPostFX } from './postfx.js';

export function buildScene(renderer, camera) {
  const scene = new THREE.Scene();

  const materials = createMaterials();
  const lighting = createLighting(scene, renderer);
  const environment = createEnvironment(scene);
  const shipData = createShip(materials);
  scene.add(shipData.group);
  const expansion = createExpansion(materials, shipData.group);
  const spire = createSpire(materials, shipData.group);
  const escort = createEscort(materials, shipData.group);
  const dorsalSpine = createDorsalSpine(materials, shipData.group);
  const keelGondola = createKeelGondola(materials, shipData.group);
  createEngineBay(materials, shipData);

  const effects = createEffects(scene, shipData);
  const postfx = createPostFX(renderer, scene, camera);

  return {
    scene,
    shipGroup: shipData.group,
    lighting,
    postfx,
    update(dt, elapsed) {
      environment.update(dt, elapsed);
      effects.update(dt, elapsed);
      expansion.update(dt, elapsed);
      spire.update(dt, elapsed);
      escort.update(dt, elapsed);
      dorsalSpine.update(dt, elapsed);
      keelGondola.update(dt, elapsed);
    },
  };
}
