import { useRef, useState, type ReactNode } from 'react';

const SNAPS = [30, 52, 84] as const; // vh percentages on mobile

export function BottomSheet({ children }: { children: ReactNode }) {
  const [snapIdx, setSnapIdx] = useState(1); // default 52vh
  const startYRef = useRef<number | null>(null);
  const startSnapRef = useRef(1);

  const onPointerDown = (e: React.PointerEvent) => {
    startYRef.current = e.clientY;
    startSnapRef.current = snapIdx;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (startYRef.current === null) return;
    const dy = e.clientY - startYRef.current;
    startYRef.current = null;
    if (dy < -42 && startSnapRef.current < SNAPS.length - 1) {
      setSnapIdx(startSnapRef.current + 1);
    } else if (dy > 42 && startSnapRef.current > 0) {
      setSnapIdx(startSnapRef.current - 1);
    }
  };

  const cycleSnap = () => {
    setSnapIdx((i) => (i + 1) % SNAPS.length);
  };

  return (
    <>
      {/* Desktop: Floating obsidian glass right dock */}
      <aside className="hidden md:flex fixed right-4 top-4 bottom-4 z-20 w-[412px] flex-col rounded-[28px] liquid-glass overflow-hidden">
        <div className="omen-scroll flex-1 overflow-y-auto px-5 pt-5 pb-24">
          {children}
        </div>
      </aside>

      {/* Mobile: Touch-draggable bottom sheet */}
      <section
        className="md:hidden fixed inset-x-0 bottom-0 z-20 flex flex-col rounded-t-[28px] liquid-glass overflow-hidden transition-[height] duration-300 ease-out"
        style={{ height: `${SNAPS[snapIdx]}dvh` }}
      >
        <div
          className="flex shrink-0 cursor-grab items-center justify-center py-2.5 touch-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onClick={cycleSnap}
        >
          <div className="h-1.5 w-11 rounded-full bg-white/25" />
        </div>
        <div className="omen-scroll flex-1 overflow-y-auto px-4 pb-24">
          {children}
        </div>
      </section>
    </>
  );
}
