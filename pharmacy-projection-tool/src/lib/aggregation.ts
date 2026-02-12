import { format } from 'date-fns';
import {
  InvoiceRecord,
  MonthlyAggregate,
  MedicationBreakdown,
  DashboardStats,
  PharmacyComparison,
  PharmacyName,
  MedicationTrend,
} from './types';

export function aggregateByMonth(records: InvoiceRecord[]): MonthlyAggregate[] {
  const monthMap = new Map<string, {
    totalSpend: number;
    totalQuantity: number;
    invoiceNumbers: Set<string>;
    patients: Set<string>;
    medications: Map<string, { quantity: number; spend: number; orderCount: number }>;
  }>();

  for (const record of records) {
    const month = format(record.invoiceDate, 'yyyy-MM');

    if (!monthMap.has(month)) {
      monthMap.set(month, {
        totalSpend: 0,
        totalQuantity: 0,
        invoiceNumbers: new Set(),
        patients: new Set(),
        medications: new Map(),
      });
    }

    const agg = monthMap.get(month)!;
    agg.totalSpend += record.amount;
    agg.totalQuantity += record.quantity;

    if (record.invoiceNumber) {
      agg.invoiceNumbers.add(record.invoiceNumber);
    }

    if (record.patientName) {
      agg.patients.add(record.patientName);
    }

    // Medication breakdown
    const medName = record.medicationName;
    if (!agg.medications.has(medName)) {
      agg.medications.set(medName, { quantity: 0, spend: 0, orderCount: 0 });
    }
    const med = agg.medications.get(medName)!;
    med.quantity += record.quantity;
    med.spend += record.amount;
    med.orderCount += 1;
  }

  // Convert to array
  const aggregates: MonthlyAggregate[] = [];

  for (const [month, data] of monthMap.entries()) {
    const medicationBreakdown: MedicationBreakdown[] = [];

    for (const [name, stats] of data.medications.entries()) {
      medicationBreakdown.push({
        name,
        quantity: stats.quantity,
        spend: stats.spend,
        orderCount: stats.orderCount,
      });
    }

    // Sort by spend descending
    medicationBreakdown.sort((a, b) => b.spend - a.spend);

    aggregates.push({
      month,
      pharmacy: 'all',
      totalSpend: data.totalSpend,
      totalQuantity: data.totalQuantity,
      invoiceCount: data.invoiceNumbers.size,
      uniquePatients: data.patients.size,
      medicationBreakdown,
    });
  }

  // Sort by month
  aggregates.sort((a, b) => a.month.localeCompare(b.month));

  return aggregates;
}

export function aggregateByPharmacy(
  records: InvoiceRecord[]
): Record<PharmacyName, MonthlyAggregate[]> {
  const pharmacyRecords: Record<PharmacyName, InvoiceRecord[]> = {
    belmar: [],
    curexa: [],
    tph: [],
  };

  for (const record of records) {
    pharmacyRecords[record.pharmacy].push(record);
  }

  return {
    belmar: aggregateByMonth(pharmacyRecords.belmar),
    curexa: aggregateByMonth(pharmacyRecords.curexa),
    tph: aggregateByMonth(pharmacyRecords.tph),
  };
}

export function calculateDashboardStats(records: InvoiceRecord[]): DashboardStats {
  const totalSpend = records.reduce((sum, r) => sum + r.amount, 0);
  const totalQuantity = records.reduce((sum, r) => sum + r.quantity, 0);

  const invoiceNumbers = new Set(records.map(r => r.invoiceNumber).filter(Boolean));
  const pharmacies = new Set(records.map(r => r.pharmacy));
  const patients = new Set(records.map(r => r.patientName).filter(Boolean));

  // Calculate month-over-month growth
  const monthlyAggregates = aggregateByMonth(records);
  let monthOverMonthGrowth = 0;

  if (monthlyAggregates.length >= 2) {
    const lastMonth = monthlyAggregates[monthlyAggregates.length - 1];
    const prevMonth = monthlyAggregates[monthlyAggregates.length - 2];

    if (prevMonth.totalSpend > 0) {
      monthOverMonthGrowth = ((lastMonth.totalSpend - prevMonth.totalSpend) / prevMonth.totalSpend) * 100;
    }
  }

  return {
    totalSpend,
    totalQuantity,
    invoiceCount: invoiceNumbers.size,
    pharmacyCount: pharmacies.size,
    uniquePatients: patients.size,
    monthOverMonthGrowth,
  };
}

export function calculatePharmacyComparison(records: InvoiceRecord[]): PharmacyComparison[] {
  const pharmacyData: Record<PharmacyName, {
    totalSpend: number;
    totalQuantity: number;
    invoiceNumbers: Set<string>;
  }> = {
    belmar: { totalSpend: 0, totalQuantity: 0, invoiceNumbers: new Set() },
    curexa: { totalSpend: 0, totalQuantity: 0, invoiceNumbers: new Set() },
    tph: { totalSpend: 0, totalQuantity: 0, invoiceNumbers: new Set() },
  };

  for (const record of records) {
    const data = pharmacyData[record.pharmacy];
    data.totalSpend += record.amount;
    data.totalQuantity += record.quantity;
    if (record.invoiceNumber) {
      data.invoiceNumbers.add(record.invoiceNumber);
    }
  }

  const comparisons: PharmacyComparison[] = [];

  for (const [pharmacy, data] of Object.entries(pharmacyData) as [PharmacyName, typeof pharmacyData.belmar][]) {
    const invoiceCount = data.invoiceNumbers.size;
    comparisons.push({
      pharmacy,
      totalSpend: data.totalSpend,
      totalQuantity: data.totalQuantity,
      invoiceCount,
      averageOrderValue: invoiceCount > 0 ? data.totalSpend / invoiceCount : 0,
    });
  }

  // Sort by total spend descending
  comparisons.sort((a, b) => b.totalSpend - a.totalSpend);

  return comparisons;
}

export function getMedicationTrends(records: InvoiceRecord[], limit: number = 10): MedicationTrend[] {
  const medicationData = new Map<string, {
    totalQuantity: number;
    totalSpend: number;
    monthlyData: Map<string, { quantity: number; spend: number }>;
  }>();

  for (const record of records) {
    const name = record.medicationName;
    const month = format(record.invoiceDate, 'yyyy-MM');

    if (!medicationData.has(name)) {
      medicationData.set(name, {
        totalQuantity: 0,
        totalSpend: 0,
        monthlyData: new Map(),
      });
    }

    const data = medicationData.get(name)!;
    data.totalQuantity += record.quantity;
    data.totalSpend += record.amount;

    if (!data.monthlyData.has(month)) {
      data.monthlyData.set(month, { quantity: 0, spend: 0 });
    }

    const monthData = data.monthlyData.get(month)!;
    monthData.quantity += record.quantity;
    monthData.spend += record.amount;
  }

  // Convert to array and calculate trends
  const trends: MedicationTrend[] = [];

  for (const [name, data] of medicationData.entries()) {
    const monthlyArray = Array.from(data.monthlyData.entries())
      .map(([month, stats]) => ({ month, ...stats }))
      .sort((a, b) => a.month.localeCompare(b.month));

    // Calculate trend
    let trend: 'up' | 'down' | 'stable' = 'stable';
    let growthRate = 0;

    if (monthlyArray.length >= 2) {
      const lastMonth = monthlyArray[monthlyArray.length - 1];
      const prevMonth = monthlyArray[monthlyArray.length - 2];

      if (prevMonth.quantity > 0) {
        growthRate = ((lastMonth.quantity - prevMonth.quantity) / prevMonth.quantity) * 100;

        if (growthRate > 5) trend = 'up';
        else if (growthRate < -5) trend = 'down';
      }
    }

    trends.push({
      name,
      totalQuantity: data.totalQuantity,
      totalSpend: data.totalSpend,
      monthlyData: monthlyArray,
      trend,
      growthRate,
    });
  }

  // Sort by total spend and limit
  trends.sort((a, b) => b.totalSpend - a.totalSpend);

  return trends.slice(0, limit);
}
