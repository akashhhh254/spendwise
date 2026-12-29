import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { api } from '../lib/api';
import { formatCount, formatINR, formatPct, formatShortDate } from '../lib/format';
import type { CampaignRecord, DataProvenance, ModelEvaluationRecord } from '../shared/types';

interface ReportsPageProps {
  campaign: CampaignRecord | null;
  evaluation: ModelEvaluationRecord | null;
  provenance: DataProvenance | null;
}

export function ReportsPage({ campaign, evaluation, provenance }: ReportsPageProps) {
  const [downloading, setDownloading] = useState<'csv' | 'json' | null>(null);

  if (!campaign) {
    return (
      <div className="nm-card p-10 text-center nm-body">
        No campaign selected. Create or select a campaign in Campaign Studio first.
      </div>
    );
  }

  const handleDownloadCsv = async () => {
    setDownloading('csv');
    try {
      const csv = await api.exportCsv(campaign.id);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `spendwise-${campaign.id}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadJson = async () => {
    setDownloading('json');
    try {
      const json = await api.exportJson(campaign.id);
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `spendwise-${campaign.id}-report.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar (hidden in print PDF) */}
      <div className="no-print pb-3 border-b nm-divider flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight nm-heading">
            Executive Reports
          </h1>
          <p className="text-[13.5px] nm-body mt-1">
            Anonymized campaign recommendation, model validation, audit summary, and limitations formatted for PDF export (max 5 pages).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void handleDownloadCsv()}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border nm-divider bg-[var(--nm-surface)] hover:bg-[var(--nm-surface-soft)] text-[13px] font-medium nm-body cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{downloading === 'csv' ? 'Exporting...' : 'CSV'}</span>
          </button>
          <button
            onClick={() => void handleDownloadJson()}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border nm-divider bg-[var(--nm-surface)] hover:bg-[var(--nm-surface-soft)] text-[13px] font-medium nm-body cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{downloading === 'json' ? 'Exporting...' : 'JSON'}</span>
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg nm-btn-primary text-[13px] font-medium cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Executive Document */}
      <article className="nm-card p-6 sm:p-8 space-y-6 print:border-0 print:p-0">
        <header className="pb-5 border-b nm-divider flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="text-[12px] font-semibold nm-accent-text tracking-wide">
              SpendWise AI · EnCode 2027 Decision Report
            </div>
            <h2 className="text-[22px] font-bold nm-heading mt-1">{campaign.title}</h2>
            <p className="text-[13px] nm-muted mt-1">
              Campaign ID {campaign.id} · Model {campaign.modelVersionId} · Dataset {campaign.datasetVersion} · Generated {formatShortDate(new Date().toISOString())}
            </p>
          </div>
          <div className="text-left sm:text-right text-[12.5px]">
            <div className="font-semibold nm-heading">Status: {campaign.status}</div>
            <div className="nm-muted mt-0.5">All creator identities anonymized</div>
            <div className="text-amber-700 dark:text-amber-300 font-medium mt-0.5">
              {provenance?.isSynthetic ? 'Demo Mode — Synthetic Data & Simulated INR Fees' : 'Verified Live Data'}
            </div>
          </div>
        </header>

        {/* Executive Summary */}
        <section className="space-y-2.5 print-break-avoid">
          <h3 className="text-[15px] font-bold nm-heading">01. Executive Summary</h3>
          <p className="text-[13px] nm-body leading-relaxed">{campaign.executiveSummary}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t nm-divider">
            <div>
              <div className="text-[11.5px] nm-muted">Total Spend / Budget</div>
              <div className="font-mono text-[15px] font-semibold tabular-nums nm-heading">
                {formatINR(campaign.totalSpend)}
              </div>
              <div className="text-[11px] font-mono nm-muted">of {formatINR(campaign.totalBudget)}</div>
            </div>
            <div>
              <div className="text-[11.5px] nm-muted">Adj. Predicted Views</div>
              <div className="font-mono text-[15px] font-semibold tabular-nums nm-heading">
                {formatCount(campaign.expectedViewsAdjusted)}
              </div>
              <div className="text-[11px] font-mono nm-muted">
                80% PI {formatCount(campaign.expectedViewsLow, true)}–{formatCount(campaign.expectedViewsHigh, true)}
              </div>
            </div>
            <div>
              <div className="text-[11.5px] nm-muted">Predicted Engagement</div>
              <div className="font-mono text-[15px] font-semibold tabular-nums nm-accent-text">
                {formatCount(campaign.expectedEngagements)}
              </div>
              <div className="text-[11px] font-mono nm-muted">
                {formatPct(campaign.blendedEngagementRate)} blended ER
              </div>
            </div>
            <div>
              <div className="text-[11.5px] nm-muted">Blended Efficiency</div>
              <div className="font-mono text-[15px] font-semibold tabular-nums nm-heading">
                ₹{campaign.blendedCpv} / 1K
              </div>
              <div className="text-[11px] font-mono nm-muted">₹{campaign.blendedCpe} per eng.</div>
            </div>
          </div>
        </section>

        {/* Budget Allocation Table */}
        <section className="space-y-2.5 print-break-avoid">
          <h3 className="text-[15px] font-bold nm-heading">
            02. Anonymized Creator Allocation ({campaign.selectedCreators.length} Creators)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="border-y nm-divider bg-[var(--nm-surface-soft)] nm-body font-medium">
                  <th className="py-2 px-2">ID</th>
                  <th className="py-2 px-2">Category / Tier</th>
                  <th className="py-2 px-2 text-right">Posts</th>
                  <th className="py-2 px-2 text-right">Sim. Spend</th>
                  <th className="py-2 px-2 text-right">Views (Adj.)</th>
                  <th className="py-2 px-2 text-right">Pred. ER</th>
                  <th className="py-2 px-2 text-right">CPV</th>
                  <th className="py-2 px-2">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y nm-divider font-mono tabular-nums">
                {campaign.selectedCreators.map((c) => (
                  <tr key={c.creatorId}>
                    <td className="py-2 px-2 font-semibold nm-heading">{c.creatorId}</td>
                    <td className="py-2 px-2 font-sans nm-body">
                      {c.primaryCategory} ({c.tier})
                    </td>
                    <td className="py-2 px-2 text-right">{c.posts}</td>
                    <td className="py-2 px-2 text-right">{formatINR(c.totalSpend)}</td>
                    <td className="py-2 px-2 text-right">{formatCount(c.expectedViewsOverlapAdjusted)}</td>
                    <td className="py-2 px-2 text-right">{formatPct(c.expectedEngRate)}</td>
                    <td className="py-2 px-2 text-right">₹{c.cpvInr}</td>
                    <td className="py-2 px-2 font-sans nm-body">{c.auditRiskLevel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Selection Reasoning */}
        <section className="space-y-2.5 print-break-avoid">
          <h3 className="text-[15px] font-bold nm-heading">03. Key Selection Rationale & Agent Reconciliation</h3>
          <div className="space-y-2 text-[12.5px] nm-body">
            {campaign.selectedCreators.slice(0, 4).map((c) => (
              <div key={c.creatorId} className="pb-2 border-b nm-divider last:border-0">
                <span className="font-mono font-semibold nm-heading">{c.creatorId}:</span>{' '}
                {c.explainability.whySelected} {c.explainability.supportingEvidence}
              </div>
            ))}
          </div>
        </section>

        {/* Model Evaluation */}
        {evaluation && (
          <section className="space-y-2.5 print-break-avoid">
            <h3 className="text-[15px] font-bold nm-heading">
              04. Model Validation Summary ({evaluation.modelVersionId})
            </h3>
            <p className="text-[12.5px] nm-body">{evaluation.splitStrategy}.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-y nm-divider bg-[var(--nm-surface-soft)] nm-body font-medium">
                    <th className="py-2 px-2">Model</th>
                    <th className="py-2 px-2 text-right">MAE Views</th>
                    <th className="py-2 px-2 text-right">RMSE</th>
                    <th className="py-2 px-2 text-right">R²</th>
                    <th className="py-2 px-2 text-right">80% Coverage</th>
                  </tr>
                </thead>
                <tbody className="divide-y nm-divider font-mono tabular-nums">
                  {evaluation.comparisons.map((m) => (
                    <tr key={m.modelName}>
                      <td className="py-2 px-2 font-sans nm-heading">{m.modelName}</td>
                      <td className="py-2 px-2 text-right">{formatCount(m.maeViews)}</td>
                      <td className="py-2 px-2 text-right">{formatCount(m.rmseViews)}</td>
                      <td className="py-2 px-2 text-right">{m.r2Views.toFixed(3)}</td>
                      <td className="py-2 px-2 text-right">
                        {m.intervalCoverage80Pct !== null ? `${m.intervalCoverage80Pct}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[12px] nm-body pt-1">
              Allocation backtest ({formatINR(evaluation.allocationBacktest.budget)}, W20–W26): SpendWise realized{' '}
              <span className="font-mono font-semibold">{formatCount(evaluation.allocationBacktest.spendwiseStrategy.realizedViews)}</span> views (CPV ₹{evaluation.allocationBacktest.spendwiseStrategy.blendedCpv}) vs{' '}
              <span className="font-mono font-semibold">{formatCount(evaluation.allocationBacktest.mostFollowedBaseline.realizedViews)}</span> views (CPV ₹{evaluation.allocationBacktest.mostFollowedBaseline.blendedCpv}) for the most-followed-creators baseline.
            </p>
          </section>
        )}

        {/* Limitations & Disclaimers */}
        <section className="space-y-2 pt-3 border-t nm-divider print-break-avoid">
          <h3 className="text-[15px] font-bold nm-heading">05. Data Provenance, Audit Notes & Limitations</h3>
          <ul className="list-disc pl-5 text-[12px] nm-body space-y-1 leading-relaxed">
            {campaign.keyLimitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
          {campaign.excludedCreators.filter((e) => e.auditRiskLevel === 'Elevated').length > 0 && (
            <p className="text-[12px] nm-body pt-1">
              <span className="font-semibold nm-heading">Audit-screened profiles withheld: </span>
              {campaign.excludedCreators
                .filter((e) => e.auditRiskLevel === 'Elevated')
                .map((e) => `${e.creatorId} (verification recommended)`)
                .join(', ')}
              .
            </p>
          )}
        </section>
      </article>
    </div>
  );
}
