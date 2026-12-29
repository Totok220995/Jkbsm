import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Bluetooth,
  BluetoothConnected,
  Cpu,
  History,
  LayoutGrid,
  MonitorSmartphone,
  Moon,
  Pause,
  Play,
  ShieldCheck,
  Sun,
  Thermometer,
  Zap,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { CellMatrixView } from './components/CellMatrixView';
import { GesitsBridgePanel } from './components/GesitsBridgePanel';
import { HealthDiagnosticsView } from './components/HealthDiagnosticsView';
import { HistorySnapshotsView } from './components/HistorySnapshotsView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallModal';
import { PackHeroCockpit } from './components/PackHeroCockpit';
import { TelemetryTrendChart } from './components/TelemetryCharts';
import { useGesitsDisplayBle } from './hooks/useGesitsDisplayBle';
import { useJkBmsConnection } from './hooks/useJkBmsConnection';
import { SIMULATION_PRESETS } from './services/jkBmsSimulator';
import { BatteryChemistry, HealthSnapshot, SimulationPresetId } from './types/bms';
import { analyzeBatteryHealth } from './utils/healthAnalysis';

type ActiveTab = 'overview' | 'cells' | 'health' | 'history';

const SNAPSHOT_STORAGE_KEY = 'jk_volt_snapshots_v1';
const THEME_STORAGE_KEY = 'jk_volt_theme_v1';
const NOMINAL_AH_STORAGE_KEY = 'jk_volt_nominal_ah_v1';

function loadSnapshots(): HealthSnapshot[] {
  try {
    const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });
  const [snapshots, setSnapshots] = useState<HealthSnapshot[]>(loadSnapshots);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [customNominalAh, setCustomNominalAh] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem(NOMINAL_AH_STORAGE_KEY);
      if (!saved) return null;
      const parsed = parseFloat(saved);
      return !Number.isNaN(parsed) && parsed > 0 ? parsed : null;
    } catch {
      return null;
    }
  });
  const [showGesitsBridge, setShowGesitsBridge] = useState(false);

  const {
    mode,
    presetId,
    selectPreset,
    telemetry,
    history,
    isPaused,
    setIsPaused,
    bleError,
    clearBleError,
    connectBle,
    disconnectBle,
    toggleMosfet,
    bleChemistry,
    setBleChemistry,
  } = useJkBmsConnection();

  const effectiveTelemetry = useMemo(() => {
    if (customNominalAh && customNominalAh > 0) {
      return { ...telemetry, nominalAh: customNominalAh };
    }
    return telemetry;
  }, [telemetry, customNominalAh]);

  const analysis = useMemo(
    () => analyzeBatteryHealth(effectiveTelemetry),
    [effectiveTelemetry]
  );

  const gesits = useGesitsDisplayBle(effectiveTelemetry, analysis);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage quota
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshots));
    } catch {
      // ignore storage quota
    }
  }, [snapshots]);

  useEffect(() => {
    try {
      if (customNominalAh && customNominalAh > 0) {
        localStorage.setItem(NOMINAL_AH_STORAGE_KEY, String(customNominalAh));
      } else {
        localStorage.removeItem(NOMINAL_AH_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota
    }
  }, [customNominalAh]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const handleCaptureSnapshot = (note?: string) => {
    const entry: HealthSnapshot = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      deviceName: telemetry.deviceName,
      source: mode === 'ble-connected' ? 'BLE' : 'Simulasi',
      chemistry: telemetry.chemistry,
      cellCount: effectiveTelemetry.cellCount,
      sohPercent: analysis.sohPercent,
      socPercent: effectiveTelemetry.socPercent,
      packVoltage: effectiveTelemetry.packVoltage,
      deltaMv: analysis.deltaMv,
      cycleCount: effectiveTelemetry.cycleCount,
      actualFullAh: effectiveTelemetry.actualFullAh,
      nominalAh: effectiveTelemetry.nominalAh,
      mosTempC: effectiveTelemetry.mosTempC,
      grade: analysis.grade,
      note,
    };
    setSnapshots((prev) => [entry, ...prev].slice(0, 100));
    showToast('Log kesehatan baterai berhasil disimpan.');
  };

  const handleDeleteSnapshot = (id: string) => {
    setSnapshots((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearAllSnapshots = () => {
    setSnapshots([]);
    showToast('Semua riwayat log dihapus.');
  };

  const navItems: Array<{ id: ActiveTab; label: string; shortLabel: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Ringkasan', shortLabel: 'Ringkasan', icon: <Activity className="h-5 w-5" /> },
    { id: 'cells', label: 'Sel & Balance', shortLabel: 'Sel', icon: <LayoutGrid className="h-5 w-5" /> },
    { id: 'health', label: 'Kesehatan', shortLabel: 'SOH', icon: <ShieldCheck className="h-5 w-5" /> },
    { id: 'history', label: 'Riwayat', shortLabel: 'Riwayat', icon: <History className="h-5 w-5" /> },
  ];

  const isCharging = telemetry.current > 0.2;
  const isDischarging = telemetry.current < -0.2;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#07090E] dark:text-slate-100">
      {/* Top Bar Contract: 3 zones (Brand Logo + Wordmark · Nav Links · Primary Action) */}
      <header style={{ paddingTop: 'var(--safe-area-inset-top, env(safe-area-inset-top))' }} className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-[#07090E]/90">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Custom Logo + Single-line Brand Wordmark */}
          <button
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
          >
            <BrandLogo size="sm" />
            <span>JK Volt</span>
          </button>

          {/* Zone 2: 4 single-line nav links (Desktop) */}
          <nav className="hidden items-center gap-7 md:flex" aria-label="Navigasi Utama">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[40px] whitespace-nowrap shrink-0 border-b-2 text-sm font-medium transition-colors ${
                  activeTab === item.id
                    ? 'border-cyan-500 text-slate-900 dark:text-cyan-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            {mode === 'ble-connected' ? (
              <button
                onClick={disconnectBle}
                className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-500"
              >
                <BluetoothConnected className="h-4 w-4" />
                <span>Putuskan BMS</span>
              </button>
            ) : (
              <button
                onClick={connectBle}
                disabled={mode === 'ble-connecting'}
                className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-cyan-500 disabled:opacity-60"
              >
                <Bluetooth className="h-4 w-4" />
                <span>{mode === 'ble-connecting' ? 'Memindai...' : 'Hubungkan BMS'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1400px] px-4 pb-24 pt-5 sm:px-6 md:pb-12">
        {/* Workspace Toolbar (Controls live below header) */}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0F141F] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {mode === 'ble-connected' ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Terhubung BLE: {telemetry.deviceName}
              </span>
            ) : (
              <span className="font-medium text-cyan-600 dark:text-cyan-400">
                ● Mode Simulasi Aktif
              </span>
            )}
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-mono text-slate-600 dark:text-slate-300">
              {telemetry.model} ({telemetry.cellCount}S {telemetry.chemistry})
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 dark:text-slate-400">{telemetry.firmwareVersion}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'ble-connected' ? (
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>Kimia Sel:</span>
                <select
                  value={bleChemistry}
                  onChange={(e) => setBleChemistry(e.target.value as BatteryChemistry)}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="LiFePO4">LiFePO4 (3.2V)</option>
                  <option value="Li-ion">Li-ion / NMC (3.7V)</option>
                  <option value="LTO">LTO (2.4V)</option>
                </select>
              </label>
            ) : (
              <select
                aria-label="Pilih skenario pack JK BMS"
                value={presetId}
                onChange={(e) => selectPreset(e.target.value as SimulationPresetId)}
                className="min-h-[40px] max-w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {SIMULATION_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} — {preset.subtitle}
                  </option>
                ))}
              </select>
            )}

            <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span className="whitespace-nowrap">Kapasitas:</span>
              <input
                type="number"
                min={1}
                max={2000}
                step="1"
                value={customNominalAh ?? ''}
                placeholder={`Auto (${telemetry.nominalAh.toFixed(0)}Ah)`}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setCustomNominalAh(!Number.isNaN(val) && val > 0 ? val : null);
                }}
                aria-label="Referensi Kapasitas Ah (kosongkan untuk otomatis dari BMS)"
                className="min-h-[40px] w-28 rounded-xl border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {customNominalAh !== null && (
                <button
                  type="button"
                  onClick={() => setCustomNominalAh(null)}
                  className="min-h-[36px] whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-2 text-[11px] font-medium text-cyan-600 hover:bg-slate-50 dark:border-slate-700 dark:text-cyan-400 dark:hover:bg-slate-800"
                >
                  Auto
                </button>
              )}
            </label>

            {mode === 'simulation' && (
              <button
                onClick={() => setIsPaused((p) => !p)}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span>{isPaused ? 'Lanjut' : 'Jeda'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGesitsBridge(true)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                gesits.status === 'connected'
                  ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/60'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <MonitorSmartphone className="h-3.5 w-3.5 text-cyan-500" />
              <span>
                {gesits.status === 'connected' ? '● Gesits Terhubung' : 'Display Gesits'}
              </span>
            </button>

            <button
              onClick={() => setIsDark((d) => !d)}
              aria-label="Ubah tema terang atau gelap"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <PWAInstallButton />
          </div>
        </div>

        {/* BLE Error Notice */}
        {bleError && (
          <div className="mb-6 flex items-start justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
            <div>
              <p className="font-semibold">Informasi Koneksi Bluetooth JK BMS</p>
              <p className="mt-1 leading-relaxed">{bleError}</p>
            </div>
            <button
              onClick={clearBleError}
              className="min-h-[36px] whitespace-nowrap shrink-0 rounded-lg px-3 py-1 font-medium underline hover:no-underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Active Tab View */}
        <div key={activeTab} className="animate-tab-enter">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Hero Pack Cockpit with Hardware Visual, Gauges & Cell Spectrum */}
              <PackHeroCockpit
                telemetry={effectiveTelemetry}
                analysis={analysis}
                onInspectCells={() => setActiveTab('cells')}
                onInspectHealth={() => setActiveTab('health')}
              />

              {/* 4 Calibrated Telemetry Metrics */}
              <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div
                  style={{ animationDelay: '0ms' }}
                  className="animate-card-enter rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0F141F] dark:hover:border-cyan-500/40"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Tegangan Rata-rata Sel</span>
                    <BatteryCharging className="h-4 w-4 text-cyan-500" />
                  </div>
                  <div className="mt-2.5 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {analysis.avgCellVoltage.toFixed(3)}
                    <span className="ml-1.5 text-xs font-normal text-slate-400">V</span>
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    Min {analysis.minCell.voltage.toFixed(3)}V · Maks {analysis.maxCell.voltage.toFixed(3)}V
                  </div>
                </div>

                <div
                  style={{ animationDelay: '55ms' }}
                  className="animate-card-enter rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0F141F] dark:hover:border-cyan-500/40"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Arus &amp; Daya</span>
                    <Zap className="h-4 w-4 text-amber-500" />
                  </div>
                  <div
                    className={`mt-2.5 font-mono text-2xl font-bold ${
                      isCharging
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : isDischarging
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {telemetry.current >= 0 ? '+' : ''}
                    {telemetry.current.toFixed(1)}
                    <span className="ml-1.5 text-xs font-normal text-slate-400">A</span>
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    Daya: {telemetry.powerWatts >= 0 ? '+' : ''}
                    {telemetry.powerWatts} W
                  </div>
                </div>

                <div
                  style={{ animationDelay: '110ms' }}
                  className="animate-card-enter rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0F141F] dark:hover:border-cyan-500/40"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Selisih Sel (ΔV)</span>
                    <Cpu className={`h-4 w-4 text-cyan-500 ${telemetry.mosfets.balancer ? 'animate-spin-slow' : ''}`} />
                  </div>
                  <div
                    className={`mt-2.5 font-mono text-2xl font-bold ${
                      analysis.deltaMv <= 15
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : analysis.deltaMv <= 40
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {analysis.deltaMv}
                    <span className="ml-1.5 text-xs font-normal text-slate-400">mV</span>
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    Balance: {telemetry.balanceCurrentA.toFixed(2)} A · IR {analysis.avgResistanceMohm.toFixed(1)} mΩ
                  </div>
                </div>

                <div
                  style={{ animationDelay: '165ms' }}
                  className="animate-card-enter rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0F141F] dark:hover:border-cyan-500/40"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Suhu Sensor BMS</span>
                    <Thermometer className="h-4 w-4 text-rose-500" />
                  </div>
                  <div className="mt-2.5 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {telemetry.mosTempC.toFixed(1)}
                    <span className="ml-1.5 text-xs font-normal text-slate-400">°C</span>
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    MOS · T1 {telemetry.temp1C.toFixed(1)}°C · T2 {telemetry.temp2C.toFixed(1)}°C
                  </div>
                </div>
              </section>

              {/* Telemetry Trend Chart + MOSFET Control Panel */}
              <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F141F] lg:col-span-8">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Grafik Tegangan &amp; Arus Real-Time
                    </h2>
                    <button
                      onClick={() => handleCaptureSnapshot()}
                      className="min-h-[36px] whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 active:scale-[0.98] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Simpan Snapshot
                    </button>
                  </div>
                  <TelemetryTrendChart history={history} />
                </div>

                {/* MOSFET & Active Balancer Switches */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F141F] lg:col-span-4">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Kontrol MOSFET &amp; Active Balancer
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Aktifkan atau matikan jalur pengisian, beban, dan penyeimbang aktif JK BMS.
                  </p>

                  <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                    {(
                      [
                        {
                          key: 'charge',
                          label: 'Charge MOSFET',
                          sub: telemetry.mosfets.charge ? '● Mengizinkan pengisian' : '✖ Jalur charge diputus',
                        },
                        {
                          key: 'discharge',
                          label: 'Discharge MOSFET',
                          sub: telemetry.mosfets.discharge ? '● Mengizinkan beban keluar' : '✖ Jalur beban diputus',
                        },
                        {
                          key: 'balancer',
                          label: 'Active Balancer',
                          sub: telemetry.mosfets.balancer
                            ? `● Aktif (${telemetry.balanceCurrentA.toFixed(2)} A)`
                            : '● Nonaktif',
                        },
                      ] as const
                    ).map((item) => {
                      const active = telemetry.mosfets[item.key];
                      return (
                        <div key={item.key} className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1">
                          <div>
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                              {item.label}
                            </div>
                            <div
                              className={`mt-0.5 text-xs ${
                                active
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {item.sub}
                            </div>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            aria-label={item.label}
                            onClick={() => toggleMosfet(item.key)}
                            className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                              active
                                ? 'border-cyan-500 bg-cyan-600'
                                : 'border-slate-300 bg-slate-200 dark:border-slate-700 dark:bg-slate-800'
                            }`}
                          >
                            <span
                              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                                active ? 'translate-x-7' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <button
                      onClick={() => setActiveTab('cells')}
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Lihat Semua {telemetry.cellCount} Tegangan Sel
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'cells' && (
            <CellMatrixView telemetry={effectiveTelemetry} analysis={analysis} />
          )}

          {activeTab === 'health' && (
            <HealthDiagnosticsView
              telemetry={effectiveTelemetry}
              analysis={analysis}
              onSaveSnapshot={() => handleCaptureSnapshot()}
            />
          )}

          {activeTab === 'history' && (
            <HistorySnapshotsView
              snapshots={snapshots}
              onCaptureSnapshot={handleCaptureSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onClearAll={handleClearAllSnapshots}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Navigasi Mobile"
        className="pb-safe fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#07090E]/95 md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-cyan-600 dark:text-cyan-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Confirmation */}
      {toastMessage && (
        <div className="fixed bottom-20 right-4 z-50 rounded-xl border border-cyan-500/40 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:bg-slate-800 md:bottom-5">
          {toastMessage}
        </div>
      )}

      <GesitsBridgePanel
        isOpen={showGesitsBridge}
        onClose={() => setShowGesitsBridge(false)}
        telemetry={effectiveTelemetry}
        analysis={analysis}
        status={gesits.status}
        deviceName={gesits.deviceName}
        error={gesits.error}
        onClearError={gesits.clearError}
        serviceUuid={gesits.serviceUuid}
        setServiceUuid={gesits.setServiceUuid}
        charUuid={gesits.charUuid}
        setCharUuid={gesits.setCharUuid}
        streamTextEnabled={gesits.streamTextEnabled}
        setStreamTextEnabled={gesits.setStreamTextEnabled}
        streamImageEnabled={gesits.streamImageEnabled}
        setStreamImageEnabled={gesits.setStreamImageEnabled}
        lastSentLabel={gesits.lastSentLabel}
        onConnect={gesits.connect}
        onDisconnect={gesits.disconnect}
        onSendNow={() => void gesits.sendMapsFrame()}
      />

      <OfflineIndicator />
    </div>
  );
}
