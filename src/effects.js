/**
 * Manages ship animations, thruster pulses, rotating clockwork, and particle FX.
 */
export function createEffects(scene, shipData) {
  const { group: ship, animated } = shipData;

  return {
    update(dt, elapsed) {
      // Gentle majestic cruise bob & roll
      ship.position.y = Math.sin(elapsed * 0.65) * 0.16;
      ship.rotation.z = Math.sin(elapsed * 0.4) * 0.035;

      // Rotate clockwork gears
      for (const g of animated.gears) {
        g.mesh.rotation[g.axis] += dt * g.speed;
      }

      // Subtle engine energy pulse
      const pulse = 1.0 + Math.sin(elapsed * 8.0) * 0.08;
      for (const t of animated.thrusters) {
        t.scale.z = 1.75 * pulse;
      }
    },
  };
}
