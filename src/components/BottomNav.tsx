import { LayoutDashboard, Cpu, MonitorPlay, Fan, SlidersHorizontal } from 'lucide-react';
import { useMonitorStore, type MonitorTab } from '../store/useMonitorStore';

const TABS: Array<{ id: MonitorTab; label: string; icon: typeof Cpu }> = [
  { id: 'overview', label: 'Resumen', icon: LayoutDashboard },
  { id: 'cpu', label: 'CPU/RAM', icon: Cpu },
  { id: 'gpu', label: 'RTX', icon: MonitorPlay },
  { id: 'thermal', label: 'Térmica', icon: Fan },
  { id: 'controls', label: 'Control', icon: SlidersHorizontal },
];

export function BottomNav() {
  const activeTab = useMonitorStore((s) => s.activeTab);
  const setActiveTab = useMonitorStore((s) => s.setActiveTab);

  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 safe-bottom flex justify-center px-3 md:inset-x-auto md:right-4 md:bottom-7 md:w-[412px] md:px-5">
      <div className="liquid-glass-pill pointer-events-auto flex w-full items-center justify-between gap-1 rounded-full p-1.5">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-label={label}
              title={label}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[10px] font-semibold transition-all cursor-pointer ${
                active
                  ? 'mode-active-btn'
                  : 'text-slate-300/80 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.2 : 1.8} />
              <span className="leading-none">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
