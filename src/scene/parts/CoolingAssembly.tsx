import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { selectActiveFrame, useMonitorStore } from '../../store/useMonitorStore';
import { writeTempToColor } from '../../utils/thermalColor';

function FanRotor({ position, index }: { position: [number, number, number]; index: number }) {
  const rotorRef = useRef<THREE.Group>(null);
  const ringMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((_, delta) => {
    const store = useMonitorStore.getState();
    const frame = selectActiveFrame(store);
    const fanPct = frame?.fans[index]?.pct ?? 28;
    const speed = 1.6 + (fanPct / 100) * 14.0;
    if (rotorRef.current) {
      rotorRef.current.rotation.y += delta * speed * (index === 0 ? 1 : -1);
    }
    if (ringMatRef.current) {
      const mode = store.visualMode;
      const targetColor =
        mode === 'calor' ? '#EC4899' : mode === 'rayosx' ? '#22D3EE' : '#38BDF8';
      ringMatRef.current.emissive.lerp(new THREE.Color(targetColor), Math.min(1, delta * 5));
      ringMatRef.current.emissiveIntensity = mode === 'rayosx' ? 1.25 : mode === 'calor' ? 0.75 : 0.3;
    }
  });

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        useMonitorStore.getState().focusComponent('fans', 'thermal');
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Fan housing shroud */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.31, 0.37, 32]} />
        <meshStandardMaterial
          ref={ringMatRef}
          color="#1E293B"
          metalness={0.85}
          roughness={0.28}
          emissive="#38BDF8"
          emissiveIntensity={0.3}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, -0.025, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.04, 32, 1, true]} />
        <meshStandardMaterial color="#101521" metalness={0.75} roughness={0.38} side={THREE.DoubleSide} />
      </mesh>

      {/* Spinning multi-blade OMEN Tempest rotor */}
      <group ref={rotorRef} position={[0, -0.012, 0]}>
        <mesh>
          <cylinderGeometry args={[0.105, 0.105, 0.032, 24]} />
          <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.25} />
        </mesh>
        {Array.from({ length: 11 }).map((_, b) => {
          const angle = (b / 11) * Math.PI * 2;
          return (
            <group key={b} rotation={[0, angle, 0]}>
              <mesh position={[0.2, 0, 0]} rotation={[0.42, 0.12, 0]}>
                <boxGeometry args={[0.21, 0.008, 0.055]} />
                <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

export function CoolingAssembly() {
  const pipeMat0 = useRef<THREE.MeshStandardMaterial>(null);
  const pipeMat1 = useRef<THREE.MeshStandardMaterial>(null);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const pipeGeo0 = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.12, 0.075, -0.94),
      new THREE.Vector3(-0.78, 0.085, -0.58),
      new THREE.Vector3(-0.45, 0.085, -0.34),
      new THREE.Vector3(0.0, 0.085, -0.34),
      new THREE.Vector3(0.45, 0.085, -0.34),
      new THREE.Vector3(0.84, 0.085, -0.6),
      new THREE.Vector3(1.12, 0.075, -0.94),
    ]);
    return new THREE.TubeGeometry(curve, 64, 0.032, 12, false);
  }, []);

  const pipeGeo1 = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.18, 0.075, -0.86),
      new THREE.Vector3(-0.8, 0.085, -0.45),
      new THREE.Vector3(-0.45, 0.085, -0.44),
      new THREE.Vector3(0.0, 0.085, -0.48),
      new THREE.Vector3(0.45, 0.085, -0.44),
      new THREE.Vector3(0.82, 0.085, -0.46),
      new THREE.Vector3(1.18, 0.075, -0.86),
    ]);
    return new THREE.TubeGeometry(curve, 64, 0.026, 12, false);
  }, []);

  useFrame((_, delta) => {
    const store = useMonitorStore.getState();
    const frame = selectActiveFrame(store);
    const isCalor = store.visualMode === 'calor';
    const dt = Math.min(1, delta * 5);
    const peakT = Math.max(frame?.cpu.tempC ?? 46, frame?.gpu.tempC ?? 40);

    [pipeMat0.current, pipeMat1.current].forEach((m) => {
      if (!m) return;
      if (isCalor) {
        writeTempToColor(peakT - 3, tmpColor);
        m.color.lerp(tmpColor, dt);
        m.emissive.lerp(tmpColor, dt);
        m.emissiveIntensity = 1.05;
      } else {
        m.color.lerp(new THREE.Color('#B86B43'), dt);
        m.emissive.lerp(new THREE.Color('#000000'), dt);
        m.emissiveIntensity = 0;
      }
    });
  });

  return (
    <group>
      {/* Dual copper heatpipes */}
      <mesh geometry={pipeGeo0} castShadow>
        <meshStandardMaterial ref={pipeMat0} color="#B86B43" metalness={0.92} roughness={0.22} toneMapped={false} />
      </mesh>
      <mesh geometry={pipeGeo1} castShadow>
        <meshStandardMaterial ref={pipeMat1} color="#B86B43" metalness={0.92} roughness={0.22} toneMapped={false} />
      </mesh>

      {/* Copper coldplates over CPU & GPU */}
      <mesh position={[-0.45, 0.075, -0.34]}>
        <boxGeometry args={[0.38, 0.022, 0.34]} />
        <meshStandardMaterial color="#181D27" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0.45, 0.075, -0.34]}>
        <boxGeometry args={[0.42, 0.022, 0.42]} />
        <meshStandardMaterial color="#181D27" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* Dual OMEN Tempest Cooling Fans */}
      <FanRotor position={[-1.18, 0.08, -0.58]} index={0} />
      <FanRotor position={[1.18, 0.08, -0.58]} index={1} />
    </group>
  );
}
