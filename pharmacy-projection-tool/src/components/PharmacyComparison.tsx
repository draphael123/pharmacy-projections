'use client';

import { PharmacyComparison as PharmacyComparisonType } from '@/lib/types';

interface PharmacyComparisonProps {
  data: PharmacyComparisonType[] | null;
  loading?: boolean;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}

const PHARMACY_COLORS: Record<string, { bg: string; text: string; bar: string }> = {
  belmar: { bg: 'bg-blue-100', text: 'text-blue-800', bar: 'bg-blue-500' },
  curexa: { bg: 'bg-green-100', text: 'text-green-800', bar: 'bg-green-500' },
  tph: { bg: 'bg-purple-100', text: 'text-purple-800', bar: 'bg-purple-500' },
};

const PHARMACY_NAMES: Record<string, string> = {
  belmar: 'Belmar',
  curexa: 'Curexa',
  tph: 'TPH',
};

export default function PharmacyComparison({ data, loading }: PharmacyComparisonProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="h-4 bg-gray-200 rounded w-48 mb-4 animate-pulse"></div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-gray-100 rounded animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Pharmacy Comparison</h3>
        <p className="text-gray-500">No comparison data available</p>
      </div>
    );
  }

  const maxSpend = Math.max(...data.map(d => d.totalSpend));

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Pharmacy Comparison</h3>

      <div className="space-y-4">
        {data.map((pharmacy) => {
          const colors = PHARMACY_COLORS[pharmacy.pharmacy] || PHARMACY_COLORS.belmar;
          const percentage = maxSpend > 0 ? (pharmacy.totalSpend / maxSpend) * 100 : 0;

          return (
            <div key={pharmacy.pharmacy} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colors.bg} ${colors.text}`}>
                  {PHARMACY_NAMES[pharmacy.pharmacy] || pharmacy.pharmacy}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {formatCurrency(pharmacy.totalSpend)}
                </span>
              </div>

              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`${colors.bar} h-2 rounded-full transition-all duration-500`}
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>{formatNumber(pharmacy.totalQuantity)} units</span>
                <span>{formatNumber(pharmacy.invoiceCount)} invoices</span>
                <span>Avg: {formatCurrency(pharmacy.averageOrderValue)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
