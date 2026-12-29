import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { formatCount, formatINR } from '../lib/format';
import type { ModelEvaluationRecord, ModelVersionRecord } from '../shared/types';

interface ModelPerformancePageProps {
  activeVersion: ModelVersionRecord | null;
  evaluation: ModelEvaluationRecord | null;
  geminiConfigured: boolean;
  onUpdated: (version: ModelVersionRecord, evaluation: ModelEvaluationRecord) => void;
}

export function ModelPerformancePage({
  activeVersion,
  evaluation,
  geminiConfigured,
  onUpdated,
}: ModelPerformancePageProps) {
  const [retraining, setRetraining] = useState(false);
  const [runningLlm, setRunningLlm] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!activeVersion || !evaluation) {
    return <div className="h-96 nm-card animate-pulse" />;
  }

  const handleRetrain = async () => {
    setRetraining(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await api.retrainModel({
        numTrees: 48,
        maxDepth: 3,
        learningRate: 0.09,
      });
      onUpdated(res.activeVersion, res.evaluation);
      setStatusMsg(
        `Retrained live pipeline as ${res.activeVersion.id}. Holdout MAE: ${formatCount(res.evaluation.comparisons[0].maeViews)} views, 80% coverage: ${res.evaluation.actualCoverage80Pct}%.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Retraining failed.');
    } finally {
      setRetraining(false);
    }
  };

  const handleLiveLlmCheck = async () => {
    setRunningLlm(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await api.runLiveLlmBaseline();
      onUpdated(activeVersion, res.evaluation);
      setStatusMsg(
        `Completed live Gemini baseline check across ${res.liveResult.evaluatedCount} held-out test posts (MAE: ${formatCount(res.liveResult.maeViews)} views).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Live LLM baseline failed.');
    } finally {
      setRunningLlm(false);
    }
  };

  const bt = evaluation.allocationBacktest;
  const featureData = evaluation.featureImportance.slice(0, 8);
  const primary = evaluation.comparisons[0];

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b nm-divider flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight nm-heading">
            Model Performance & Backtesting
          </h1>
          <p className="text-[13.5px] nm-body mt-1">
            Status: <span className="font-mono font-semibold text-amber-800 dark:text-amber-300">DEMO / NOT VALIDATED</span>
            <span className="mx-2 nm-muted" aria-hidden="true">·</span>
            Dataset <span className="font-mono text-[12.5px]">{evaluation.datasetVersion}</span> (Synthetic Demo Data · Python Random Forest pipeline in <span className="font-mono text-[12px]">ml/</span>).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {geminiConfigured && (
            <button
              disabled={runningLlm}
              onClick={() => void handleLiveLlmCheck()}
              className="px-3.5 py-2 rounded-lg border nm-divider bg-[var(--nm-surface)] hover:bg-[var(--nm-surface-soft)] text-[13px] font-medium nm-heading cursor-pointer disabled:opacity-50"
            >
              {runningLlm ? 'Running Gemini...' : 'Run Live LLM Baseline'}
            </button>
          )}
          <button
            disabled={retraining}
            onClick={() => void handleRetrain()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg nm-btn-primary text-[13px] font-medium cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${retraining ? 'animate-spin' : ''}`} />
            <span>{retraining ? 'Retraining...' : 'Retrain Model'}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="nm-inset-sm text-teal-900 dark:text-teal-200 dark:text-teal-200 rounded-lg px-4 py-3 text-[13px]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="nm-inset-sm text-rose-800 dark:text-rose-300 dark:text-rose-200 rounded-lg px-4 py-3 text-[13px]">
          {errorMsg}
        </div>
      )}

      {/* Key Validation Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted">Out-of-Time Test R²</div>
          <div className="font-mono text-[26px] font-semibold nm-heading tabular-nums mt-1">
            {primary.r2Views.toFixed(3)}
          </div>
          <div className="text-[12px] nm-muted mt-1">
            {evaluation.testRows} future posts (W20–W26)
          </div>
        </div>
        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted">MAE (Views / Post)</div>
          <div className="font-mono text-[26px] font-semibold nm-heading tabular-nums mt-1">
            {formatCount(primary.maeViews)}
          </div>
          <div className="text-[12px] nm-muted mt-1">
            RMSE {formatCount(primary.rmseViews)} · MAPE {primary.mapeViewsPct}%
          </div>
        </div>
        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted">80% Interval Coverage</div>
          <div className="font-mono text-[26px] font-semibold nm-accent-text tabular-nums mt-1">
            {evaluation.actualCoverage80Pct}%
          </div>
          <div className="text-[12px] nm-muted mt-1">
            Target 80% · Avg width {evaluation.meanIntervalWidthPct}%
          </div>
        </div>
        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted">Backtest CPV Improvement</div>
          <div className="font-mono text-[26px] font-semibold nm-accent-text tabular-nums mt-1">
            {bt.cpvImprovementPct >= 0 ? '+' : ''}
            {bt.cpvImprovementPct}%
          </div>
          <div className="text-[12px] nm-muted mt-1">
            vs. most-followed baseline
          </div>
        </div>
      </div>

      {/* Model Comparison Table */}
      <section className="nm-card overflow-hidden">
        <div className="px-5 py-4 border-b nm-divider">
          <h2 className="text-[16px] font-semibold nm-heading">
            Holdout Model Comparison ({evaluation.splitStrategy})
          </h2>
          <p className="text-[12px] nm-muted mt-0.5">
            Strictly pre-publication features only. Excluded post-publication columns: {evaluation.excludedPostPubFields.join(', ')}.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[var(--nm-surface-soft)] border-b nm-divider text-[12px] nm-muted font-medium">
                <th className="py-2.5 px-5">Model</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3 text-right">MAE Views</th>
                <th className="py-2.5 px-3 text-right">RMSE Views</th>
                <th className="py-2.5 px-3 text-right">R²</th>
                <th className="py-2.5 px-3 text-right">MAPE</th>
                <th className="py-2.5 px-5 text-right">80% PI Cov.</th>
              </tr>
            </thead>
            <tbody className="divide-y nm-divider">
              {evaluation.comparisons.map((row) => (
                <tr key={row.modelName} className={row.modelType === 'Primary ML' ? 'bg-[var(--nm-surface-soft)]/70' : ''}>
                  <td className="py-3 px-5">
                    <div className="font-semibold nm-heading">{row.modelName}</div>
                    <div className="text-[11.5px] nm-muted mt-0.5">{row.note}</div>
                  </td>
                  <td className="py-3 px-3 text-[12px] nm-body whitespace-nowrap">
                    {row.modelType}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                    {formatCount(row.maeViews)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums nm-body">
                    {formatCount(row.rmseViews)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                    {row.r2Views.toFixed(3)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums nm-body">
                    {row.mapeViewsPct}%
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-teal-700 dark:text-teal-300 font-medium">
                    {row.intervalCoverage80Pct !== null ? `${row.intervalCoverage80Pct}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Allocation Backtest & Feature Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="nm-card p-5 space-y-4">
          <div className="pb-3 border-b nm-divider">
            <h2 className="text-[15.5px] font-semibold nm-heading">
              Allocation Strategy Backtest ({formatINR(bt.budget)})
            </h2>
            <p className="text-[12px] nm-muted mt-0.5">
              Evaluated on realized post outcomes during {bt.testPeriodLabel}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b nm-divider nm-muted font-medium">
                  <th className="py-2 pr-3">Metric</th>
                  <th className="py-2 px-2 text-right">SpendWise Optimized</th>
                  <th className="py-2 pl-2 text-right">Most-Followed Baseline</th>
                </tr>
              </thead>
              <tbody className="divide-y nm-divider font-mono tabular-nums">
                <tr>
                  <td className="py-2.5 pr-3 font-sans nm-body">Selected Creators</td>
                  <td className="py-2.5 px-2 text-right font-semibold">{bt.spendwiseStrategy.creatorCount}</td>
                  <td className="py-2.5 pl-2 text-right nm-body">{bt.mostFollowedBaseline.creatorCount}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-sans nm-body">Total Simulated Spend</td>
                  <td className="py-2.5 px-2 text-right">{formatINR(bt.spendwiseStrategy.totalSpend)}</td>
                  <td className="py-2.5 pl-2 text-right nm-body">{formatINR(bt.mostFollowedBaseline.totalSpend)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-sans nm-body">Realized Views</td>
                  <td className="py-2.5 px-2 text-right font-semibold nm-heading">
                    {formatCount(bt.spendwiseStrategy.realizedViews)}
                  </td>
                  <td className="py-2.5 pl-2 text-right nm-body">
                    {formatCount(bt.mostFollowedBaseline.realizedViews)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-sans nm-body">Realized Engagements</td>
                  <td className="py-2.5 px-2 text-right font-semibold nm-accent-text">
                    {formatCount(bt.spendwiseStrategy.realizedEngagements)}
                  </td>
                  <td className="py-2.5 pl-2 text-right nm-body">
                    {formatCount(bt.mostFollowedBaseline.realizedEngagements)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-sans nm-body">Blended CPV (₹ / 1K)</td>
                  <td className="py-2.5 px-2 text-right font-semibold">₹{bt.spendwiseStrategy.blendedCpv}</td>
                  <td className="py-2.5 pl-2 text-right nm-body">₹{bt.mostFollowedBaseline.blendedCpv}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-sans nm-body">Elevated-Risk Selected</td>
                  <td className="py-2.5 px-2 text-right text-emerald-700 dark:text-emerald-300 font-semibold">
                    {bt.spendwiseStrategy.elevatedRiskSelected}
                  </td>
                  <td className="py-2.5 pl-2 text-right text-rose-700 dark:text-rose-300 font-semibold">
                    {bt.mostFollowedBaseline.elevatedRiskSelected}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11.5px] nm-muted leading-relaxed">{bt.methodologyNote}</p>
        </section>

        <section className="nm-card p-5 space-y-3">
          <div className="pb-2 border-b nm-divider">
            <h2 className="text-[15.5px] font-semibold nm-heading">
              GBDT Gain Feature Importance
            </h2>
            <p className="text-[12px] nm-muted">
              Pre-publication predictors ranked by squared-error reduction on Weeks 1–16.
            </p>
          </div>
          <div className="h-[245px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={featureData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--nm-divider)" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }} />
                <YAxis
                  type="category"
                  dataKey="feature"
                  width={150}
                  tick={{ fontSize: 11.5, fill: '#334155' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 12, border: "none", backgroundColor: "var(--nm-surface-soft)", color: "var(--color-heading)", boxShadow: "0 10px 25px rgba(0,0,0,0.16)" }}
                  formatter={(v: unknown) => [`${v}%`, 'Importance']}
                />
                <Bar dataKey="importancePct" fill="#7AAAD8" radius={[0, 4, 4, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Category Breakdown & Honest Limitations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="nm-card overflow-hidden">
          <div className="px-5 py-3.5 border-b nm-divider text-[15px] font-semibold nm-heading">
            Holdout Error by Content Category
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="bg-[var(--nm-surface-soft)] border-b nm-divider nm-muted font-medium">
                  <th className="py-2 px-5">Category</th>
                  <th className="py-2 px-3 text-right">n (Test)</th>
                  <th className="py-2 px-3 text-right">Ensemble MAE</th>
                  <th className="py-2 px-5 text-right">Recent Avg MAE</th>
                </tr>
              </thead>
              <tbody className="divide-y nm-divider font-mono tabular-nums">
                {evaluation.categoryPerformance.map((cp) => (
                  <tr key={cp.category}>
                    <td className="py-2.5 px-5 font-sans nm-heading">{cp.category}</td>
                    <td className="py-2.5 px-3 text-right nm-muted">{cp.testCount}</td>
                    <td className="py-2.5 px-3 text-right font-medium nm-heading">
                      {formatCount(cp.maeViews)}
                    </td>
                    <td className="py-2.5 px-5 text-right nm-muted">
                      {formatCount(cp.recentAvgMaeViews)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="nm-card p-5 space-y-3">
          <h2 className="text-[15px] font-semibold nm-heading pb-2 border-b nm-divider">
            Documented Failures & Known Limitations
          </h2>
          <ul className="space-y-2.5 text-[12.5px] nm-body list-disc pl-4 leading-relaxed">
            {evaluation.failuresAndLimitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
