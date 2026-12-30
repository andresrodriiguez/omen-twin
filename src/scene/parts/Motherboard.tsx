import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { selectActiveFrame, useMonitorStore, type MonitorTab, type PartId } from '../../store/useMonitorStore';
import { writeTempToColor } from '../../utils/thermalColor';

export function Motherboard() {
  const [hovered, setHovered] = useState<PartId | null>(null);
  const cpuMat = useRef<THREE.MeshStandardMaterial>(null);
  const gpuMat = useRef<THREE.MeshStandardMaterial>(null);
  const gpuRimMat = useRef<THREE.MeshStandardMaterial>(null);
  const ram0Mat = useRef<THREE.MeshStandardMaterial>(null);
  const ram1Mat = useRef<THREE.MeshStandardMaterial>(null);
  const ssdMat = useRef<THREE.MeshStandardMaterial>(null);
  const vrmMat = useRef<THREE.MeshStandardMaterial>(null);
  const cellRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([null, null, null, null]);

  const tmpColor = useMemo(() => new THREE.Color(), []);

  const bindPart = (part: PartId, tab?: MonitorTab) => ({
    onClick: (e: any) => {
      e.stopPropagation();
      useMonitorStore.getState().focusComponent(part, tab);
    },
    onPointerOver: (e: any) => {
      e.stopPropagation();
      setHovered(part);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      setHovered(null);
      document.body.style.cursor = 'auto';
    },
  });

  useFrame((state, delta) => {
    const store = useMonitorStore.getState();
    const frame = selectActiveFrame(store);
    const mode = store.visualMode;
    const isCalor = mode === 'calor';
    const dt = Math.min(1, delta * 5);

    const cpuT = frame?.cpu.tempC ?? 46;
    const gpuT = frame?.gpu.tempC ?? 40;
    const gpuActive = frame?.gpu.active ?? false;
    const batPct = frame?.battery.pct ?? 50;
    const charging = frame?.battery.charging ?? false;

    if (cpuMat.current) {
      if (isCalor) {
        writeTempToColor(cpuT, tmpColor);
        cpuMat.current.color.lerp(tmpColor, dt);
        cpuMat.current.emissive.lerp(tmpColor, dt);
        cpuMat.current.emissiveIntensity = THREE.MathUtils.lerp(cpuMat.current.emissiveIntensity, 1.35, dt);
      } else {
        cpuMat.current.color.lerp(new THREE.Color('#273244'), dt);
        cpuMat.current.emissive.lerp(new THREE.Color(hovered === 'cpu' ? '#38BDF8' : '#0EA5E9'), dt);
        cpuMat.current.emissiveIntensity = hovered === 'cpu' ? 1.1 : 0.25;
      }
    }

    if (gpuMat.current && gpuRimMat.current) {
      if (isCalor) {
        writeTempToColor(gpuT, tmpColor);
        gpuMat.current.color.lerp(tmpColor, dt);
        gpuMat.current.emissive.lerp(tmpColor, dt);
        gpuMat.current.emissiveIntensity = THREE.MathUtils.lerp(gpuMat.current.emissiveIntensity, 1.25, dt);
        gpuRimMat.current.emissive.lerp(tmpColor, dt);
        gpuRimMat.current.emissiveIntensity = 1.4;
      } else {
        gpuMat.current.color.lerp(new THREE.Color('#1E2A38'), dt);
        const targetEm = gpuActive ? '#10B981' : hovered === 'gpu' ? '#38BDF8' : '#1E3A5F';
        gpuMat.current.emissive.lerp(new THREE.Color(targetEm), dt);
        gpuMat.current.emissiveIntensity = gpuActive ? 0.65 + Math.sin(state.clock.elapsedTime * 3) * 0.25 : hovered === 'gpu' ? 0.9 : 0.12;
        gpuRimMat.current.emissive.lerp(new THREE.Color(gpuActive ? '#34D399' : '#38BDF8'), dt);
        gpuRimMat.current.emissiveIntensity = gpuActive ? 1.3 : 0.25;
      }
    }

    const ramTemp = frame ? 34 + frame.ram.pct * 0.22 : 42;
    [ram0Mat.current, ram1Mat.current].forEach((m) => {
      if (!m) return;
      if (isCalor) {
        writeTempToColor(ramTemp, tmpColor);
        m.color.lerp(tmpColor, dt);
        m.emissive.lerp(tmpColor, dt);
        m.emissiveIntensity = 0.72;
      } else {
        m.color.lerp(new THREE.Color('#172133'), dt);
        m.emissive.lerp(new THREE.Color(hovered === 'ram' ? '#A855F7' : '#38BDF8'), dt);
        m.emissiveIntensity = hovered === 'ram' ? 0.9 : 0.16;
      }
    });

    if (ssdMat.current) {
      const ssdTemp = frame?.storage.tempC ?? (frame ? 35 + frame.storage.activePct * 0.2 : 38);
      if (isCalor) {
        writeTempToColor(ssdTemp, tmpColor);
        ssdMat.current.emissive.lerp(tmpColor, dt);
        ssdMat.current.emissiveIntensity = 0.65;
      } else {
        ssdMat.current.emissive.lerp(new THREE.Color(hovered === 'ssd' ? '#F59E0B' : '#0EA5E9'), dt);
        ssdMat.current.emissiveIntensity = hovered === 'ssd' ? 0.85 : 0.12;
      }
    }

    if (vrmMat.current) {
      if (isCalor) {
        writeTempToColor(Math.max(cpuT, gpuT) - 4, tmpColor);
        vrmMat.current.emissive.lerp(tmpColor, dt);
        vrmMat.current.emissiveIntensity = 0.85;
      } else {
        vrmMat.current.emissiveIntensity = 0.02;
      }
    }

    // 4 physical battery charge cells
    for (let i = 0; i < 4; i++) {
      const cm = cellRefs.current[i];
      if (!cm) continue;
      const threshold = (i + 1) * 25;
      const filled = batPct >= threshold - 12;
      const low = batPct <= 18;
      const pulse = charging && filled ? 0.75 + Math.sin(state.clock.elapsedTime * 3.5 - i * 0.6) * 0.35 : 0.82;
      if (isCalor) {
        writeTempToColor(30, tmpColor);
        cm.emissive.lerp(tmpColor, dt);
        cm.emissiveIntensity = 0.45;
      } else if (filled) {
        cm.emissive.lerp(new THREE.Color(low ? '#F43F5E' : charging ? '#38BDF8' : '#10B981'), dt);
        cm.emissiveIntensity = pulse * (hovered === 'battery' ? 1.3 : 0.85);
      } else {
        cm.emissive.lerp(new THREE.Color('#0F172A'), dt);
        cm.emissiveIntensity = 0.05;
      }
    }
  });

  return (
    <group position={[0, 0.015, 0]}>
      {/* HP 8A41 dark matte PCB */}
      <mesh position={[0, 0, -0.22]} receiveShadow>
        <boxGeometry args={[3.28, 0.026, 1.54]} />
        <meshStandardMaterial color="#0A1419" metalness={0.35} roughness={0.62} />
      </mesh>

      {/* AMD Ryzen 7 6800H Die & Package (left-center) */}
      <group position={[-0.45, 0.024, -0.34]} {...bindPart('cpu', 'cpu')}>
        <RoundedBox args={[0.48, 0.022, 0.48]} radius={0.012} smoothness={2}>
          <meshStandardMaterial color="#14322B" metalness={0.5} roughness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0.018, 0]}>
          <boxGeometry args={[0.28, 0.018, 0.2]} />
          <meshStandardMaterial
            ref={cpuMat}
            color="#334155"
            metalness={0.92}
            roughness={0.18}
            emissive="#0EA5E9"
            emissiveIntensity={0.25}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* NVIDIA GeForce RTX 3050 Ti GPU Die + 4 GDDR6 Chips (right-center) */}
      <group position={[0.45, 0.024, -0.34]} {...bindPart('gpu', 'gpu')}>
        <RoundedBox args={[0.56, 0.022, 0.56]} radius={0.012} smoothness={2}>
          <meshStandardMaterial color="#13252C" metalness={0.5} roughness={0.42} />
        </RoundedBox>
        {/* Active Optimus ring */}
        <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.22, 0.25, 32]} />
          <meshStandardMaterial
            ref={gpuRimMat}
            color="#10B981"
            emissive="#34D399"
            emissiveIntensity={0.3}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[0.26, 0.02, 0.26]} />
          <meshStandardMaterial
            ref={gpuMat}
            color="#1E293B"
            metalness={0.92}
            roughness={0.18}
            emissive="#10B981"
            emissiveIntensity={0.2}
            toneMapped={false}
          />
        </mesh>
        {/* 4 surrounding GDDR6 VRAM chips */}
        {[
          [-0.21, 0.14],
          [-0.21, -0.14],
          [0.21, 0.14],
          [0.21, -0.14],
        ].map(([x, z], idx) => (
          <mesh key={idx} position={[x, 0.018, z]}>
            <boxGeometry args={[0.09, 0.014, 0.12]} />
            <meshStandardMaterial color="#0E131D" metalness={0.6} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* VRM Chokes bank */}
      <group position={[0, 0.025, -0.68]}>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} position={[-0.7 + i * 0.2, 0, 0]}>
            <boxGeometry args={[0.09, 0.032, 0.09]} />
            <meshStandardMaterial
              ref={i === 3 ? vrmMat : undefined}
              color="#262C38"
              metalness={0.7}
              roughness={0.38}
              emissive="#F97316"
              emissiveIntensity={0.02}
            />
          </mesh>
        ))}
      </group>

      {/* 2 x Samsung DDR5-4800 8GB SO-DIMMs */}
      <group position={[-0.45, 0.034, 0.2]} {...bindPart('ram', 'cpu')}>
        <RoundedBox args={[0.88, 0.024, 0.24]} radius={0.01} smoothness={2}>
          <meshStandardMaterial
            ref={ram0Mat}
            color="#172133"
            metalness={0.5}
            roughness={0.38}
            emissive="#38BDF8"
            emissiveIntensity={0.16}
            toneMapped={false}
          />
        </RoundedBox>
        {Array.from({ length: 4 }).map((_, i) => (
          <mesh key={i} position={[-0.28 + i * 0.19, 0.015, 0]}>
            <boxGeometry args={[0.12, 0.008, 0.14]} />
            <meshStandardMaterial color="#0A0E15" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
      </group>

      <group position={[0.48, 0.034, 0.2]} {...bindPart('ram', 'cpu')}>
        <RoundedBox args={[0.88, 0.024, 0.24]} radius={0.01} smoothness={2}>
          <meshStandardMaterial
            ref={ram1Mat}
            color="#172133"
            metalness={0.5}
            roughness={0.38}
            emissive="#38BDF8"
            emissiveIntensity={0.16}
            toneMapped={false}
          />
        </RoundedBox>
        {Array.from({ length: 4 }).map((_, i) => (
          <mesh key={i} position={[-0.28 + i * 0.19, 0.015, 0]}>
            <boxGeometry args={[0.12, 0.008, 0.14]} />
            <meshStandardMaterial color="#0A0E15" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* WD PC SN810 512GB NVMe M.2 SSD */}
      <group position={[1.18, 0.03, 0.22]} {...bindPart('ssd', 'thermal')}>
        <RoundedBox args={[0.32, 0.018, 0.84]} radius={0.008} smoothness={2}>
          <meshStandardMaterial
            ref={ssdMat}
            color="#1B2232"
            metalness={0.6}
            roughness={0.32}
            emissive="#0EA5E9"
            emissiveIntensity={0.12}
            toneMapped={false}
          />
        </RoundedBox>
        <mesh position={[0, 0.012, 0]}>
          <boxGeometry args={[0.26, 0.004, 0.56]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.3} roughness={0.55} />
        </mesh>
      </group>

      {/* MediaTek Wi-Fi 6E card */}
      <mesh position={[-1.22, 0.026, 0.22]}>
        <boxGeometry args={[0.28, 0.016, 0.34]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* 73 Wh Lithium-Polymer Battery Pack across front bay */}
      <group position={[0, 0.03, 0.84]} {...bindPart('battery', 'thermal')}>
        <RoundedBox args={[3.26, 0.055, 0.58]} radius={0.02} smoothness={2} castShadow>
          <meshStandardMaterial color="#0C1018" metalness={0.35} roughness={0.55} />
        </RoundedBox>
        {/* 4 physical glowing charge-segment cells */}
        {[0, 1, 2, 3].map((idx) => (
          <mesh key={idx} position={[-1.16 + idx * 0.77, 0.03, 0]}>
            <boxGeometry args={[0.68, 0.008, 0.42]} />
            <meshStandardMaterial
              ref={(el) => {
                cellRefs.current[idx] = el;
              }}
              color="#0F172A"
              emissive="#10B981"
              emissiveIntensity={0.75}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
