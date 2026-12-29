import { Capacitor } from '@capacitor/core';
import { BleClient } from '@capacitor-community/bluetooth-le';
import { useCallback, useEffect, useRef, useState } from 'react';
import { HealthAnalysis, JkBmsTelemetry } from '../types/bms';

export const DEFAULT_GESITS_SERVICE_UUID = '0000fff1-0000-1000-8000-00805f9b34fb';
export const DEFAULT_GESITS_CHAR_UUID = '0000fff2-0000-1000-8000-00805f9b34fb';

const STORAGE_SVC_KEY = 'jk_volt_gesits_svc_uuid';
const STORAGE_CHAR_KEY = 'jk_volt_gesits_char_uuid';

interface WebBleChar extends EventTarget {
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue: (value: BufferSource) => Promise<void>;
}

interface WebBleDevice extends EventTarget {
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryService: (uuid: string) => Promise<{
        getCharacteristic: (uuid: string) => Promise<WebBleChar>;
      }>;
    }>;
    disconnect: () => void;
  };
}

export type GesitsConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export function renderGesitsCardToCanvas(
  canvas: HTMLCanvasElement,
  telemetry: JkBmsTelemetry,
  analysis: HealthAnalysis
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = 350;
  const h = 220;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;

  // Obsidian cockpit background
  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, w, h);

  // Header strip
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, w, 34);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.lineTo(w, 34);
  ctx.stroke();

  ctx.fillStyle = '#22D3EE';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('JK VOLT × GESITS', 12, 22);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '11px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${telemetry.cellCount}S ${telemetry.chemistry} · ${telemetry.nominalAh.toFixed(0)}Ah`, w - 12, 22);
  ctx.textAlign = 'left';

  // Left Circular Arc Gauge: JK BMS SOC %
  const cx = 74;
  const cy = 96;
  const r = 44;
  const startAng = Math.PI * 0.78;
  const sweepAng = Math.PI * 1.44;
  const socFrac = Math.max(0, Math.min(1, telemetry.socPercent / 100));

  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAng, startAng + sweepAng);
  ctx.stroke();

  ctx.strokeStyle =
    telemetry.socPercent >= 40 ? '#10B981' : telemetry.socPercent >= 20 ? '#F59E0B' : '#F43F5E';
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAng, startAng + sweepAng * socFrac);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${telemetry.socPercent}%`, cx, cy + 7);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '10px sans-serif';
  ctx.fillText('JK BMS SOC', cx, cy + 25);

  // Right Telemetry Block: Voltage, Current, Power kW Bar
  ctx.textAlign = 'right';
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`${telemetry.packVoltage.toFixed(1)} V`, w - 14, 72);

  const curStr = `${telemetry.current >= 0 ? '+' : ''}${telemetry.current.toFixed(1)} A`;
  ctx.fillStyle = telemetry.current >= 0 ? '#34D399' : '#FBBF24';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(curStr, w - 14, 98);

  const kw = Math.abs(telemetry.powerWatts) / 1000;
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '11px monospace';
  ctx.fillText(`${kw.toFixed(2)} kW · Sisa ${telemetry.remainingAh.toFixed(1)}Ah`, w - 14, 118);

  // Power bar
  const pbX = 148;
  const pbY = 128;
  const pbW = 188;
  const pbH = 7;
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(pbX, pbY, pbW, pbH);
  ctx.fillStyle = telemetry.current >= 0 ? '#34D399' : '#22D3EE';
  ctx.fillRect(pbX, pbY, Math.round(Math.min(1, kw / 5) * pbW), pbH);
  ctx.textAlign = 'left';

  // Bottom Diagnostic Strip
  ctx.strokeStyle = '#1E293B';
  ctx.beginPath();
  ctx.moveTo(12, 152);
  ctx.lineTo(w - 12, 152);
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = '10px sans-serif';
  ctx.fillText('DELTA SEL', 14, 171);
  ctx.fillText('MIN / MAKS SEL', 112, 171);
  ctx.fillText('SOH / MOS', 248, 171);

  ctx.fillStyle =
    analysis.deltaMv <= 20 ? '#34D399' : analysis.deltaMv <= 45 ? '#FBBF24' : '#FB7185';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`${analysis.deltaMv}mV`, 14, 198);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(
    `${analysis.minCell.voltage.toFixed(2)}-${analysis.maxCell.voltage.toFixed(2)}V`,
    112,
    198
  );

  ctx.fillStyle = telemetry.mosTempC >= 55 ? '#FB7185' : '#E2E8F0';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`${analysis.sohPercent.toFixed(0)}% · ${telemetry.mosTempC.toFixed(0)}°C`, 248, 198);
}

export function useGesitsDisplayBle(
  telemetry: JkBmsTelemetry,
  analysis: HealthAnalysis
) {
  const [status, setStatus] = useState<GesitsConnectionStatus>('disconnected');
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serviceUuid, setServiceUuid] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_SVC_KEY) || DEFAULT_GESITS_SERVICE_UUID;
    } catch {
      return DEFAULT_GESITS_SERVICE_UUID;
    }
  });
  const [charUuid, setCharUuid] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_CHAR_KEY) || DEFAULT_GESITS_CHAR_UUID;
    } catch {
      return DEFAULT_GESITS_CHAR_UUID;
    }
  });
  const [streamTextEnabled, setStreamTextEnabled] = useState(true);
  const [streamImageEnabled, setStreamImageEnabled] = useState(true);
  const [lastSentLabel, setLastSentLabel] = useState<string | null>(null);

  const webDeviceRef = useRef<WebBleDevice | null>(null);
  const webCharRef = useRef<WebBleChar | null>(null);
  const nativeIdRef = useRef<string | null>(null);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const rotateIdxRef = useRef(0);
  const telemetryRef = useRef(telemetry);
  const analysisRef = useRef(analysis);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    telemetryRef.current = telemetry;
    analysisRef.current = analysis;
  }, [telemetry, analysis]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SVC_KEY, serviceUuid);
      localStorage.setItem(STORAGE_CHAR_KEY, charUuid);
    } catch {
      // ignore storage errors
    }
  }, [serviceUuid, charUuid]);

  const writeRawText = useCallback(
    async (text: string) => {
      const bytes = new TextEncoder().encode(text);
      if (nativeIdRef.current) {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        await BleClient.writeWithoutResponse(
          nativeIdRef.current,
          serviceUuid.trim(),
          charUuid.trim(),
          view
        );
        return;
      }
      const char = webCharRef.current;
      if (!char) throw new Error('Display Gesits belum terhubung.');
      if (char.writeValueWithoutResponse) {
        await char.writeValueWithoutResponse(bytes);
      } else {
        await char.writeValue(bytes);
      }
    },
    [serviceUuid, charUuid]
  );

  const enqueueWrite = useCallback((fn: () => Promise<void>) => {
    const next = writeQueueRef.current.then(fn, fn);
    writeQueueRef.current = next.catch(() => {});
    return next;
  }, []);

  const sendNavLine = useCallback(async () => {
    const t = telemetryRef.current;
    const a = analysisRef.current;
    const lines = [
      `SOC ${t.socPercent}% ${t.packVoltage.toFixed(1)}V`,
      `${t.current >= 0 ? '+' : ''}${t.current.toFixed(1)}A dV:${a.deltaMv}mV`,
      `SOH ${a.sohPercent.toFixed(0)}% MOS ${t.mosTempC.toFixed(0)}C`,
    ];
    const line = lines[rotateIdxRef.current % lines.length].slice(0, 20);
    rotateIdxRef.current += 1;
    await enqueueWrite(async () => {
      await writeRawText(`AT+NAV="${line}"\r\n`);
      setLastSentLabel(`AT+NAV: ${line}`);
    });
  }, [enqueueWrite, writeRawText]);

  const sendMapsFrame = useCallback(async () => {
    const canvas = canvasRef.current ?? document.createElement('canvas');
    canvasRef.current = canvas;
    renderGesitsCardToCanvas(canvas, telemetryRef.current, analysisRef.current);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.55);
    const b64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
    const chunkSize = 100;

    await enqueueWrite(async () => {
      await writeRawText('AT+MAPS="');
      await new Promise((r) => setTimeout(r, 40));
      for (let i = 0; i < b64.length; i += chunkSize) {
        if (!nativeIdRef.current && !webCharRef.current) return;
        await writeRawText(b64.slice(i, i + chunkSize));
        await new Promise((r) => setTimeout(r, 28));
      }
      await writeRawText('"\r\n');
      setLastSentLabel(`AT+MAPS (${Math.ceil(b64.length / chunkSize)} paket)`);
    });
  }, [enqueueWrite, writeRawText]);

  const disconnect = useCallback(() => {
    if (nativeIdRef.current) {
      const id = nativeIdRef.current;
      nativeIdRef.current = null;
      void BleClient.disconnect(id).catch(() => {});
    }
    if (webDeviceRef.current?.gatt?.connected) {
      webDeviceRef.current.gatt.disconnect();
    }
    webDeviceRef.current = null;
    webCharRef.current = null;
    setStatus('disconnected');
    setDeviceName(null);
    setLastSentLabel(null);
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    const svc = serviceUuid.trim();
    const chr = charUuid.trim();
    if (!svc || !chr) {
      setError('Isi Service UUID dan Characteristic UUID Display Gesits terlebih dahulu.');
      return;
    }

    const isNative = Capacitor.isNativePlatform();
    if (!isNative && (typeof navigator === 'undefined' || !('bluetooth' in navigator))) {
      setError('Browser ini tidak mendukung Web Bluetooth. Gunakan Chrome Android atau versi APK.');
      return;
    }

    try {
      setStatus('connecting');
      if (isNative) {
        await BleClient.initialize();
        const dev = await BleClient.requestDevice({
          optionalServices: [svc],
        });
        nativeIdRef.current = dev.deviceId;
        setDeviceName(dev.name || 'Gesits MID');
        await BleClient.connect(dev.deviceId, () => {
          nativeIdRef.current = null;
          setStatus('disconnected');
          setDeviceName(null);
        });
      } else {
        const bt = (navigator as unknown as {
          bluetooth: {
            requestDevice: (opts: {
              acceptAllDevices: boolean;
              optionalServices: string[];
            }) => Promise<WebBleDevice>;
          };
        }).bluetooth;
        const dev = await bt.requestDevice({
          acceptAllDevices: true,
          optionalServices: [svc],
        });
        webDeviceRef.current = dev;
        setDeviceName(dev.name || 'Gesits MID');
        dev.addEventListener('gattserverdisconnected', () => {
          webCharRef.current = null;
          setStatus('disconnected');
          setDeviceName(null);
        });
        const server = await dev.gatt?.connect();
        if (!server) throw new Error('Gagal terhubung ke GATT Display Gesits.');
        const service = await server.getPrimaryService(svc);
        const char = await service.getCharacteristic(chr);
        webCharRef.current = char;
      }

      setStatus('connected');

      // Sync clock on Gesits MID
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      await enqueueWrite(() => writeRawText(`AT+TIME="${hh}${mm}"\r\n`));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungkan ke Display Gesits.';
      if (!msg.toLowerCase().includes('cancel')) {
        setError(msg);
      }
      setStatus('disconnected');
    }
  }, [charUuid, enqueueWrite, serviceUuid, writeRawText]);

  // Periodic streaming loop while connected to Gesits MID
  useEffect(() => {
    if (status !== 'connected') return;

    if (streamTextEnabled) {
      void sendNavLine().catch(() => {});
    }
    if (streamImageEnabled) {
      void sendMapsFrame().catch(() => {});
    }

    const navTimer = streamTextEnabled
      ? window.setInterval(() => {
          void sendNavLine().catch(() => {});
        }, 3000)
      : null;

    const mapsTimer = streamImageEnabled
      ? window.setInterval(() => {
          void sendMapsFrame().catch(() => {});
        }, 5500)
      : null;

    return () => {
      if (navTimer !== null) window.clearInterval(navTimer);
      if (mapsTimer !== null) window.clearInterval(mapsTimer);
    };
  }, [status, streamTextEnabled, streamImageEnabled, sendNavLine, sendMapsFrame]);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    status,
    deviceName,
    error,
    clearError: () => setError(null),
    serviceUuid,
    setServiceUuid,
    charUuid,
    setCharUuid,
    streamTextEnabled,
    setStreamTextEnabled,
    streamImageEnabled,
    setStreamImageEnabled,
    lastSentLabel,
    connect,
    disconnect,
    sendMapsFrame,
    sendNavLine,
  };
}
