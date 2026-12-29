import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { HealthAnalysis, JkBmsTelemetry } from '../types/bms';
import { BatteryPack3D } from './BatteryPack3D';

interface CellMatrixViewProps {
  telemetry: JkBmsTelemetry;
  analysis: HealthAnalysis;
}

type SortKey = 'index' | 'highest' | 'lowest' | 'resistance';

export const CellMatrixView: React.FC<CellMatrixViewProps> = ({ telemetry, analysis }) => {
  const [sortBy, setSortBy] = useState<SortKey>('index');
  const [denseMode, setDenseMode] = useState<boolean>(true);

  const sortedCells = useMemo(() => {
    const copy = [...telemetry.cells];
    if (sortBy === 'highest') return copy.sort((a, b) => b.voltage - a.voltage);
    if (sortBy === 'lowest') return copy.sort((a, b) => a.voltage - b.voltage);
    if (sortBy === 'resistance') {
      return copy.sort((a, b) => b.wireResistanceMohm - a.wireResistanceMohm);
    }
    return copy.sort((a, b) => a.index - b.index);
  }, [telemetry.cells, sortBy]);

  const vRangeMin =
    telemetry.chemistry === 'LiFePO4'
      ? 2.8
      : telemetry.chemistry === 'LTO'
      ? 1.8
      : 3.0;
  const vRangeMax =
    telemetry.chemistry === 'LiFePO4'
      ? 3.65
      : telemetry.chemistry === 'LTO'
      ? 2.8
      : 4.2;

  return (
    <div className="space-y-4">
      {/* Header & Sort Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Matriks Tegangan Sel ({telemetry.cellCount}S {telemetry.chemistry})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Rata-rata {analysis.avgCellVoltage.toFixed(3)} V · ΔV {analysis.deltaMv} mV · Balance{' '}
            {telemetry.balanceCurrentA.toFixed(2)} A
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                { id: 'index', label: 'Urut' },
                { id: 'lowest', label: 'Terendah' },
                { id: 'highest', label: 'Tertinggi' },
                { id: 'resistance', label: 'IR mΩ' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSortBy(tab.id)}
                className={`min-h-[34px] whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  sortBy === tab.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-cyan-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setDenseMode((d) => !d)}
            className="min-h-[36px] whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            {denseMode ? 'Mode Detail' : 'Mode Ringkas'}
          </button>
        </div>
      </div>

      <BatteryPack3D telemetry={telemetry} analysis={analysis} />

      {/* Compact Min / Max / Avg Summary Strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0F141F]">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tertinggi (#{analysis.maxCell.index})</div>
          <div className="mt-0.5 font-mono text-lg font-semibold text-cyan-600 dark:text-cyan-400">
            {analysis.maxCell.voltage.toFixed(3)} <span className="text-xs text-slate-400">V</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0F141F]">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Terendah (#{analysis.minCell.index})</div>
          <div className="mt-0.5 font-mono text-lg font-semibold text-amber-600 dark:text-amber-400">
            {analysis.minCell.voltage.toFixed(3)} <span className="text-xs text-slate-400">V</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0F141F]">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Selisih (ΔV)</div>
          <div
            className={`mt-0.5 font-mono text-lg font-semibold ${
              analysis.deltaMv <= 15
                ? 'text-emerald-600 dark:text-emerald-400'
                : analysis.deltaMv <= 40
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {analysis.deltaMv} <span className="text-xs text-slate-400">mV</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0F141F]">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Rata-rata IR</div>
          <div className="mt-0.5 font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
            {analysis.avgResistanceMohm.toFixed(1)} <span className="text-xs text-slate-400">mΩ</span>
          </div>
        </div>
      </div>

      {/* Cell Grid: Compact 3-col on mobile / 6-col on desktop so 24S fits cleanly without long scrolling */}
      <div
        className={
          denseMode
            ? 'grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6'
            : 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'
        }
      >
        {sortedCells.map((cell, idx) => {
          const diffMv = Math.round((cell.voltage - analysis.avgCellVoltage) * 1000);
          const pct = Math.max(
            6,
            Math.min(100, ((cell.voltage - vRangeMin) / (vRangeMax - vRangeMin)) * 100)
          );
          const isHigh = cell.index === analysis.maxCell.index;
          const isLow = cell.index === analysis.minCell.index;
          const highRes = cell.wireResistanceMohm > analysis.avgResistanceMohm + 10;

          if (denseMode) {
            return (
              <div
                key={cell.index}
                style={{ animationDelay: `${Math.min(idx * 15, 220)}ms` }}
                className={`animate-card-enter rounded-xl border bg-white p-2.5 transition-all duration-200 dark:bg-[#0F141F] ${
                  isLow && analysis.deltaMv > 30
                    ? 'border-rose-500/60'
                    : isHigh
                    ? 'border-cyan-500/50'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    S{String(cell.index).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {cell.isBalancingSource && (
                      <ArrowUp className="h-3 w-3 animate-balance-up text-amber-500" />
                    )}
                    {cell.isBalancingTarget && (
                      <ArrowDown className="h-3 w-3 animate-balance-down text-emerald-500" />
                    )}
                    <span className="font-mono text-[10px] text-slate-400">
                      {diffMv >= 0 ? `+${diffMv}` : diffMv}
                    </span>
                  </div>
                </div>

                <div
                  className={`mt-1 font-mono text-sm font-bold sm:text-base ${
                    isLow && analysis.deltaMv > 30
                      ? 'text-rose-600 dark:text-rose-400'
                      : isHigh
                      ? 'text-cyan-600 dark:text-cyan-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {cell.voltage.toFixed(3)}
                  <span className="ml-0.5 text-[10px] font-normal text-slate-400">V</span>
                </div>

                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`relative h-full overflow-hidden rounded-full transition-all duration-200 ${
                      isLow && analysis.deltaMv > 30
                        ? 'bg-rose-500'
                        : isHigh
                        ? 'bg-cyan-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  >
                    {(cell.isBalancingSource || cell.isBalancingTarget) && (
                      <div className="animate-shimmer-glide absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                    )}
                  </div>
                </div>

                <div className="mt-1 flex items-center justify-between font-mono text-[9.5px] text-slate-400">
                  <span>{cell.wireResistanceMohm.toFixed(1)}mΩ</span>
                  <span className={highRes ? 'font-semibold text-amber-500' : ''}>
                    {highRes ? 'IR!' : isHigh ? 'MAX' : isLow ? 'MIN' : ''}
                  </span>
                </div>
              </div>
            );
          }

          return (
            <div
              key={cell.index}
              style={{ animationDelay: `${Math.min(idx * 22, 320)}ms` }}
              className="animate-card-enter rounded-xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0F141F] dark:hover:border-cyan-500/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Sel {String(cell.index).padStart(2, '0')}
                </span>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {diffMv >= 0 ? `+${diffMv}` : diffMv} mV · {cell.wireResistanceMohm.toFixed(1)} mΩ
                </span>
              </div>

              <div className="mt-2 flex items-baseline justify-between">
                <span
                  className={`font-mono text-2xl font-semibold ${
                    isLow && analysis.deltaMv > 30
                      ? 'text-rose-600 dark:text-rose-400'
                      : isHigh
                      ? 'text-cyan-600 dark:text-cyan-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {cell.voltage.toFixed(3)}
                  <span className="ml-1 text-xs font-normal text-slate-400">V</span>
                </span>

                {cell.isBalancingSource && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <ArrowUp className="h-3.5 w-3.5 animate-balance-up" />
                    Transfer
                  </span>
                )}
                {cell.isBalancingTarget && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <ArrowDown className="h-3.5 w-3.5 animate-balance-down" />
                    Isi Balance
                  </span>
                )}
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`relative h-full overflow-hidden rounded-full transition-all duration-200 ${
                    isLow && analysis.deltaMv > 30
                      ? 'bg-rose-500'
                      : isHigh
                      ? 'bg-cyan-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${pct}%` }}
                >
                  {(cell.isBalancingSource || cell.isBalancingTarget) && (
                    <div className="animate-shimmer-glide absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                  )}
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {isHigh ? 'Tertinggi' : isLow ? 'Terendah' : 'Normal'}
                </span>
                {highRes && (
                  <span className="font-medium text-amber-600 dark:text-amber-400">
                    ▲ IR Kabel Tinggi
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
