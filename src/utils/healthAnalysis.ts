import { HealthAnalysis, HealthDiagnosticItem, JkBmsTelemetry } from '../types/bms';

export function analyzeBatteryHealth(telemetry: JkBmsTelemetry): HealthAnalysis {
  const cells = telemetry.cells;
  let minCell = cells[0];
  let maxCell = cells[0];
  let sumV = 0;
  let sumRes = 0;
  let maxResCell = cells[0];

  for (const cell of cells) {
    if (cell.voltage < minCell.voltage) minCell = cell;
    if (cell.voltage > maxCell.voltage) maxCell = cell;
    if (cell.wireResistanceMohm > maxResCell.wireResistanceMohm) maxResCell = cell;
    sumV += cell.voltage;
    sumRes += cell.wireResistanceMohm;
  }

  const avgCellVoltage = sumV / cells.length;
  const deltaMv = Math.round((maxCell.voltage - minCell.voltage) * 1000);
  const avgResistanceMohm = Number((sumRes / cells.length).toFixed(1));

  // 1. Capacity retention (Actual vs Nominal Ah)
  const rawRetention = telemetry.nominalAh > 0 ? (telemetry.actualFullAh / telemetry.nominalAh) * 100 : 100;
  const capacityHealthPercent = Math.min(100, Math.max(0, Number(rawRetention.toFixed(1))));

  // 2. Balance score (0 mV = 100%, 100 mV+ drops sharply)
  const balanceScorePercent = Math.max(
    30,
    Math.min(100, Math.round(100 - Math.max(0, deltaMv - 5) * 0.68))
  );

  // 3. Resistance / Wire contact consistency
  const resSpread = maxResCell.wireResistanceMohm - avgResistanceMohm;
  const resistanceHealthPercent = Math.max(
    45,
    Math.min(100, Math.round(100 - Math.max(0, resSpread - 3) * 1.9))
  );

  // State of Health (SOH) anchored to real capacity retention with balance & IR penalties
  const balancePenalty = Math.max(0, (100 - balanceScorePercent) * 0.25);
  const resistancePenalty = Math.max(0, (100 - resistanceHealthPercent) * 0.15);
  const sohPercent = Number(
    Math.min(100, Math.max(0, capacityHealthPercent - balancePenalty - resistancePenalty)).toFixed(1)
  );

  let grade: HealthAnalysis['grade'] = 'Prima';
  if (sohPercent < 80 || deltaMv > 70) {
    grade = 'Perlu Perhatian';
  } else if (deltaMv > 30 || !telemetry.mosfets.balancer) {
    grade = 'Perlu Balancing';
  } else if (sohPercent < 93 || deltaMv > 18) {
    grade = 'Baik';
  }

  // Rated cycle life by chemistry
  const ratedCycles =
    telemetry.chemistry === 'LiFePO4'
      ? 4000
      : telemetry.chemistry === 'LTO'
      ? 15000
      : 1000;
  const estimatedRemainingCycles = Math.max(0, ratedCycles - telemetry.cycleCount);

  const diagnostics: HealthDiagnosticItem[] = [];

  // Diagnostic 1: Cell Balance
  if (deltaMv <= 15) {
    diagnostics.push({
      id: 'balance',
      title: 'Keseimbangan Tegangan Sel',
      status: 'nominal',
      metric: `ΔV ${deltaMv} mV`,
      recommendation: 'Sel sangat seimbang. Pertahankan fitur Active Balancer aktif di atas tegangan start balance.',
    });
  } else if (deltaMv <= 40) {
    diagnostics.push({
      id: 'balance',
      title: 'Keseimbangan Tegangan Sel',
      status: 'warning',
      metric: `ΔV ${deltaMv} mV`,
      recommendation: `Sel #${maxCell.index} lebih tinggi dari Sel #${minCell.index}. Biarkan pack terisi penuh agar Active Balancer meratakan tegangan.`,
    });
  } else {
    diagnostics.push({
      id: 'balance',
      title: 'Ketimpangan Sel Tinggi',
      status: 'critical',
      metric: `ΔV ${deltaMv} mV`,
      recommendation: `Lakukan Top Balancing pada Sel #${minCell.index} (${minCell.voltage.toFixed(3)} V) dan periksa kapasitas aktual sel tersebut.`,
    });
  }

  // Diagnostic 2: Capacity / SOH
  diagnostics.push({
    id: 'capacity',
    title: 'Retensi Kapasitas Aktual',
    status: capacityHealthPercent >= 90 ? 'nominal' : capacityHealthPercent >= 80 ? 'warning' : 'critical',
    metric: `${telemetry.actualFullAh.toFixed(1)} / ${telemetry.nominalAh.toFixed(0)} Ah (${capacityHealthPercent}%)`,
    recommendation:
      capacityHealthPercent >= 90
        ? `Degradasi minimal setelah ${telemetry.cycleCount} siklus (${telemetry.chemistry}).`
        : 'Kapasitas efektif menurun. Lakukan 1 siklus penuh (0%–100%) untuk kalibrasi ulang pembacaan coulomb counter JK BMS.',
  });

  // Diagnostic 3: Wire & Contact Resistance
  diagnostics.push({
    id: 'resistance',
    title: 'Koneksi Kabel Balance & IR',
    status: resSpread < 8 ? 'nominal' : resSpread < 20 ? 'warning' : 'critical',
    metric: `Maks Sel #${maxResCell.index}: ${maxResCell.wireResistanceMohm.toFixed(1)} mΩ`,
    recommendation:
      resSpread < 8
        ? 'Resistansi jalur balance seragam di seluruh sel.'
        : `Resistansi pada Sel #${maxResCell.index} lebih tinggi (${maxResCell.wireResistanceMohm.toFixed(1)} mΩ). Kencangkan skun/busbar dan cek soket kabel balance.`,
  });

  // Diagnostic 4: Thermal & MOSFET
  const maxTemp = Math.max(telemetry.mosTempC, telemetry.temp1C, telemetry.temp2C);
  diagnostics.push({
    id: 'thermal',
    title: 'Kesehatan Termal & MOSFET',
    status: maxTemp < 45 ? 'nominal' : maxTemp < 60 ? 'warning' : 'critical',
    metric: `MOS ${telemetry.mosTempC.toFixed(1)} °C · Sel ${Math.max(telemetry.temp1C, telemetry.temp2C).toFixed(1)} °C`,
    recommendation:
      maxTemp < 45
        ? 'Suhu MOSFET dan sel berada di zona operasi optimal.'
        : 'Suhu mendekati batas atas. Kurangi arus charge/discharge kontinu atau tambah pendinginan aktif.',
  });

  return {
    sohPercent,
    capacityHealthPercent,
    balanceScorePercent,
    resistanceHealthPercent,
    grade,
    minCell,
    maxCell,
    avgCellVoltage: Number(avgCellVoltage.toFixed(3)),
    deltaMv,
    avgResistanceMohm,
    maxResistanceCell: maxResCell,
    estimatedRemainingCycles,
    diagnostics,
  };
}
