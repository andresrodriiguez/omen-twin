import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useMonitorStore } from '../store/useMonitorStore';
import { BaseChassis } from './parts/BaseChassis';
import { Motherboard } from './parts/Motherboard';
import { CoolingAssembly } from './parts/CoolingAssembly';
import { KeyboardDeck } from './parts/KeyboardDeck';
import { DisplayLid } from './parts/DisplayLid';
import { AirflowParticles } from './parts/AirflowParticles';
import { ThermalBadges } from './parts/ThermalBadges';

export function OmenLaptopModel() {
  const rootRef = useRef<THREE.Group>(null);
  const bottomRef = useRef<THREE.Group>(null);
  const coolingRef = useRef<THREE.Group>(null);
  const keyboardRef = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const { explodeAmount, visualMode } = useMonitorStore.getState();
    const dt = Math.min(1, delta * 5.2);

    // Subtle floating breath motion for showcase polish
    if (rootRef.current) {
      rootRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.9) * 0.03;
    }

    if (bottomRef.current) {
      bottomRef.current.position.y = THREE.MathUtils.lerp(bottomRef.current.position.y, -0.52 * explodeAmount, dt);
    }
    if (coolingRef.current) {
      const targetCooling = visualMode === 'explosion' ? 0.42 * explodeAmount : 0;
      coolingRef.current.position.y = THREE.MathUtils.lerp(coolingRef.current.position.y, targetCooling, dt);
    }
    if (keyboardRef.current) {
      const targetKb = visualMode === 'explosion' ? 0.88 * explodeAmount : 0;
      keyboardRef.current.position.y = THREE.MathUtils.lerp(keyboardRef.current.position.y, targetKb, dt);
    }
    if (lidRef.current) {
      const targetLid = visualMode === 'explosion' ? 1.15 * explodeAmount : 0;
      lidRef.current.position.y = THREE.MathUtils.lerp(lidRef.current.position.y, targetLid, dt);
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.35, 0.25]}>
      {/* Layer 1: Bottom Aluminum Chassis */}
      <group ref={bottomRef}>
        <BaseChassis />
      </group>

      {/* Layer 2: HP 8A41 Motherboard + Interactive Internals */}
      <Motherboard />

      {/* Layer 3: Copper Heatpipes & Dual OMEN Tempest Fans */}
      <group ref={coolingRef}>
        <CoolingAssembly />
      </group>

      {/* Layer 4: 4-Zone RGB Keyboard Deck */}
      <group ref={keyboardRef}>
        <KeyboardDeck />
      </group>

      {/* Layer 5: 16.1" Display Lid with Live Canvas HUD / Desktop Preview */}
      <group ref={lidRef}>
        <DisplayLid />
      </group>

      {/* Airflow Streamlines (Rayos X / Explosión) */}
      <AirflowParticles />

      {/* Interactive Obsidian Pill Temperature Badges */}
      <ThermalBadges />
    </group>
  );
}
