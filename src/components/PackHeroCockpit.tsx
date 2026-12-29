import React, { useState } from 'react';
import { ArrowRight, BatteryCharging, Cpu, ShieldCheck, Zap } from 'lucide-react';
import { HealthAnalysis, JkBmsTelemetry } from '../types/bms';
import { BrandLogo } from './BrandLogo';

interface PackHeroCockpitProps {
  telemetry: JkBmsTelemetry;
  analysis: HealthAnalysis;
  onInspectCells: () => void;
  onInspectHealth: () => void;
}

interface CalibratedArcGaugeProps {
  value: number;
  label: string;
  sublabel: string;
  accentColor: string;
  trackClass?: string;
}

const CalibratedArcGauge: React.FC<CalibratedArcGaugeProps> = ({
  value,
  label,
  sublabel,
  accentColor,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const r = 46;
  const startAngle = 135;
  const sweepAngle = 270;
  const circumference = 2 * Math.PI * r;
  const arcLength = (sweepAngle / 360) * circumference;
  const dashOffset = arcLength * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800/90 dark:bg-[#090D16]">
      <div className="relative h-28 w-28">
        <svg viewBox="0 0 120 120" className="h-full w-full">
          {/* Outer tick marks */}
          {Array.from({ length: 19 }).map((_, idx) => {
            const angleDeg = startAngle + (idx / 18) * sweepAngle;
            const rad = (angleDeg * Math.PI) / 180;
            const inner = idx % 3 === 0 ? 52 : 54;
            const outer = 57;
            return (
              <line
                key={idx}
                x1={60 + Math.cos(rad) * inner}
                y1={60 + Math.sin(rad) * inner}
                x2={60 + Math.cos(rad) * outer}
                y2={60 + Math.sin(rad) * outer}
                className="stroke-slate-300 dark:stroke-slate-700"
                strokeWidth={idx % 3 === 0 ? '1.5' : '1'}
              />
            );
          })}

          {/* Track arc */}
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
            transform="rotate(135 60 60)"
            className="stroke-slate-200 dark:stroke-slate-800"
          />

          {/* Active arc */}
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke={accentColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={dashOffset}
            transform="rotate(135 60 60)"
            className="transition-all duration-300"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
          <span className="font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {Number.isInteger(clamped) ? clamped : clamped.toFixed(1)}
            <span className="text-xs font-normal text-slate-400">%</span>
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {label}
          </span>
        </div>
      </div>

      <div className="mt-1 text-center text-xs font-medium text-slate-600 dark:text-slate-300">
        {sublabel}
      </div>
    </div>
  );
};

export const PackHeroCockpit: React.FC<PackHeroCockpitProps> = ({
  telemetry,
  analysis,
  onInspectCells,
  onInspectHealth,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);

  const isCharging = telemetry.current > 0.2;
  const isDischarging = telemetry.current < -0.2;

  const vMin =
    telemetry.chemistry === 'LiFePO4'
      ? 2.85
      : telemetry.chemistry === 'LTO'
      ? 1.85
      : 3.05;
  const vMax =
    telemetry.chemistry === 'LiFePO4'
      ? 3.65
      : telemetry.chemistry === 'LTO'
      ? 2.8
      : 4.2;

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
      {/* Left: Hardware Showcase & Live Energy Flow */}
      <div className="relative flex min-h-[290px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-[#07090E] dark:border-slate-800 lg:col-span-5">
        {!heroImgError ? (
          <img
            src="/src/assets/images/bms_pack_hero_1798502261519.jpg"
            alt="Modul Baterai LiFePO4 dan JK BMS Active Balancer"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-80"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(6,182,212,0.22),transparent_65%)]"
          />
        )}

        {/* Measured contrast scrim for crisp WCAG AA legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#07090E] via-[#07090E]/75 to-[#07090E]/35"
        />

        {/* Top Identity Header */}
        <div className="relative z-10 flex items-center justify-between gap-3 p-5">
          <div className="flex items-center gap-3">
            <BrandLogo size="md" />
            <div>
              <div className="text-sm font-semibold text-white">{telemetry.deviceName}</div>
              <div className="font-mono text-xs text-cyan-300/90">
                {telemetry.cellCount}S {telemetry.chemistry} · {telemetry.nominalAh.toFixed(0)} Ah
              </div>
            </div>
          </div>

          <span
            className={`text-xs font-medium ${
              isCharging
                ? 'text-emerald-400'
                : isDischarging
                ? 'text-amber-400'
                : 'text-slate-300'
            }`}
          >
            {isCharging ? '● Mengisi Daya' : isDischarging ? '▲ Menyuplai Beban' : '● Standby'}
          </span>
        </div>

        {/* Bottom Live Power & Energy Flow Strip */}
        <div className="relative z-10 space-y-4 p-5 pt-0">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-300">
                Tegangan &amp; Daya Pack
              </div>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="font-mono text-3xl font-bold text-white">
                  {telemetry.packVoltage.toFixed(2)}
                  <span className="ml-1 text-sm font-normal text-slate-300">V</span>
                </span>
                <span
                  className={`font-mono text-lg font-semibold ${
                    isCharging
                      ? 'text-emerald-400'
                      : isDischarging
                      ? 'text-amber-400'
                      : 'text-slate-300'
                  }`}
                >
                  {telemetry.current >= 0 ? '+' : ''}
                  {telemetry.current.toFixed(1)} A
                </span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-300">Daya</div>
              <div className="mt-1 font-mono text-xl font-semibold text-cyan-300">
                {telemetry.powerWatts >= 0 ? '+' : ''}
                {telemetry.powerWatts} <span className="text-xs font-normal text-slate-300">W</span>
              </div>
            </div>
          </div>

          {/* 3-Node Schematic Flow */}
          <div className="grid grid-cols-3 items-center gap-2 rounded-xl border border-white/10 bg-black/55 px-3 py-2.5 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <BatteryCharging
                className={`h-4 w-4 shrink-0 ${
                  isCharging ? 'text-emerald-400' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0">
                <div className="truncate text-[10px] text-slate-400">Charge MOS</div>
                <div className="font-mono text-xs font-medium text-white">
                  {telemetry.mosfets.charge ? 'ON' : 'OFF'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-1.5 border-x border-white/10 px-2">
              <Cpu
                className={`h-4 w-4 shrink-0 ${
                  telemetry.mosfets.balancer ? 'text-cyan-400' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0 text-center">
                <div className="truncate text-[10px] text-slate-400">Balancer</div>
                <div className="font-mono text-xs font-medium text-cyan-300">
                  {telemetry.mosfets.balancer
                    ? `${telemetry.balanceCurrentA.toFixed(2)}A`
                    : 'OFF'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 text-right">
              <div className="min-w-0">
                <div className="truncate text-[10px] text-slate-400">Discharge</div>
                <div className="font-mono text-xs font-medium text-white">
                  {telemetry.mosfets.discharge ? 'ON' : 'OFF'}
                </div>
              </div>
              <Zap
                className={`h-4 w-4 shrink-0 ${
                  isDischarging ? 'text-amber-400' : 'text-slate-400'
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right: Dual Calibrated Gauges & Mini Cell Spectrum */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F141F] lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Instrumen Kesehatan &amp; Kapasitas Pack
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sisa {telemetry.remainingAh.toFixed(1)} Ah · Kapasitas Aktual{' '}
              {telemetry.actualFullAh.toFixed(1)} Ah · {telemetry.cycleCount} Siklus
            </p>
          </div>
          <button
            onClick={onInspectHealth}
            className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 text-xs font-medium text-cyan-600 transition-colors hover:text-cyan-500 dark:text-cyan-400"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Detail Diagnostik</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Dual Arc Gauges */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <CalibratedArcGauge
            value={telemetry.socPercent}
            label="SOC"
            sublabel={`${telemetry.remainingAh.toFixed(1)} / ${telemetry.actualFullAh.toFixed(1)} Ah`}
            accentColor="#06B6D4"
          />
          <CalibratedArcGauge
            value={analysis.sohPercent}
            label="SOH"
            sublabel={`Predikat: ${analysis.grade}`}
            accentColor={
              analysis.sohPercent >= 90
                ? '#10B981'
                : analysis.sohPercent >= 80
                ? '#F59E0B'
                : '#F43F5E'
            }
          />
        </div>

        {/* Live Cell Balance Spectrum Strip */}
        <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800/90 dark:bg-[#090D16]">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Spektrum Tegangan {telemetry.cellCount} Sel
            </span>
            <button
              onClick={onInspectCells}
              className="font-mono text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
            >
              ΔV {analysis.deltaMv} mV · Lihat {telemetry.cellCount} Sel →
            </button>
          </div>

          <div
            className={`grid items-end gap-1 ${
              telemetry.cellCount >= 24
                ? 'grid-cols-12 sm:grid-cols-24'
                : telemetry.cellCount >= 20
                ? 'grid-cols-10 sm:grid-cols-20'
                : telemetry.cellCount >= 16
                ? 'grid-cols-8 sm:grid-cols-16'
                : 'grid-cols-8'
            }`}
          >
            {telemetry.cells.map((cell) => {
              const heightPct = Math.max(
                18,
                Math.min(100, ((cell.voltage - vMin) / (vMax - vMin)) * 100)
              );
              const isMax = cell.index === analysis.maxCell.index;
              const isMin = cell.index === analysis.minCell.index;

              return (
                <div
                  key={cell.index}
                  title={`Sel #${cell.index}: ${cell.voltage.toFixed(3)} V`}
                  className="flex flex-col items-center gap-1"
                >
                  <div className="flex h-12 w-full items-end justify-center rounded-sm bg-slate-200/70 p-0.5 dark:bg-slate-800/80">
                    <div
                      className={`w-full rounded-sm transition-all duration-200 ${
                        isMin && analysis.deltaMv > 30
                          ? 'bg-rose-500'
                          : isMax
                          ? 'bg-cyan-400'
                          : isMin
                          ? 'bg-amber-400'
                          : 'bg-emerald-500/85'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[9px] text-slate-500 dark:text-slate-400">
                    {cell.index}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
