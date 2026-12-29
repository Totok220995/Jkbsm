import { Capacitor } from '@capacitor/core';
import { BleClient } from '@capacitor-community/bluetooth-le';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildJkCommand,
  JK_BLE_CHARACTERISTIC_UUID,
  JK_BLE_SERVICE_UUID,
  JK_CMD,
  JkBleFrameAccumulator,
  parseCellInfoFrame,
  parseDeviceInfoFrame,
  ParsedDeviceMeta,
} from '../services/jkBmsProtocol';
import { generateSimulatedTelemetry } from '../services/jkBmsSimulator';
import {
  BatteryChemistry,
  ConnectionMode,
  JkBmsTelemetry,
  MosfetState,
  SimulationPresetId,
  TelemetryPoint,
} from '../types/bms';

interface WebBleCharacteristic extends EventTarget {
  value?: DataView;
  startNotifications: () => Promise<WebBleCharacteristic>;
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValue: (value: BufferSource) => Promise<void>;
}

interface WebBleService {
  getCharacteristic: (uuid: string) => Promise<WebBleCharacteristic>;
}

interface WebBleGattServer {
  connected: boolean;
  connect: () => Promise<WebBleGattServer>;
  disconnect: () => void;
  getPrimaryService: (uuid: string) => Promise<WebBleService>;
}

interface WebBleDevice extends EventTarget {
  name?: string;
  gatt?: WebBleGattServer;
}

interface NavigatorBluetooth {
  requestDevice: (options: {
    filters?: Array<{ namePrefix?: string; services?: string[] }>;
    acceptAllDevices?: boolean;
    optionalServices?: string[];
  }) => Promise<WebBleDevice>;
}

const MAX_HISTORY_POINTS = 40;

function formatTimeShort(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function calcDeltaMv(t: JkBmsTelemetry): number {
  let min = t.cells[0]?.voltage ?? 0;
  let max = min;
  for (const c of t.cells) {
    if (c.voltage < min) min = c.voltage;
    if (c.voltage > max) max = c.voltage;
  }
  return Math.round((max - min) * 1000);
}

export function useJkBmsConnection() {
  const [mode, setMode] = useState<ConnectionMode>('simulation');
  const [presetId, setPresetId] = useState<SimulationPresetId>('lfp-24s-100ah');
  const [simMosfets, setSimMosfets] = useState<MosfetState>({
    charge: true,
    discharge: true,
    balancer: true,
  });
  const [bleChemistry, setBleChemistry] = useState<BatteryChemistry>('LiFePO4');
  const [isPaused, setIsPaused] = useState(false);
  const [bleError, setBleError] = useState<string | null>(null);

  const [telemetry, setTelemetry] = useState<JkBmsTelemetry>(() =>
    generateSimulatedTelemetry('lfp-24s-100ah', 0, {
      charge: true,
      discharge: true,
      balancer: true,
    })
  );
  const [history, setHistory] = useState<TelemetryPoint[]>(() => {
    const initial = generateSimulatedTelemetry('lfp-24s-100ah', 0, {
      charge: true,
      discharge: true,
      balancer: true,
    });
    return [
      {
        timeLabel: formatTimeShort(initial.timestamp),
        timestamp: initial.timestamp,
        packVoltage: initial.packVoltage,
        current: initial.current,
        deltaMv: calcDeltaMv(initial),
        mosTempC: initial.mosTempC,
      },
    ];
  });

  const tickRef = useRef(1);
  const bleDeviceRef = useRef<WebBleDevice | null>(null);
  const bleCharRef = useRef<WebBleCharacteristic | null>(null);
  const nativeDeviceIdRef = useRef<string | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const accumulatorRef = useRef(new JkBleFrameAccumulator());
  const deviceMetaRef = useRef<ParsedDeviceMeta>({
    model: 'JK-BMS',
    firmwareVersion: 'v11.x',
    deviceName: 'JK-BMS BLE',
  });
  const chemistryRef = useRef<BatteryChemistry>(bleChemistry);

  useEffect(() => {
    chemistryRef.current = bleChemistry;
  }, [bleChemistry]);

  const appendHistory = useCallback((next: JkBmsTelemetry) => {
    const point: TelemetryPoint = {
      timeLabel: formatTimeShort(next.timestamp),
      timestamp: next.timestamp,
      packVoltage: next.packVoltage,
      current: next.current,
      deltaMv: calcDeltaMv(next),
      mosTempC: next.mosTempC,
    };
    setHistory((prev) => [...prev.slice(-(MAX_HISTORY_POINTS - 1)), point]);
  }, []);

  const handleIncomingChunk = useCallback(
    (chunk: Uint8Array) => {
      const frames = accumulatorRef.current.push(chunk);
      for (const frame of frames) {
        if (frame[4] === 0x03) {
          const meta = parseDeviceInfoFrame(frame);
          if (meta) deviceMetaRef.current = meta;
        } else if (frame[4] === 0x02) {
          const parsed = parseCellInfoFrame(
            frame,
            deviceMetaRef.current,
            chemistryRef.current
          );
          if (parsed) {
            setTelemetry(parsed);
            appendHistory(parsed);
          }
        }
      }
    },
    [appendHistory]
  );

  // Simulation loop
  useEffect(() => {
    if (mode !== 'simulation' || isPaused) return;

    const immediate = generateSimulatedTelemetry(presetId, tickRef.current, simMosfets);
    setTelemetry(immediate);
    appendHistory(immediate);

    const interval = window.setInterval(() => {
      tickRef.current += 1;
      const next = generateSimulatedTelemetry(presetId, tickRef.current, simMosfets);
      setTelemetry(next);
      appendHistory(next);
    }, 1500);

    return () => window.clearInterval(interval);
  }, [mode, presetId, simMosfets, isPaused, appendHistory]);

  const writeBleCommand = useCallback(async (register: number, value = 0) => {
    const packet = buildJkCommand(register, value);

    if (nativeDeviceIdRef.current) {
      const view = new DataView(packet.buffer, packet.byteOffset, packet.byteLength);
      await BleClient.write(
        nativeDeviceIdRef.current,
        JK_BLE_SERVICE_UUID,
        JK_BLE_CHARACTERISTIC_UUID,
        view
      );
      return;
    }

    const char = bleCharRef.current;
    if (!char) return;
    if (char.writeValueWithResponse) {
      await char.writeValueWithResponse(packet as unknown as BufferSource);
    } else {
      await char.writeValue(packet as unknown as BufferSource);
    }
  }, []);

  const disconnectBle = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (nativeDeviceIdRef.current) {
      const id = nativeDeviceIdRef.current;
      nativeDeviceIdRef.current = null;
      void BleClient.stopNotifications(
        id,
        JK_BLE_SERVICE_UUID,
        JK_BLE_CHARACTERISTIC_UUID
      ).catch(() => {});
      void BleClient.disconnect(id).catch(() => {});
    }
    if (bleDeviceRef.current?.gatt?.connected) {
      bleDeviceRef.current.gatt.disconnect();
    }
    bleDeviceRef.current = null;
    bleCharRef.current = null;
    accumulatorRef.current.reset();
    setMode('simulation');
  }, []);

  const isNative = Capacitor.isNativePlatform();
  const isWebBluetoothSupported =
    isNative || (typeof navigator !== 'undefined' && 'bluetooth' in navigator);

  const connectBle = useCallback(async () => {
    setBleError(null);
    if (!isWebBluetoothSupported) {
      setBleError(
        'Browser ini belum mendukung Web Bluetooth. Gunakan Google Chrome di Android/Desktop atau pasang versi APK Android untuk pairing langsung ke JK BMS.'
      );
      return;
    }

    try {
      setMode('ble-connecting');
      accumulatorRef.current.reset();

      if (isNative) {
        await BleClient.initialize();
        const device = await BleClient.requestDevice({
          services: [JK_BLE_SERVICE_UUID],
          optionalServices: [JK_BLE_SERVICE_UUID],
        });

        nativeDeviceIdRef.current = device.deviceId;
        if (device.name) {
          deviceMetaRef.current.deviceName = device.name;
        }

        await BleClient.connect(device.deviceId, () => {
          if (pollTimerRef.current !== null) {
            window.clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
          nativeDeviceIdRef.current = null;
          setMode('simulation');
          setBleError('Koneksi Bluetooth ke JK BMS terputus.');
        });

        await BleClient.startNotifications(
          device.deviceId,
          JK_BLE_SERVICE_UUID,
          JK_BLE_CHARACTERISTIC_UUID,
          (dataView) => {
            const chunk = new Uint8Array(
              dataView.buffer,
              dataView.byteOffset,
              dataView.byteLength
            );
            handleIncomingChunk(chunk);
          }
        );
      } else {
        const bt = (navigator as unknown as { bluetooth: NavigatorBluetooth }).bluetooth;
        const device = await bt.requestDevice({
          filters: [
            { namePrefix: 'JK-' },
            { namePrefix: 'JK_' },
            { services: [JK_BLE_SERVICE_UUID] },
          ],
          optionalServices: [JK_BLE_SERVICE_UUID],
        });

        bleDeviceRef.current = device;
        if (device.name) {
          deviceMetaRef.current.deviceName = device.name;
        }

        const handleDisconnect = () => {
          if (pollTimerRef.current !== null) {
            window.clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
          bleCharRef.current = null;
          setMode('simulation');
          setBleError('Koneksi Bluetooth ke JK BMS terputus.');
        };

        device.addEventListener('gattserverdisconnected', handleDisconnect);

        const server = await device.gatt?.connect();
        if (!server) {
          throw new Error('Gagal membuka koneksi GATT ke JK BMS.');
        }

        const service = await server.getPrimaryService(JK_BLE_SERVICE_UUID);
        const characteristic = await service.getCharacteristic(JK_BLE_CHARACTERISTIC_UUID);
        bleCharRef.current = characteristic;

        characteristic.addEventListener('characteristicvaluechanged', (ev: Event) => {
          const target = ev.target as WebBleCharacteristic;
          if (!target.value) return;
          const chunk = new Uint8Array(
            target.value.buffer,
            target.value.byteOffset,
            target.value.byteLength
          );
          handleIncomingChunk(chunk);
        });

        await characteristic.startNotifications();
      }

      setMode('ble-connected');
      setHistory([]);

      await writeBleCommand(JK_CMD.DEVICE_INFO, 0);
      window.setTimeout(() => {
        void writeBleCommand(JK_CMD.CELL_INFO, 0).catch(() => {});
      }, 250);

      pollTimerRef.current = window.setInterval(() => {
        void writeBleCommand(JK_CMD.CELL_INFO, 0).catch(() => {});
      }, 1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungkan ke JK BMS.';
      if (msg.toLowerCase().includes('cancel')) {
        setBleError(null);
      } else {
        setBleError(msg);
      }
      nativeDeviceIdRef.current = null;
      setMode('simulation');
    }
  }, [handleIncomingChunk, isNative, isWebBluetoothSupported, writeBleCommand]);

  const toggleMosfet = useCallback(
    async (target: keyof MosfetState) => {
      if (mode === 'ble-connected') {
        const nextVal = telemetry.mosfets[target] ? 0 : 1;
        const reg =
          target === 'charge'
            ? JK_CMD.CHARGE_MOS
            : target === 'discharge'
            ? JK_CMD.DISCHARGE_MOS
            : JK_CMD.BALANCER;
        try {
          await writeBleCommand(reg, nextVal);
          setTelemetry((prev) => ({
            ...prev,
            mosfets: { ...prev.mosfets, [target]: nextVal === 1 },
          }));
        } catch (err) {
          setBleError(
            err instanceof Error ? err.message : 'Gagal mengirim perintah MOSFET ke BMS.'
          );
        }
      } else {
        setSimMosfets((prev) => ({ ...prev, [target]: !prev[target] }));
      }
    },
    [mode, telemetry.mosfets, writeBleCommand]
  );

  const selectPreset = useCallback(
    (id: SimulationPresetId) => {
      setPresetId(id);
      setHistory([]);
      tickRef.current = 1;
      if (mode === 'ble-connected') {
        disconnectBle();
      }
    },
    [disconnectBle, mode]
  );

  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
      }
      if (nativeDeviceIdRef.current) {
        void BleClient.disconnect(nativeDeviceIdRef.current).catch(() => {});
      }
      if (bleDeviceRef.current?.gatt?.connected) {
        bleDeviceRef.current.gatt.disconnect();
      }
    };
  }, []);

  return {
    mode,
    presetId,
    selectPreset,
    telemetry,
    history,
    isPaused,
    setIsPaused,
    bleError,
    clearBleError: () => setBleError(null),
    isWebBluetoothSupported,
    connectBle,
    disconnectBle,
    toggleMosfet,
    bleChemistry,
    setBleChemistry,
  };
}
