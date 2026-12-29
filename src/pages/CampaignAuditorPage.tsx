import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { AuditResult, CreatorRecord } from '../shared/types';

interface CampaignAuditorPageProps {
  items: Array<{ audit: AuditResult; creator: CreatorRecord }>;
  loading: boolean;
}

export function CampaignAuditorPage({ items, loading }: CampaignAuditorPageProps) {
  const [riskFilter, setRiskFilter] = useState<'All' | 'Elevated' | 'Moderate' | 'Low'>('All');
  const [selectedId, setSelectedId] = useState<string>(items[0]?.audit.creatorId ?? 'CR-107');

  if (loading) {
    return <div className="h-96 nm-card animate-pulse" />;
  }

  const filtered = items.filter((i) => riskFilter === 'All' || i.audit.riskLevel === riskFilter);
  const active =
    filtered.find((i) => i.audit.creatorId === selectedId) ??
    items.find((i) => i.audit.creatorId === selectedId) ??
    filtered[0] ??
    null;

  const elevatedCount = items.filter((i) => i.audit.riskLevel === 'Elevated').length;
  const moderateCount = items.filter((i) => i.audit.riskLevel === 'Moderate').length;
  const lowCount = items.filter((i) => i.audit.riskLevel === 'Low').length;

  const scatterData = items.map(({ audit, creator }) => ({
    creatorId: creator.id,
    anomaly: Number((audit.anomalyScore * 100).toFixed(1)),
    suitability: audit.brandSuitabilityScore,
    risk: audit.riskLevel,
  }));

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b nm-divider">
        <h1 className="text-[24px] font-bold tracking-tight nm-heading">
          Campaign Auditor
        </h1>
        <p className="text-[13.5px] nm-body mt-1">
          Isolation Forest (64 trees) and statistical anomaly checks screen engagement patterns and brand suitability. Unusual patterns prompt verification rather than labeling creators fake.
        </p>
      </div>

      {/* Audit Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted">Elevated Anomaly Profiles</div>
          <div className="font-mono text-[26px] font-semibold text-rose-700 dark:text-rose-300 tabular-nums mt-1">
            {elevatedCount}
          </div>
          <div className="text-[12px] nm-muted mt-1">Verification recommended before spend</div>
        </div>
        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted">Moderate Variance Profiles</div>
          <div className="font-mono text-[26px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums mt-1">
            {moderateCount}
          </div>
          <div className="text-[12px] nm-muted mt-1">Routine pre-contract check advised</div>
        </div>
        <div className="nm-card p-5">
          <div className="text-[12.5px] nm-muted">Low Risk / Consistent</div>
          <div className="font-mono text-[26px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums mt-1">
            {lowCount}
          </div>
          <div className="text-[12px] nm-muted mt-1">Within healthy peer variance bands</div>
        </div>
      </div>

      {/* Scatter Map */}
      <section className="nm-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b nm-divider">
          <div>
            <h2 className="text-[15.5px] font-semibold nm-heading">
              Anomaly Score vs. Brand Suitability Distribution
            </h2>
            <p className="text-[12px] nm-muted">
              Click any creator row below to inspect statistical indicators and human verification checklist.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] nm-body">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Low
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> Moderate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> Elevated
            </span>
          </div>
        </div>
        <div className="h-[240px] mt-3 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 20, left: -10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--nm-divider)" />
              <XAxis
                type="number"
                dataKey="anomaly"
                name="Anomaly Score"
                unit="%"
                domain={[0, 100]}
                tick={{ fontSize: 11.5, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
              />
              <YAxis
                type="number"
                dataKey="suitability"
                name="Brand Suitability"
                domain={[20, 100]}
                tick={{ fontSize: 11.5, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
              />
              <ZAxis range={[90, 90]} />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                contentStyle={{ fontSize: 12, borderRadius: 12, border: "none", backgroundColor: "var(--nm-surface-soft)", color: "var(--color-heading)", boxShadow: "0 10px 25px rgba(0,0,0,0.16)" }}
                formatter={(val, name) => [
                  String(name) === 'Anomaly Score' ? `${val}%` : `${val}/100`,
                  String(name ?? ''),
                ]}
                labelFormatter={(_label, payload) =>
                  payload?.[0]?.payload?.creatorId ? `Creator ${payload[0].payload.creatorId}` : ''
                }
              />
              <Scatter
                data={scatterData}
                onClick={(pt) => {
                  const payload = (pt as unknown as { payload?: { creatorId?: string }; creatorId?: string });
                  const cid = payload?.payload?.creatorId ?? payload?.creatorId;
                  if (cid) setSelectedId(cid);
                }}
              >
                {scatterData.map((entry, idx) => (
                  <Cell
                    key={idx}
                    fill={
                      entry.risk === 'Elevated'
                        ? '#DC2626'
                        : entry.risk === 'Moderate'
                          ? '#D97706'
                          : '#059669'
                    }
                    className="cursor-pointer"
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <section className="xl:col-span-2 nm-card overflow-hidden">
          <div className="px-4 py-3 border-b nm-divider flex items-center justify-between gap-2">
            <span className="text-[14px] font-semibold nm-heading">Creator Audit Ledger</span>
            <div className="flex items-center gap-1 p-1 bg-[var(--nm-surface-soft)] rounded-lg">
              {(['All', 'Elevated', 'Moderate', 'Low'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRiskFilter(r)}
                  className={`px-2.5 py-1 text-[12px] font-medium rounded-md cursor-pointer ${
                    riskFilter === r
                      ? 'bg-[var(--nm-surface)] nm-heading shadow-sm'
                      : 'nm-body hover:nm-heading'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="bg-[var(--nm-surface-soft)] border-b nm-divider nm-muted font-medium">
                  <th className="py-2.5 px-4">Creator</th>
                  <th className="py-2.5 px-3">Risk Level</th>
                  <th className="py-2.5 px-3 text-right">Anomaly</th>
                  <th className="py-2.5 px-3 text-right">Comment/Like</th>
                  <th className="py-2.5 px-3 text-right">Eng. CV</th>
                  <th className="py-2.5 px-3 text-right">Suitability</th>
                  <th className="py-2.5 px-4 text-right">Complete</th>
                </tr>
              </thead>
              <tbody className="divide-y nm-divider">
                {filtered.map(({ audit, creator }) => (
                  <tr
                    key={audit.creatorId}
                    onClick={() => setSelectedId(audit.creatorId)}
                    className={`cursor-pointer transition-colors ${
                      active?.audit.creatorId === audit.creatorId ? 'bg-[var(--nm-surface-soft)]' : 'hover:bg-[var(--nm-surface-soft)]'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-mono font-semibold nm-heading">{creator.id}</div>
                      <div className="text-[11.5px] nm-muted">{creator.primaryCategory}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          audit.riskLevel === 'Elevated'
                            ? 'text-rose-700 dark:text-rose-300'
                            : audit.riskLevel === 'Moderate'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {audit.riskLevel === 'Elevated' ? (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        ) : audit.riskLevel === 'Moderate' ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {audit.riskLevel}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                      {audit.anomalyScore.toFixed(3)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums nm-body">
                      {audit.commentToLikeRatio}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums nm-body">
                      {audit.engagementConsistencyCV}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums nm-heading">
                      {audit.brandSuitabilityScore}/100
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums nm-body">
                      {audit.dataCompletenessPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {active && (
          <aside className="nm-card p-5 space-y-4">
            <div className="pb-3 border-b nm-divider">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[18px] font-bold nm-heading">
                  {active.creator.id}
                </h3>
                <span
                  className={`text-[12.5px] font-semibold ${
                    active.audit.riskLevel === 'Elevated'
                      ? 'text-rose-700 dark:text-rose-300'
                      : active.audit.riskLevel === 'Moderate'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {active.audit.riskLevel} risk
                </span>
              </div>
              <p className="text-[12.5px] nm-body mt-1.5 leading-relaxed">
                {active.audit.summary}
              </p>
            </div>

            <div className="space-y-3">
              <div className="text-[12.5px] font-semibold nm-heading">
                Detected Indicators ({active.audit.flags.length})
              </div>
              {active.audit.flags.length === 0 ? (
                <div className="text-[12.5px] nm-muted">
                  No statistical anomaly thresholds breached across historical posts.
                </div>
              ) : (
                active.audit.flags.map((flag) => (
                  <div key={flag.code} className="pb-3 border-b nm-divider last:border-0 text-[12.5px]">
                    <div className="font-semibold nm-heading">
                      {flag.title} · <span className="nm-muted font-normal">{flag.severity}</span>
                    </div>
                    <div className="nm-body mt-0.5">{flag.evidence}</div>
                    <div className="nm-body mt-1">{flag.recommendation}</div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t nm-divider space-y-2">
              <div className="text-[12.5px] font-semibold nm-heading">
                Recommended Human Verification
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[12.5px] nm-body">
                {active.audit.verificationChecklist.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
