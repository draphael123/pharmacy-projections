'use client';

import { useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ChartOptions,
  ChartData,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { ProjectionResult } from '@/lib/types';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface SpendChartProps {
  projectionData: ProjectionResult | null;
  loading?: boolean;
  title?: string;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatMonth(period: string): string {
  const [year, month] = period.split('-');
  const date = new Date(parseInt(year), parseInt(month) - 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export default function SpendChart({ projectionData, loading, title = 'Monthly Spend Projections' }: SpendChartProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="h-4 bg-gray-200 rounded w-48 mb-4 animate-pulse"></div>
        <div className="h-64 bg-gray-100 rounded animate-pulse"></div>
      </div>
    );
  }

  if (!projectionData) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>
        <div className="h-64 flex items-center justify-center text-gray-500">
          No data available
        </div>
      </div>
    );
  }

  const { historical, projections, metrics } = projectionData;

  // Combine labels
  const historicalLabels = historical.map(d => formatMonth(d.period));
  const projectionLabels = projections.map(p => formatMonth(p.period));
  const allLabels = [...historicalLabels, ...projectionLabels];

  // Historical data (with nulls for projection period)
  const historicalValues = [...historical.map(d => d.value), ...projections.map(() => null)];

  // Projection data (with nulls for historical period, connect to last historical)
  const projectionValues = [
    ...historical.slice(0, -1).map(() => null),
    historical[historical.length - 1]?.value ?? null,
    ...projections.map(p => p.projected),
  ];

  // Confidence bounds
  const upperBounds = [
    ...historical.map(() => null),
    ...projections.map(p => p.upperBound),
  ];

  const lowerBounds = [
    ...historical.map(() => null),
    ...projections.map(p => p.lowerBound),
  ];

  const data: ChartData<'line'> = {
    labels: allLabels,
    datasets: [
      {
        label: 'Actual Spend',
        data: historicalValues,
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.5)',
        borderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
        tension: 0.1,
      },
      {
        label: 'Projected Spend',
        data: projectionValues,
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.5)',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 4,
        pointHoverRadius: 6,
        tension: 0.1,
      },
      {
        label: 'Upper Bound (95% CI)',
        data: upperBounds,
        borderColor: 'rgba(34, 197, 94, 0.3)',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        borderWidth: 1,
        pointRadius: 0,
        fill: '+1',
        tension: 0.1,
      },
      {
        label: 'Lower Bound (95% CI)',
        data: lowerBounds,
        borderColor: 'rgba(34, 197, 94, 0.3)',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        borderWidth: 1,
        pointRadius: 0,
        fill: false,
        tension: 0.1,
      },
    ],
  };

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          filter: (item) => !item.text.includes('Bound'),
        },
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const value = context.parsed.y;
            if (value === null) return '';
            return `${context.dataset.label}: ${formatCurrency(value)}`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (value) => formatCurrency(value as number),
        },
      },
    },
  };

  const trendColor = metrics.trend === 'up' ? 'text-green-600' : metrics.trend === 'down' ? 'text-red-600' : 'text-gray-600';
  const trendIcon = metrics.trend === 'up' ? '↑' : metrics.trend === 'down' ? '↓' : '→';

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <div className="flex items-center gap-4 text-sm">
          <span className={`font-medium ${trendColor}`}>
            {trendIcon} {metrics.growthRate >= 0 ? '+' : ''}{metrics.growthRate.toFixed(1)}% MoM
          </span>
          <span className="text-gray-500">
            Confidence: {metrics.confidence.toFixed(0)}%
          </span>
        </div>
      </div>
      <div className="h-80">
        <Line data={data} options={options} />
      </div>
    </div>
  );
}
