import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setShowGuide(true);
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        onClick={handleClick}
        className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Download className="h-3.5 w-3.5 text-cyan-500" />
        <span>{isInstallable ? 'Install Aplikasi' : 'Pasang di HP'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#0F141F]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-500">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Pasang JK Volt Monitor di HP
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Berjalan penuh seperti APK &amp; bisa dipakai offline
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <li>1. Buka aplikasi ini melalui browser <strong>Safari</strong> di iPhone/iPad.</li>
                <li>2. Ketuk tombol <strong>Bagikan (Share)</strong> di bar bawah Safari.</li>
                <li>3. Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
                <li>4. Catatan: Safari iOS belum mendukung Web Bluetooth BLE, gunakan Android Chrome untuk koneksi langsung ke JK BMS.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <li>1. Buka URL aplikasi ini menggunakan <strong>Google Chrome</strong> di HP Android Anda.</li>
                <li>2. Ketuk menu titik tiga (⋮) di pojok kanan atas Chrome.</li>
                <li>3. Pilih <strong>Tambahkan ke layar utama / Install app</strong>.</li>
                <li>4. Ikon <strong>JK Monitor</strong> akan muncul di laci aplikasi Android Anda (PWA Standalone) dan mendukung koneksi Bluetooth BLE langsung ke JK BMS.</li>
              </ol>
            )}

            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500 px-3 py-2 text-xs font-medium text-white shadow-lg md:bottom-4">
      <span>Mode Offline — Menggunakan cache lokal</span>
    </div>
  );
};
