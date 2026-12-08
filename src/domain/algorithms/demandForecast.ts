import type { ForecastModelRun, WaterRecord } from '@/domain/entities';

/**
 * Deterministic PRNG (Mulberry32) for reproducible 365-day synthetic zone demand series.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateSyntheticWaterSeries(
  zoneId: string,
  baseDemandLiters = 140000,
  days = 365
): WaterRecord[] {
  const rand = mulberry32(hashString(zoneId));
  const records: WaterRecord[] = [];
  const start = new Date('2025-12-09T00:00:00Z');

  for (let i = 0; i < days; i += 1) {
    const d = new Date(start.getTime() + i * 86400000);
    const seasonal = Math.sin((2 * Math.PI * i) / 365 - 0.5) * 0.14 * baseDemandLiters;
    const weekly = (d.getUTCDay() === 0 || d.getUTCDay() === 6 ? 0.05 : -0.01) * baseDemandLiters;
    const trend = (i / days) * 0.04 * baseDemandLiters;
    const noise = (rand() - 0.5) * 0.08 * baseDemandLiters;

    const demand = Math.max(20000, Math.round(baseDemandLiters + seasonal + weekly + trend + noise));
    const supply = Math.round(demand * (0.91 + (rand() - 0.5) * 0.08));

    records.push({
      date: d.toISOString().slice(0, 10),
      zoneId,
      demandLiters: demand,
      supplyLiters: supply,
      classification: 'synthetic',
    });
  }

  return records;
}

function computeMaeAndRmse(actual: number[], predicted: number[]): { mae: number; rmse: number } {
  if (actual.length === 0) return { mae: 0, rmse: 0 };
  let absSum = 0;
  let sqSum = 0;
  for (let i = 0; i < actual.length; i += 1) {
    const err = actual[i] - predicted[i];
    absSum += Math.abs(err);
    sqSum += err * err;
  }
  return {
    mae: Math.round(absSum / actual.length),
    rmse: Math.round(Math.sqrt(sqSum / actual.length)),
  };
}

/**
 * Runs chronological 70/15/15 train/validation/test split comparing
 * multivariate seasonal linear regression (trend + sin/cos seasonality + lag-1)
 * against a 7-day moving-average baseline. Computes honest MAE and RMSE on held-out test split.
 */
export function runDemandForecast(zoneId: string, baseDemandLiters = 140000): ForecastModelRun {
  const series = generateSyntheticWaterSeries(zoneId, baseDemandLiters, 365);
  const n = series.length;
  const trainEnd = Math.floor(n * 0.7); // 255 days
  const valEnd = Math.floor(n * 0.85); // 55 days val, 55 days test

  // Fit ordinary least squares on train set: y ~ b0 + b1*t + b2*sin(2pi*t/365) + b3*cos(2pi*t/365) + b4*y_{t-1}
  // Using simple ridge-stabilized normal equations on 5 features
  const featurize = (idx: number, prevDemand: number): number[] => {
    const t = idx / 365;
    const angle = (2 * Math.PI * idx) / 365;
    return [1, t, Math.sin(angle), Math.cos(angle), prevDemand / baseDemandLiters];
  };

  const dims = 5;
  const xtx = Array.from({ length: dims }, () => Array(dims).fill(0));
  const xty = Array(dims).fill(0);

  for (let i = 1; i < trainEnd; i += 1) {
    const x = featurize(i, series[i - 1].demandLiters);
    const y = series[i].demandLiters;
    for (let r = 0; r < dims; r += 1) {
      xty[r] += x[r] * y;
      for (let c = 0; c < dims; c += 1) {
        xtx[r][c] += x[r] * x[c];
      }
    }
  }
  // Small L2 ridge on non-intercept terms for numerical stability
  for (let d = 1; d < dims; d += 1) {
    xtx[d][d] += 0.05;
  }

  const weights = solveLinearSystem(xtx, xty);

  const predictAt = (idx: number, prevDemand: number): number => {
    const x = featurize(idx, prevDemand);
    let pred = 0;
    for (let d = 0; d < dims; d += 1) {
      pred += weights[d] * x[d];
    }
    return Math.max(10000, Math.round(pred));
  };

  const movingAvgAt = (idx: number, window = 7): number => {
    const start = Math.max(0, idx - window);
    let sum = 0;
    let count = 0;
    for (let j = start; j < idx; j += 1) {
      sum += series[j].demandLiters;
      count += 1;
    }
    return count > 0 ? Math.round(sum / count) : series[0].demandLiters;
  };

  const points: ForecastModelRun['points'] = [];
  const testActual: number[] = [];
  const testModelPred: number[] = [];
  const testBaselinePred: number[] = [];

  for (let i = 0; i < n; i += 1) {
    const split: 'train' | 'validation' | 'test' =
      i < trainEnd ? 'train' : i < valEnd ? 'validation' : 'test';
    const prev = i > 0 ? series[i - 1].demandLiters : series[0].demandLiters;
    const pred = predictAt(i, prev);
    const base = movingAvgAt(i, 7);

    if (split === 'test') {
      testActual.push(series[i].demandLiters);
      testModelPred.push(pred);
      testBaselinePred.push(base);
    }

    points.push({
      date: series[i].date,
      split,
      actualLiters: series[i].demandLiters,
      predictedLiters: pred,
      baselineLiters: base,
    });
  }

  // 14-day forward synthetic projection beyond day 365
  let lastDemand = series[n - 1].demandLiters;
  const lastDateMs = Date.parse(series[n - 1].date);
  const recentWindow = series.slice(-7).map((r) => r.demandLiters);

  for (let f = 1; f <= 14; f += 1) {
    const idx = n - 1 + f;
    const pred = predictAt(idx, lastDemand);
    const base = Math.round(recentWindow.reduce((a, b) => a + b, 0) / recentWindow.length);
    const d = new Date(lastDateMs + f * 86400000).toISOString().slice(0, 10);

    points.push({
      date: d,
      split: 'forecast',
      actualLiters: null,
      predictedLiters: pred,
      baselineLiters: base,
    });

    lastDemand = pred;
    recentWindow.shift();
    recentWindow.push(pred);
  }

  const modelErr = computeMaeAndRmse(testActual, testModelPred);
  const baseErr = computeMaeAndRmse(testActual, testBaselinePred);

  return {
    id: `FC-${zoneId}-${Date.now()}`,
    zoneId,
    modelName: 'Seasonal Ridge Linear Regression (lag-1 + annual harmonics)',
    baselineName: '7-Day Moving Average Baseline',
    trainDays: trainEnd,
    validationDays: valEnd - trainEnd,
    testDays: n - valEnd,
    modelMae: modelErr.mae,
    modelRmse: modelErr.rmse,
    baselineMae: baseErr.mae,
    baselineRmse: baseErr.rmse,
    outperformsBaseline: modelErr.rmse <= baseErr.rmse,
    points,
    limitations:
      'Trained and evaluated exclusively on reproducible 365-day synthetic data. Synthetic test error does not represent live municipal demand forecasting accuracy.',
    createdAt: new Date().toISOString(),
  };
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) {
        pivot = row;
      }
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const div = M[col][col] || 1e-9;
    for (let j = col; j <= n; j += 1) {
      M[col][j] /= div;
    }
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j += 1) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}
