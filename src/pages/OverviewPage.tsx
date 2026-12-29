import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCount, formatINR, formatPct, formatTimeAgo } from '../lib/format';
import type { OverviewPayload } from '../shared/types';
import type { PageId } from '../components/Shell';

interface OverviewPageProps {
  data: OverviewPayload | null;
  loading: boolean;
  onNavigate: (page: PageId) => void;
  onSelectCampaign: (campaignId: string) => void;
  darkMode?: boolean;
}

const PIE_COLORS = ['#7B68EE', '#8AB4E8', '#E2A9C0', '#63B3A8', '#9CA3AF'];

export function OverviewPage({
  data,
  loading,
  onNavigate,
  onSelectCampaign,
  darkMode = false,
}: OverviewPageProps) {
  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-14 nm-card-sm w-2/3" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 nm-card" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 nm-card" />
          <div className="h-80 nm-card" />
        </div>
      </div>
    );
  }

  const { summary, featuredCampaign, recentCampaigns, agentActivity, topTrends, provenance } = data;
  const utilizationPct =
    featuredCampaign.totalBudget > 0
      ? (featuredCampaign.totalSpend / featuredCampaign.totalBudget) * 100
      : 0;

  const axisColor = darkMode ? '#A1A1AA' : '#52525B';
  const gridColor = darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(63,63,70,0.1)';
  const tooltipStyle = {
    backgroundColor: darkMode ? '#252932' : '#FFFFFF',
    border: 'none',
    borderRadius: 14,
    boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
    fontSize: 12.5,
  };

  const chartData = featuredCampaign.selectedCreators.slice(0, 8).map((c) => ({
    id: c.creatorId,
    spendLakh: Number((c.totalSpend / 100000).toFixed(2)),
    viewsK: Math.round(c.expectedViewsOverlapAdjusted / 1000),
  }));

  const categorySpendMap = new Map<string, number>();
  for (const c of featuredCampaign.selectedCreators) {
    categorySpendMap.set(c.primaryCategory, (categorySpendMap.get(c.primaryCategory) ?? 0) + c.totalSpend);
  }
  const categoryData = Array.from(categorySpendMap.entries())
    .map(([name, value]) => ({ name, value: Math.round(value / 1000) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const engTrendData =
    topTrends[0]?.series.slice(-10).map((pt) => ({
      week: `W${pt.weekNumber}`,
      index: pt.actualIndex ?? pt.forecastIndex ?? 0,
    })) ?? [];

  return (
    <div className="space-y-6 nm-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-3 border-b nm-divider">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight nm-heading">
            Campaign Intelligence Overview
          </h1>
          <p className="text-[13.5px] nm-body mt-1">
            Spend Smarter. Influence Better.
            <span className="mx-2 nm-muted" aria-hidden="true">·</span>
            <span>{provenance.isSynthetic ? 'Simulated Demo Dataset' : 'Live Dataset'}</span>
            <span className="mx-2 nm-muted" aria-hidden="true">·</span>
            <span className="font-mono text-[12px] nm-muted">DEMO / NOT VALIDATED</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button onClick={() => onNavigate('create')} className="nm-btn">
            Create Campaign
          </button>
          <button onClick={() => onNavigate('studio')} className="nm-btn-primary">
            <span>Open Planner</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted font-medium">Total Campaign Budget</div>
          <div className="mt-2 font-mono text-[26px] font-semibold nm-heading tabular-nums">
            {formatINR(summary.totalPlannedBudget, true)}
          </div>
          <div className="mt-1.5 text-[12px] nm-muted tabular-nums">
            Flagship: {formatINR(featuredCampaign.totalBudget, true)}
          </div>
        </div>

        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted font-medium">Active Campaigns</div>
          <div className="mt-2 font-mono text-[26px] font-semibold nm-heading tabular-nums">
            {summary.activeCampaigns}
          </div>
          <div className="mt-1.5 text-[12px] nm-muted tabular-nums">
            {summary.approvedCampaigns} approved · {recentCampaigns.length} total tracked
          </div>
        </div>

        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted font-medium">Selected Creators</div>
          <div className="mt-2 font-mono text-[26px] font-semibold nm-heading tabular-nums">
            {featuredCampaign.selectedCreators.length}
          </div>
          <div className="mt-1.5 text-[12px] nm-muted tabular-nums">
            {summary.creatorsIndexed} indexed · {summary.flaggedForReview} flagged
          </div>
        </div>

        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted font-medium">Predicted Total Views</div>
          <div className="mt-2 font-mono text-[26px] font-semibold nm-accent-text tabular-nums">
            {formatCount(summary.predictedCampaignReach, true)}
          </div>
          <div className="mt-1.5 text-[12px] nm-muted tabular-nums">
            {featuredCampaign.overlapDiscountPct}% overlap haircut applied
          </div>
        </div>

        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted font-medium">Expected Engagement</div>
          <div className="mt-2 font-mono text-[26px] font-semibold nm-heading tabular-nums">
            {formatCount(summary.predictedEngagements, true)}
          </div>
          <div className="mt-1.5 text-[12px] nm-muted tabular-nums">
            {formatPct(summary.blendedEngagementRate)} rate · ₹{featuredCampaign.blendedCpe} CPE
          </div>
        </div>

        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted font-medium">Budget Utilization</div>
          <div className="mt-2 font-mono text-[26px] font-semibold nm-heading tabular-nums">
            {utilizationPct.toFixed(1)}%
          </div>
          <div className="mt-1.5 text-[12px] nm-muted tabular-nums">
            {formatINR(featuredCampaign.remainingBudget, true)} unallocated reserve
          </div>
        </div>
      </div>

      {/* Main Analytics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <section className="lg:col-span-2 nm-card p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b nm-divider">
            <div>
              <h2 className="text-[16px] font-semibold nm-heading">
                Creator Performance & Allocation
              </h2>
              <p className="text-[12.5px] nm-muted mt-0.5 tabular-nums">
                {featuredCampaign.title} · simulated INR fees vs predicted views
              </p>
            </div>
            <button
              onClick={() => onNavigate('optimizer')}
              className="text-[12.5px] font-semibold nm-accent-text hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              Adjust Allocation
            </button>
          </div>

          <div className="h-[270px] mt-4 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="id"
                  tick={{ fill: axisColor, fontSize: 11.5, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: axisColor, fontSize: 11.5, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}K`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: axisColor, fontSize: 11.5, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}L`}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  yAxisId="left"
                  dataKey="viewsK"
                  name="Predicted Views (K)"
                  fill="var(--nm-accent)"
                  radius={[8, 8, 0, 0]}
                  barSize={22}
                />
                <Bar
                  yAxisId="right"
                  dataKey="spendLakh"
                  name="Simulated Spend (₹L)"
                  fill={darkMode ? '#60A5FA' : '#7AAAD8'}
                  radius={[8, 8, 0, 0]}
                  barSize={14}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="nm-card p-6 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b nm-divider">
            <h2 className="text-[16px] font-semibold nm-heading">Agent Activity</h2>
            <span className="text-[12px] nm-muted">Latest run</span>
          </div>

          <div className="divide-y nm-divider flex-1 mt-1">
            {agentActivity.map((agent) => (
              <div key={agent.agent} className="py-3.5 first:pt-2.5 last:pb-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold nm-heading">{agent.agent}</span>
                  <span className="text-[11.5px] nm-muted">
                    {agent.confidenceLabel} confidence
                  </span>
                </div>
                <p className="text-[12.5px] nm-body mt-1 leading-relaxed">
                  {agent.headline}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-3 mt-auto border-t nm-divider flex items-center justify-between text-[12px]">
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
              <AlertTriangle className="w-3.5 h-3.5" />
              {summary.flaggedForReview} alert{summary.flaggedForReview === 1 ? '' : 's'}
            </span>
            <button
              onClick={() => onNavigate('auditor')}
              className="nm-accent-text font-semibold hover:underline cursor-pointer"
            >
              Review Audits
            </button>
          </div>
        </section>
      </div>

      {/* Category Allocation Pie & Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="nm-card p-6">
          <div className="flex items-center justify-between pb-3 border-b nm-divider">
            <h2 className="text-[16px] font-semibold nm-heading">Budget Allocation by Category</h2>
            <span className="text-[12px] nm-muted">₹ thousands (sim.)</span>
          </div>
          <div className="h-[220px] mt-4 grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {categoryData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 text-[12.5px]">
              {categoryData.map((entry, idx) => (
                <div key={entry.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 nm-body truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{entry.name}</span>
                  </span>
                  <span className="font-mono tabular-nums nm-heading">₹{entry.value}K</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="nm-card p-6">
          <div className="flex items-center justify-between pb-3 border-b nm-divider">
            <div>
              <h2 className="text-[16px] font-semibold nm-heading">
                Engagement & Topic Momentum
              </h2>
              <p className="text-[12px] nm-muted">
                {topTrends[0]?.topicName ?? 'Top category'} · 10-week synthetic trajectory
              </p>
            </div>
            <button
              onClick={() => onNavigate('trends')}
              className="text-[12.5px] font-semibold nm-accent-text hover:underline cursor-pointer"
            >
              Trend Scout
            </button>
          </div>
          <div className="h-[220px] mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={engTrendData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="week"
                  tick={{ fill: axisColor, fontSize: 11.5, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11.5, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="index"
                  name="Topic Index"
                  stroke="var(--nm-accent)"
                  fill="var(--nm-accent)"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom Split: Recent Campaigns + AI Recommendations & Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 nm-card overflow-hidden">
          <div className="px-6 py-4 border-b nm-divider flex items-center justify-between">
            <h2 className="text-[16px] font-semibold nm-heading">Recent Campaigns</h2>
            <button
              onClick={() => onNavigate('history')}
              className="text-[12.5px] font-semibold nm-accent-text hover:underline cursor-pointer"
            >
              View All History
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b nm-divider text-[12px] nm-muted font-medium">
                  <th className="py-2.5 px-6">Campaign</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Budget</th>
                  <th className="py-2.5 px-3 text-right">Pred. Views</th>
                  <th className="py-2.5 px-6 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y nm-divider text-[13px]">
                {recentCampaigns.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => {
                      onSelectCampaign(c.id);
                      onNavigate('studio');
                    }}
                    className="hover:bg-[var(--nm-surface-soft)]/60 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-6">
                      <div className="font-semibold nm-heading">{c.title}</div>
                      <div className="font-mono text-[11.5px] nm-muted">{c.id}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 text-[12px] font-medium ${
                          c.status === 'Approved'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : c.status === 'In Review'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'nm-body'
                        }`}
                      >
                        {c.status === 'Approved' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        )}
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums nm-heading">
                      {formatINR(c.totalBudget, true)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums nm-heading">
                      {formatCount(c.expectedViewsAdjusted, true)}
                    </td>
                    <td className="py-3 px-6 text-right text-[12px] nm-muted whitespace-nowrap">
                      {formatTimeAgo(c.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="nm-card p-6 flex flex-col">
          <div className="flex items-center justify-between pb-3.5 border-b nm-divider">
            <h2 className="text-[16px] font-semibold nm-heading">Forecasted Topics</h2>
            <button
              onClick={() => onNavigate('models')}
              className="text-[12.5px] font-semibold nm-accent-text hover:underline cursor-pointer"
            >
              ML Status
            </button>
          </div>
          <div className="divide-y nm-divider mt-1 flex-1">
            {topTrends.map((t) => (
              <div key={t.topicId} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium nm-heading truncate">{t.topicName}</div>
                  <div className="text-[11.5px] nm-muted mt-0.5">
                    {t.direction} · {t.confidenceLabel} confidence
                  </div>
                </div>
                <div
                  className={`font-mono text-[13px] font-semibold tabular-nums whitespace-nowrap flex items-center gap-1 ${
                    t.forecastDeltaPct >= 0
                      ? 'text-teal-700 dark:text-teal-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  {t.forecastDeltaPct >= 0 ? '+' : ''}
                  {t.forecastDeltaPct}%
                </div>
              </div>
            ))}
          </div>
          <div className="pt-3 mt-auto border-t nm-divider text-[11.5px] nm-muted">
            Synth R² {summary.modelR2.toFixed(3)} · {summary.intervalCoverage80Pct}% PI coverage (Demo)
          </div>
        </section>
      </div>
    </div>
  );
}
