import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { selectActiveFrame, useMonitorStore } from '../../store/useMonitorStore';
import { writeTempToColor } from '../../utils/thermalColor';

interface KeyLayoutItem {
  x: number;
  z: number;
  w: number;
  d: number;
  zone: number; // 0..3 left-to-right 4-zone RGB
}

function buildKeyLayout(): KeyLayoutItem[] {
  const keys: KeyLayoutItem[] = [];
  const startX = -1.48;
  const rows = [
    { z: -0.50, count: 16, d: 0.11 }, // Fn row
    { z: -0.34, count: 15, d: 0.14 }, // Numbers
    { z: -0.17, count: 15, d: 0.14 }, // QWERTY
    { z: 0.00, count: 14, d: 0.14 }, // ASDF
    { z: 0.17, count: 13, d: 0.14 }, // ZXCV
  ];
  const totalW = 2.96;

  for (const row of rows) {
    const step = totalW / row.count;
    for (let i = 0; i < row.count; i++) {
      const x = startX + step * (i + 0.5);
      const zone = Math.min(3, Math.floor(((x - startX) / totalW) * 4));
      keys.push({ x, z: row.z, w: step * 0.78, d: row.d, zone });
    }
  }
  // Bottom row + spacebar
  const bottom = [
    { x: -1.38, w: 0.18, zone: 0 },
    { x: -1.16, w: 0.18, zone: 0 },
    { x: -0.94, w: 0.18, zone: 0 },
    { x: -0.71, w: 0.19, zone: 1 },
    { x: -0.05, w: 0.98, zone: 1 }, // Spacebar
    { x: 0.61, w: 0.19, zone: 2 },
    { x: 0.84, w: 0.19, zone: 2 },
    { x: 1.07, w: 0.18, zone: 3 },
    { x: 1.29, w: 0.18, zone: 3 },
  ];
  for (const b of bottom) keys.push({ ...b, z: 0.34, d: 0.14 });
  return keys;
}

const ZONE_PALETTES = {
  spectrum: ['#38BDF8', '#818CF8', '#C084FC', '#EC4899'],
  cyber: ['#06B6D4', '#22D3EE', '#3B82F6', '#60A5FA'],
  crimson: ['#EF4444', '#F43F5E', '#EC4899', '#F97316'],
  thermal: ['#22D3EE', '#A855F7', '#EC4899', '#F97316'],
};

export function KeyboardDeck() {
  const keys = useMemo(() => buildKeyLayout(), []);
  const deckMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const keyMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const instRef = useRef<THREE.InstancedMesh>(null);
  const zoneRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([null, null, null, null]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorTmp = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const mesh = instRef.current;
    if (!mesh) return;
    keys.forEach((k, i) => {
      dummy.position.set(k.x, 0.04, k.z);
      dummy.scale.set(k.w, 0.025, k.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [keys, dummy]);

  useFrame((state, delta) => {
    const store = useMonitorStore.getState();
    const frame = selectActiveFrame(store);
    const mode = store.visualMode;
    const isSeeThrough = mode === 'rayosx' || mode === 'calor';
    const dt = Math.min(1, delta * 5);

    if (deckMatRef.current) {
      const targetOp = isSeeThrough ? 0.16 : 0.96;
      deckMatRef.current.opacity = THREE.MathUtils.lerp(deckMatRef.current.opacity, targetOp, dt);
      deckMatRef.current.transparent = deckMatRef.current.opacity < 0.98;
      deckMatRef.current.depthWrite = deckMatRef.current.opacity > 0.5;
    }

    if (keyMatRef.current) {
      const targetOp = isSeeThrough ? 0.14 : 1.0;
      keyMatRef.current.opacity = THREE.MathUtils.lerp(keyMatRef.current.opacity, targetOp, dt);
      keyMatRef.current.transparent = keyMatRef.current.opacity < 0.98;
      keyMatRef.current.depthWrite = keyMatRef.current.opacity > 0.5;
    }

    const pal = store.customRgbZones;
    const cpuTemp = frame?.cpu.tempC ?? 46;
    const gpuTemp = frame?.gpu.tempC ?? 40;
    const loadBoost = frame ? frame.cpu.totalPct / 100 : 0.1;
    const t = state.clock.elapsedTime;
    const glowFactor = mode === 'luces' ? 1.65 : mode === 'explosion' ? 1.25 : 0.3;

    for (let z = 0; z < 4; z++) {
      const mat = zoneRefs.current[z];
      if (!mat) continue;
      if (store.rgbPreset === 'thermal') {
        const zoneTemp = z < 2 ? cpuTemp - (1 - z) * 4 : gpuTemp - (z - 2) * 4;
        writeTempToColor(zoneTemp, colorTmp);
      } else {
        colorTmp.set(pal[z]);
      }
      const wave = 0.78 + Math.sin(t * (2.0 + loadBoost * 3.0) - z * 0.9) * 0.22;
      mat.emissive.lerp(colorTmp, dt);
      mat.color.lerp(colorTmp, dt);
      mat.emissiveIntensity = glowFactor * wave * (0.9 + loadBoost * 0.45);
      mat.opacity = isSeeThrough ? 0.22 : 0.95;
    }
  });

  return (
    <group position={[0, 0.1, 0]}>
      {/* Main palm rest & top aluminum plate */}
      <RoundedBox args={[3.58, 0.052, 2.42]} radius={0.025} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial
          ref={deckMatRef}
          color="#131722"
          metalness={0.68}
          roughness={0.38}
        />
      </RoundedBox>

      {/* Top speaker / intake vent strip above keyboard */}
      <mesh position={[0, 0.028, -0.84]}>
        <boxGeometry args={[2.96, 0.01, 0.24]} />
        <meshStandardMaterial color="#090B11" metalness={0.7} roughness={0.5} transparent opacity={0.8} />
      </mesh>

      {/* 4-Zone RGB backlight strips tucked under keys */}
      {[0, 1, 2, 3].map((zone) => (
        <mesh key={zone} position={[-1.12 + zone * 0.745, 0.029, -0.09]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.72, 0.96]} />
          <meshStandardMaterial
            ref={(el) => {
              zoneRefs.current[zone] = el;
            }}
            color="#0B0D14"
            emissive="#38BDF8"
            emissiveIntensity={1.1}
            transparent
            opacity={0.85}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Instanced sculpted keycaps */}
      <instancedMesh ref={instRef} args={[undefined, undefined, keys.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          ref={keyMatRef}
          color="#0D1119"
          metalness={0.3}
          roughness={0.44}
        />
      </instancedMesh>

      {/* Matte glass trackpad */}
      <RoundedBox args={[1.08, 0.012, 0.62]} radius={0.01} smoothness={2} position={[-0.12, 0.03, 0.84]}>
        <meshStandardMaterial color="#181D2B" metalness={0.55} roughness={0.22} transparent opacity={0.85} />
      </RoundedBox>
    </group>
  );
}
