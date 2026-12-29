import React, { useEffect, useRef, useState } from 'react';
import { Bluetooth, BluetoothConnected, MonitorSmartphone, Send, Settings2, X } from 'lucide-react';
import {
  DEFAULT_GESITS_CHAR_UUID,
  DEFAULT_GESITS_SERVICE_UUID,
  GesitsConnectionStatus,
  renderGesitsCardToCanvas,
} from '../hooks/useGesitsDisplayBle';
import { HealthAnalysis, JkBmsTelemetry } from '../types/bms';

interface GesitsBridgePanelProps {
  isOpen: boolean;
  onClose: () => void;
  telemetry: JkBmsTelemetry;
  analysis: HealthAnalysis;
  status: GesitsConnectionStatus;
  deviceName: string | null;
  error: string | null;
  onClearError: () => void;
  serviceUuid: string;
  setServiceUuid: (val: string) => void;
  charUuid: string;
  setCharUuid: (val: string) => void;
  streamTextEnabled: boolean;
  setStreamTextEnabled: (val: boolean) => void;
  streamImageEnabled: boolean;
  setStreamImageEnabled: (val: boolean) => void;
  lastSentLabel: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
  onSendNow: () => void;
}

export const GesitsBridgePanel: React.FC<GesitsBridgePanelProps> = ({
  isOpen,
  onClose,
  telemetry,
  analysis,
  status,
  deviceName,
  error,
  onClearError,
  serviceUuid,
  setServiceUuid,
  charUuid,
  setCharUuid,
  streamTextEnabled,
  setStreamTextEnabled,
  streamImageEnabled,
  setStreamImageEnabled,
  lastSentLabel,
  onConnect,
  onDisconnect,
  onSendNow,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showUuidConfig, setShowUuidConfig] = useState(false);

  useEffect(() => {
    if (!isOpen || !previewCanvasRef.current) return;
    renderGesitsCardToCanvas(previewCanvasRef.current, telemetry, analysis);
  }, [isOpen, telemetry, analysis]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#0F141F]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-500">
              <MonitorSmartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Kirim ke Display Gesits (BLE 2)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Koneksi Bluetooth kedua paralel ke speedometer MID Gesits (<span className="font-mono">AT+NAV</span> &amp; <span className="font-mono">AT+MAPS</span>)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Tutup panel Gesits"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live 350x220 Preview Canvas */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-950 p-3 dark:border-slate-800">
          <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>Pratinjau Frame Display Gesits (350×220 JPEG)</span>
            <span className="font-mono">
              {status === 'connected' ? `● ${deviceName || 'MID Terhubung'}` : '● Belum Terhubung'}
            </span>
          </div>
          <canvas
            ref={previewCanvasRef}
            width={350}
            height={220}
            className="mx-auto w-full max-w-[350px] rounded-lg border border-slate-800"
          />
          {lastSentLabel && (
            <div className="mt-2 font-mono text-[11px] text-cyan-400">
              Terkirim: {lastSentLabel}
            </div>
          )}
        </div>

        {error && (
          <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
            <span>{error}</span>
            <button onClick={onClearError} className="font-medium underline">
              Tutup
            </button>
          </div>
        )}

        {/* Stream Options */}
        <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 px-3.5 dark:divide-slate-800 dark:border-slate-800">
          <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 py-2 text-xs">
            <div>
              <div className="font-medium text-slate-900 dark:text-slate-100">
                Teks Info Baterai (<span className="font-mono">AT+NAV</span>)
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                Putar info SOC, Tegangan, Arus, ΔV &amp; Suhu tiap 3 detik
              </div>
            </div>
            <input
              type="checkbox"
              checked={streamTextEnabled}
              onChange={(e) => setStreamTextEnabled(e.target.checked)}
              className="h-4 w-4 accent-cyan-500"
            />
          </label>

          <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 py-2 text-xs">
            <div>
              <div className="font-medium text-slate-900 dark:text-slate-100">
                Gambar Panel BMS (<span className="font-mono">AT+MAPS</span>)
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                Kirim tampilan kartu JK Volt 350×220 ke panel peta speedometer
              </div>
            </div>
            <input
              type="checkbox"
              checked={streamImageEnabled}
              onChange={(e) => setStreamImageEnabled(e.target.checked)}
              className="h-4 w-4 accent-cyan-500"
            />
          </label>
        </div>

        {/* UUID Settings Accordion */}
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowUuidConfig((s) => !s)}
            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>{showUuidConfig ? 'Sembunyikan UUID BLE Gesits' : 'Atur UUID BLE Gesits (Default FFF1/FFF2)'}</span>
          </button>

          {showUuidConfig && (
            <div className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/70">
              <label className="block text-[11px] text-slate-600 dark:text-slate-300">
                Service UUID
                <input
                  type="text"
                  value={serviceUuid}
                  onChange={(e) => setServiceUuid(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <label className="block text-[11px] text-slate-600 dark:text-slate-300">
                Write Characteristic UUID
                <input
                  type="text"
                  value={charUuid}
                  onChange={(e) => setCharUuid(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setServiceUuid(DEFAULT_GESITS_SERVICE_UUID);
                  setCharUuid(DEFAULT_GESITS_CHAR_UUID);
                }}
                className="text-[11px] font-medium text-cyan-600 hover:underline dark:text-cyan-400"
              >
                Reset ke Default (FFF1 / FFF2)
              </button>
            </div>
          )}
        </div>

        {/* Info hardware MID */}
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
          Bluetooth MID bawaan Gesits mengisi slot teks (<span className="font-mono">AT+NAV</span>) dan panel gambar <span className="font-mono">350×220</span> (<span className="font-mono">AT+MAPS</span>) pada speedometer motor tanpa mengubah firmware pabrik.
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {status === 'connected' ? (
            <>
              <button
                onClick={onSendNow}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-medium text-white hover:bg-cyan-500"
              >
                <Send className="h-4 w-4" />
                <span>Kirim Frame Sekarang</span>
              </button>
              <button
                onClick={onDisconnect}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-300 px-4 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/70 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <BluetoothConnected className="h-4 w-4" />
                <span>Putuskan Display</span>
              </button>
            </>
          ) : (
            <button
              onClick={onConnect}
              disabled={status === 'connecting'}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-60"
            >
              <Bluetooth className="h-4 w-4" />
              <span>{status === 'connecting' ? 'Memindai Display Gesits...' : 'Hubungkan Display Gesits'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
