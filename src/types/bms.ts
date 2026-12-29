export type BatteryChemistry = 'LiFePO4' | 'Li-ion' | 'LTO';

export type ConnectionMode = 'simulation' | 'ble-connecting' | 'ble-connected';

export type SimulationPresetId =
  | 'lfp-24s-25ah'
  | 'lfp-24s-100ah'
  | 'liion-24s-60ah'
  | 'lfp-16s-280ah'
  | 'liion-20s-60ah'
  | 'lfp-8s-100ah'
  | 'lfp-16s-imbalance';

export interface CellReading {
  index: number; // 1-based cell index
  voltage: number; // Volts (e.g., 3.324)
  wireResistanceMohm: number; // mOhm
  isBalancingSource: boolean; // discharging via active balancer
  isBalancingTarget: boolean; // charging via active balancer
}

export interface MosfetState {
  charge: boolean;
  discharge: boolean;
  balancer: boolean;
}

export interface ProtectionAlarm {
  code: string;
  severity: 'info' | 'warning' | 'critical';
  label: string;
  detail: string;
}

export interface JkBmsTelemetry {
  deviceName: string;
  model: string;
  firmwareVersion: string;
  chemistry: BatteryChemistry;
  cellCount: number;
  cells: CellReading[];
  packVoltage: number; // V
  current: number; // A (+ charging, - discharging)
  powerWatts: number; // W
  socPercent: number; // 0-100
  remainingAh: number;
  nominalAh: number;
  actualFullAh: number;
  cycleCount: number;
  cycleCapacityAh: number;
  mosTempC: number;
  temp1C: number;
  temp2C: number;
  balanceCurrentA: number;
  mosfets: MosfetState;
  uptimeSeconds: number;
  alarms: ProtectionAlarm[];
  timestamp: number;
}

export interface TelemetryPoint {
  timeLabel: string;
  timestamp: number;
  packVoltage: number;
  current: number;
  deltaMv: number;
  mosTempC: number;
}

export interface HealthDiagnosticItem {
  id: string;
  title: string;
  status: 'nominal' | 'warning' | 'critical';
  metric: string;
  recommendation: string;
}

export interface HealthAnalysis {
  sohPercent: number;
  capacityHealthPercent: number;
  balanceScorePercent: number;
  resistanceHealthPercent: number;
  grade: 'Prima' | 'Baik' | 'Perlu Balancing' | 'Perlu Perhatian';
  minCell: CellReading;
  maxCell: CellReading;
  avgCellVoltage: number;
  deltaMv: number;
  avgResistanceMohm: number;
  maxResistanceCell: CellReading;
  estimatedRemainingCycles: number;
  diagnostics: HealthDiagnosticItem[];
}

export interface HealthSnapshot {
  id: string;
  createdAt: number;
  deviceName: string;
  source: 'BLE' | 'Simulasi';
  chemistry: BatteryChemistry;
  cellCount: number;
  sohPercent: number;
  socPercent: number;
  packVoltage: number;
  deltaMv: number;
  cycleCount: number;
  actualFullAh: number;
  nominalAh: number;
  mosTempC: number;
  grade: HealthAnalysis['grade'];
  note?: string;
}
