import { useEffect, useState } from 'react';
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
import { formatCount, formatINR, formatPct } from '../lib/format';
import type { CampaignRecord, OptimizationWeights } from '../shared/types';

interface BudgetOptimizerPageProps {
  campaign: CampaignRecord | null;
  onCampaignUpdated: (c: CampaignRecord) => void;
}

export function BudgetOptimizerPage({
  campaign,
  onCampaignUpdated,
}: BudgetOptimizerPageProps) {
  const [budget, setBudget] = useState(campaign?.totalBudget ?? 1000000);
  const [weights, setWeights] = useState<OptimizationWeights>(
    campaign?.weights ?? {
      reachWeight: 0.48,
      engagementWeight: 0.52,
      emergingCreatorBoost: 0.55,
      trendRelevanceWeight: 0.45,
      auditPenaltyStrength: 0.85,
      excludeElevatedRisk: true,
      minBrandSuitability: 62,
      maxPostsPerCreator: 2,
      maxBudgetSharePerCreator: 0.24,
    }
  );
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (campaign) {
      setBudget(campaign.totalBudget);
      setWeights(campaign.weights);
    }
  }, [campaign?.id, campaign?.updatedAt]);

  if (!campaign) {
    return (
      <div className="nm-card p-10 text-center nm-body">
        Create a campaign in Campaign Studio first to optimize budget allocation.
      </div>
    );
  }

  const handleApply = async (
    nextBudget = budget,
    nextWeights = weights,
    planPreset?: 'recommended' | 'safer_verified' | 'emerging_reach'
  ) => {
    setRunning(true);
    setErrorMsg(null);
    try {
      const res = await api.optimizeCampaign({
        campaignId: campaign.id,
        budget: nextBudget,
        weights: nextWeights,
        planPreset,
      });
      onCampaignUpdated(res.campaign);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Optimization failed.');
    } finally {
      setRunning(false);
    }
  };

  const chartData = campaign.selectedCreators.map((c) => ({
    id: c.creatorId,
    spendINR: c.totalSpend,
    viewsK: Math.round(c.expectedViewsOverlapAdjusted / 1000),
  }));

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b nm-divider flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight nm-heading">
            Budget Optimizer
          </h1>
          <p className="text-[13.5px] nm-body mt-1">
            Constrained marginal-utility allocation for <span className="font-medium nm-heading">{campaign.title}</span>. Creator fees are simulated INR benchmarks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setBudget(600000);
              void handleApply(600000, weights);
            }}
            className="px-3 py-1.5 rounded-lg border nm-divider bg-[var(--nm-surface)] hover:bg-[var(--nm-surface-soft)] text-[12.5px] font-mono font-medium cursor-pointer"
          >
            Test ₹6,00,000
          </button>
          <button
            onClick={() => {
              setBudget(1000000);
              void handleApply(1000000, weights);
            }}
            className="px-3 py-1.5 rounded-lg border nm-divider bg-[var(--nm-surface)] hover:bg-[var(--nm-surface-soft)] text-[12.5px] font-mono font-medium cursor-pointer"
          >
            Test ₹10,00,000
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="nm-inset-sm text-rose-800 dark:text-rose-300 dark:text-rose-200 px-4 py-3 rounded-lg text-[13px]">
          {errorMsg}
        </div>
      )}

      {/* Alternative Plans Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {campaign.alternativePlans.map((plan) => (
          <div
            key={plan.planKey}
            className="nm-card p-5 flex flex-col space-y-3"
          >
            <div>
              <h2 className="text-[14.5px] font-semibold nm-heading">{plan.label}</h2>
              <p className="text-[12px] nm-muted mt-1 leading-snug">{plan.description}</p>
            </div>
            <div className="grid grid-cols-2 gap-y-2 text-[12px] pt-2 border-t nm-divider">
              <div>
                <div className="nm-muted">Predicted Views</div>
                <div className="font-mono font-semibold nm-heading tabular-nums">
                  {formatCount(plan.expectedViews, true)}
                </div>
              </div>
              <div>
                <div className="nm-muted">Engagements</div>
                <div className="font-mono font-semibold nm-accent-text tabular-nums">
                  {formatCount(plan.expectedEngagements, true)}
                </div>
              </div>
              <div>
                <div className="nm-muted">Blended CPV</div>
                <div className="font-mono nm-heading tabular-nums">₹{plan.blendedCpv}</div>
              </div>
              <div>
                <div className="nm-muted">Emerging Share</div>
                <div className="font-mono nm-heading tabular-nums">{plan.emergingSharePct}%</div>
              </div>
            </div>
            <button
              disabled={running}
              onClick={() => void handleApply(budget, weights, plan.planKey)}
              className="mt-auto pt-2 w-full py-2 rounded-lg border nm-divider hover:bg-[var(--nm-surface-soft)] text-[12.5px] font-medium nm-heading cursor-pointer disabled:opacity-50"
            >
              {plan.planKey === 'recommended' ? 'Re-run Current Mix' : 'Apply This Strategy'}
            </button>
          </div>
        ))}
      </div>

      {/* Controls + Chart Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="nm-card p-5 space-y-4">
          <h2 className="text-[15.5px] font-semibold nm-heading pb-2 border-b nm-divider">
            Constraints & Weights
          </h2>

          <div>
            <div className="flex justify-between text-[12.5px] mb-1">
              <span className="font-medium nm-body">Campaign Budget (INR)</span>
              <span className="font-mono font-semibold nm-heading tabular-nums">
                {formatINR(budget)}
              </span>
            </div>
            <input
              type="range"
              min={200000}
              max={2500000}
              step={50000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full accent-[#0B1F3A] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[12.5px] mb-1">
              <span className="font-medium nm-body">Engagement vs. Reach Priority</span>
              <span className="font-mono nm-body tabular-nums">
                {Math.round(weights.engagementWeight * 100)}% Eng / {Math.round(weights.reachWeight * 100)}% Reach
              </span>
            </div>
            <input
              type="range"
              min={0.15}
              max={0.85}
              step={0.05}
              value={weights.engagementWeight}
              onChange={(e) => {
                const eng = Number(e.target.value);
                setWeights((prev) => ({
                  ...prev,
                  engagementWeight: eng,
                  reachWeight: Number((1 - eng).toFixed(2)),
                }));
              }}
              className="w-full accent-[#0D9488] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[12.5px] mb-1">
              <span className="font-medium nm-body">Emerging Creator Boost</span>
              <span className="font-mono nm-body tabular-nums">
                {Math.round(weights.emergingCreatorBoost * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={weights.emergingCreatorBoost}
              onChange={(e) =>
                setWeights((prev) => ({ ...prev, emergingCreatorBoost: Number(e.target.value) }))
              }
              className="w-full accent-[#1D4ED8] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[12.5px] mb-1">
              <span className="font-medium nm-body">Max Posts per Creator</span>
              <span className="font-mono nm-body tabular-nums">
                {weights.maxPostsPerCreator}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[var(--nm-surface-soft)] rounded-lg">
              {[1, 2, 3].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setWeights((prev) => ({ ...prev, maxPostsPerCreator: p }))}
                  className={`py-1.5 rounded-md text-[12.5px] font-medium cursor-pointer ${
                    weights.maxPostsPerCreator === p
                      ? 'bg-[var(--nm-surface)] nm-heading shadow-sm'
                      : 'nm-body'
                  }`}
                >
                  {p} post{p > 1 ? 's' : ''}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-2.5 pt-2 cursor-pointer text-[12.5px] nm-body">
            <input
              type="checkbox"
              checked={weights.excludeElevatedRisk}
              onChange={(e) =>
                setWeights((prev) => ({ ...prev, excludeElevatedRisk: e.target.checked }))
              }
              className="mt-0.5 accent-[#0B1F3A]"
            />
            <span>Exclude creators flagged with elevated anomaly risk</span>
          </label>

          <button
            disabled={running}
            onClick={() => void handleApply(budget, weights)}
            className="w-full py-2.5 rounded-lg nm-btn-primary text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            {running ? 'Recalculating Plan...' : 'Recalculate Optimal Allocation'}
          </button>
        </section>

        <section className="lg:col-span-2 nm-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b nm-divider">
            <div>
              <h2 className="text-[15.5px] font-semibold nm-heading">
                Spend Distribution Across {campaign.selectedCreators.length} Creators
              </h2>
              <p className="text-[12px] nm-muted font-mono tabular-nums">
                Allocated: {formatINR(campaign.totalSpend)} · Remaining: {formatINR(campaign.remainingBudget)} · Overlap haircut: -{campaign.overlapDiscountPct}%
              </p>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--nm-divider)" vertical={false} />
                <XAxis
                  dataKey="id"
                  tick={{ fontSize: 11.5, fill: "var(--color-muted)", fontFamily: 'IBM Plex Mono' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11.5, fill: "var(--color-muted)", fontFamily: 'IBM Plex Mono' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`}
                />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 12, border: "none", backgroundColor: "var(--nm-surface-soft)", color: "var(--color-heading)", boxShadow: "0 10px 25px rgba(0,0,0,0.16)" }}
                  formatter={(v: unknown) => [formatINR(Number(v)), 'Simulated Spend']}
                />
                <Bar dataKey="spendINR" fill="var(--nm-accent)" radius={[4, 4, 0, 0]} barSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto pt-2 border-t nm-divider">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="nm-muted font-medium border-b nm-divider">
                  <th className="py-2 pr-3">Creator</th>
                  <th className="py-2 px-2">Tier</th>
                  <th className="py-2 px-2 text-right">Posts</th>
                  <th className="py-2 px-2 text-right">Spend</th>
                  <th className="py-2 px-2 text-right">Share</th>
                  <th className="py-2 px-2 text-right">Views (Adj.)</th>
                  <th className="py-2 pl-2 text-right">CPV</th>
                </tr>
              </thead>
              <tbody className="divide-y nm-divider">
                {campaign.selectedCreators.map((c) => (
                  <tr key={c.creatorId}>
                    <td className="py-2 pr-3 font-mono font-semibold nm-heading">
                      {c.creatorId}
                    </td>
                    <td className="py-2 px-2 nm-body">{c.tier}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{c.posts}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {formatINR(c.totalSpend)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums nm-muted">
                      {formatPct(c.budgetSharePct, false)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {formatCount(c.expectedViewsOverlapAdjusted)}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums text-teal-700 dark:text-teal-300 font-medium">
                      ₹{c.cpvInr}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
