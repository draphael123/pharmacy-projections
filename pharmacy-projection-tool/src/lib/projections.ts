import { addMonths, format } from 'date-fns';
import { Projection, ProjectionResult, MonthlyAggregate } from './types';

interface DataPoint {
  period: string;
  value: number;
}

// Calculate mean of an array
function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

// Calculate standard deviation
function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const squareDiffs = values.map(v => Math.pow(v - avg, 2));
  return Math.sqrt(mean(squareDiffs));
}

// Linear regression
function linearRegression(values: number[]): { slope: number; intercept: number; rSquared: number } {
  const n = values.length;
  if (n < 2) return { slope: 0, intercept: values[0] || 0, rSquared: 0 };

  const xValues = values.map((_, i) => i);
  const xMean = mean(xValues);
  const yMean = mean(values);

  let numerator = 0;
  let denominator = 0;

  for (let i = 0; i < n; i++) {
    numerator += (xValues[i] - xMean) * (values[i] - yMean);
    denominator += Math.pow(xValues[i] - xMean, 2);
  }

  const slope = denominator !== 0 ? numerator / denominator : 0;
  const intercept = yMean - slope * xMean;

  // Calculate R-squared
  const predictions = xValues.map(x => slope * x + intercept);
  const ssRes = values.reduce((sum, y, i) => sum + Math.pow(y - predictions[i], 2), 0);
  const ssTot = values.reduce((sum, y) => sum + Math.pow(y - yMean, 2), 0);
  const rSquared = ssTot !== 0 ? 1 - ssRes / ssTot : 0;

  return { slope, intercept, rSquared: Math.max(0, rSquared) };
}

// Exponential smoothing
function exponentialSmoothing(values: number[], alpha: number = 0.3): number[] {
  if (values.length === 0) return [];

  const smoothed: number[] = [values[0]];

  for (let i = 1; i < values.length; i++) {
    smoothed.push(alpha * values[i] + (1 - alpha) * smoothed[i - 1]);
  }

  return smoothed;
}

// Moving average
function movingAverage(values: number[], window: number = 4): number {
  if (values.length === 0) return 0;

  const actualWindow = Math.min(window, values.length);
  const recent = values.slice(-actualWindow);

  return mean(recent);
}

// Generate future periods (months)
function generateFuturePeriods(lastPeriod: string, count: number): string[] {
  const periods: string[] = [];

  // Parse the last period (YYYY-MM)
  const [year, month] = lastPeriod.split('-').map(Number);
  let date = new Date(year, month - 1, 1);

  for (let i = 1; i <= count; i++) {
    date = addMonths(date, 1);
    periods.push(format(date, 'yyyy-MM'));
  }

  return periods;
}

export function generateProjections(
  historical: DataPoint[],
  periodsAhead: number = 3
): ProjectionResult {
  if (historical.length === 0) {
    return {
      historical: [],
      projections: [],
      metrics: {
        trend: 'stable',
        growthRate: 0,
        confidence: 0,
      },
    };
  }

  const values = historical.map(d => d.value);
  const lastPeriod = historical[historical.length - 1].period;

  // Calculate components
  const { slope, intercept, rSquared } = linearRegression(values);
  const smoothed = exponentialSmoothing(values, 0.3);
  const ma = movingAverage(values, 4);

  // Generate future periods
  const futurePeriods = generateFuturePeriods(lastPeriod, periodsAhead);
  const projections: Projection[] = [];

  // Calculate standard deviation for confidence intervals
  const stdDev = standardDeviation(values);

  for (let i = 0; i < futurePeriods.length; i++) {
    const period = futurePeriods[i];
    const futureIndex = values.length + i;

    // Linear regression projection (40% weight)
    const linearProj = slope * futureIndex + intercept;

    // Exponential smoothing projection (35% weight)
    // Project forward from last smoothed value
    const lastSmoothed = smoothed[smoothed.length - 1];
    const expProj = lastSmoothed + (slope * (i + 1));

    // Moving average projection (25% weight)
    // Assume continuation of recent average
    const maProj = ma + (slope * (i + 1));

    // Weighted ensemble
    const projected = linearProj * 0.4 + expProj * 0.35 + maProj * 0.25;

    // Confidence interval widens over time
    const margin = stdDev * 1.96 * (1 + i * 0.1);

    projections.push({
      period,
      projected: Math.max(0, projected),
      lowerBound: Math.max(0, projected - margin),
      upperBound: projected + margin,
    });
  }

  // Calculate trend
  let trend: 'up' | 'down' | 'stable' = 'stable';
  let growthRate = 0;

  if (values.length >= 2) {
    const lastValue = values[values.length - 1];
    const prevValue = values[values.length - 2];

    if (prevValue > 0) {
      growthRate = ((lastValue - prevValue) / prevValue) * 100;

      if (growthRate > 5) trend = 'up';
      else if (growthRate < -5) trend = 'down';
    }
  }

  // Confidence score (0-100)
  const confidence = Math.min(100, Math.max(0, rSquared * 100));

  return {
    historical,
    projections,
    metrics: {
      trend,
      growthRate,
      confidence,
      rSquared,
    },
  };
}

export function generateSpendProjections(
  aggregates: MonthlyAggregate[],
  periodsAhead: number = 3
): ProjectionResult {
  const historical = aggregates.map(agg => ({
    period: agg.month,
    value: agg.totalSpend,
  }));

  return generateProjections(historical, periodsAhead);
}

export function generateDemandProjections(
  aggregates: MonthlyAggregate[],
  periodsAhead: number = 3
): ProjectionResult {
  const historical = aggregates.map(agg => ({
    period: agg.month,
    value: agg.totalQuantity,
  }));

  return generateProjections(historical, periodsAhead);
}
