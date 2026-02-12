'use client';

import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { ProjectionResult } from '@/lib/types';

interface ProjectionTableProps {
  spendProjections: ProjectionResult | null;
  demandProjections: ProjectionResult | null;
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

function formatMonth(period: string): string {
  const [year, month] = period.split('-');
  const date = new Date(parseInt(year), parseInt(month) - 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export default function ProjectionTable({ spendProjections, demandProjections, loading }: ProjectionTableProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="h-4 bg-gray-200 rounded w-48 mb-4 animate-pulse"></div>
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-gray-100 rounded animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  if (!spendProjections || !demandProjections) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Projection Details</h3>
        <p className="text-gray-500">No projection data available</p>
      </div>
    );
  }

  const projections = spendProjections.projections.map((spend, index) => ({
    period: spend.period,
    spend: spend.projected,
    spendLower: spend.lowerBound,
    spendUpper: spend.upperBound,
    demand: demandProjections.projections[index]?.projected ?? 0,
    demandLower: demandProjections.projections[index]?.lowerBound ?? 0,
    demandUpper: demandProjections.projections[index]?.upperBound ?? 0,
  }));

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">Projection Details</h3>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 text-sm">
            <span className="font-medium">Spend Trend:</span>
            {spendProjections.metrics.trend === 'up' ? (
              <TrendingUp className="w-4 h-4 text-green-600" />
            ) : spendProjections.metrics.trend === 'down' ? (
              <TrendingDown className="w-4 h-4 text-red-600" />
            ) : (
              <Minus className="w-4 h-4 text-gray-600" />
            )}
          </div>
          <div className="flex items-center gap-1 text-sm">
            <span className="font-medium">Demand Trend:</span>
            {demandProjections.metrics.trend === 'up' ? (
              <TrendingUp className="w-4 h-4 text-green-600" />
            ) : demandProjections.metrics.trend === 'down' ? (
              <TrendingDown className="w-4 h-4 text-red-600" />
            ) : (
              <Minus className="w-4 h-4 text-gray-600" />
            )}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Period
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Projected Spend
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Spend Range (95% CI)
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Projected Units
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Units Range (95% CI)
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {projections.map((proj) => (
              <tr key={proj.period} className="hover:bg-gray-50">
                <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                  {formatMonth(proj.period)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-900">
                  {formatCurrency(proj.spend)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-500">
                  {formatCurrency(proj.spendLower)} - {formatCurrency(proj.spendUpper)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-900">
                  {formatNumber(proj.demand)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-500">
                  {formatNumber(proj.demandLower)} - {formatNumber(proj.demandUpper)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Model Confidence */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">Model Confidence:</span>
          <div className="flex items-center gap-4">
            <span>
              Spend: <span className="font-medium">{spendProjections.metrics.confidence.toFixed(0)}%</span>
            </span>
            <span>
              Demand: <span className="font-medium">{demandProjections.metrics.confidence.toFixed(0)}%</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
