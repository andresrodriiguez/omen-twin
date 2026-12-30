import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { useMonitorStore } from '../store/useMonitorStore';
import { OmenLaptopModel } from './OmenLaptopModel';
import { CameraRig } from './CameraRig';

function AmbientModeBackdrop() {
  const visualMode = useMonitorStore((s) => s.visualMode);
  const bgColor =
    visualMode === 'calor'
      ? '#0E0614'
      : visualMode === 'rayosx'
        ? '#040B14'
        : visualMode === 'explosion'
          ? '#09090D'
          : '#06070B';
  const fillLight =
    visualMode === 'calor'
      ? '#EC4899'
      : visualMode === 'rayosx'
        ? '#22D3EE'
        : visualMode === 'explosion'
          ? '#F59E0B'
          : '#7C3AED';

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[bgColor, 9, 19]} />
      <ambientLight intensity={0.28} />
      <directionalLight
        position={[4.5, 6.2, 4.5]}
        intensity={1.5}
        color="#E2E8F0"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[-3.5, 2.5, -2.8]} intensity={1.8} color={fillLight} distance={10} />
      <pointLight position={[3.2, 1.8, 2.2]} intensity={0.95} color="#38BDF8" distance={9} />
    </>
  );
}

export function OmenScene() {
  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [3.2, 2.3, 3.85], fov: 36 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <AmbientModeBackdrop />

        {/* 100% offline procedural studio lighting reflections */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#E0F2FE"
            position={[0, 6, 3]}
            rotation={[Math.PI / 2.2, 0, 0]}
            scale={[10, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#A855F7"
            position={[-6, 3, -2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[8, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#38BDF8"
            position={[6, 2.5, 2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[8, 3, 1]}
          />
          <Lightformer
            form="ring"
            intensity={1.1}
            color="#F472B6"
            position={[0, 4, -5]}
            scale={[6, 6, 1]}
          />
        </Environment>

        <Suspense fallback={null}>
          <OmenLaptopModel />
        </Suspense>

        <ContactShadows
          position={[0, -0.96, 0.25]}
          opacity={0.55}
          scale={9}
          blur={2.4}
          far={4}
          color="#020308"
        />

        <CameraRig />

        <EffectComposer multisampling={0}>
          <Bloom
            luminanceThreshold={0.82}
            mipmapBlur
            intensity={0.72}
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
