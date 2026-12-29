import React from 'react';
import { HealthAnalysis, JkBmsTelemetry } from '../types/bms';
import { HealthRadarChart } from './TelemetryCharts';

interface HealthDiagnosticsViewProps {
  telemetry: JkBmsTelemetry;
  analysis: HealthAnalysis;
  onSaveSnapshot: () => void;
}

export const HealthDiagnosticsView: React.FC<HealthDiagnosticsViewProps> = ({
  telemetry,
  analysis,
  onSaveSnapshot,
}) => {
  const maxTemp = Math.max(telemetry.mosTempC, telemetry.temp1C, telemetry.temp2C);
  const thermalScore = Math.max(
    40,
    Math.min(100, Math.round(100 - Math.max(0, maxTemp - 38) * 1.8))
  );
  const ratedCycles =
    telemetry.chemistry === 'LiFePO4'
      ? 4000
      : telemetry.chemistry === 'LTO'
      ? 15000
      : 1000;
  const cycleScore = Math.max(
    25,
    Math.min(100, Math.round(100 - (telemetry.cycleCount / ratedCycles) * 100))
  );

  const gradeTone =
    analysis.grade === 'Prima'
      ? 'text-emerald-600 dark:text-emerald-400'
      : analysis.grade === 'Baik'
      ? 'text-cyan-600 dark:text-cyan-400'
      : analysis.grade === 'Perlu Balancing'
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-rose-600 dark:text-rose-400';

  const statusLabel = (status: 'nominal' | 'warning' | 'critical') => {
    if (status === 'nominal') {
      return <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">● Optimal</span>;
    }
    if (status === 'warning') {
      return <span className="text-xs font-medium text-amber-600 dark:text-amber-400">▲ Waspada</span>;
    }
    return <span className="text-xs font-medium text-rose-600 dark:text-rose-400">✖ Kritis</span>;
  };

  const ringRadius = 54;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference * (1 - analysis.sohPercent / 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Analisis Kesehatan Baterai (SOH) &amp; Diagnostik
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Evaluasi retensi kapasitas, keseimbangan sel, resistansi jalur balance, dan umur siklus {telemetry.chemistry}.
          </p>
        </div>

        <button
          onClick={onSaveSnapshot}
          className="min-h-[44px] whitespace-nowrap shrink-0 rounded-xl bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-cyan-500 active:scale-[0.98]"
        >
          Simpan Log Kesehatan
        </button>
      </div>

      {/* Primary SOH Ring + Radar Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F141F] lg:col-span-5">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            State of Health (SOH) Pack
          </div>

          <div className="mt-5 flex items-center gap-6">
            <div className="relative h-32 w-32 shrink-0">
              <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="10"
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="stroke-cyan-500 transition-all duration-500"
                />
                {(() => {
                  const angle = (analysis.sohPercent / 100) * Math.PI * 2;
                  const tx = 64 + Math.cos(angle) * ringRadius;
                  const ty = 64 + Math.sin(angle) * ringRadius;
                  return (
                    <g>
                      <circle cx={tx} cy={ty} r="6" fill="#06B6D4" fillOpacity="0.3" className="animate-radar-ripple" />
                      <circle cx={tx} cy={ty} r="3.2" fill="#FFFFFF" stroke="#06B6D4" strokeWidth="1.5" />
                    </g>
                  );
                })()}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {analysis.sohPercent.toFixed(1)}%
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">SOH</span>
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Predikat Kesehatan</div>
                <div className={`text-xl font-semibold ${gradeTone}`}>{analysis.grade}</div>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Kapasitas Aktual:{' '}
                <span className="font-mono font-semibold">
                  {telemetry.actualFullAh.toFixed(1)} Ah
                </span>{' '}
                / {telemetry.nominalAh.toFixed(0)} Ah
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Estimasi Sisa Siklus:{' '}
                <span className="font-mono font-semibold">
                  {analysis.estimatedRemainingCycles.toLocaleString('id-ID')} siklus
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Kapasitas</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                {analysis.capacityHealthPercent}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Skor Balance</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                {analysis.balanceScorePercent}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Jalur IR</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                {analysis.resistanceHealthPercent}%
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F141F] lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Profil Kesehatan 5-Dimensi
            </div>
            <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Siklus: {telemetry.cycleCount} · Total: {telemetry.cycleCapacityAh.toLocaleString('id-ID')} Ah
            </div>
          </div>
          <div className="mt-2">
            <HealthRadarChart
              analysis={analysis}
              thermalScore={thermalScore}
              cycleScore={cycleScore}
            />
          </div>
        </div>
      </div>

      {/* Diagnostic Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {analysis.diagnostics.map((item, idx) => (
          <div
            key={item.id}
            style={{ animationDelay: `${idx * 60}ms` }}
            className="animate-card-enter rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0F141F] dark:hover:border-cyan-500/40"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {item.title}
              </h3>
              {statusLabel(item.status)}
            </div>
            <div className="mt-2 font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
              {item.metric}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {item.recommendation}
            </p>
          </div>
        ))}
      </div>

      {/* Active Alarms Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F141F]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Status Proteksi BMS Jikong
          </h3>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {telemetry.alarms.length === 0 ? '● Semua Proteksi Normal' : `${telemetry.alarms.length} Peringatan Aktif`}
          </span>
        </div>

        {telemetry.alarms.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Tidak ada flag Over-Voltage, Under-Voltage, Over-Current, ataupun Over-Temperature yang aktif pada BMS.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {telemetry.alarms.map((alarm) => (
              <div key={alarm.code} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-rose-600 dark:text-rose-400">
                    ▲ {alarm.label}
                  </span>
                  <span className="font-mono text-xs text-slate-500">{alarm.code}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{alarm.detail}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
