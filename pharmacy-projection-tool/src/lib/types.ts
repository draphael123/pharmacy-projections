// Core data types for Pharmacy Projection Tool

export type PharmacyName = 'belmar' | 'curexa' | 'tph';

export interface InvoiceRecord {
  pharmacy: PharmacyName;
  invoiceNumber: string;
  invoiceDate: Date;
  medicationName: string;
  quantity: number;
  amount: number;
  patientName?: string;
  providerName?: string;
  unitPrice?: number;
}

export interface MonthlyAggregate {
  month: string; // YYYY-MM format
  pharmacy: PharmacyName | 'all';
  totalSpend: number;
  totalQuantity: number;
  invoiceCount: number;
  uniquePatients: number;
  medicationBreakdown: MedicationBreakdown[];
}

export interface MedicationBreakdown {
  name: string;
  quantity: number;
  spend: number;
  orderCount: number;
}

export interface Projection {
  period: string;
  projected: number;
  lowerBound: number;
  upperBound: number;
}

export interface ProjectionResult {
  historical: { period: string; value: number }[];
  projections: Projection[];
  metrics: {
    trend: 'up' | 'down' | 'stable';
    growthRate: number;
    confidence: number;
    rSquared?: number;
  };
}

export interface DashboardStats {
  totalSpend: number;
  totalQuantity: number;
  invoiceCount: number;
  pharmacyCount: number;
  uniquePatients: number;
  monthOverMonthGrowth: number;
}

export interface PharmacyComparison {
  pharmacy: PharmacyName;
  totalSpend: number;
  totalQuantity: number;
  invoiceCount: number;
  averageOrderValue: number;
}

export interface MedicationTrend {
  name: string;
  totalQuantity: number;
  totalSpend: number;
  monthlyData: { month: string; quantity: number; spend: number }[];
  trend: 'up' | 'down' | 'stable';
  growthRate: number;
}

// Parser configuration
export interface ParsedFileResult {
  pharmacy: PharmacyName;
  fileName: string;
  records: InvoiceRecord[];
  recordCount: number;
  dateRange: { start: Date; end: Date };
}

// API response types
export interface LoadDataResponse {
  success: boolean;
  data?: {
    records: InvoiceRecord[];
    aggregates: MonthlyAggregate[];
    stats: DashboardStats;
    pharmacyComparison: PharmacyComparison[];
  };
  error?: string;
}

export interface ProjectionsResponse {
  success: boolean;
  data?: {
    spend: ProjectionResult;
    demand: ProjectionResult;
    topMedications: MedicationTrend[];
  };
  error?: string;
}
