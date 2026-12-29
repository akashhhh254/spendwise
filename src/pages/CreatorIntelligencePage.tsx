import { useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CreatorBundleItem } from '../lib/api';
import { formatCount, formatINR, formatPct } from '../lib/format';

interface CreatorIntelligencePageProps {
  items: CreatorBundleItem[];
  loading: boolean;
  modelVersionId: string;
}

export function CreatorIntelligencePage({
  items,
  loading,
  modelVersionId,
}: CreatorIntelligencePageProps) {
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'All' | 'Emerging' | 'Mid-Tier' | 'Macro'>('All');
  const [riskFilter, setRiskFilter] = useState<'All' | 'Low' | 'Moderate' | 'Elevated'>('All');
  const [selectedId, setSelectedId] = useState<string>('CR-101');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(({ creator, audit }) => {
      if (tierFilter !== 'All' && creator.tier !== tierFilter) return false;
      if (riskFilter !== 'All' && audit.riskLevel !== riskFilter) return false;
      if (!q) return true;
      return (
        creator.id.toLowerCase().includes(q) ||
        creator.cohortLabel.toLowerCase().includes(q) ||
        creator.primaryCategory.toLowerCase().includes(q) ||
        creator.region.toLowerCase().includes(q)
      );
    });
  }, [items, query, tierFilter, riskFilter]);

  const active =
    filtered.find((x) => x.creator.id === selectedId) ??
    items.find((x) => x.creator.id === selectedId) ??
    filtered[0] ??
    null;

  if (loading) {
    return <div className="h-96 nm-card animate-pulse" />;
  }

  const historyChartData =
    active?.history.map((h) => ({
      week: `W${h.weekNumber}`,
      viewsK: Math.round(h.views / 1000),
      engRate: Number((h.engagementRate * 100).toFixed(2)),
      format: h.format,
    })) ?? [];

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b nm-divider">
        <h1 className="text-[24px] font-bold tracking-tight nm-heading">
          Creator Intelligence
        </h1>
        <p className="text-[13.5px] nm-body mt-1">
          Anonymized creator profiles paired with pre-publication ML forecasts ({modelVersionId}), 80% prediction intervals, and simulated INR fees.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="nm-card p-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 nm-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by anonymized ID, category, or region..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border nm-divider text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[var(--nm-surface-soft)] rounded-lg">
            {(['All', 'Emerging', 'Mid-Tier', 'Macro'] as const).map((tier) => (
              <button
                key={tier}
                onClick={() => setTierFilter(tier)}
                className={`px-2.5 py-1 text-[12px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  tierFilter === tier
                    ? 'bg-[var(--nm-surface)] nm-heading shadow-sm'
                    : 'nm-body hover:nm-heading'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as typeof riskFilter)}
            aria-label="Filter by audit risk"
            className="bg-[var(--nm-surface)] border nm-divider rounded-lg px-2.5 py-1.5 text-[12.5px] nm-body cursor-pointer"
          >
            <option value="All">All Audit Risks</option>
            <option value="Low">Low Risk</option>
            <option value="Moderate">Moderate Risk</option>
            <option value="Elevated">Elevated Risk</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Table */}
        <section className="xl:col-span-2 nm-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--nm-surface-soft)] border-b nm-divider text-[12px] nm-muted font-medium">
                  <th className="py-2.5 px-4">Creator ID</th>
                  <th className="py-2.5 px-3">Niche & Tier</th>
                  <th className="py-2.5 px-3 text-right">Followers</th>
                  <th className="py-2.5 px-3 text-right">Pred. Views</th>
                  <th className="py-2.5 px-3 text-right">Pred. ER</th>
                  <th className="py-2.5 px-3 text-right">Sim. Fee</th>
                  <th className="py-2.5 px-4">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y nm-divider text-[13px]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center nm-muted">
                      No anonymized creator profiles match the current filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map(({ creator, prediction, audit }) => {
                    const isSel = active?.creator.id === creator.id;
                    return (
                      <tr
                        key={creator.id}
                        onClick={() => setSelectedId(creator.id)}
                        className={`cursor-pointer transition-colors ${
                          isSel ? 'bg-[var(--nm-surface-soft)]/90' : 'hover:bg-[var(--nm-surface-soft)]'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-mono font-semibold nm-heading">{creator.id}</div>
                          <div className="text-[11.5px] nm-muted truncate max-w-[165px]">
                            {creator.region}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="nm-heading">{creator.primaryCategory}</div>
                          <div className="text-[11.5px] nm-muted">
                            {creator.tier} · {creator.preferredFormat}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums nm-body">
                          {formatCount(creator.followers, true)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <div className="font-medium nm-heading">
                            {formatCount(prediction.expectedViews, true)}
                          </div>
                          <div className="text-[11px] nm-muted">
                            {prediction.deltaVsRecentAvgPct >= 0 ? '+' : ''}
                            {prediction.deltaVsRecentAvgPct}% vs avg
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-teal-700 dark:text-teal-300 font-medium">
                          {formatPct(prediction.expectedEngagementRate)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums nm-heading">
                          {formatINR(creator.simulatedFeePerPost, true)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 text-[12px] font-medium ${
                              audit.riskLevel === 'Low'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : audit.riskLevel === 'Moderate'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {audit.riskLevel}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Inspector Panel */}
        {active && (
          <aside className="nm-card p-5 space-y-5">
            <div className="pb-3 border-b nm-divider">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-[18px] font-bold nm-heading">
                  {active.creator.id}
                </h2>
                <span className="text-[12px] nm-muted">
                  {active.creator.tier} · Synthetic Demo
                </span>
              </div>
              <div className="text-[13px] nm-body mt-1">{active.creator.cohortLabel}</div>
              <div className="text-[12px] nm-muted mt-0.5">
                {active.creator.region} · {active.creator.language} ·{' '}
                {Math.round(active.creator.audienceAge18to24Share * 100)}% age 18–24
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[12.5px]">
              <div>
                <div className="nm-muted">Expected Views / Post</div>
                <div className="font-mono text-[18px] font-semibold nm-heading tabular-nums">
                  {formatCount(active.prediction.expectedViews)}
                </div>
                <div className="font-mono text-[11px] nm-muted tabular-nums">
                  80% PI: {formatCount(active.prediction.viewsInterval.low, true)}–
                  {formatCount(active.prediction.viewsInterval.high, true)}
                </div>
              </div>
              <div>
                <div className="nm-muted">Expected Engagements</div>
                <div className="font-mono text-[18px] font-semibold nm-accent-text tabular-nums">
                  {formatCount(active.prediction.expectedEngagements)}
                </div>
                <div className="font-mono text-[11px] nm-muted tabular-nums">
                  {formatCount(active.prediction.expectedLikes)} likes · {formatCount(active.prediction.expectedComments)} comments
                </div>
              </div>
            </div>

            <div>
              <div className="text-[12px] font-semibold nm-heading mb-2">
                Historical Views Trend (Synthetic Weeks 1–26)
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={historyChartData} margin={{ top: 4, right: 6, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--nm-divider)" vertical={false} />
                    <XAxis dataKey="week" tick={{ fontSize: 10.5, fill: '#64748B' }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 10.5, fill: '#64748B' }} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}K`} />
                    <Tooltip
                      contentStyle={{ fontSize: 12, borderRadius: 12, border: "none", backgroundColor: "var(--nm-surface-soft)", color: "var(--color-heading)", boxShadow: "0 10px 25px rgba(0,0,0,0.16)" }}
                      formatter={(val: unknown) => [`${val}K views`, 'Post Views']}
                    />
                    <Area
                      type="monotone"
                      dataKey="viewsK"
                      stroke="var(--nm-accent)"
                      strokeWidth={2}
                      fill="#7AAAD8"
                      fillOpacity={0.14}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="pt-3 border-t nm-divider space-y-2">
              <div className="text-[12px] font-semibold nm-heading">
                Pre-Publication Feature Drivers
              </div>
              {active.prediction.featureContributions.map((fc) => (
                <div key={fc.feature} className="flex items-center justify-between text-[12px]">
                  <span className="nm-body">{fc.feature}</span>
                  <span
                    className={`font-mono font-medium tabular-nums ${
                      fc.direction === 'positive'
                        ? 'text-teal-700 dark:text-teal-300'
                        : fc.direction === 'negative'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'nm-body'
                    }`}
                  >
                    {fc.impactPct >= 0 ? '+' : ''}
                    {fc.impactPct}%
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t nm-divider space-y-1.5 text-[12px]">
              <div className="font-semibold nm-heading">Campaign Auditor Note</div>
              <p className="nm-body leading-relaxed">{active.audit.summary}</p>
              <div className="nm-muted font-mono tabular-nums pt-1">
                Anomaly score: {active.audit.anomalyScore} · Suitability: {active.audit.brandSuitabilityScore}/100 · Fee: {formatINR(active.creator.simulatedFeePerPost)} (simulated)
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
