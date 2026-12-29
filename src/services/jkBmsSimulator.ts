import {
  BatteryChemistry,
  CellReading,
  JkBmsTelemetry,
  MosfetState,
  ProtectionAlarm,
  SimulationPresetId,
} from '../types/bms';

export interface SimulationPresetConfig {
  id: SimulationPresetId;
  label: string;
  subtitle: string;
  deviceName: string;
  model: string;
  firmwareVersion: string;
  chemistry: BatteryChemistry;
  cellCount: number;
  baseCellVoltage: number;
  spreadMv: number;
  nominalAh: number;
  actualFullAh: number;
  socPercent: number;
  cycleCount: number;
  baseCurrentA: number;
  baseMosTempC: number;
  weakCellIndex?: number; // 1-based
}

export const SIMULATION_PRESETS: SimulationPresetConfig[] = [
  {
    id: 'lfp-24s-25ah',
    label: '24S LiFePO4 76.8V 25Ah',
    subtitle: 'JK-B2A24S · Pack 24S 25Ah',
    deviceName: 'JK-B2A24S20P',
    model: 'JK-B2A24S20P',
    firmwareVersion: 'HW v11.2 / SW v11.46',
    chemistry: 'LiFePO4',
    cellCount: 24,
    baseCellVoltage: 3.332,
    spreadMv: 14,
    nominalAh: 25,
    actualFullAh: 24.4,
    socPercent: 82,
    cycleCount: 95,
    baseCurrentA: -8.4,
    baseMosTempC: 35.1,
  },
  {
    id: 'lfp-24s-100ah',
    label: '24S LiFePO4 76.8V 100Ah',
    subtitle: 'JK-B2A24S20P · Pack 24S Sehat',
    deviceName: 'JK-B2A24S20P',
    model: 'JK-B2A24S20P',
    firmwareVersion: 'HW v11.2 / SW v11.46',
    chemistry: 'LiFePO4',
    cellCount: 24,
    baseCellVoltage: 3.336,
    spreadMv: 12,
    nominalAh: 100,
    actualFullAh: 97.8,
    socPercent: 86,
    cycleCount: 142,
    baseCurrentA: -22.5,
    baseMosTempC: 36.4,
  },
  {
    id: 'liion-24s-60ah',
    label: '24S Li-ion 88.8V 60Ah',
    subtitle: 'EV / Motor Listrik · High Voltage',
    deviceName: 'JK-BD6A24S10P',
    model: 'JK-BD6A24S10P',
    firmwareVersion: 'HW v11.0 / SW v11.35',
    chemistry: 'Li-ion',
    cellCount: 24,
    baseCellVoltage: 3.862,
    spreadMv: 24,
    nominalAh: 60,
    actualFullAh: 57.1,
    socPercent: 72,
    cycleCount: 318,
    baseCurrentA: -31.2,
    baseMosTempC: 42.1,
    weakCellIndex: 19,
  },
  {
    id: 'lfp-16s-280ah',
    label: '16S LiFePO4 48V 280Ah',
    subtitle: 'PLTS / Inverter Rumah · Kondisi Sehat',
    deviceName: 'JK-PB2A16S20P',
    model: 'JK-PB2A16S20P',
    firmwareVersion: 'HW v15A / SW v15.30',
    chemistry: 'LiFePO4',
    cellCount: 16,
    baseCellVoltage: 3.338,
    spreadMv: 11,
    nominalAh: 280,
    actualFullAh: 274.8,
    socPercent: 84,
    cycleCount: 186,
    baseCurrentA: 18.4,
    baseMosTempC: 34.2,
  },
  {
    id: 'liion-20s-60ah',
    label: '20S Li-ion 72V 60Ah',
    subtitle: 'Motor Listrik · Beban Dinamis',
    deviceName: 'JK-BD6A20S10P',
    model: 'JK-BD6A20S10P',
    firmwareVersion: 'HW v11.2 / SW v11.42',
    chemistry: 'Li-ion',
    cellCount: 20,
    baseCellVoltage: 3.845,
    spreadMv: 26,
    nominalAh: 60,
    actualFullAh: 56.4,
    socPercent: 68,
    cycleCount: 412,
    baseCurrentA: -26.8,
    baseMosTempC: 41.5,
    weakCellIndex: 14,
  },
  {
    id: 'lfp-8s-100ah',
    label: '8S LiFePO4 24V 100Ah',
    subtitle: 'Portable / Off-Grid · Active Balancing',
    deviceName: 'JK-B2A8S20P',
    model: 'JK-B2A8S20P',
    firmwareVersion: 'HW v11.0 / SW v11.28',
    chemistry: 'LiFePO4',
    cellCount: 8,
    baseCellVoltage: 3.412,
    spreadMv: 19,
    nominalAh: 100,
    actualFullAh: 98.5,
    socPercent: 93,
    cycleCount: 64,
    baseCurrentA: 12.6,
    baseMosTempC: 31.8,
  },
  {
    id: 'lfp-16s-imbalance',
    label: '16S LiFePO4 · Sel Imbalance',
    subtitle: 'Diagnostik Sel #11 Lemah & Suhu Tinggi',
    deviceName: 'JK-B2A24S15P',
    model: 'JK-B2A24S15P',
    firmwareVersion: 'HW v10.8 / SW v10.19',
    chemistry: 'LiFePO4',
    cellCount: 16,
    baseCellVoltage: 3.318,
    spreadMv: 88,
    nominalAh: 200,
    actualFullAh: 171.2,
    socPercent: 76,
    cycleCount: 940,
    baseCurrentA: -38.5,
    baseMosTempC: 58.4,
    weakCellIndex: 11,
  },
];

export function generateSimulatedTelemetry(
  presetId: SimulationPresetId,
  tick: number,
  mosfets: MosfetState
): JkBmsTelemetry {
  const preset = SIMULATION_PRESETS.find((p) => p.id === presetId) ?? SIMULATION_PRESETS[0];
  const wave = Math.sin(tick * 0.45);
  const microNoise = (i: number) => Math.sin(tick * 0.9 + i * 1.7) * 0.0018;

  // Compute realistic current based on MOSFET switches
  let current = preset.baseCurrentA + wave * 3.2;
  if (current > 0 && !mosfets.charge) current = 0;
  if (current < 0 && !mosfets.discharge) current = 0;

  // Balancing effect slightly reduces spread over ticks when balancer is active
  const balanceDamping = mosfets.balancer && presetId !== 'lfp-16s-imbalance' ? 0.85 : 1.0;

  const cells: CellReading[] = [];
  for (let i = 0; i < preset.cellCount; i++) {
    const cellNum = i + 1;
    // Deterministic cell signature
    const baseOffsetMv = ((i * 7) % 11 - 5) * (preset.spreadMv / 12) * balanceDamping;
    let voltage = preset.baseCellVoltage + baseOffsetMv / 1000 + microNoise(i);

    let wireResistanceMohm = 14.2 + ((i * 3) % 7) * 0.6;
    if (preset.weakCellIndex && cellNum === preset.weakCellIndex) {
      const sag = current < 0 ? Math.abs(current) * 0.0016 : 0;
      voltage -= preset.spreadMv * 0.00075 + sag;
      wireResistanceMohm = presetId === 'lfp-16s-imbalance' ? 46.8 : 29.4;
    }

    cells.push({
      index: cellNum,
      voltage: Number(voltage.toFixed(3)),
      wireResistanceMohm: Number(wireResistanceMohm.toFixed(1)),
      isBalancingSource: false,
      isBalancingTarget: false,
    });
  }

  let minIdx = 0;
  let maxIdx = 0;
  for (let i = 1; i < cells.length; i++) {
    if (cells[i].voltage < cells[minIdx].voltage) minIdx = i;
    if (cells[i].voltage > cells[maxIdx].voltage) maxIdx = i;
  }

  const deltaMv = Math.round((cells[maxIdx].voltage - cells[minIdx].voltage) * 1000);
  const activeBalanceCurrent =
    mosfets.balancer && deltaMv >= 8
      ? Number(Math.min(2.0, deltaMv / 45 + 0.15).toFixed(2))
      : 0;

  if (activeBalanceCurrent > 0) {
    cells[maxIdx].isBalancingSource = true;
    cells[minIdx].isBalancingTarget = true;
  }

  const packVoltage = Number(cells.reduce((sum, c) => sum + c.voltage, 0).toFixed(2));
  const powerWatts = Math.round(packVoltage * current);
  const mosTempC = Number((preset.baseMosTempC + Math.sin(tick * 0.2) * 0.8 + (Math.abs(current) > 30 ? 2.1 : 0)).toFixed(1));
  const temp1C = Number((mosTempC - 5.4 + Math.cos(tick * 0.15) * 0.3).toFixed(1));
  const temp2C = Number((mosTempC - 4.1 + Math.sin(tick * 0.15) * 0.3).toFixed(1));
  const remainingAh = Number(((preset.actualFullAh * preset.socPercent) / 100).toFixed(1));

  const alarms: ProtectionAlarm[] = [];
  if (deltaMv >= 60) {
    alarms.push({
      code: 'CELL_IMBALANCE',
      severity: 'warning',
      label: 'Sel Tidak Seimbang',
      detail: `Selisih antar sel ${deltaMv} mV (Sel #${cells[maxIdx].index} vs Sel #${cells[minIdx].index}).`,
    });
  }
  if (mosTempC >= 55) {
    alarms.push({
      code: 'MOS_TEMP_HIGH',
      severity: 'warning',
      label: 'Suhu MOSFET Tinggi',
      detail: `Suhu MOSFET mencapai ${mosTempC} °C. Pastikan aliran udara di heatsink BMS lancar.`,
    });
  }

  return {
    deviceName: preset.deviceName,
    model: preset.model,
    firmwareVersion: preset.firmwareVersion,
    chemistry: preset.chemistry,
    cellCount: preset.cellCount,
    cells,
    packVoltage,
    current: Number(current.toFixed(1)),
    powerWatts,
    socPercent: preset.socPercent,
    remainingAh,
    nominalAh: preset.nominalAh,
    actualFullAh: preset.actualFullAh,
    cycleCount: preset.cycleCount,
    cycleCapacityAh: Number((preset.cycleCount * preset.actualFullAh * 0.85).toFixed(0)),
    mosTempC,
    temp1C,
    temp2C,
    balanceCurrentA: activeBalanceCurrent,
    mosfets,
    uptimeSeconds: 14820 + tick * 2,
    alarms,
    timestamp: Date.now(),
  };
}
