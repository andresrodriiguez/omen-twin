import { useEffect, useRef, type ComponentRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useMonitorStore, type PartId } from '../store/useMonitorStore';

const PRESETS: Record<PartId, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [3.2, 2.3, 3.85], target: [0, 0.28, 0] },
  cpu: { pos: [-1.15, 1.85, 1.25], target: [-0.45, -0.15, -0.15] },
  gpu: { pos: [1.35, 1.8, 1.2], target: [0.45, -0.15, -0.15] },
  ram: { pos: [0.0, 1.65, 1.65], target: [0.0, -0.2, 0.45] },
  ssd: { pos: [2.1, 1.45, 1.2], target: [1.15, -0.2, 0.45] },
  fans: { pos: [0.15, 2.15, -2.55], target: [0, -0.15, -0.3] },
  battery: { pos: [0.3, 1.45, 2.5], target: [0, -0.22, 1.0] },
  screen: { pos: [0.15, 1.05, 3.1], target: [0, 0.72, -0.5] },
  controls: { pos: [2.5, 1.7, 3.25], target: [0, 0.45, -0.15] },
};

export function CameraRig() {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera } = useThree();
  const isTransitioningRef = useRef(true);
  const goalPosRef = useRef(new THREE.Vector3(...PRESETS.overview.pos));
  const goalTargetRef = useRef(new THREE.Vector3(...PRESETS.overview.target));
  const gyroRef = useRef({ beta: 0, gamma: 0 });

  const focusedPart = useMonitorStore((s) => s.focusedPart);
  const cameraResetNonce = useMonitorStore((s) => s.cameraResetNonce);
  const gyroEnabled = useMonitorStore((s) => s.gyroEnabled);

  useEffect(() => {
    const preset = PRESETS[focusedPart] ?? PRESETS.overview;
    goalPosRef.current.set(...preset.pos);
    goalTargetRef.current.set(...preset.target);
    isTransitioningRef.current = true;
  }, [focusedPart, cameraResetNonce]);

  useEffect(() => {
    if (!gyroEnabled) {
      gyroRef.current = { beta: 0, gamma: 0 };
      return;
    }
    const handler = (ev: DeviceOrientationEvent) => {
      const b = (ev.beta ?? 45) - 45;
      const g = ev.gamma ?? 0;
      gyroRef.current = {
        beta: THREE.MathUtils.clamp(b / 50, -0.45, 0.45),
        gamma: THREE.MathUtils.clamp(g / 50, -0.55, 0.55),
      };
    };
    window.addEventListener('deviceorientation', handler);
    return () => window.removeEventListener('deviceorientation', handler);
  }, [gyroEnabled]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const dt = Math.min(1, delta * 4.2);

    if (isTransitioningRef.current) {
      const targetPos = goalPosRef.current.clone();
      if (gyroEnabled) {
        targetPos.x += gyroRef.current.gamma * 0.65;
        targetPos.y += gyroRef.current.beta * 0.35;
      }
      camera.position.lerp(targetPos, dt);
      controls.target.lerp(goalTargetRef.current, dt);
      controls.update();

      if (
        camera.position.distanceTo(targetPos) < 0.03 &&
        controls.target.distanceTo(goalTargetRef.current) < 0.02
      ) {
        isTransitioningRef.current = false;
      }
    } else if (gyroEnabled) {
      controls.setAzimuthalAngle(controls.getAzimuthalAngle() + gyroRef.current.gamma * delta * 0.25);
      controls.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={1.65}
      maxDistance={7.6}
      maxPolarAngle={Math.PI * 0.62}
      onStart={() => {
        isTransitioningRef.current = false;
      }}
    />
  );
}
