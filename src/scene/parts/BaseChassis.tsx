import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useMonitorStore } from '../../store/useMonitorStore';

export function BaseChassis() {
  const bottomShellRef = useRef<THREE.MeshStandardMaterial>(null);
  const deckRimRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((_, delta) => {
    const mode = useMonitorStore.getState().visualMode;
    const isSeeThrough = mode === 'rayosx' || mode === 'calor';
    if (bottomShellRef.current) {
      const targetOpacity = isSeeThrough ? 0.24 : 1.0;
      bottomShellRef.current.opacity = THREE.MathUtils.lerp(
        bottomShellRef.current.opacity,
        targetOpacity,
        Math.min(1, delta * 6),
      );
      bottomShellRef.current.transparent = bottomShellRef.current.opacity < 0.99;
      bottomShellRef.current.depthWrite = bottomShellRef.current.opacity > 0.6;
    }
    if (deckRimRef.current) {
      const targetColor =
        mode === 'rayosx' ? '#22D3EE' : mode === 'calor' ? '#EC4899' : '#38BDF8';
      deckRimRef.current.emissive.lerp(new THREE.Color(targetColor), Math.min(1, delta * 5));
      deckRimRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        deckRimRef.current.emissiveIntensity,
        mode === 'rayosx' ? 0.9 : mode === 'calor' ? 0.6 : 0.12,
        Math.min(1, delta * 5),
      );
    }
  });

  return (
    <group>
      {/* Main beveled bottom aluminum pan */}
      <RoundedBox args={[3.6, 0.14, 2.45]} radius={0.05} smoothness={4} position={[0, -0.07, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          ref={bottomShellRef}
          color="#11141E"
          metalness={0.72}
          roughness={0.34}
        />
      </RoundedBox>

      {/* Rubber anti-slip feet */}
      <mesh position={[0, -0.15, -0.92]} receiveShadow>
        <boxGeometry args={[2.8, 0.025, 0.08]} />
        <meshStandardMaterial color="#050608" roughness={0.95} metalness={0.05} />
      </mesh>
      <mesh position={[-1.25, -0.15, 0.95]} receiveShadow>
        <boxGeometry args={[0.6, 0.025, 0.08]} />
        <meshStandardMaterial color="#050608" roughness={0.95} metalness={0.05} />
      </mesh>
      <mesh position={[1.25, -0.15, 0.95]} receiveShadow>
        <boxGeometry args={[0.6, 0.025, 0.08]} />
        <meshStandardMaterial color="#050608" roughness={0.95} metalness={0.05} />
      </mesh>

      {/* Rear exhaust fin grille left & right */}
      {[-1.12, 1.12].map((x) => (
        <group key={x} position={[x, 0.01, -1.21]}>
          <mesh>
            <boxGeometry args={[0.88, 0.1, 0.05]} />
            <meshStandardMaterial color="#090B11" metalness={0.8} roughness={0.4} />
          </mesh>
          {Array.from({ length: 12 }).map((_, i) => (
            <mesh key={i} position={[-0.38 + i * 0.07, 0, -0.018]}>
              <boxGeometry args={[0.012, 0.085, 0.03]} />
              <meshStandardMaterial color="#273142" metalness={0.9} roughness={0.28} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Subtle glowing perimeter light guide */}
      <mesh position={[0, 0.005, 1.225]}>
        <boxGeometry args={[3.35, 0.012, 0.012]} />
        <meshStandardMaterial
          ref={deckRimRef}
          color="#1E293B"
          emissive="#38BDF8"
          emissiveIntensity={0.12}
          toneMapped={false}
        />
      </mesh>

      {/* Left I/O ports: RJ45 Ethernet, USB-A, Audio jack */}
      <group position={[-1.8, 0.01, 0]}>
        <mesh position={[0, 0, -0.45]}>
          <boxGeometry args={[0.02, 0.055, 0.15]} />
          <meshStandardMaterial color="#07080D" metalness={0.5} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, -0.15]}>
          <boxGeometry args={[0.02, 0.04, 0.14]} />
          <meshStandardMaterial color="#0A1A2F" emissive="#0EA5E9" emissiveIntensity={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.16]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.02, 0.02, 0.025, 16]} />
          <meshStandardMaterial color="#050608" metalness={0.8} roughness={0.3} />
        </mesh>
      </group>

      {/* Right I/O ports: 2x USB-C Thunderbolt, HDMI, USB-A */}
      <group position={[1.8, 0.01, 0]}>
        <mesh position={[0, 0, -0.48]}>
          <boxGeometry args={[0.02, 0.045, 0.15]} />
          <meshStandardMaterial color="#080A0F" metalness={0.6} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, -0.22]}>
          <boxGeometry args={[0.02, 0.024, 0.09]} />
          <meshStandardMaterial color="#181F2D" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, -0.02]}>
          <boxGeometry args={[0.02, 0.024, 0.09]} />
          <meshStandardMaterial color="#181F2D" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.24]}>
          <boxGeometry args={[0.02, 0.04, 0.14]} />
          <meshStandardMaterial color="#0A1A2F" emissive="#0EA5E9" emissiveIntensity={0.3} />
        </mesh>
      </group>
    </group>
  );
}
