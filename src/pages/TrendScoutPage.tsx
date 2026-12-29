import { useState } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TrendForecast } from '../shared/types';

interface TrendScoutPageProps {
  trends: TrendForecast[];
  loading: boolean;
}

export function TrendScoutPage({ trends, loading }: TrendScoutPageProps) {
  const [selectedTopicId, setSelectedTopicId] = useState<string>(trends[0]?.topicId ?? 'top-uv-filter');
  const active = trends.find((t) => t.topicId === selectedTopicId) ?? trends[0] ?? null;

  if (loading || !active) {
    return <div className="h-96 nm-card animate-pulse" />;
  }

  const chartData = active.series.map((pt) => ({
    label: `W${pt.weekNumber}`,
    actual: pt.actualIndex ?? null,
    ma4: pt.movingAvg4 ?? null,
    forecast: pt.forecastIndex ?? null,
    band: pt.lowerBound !== undefined && pt.upperBound !== undefined ? [pt.lowerBound, pt.upperBound] : null,
  }));

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b nm-divider">
        <h1 className="text-[24px] font-bold tracking-tight nm-heading">
          Trend Scout
        </h1>
        <p className="text-[13.5px] nm-body mt-1">
          Historical 26-week topic activity, 4-week moving averages, and 6-week Holt linear exponential smoothing forecasts (Demo Mode synthetic series).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Topic List */}
        <section className="nm-card overflow-hidden">
          <div className="px-4 py-3.5 border-b nm-divider text-[13px] font-semibold nm-heading">
            Tracked Campaign Topics ({trends.length})
          </div>
          <div className="divide-y nm-divider">
            {trends.map((t) => {
              const isSel = t.topicId === active.topicId;
              const rising = t.forecastDeltaPct >= 0;
              return (
                <button
                  key={t.topicId}
                  onClick={() => setSelectedTopicId(t.topicId)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSel ? 'bg-[var(--nm-surface-soft)]' : 'hover:bg-[var(--nm-surface-soft)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[13.5px] font-semibold nm-heading">
                      {t.topicName}
                    </span>
                    <span
                      className={`font-mono text-[12.5px] font-semibold tabular-nums whitespace-nowrap inline-flex items-center gap-0.5 ${
                        rising ? 'text-teal-700 dark:text-teal-300' : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {rising ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                      {rising ? '+' : ''}
                      {t.forecastDeltaPct}%
                    </span>
                  </div>
                  <div className="text-[12px] nm-muted mt-1">
                    {t.direction} · Index {t.currentIndex} → {t.forecast6WeekIndex} · {t.confidenceLabel} confidence
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Forecast Chart & Explanation */}
        <section className="lg:col-span-2 nm-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b nm-divider">
            <div>
              <h2 className="text-[19px] font-bold nm-heading">{active.topicName}</h2>
              <p className="text-[12.5px] nm-muted mt-0.5">
                Categories: {active.relatedCategories.join(' · ')}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="font-mono text-[22px] font-semibold nm-accent-text tabular-nums">
                {active.forecastDeltaPct >= 0 ? '+' : ''}
                {active.forecastDeltaPct}% (6W)
              </div>
              <div className="text-[12px] nm-muted">
                {active.confidencePct}% forecast confidence ({active.confidenceLabel})
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[12.5px]">
            <div>
              <div className="nm-muted">Current Index</div>
              <div className="font-mono text-[17px] font-semibold nm-heading tabular-nums mt-0.5">
                {active.currentIndex}
              </div>
            </div>
            <div>
              <div className="nm-muted">6-Week Forecast</div>
              <div className="font-mono text-[17px] font-semibold nm-accent-text tabular-nums mt-0.5">
                {active.forecast6WeekIndex}
              </div>
            </div>
            <div>
              <div className="nm-muted">4-Week Growth</div>
              <div className="font-mono text-[17px] font-semibold nm-heading tabular-nums mt-0.5">
                {active.fourWeekGrowthPct >= 0 ? '+' : ''}
                {active.fourWeekGrowthPct}%
              </div>
            </div>
            <div>
              <div className="nm-muted">8-Week Growth</div>
              <div className="font-mono text-[17px] font-semibold nm-heading tabular-nums mt-0.5">
                {active.eightWeekGrowthPct >= 0 ? '+' : ''}
                {active.eightWeekGrowthPct}%
              </div>
            </div>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--nm-divider)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }} tickLine={false} />
                <YAxis domain={[0, 105]} tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 12, border: "none", backgroundColor: "var(--nm-surface-soft)", color: "var(--color-heading)", boxShadow: "0 10px 25px rgba(0,0,0,0.16)" }}
                />
                <Area
                  type="monotone"
                  dataKey="band"
                  name="80% Forecast Band"
                  fill="#7AAAD8"
                  fillOpacity={0.16}
                  stroke="none"
                />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Historical Activity"
                  stroke="var(--nm-accent)"
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="ma4"
                  name="4-Week Moving Avg"
                  stroke="#64748B"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  name="Holt 6W Forecast"
                  stroke="var(--nm-accent)"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#0D9488' }}
                  connectNulls={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-4 border-t nm-divider grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px]">
            <div>
              <div className="font-semibold nm-heading mb-1">Campaign Relevance</div>
              <p className="nm-body leading-relaxed">{active.relevanceExplanation}</p>
            </div>
            <div>
              <div className="font-semibold nm-heading mb-1">Forecast Limitations</div>
              <p className="nm-body leading-relaxed">{active.limitationNote}</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
