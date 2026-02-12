import { NextRequest, NextResponse } from 'next/server';
import * as path from 'path';
import { loadAllInvoices } from '@/lib/parsers';
import {
  aggregateByMonth,
  aggregateByPharmacy,
  getMedicationTrends,
} from '@/lib/aggregation';
import {
  generateSpendProjections,
  generateDemandProjections,
} from '@/lib/projections';
import { ProjectionsResponse, PharmacyName, InvoiceRecord } from '@/lib/types';

// Cache for loaded data
let cachedRecords: {
  records: InvoiceRecord[];
  timestamp: number;
} | null = null;

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getDataDirectory(): string {
  const appRoot = process.cwd();
  return path.resolve(appRoot, '..');
}

function getRecords(): InvoiceRecord[] {
  const now = Date.now();

  if (cachedRecords && now - cachedRecords.timestamp < CACHE_TTL) {
    return cachedRecords.records;
  }

  const dataDir = getDataDirectory();
  const records = loadAllInvoices(dataDir);

  cachedRecords = {
    records,
    timestamp: now,
  };

  return records;
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const pharmacy = searchParams.get('pharmacy') as PharmacyName | null;
    const periodsParam = searchParams.get('periods');
    const periods = periodsParam ? parseInt(periodsParam, 10) : 3;

    // Load records
    let records = getRecords();

    // Filter by pharmacy if specified
    if (pharmacy && ['belmar', 'curexa', 'tph'].includes(pharmacy)) {
      records = records.filter(r => r.pharmacy === pharmacy);
    }

    // Calculate aggregates
    const aggregates = aggregateByMonth(records);

    // Generate projections
    const spendProjections = generateSpendProjections(aggregates, periods);
    const demandProjections = generateDemandProjections(aggregates, periods);

    // Get top medication trends
    const topMedications = getMedicationTrends(records, 10);

    return NextResponse.json<ProjectionsResponse>({
      success: true,
      data: {
        spend: spendProjections,
        demand: demandProjections,
        topMedications,
      },
    });
  } catch (error) {
    console.error('Error generating projections:', error);
    return NextResponse.json<ProjectionsResponse>(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      },
      { status: 500 }
    );
  }
}
