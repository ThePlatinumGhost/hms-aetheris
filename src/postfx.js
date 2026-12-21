/**
 * Post-processing wrapper.
 * Starts as a clean pass-through to renderer.render(scene, camera) and can be
 * upgraded in Phase 6 to EffectComposer + UnrealBloomPass (remember to guard
 * against NaN blowout and handle resize cleanly).
 */
export function createPostFX(renderer, scene, camera) {
  return {
    render() {
      renderer.render(scene, camera);
    },
    resize(_width, _height) {
      // Hook for composer.setSize(width, height)
    },
  };
}
