import React, { useMemo, useState } from 'react';
import { HealthAnalysis, TelemetryPoint } from '../types/bms';

interface TelemetryTrendChartProps {
  history: TelemetryPoint[];
}

export const TelemetryTrendChart: React.FC<TelemetryTrendChartProps> = ({ history }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chartData = useMemo(() => {
    if (history.length === 0) return null;
    const width = 640;
    const height = 210;
    const padX = 44;
    const padY = 24;
    const plotW = width - padX * 2;
    const plotH = height - padY * 2;

    const voltages = history.map((d) => d.packVoltage);
    const currents = history.map((d) => d.current);
    const minV = Math.min(...voltages) - 0.15;
    const maxV = Math.max(...voltages) + 0.15;
    const spanV = Math.max(0.2, maxV - minV);

    const minI = Math.min(...currents, -5);
    const maxI = Math.max(...currents, 5);
    const spanI = Math.max(10, maxI - minI);

    const pointsV = history.map((d, idx) => {
      const x =
        history.length === 1
          ? padX + plotW / 2
          : padX + (idx / (history.length - 1)) * plotW;
      const y = padY + plotH - ((d.packVoltage - minV) / spanV) * plotH;
      return { x, y, item: d };
    });

    const pointsI = history.map((d, idx) => {
      const x =
        history.length === 1
          ? padX + plotW / 2
          : padX + (idx / (history.length - 1)) * plotW;
      const y = padY + plotH - ((d.current - minI) / spanI) * plotH;
      return { x, y, item: d };
    });

    const pathV = pointsV
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const pathI = pointsI
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const areaV =
      pointsV.length > 1
        ? `${pathV} L ${pointsV[pointsV.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(
            1
          )} L ${pointsV[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
        : '';

    return {
      width,
      height,
      padX,
      padY,
      plotW,
      plotH,
      minV,
      maxV,
      minI,
      maxI,
      pointsV,
      pointsI,
      pathV,
      pathI,
      areaV,
    };
  }, [history]);

  if (!chartData) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Menunggu sampel telemetri pertama...
      </div>
    );
  }

  const activePoint =
    hoverIdx !== null && chartData.pointsV[hoverIdx]
      ? chartData.pointsV[hoverIdx]
      : chartData.pointsV[chartData.pointsV.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
            <span className="h-0.5 w-4 bg-cyan-500 inline-block" />
            Tegangan Pack (V)
          </span>
          <span className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-500 inline-block" />
            Arus (A)
          </span>
        </div>
        {activePoint && (
          <div className="font-mono text-slate-600 dark:text-slate-300">
            {activePoint.item.timeLabel} · {activePoint.item.packVoltage.toFixed(2)} V ·{' '}
            {activePoint.item.current >= 0 ? '+' : ''}
            {activePoint.item.current.toFixed(1)} A · ΔV {activePoint.item.deltaMv} mV
          </div>
        )}
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${chartData.width} ${chartData.height}`}
          className="h-52 w-full cursor-crosshair select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="packVoltGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const y = chartData.padY + frac * chartData.plotH;
            const vLabel = (
              chartData.maxV -
              frac * (chartData.maxV - chartData.minV)
            ).toFixed(1);
            const iLabel = (
              chartData.maxI -
              frac * (chartData.maxI - chartData.minI)
            ).toFixed(0);
            return (
              <g key={frac}>
                <line
                  x1={chartData.padX}
                  y1={y}
                  x2={chartData.width - chartData.padX}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                />
                <text
                  x={chartData.padX - 6}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {vLabel}
                </text>
                <text
                  x={chartData.width - chartData.padX + 6}
                  y={y + 4}
                  textAnchor="start"
                  className="fill-amber-500/80 font-mono text-[10px]"
                >
                  {iLabel}A
                </text>
              </g>
            );
          })}

          {chartData.areaV && <path d={chartData.areaV} fill="url(#packVoltGrad)" />}
          <path
            d={chartData.pathI}
            fill="none"
            stroke="#F59E0B"
            strokeWidth="1.75"
            strokeDasharray="4 4"
            className="animate-energy-forward"
          />
          <path d={chartData.pathV} fill="none" stroke="#06B6D4" strokeWidth="2.25" />

          {/* Crosshair guide */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                y1={chartData.padY}
                x2={activePoint.x}
                y2={chartData.padY + chartData.plotH}
                className="stroke-slate-400/50 dark:stroke-slate-500/50"
                strokeDasharray="2 2"
                strokeWidth="1"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="5"
                fill="#06B6D4"
                fillOpacity="0.45"
                className="animate-radar-ripple"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="4"
                fill="#06B6D4"
                className="stroke-white dark:stroke-[#0F141F]"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Invisible hit targets for hover/tap */}
          {chartData.pointsV.map((pt, idx) => {
            const sliceW =
              chartData.pointsV.length > 1
                ? chartData.plotW / (chartData.pointsV.length - 1)
                : chartData.plotW;
            return (
              <rect
                key={idx}
                x={pt.x - sliceW / 2}
                y={chartData.padY}
                width={Math.max(10, sliceW)}
                height={chartData.plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface HealthRadarChartProps {
  analysis: HealthAnalysis;
  thermalScore: number;
  cycleScore: number;
}

export const HealthRadarChart: React.FC<HealthRadarChartProps> = ({
  analysis,
  thermalScore,
  cycleScore,
}) => {
  const axes = [
    { label: 'KAPASITAS', value: analysis.capacityHealthPercent },
    { label: 'BALANCE', value: analysis.balanceScorePercent },
    { label: 'RESISTANSI', value: analysis.resistanceHealthPercent },
    { label: 'TERMAL', value: thermalScore },
    { label: 'SIKLUS', value: cycleScore },
  ];

  const cx = 150;
  const cy = 128;
  const radius = 84;
  const angleStep = (Math.PI * 2) / axes.length;

  const getPoint = (index: number, pct: number) => {
    const angle = -Math.PI / 2 + index * angleStep;
    const r = (pct / 100) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const dataPoints = axes.map((a, idx) => getPoint(idx, a.value));
  const polygonStr = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 300 256" className="h-60 w-full max-w-[300px]">
        {[25, 50, 75, 100].map((ring) => {
          const pts = axes
            .map((_, idx) => {
              const p = getPoint(idx, ring);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="1"
            />
          );
        })}

        {axes.map((axis, idx) => {
          const outer = getPoint(idx, 100);
          const labelPt = getPoint(idx, 120);
          return (
            <g key={axis.label}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-500 dark:fill-slate-400 font-mono text-[9.5px] font-medium"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        <circle
          cx={cx}
          cy={cy}
          r={radius * 0.45}
          fill="none"
          stroke="#06B6D4"
          strokeOpacity="0.28"
          strokeWidth="1.2"
          className="animate-radar-ripple"
        />

        <polygon
          points={polygonStr}
          className="fill-cyan-500/20 stroke-cyan-500 transition-all duration-500"
          strokeWidth="2"
        />
        {dataPoints.map((pt, idx) => (
          <circle
            key={idx}
            cx={pt.x}
            cy={pt.y}
            r="3.5"
            className="fill-cyan-500 transition-all duration-500"
          />
        ))}
      </svg>
    </div>
  );
};
