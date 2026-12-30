import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { selectActiveFrame, useMonitorStore } from '../../store/useMonitorStore';

const PARTICLE_COUNT = 180;

interface AirflowItem {
  side: -1 | 1;
  phase: number;
  speed: number;
  spreadX: number;
  spreadY: number;
}

export function AirflowParticles() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const coolColor = useMemo(() => new THREE.Color('#22D3EE'), []);
  const warmColor = useMemo(() => new THREE.Color('#FB7185'), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const particles = useMemo<AirflowItem[]>(() => {
    return Array.from({ length: PARTICLE_COUNT }).map((_, i) => ({
      side: i % 2 === 0 ? -1 : 1,
      phase: Math.random(),
      speed: 0.35 + Math.random() * 0.45,
      spreadX: (Math.random() - 0.5) * 0.42,
      spreadY: (Math.random() - 0.5) * 0.14,
    }));
  }, []);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const store = useMonitorStore.getState();
    const visible = store.visualMode === 'rayosx' || (store.visualMode === 'explosion' && store.explodeAmount > 0.35);
    mesh.visible = visible;
    if (!visible) return;

    const frame = selectActiveFrame(store);
    const fanAvg = frame
      ? ((frame.fans[0]?.pct ?? 25) + (frame.fans[1]?.pct ?? 25)) / 200
      : 0.25;
    const flowScale = 0.7 + fanAvg * 1.9;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i];
      p.phase = (p.phase + delta * p.speed * flowScale) % 1;
      const t = p.phase;
      const fanX = p.side * 1.18;

      let x = fanX + p.spreadX;
      let y = 0.08 + p.spreadY;
      let z = -0.58;

      if (t < 0.35) {
        // Intake rising through bottom vent into fan center
        const k = t / 0.35;
        y = -0.42 + k * 0.5;
        z = -0.58 + (1 - k) * 0.22;
        x = fanX + p.spreadX * (1 - k * 0.5);
      } else if (t < 0.62) {
        // Swirling outward through spinning Tempest blades
        const k = (t - 0.35) / 0.27;
        const ang = k * Math.PI * 1.7 * p.side + i * 0.3;
        const r = 0.12 + k * 0.26;
        x = fanX + Math.cos(ang) * r;
        z = -0.58 + Math.sin(ang) * r;
        y = 0.08 + p.spreadY * 0.4;
      } else {
        // Heated air exhausting straight out rear thermal vents
        const k = (t - 0.62) / 0.38;
        x = fanX + p.spreadX * 0.9;
        z = -0.78 - k * 1.35;
        y = 0.08 + k * 0.22 + p.spreadY;
      }

      dummy.position.set(x, y, z);
      dummy.scale.set(0.024, 0.024, 0.095 + kScale(t) * 0.08);
      dummy.rotation.set(0, p.side * 0.06, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      tmpColor.lerpColors(coolColor, warmColor, Math.max(0, (t - 0.25) / 0.75));
      mesh.setColorAt(i, tmpColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, PARTICLE_COUNT]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial
        toneMapped={false}
        transparent
        opacity={0.78}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

function kScale(t: number): number {
  return Math.sin(t * Math.PI);
}
