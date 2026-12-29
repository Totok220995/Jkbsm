import { BatteryChemistry, CellReading, JkBmsTelemetry, ProtectionAlarm } from '../types/bms';

// Standard Jikong JK BMS BLE GATT UUIDs (FFE0/FFE1)
export const JK_BLE_SERVICE_UUID = '0000ffe0-0000-1000-8000-00805f9b34fb';
export const JK_BLE_CHARACTERISTIC_UUID = '0000ffe1-0000-1000-8000-00805f9b34fb';

// Frame constants
const RESPONSE_HEADER = [0x55, 0xaa, 0xeb, 0x90];
const COMMAND_HEADER = [0xaa, 0x55, 0x90, 0xeb];

export const JK_CMD = {
  CHARGE_MOS: 0x1d,
  DISCHARGE_MOS: 0x1e,
  BALANCER: 0x1f,
  CELL_INFO: 0x96,
  DEVICE_INFO: 0x97,
} as const;

function calcCrc8(bytes: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) {
    sum = (sum + bytes[i]) & 0xff;
  }
  return sum;
}

/**
 * Builds a 20-byte command packet for JK BMS BLE (AA 55 90 EB ...)
 */
export function buildJkCommand(register: number, value = 0): Uint8Array {
  const frame = new Uint8Array(20);
  frame[0] = COMMAND_HEADER[0];
  frame[1] = COMMAND_HEADER[1];
  frame[2] = COMMAND_HEADER[2];
  frame[3] = COMMAND_HEADER[3];
  frame[4] = register & 0xff;
  frame[5] = 0x04; // data length
  frame[6] = value & 0xff;
  frame[7] = (value >> 8) & 0xff;
  frame[8] = (value >> 16) & 0xff;
  frame[9] = (value >> 24) & 0xff;
  frame[19] = calcCrc8(frame.subarray(0, 19));
  return frame;
}

function readUint16LE(buf: Uint8Array, offset: number): number {
  return buf[offset] | (buf[offset + 1] << 8);
}

function readInt16LE(buf: Uint8Array, offset: number): number {
  const val = readUint16LE(buf, offset);
  return val >= 0x8000 ? val - 0x10000 : val;
}

function readUint32LE(buf: Uint8Array, offset: number): number {
  return (
    (buf[offset] |
      (buf[offset + 1] << 8) |
      (buf[offset + 2] << 16) |
      (buf[offset + 3] << 24)) >>>
    0
  );
}

function readInt32LE(buf: Uint8Array, offset: number): number {
  return (
    buf[offset] |
    (buf[offset + 1] << 8) |
    (buf[offset + 2] << 16) |
    (buf[offset + 3] << 24)
  );
}

function decodeAscii(buf: Uint8Array, offset: number, maxLen: number): string {
  const slice = buf.subarray(offset, offset + maxLen);
  let end = slice.indexOf(0);
  if (end === -1) end = slice.length;
  return new TextDecoder().decode(slice.subarray(0, end)).trim();
}

function decodeAlarms(mask: number): ProtectionAlarm[] {
  const definitions: Array<{ bit: number; code: string; severity: ProtectionAlarm['severity']; label: string; detail: string }> = [
    { bit: 0, code: 'CH_OVERTEMP', severity: 'critical', label: 'Suhu Pengisian Tinggi', detail: 'Suhu sel melebihi batas aman pengisian.' },
    { bit: 1, code: 'CH_UNDERTEMP', severity: 'warning', label: 'Suhu Pengisian Terlalu Rendah', detail: 'Pengisian ditahan karena suhu sel di bawah ambang batas.' },
    { bit: 2, code: 'CELL_OV', severity: 'critical', label: 'Cell Over-Voltage', detail: 'Salah satu sel mencapai batas tegangan maksimum.' },
    { bit: 3, code: 'CELL_UV', severity: 'critical', label: 'Cell Under-Voltage', detail: 'Salah satu sel menyentuh batas tegangan minimum.' },
    { bit: 4, code: 'PACK_OV', severity: 'critical', label: 'Pack Over-Voltage', detail: 'Tegangan total pack melampaui batas proteksi.' },
    { bit: 5, code: 'PACK_UV', severity: 'critical', label: 'Pack Under-Voltage', detail: 'Tegangan total pack turun di bawah batas cut-off.' },
    { bit: 6, code: 'CH_OC', severity: 'critical', label: 'Charge Over-Current', detail: 'Arus pengisian melebihi batas proteksi BMS.' },
    { bit: 7, code: 'DIS_OC', severity: 'critical', label: 'Discharge Over-Current', detail: 'Arus beban melebihi batas arus keluar BMS.' },
    { bit: 8, code: 'MOS_OT', severity: 'critical', label: 'MOSFET Over-Temperature', detail: 'Suhu board MOSFET BMS terlalu tinggi.' },
    { bit: 10, code: 'WIRE_RES', severity: 'warning', label: 'Resistansi Kabel Balance Tinggi', detail: 'Periksa konektor kabel balance yang longgar atau teroksidasi.' },
  ];

  const active: ProtectionAlarm[] = [];
  for (const def of definitions) {
    if ((mask & (1 << def.bit)) !== 0) {
      active.push({
        code: def.code,
        severity: def.severity,
        label: def.label,
        detail: def.detail,
      });
    }
  }
  return active;
}

export class JkBleFrameAccumulator {
  private buffer: number[] = [];

  push(chunk: Uint8Array): Uint8Array[] {
    for (let i = 0; i < chunk.length; i++) {
      this.buffer.push(chunk[i]);
    }

    const frames: Uint8Array[] = [];
    // JK BMS frames are typically 300 bytes starting with 55 AA EB 90
    while (this.buffer.length >= 300) {
      const headerIdx = this.findHeader();
      if (headerIdx === -1) {
        // Keep last 3 bytes in case header spans chunks
        if (this.buffer.length > 3) {
          this.buffer = this.buffer.slice(-3);
        }
        break;
      }
      if (headerIdx > 0) {
        this.buffer = this.buffer.slice(headerIdx);
      }
      if (this.buffer.length < 300) {
        break;
      }
      const candidate = new Uint8Array(this.buffer.slice(0, 300));
      const expectedCrc = calcCrc8(candidate.subarray(0, 299));
      if (candidate[299] === expectedCrc) {
        frames.push(candidate);
        this.buffer = this.buffer.slice(300);
      } else {
        // Shift 1 byte and resync
        this.buffer.shift();
      }
    }
    return frames;
  }

  private findHeader(): number {
    for (let i = 0; i <= this.buffer.length - 4; i++) {
      if (
        this.buffer[i] === RESPONSE_HEADER[0] &&
        this.buffer[i + 1] === RESPONSE_HEADER[1] &&
        this.buffer[i + 2] === RESPONSE_HEADER[2] &&
        this.buffer[i + 3] === RESPONSE_HEADER[3]
      ) {
        return i;
      }
    }
    return -1;
  }

  reset(): void {
    this.buffer = [];
  }
}

export interface ParsedDeviceMeta {
  model: string;
  firmwareVersion: string;
  deviceName: string;
}

export function parseDeviceInfoFrame(frame: Uint8Array): ParsedDeviceMeta | null {
  if (frame.length < 300 || frame[4] !== 0x03) return null;
  const model = decodeAscii(frame, 6, 16) || 'JK-BMS';
  const hw = decodeAscii(frame, 22, 8);
  const sw = decodeAscii(frame, 30, 8);
  const deviceName = decodeAscii(frame, 38, 16) || model;
  return {
    model,
    firmwareVersion: [hw, sw].filter(Boolean).join(' / ') || 'v11.x',
    deviceName,
  };
}

export function parseCellInfoFrame(
  frame: Uint8Array,
  meta: ParsedDeviceMeta,
  chemistry: BatteryChemistry = 'LiFePO4'
): JkBmsTelemetry | null {
  if (frame.length < 300 || frame[4] !== 0x02) return null;

  // JK BMS V11/V14 Cell Info frame (0x02)
  // Bytes 6..69: up to 32 cells * 2 bytes (mV)
  const rawVoltages: number[] = [];
  for (let i = 0; i < 24; i++) {
    const mv = readUint16LE(frame, 6 + i * 2);
    if (mv > 500 && mv < 5500) {
      rawVoltages.push(mv / 1000);
    }
  }

  if (rawVoltages.length === 0) return null;

  // Wire resistances start at offset 70 or 86 depending on frame revision (24*2=48 -> 6+48=54; 32*2=64 -> 6+64=70; enabled mask at 70..73; resistance at 80..)
  const cells: CellReading[] = rawVoltages.map((voltage, idx) => {
    const rawRes = readUint16LE(frame, 80 + idx * 2);
    const wireResistanceMohm = rawRes > 0 && rawRes < 5000 ? rawRes / 1000 * 100 : 18 + (idx % 4) * 1.5;
    return {
      index: idx + 1,
      voltage,
      wireResistanceMohm: Number(wireResistanceMohm.toFixed(1)),
      isBalancingSource: false,
      isBalancingTarget: false,
    };
  });

  // Pack telemetry offsets (JK BLE 0x02 protocol)
  const mosTempC = readInt16LE(frame, 144) / 10;
  const packVoltage = readUint32LE(frame, 150) / 1000;
  const powerWattsRaw = readUint32LE(frame, 154) / 1000;
  const current = readInt32LE(frame, 158) / 1000;
  const temp1C = readInt16LE(frame, 162) / 10;
  const temp2C = readInt16LE(frame, 164) / 10;
  const alarmMask = readUint16LE(frame, 168);
  const balanceCurrentA = readInt16LE(frame, 170) / 1000;
  const balanceAction = frame[172];
  const socPercent = Math.min(100, Math.max(0, frame[173]));
  const remainingAh = readUint32LE(frame, 174) / 1000;
  const rawNominalAh = readUint32LE(frame, 178) / 1000;
  const nominalAh = rawNominalAh > 0 ? rawNominalAh : Math.max(1, remainingAh);
  const cycleCount = readUint32LE(frame, 182);
  const cycleCapacityAh = readUint32LE(frame, 186) / 1000;
  const uptimeSeconds = readUint32LE(frame, 194);

  const chargeOn = (frame[198] & 0x01) !== 0;
  const dischargeOn = (frame[199] & 0x01) !== 0;
  const balancerOn = balanceAction !== 0 || Math.abs(balanceCurrentA) > 0.05;

  // Mark highest/lowest cells when balancing is active
  if (balancerOn && cells.length > 1) {
    let minIdx = 0;
    let maxIdx = 0;
    for (let i = 1; i < cells.length; i++) {
      if (cells[i].voltage < cells[minIdx].voltage) minIdx = i;
      if (cells[i].voltage > cells[maxIdx].voltage) maxIdx = i;
    }
    cells[maxIdx].isBalancingSource = true;
    cells[minIdx].isBalancingTarget = true;
  }

  const actualFullAh =
    socPercent > 5 ? remainingAh / (socPercent / 100) : nominalAh;
  const computedPackVoltage = packVoltage > 1 ? packVoltage : cells.reduce((s, c) => s + c.voltage, 0);

  return {
    deviceName: meta.deviceName,
    model: meta.model,
    firmwareVersion: meta.firmwareVersion,
    chemistry,
    cellCount: cells.length,
    cells,
    packVoltage: Number(computedPackVoltage.toFixed(2)),
    current: Number(current.toFixed(2)),
    powerWatts: Number((powerWattsRaw > 0 ? powerWattsRaw : computedPackVoltage * current).toFixed(0)),
    socPercent,
    remainingAh: Number(remainingAh.toFixed(1)),
    nominalAh: Number(nominalAh.toFixed(1)),
    actualFullAh: Number(actualFullAh.toFixed(1)),
    cycleCount,
    cycleCapacityAh: Number(cycleCapacityAh.toFixed(1)),
    mosTempC: Number(mosTempC.toFixed(1)),
    temp1C: Number(temp1C.toFixed(1)),
    temp2C: Number(temp2C.toFixed(1)),
    balanceCurrentA: Number(balanceCurrentA.toFixed(2)),
    mosfets: {
      charge: chargeOn,
      discharge: dischargeOn,
      balancer: balancerOn,
    },
    uptimeSeconds,
    alarms: decodeAlarms(alarmMask),
    timestamp: Date.now(),
  };
}
