import * as THREE from 'three';

/**
 * Creates the deep space backdrop (starfield + future procedural nebula & planet).
 */
export function createEnvironment(scene) {
  scene.background = new THREE.Color(0x04060d);

  const envGroup = new THREE.Group();
  envGroup.name = 'SpaceEnvironment';

  // Deterministic pseudo-random starfield
  const starCount = 1600;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xcce4ff),
    new THREE.Color(0xffe6bf),
    new THREE.Color(0xffc9a6),
  ];

  for (let i = 0; i < starCount; i++) {
    const r = 90 + rand() * 140;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const col = palette[Math.floor(rand() * palette.length)];
    const brightness = 0.55 + rand() * 0.45;
    colors[i * 3] = col.r * brightness;
    colors[i * 3 + 1] = col.g * brightness;
    colors[i * 3 + 2] = col.b * brightness;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 0.55,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: true,
    depthWrite: false,
  });

  const stars = new THREE.Points(starGeo, starMat);
  envGroup.add(stars);
  scene.add(envGroup);

  return {
    group: envGroup,
    update(dt) {
      stars.rotation.y += dt * 0.004;
    },
  };
}
