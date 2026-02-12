'use client';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
  ChartData,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { MedicationTrend } from '@/lib/types';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

interface DemandChartProps {
  medications: MedicationTrend[] | null;
  loading?: boolean;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function truncateLabel(label: string, maxLength: number = 30): string {
  if (label.length <= maxLength) return label;
  return label.substring(0, maxLength - 3) + '...';
}

export default function DemandChart({ medications, loading }: DemandChartProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="h-4 bg-gray-200 rounded w-48 mb-4 animate-pulse"></div>
        <div className="h-64 bg-gray-100 rounded animate-pulse"></div>
      </div>
    );
  }

  if (!medications || medications.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Medications by Revenue</h3>
        <div className="h-64 flex items-center justify-center text-gray-500">
          No data available
        </div>
      </div>
    );
  }

  const labels = medications.map(m => truncateLabel(m.name));
  const spendData = medications.map(m => m.totalSpend);
  const quantityData = medications.map(m => m.totalQuantity);

  const data: ChartData<'bar'> = {
    labels,
    datasets: [
      {
        label: 'Total Revenue ($)',
        data: spendData,
        backgroundColor: 'rgba(59, 130, 246, 0.8)',
        borderColor: 'rgb(59, 130, 246)',
        borderWidth: 1,
        yAxisID: 'y',
      },
    ],
  };

  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y' as const,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const med = medications[context.dataIndex];
            return [
              `Revenue: ${formatCurrency(med.totalSpend)}`,
              `Quantity: ${formatNumber(med.totalQuantity)}`,
              `Trend: ${med.trend === 'up' ? '↑' : med.trend === 'down' ? '↓' : '→'} ${med.growthRate.toFixed(1)}%`,
            ];
          },
        },
      },
    },
    scales: {
      x: {
        ticks: {
          callback: (value) => formatCurrency(value as number),
        },
      },
      y: {
        ticks: {
          font: {
            size: 11,
          },
        },
      },
    },
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Medications by Revenue</h3>
      <div className="h-96">
        <Bar data={data} options={options} />
      </div>
    </div>
  );
}
