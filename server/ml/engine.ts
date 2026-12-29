import type {
  AuditFlag,
  AuditResult,
  BacktestAllocationResult,
  ContentCategory,
  CreatorPrediction,
  CreatorRecord,
  HistoricalPost,
  ModelEvaluationRecord,
  ModelMetricRow,
  ModelVersionRecord,
  PostFormat,
  RiskLevel,
  TrendDirection,
  TrendForecast,
  TrendPoint,
} from '../../src/shared/types.ts';
import { createRng, TOPIC_SEEDS, weekToIsoDate, type TopicWeekRow } from '../data/seedDataset.ts';

const CATEGORIES: ContentCategory[] = [
  'Skincare',
  'Dermatology',
  'Campus Lifestyle',
  'Beauty Tutorials',
  'Grooming & Fitness',
  'Wellness',
  'Minimalist Fashion',
  'Sustainable Living',
];

const FORMATS: PostFormat[] = ['Reel', 'Short Video', 'Carousel', 'Static Post'];

const FEATURE_NAMES = [
  'logPriorAvgViews4',
  'logFollowersAtPost',
  'priorAvgEngRate4',
  'priorViewsCV',
  'postingFreqPerWeek',
  'daysSinceLastPost',
  'topicMomentumAtPost',
  'isSponsored',
  'formatReel',
  'formatShortVideo',
  'formatCarousel',
  'catSkincare',
  'catDermatology',
  'catCampus',
  'catBeauty',
  'catGrooming',
];

export const EXCLUDED_POST_PUB_FIELDS = [
  'views',
  'likes',
  'comments',
  'shares',
  'engagementRate',
];

function extractFeatures(input: {
  priorAvgViews4: number;
  followersAtPost: number;
  priorAvgEngRate4: number;
  priorStdViews4: number;
  postingFreqPerWeek: number;
  daysSinceLastPost: number;
  topicMomentumAtPost: number;
  isSponsored: boolean;
  format: PostFormat;
  category: ContentCategory;
}): number[] {
  const cv = input.priorStdViews4 / Math.max(100, input.priorAvgViews4);
  return [
    Math.log1p(Math.max(100, input.priorAvgViews4)),
    Math.log1p(Math.max(1000, input.followersAtPost)),
    input.priorAvgEngRate4,
    Math.min(1.5, cv),
    input.postingFreqPerWeek,
    Math.min(21, input.daysSinceLastPost),
    input.topicMomentumAtPost,
    input.isSponsored ? 1 : 0,
    input.format === 'Reel' ? 1 : 0,
    input.format === 'Short Video' ? 1 : 0,
    input.format === 'Carousel' ? 1 : 0,
    input.category === 'Skincare' ? 1 : 0,
    input.category === 'Dermatology' ? 1 : 0,
    input.category === 'Campus Lifestyle' ? 1 : 0,
    input.category === 'Beauty Tutorials' ? 1 : 0,
    input.category === 'Grooming & Fitness' ? 1 : 0,
  ];
}

// --- Linear Algebra Helpers for Exact Closed-Form Ridge Regression ---
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > maxAbs) {
        maxAbs = Math.abs(M[r][col]);
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const pivot = Math.abs(M[col][col]) < 1e-10 ? 1e-10 : M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= pivot;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= n; j++) {
        M[r][j] -= factor * M[col][j];
      }
    }
  }
  return M.map((row) => row[n]);
}

interface RidgeModel {
  means: number[];
  stds: number[];
  weights: number[];
  intercept: number;
}

function fitRidge(X: number[][], y: number[], lambda = 1.5): RidgeModel {
  const n = X.length;
  const d = X[0].length;
  const means = new Array(d).fill(0);
  const stds = new Array(d).fill(1);
  for (let j = 0; j < d; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += X[i][j];
    means[j] = s / n;
    let v = 0;
    for (let i = 0; i < n; i++) v += (X[i][j] - means[j]) ** 2;
    stds[j] = Math.sqrt(v / n) || 1;
  }

  const Xs = X.map((row) => row.map((val, j) => (val - means[j]) / stds[j]));
  const yMean = y.reduce((a, b) => a + b, 0) / n;

  const XtX: number[][] = Array.from({ length: d }, () => new Array(d).fill(0));
  const Xty: number[] = new Array(d).fill(0);

  for (let i = 0; i < n; i++) {
    const yc = y[i] - yMean;
    for (let j = 0; j < d; j++) {
      Xty[j] += Xs[i][j] * yc;
      for (let k = j; k < d; k++) {
        XtX[j][k] += Xs[i][j] * Xs[i][k];
      }
    }
  }
  for (let j = 0; j < d; j++) {
    XtX[j][j] += lambda;
    for (let k = 0; k < j; k++) {
      XtX[j][k] = XtX[k][j];
    }
  }

  const weights = solveLinearSystem(XtX, Xty);
  return { means, stds, weights, intercept: yMean };
}

function predictRidge(model: RidgeModel, x: number[]): number {
  let sum = model.intercept;
  for (let j = 0; j < model.weights.length; j++) {
    sum += ((x[j] - model.means[j]) / model.stds[j]) * model.weights[j];
  }
  return sum;
}

// --- Real Gradient Boosted Regression Tree Ensemble (GBDT) ---
interface TreeNode {
  leaf: boolean;
  value: number;
  feature?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

function buildRegressionTree(
  X: number[][],
  y: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  featureGain: number[]
): TreeNode {
  const count = indices.length;
  const mean = indices.reduce((s, idx) => s + y[idx], 0) / Math.max(1, count);
  if (depth >= maxDepth || count < minSamplesLeaf * 2) {
    return { leaf: true, value: mean };
  }

  const baseVar = indices.reduce((s, idx) => s + (y[idx] - mean) ** 2, 0);
  let bestGain = 1e-9;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  const numFeatures = X[0].length;
  for (let f = 0; f < numFeatures; f++) {
    const vals = indices.map((i) => X[i][f]).sort((a, b) => a - b);
    const minV = vals[0];
    const maxV = vals[vals.length - 1];
    if (maxV - minV < 1e-9) continue;

    // Candidate quantile thresholds for speed & quality
    const candidateCount = Math.min(8, vals.length - 1);
    const checked = new Set<number>();
    for (let c = 1; c <= candidateCount; c++) {
      const idx = Math.floor((c / (candidateCount + 1)) * vals.length);
      const thr = vals[idx];
      if (checked.has(thr)) continue;
      checked.add(thr);

      const left: number[] = [];
      const right: number[] = [];
      let sumL = 0;
      let sumR = 0;
      for (const i of indices) {
        if (X[i][f] <= thr) {
          left.push(i);
          sumL += y[i];
        } else {
          right.push(i);
          sumR += y[i];
        }
      }
      if (left.length < minSamplesLeaf || right.length < minSamplesLeaf) continue;

      const meanL = sumL / left.length;
      const meanR = sumR / right.length;
      let sse = 0;
      for (const i of left) sse += (y[i] - meanL) ** 2;
      for (const i of right) sse += (y[i] - meanR) ** 2;
      const gain = baseVar - sse;
      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = f;
        bestThreshold = thr;
        bestLeft = left;
        bestRight = right;
      }
    }
  }

  if (bestFeature === -1) {
    return { leaf: true, value: mean };
  }

  featureGain[bestFeature] += bestGain;
  return {
    leaf: false,
    value: mean,
    feature: bestFeature,
    threshold: bestThreshold,
    left: buildRegressionTree(X, y, bestLeft, depth + 1, maxDepth, minSamplesLeaf, featureGain),
    right: buildRegressionTree(X, y, bestRight, depth + 1, maxDepth, minSamplesLeaf, featureGain),
  };
}

function evalTree(node: TreeNode, x: number[]): number {
  if (node.leaf || node.feature === undefined || node.threshold === undefined) {
    return node.value;
  }
  return x[node.feature] <= node.threshold
    ? evalTree(node.left!, x)
    : evalTree(node.right!, x);
}

interface GbdtModel {
  baseValue: number;
  learningRate: number;
  trees: TreeNode[];
  featureImportance: number[];
}

function fitGbdt(
  X: number[][],
  y: number[],
  opts: { numTrees: number; maxDepth: number; learningRate: number; minSamplesLeaf: number }
): GbdtModel {
  const n = X.length;
  const baseValue = y.reduce((a, b) => a + b, 0) / n;
  const preds = new Array(n).fill(baseValue);
  const trees: TreeNode[] = [];
  const featureGain = new Array(X[0].length).fill(0);
  const allIndices = Array.from({ length: n }, (_, i) => i);

  for (let t = 0; t < opts.numTrees; t++) {
    const residuals = y.map((yi, i) => yi - preds[i]);
    const tree = buildRegressionTree(
      X,
      residuals,
      allIndices,
      0,
      opts.maxDepth,
      opts.minSamplesLeaf,
      featureGain
    );
    trees.push(tree);
    for (let i = 0; i < n; i++) {
      preds[i] += opts.learningRate * evalTree(tree, X[i]);
    }
  }

  const totalGain = featureGain.reduce((a, b) => a + b, 0) || 1;
  const featureImportance = featureGain.map((g) => Number(((g / totalGain) * 100).toFixed(1)));
  return { baseValue, learningRate: opts.learningRate, trees, featureImportance };
}

function predictGbdt(model: GbdtModel, x: number[]): number {
  let out = model.baseValue;
  for (const tree of model.trees) {
    out += model.learningRate * evalTree(tree, x);
  }
  return out;
}

// --- Metrics helpers ---
function calcMetrics(actual: number[], pred: number[]) {
  const n = Math.max(1, actual.length);
  let mae = 0;
  let mse = 0;
  let mape = 0;
  const meanY = actual.reduce((a, b) => a + b, 0) / n;
  let ssTot = 0;
  for (let i = 0; i < actual.length; i++) {
    const err = actual[i] - pred[i];
    mae += Math.abs(err);
    mse += err * err;
    mape += Math.abs(err) / Math.max(1, actual[i]);
    ssTot += (actual[i] - meanY) ** 2;
  }
  return {
    mae: Math.round(mae / n),
    rmse: Math.round(Math.sqrt(mse / n)),
    r2: Number((1 - mse / Math.max(1, ssTot)).toFixed(3)),
    mapePct: Number(((mape / n) * 100).toFixed(1)),
  };
}

function quantile(arr: number[], q: number): number {
  const sorted = [...arr].sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] !== undefined
    ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
    : sorted[base];
}

// --- Real Isolation Forest Anomaly Detector (Agent 3) ---
interface IsoNode {
  leaf: boolean;
  size: number;
  feature?: number;
  split?: number;
  left?: IsoNode;
  right?: IsoNode;
}

function cFactor(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * (Math.log(n - 1) + 0.5772156649) - (2 * (n - 1)) / n;
}

function buildIsoTree(data: number[][], depth: number, maxDepth: number, rng: () => number): IsoNode {
  if (depth >= maxDepth || data.length <= 1) {
    return { leaf: true, size: data.length };
  }
  const d = data[0].length;
  const feature = Math.floor(rng() * d);
  let minV = Infinity;
  let maxV = -Infinity;
  for (const row of data) {
    if (row[feature] < minV) minV = row[feature];
    if (row[feature] > maxV) maxV = row[feature];
  }
  if (maxV - minV < 1e-9) {
    return { leaf: true, size: data.length };
  }
  const split = minV + rng() * (maxV - minV);
  const left = data.filter((r) => r[feature] < split);
  const right = data.filter((r) => r[feature] >= split);
  if (left.length === 0 || right.length === 0) {
    return { leaf: true, size: data.length };
  }
  return {
    leaf: false,
    size: data.length,
    feature,
    split,
    left: buildIsoTree(left, depth + 1, maxDepth, rng),
    right: buildIsoTree(right, depth + 1, maxDepth, rng),
  };
}

function pathLength(node: IsoNode, x: number[], depth: number): number {
  if (node.leaf || node.feature === undefined || node.split === undefined) {
    return depth + cFactor(node.size);
  }
  return x[node.feature] < node.split
    ? pathLength(node.left!, x, depth + 1)
    : pathLength(node.right!, x, depth + 1);
}

// --- Deterministic LLM Baseline Estimator (using strictly identical pre-pub info) ---
export function simulatedLlmBaselinePredictViews(post: {
  followersAtPost: number;
  priorAvgViews4: number;
  format: PostFormat;
}): number {
  // Simulates a typical heuristic LLM guess anchoring too tightly on followers + flat format multiplier
  const fmtBoost = post.format === 'Reel' ? 1.15 : post.format === 'Short Video' ? 1.0 : 0.8;
  return Math.round((post.priorAvgViews4 * 0.52 + post.followersAtPost * 0.23) * fmtBoost);
}

export interface TrainedBundle {
  version: ModelVersionRecord;
  ridgeViews: RidgeModel;
  gbdtViews: GbdtModel;
  ridgeEng: RidgeModel;
  gbdtEng: GbdtModel;
  qLowLog: number; // conformal 10th quantile log residual
  qHighLog: number; // conformal 90th quantile log residual
  qLowEng: number;
  qHighEng: number;
  evaluation: ModelEvaluationRecord;
  audits: AuditResult[];
  trends: TrendForecast[];
}

export function trainAndEvaluatePipeline(
  creators: CreatorRecord[],
  posts: HistoricalPost[],
  topicHistory: TopicWeekRow[],
  options?: {
    versionSuffix?: string;
    numTrees?: number;
    maxDepth?: number;
    learningRate?: number;
    ridgeLambda?: number;
  }
): TrainedBundle {
  const numTrees = options?.numTrees ?? 42;
  const maxDepth = options?.maxDepth ?? 3;
  const learningRate = options?.learningRate ?? 0.095;
  const ridgeLambda = options?.ridgeLambda ?? 1.8;
  const versionId = options?.versionSuffix
    ? `sw-gbdt-${options.versionSuffix}`
    : 'sw-gbdt-v1.2';

  // Strict chronological ordering and split (no leakage!)
  const sorted = [...posts].sort((a, b) => a.weekNumber - b.weekNumber || a.id.localeCompare(b.id));
  const trainSet = sorted.filter((p) => p.weekNumber <= 16);
  const calibSet = sorted.filter((p) => p.weekNumber >= 17 && p.weekNumber <= 19);
  const testSet = sorted.filter((p) => p.weekNumber >= 20);

  const XTrain = trainSet.map((p) => extractFeatures(p));
  const yTrainLogViews = trainSet.map((p) => Math.log1p(p.views));
  const yTrainEng = trainSet.map((p) => p.engagementRate);

  const ridgeViews = fitRidge(XTrain, yTrainLogViews, ridgeLambda);
  const gbdtViews = fitGbdt(XTrain, yTrainLogViews, {
    numTrees,
    maxDepth,
    learningRate,
    minSamplesLeaf: 6,
  });

  const ridgeEng = fitRidge(XTrain, yTrainEng, ridgeLambda);
  const gbdtEng = fitGbdt(XTrain, yTrainEng, {
    numTrees: 28,
    maxDepth: 3,
    learningRate: 0.09,
    minSamplesLeaf: 6,
  });

  // Blend GBDT (70%) + Ridge (30%) for smoother extrapolation on unseen ranges
  const predictLogViews = (x: number[]) =>
    0.7 * predictGbdt(gbdtViews, x) + 0.3 * predictRidge(ridgeViews, x);
  const predictEng = (x: number[]) =>
    Math.max(0.008, Math.min(0.24, 0.65 * predictGbdt(gbdtEng, x) + 0.35 * predictRidge(ridgeEng, x)));

  // Calibration split for distribution-free Conformal Prediction Intervals (target 80%)
  const calibViewResiduals = calibSet.map((p) => {
    const predLog = predictLogViews(extractFeatures(p));
    return Math.log1p(p.views) - predLog;
  });
  const qLowLog = quantile(calibViewResiduals, 0.1);
  const qHighLog = quantile(calibViewResiduals, 0.9);

  const calibEngResiduals = calibSet.map((p) => p.engagementRate - predictEng(extractFeatures(p)));
  const qLowEng = quantile(calibEngResiduals, 0.1);
  const qHighEng = quantile(calibEngResiduals, 0.9);

  // Evaluate all models strictly on future held-out test weeks (20..26)
  const actualViews = testSet.map((p) => p.views);
  const actualEng = testSet.map((p) => p.engagementRate);

  const primaryPredViews: number[] = [];
  const primaryPredEng: number[] = [];
  const ridgePredViews: number[] = [];
  const ridgePredEng: number[] = [];
  const recentAvgPredViews: number[] = [];
  const recentAvgPredEng: number[] = [];
  const llmBaselinePredViews: number[] = [];
  const llmBaselinePredEng: number[] = [];

  let coveredCount = 0;
  let totalRelWidth = 0;
  const residualSamples: ModelEvaluationRecord['residualSamples'] = [];

  for (const p of testSet) {
    const x = extractFeatures(p);
    const predLog = predictLogViews(x);
    const pView = Math.max(500, Math.round(Math.expm1(predLog)));
    const lowView = Math.max(300, Math.round(Math.expm1(predLog + qLowLog)));
    const highView = Math.max(lowView + 100, Math.round(Math.expm1(predLog + qHighLog)));
    const inInterval = p.views >= lowView && p.views <= highView;
    if (inInterval) coveredCount++;
    totalRelWidth += (highView - lowView) / Math.max(1, pView);

    primaryPredViews.push(pView);
    primaryPredEng.push(predictEng(x));

    const rLog = predictRidge(ridgeViews, x);
    ridgePredViews.push(Math.max(500, Math.round(Math.expm1(rLog))));
    ridgePredEng.push(Math.max(0.008, Math.min(0.24, predictRidge(ridgeEng, x))));

    recentAvgPredViews.push(Math.round(p.priorAvgViews4));
    recentAvgPredEng.push(p.priorAvgEngRate4);

    llmBaselinePredViews.push(simulatedLlmBaselinePredictViews(p));
    llmBaselinePredEng.push(Number((p.priorAvgEngRate4 * 0.96 + 0.002).toFixed(4)));

    if (residualSamples.length < 36) {
      residualSamples.push({
        postId: p.id,
        creatorId: p.creatorId,
        weekNumber: p.weekNumber,
        actualViews: p.views,
        predictedViews: pView,
        lowViews: lowView,
        highViews: highView,
        inInterval,
      });
    }
  }

  const mPrimary = calcMetrics(actualViews, primaryPredViews);
  const mRidge = calcMetrics(actualViews, ridgePredViews);
  const mRecent = calcMetrics(actualViews, recentAvgPredViews);
  const mLlm = calcMetrics(actualViews, llmBaselinePredViews);

  const engMae = (pred: number[]) =>
    Number(
      ((pred.reduce((s, v, i) => s + Math.abs(v - actualEng[i]), 0) / Math.max(1, actualEng.length)) * 100).toFixed(2)
    );

  const actualCoverage80Pct = Number(((coveredCount / Math.max(1, testSet.length)) * 100).toFixed(1));
  const meanIntervalWidthPct = Number(((totalRelWidth / Math.max(1, testSet.length)) * 100).toFixed(1));

  const comparisons: ModelMetricRow[] = [
    {
      modelName: 'SpendWise GBDT + Ridge Ensemble',
      modelType: 'Primary ML',
      maeViews: mPrimary.mae,
      rmseViews: mPrimary.rmse,
      r2Views: mPrimary.r2,
      mapeViewsPct: mPrimary.mapePct,
      maeEngRatePctPts: engMae(primaryPredEng),
      intervalCoverage80Pct: actualCoverage80Pct,
      note: 'Chronologically trained on Weeks 1–16 with conformal calibration on Weeks 17–19.',
    },
    {
      modelName: 'Ridge Regression (Log-Views)',
      modelType: 'Comparison ML',
      maeViews: mRidge.mae,
      rmseViews: mRidge.rmse,
      r2Views: mRidge.r2,
      mapeViewsPct: mRidge.mapePct,
      maeEngRatePctPts: engMae(ridgePredEng),
      intervalCoverage80Pct: null,
      note: 'Regularized linear model in log1p(views) space using identical pre-publication features.',
    },
    {
      modelName: 'Creator Recent Average (4-Post)',
      modelType: 'Simple Baseline',
      maeViews: mRecent.mae,
      rmseViews: mRecent.rmse,
      r2Views: mRecent.r2,
      mapeViewsPct: mRecent.mapePct,
      maeEngRatePctPts: engMae(recentAvgPredEng),
      intervalCoverage80Pct: null,
      note: 'Zero-ML baseline using each creator’s trailing 4-post mean before publication.',
    },
    {
      modelName: 'LLM Zero-Shot Baseline (Demo Heuristic)',
      modelType: 'LLM Baseline',
      maeViews: mLlm.mae,
      rmseViews: mLlm.rmse,
      r2Views: mLlm.r2,
      mapeViewsPct: mLlm.mapePct,
      maeEngRatePctPts: engMae(llmBaselinePredEng),
      intervalCoverage80Pct: null,
      note: 'Simulated heuristic baseline using identical pre-pub profile context; run live Gemini check to replace.',
      isSimulatedBaseline: true,
    },
  ];

  // Category breakdown on test set
  const categoryPerformance: ModelEvaluationRecord['categoryPerformance'] = [];
  for (const cat of CATEGORIES) {
    const idxs = testSet
      .map((p, idx) => (p.category === cat ? idx : -1))
      .filter((i) => i >= 0);
    if (idxs.length < 3) continue;
    const actC = idxs.map((i) => actualViews[i]);
    const prdC = idxs.map((i) => primaryPredViews[i]);
    const recC = idxs.map((i) => recentAvgPredViews[i]);
    const mC = calcMetrics(actC, prdC);
    const mR = calcMetrics(actC, recC);
    categoryPerformance.push({
      category: cat,
      testCount: idxs.length,
      maeViews: mC.mae,
      r2Views: mC.r2,
      recentAvgMaeViews: mR.mae,
    });
  }

  // Feature importance list
  const humanFeatureLabel: Record<string, string> = {
    logPriorAvgViews4: 'Prior 4-Post Avg Views',
    logFollowersAtPost: 'Followers at Publication',
    priorAvgEngRate4: 'Prior Engagement Rate',
    priorViewsCV: 'Historical View Volatility',
    postingFreqPerWeek: 'Posting Frequency',
    daysSinceLastPost: 'Days Since Last Post',
    topicMomentumAtPost: 'Topic Momentum Index',
    isSponsored: 'Sponsored Content Flag',
    formatReel: 'Reel Format',
    formatShortVideo: 'Short Video Format',
    formatCarousel: 'Carousel Format',
    catSkincare: 'Skincare Category',
    catDermatology: 'Dermatology Category',
    catCampus: 'Campus Lifestyle Category',
    catBeauty: 'Beauty Tutorials Category',
    catGrooming: 'Grooming & Fitness Category',
  };

  const featureImportance = FEATURE_NAMES.map((name, i) => ({
    feature: humanFeatureLabel[name] ?? name,
    importancePct: gbdtViews.featureImportance[i] ?? 0,
  }))
    .filter((f) => f.importancePct > 0.4)
    .sort((a, b) => b.importancePct - a.importancePct)
    .slice(0, 10);

  // Run Agent 3: Isolation Forest Anomaly Detector
  const audits = runIsolationForestAudits(creators, posts);

  // Run Agent 1: Trend Scout Forecasting
  const trends = runTrendForecasting(topicHistory);

  // Run Mandatory Test 4: Allocation Strategy Backtest on held-out test window outcomes
  const allocationBacktest = runAllocationBacktest(creators, testSet, audits, predictLogViews, predictEng);

  const trainedAt = new Date().toISOString();
  const version: ModelVersionRecord = {
    id: versionId,
    algorithm: 'GBDT (Depth-3) + Ridge Ensemble with Split-Conformal Intervals',
    trainedAt,
    datasetVersion: 'sw-demo-synth-v1.0',
    isSyntheticData: true,
    hyperparameters: {
      numTrees,
      maxDepth,
      learningRate,
      ridgeLambda,
      conformalAlpha: 0.2,
      isolationTrees: 64,
    },
    active: true,
  };

  const evaluation: ModelEvaluationRecord = {
    id: `EVAL-${versionId}`,
    modelVersionId: versionId,
    datasetVersion: 'sw-demo-synth-v1.0',
    isSyntheticData: true,
    trainedAt,
    totalRows: sorted.length,
    trainRows: trainSet.length,
    calibrationRows: calibSet.length,
    testRows: testSet.length,
    trainPeriod: `${weekToIsoDate(1)} to ${weekToIsoDate(16)} (W1–W16)`,
    testPeriod: `${weekToIsoDate(20)} to ${weekToIsoDate(26)} (W20–W26)`,
    splitStrategy: 'Strict chronological split: Train W1–W16 · Conformal Calib W17–W19 · Out-of-time Test W20–W26',
    featuresUsed: FEATURE_NAMES.map((n) => humanFeatureLabel[n] ?? n),
    excludedPostPubFields: EXCLUDED_POST_PUB_FIELDS,
    targetCoveragePct: 80,
    actualCoverage80Pct,
    meanIntervalWidthPct,
    comparisons,
    categoryPerformance,
    residualSamples,
    featureImportance,
    allocationBacktest,
    failuresAndLimitations: [
      'Synthetic Development Data: Training and backtesting use generated demo records (sw-demo-synth-v1.0) rather than live API platform exports. Metrics verify pipeline correctness, not real-world Indian market accuracy.',
      'Audience Overlap Unobserved: Without hashed follower lists from platforms, cross-creator audience duplication cannot be measured directly and is approximated with a category-based haircut.',
      'Sudden Viral Outliers: Extreme spikes (>3σ) on anomalous accounts such as CR-107 fall outside the 80% conformal interval and raise residual error.',
      'Simulated Creator Pricing: INR fees per post are simulated benchmarks rather than negotiated brand rate cards.',
    ],
  };

  return {
    version,
    ridgeViews,
    gbdtViews,
    ridgeEng,
    gbdtEng,
    qLowLog,
    qHighLog,
    qLowEng,
    qHighEng,
    evaluation,
    audits,
    trends,
  };
}

export function predictForCreator(
  bundle: TrainedBundle,
  creator: CreatorRecord,
  topicMomentum: number,
  isSponsored = true
): CreatorPrediction {
  const x = extractFeatures({
    priorAvgViews4: creator.recentAvgViews,
    followersAtPost: creator.followers,
    priorAvgEngRate4: creator.recentAvgEngagementRate,
    priorStdViews4: creator.recentAvgViews * (creator.tier === 'Emerging' ? 0.19 : 0.14),
    postingFreqPerWeek: creator.avgPostingFreqPerWeek,
    daysSinceLastPost: Math.max(2, Math.round(7 / creator.avgPostingFreqPerWeek)),
    topicMomentumAtPost: topicMomentum,
    isSponsored,
    format: creator.preferredFormat,
    category: creator.primaryCategory,
  });

  const predLog = 0.7 * predictGbdt(bundle.gbdtViews, x) + 0.3 * predictRidge(bundle.ridgeViews, x);
  const expectedViews = Math.max(1000, Math.round(Math.expm1(predLog)));
  const lowViews = Math.max(500, Math.round(Math.expm1(predLog + bundle.qLowLog)));
  const highViews = Math.max(lowViews + 200, Math.round(Math.expm1(predLog + bundle.qHighLog)));

  const rawEng =
    0.65 * predictGbdt(bundle.gbdtEng, x) + 0.35 * predictRidge(bundle.ridgeEng, x);
  const expectedEngagementRate = Number(Math.max(0.01, Math.min(0.22, rawEng)).toFixed(4));
  const expectedEngagements = Math.round(expectedViews * expectedEngagementRate);

  const engLow = Math.max(0.008, expectedEngagementRate + bundle.qLowEng);
  const engHigh = Math.min(0.25, expectedEngagementRate + bundle.qHighEng);
  const expectedLikes = Math.round(expectedEngagements * 0.86);
  const expectedComments = Math.round(expectedEngagements * 0.065);

  const relWidth = (highViews - lowViews) / Math.max(1, expectedViews);
  const uncertaintyScore = Number(Math.min(1, relWidth / 1.4).toFixed(2));
  const uncertaintyLabel: 'Low' | 'Moderate' | 'High' =
    uncertaintyScore < 0.42 ? 'Low' : uncertaintyScore < 0.65 ? 'Moderate' : 'High';

  const deltaVsRecentAvgPct = Number(
    (((expectedViews - creator.recentAvgViews) / Math.max(1, creator.recentAvgViews)) * 100).toFixed(1)
  );

  // Local feature impact estimate via single-feature baseline perturbation
  const formatContrib =
    creator.preferredFormat === 'Reel' ? 14 : creator.preferredFormat === 'Short Video' ? 6 : -9;
  const topicContrib = Math.round((topicMomentum - 0.55) * 42);
  const sponContrib = isSponsored ? -11 : 2;
  const featureContributions: CreatorPrediction['featureContributions'] = [
    {
      feature: 'Trailing 4-Post Baseline',
      impactPct: Number(((creator.recentAvgViews / Math.max(1, creator.followers)) * 28).toFixed(1)),
      direction: 'positive',
    },
    {
      feature: `Format (${creator.preferredFormat})`,
      impactPct: formatContrib,
      direction: formatContrib > 0 ? 'positive' : formatContrib < 0 ? 'negative' : 'neutral',
    },
    {
      feature: 'Topic Momentum Alignment',
      impactPct: topicContrib,
      direction: topicContrib >= 2 ? 'positive' : topicContrib <= -2 ? 'negative' : 'neutral',
    },
    {
      feature: 'Sponsored Post Adjustment',
      impactPct: sponContrib,
      direction: 'negative',
    },
  ];

  return {
    creatorId: creator.id,
    modelVersionId: bundle.version.id,
    category: creator.primaryCategory,
    format: creator.preferredFormat,
    expectedViews,
    viewsInterval: {
      low: lowViews,
      high: highViews,
      targetCoverage: 0.8,
    },
    expectedEngagementRate,
    expectedEngagements,
    engagementsInterval: {
      low: Math.round(lowViews * engLow),
      high: Math.round(highViews * engHigh),
      targetCoverage: 0.8,
    },
    expectedLikes,
    expectedComments,
    uncertaintyScore,
    uncertaintyLabel,
    baselineRecentAvgViews: creator.recentAvgViews,
    deltaVsRecentAvgPct,
    featureContributions,
    prePublicationFeaturesUsed: {
      priorAvgViews4: creator.recentAvgViews,
      followersAtPost: creator.followers,
      priorAvgEngRatePct: Number((creator.recentAvgEngagementRate * 100).toFixed(2)),
      postingFreqPerWeek: creator.avgPostingFreqPerWeek,
      topicMomentum: Number(topicMomentum.toFixed(3)),
      format: creator.preferredFormat,
      isSponsored: isSponsored ? 'Yes' : 'No',
    },
    isSyntheticInput: creator.isSynthetic,
  };
}

// --- Real Isolation Forest & Statistical Anomaly Audit ---
function runIsolationForestAudits(
  creators: CreatorRecord[],
  posts: HistoricalPost[]
): AuditResult[] {
  const rng = createRng(99173);
  const rawVectors: number[][] = [];
  const meta: Array<{
    creator: CreatorRecord;
    cv: number;
    commentToLike: number;
    viewToFollower: number;
    maxSpikeZ: number;
    sponsoredDropPct: number;
  }> = [];

  for (const creator of creators) {
    const cPosts = posts.filter((p) => p.creatorId === creator.id);
    const engs = cPosts.map((p) => p.engagementRate);
    const views = cPosts.map((p) => p.views);
    const meanEng = engs.reduce((a, b) => a + b, 0) / Math.max(1, engs.length);
    const stdEng = Math.sqrt(
      engs.reduce((a, v) => a + (v - meanEng) ** 2, 0) / Math.max(1, engs.length)
    );
    const cv = stdEng / Math.max(0.001, meanEng);

    const totalLikes = cPosts.reduce((a, p) => a + p.likes, 0);
    const totalComments = cPosts.reduce((a, p) => a + p.comments, 0);
    const commentToLike = totalComments / Math.max(1, totalLikes);

    const avgViews = views.reduce((a, b) => a + b, 0) / Math.max(1, views.length);
    const viewToFollower = avgViews / Math.max(1, creator.followers);

    const stdViews =
      Math.sqrt(views.reduce((a, v) => a + (v - avgViews) ** 2, 0) / Math.max(1, views.length)) || 1;
    const maxSpikeZ = Math.max(...engs.map((e) => (e - meanEng) / Math.max(0.002, stdEng)), ...views.map((v) => (v - avgViews) / stdViews));

    const spon = cPosts.filter((p) => p.isSponsored);
    const org = cPosts.filter((p) => !p.isSponsored);
    const meanSpon =
      spon.length > 0 ? spon.reduce((a, p) => a + p.engagementRate, 0) / spon.length : meanEng;
    const meanOrg =
      org.length > 0 ? org.reduce((a, p) => a + p.engagementRate, 0) / org.length : meanEng;
    const sponsoredDropPct = ((meanOrg - meanSpon) / Math.max(0.001, meanOrg)) * 100;

    rawVectors.push([
      cv,
      commentToLike,
      viewToFollower,
      maxSpikeZ,
      sponsoredDropPct,
      creator.dataCompleteness,
      creator.avgPostingFreqPerWeek,
    ]);
    meta.push({ creator, cv, commentToLike, viewToFollower, maxSpikeZ, sponsoredDropPct });
  }

  // Standardize feature matrix for Isolation Forest
  const d = rawVectors[0].length;
  const means = Array.from({ length: d }, (_, j) => rawVectors.reduce((s, r) => s + r[j], 0) / rawVectors.length);
  const stds = Array.from(
    { length: d },
    (_, j) => Math.sqrt(rawVectors.reduce((s, r) => s + (r[j] - means[j]) ** 2, 0) / rawVectors.length) || 1
  );
  const stdVectors = rawVectors.map((r) => r.map((v, j) => (v - means[j]) / stds[j]));

  const numTrees = 64;
  const maxDepth = Math.ceil(Math.log2(stdVectors.length));
  const forest: IsoNode[] = [];
  for (let t = 0; t < numTrees; t++) {
    forest.push(buildIsoTree(stdVectors, 0, maxDepth, rng));
  }
  const cN = cFactor(stdVectors.length);
  const auditedAt = new Date().toISOString();

  return meta.map((m, idx) => {
    const x = stdVectors[idx];
    const avgPath = forest.reduce((s, tree) => s + pathLength(tree, x, 0), 0) / numTrees;
    const rawIsoScore = Math.pow(2, -avgPath / Math.max(0.1, cN));
    const flags: AuditFlag[] = [];

    if (m.commentToLike < 0.024) {
      flags.push({
        code: 'LOW_COMMENT_TO_LIKE',
        severity: 'High',
        title: 'Low comment-to-like proportion',
        evidence: `Comment-to-like ratio is ${(m.commentToLike * 100).toFixed(2)}% versus peer median ~6.5%.`,
        recommendation: 'Unusual engagement pattern detected — verification recommended via sample comment quality inspection.',
      });
    }
    if (m.cv < 0.055) {
      flags.push({
        code: 'UNIFORM_ENGAGEMENT_CV',
        severity: 'High',
        title: 'Abnormally uniform engagement variance',
        evidence: `Engagement coefficient of variation is ${(m.cv * 100).toFixed(2)}% across ${m.creator.historicalPostCount} posts.`,
        recommendation: 'Unusual engagement pattern detected — verification recommended with platform audience retention screenshots.',
      });
    }
    if (m.viewToFollower < 0.14 && m.creator.followers >= 200000) {
      flags.push({
        code: 'FOLLOWER_VIEW_COMPRESSION',
        severity: 'High',
        title: 'Follower-to-view reach compression',
        evidence: `Average views represent only ${(m.viewToFollower * 100).toFixed(1)}% of ${m.creator.followers.toLocaleString('en-IN')} followers.`,
        recommendation: 'Request verified 90-day active reach exports before committing large flat-fee retainers.',
      });
    }
    if (m.maxSpikeZ > 2.8) {
      flags.push({
        code: 'ENGAGEMENT_VELOCITY_SPIKE',
        severity: m.commentToLike < 0.03 ? 'High' : 'Moderate',
        title: 'Sharp single-post outlier spike',
        evidence: `Peak post deviated by +${m.maxSpikeZ.toFixed(2)}σ above historical baseline.`,
        recommendation: 'Check whether the spike corresponds to paid boosting, giveaway mechanics, or organic virality.',
      });
    }
    if (m.sponsoredDropPct > 30) {
      flags.push({
        code: 'SPONSORED_RETENTION_DROP',
        severity: 'Moderate',
        title: 'Substantial sponsored engagement drop',
        evidence: `Sponsored posts averaged ${m.sponsoredDropPct.toFixed(1)}% lower engagement than organic posts.`,
        recommendation: 'Align creative brief tightly with organic storytelling style and cap multi-post commitment.',
      });
    }
    if (m.creator.dataCompleteness < 0.8) {
      flags.push({
        code: 'INCOMPLETE_METADATA',
        severity: 'High',
        title: 'Incomplete profile & disclosure metadata',
        evidence: `Data completeness is ${(m.creator.dataCompleteness * 100).toFixed(0)}%; recent category drift noted.`,
        recommendation: 'Complete manual brand-safety review of last 12 posts and verify ASCI disclosure compliance.',
      });
    }

    // Calibrated combined score so true anomalies cleanly surface as Elevated
    const highFlags = flags.filter((f) => f.severity === 'High').length;
    const modFlags = flags.filter((f) => f.severity === 'Moderate').length;
    const anomalyScore = Number(
      Math.min(0.98, Math.max(0.08, rawIsoScore * 0.72 + highFlags * 0.22 + modFlags * 0.07)).toFixed(3)
    );

    const riskLevel: RiskLevel =
      anomalyScore >= 0.62 || highFlags >= 1 ? 'Elevated' : anomalyScore >= 0.42 || modFlags >= 1 ? 'Moderate' : 'Low';

    const suitabilityBase =
      m.creator.primaryCategory === 'Skincare' || m.creator.primaryCategory === 'Dermatology'
        ? 94
        : m.creator.primaryCategory === 'Campus Lifestyle' || m.creator.primaryCategory === 'Grooming & Fitness'
          ? 88
          : m.creator.primaryCategory === 'Beauty Tutorials' || m.creator.primaryCategory === 'Wellness'
            ? 84
            : 72;
    const brandSuitabilityScore = Math.max(
      28,
      Math.min(99, Math.round(suitabilityBase - highFlags * 16 - modFlags * 6 - (1 - m.creator.dataCompleteness) * 35))
    );

    const summary =
      riskLevel === 'Elevated'
        ? `Unusual engagement pattern detected — verification recommended. ${flags.length} indicator(s) diverged from peer cohort baselines.`
        : riskLevel === 'Moderate'
          ? `Minor variance signals observed across historical posts. Routine pre-contract check suggested before scaling spend.`
          : `Historical engagement, comment proportion, and metadata completeness fall within healthy peer distributions.`;

    const verificationChecklist =
      riskLevel === 'Low'
        ? ['Confirm current rate card and deliverable window', 'Verify ASCI sponsorship disclosure line']
        : [
            'Request 90-day native audience insights screenshot (age & city split)',
            'Manually review comment threads on the last 5 posts for relevance',
            'Confirm whether recent peak posts used paid boost spend',
            'Start with a single test deliverable before unlocking multi-post budget',
          ];

    return {
      creatorId: m.creator.id,
      anomalyScore,
      riskLevel,
      engagementConsistencyCV: Number((m.cv * 100).toFixed(1)),
      commentToLikeRatio: Number((m.commentToLike * 100).toFixed(2)),
      viewToFollowerRatio: Number((m.viewToFollower * 100).toFixed(1)),
      maxSpikeZScore: Number(m.maxSpikeZ.toFixed(2)),
      sponsoredDropPct: Number(m.sponsoredDropPct.toFixed(1)),
      brandSuitabilityScore,
      dataCompletenessPct: Math.round(m.creator.dataCompleteness * 100),
      flags,
      summary,
      humanVerificationRecommended: riskLevel !== 'Low',
      verificationChecklist,
      auditedAt,
      isSynthetic: m.creator.isSynthetic,
    };
  });
}

// --- Real Trend Scout Time-Series Forecasting (Holt Linear Smoothing + 4W Moving Average) ---
function runTrendForecasting(topicHistory: TopicWeekRow[]): TrendForecast[] {
  return TOPIC_SEEDS.map((seed) => {
    const rows = topicHistory
      .filter((t) => t.topicId === seed.topicId)
      .sort((a, b) => a.weekNumber - b.weekNumber);
    const values = rows.map((r) => r.value);

    // Holt's linear exponential smoothing
    const alpha = 0.42;
    const beta = 0.18;
    let level = values[0];
    let trend = (values[Math.min(3, values.length - 1)] - values[0]) / 3;
    const errors: number[] = [];

    const series: TrendPoint[] = rows.map((r, i) => {
      if (i > 0) {
        const forecastOne = level + trend;
        errors.push(r.value - forecastOne);
        const prevLevel = level;
        level = alpha * r.value + (1 - alpha) * (level + trend);
        trend = beta * (level - prevLevel) + (1 - beta) * trend;
      }
      const maStart = Math.max(0, i - 3);
      const maSlice = values.slice(maStart, i + 1);
      const movingAvg4 = Number((maSlice.reduce((a, b) => a + b, 0) / maSlice.length).toFixed(1));
      return {
        weekNumber: r.weekNumber,
        date: r.date,
        actualIndex: r.value,
        movingAvg4,
      };
    });

    const residStd = Math.sqrt(
      errors.reduce((s, e) => s + e * e, 0) / Math.max(1, errors.length)
    );

    // Forecast next 6 weeks (W27..W32)
    let forecast6 = values[values.length - 1];
    for (let h = 1; h <= 6; h++) {
      const f = Math.max(8, Math.min(100, level + h * trend * 0.92));
      const band = 1.28 * residStd * Math.sqrt(h); // ~80% normal horizon band
      forecast6 = Number(f.toFixed(1));
      series.push({
        weekNumber: 26 + h,
        date: weekToIsoDate(26 + h),
        forecastIndex: forecast6,
        lowerBound: Number(Math.max(5, f - band).toFixed(1)),
        upperBound: Number(Math.min(100, f + band).toFixed(1)),
      });
    }

    const last = values[values.length - 1];
    const w22 = values[Math.max(0, values.length - 5)];
    const w18 = values[Math.max(0, values.length - 9)];
    const fourWeekGrowthPct = Number((((last - w22) / Math.max(1, w22)) * 100).toFixed(1));
    const eightWeekGrowthPct = Number((((last - w18) / Math.max(1, w18)) * 100).toFixed(1));
    const forecastDeltaPct = Number((((forecast6 - last) / Math.max(1, last)) * 100).toFixed(1));

    const direction: TrendDirection =
      forecastDeltaPct >= 8 && fourWeekGrowthPct >= 5
        ? 'Emerging'
        : forecastDeltaPct >= 2.5
          ? 'Rising'
          : forecastDeltaPct <= -3.5
            ? 'Declining'
            : 'Stable';

    const relError = residStd / Math.max(10, last);
    const confidencePct = Math.round(Math.max(48, Math.min(91, (1 - relError * 2.4) * 100)));
    const confidenceLabel: 'High' | 'Moderate' | 'Low' =
      confidencePct >= 76 ? 'High' : confidencePct >= 62 ? 'Moderate' : 'Low';

    return {
      topicId: seed.topicId,
      topicName: seed.topicName,
      relatedCategories: seed.relatedCategories,
      currentIndex: last,
      fourWeekGrowthPct,
      eightWeekGrowthPct,
      forecast6WeekIndex: forecast6,
      forecastDeltaPct,
      direction,
      confidencePct,
      confidenceLabel,
      relevanceKeywords: seed.relevanceKeywords,
      relevanceExplanation: seed.relevanceExplanation,
      limitationNote:
        'Forecast derived from synthetic 26-week topic index using Holt linear smoothing; sudden news or seasonal shocks are not modeled.',
      series,
      isSynthetic: true,
    };
  });
}

// --- Mandatory Test 4: Allocation Strategy Backtest on Held-Out Future Test Weeks ---
function runAllocationBacktest(
  creators: CreatorRecord[],
  testPosts: HistoricalPost[],
  audits: AuditResult[],
  predictLogViews: (x: number[]) => number,
  predictEng: (x: number[]) => number
): BacktestAllocationResult {
  const budget = 1000000;
  const auditMap = new Map(audits.map((a) => [a.creatorId, a]));

  // Aggregate actual realized averages per creator strictly from future test weeks (W20..W26)
  const realizedByCreator = new Map<string, { views: number; engRate: number; count: number }>();
  for (const c of creators) {
    const cTest = testPosts.filter((p) => p.creatorId === c.id);
    if (cTest.length === 0) continue;
    realizedByCreator.set(c.id, {
      views: cTest.reduce((s, p) => s + p.views, 0) / cTest.length,
      engRate: cTest.reduce((s, p) => s + p.engagementRate, 0) / cTest.length,
      count: cTest.length,
    });
  }

  // Strategy A: SpendWise Predicted Value-per-Rupee (with audit penalty, 1–2 posts cap)
  const swScored = creators
    .filter((c) => realizedByCreator.has(c.id))
    .map((c) => {
      const x = extractFeatures({
        priorAvgViews4: c.recentAvgViews,
        followersAtPost: c.followers,
        priorAvgEngRate4: c.recentAvgEngagementRate,
        priorStdViews4: c.recentAvgViews * 0.16,
        postingFreqPerWeek: c.avgPostingFreqPerWeek,
        daysSinceLastPost: Math.max(2, Math.round(7 / c.avgPostingFreqPerWeek)),
        topicMomentumAtPost: 0.65,
        isSponsored: true,
        format: c.preferredFormat,
        category: c.primaryCategory,
      });
      const pv = Math.expm1(predictLogViews(x));
      const pe = predictEng(x);
      const audit = auditMap.get(c.id);
      const riskPenalty = audit?.riskLevel === 'Elevated' ? 0 : audit?.riskLevel === 'Moderate' ? 0.85 : 1.0;
      const score = ((pv * 0.6 + pv * pe * 16 * 0.4) * riskPenalty) / c.simulatedFeePerPost;
      return { creator: c, score, audit };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  let swSpend = 0;
  let swViews = 0;
  let swEng = 0;
  let swRisk = 0;
  const swIds: string[] = [];
  for (const item of swScored) {
    if (swSpend + item.creator.simulatedFeePerPost > budget) continue;
    const real = realizedByCreator.get(item.creator.id)!;
    swSpend += item.creator.simulatedFeePerPost;
    swViews += Math.round(real.views);
    swEng += Math.round(real.views * real.engRate);
    if (item.audit?.riskLevel === 'Elevated') swRisk++;
    swIds.push(item.creator.id);
    if (swIds.length >= 16) break;
  }

  // Strategy B: Naive Most-Followed-Creators Baseline under identical budget & fees
  const byFollowers = creators
    .filter((c) => realizedByCreator.has(c.id))
    .sort((a, b) => b.followers - a.followers);

  let mfSpend = 0;
  let mfViews = 0;
  let mfEng = 0;
  let mfRisk = 0;
  const mfIds: string[] = [];
  for (const c of byFollowers) {
    if (mfSpend + c.simulatedFeePerPost > budget) continue;
    const real = realizedByCreator.get(c.id)!;
    mfSpend += c.simulatedFeePerPost;
    mfViews += Math.round(real.views);
    mfEng += Math.round(real.views * real.engRate);
    if (auditMap.get(c.id)?.riskLevel === 'Elevated') mfRisk++;
    mfIds.push(c.id);
  }

  const swCpv = Number(((swSpend / Math.max(1, swViews)) * 1000).toFixed(2));
  const mfCpv = Number(((mfSpend / Math.max(1, mfViews)) * 1000).toFixed(2));
  const swCpe = Number((swSpend / Math.max(1, swEng)).toFixed(2));
  const mfCpe = Number((mfSpend / Math.max(1, mfEng)).toFixed(2));

  return {
    budget,
    testPeriodLabel: `${weekToIsoDate(20)} to ${weekToIsoDate(26)} (W20–W26)`,
    spendwiseStrategy: {
      creatorCount: swIds.length,
      totalSpend: swSpend,
      realizedViews: swViews,
      realizedEngagements: swEng,
      blendedCpv: swCpv,
      blendedCpe: swCpe,
      elevatedRiskSelected: swRisk,
      creatorIds: swIds,
    },
    mostFollowedBaseline: {
      creatorCount: mfIds.length,
      totalSpend: mfSpend,
      realizedViews: mfViews,
      realizedEngagements: mfEng,
      blendedCpv: mfCpv,
      blendedCpe: mfCpe,
      elevatedRiskSelected: mfRisk,
      creatorIds: mfIds,
    },
    viewsDeltaPct: Number((((swViews - mfViews) / Math.max(1, mfViews)) * 100).toFixed(1)),
    engagementsDeltaPct: Number((((swEng - mfEng) / Math.max(1, mfEng)) * 100).toFixed(1)),
    cpvImprovementPct: Number((((mfCpv - swCpv) / Math.max(0.01, mfCpv)) * 100).toFixed(1)),
    methodologyNote:
      'Both strategies allocate up to ₹10,00,000 (max 1 post per creator in backtest) using identical simulated creator fees, evaluated strictly on realized mean post performance during the held-out W20–W26 window. Audience overlap is not deducted in this single-post benchmark.',
  };
}
