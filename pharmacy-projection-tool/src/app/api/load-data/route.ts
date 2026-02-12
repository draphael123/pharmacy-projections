import { NextResponse } from 'next/server';
import * as path from 'path';
import { loadAllInvoices } from '@/lib/parsers';
import {
  aggregateByMonth,
  calculateDashboardStats,
  calculatePharmacyComparison,
} from '@/lib/aggregation';
import { LoadDataResponse, InvoiceRecord } from '@/lib/types';

// Cache for loaded data
let cachedData: {
  records: InvoiceRecord[];
  timestamp: number;
} | null = null;

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getDataDirectory(): string {
  // Data directory is one level up from the app
  const appRoot = process.cwd();
  return path.resolve(appRoot, '..');
}

export async function GET() {
  try {
    const now = Date.now();

    // Check cache
    if (cachedData && now - cachedData.timestamp < CACHE_TTL) {
      const records = cachedData.records;
      const aggregates = aggregateByMonth(records);
      const stats = calculateDashboardStats(records);
      const pharmacyComparison = calculatePharmacyComparison(records);

      return NextResponse.json<LoadDataResponse>({
        success: true,
        data: {
          records,
          aggregates,
          stats,
          pharmacyComparison,
        },
      });
    }

    // Load data from files
    const dataDir = getDataDirectory();
    console.log('Loading data from:', dataDir);

    const records = loadAllInvoices(dataDir);
    console.log(`Loaded ${records.length} invoice records`);

    // Update cache
    cachedData = {
      records,
      timestamp: now,
    };

    // Calculate aggregates
    const aggregates = aggregateByMonth(records);
    const stats = calculateDashboardStats(records);
    const pharmacyComparison = calculatePharmacyComparison(records);

    return NextResponse.json<LoadDataResponse>({
      success: true,
      data: {
        records,
        aggregates,
        stats,
        pharmacyComparison,
      },
    });
  } catch (error) {
    console.error('Error loading data:', error);
    return NextResponse.json<LoadDataResponse>(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      },
      { status: 500 }
    );
  }
}

// Clear cache endpoint
export async function POST() {
  cachedData = null;
  return NextResponse.json({ success: true, message: 'Cache cleared' });
}
