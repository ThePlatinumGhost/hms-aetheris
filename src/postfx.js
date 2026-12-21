/**
 * Phase 6 — Cinematic post-processing.
 * EffectComposer chain: RenderPass -> UnrealBloomPass (gentle glow for
 * portholes, thrusters, beacons & planet rim) -> subtle vignette/contrast
 * grade -> OutputPass (ACES tone mapping + sRGB, handled by the pass).
 * Threshold is kept high so only genuinely hot emissives bloom and the
 * brass/iron detail is never washed out. Renderer info is manually reset
 * per frame so draw-call metrics stay honest across all composer passes.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Gentle cinematic grade: faint vignette + slight contrast lift. Pure
// polynomial math — no pow/sqrt/normalize hazards.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.32 },
    uContrast: { value: 1.05 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uContrast;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      // Contrast around mid-grey, clamped to stay in range.
      c.rgb = clamp((c.rgb - 0.5) * uContrast + 0.5, 0.0, 1.0);
      float d = length(vUv - vec2(0.5)) * 1.5;
      float vig = 1.0 - uVignette * smoothstep(0.55, 1.05, d);
      c.rgb *= vig;
      gl_FragColor = c;
    }
  `,
};

export function createPostFX(renderer, scene, camera) {
  // Accumulate renderer stats across every composer pass in a frame so
  // getMetrics() reports the true scene + post draw calls.
  renderer.info.autoReset = false;

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(1, 1),
    0.38, // strength — restrained so hull detail survives the glow
    0.5,  // radius — tighter falloff, no white halo around the bridge
    0.92  // threshold — only the hottest emissives / thruster cores bloom
  );
  composer.addPass(bloom);

  composer.addPass(new ShaderPass(GradeShader));
  composer.addPass(new OutputPass());

  const w = renderer.domElement.clientWidth || window.innerWidth;
  const h = renderer.domElement.clientHeight || window.innerHeight;
  composer.setSize(w, h);

  return {
    render() {
      renderer.info.reset();
      composer.render();
    },
    resize(width, height) {
      composer.setSize(width, height);
    },
  };
}
