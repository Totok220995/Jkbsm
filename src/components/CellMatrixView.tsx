import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { HealthAnalysis, JkBmsTelemetry } from '../types/bms';

interface CellMatrixViewProps {
  telemetry: JkBmsTelemetry;
  analysis: HealthAnalysis;
}

type SortKey = 'index' | 'highest' | 'lowest' | 'resistance';

export const CellMatrixView: React.FC<CellMatrixViewProps> = ({ telemetry, analysis }) => {
  const [sortBy, setSortBy] = useState<SortKey>('index');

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
    <div className="space-y-6">
      {/* Header & Sort Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Matriks Tegangan &amp; Resistansi Sel ({telemetry.cellCount}S {telemetry.chemistry})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Rata-rata {analysis.avgCellVoltage.toFixed(3)} V · Selisih ΔV {analysis.deltaMv} mV · Arus Balance{' '}
            {telemetry.balanceCurrentA.toFixed(2)} A
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { id: 'index', label: 'Urut Sel' },
              { id: 'lowest', label: 'Terendah' },
              { id: 'highest', label: 'Tertinggi' },
              { id: 'resistance', label: 'Resistansi' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSortBy(tab.id)}
              className={`min-h-[36px] whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                sortBy === tab.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-cyan-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Min / Max / Avg Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F141F]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Sel Tertinggi</div>
          <div className="mt-1 font-mono text-xl font-semibold text-cyan-600 dark:text-cyan-400">
            {analysis.maxCell.voltage.toFixed(3)} <span className="text-xs text-slate-400">V</span>
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500">Sel #{analysis.maxCell.index}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F141F]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Sel Terendah</div>
          <div className="mt-1 font-mono text-xl font-semibold text-amber-600 dark:text-amber-400">
            {analysis.minCell.voltage.toFixed(3)} <span className="text-xs text-slate-400">V</span>
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500">Sel #{analysis.minCell.index}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F141F]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Selisih Tegangan (ΔV)</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold ${
              analysis.deltaMv <= 15
                ? 'text-emerald-600 dark:text-emerald-400'
                : analysis.deltaMv <= 40
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {analysis.deltaMv} <span className="text-xs text-slate-400">mV</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {analysis.deltaMv <= 15 ? '● Seimbang' : analysis.deltaMv <= 40 ? '▲ Sedang Balance' : '✖ Imbalance'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F141F]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Rata-rata Resistansi</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100">
            {analysis.avgResistanceMohm.toFixed(1)} <span className="text-xs text-slate-400">mΩ</span>
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500">
            Maks #{analysis.maxResistanceCell.index} ({analysis.maxResistanceCell.wireResistanceMohm.toFixed(1)} mΩ)
          </div>
        </div>
      </div>

      {/* Cell Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {sortedCells.map((cell) => {
          const diffMv = Math.round((cell.voltage - analysis.avgCellVoltage) * 1000);
          const pct = Math.max(
            4,
            Math.min(100, ((cell.voltage - vRangeMin) / (vRangeMax - vRangeMin)) * 100)
          );
          const isHigh = cell.index === analysis.maxCell.index;
          const isLow = cell.index === analysis.minCell.index;
          const highRes = cell.wireResistanceMohm > analysis.avgResistanceMohm + 10;

          return (
            <div
              key={cell.index}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F141F]"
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
                    <ArrowUp className="h-3.5 w-3.5" />
                    Transfer
                  </span>
                )}
                {cell.isBalancingTarget && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <ArrowDown className="h-3.5 w-3.5" />
                    Isi Balance
                  </span>
                )}
              </div>

              {/* Voltage fill bar */}
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    isLow && analysis.deltaMv > 30
                      ? 'bg-rose-500'
                      : isHigh
                      ? 'bg-cyan-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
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
