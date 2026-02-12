'use client';

import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';
import StatsCards from '@/components/StatsCards';
import PharmacySelector from '@/components/PharmacySelector';
import SpendChart from '@/components/SpendChart';
import DemandChart from '@/components/DemandChart';
import ProjectionTable from '@/components/ProjectionTable';
import PharmacyComparison from '@/components/PharmacyComparison';
import {
  DashboardStats,
  PharmacyComparison as PharmacyComparisonType,
  ProjectionResult,
  MedicationTrend,
  PharmacyName,
} from '@/lib/types';

interface DashboardData {
  stats: DashboardStats | null;
  pharmacyComparison: PharmacyComparisonType[] | null;
}

interface ProjectionData {
  spend: ProjectionResult | null;
  demand: ProjectionResult | null;
  topMedications: MedicationTrend[] | null;
}

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    stats: null,
    pharmacyComparison: null,
  });
  const [projectionData, setProjectionData] = useState<ProjectionData>({
    spend: null,
    demand: null,
    topMedications: null,
  });
  const [selectedPharmacy, setSelectedPharmacy] = useState<PharmacyName | 'all'>('all');
  const [projectionsLoading, setProjectionsLoading] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/load-data');
      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to load data');
      }

      setDashboardData({
        stats: result.data.stats,
        pharmacyComparison: result.data.pharmacyComparison,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProjections = useCallback(async () => {
    try {
      setProjectionsLoading(true);

      const params = new URLSearchParams();
      if (selectedPharmacy !== 'all') {
        params.set('pharmacy', selectedPharmacy);
      }
      params.set('periods', '3');

      const response = await fetch(`/api/projections?${params.toString()}`);
      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to load projections');
      }

      setProjectionData({
        spend: result.data.spend,
        demand: result.data.demand,
        topMedications: result.data.topMedications,
      });
    } catch (err) {
      console.error('Error loading projections:', err);
    } finally {
      setProjectionsLoading(false);
    }
  }, [selectedPharmacy]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    if (!loading) {
      loadProjections();
    }
  }, [loading, loadProjections]);

  const handleRefresh = async () => {
    // Clear cache and reload
    await fetch('/api/load-data', { method: 'POST' });
    await loadDashboardData();
    await loadProjections();
  };

  const handlePharmacyChange = (pharmacy: PharmacyName | 'all') => {
    setSelectedPharmacy(pharmacy);
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Pharmacy Projection Dashboard
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Monthly spend and demand forecasting
              </p>
            </div>
            <div className="flex items-center gap-4">
              <PharmacySelector
                value={selectedPharmacy}
                onChange={handlePharmacyChange}
              />
              <button
                onClick={handleRefresh}
                disabled={loading}
                className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-4">
            <div className="flex items-center">
              <AlertCircle className="w-5 h-5 text-red-500 mr-2" />
              <span className="text-red-700">{error}</span>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <StatsCards stats={dashboardData.stats} loading={loading} />

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <SpendChart
            projectionData={projectionData.spend}
            loading={projectionsLoading}
            title="Monthly Spend Projections"
          />
          <SpendChart
            projectionData={projectionData.demand}
            loading={projectionsLoading}
            title="Monthly Demand Projections (Units)"
          />
        </div>

        {/* Second Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2">
            <DemandChart
              medications={projectionData.topMedications}
              loading={projectionsLoading}
            />
          </div>
          <PharmacyComparison
            data={dashboardData.pharmacyComparison}
            loading={loading}
          />
        </div>

        {/* Projection Table */}
        <ProjectionTable
          spendProjections={projectionData.spend}
          demandProjections={projectionData.demand}
          loading={projectionsLoading}
        />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <p className="text-sm text-gray-500 text-center">
            Data covers September 2025 - February 2026 | Projections based on historical trends
          </p>
        </div>
      </footer>
    </div>
  );
}
