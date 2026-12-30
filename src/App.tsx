import { OmenScene } from './scene/OmenScene';
import { TopModeBar } from './components/TopModeBar';
import { ReplayBar } from './components/ReplayBar';
import { BottomSheet } from './components/BottomSheet';
import { BottomNav } from './components/BottomNav';
import { PinModal } from './components/PinModal';
import { QrConnectModal } from './components/QrConnectModal';
import { ScreenLightbox } from './components/ScreenLightbox';
import { LhmGuideModal } from './components/LhmGuideModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ToastBanner } from './components/ToastBanner';
import { OverviewTab } from './components/tabs/OverviewTab';
import { CpuRamTab } from './components/tabs/CpuRamTab';
import { GpuTab } from './components/tabs/GpuTab';
import { ThermalPowerTab } from './components/tabs/ThermalPowerTab';
import { ControlsTab } from './components/tabs/ControlsTab';
import { useTelemetrySocket } from './hooks/useTelemetrySocket';
import { useMonitorStore } from './store/useMonitorStore';

export default function App() {
  useTelemetrySocket();
  const activeTab = useMonitorStore((s) => s.activeTab);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#06070B]">
      {/* Full-viewport interactive 3D Digital Twin */}
      <div className="fixed inset-0 md:right-[436px]">
        <OmenScene />
      </div>

      {/* Floating top mode switcher & utility badges */}
      <TopModeBar />

      {/* Thermal Time-Lapse Replay scrubber */}
      <ReplayBar />

      {/* Mobile Bottom Sheet / Desktop Right Glass Dock */}
      <BottomSheet>
        {activeTab === 'overview' && <OverviewTab />}
        {activeTab === 'cpu' && <CpuRamTab />}
        {activeTab === 'gpu' && <GpuTab />}
        {activeTab === 'thermal' && <ThermalPowerTab />}
        {activeTab === 'controls' && <ControlsTab />}
      </BottomSheet>

      {/* Floating Liquid Glass 5-tab pill navigation */}
      <BottomNav />

      {/* Interactive overlays & security modals */}
      <PinModal />
      <QrConnectModal />
      <ScreenLightbox />
      <LhmGuideModal />
      <ConfirmModal />
      <ToastBanner />
    </div>
  );
}
