import { useId } from 'react';

interface SparklineProps {
  values: number[];
  color?: string;
  height?: number;
  width?: number;
  min?: number;
  max?: number;
}

export function Sparkline({
  values,
  color = 'var(--accent)',
  height = 30,
  width = 88,
  min,
  max,
}: SparklineProps) {
  const gradId = useId();
  const data = values.length >= 2 ? values.slice(-36) : [0, 0];
  const low = min !== undefined ? min : Math.min(...data);
  const high = max !== undefined ? max : Math.max(...data);
  const span = Math.max(high - low, 1);

  const padY = 4;
  const usableH = height - padY * 2;
  const pts = data.map((v, i) => {
    const x = (i / Math.max(1, data.length - 1)) * width;
    const norm = Math.max(0, Math.min(1, (v - low) / span));
    const y = height - padY - norm * usableH;
    return [x, y] as const;
  });

  const linePath = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;
  const [lastX, lastY] = pts[pts.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r="2.4" fill={color} />
    </svg>
  );
}
