import { Html } from '@react-three/drei';
import { selectActiveFrame, useMonitorStore, type MonitorTab, type PartId } from '../../store/useMonitorStore';

interface BadgeProps {
  position: [number, number, number];
  label: string;
  value: string;
  dotColor: string;
  part: PartId;
  tab: MonitorTab;
}

function BadgePill({ position, label, value, dotColor, part, tab }: BadgeProps) {
  const focusComponent = useMonitorStore((s) => s.focusComponent);
  return (
    <Html position={position} center distanceFactor={6.2} zIndexRange={[10, 0]}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          focusComponent(part, tab);
        }}
        className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#090B12]/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xl backdrop-blur-md transition-transform hover:scale-105 active:scale-95 whitespace-nowrap cursor-pointer"
      >
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dotColor }} />
        <span className="text-slate-400 font-medium">{label}</span>
        <span className="font-mono-tech tabular-nums">{value}</span>
      </button>
    </Html>
  );
}

export function ThermalBadges() {
  const frame = useMonitorStore(selectActiveFrame);
  const visualMode = useMonitorStore((s) => s.visualMode);
  const explode = useMonitorStore((s) => s.explodeAmount);
  if (!frame) return null;

  const yLift = 0.28 + explode * 0.36;
  const cpuColor = frame.cpu.tempC >= 80 ? '#F97316' : frame.cpu.tempC >= 62 ? '#EC4899' : '#38BDF8';
  const gpuColor = frame.gpu.active ? '#34D399' : frame.gpu.tempC >= 75 ? '#F97316' : '#A855F7';

  return (
    <group>
      <BadgePill
        position={[-0.55, yLift + 0.14, -0.34]}
        label="Ryzen 7"
        value={`${Math.round(frame.cpu.tempC)}°C`}
        dotColor={cpuColor}
        part="cpu"
        tab="cpu"
      />
      <BadgePill
        position={[0.55, yLift + 0.14, -0.34]}
        label="RTX 3050 Ti"
        value={`${Math.round(frame.gpu.tempC)}°C`}
        dotColor={gpuColor}
        part="gpu"
        tab="gpu"
      />
      {(visualMode === 'explosion' || visualMode === 'rayosx' || visualMode === 'calor') && (
        <>
          <BadgePill
            position={[0, yLift - 0.08, 0.24]}
            label="DDR5"
            value={`${frame.ram.usedGB.toFixed(1)} GB`}
            dotColor="#C084FC"
            part="ram"
            tab="cpu"
          />
          <BadgePill
            position={[0, 0.16, 1.0]}
            label="Batería"
            value={`${frame.battery.pct}%`}
            dotColor={frame.battery.charging ? '#38BDF8' : frame.battery.pct <= 18 ? '#F43F5E' : '#10B981'}
            part="battery"
            tab="thermal"
          />
        </>
      )}
    </group>
  );
}
