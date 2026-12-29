import React, { useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { HealthSnapshot } from '../types/bms';

interface HistorySnapshotsViewProps {
  snapshots: HealthSnapshot[];
  onCaptureSnapshot: (note?: string) => void;
  onDeleteSnapshot: (id: string) => void;
  onClearAll: () => void;
}

export const HistorySnapshotsView: React.FC<HistorySnapshotsViewProps> = ({
  snapshots,
  onCaptureSnapshot,
  onDeleteSnapshot,
  onClearAll,
}) => {
  const [noteInput, setNoteInput] = useState('');

  const handleCapture = (e: React.FormEvent) => {
    e.preventDefault();
    onCaptureSnapshot(noteInput.trim() || undefined);
    setNoteInput('');
  };

  const exportCsv = () => {
    if (snapshots.length === 0) return;
    const headers = [
      'Waktu',
      'Perangkat',
      'Sumber',
      'Kimia',
      'Sel',
      'SOH (%)',
      'SOC (%)',
      'Tegangan Pack (V)',
      'Delta V (mV)',
      'Siklus',
      'Kapasitas Aktual (Ah)',
      'Kapasitas Nominal (Ah)',
      'Suhu MOS (C)',
      'Status',
      'Catatan',
    ];
    const rows = snapshots.map((s) => [
      new Date(s.createdAt).toISOString(),
      s.deviceName,
      s.source,
      s.chemistry,
      `${s.cellCount}S`,
      s.sohPercent.toFixed(1),
      s.socPercent,
      s.packVoltage.toFixed(2),
      s.deltaMv,
      s.cycleCount,
      s.actualFullAh.toFixed(1),
      s.nominalAh.toFixed(0),
      s.mosTempC.toFixed(1),
      s.grade,
      (s.note ?? '').replace(/"/g, '""'),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${v}"`).join(','))].join(
      '\n'
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jk-bms-health-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Riwayat Log Kesehatan Baterai
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Tersimpan lokal di perangkat Anda untuk memantau tren degradasi SOH dan ΔV sel dari waktu ke waktu.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            disabled={snapshots.length === 0}
            className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Unduh CSV
          </button>
          {snapshots.length > 0 && (
            <button
              onClick={onClearAll}
              className="min-h-[44px] whitespace-nowrap shrink-0 rounded-xl border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              Hapus Semua
            </button>
          )}
        </div>
      </div>

      {/* Capture Form */}
      <form
        onSubmit={handleCapture}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F141F] sm:flex-row"
      >
        <input
          type="text"
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder="Tambahkan catatan (mis. Setelah Top Balancing 3.55V)"
          className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-cyan-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-cyan-500 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Catat Snapshot Sekarang
        </button>
      </form>

      {/* Snapshot Table / Cards */}
      {snapshots.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0F141F]">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Belum ada catatan riwayat kesehatan baterai
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Klik &ldquo;Catat Snapshot Sekarang&rdquo; untuk menyimpan kondisi SOH, tegangan pack, dan ΔV sel saat ini.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F141F]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Waktu</th>
                  <th className="px-4 py-3 font-medium">BMS / Pack</th>
                  <th className="px-4 py-3 font-medium text-right">SOH</th>
                  <th className="px-4 py-3 font-medium text-right">Tegangan</th>
                  <th className="px-4 py-3 font-medium text-right">ΔV Sel</th>
                  <th className="px-4 py-3 font-medium text-right">Siklus</th>
                  <th className="px-4 py-3 font-medium">Catatan</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {snapshots.map((snap) => (
                  <tr key={snap.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                      {new Date(snap.createdAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {snap.deviceName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {snap.cellCount}S {snap.chemistry} · {snap.source}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-cyan-600 dark:text-cyan-400">
                      {snap.sohPercent.toFixed(1)}%
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-800 dark:text-slate-200">
                      {snap.packVoltage.toFixed(2)} V
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-800 dark:text-slate-200">
                      {snap.deltaMv} mV
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-600 dark:text-slate-300">
                      {snap.cycleCount}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-slate-600 dark:text-slate-300">
                      {snap.note || snap.grade}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => onDeleteSnapshot(snap.id)}
                        aria-label="Hapus snapshot"
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
