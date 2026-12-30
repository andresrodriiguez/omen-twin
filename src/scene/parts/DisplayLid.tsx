import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { selectActiveFrame, useMonitorStore } from '../../store/useMonitorStore';

export function DisplayLid() {
  const hingeRef = useRef<THREE.Group>(null);
  const screenMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const logoMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const currentAngleRef = useRef(-1.92); // ~110 deg open

  // Dynamic offscreen canvas HUD texture for laptop screen
  const { canvas, ctx, hudTexture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 480;
    const context = c.getContext('2d')!;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return { canvas: c, ctx: context, hudTexture: tex };
  }, []);

  const liveTexRef = useRef<THREE.Texture | null>(null);
  const screenTextureUrl = useMonitorStore((s) => s.screenTextureUrl);
  const screenPreviewEnabled = useMonitorStore((s) => s.screenPreviewEnabled);

  useEffect(() => {
    if (!screenPreviewEnabled || !screenTextureUrl) {
      if (liveTexRef.current) {
        liveTexRef.current.dispose();
        liveTexRef.current = null;
      }
      if (screenMatRef.current) {
        screenMatRef.current.map = hudTexture;
        screenMatRef.current.emissiveMap = hudTexture;
        screenMatRef.current.needsUpdate = true;
      }
      return;
    }

    const loader = new THREE.TextureLoader();
    let cancelled = false;
    loader.load(screenTextureUrl, (tex) => {
      if (cancelled) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      if (liveTexRef.current) liveTexRef.current.dispose();
      liveTexRef.current = tex;
      if (screenMatRef.current) {
        screenMatRef.current.map = tex;
        screenMatRef.current.emissiveMap = tex;
        screenMatRef.current.needsUpdate = true;
      }
    });

    return () => {
      cancelled = true;
    };
  }, [screenPreviewEnabled, screenTextureUrl, hudTexture]);

  useEffect(() => {
    return () => {
      hudTexture.dispose();
      liveTexRef.current?.dispose();
    };
  }, [hudTexture]);

  const lastDrawRef = useRef(0);

  useFrame((state, delta) => {
    const store = useMonitorStore.getState();
    const frame = selectActiveFrame(store);
    const explode = store.explodeAmount;
    const mode = store.visualMode;

    // Smooth hinge open/close angle
    const targetAngle = store.lidOpen ? (explode > 0.3 ? -2.18 : -1.94) : 0.0;
    currentAngleRef.current = THREE.MathUtils.lerp(
      currentAngleRef.current,
      targetAngle,
      Math.min(1, delta * 5),
    );
    if (hingeRef.current) {
      hingeRef.current.rotation.x = currentAngleRef.current + Math.PI * 0.5;
    }

    // Scale screen emissive brightness from real laptop brightnessPct
    if (screenMatRef.current) {
      const realBri = frame ? frame.system.brightnessPct / 100 : 0.55;
      const targetIntensity = store.lidOpen ? 0.38 + realBri * 0.92 : 0.02;
      screenMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        screenMatRef.current.emissiveIntensity,
        targetIntensity,
        Math.min(1, delta * 6),
      );
    }

    if (logoMatRef.current) {
      const tint =
        mode === 'calor' ? '#EC4899' : mode === 'rayosx' ? '#22D3EE' : '#38BDF8';
      logoMatRef.current.emissive.lerp(new THREE.Color(tint), Math.min(1, delta * 5));
      logoMatRef.current.emissiveIntensity = 0.75 + Math.sin(state.clock.elapsedTime * 1.6) * 0.18;
    }

    // Redraw mini-HUD canvas at ~2 Hz when not showing live desktop screenshot
    if (
      !store.screenPreviewEnabled &&
      state.clock.elapsedTime - lastDrawRef.current > 0.55
    ) {
      lastDrawRef.current = state.clock.elapsedTime;
      drawHud(ctx, canvas.width, canvas.height, frame, mode, store.replayMode);
      hudTexture.needsUpdate = true;
    }
  });

  return (
    <group
      ref={hingeRef}
      position={[0, 0.12, -1.16]}
      onClick={(e) => {
        e.stopPropagation();
        const s = useMonitorStore.getState();
        if (s.screenPreviewEnabled) s.setScreenLightboxOpen(true);
        else s.focusComponent('screen', 'controls');
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Hinge barrels */}
      <mesh position={[-1.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.045, 0.045, 0.42, 16]} />
        <meshStandardMaterial color="#181C26" metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[1.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.045, 0.045, 0.42, 16]} />
        <meshStandardMaterial color="#181C26" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* Outer lid panel extending up from hinge */}
      <group position={[0, 1.18, 0]}>
        <RoundedBox args={[3.58, 2.34, 0.068]} radius={0.032} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color="#0E1119" metalness={0.78} roughness={0.28} />
        </RoundedBox>

        {/* Inner bezel matte glass frame */}
        <mesh position={[0, 0, 0.035]}>
          <planeGeometry args={[3.48, 2.24]} />
          <meshStandardMaterial color="#050609" metalness={0.35} roughness={0.22} />
        </mesh>

        {/* Webcam dot */}
        <mesh position={[0, 1.07, 0.037]}>
          <circleGeometry args={[0.018, 16]} />
          <meshStandardMaterial color="#0EA5E9" emissive="#0EA5E9" emissiveIntensity={0.45} />
        </mesh>

        {/* Actual 16.1" glowing LCD display */}
        <mesh position={[0, 0.03, 0.038]}>
          <planeGeometry args={[3.32, 1.98]} />
          <meshStandardMaterial
            ref={screenMatRef}
            map={hudTexture}
            emissive="#FFFFFF"
            emissiveMap={hudTexture}
            emissiveIntensity={0.82}
            roughness={0.18}
            metalness={0.08}
          />
        </mesh>

        {/* Metallic OMEN chin badge */}
        <mesh position={[0, -1.04, 0.037]}>
          <planeGeometry args={[0.38, 0.045]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.95} roughness={0.2} />
        </mesh>

        {/* Rear Lid OMEN Diamond Emblem */}
        <group position={[0, 0.05, -0.037]} rotation={[0, Math.PI, Math.PI / 4]}>
          <mesh>
            <boxGeometry args={[0.42, 0.42, 0.008]} />
            <meshStandardMaterial
              ref={logoMatRef}
              color="#CBD5E1"
              metalness={0.95}
              roughness={0.15}
              emissive="#38BDF8"
              emissiveIntensity={0.85}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0, 0.003]}>
            <boxGeometry args={[0.32, 0.32, 0.008]} />
            <meshStandardMaterial color="#0E1119" metalness={0.78} roughness={0.28} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: ReturnType<typeof selectActiveFrame>,
  mode: string,
  replayMode: boolean,
) {
  const accent =
    mode === 'calor' ? '#EC4899' : mode === 'rayosx' ? '#22D3EE' : mode === 'explosion' ? '#F59E0B' : '#38BDF8';
  const secondary =
    mode === 'calor' ? '#F97316' : mode === 'rayosx' ? '#60A5FA' : '#A855F7';

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#090D1B');
  bg.addColorStop(0.55, '#070912');
  bg.addColorStop(1, '#120A1E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Radial accent glow
  const rad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, w * 0.5);
  rad.addColorStop(0, `${accent}2E`);
  rad.addColorStop(1, 'transparent');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon grid
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // OMEN Diamond watermark
  ctx.save();
  ctx.translate(w / 2, h / 2 - 12);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.65;
  ctx.strokeRect(-72, -72, 144, 144);
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.35;
  ctx.strokeRect(-90, -90, 180, 180);
  ctx.restore();

  // Top bar
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 22px "Space Grotesk", sans-serif';
  ctx.fillText('OMEN 16', 36, 48);

  const badgeText = replayMode ? '● REPLAY' : frame?.gpu.active ? '● RTX ACTIVA' : '● EN DIRECTO';
  ctx.fillStyle = replayMode ? '#F59E0B' : frame?.gpu.active ? '#34D399' : accent;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  const tw = ctx.measureText(badgeText).width;
  ctx.fillText(badgeText, w - tw - 36, 46);

  // Center numeric telemetry
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  const cpuT = frame ? `${Math.round(frame.cpu.tempC)}°` : '—';
  const gpuT = frame ? `${Math.round(frame.gpu.tempC)}°` : '—';
  ctx.fillText(`${cpuT}  ·  ${gpuT}`, w / 2, h / 2 + 2);
  ctx.fillStyle = 'rgba(226,232,240,0.62)';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('RYZEN 7 6800H      RTX 3050 Ti', w / 2, h / 2 + 30);

  // Bottom readout strip
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 16px "Inter", sans-serif';
  const app = frame?.system.activeProcessName
    ? `App: ${frame.system.activeProcessName}`
    : 'Sistema listo';
  ctx.fillText(app.slice(0, 34), 36, h - 34);

  const timeStr = new Date(frame?.timestamp ?? Date.now()).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(`${timeStr}  ·  BAT ${frame?.battery.pct ?? '—'}%`, w - 36, h - 34);
  ctx.textAlign = 'left';
}
