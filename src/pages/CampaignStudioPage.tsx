import { Fragment, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCount, formatINR, formatPct, formatTimeAgo } from '../lib/format';
import type { CampaignRecord } from '../shared/types';

const DEFAULT_DEMO_BRIEF =
  'We are launching a sunscreen brand targeting college students in India. Our campaign budget is ₹10,00,000. We want maximum reach and engagement. Prioritize skincare creators, emerging influencers and authentic audiences. Avoid creators with suspicious engagement.';

const QUICK_COMMANDS = [
  'Reduce my budget to ₹6 lakh.',
  'Prioritize engagement over reach.',
  'Remove creators with suspicious engagement.',
  'Show me more emerging creators.',
  'Why did you select CR-104?',
];

interface CampaignStudioPageProps {
  campaigns: CampaignRecord[];
  activeCampaign: CampaignRecord | null;
  onSelectCampaign: (id: string) => void;
  onCampaignUpdated: (campaign: CampaignRecord) => void;
}

export function CampaignStudioPage({
  campaigns,
  activeCampaign,
  onSelectCampaign,
  onCampaignUpdated,
}: CampaignStudioPageProps) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBrief, setNewBrief] = useState(DEFAULT_DEMO_BRIEF);
  const [newBudget, setNewBudget] = useState(1000000);
  const [creating, setCreating] = useState(false);

  const [instruction, setInstruction] = useState('');
  const [modifying, setModifying] = useState(false);
  const [lastAnswer, setLastAnswer] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedCreator, setExpandedCreator] = useState<string | null>(null);
  const [approvalNote, setApprovalNote] = useState('');
  const [approving, setApproving] = useState(false);

  const campaign = activeCampaign ?? campaigns[0] ?? null;

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreating(true);
    try {
      const res = await api.createCampaign({
        brief: newBrief,
        budget: newBudget,
        title: newTitle.trim() || undefined,
      });
      onCampaignUpdated(res.campaign);
      onSelectCampaign(res.campaign.id);
      setShowNewForm(false);
      setNewTitle('');
      setLastAnswer(
        `Created ${res.campaign.title} (${res.campaign.goal.parsingMode === 'gemini_live' ? 'Gemini structured parsing' : 'Demo Mode goal parser'}). Allocated ${formatINR(res.campaign.totalSpend)} across ${res.campaign.selectedCreators.length} creators.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create campaign.');
    } finally {
      setCreating(false);
    }
  };

  const handleRunCommand = async (cmdText?: string) => {
    if (!campaign) return;
    const text = (cmdText ?? instruction).trim();
    if (text.length < 3) return;
    setErrorMsg(null);
    setModifying(true);
    try {
      const res = await api.modifyCampaign({
        campaignId: campaign.id,
        instruction: text,
      });
      onCampaignUpdated(res.campaign);
      setLastAnswer(res.answer);
      if (!cmdText) setInstruction('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to apply instruction.');
    } finally {
      setModifying(false);
    }
  };

  const handleApproval = async (decision: 'Approved' | 'Changes Requested') => {
    if (!campaign) return;
    setApproving(true);
    setErrorMsg(null);
    try {
      const res = await api.approveCampaign(campaign.id, {
        decision,
        note: approvalNote,
      });
      onCampaignUpdated(res.campaign);
      setApprovalNote('');
      setLastAnswer(
        decision === 'Approved'
          ? `Campaign ${res.campaign.id} marked Approved for outreach and contract verification.`
          : `Requested changes recorded on ${res.campaign.id}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Approval action failed.');
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Campaign Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-3 border-b nm-divider">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight nm-heading">
            Campaign Studio
          </h1>
          <p className="text-[13.5px] nm-body mt-1">
            Natural-language brief intake, multi-agent reconciliation, live plan control, and human approval.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {campaigns.length > 0 && (
            <select
              value={campaign?.id ?? ''}
              onChange={(e) => {
                onSelectCampaign(e.target.value);
                setLastAnswer(null);
              }}
              aria-label="Select campaign"
              className="bg-[var(--nm-surface)] border nm-divider rounded-lg px-3 py-2 text-[13px] font-medium nm-heading cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({formatINR(c.totalBudget, true)})
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => setShowNewForm((prev) => !prev)}
            className="px-4 py-2 rounded-lg nm-btn-primary text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            {showNewForm ? 'Close Brief Form' : 'New Natural-Language Brief'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="nm-inset-sm text-rose-800 dark:text-rose-300 dark:text-rose-200 rounded-lg px-4 py-3 text-[13px] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* New Brief Builder */}
      {(showNewForm || !campaign) && (
        <form
          onSubmit={handleCreateCampaign}
          className="nm-card p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b nm-divider">
            <h2 className="text-[16px] font-semibold nm-heading">
              Create Campaign from Brief
            </h2>
            <span className="text-[12px] nm-muted">
              Runs Trend Scout · Influencer Intel · Campaign Auditor · Budget Optimizer
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-[12.5px] font-medium nm-body mb-1">
                Campaign Title (optional)
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Summer Campus UV Launch"
                className="w-full rounded-lg border nm-divider px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium nm-body mb-1">
                Budget (INR)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={50000}
                  step={50000}
                  value={newBudget}
                  onChange={(e) => setNewBudget(Number(e.target.value) || 1000000)}
                  className="w-full rounded-lg border nm-divider px-3 py-2 font-mono tabular-nums text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
                />
                <button
                  type="button"
                  onClick={() => setNewBudget(600000)}
                  className="px-2.5 py-2 rounded-lg border nm-divider bg-[var(--nm-surface-soft)] text-[12px] font-mono nm-body hover:bg-[var(--nm-surface-soft)] cursor-pointer whitespace-nowrap"
                >
                  ₹6L
                </button>
                <button
                  type="button"
                  onClick={() => setNewBudget(1000000)}
                  className="px-2.5 py-2 rounded-lg border nm-divider bg-[var(--nm-surface-soft)] text-[12px] font-mono nm-body hover:bg-[var(--nm-surface-soft)] cursor-pointer whitespace-nowrap"
                >
                  ₹10L
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium nm-body mb-1">
              Natural-Language Campaign Goal
            </label>
            <textarea
              required
              rows={3}
              value={newBrief}
              onChange={(e) => setNewBrief(e.target.value)}
              className="w-full rounded-lg border nm-divider px-3 py-2.5 text-[13.5px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            {campaign && (
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="px-4 py-2 rounded-lg border nm-divider nm-body text-[13px] font-medium hover:bg-[var(--nm-surface-soft)] cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white text-[13px] font-medium transition-colors cursor-pointer"
            >
              {creating ? 'Running 3 Agents & Optimizer...' : 'Generate Campaign Plan'}
            </button>
          </div>
        </form>
      )}

      {campaign && (
        <>
          {/* Natural-Language Campaign Control Bar */}
          <section className="nm-card p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold nm-heading">
                  Modify Plan or Ask Evidence Questions
                </h2>
                <p className="text-[12.5px] nm-muted">
                  Instructions trigger real backend recalculation. All numbers originate from ML predictions and stored records.
                </p>
              </div>
              <span className="text-[11.5px] nm-muted">
                Parser: {campaign.goal.parsingMode === 'gemini_live' ? 'Gemini API (Server)' : 'Demo Deterministic Mode'}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRunCommand();
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder='Try "Reduce my budget to ₹6 lakh" or "Why did you select CR-104?"'
                className="flex-1 rounded-lg border nm-divider px-3.5 py-2.5 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
              />
              <button
                type="submit"
                disabled={modifying || instruction.trim().length < 3}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1F3A] hover:bg-[#132D52] disabled:opacity-50 text-white text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>{modifying ? 'Recalculating...' : 'Apply'}</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={modifying}
                  onClick={() => void handleRunCommand(cmd)}
                  className="nm-btn px-3 py-1.5 text-[12px]"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {lastAnswer && (
              <div className="rounded-lg bg-[var(--nm-surface-soft)] border nm-divider px-4 py-3 text-[13px] nm-heading leading-relaxed">
                <span className="font-semibold nm-heading mr-1.5">Engine Response:</span>
                {lastAnswer}
              </div>
            )}
          </section>

          {/* Extracted Strategy & KPI Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="lg:col-span-2 nm-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b nm-divider">
                <div>
                  <h2 className="text-[18px] font-bold nm-heading">{campaign.title}</h2>
                  <div className="text-[12.5px] nm-muted mt-1">
                    {campaign.id} · {campaign.goal.primaryObjective} · Status:{' '}
                    <span
                      className={
                        campaign.status === 'Approved'
                          ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                          : 'text-amber-700 dark:text-amber-300 font-semibold'
                      }
                    >
                      {campaign.status}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[20px] font-semibold nm-heading tabular-nums">
                    {formatINR(campaign.totalSpend)}
                  </div>
                  <div className="text-[11.5px] nm-muted font-mono tabular-nums">
                    of {formatINR(campaign.totalBudget)} ({formatINR(campaign.remainingBudget)} unallocated)
                  </div>
                </div>
              </div>

              <p className="text-[13px] nm-body leading-relaxed">
                {campaign.executiveSummary}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t nm-divider">
                <div>
                  <div className="text-[11.5px] nm-muted">Predicted Views</div>
                  <div className="font-mono text-[16px] font-semibold nm-heading tabular-nums mt-0.5">
                    {formatCount(campaign.expectedViewsAdjusted, true)}
                  </div>
                  <div className="font-mono text-[11px] nm-muted tabular-nums">
                    {formatCount(campaign.expectedViewsLow, true)}–{formatCount(campaign.expectedViewsHigh, true)}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] nm-muted">Predicted Eng.</div>
                  <div className="font-mono text-[16px] font-semibold nm-accent-text tabular-nums mt-0.5">
                    {formatCount(campaign.expectedEngagements, true)}
                  </div>
                  <div className="font-mono text-[11px] nm-muted tabular-nums">
                    {formatPct(campaign.blendedEngagementRate)} rate
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] nm-muted">Blended CPV / CPE</div>
                  <div className="font-mono text-[16px] font-semibold nm-heading tabular-nums mt-0.5">
                    ₹{campaign.blendedCpv}
                  </div>
                  <div className="font-mono text-[11px] nm-muted tabular-nums">
                    per 1K views · ₹{campaign.blendedCpe} CPE
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] nm-muted">Plan Confidence</div>
                  <div className="font-display text-[16px] font-semibold nm-accent-text mt-0.5">
                    {campaign.overallConfidence}
                  </div>
                  <div className="text-[11px] nm-muted">
                    -{campaign.overlapDiscountPct}% overlap haircut
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t nm-divider grid grid-cols-1 md:grid-cols-2 gap-4 text-[12.5px]">
                <div>
                  <div className="font-semibold nm-heading mb-1">Extracted Objectives</div>
                  <div className="nm-body space-y-0.5">
                    <div>Audience: {campaign.goal.targetAudience}</div>
                    <div>Geography: {campaign.goal.geography}</div>
                    <div>Niches: {campaign.goal.priorityCategories.join(' · ')}</div>
                  </div>
                </div>
                <div>
                  <div className="font-semibold nm-heading mb-1">Assumptions & Ambiguities</div>
                  <ul className="nm-body space-y-0.5 list-disc pl-4">
                    {campaign.goal.ambiguitiesNoted.length > 0 ? (
                      campaign.goal.ambiguitiesNoted.map((a, i) => <li key={i}>{a}</li>)
                    ) : (
                      <li>No major brief ambiguities flagged.</li>
                    )}
                  </ul>
                </div>
              </div>
            </section>

            {/* Human Approval & Revision Trail */}
            <section className="nm-card p-5 flex flex-col space-y-4">
              <div className="pb-3 border-b nm-divider">
                <h2 className="text-[15.5px] font-semibold nm-heading">
                  Human Review & Approval
                </h2>
                <p className="text-[12px] nm-muted mt-0.5">
                  Final sign-off records manager identity, model version, and simulated spend.
                </p>
              </div>

              <textarea
                rows={2}
                value={approvalNote}
                onChange={(e) => setApprovalNote(e.target.value)}
                placeholder="Optional review note (e.g., verify CR-106 insights prior to contract)..."
                className="w-full rounded-lg border nm-divider px-3 py-2 text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  disabled={approving}
                  onClick={() => void handleApproval('Approved')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg nm-btn-primary text-[13px] font-medium cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve Plan</span>
                </button>
                <button
                  disabled={approving}
                  onClick={() => void handleApproval('Changes Requested')}
                  className="px-3 py-2 rounded-lg border nm-divider bg-[var(--nm-surface)] hover:bg-[var(--nm-surface-soft)] nm-body text-[13px] font-medium cursor-pointer disabled:opacity-50"
                >
                  Request Changes
                </button>
              </div>

              {campaign.approvals.length > 0 && (
                <div className="pt-3 border-t nm-divider space-y-2">
                  <div className="text-[12px] font-semibold nm-body">Approval History</div>
                  {campaign.approvals.slice(0, 2).map((ap) => (
                    <div key={ap.id} className="text-[12px] nm-body">
                      <span className="font-semibold nm-heading">{ap.decision}</span> by {ap.approvedBy} · {formatTimeAgo(ap.timestamp)}
                      <div className="text-[11.5px] nm-muted">{ap.note}</div>
                    </div>
                  ))}
                </div>
              )}

              {campaign.revisions.length > 0 && (
                <div className="pt-3 border-t nm-divider space-y-2 mt-auto">
                  <div className="text-[12px] font-semibold nm-body">
                    Recent Revisions ({campaign.revisions.length})
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-2">
                    {campaign.revisions.slice(0, 4).map((r) => (
                      <div key={r.id} className="text-[11.5px] nm-body pb-2 border-b nm-divider last:border-0">
                        <div className="font-medium nm-heading">
                          Rev {r.revisionNumber}: {r.instruction}
                        </div>
                        <div className="nm-muted mt-0.5 font-mono tabular-nums">
                          {formatINR(r.previousBudget, true)} → {formatINR(r.newBudget, true)} · {formatTimeAgo(r.createdAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Selected Creators & 7-Point Explainability Accordion */}
          <section className="nm-card overflow-hidden">
            <div className="px-5 py-4 border-b nm-divider flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold nm-heading">
                  Selected Creator Portfolio ({campaign.selectedCreators.length})
                </h2>
                <p className="text-[12px] nm-muted">
                  Click any row to inspect the 7-point decision explanation and agent reconciliation notes.
                </p>
              </div>
              <span className="text-[11.5px] nm-muted">
                All creator IDs anonymized · INR fees simulated
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--nm-surface-soft)] border-b nm-divider text-[12px] nm-muted font-medium">
                    <th className="py-2.5 px-5">Creator</th>
                    <th className="py-2.5 px-3">Tier / Niche</th>
                    <th className="py-2.5 px-3 text-right">Posts</th>
                    <th className="py-2.5 px-3 text-right">Sim. Spend</th>
                    <th className="py-2.5 px-3 text-right">Adj. Views (80% PI)</th>
                    <th className="py-2.5 px-3 text-right">Pred. ER</th>
                    <th className="py-2.5 px-3">Audit Status</th>
                    <th className="py-2.5 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y nm-divider text-[13px]">
                  {campaign.selectedCreators.map((c) => {
                    const isOpen = expandedCreator === c.creatorId;
                    return (
                      <Fragment key={c.creatorId}>
                        <tr
                          onClick={() => setExpandedCreator(isOpen ? null : c.creatorId)}
                          className="hover:bg-[var(--nm-surface-soft)] transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-5">
                            <div className="font-mono font-semibold nm-heading">{c.creatorId}</div>
                            <div className="text-[11.5px] nm-muted">{c.agentAgreement}</div>
                          </td>
                          <td className="py-3 px-3 nm-body">
                            <div>{c.tier}</div>
                            <div className="text-[11.5px] nm-muted">{c.primaryCategory}</div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">{c.posts}</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-medium nm-heading">
                            {formatINR(c.totalSpend)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            <div className="nm-heading">{formatCount(c.expectedViewsOverlapAdjusted)}</div>
                            <div className="text-[11px] nm-muted">
                              {formatCount(c.expectedViewsLow, true)}–{formatCount(c.expectedViewsHigh, true)}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-teal-700 dark:text-teal-300 font-medium">
                            {formatPct(c.expectedEngRate)}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 text-[12px] font-medium ${
                                c.auditRiskLevel === 'Low'
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : c.auditRiskLevel === 'Moderate'
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {c.auditRiskLevel} risk
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right nm-muted">
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 inline" />
                            ) : (
                              <ChevronDown className="w-4 h-4 inline" />
                            )}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr key={`${c.creatorId}-exp`} className="bg-[var(--nm-surface-soft)]/70">
                            <td colSpan={8} className="px-5 py-4">
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-[12.5px]">
                                <div>
                                  <span className="font-semibold nm-heading">1. Why selected: </span>
                                  <span className="nm-body">{c.explainability.whySelected}</span>
                                </div>
                                <div>
                                  <span className="font-semibold nm-heading">2. Why this rupee amount: </span>
                                  <span className="nm-body">{c.explainability.whyThisAmount}</span>
                                </div>
                                <div>
                                  <span className="font-semibold nm-heading">3. Supporting evidence: </span>
                                  <span className="nm-body">{c.explainability.supportingEvidence}</span>
                                </div>
                                <div>
                                  <span className="font-semibold nm-heading">4. Trade-off / sacrifice: </span>
                                  <span className="nm-body">{c.explainability.tradeOffSacrifice}</span>
                                </div>
                                <div>
                                  <span className="font-semibold nm-heading">5. What could prove wrong: </span>
                                  <span className="nm-body">{c.explainability.whatCouldProveWrong}</span>
                                </div>
                                <div>
                                  <span className="font-semibold nm-heading">6. Confidence & 7. Missing info: </span>
                                  <span className="nm-body">
                                    {c.explainability.confidenceStatement} {c.explainability.missingInformation}
                                  </span>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Multi-Agent Reconciliation Table */}
          <section className="nm-card overflow-hidden">
            <div className="px-5 py-4 border-b nm-divider">
              <h2 className="text-[16px] font-semibold nm-heading">
                Multi-Agent Decision Reconciliation
              </h2>
              <p className="text-[12px] nm-muted">
                Shows how Trend Scout, Influencer Intel, and Campaign Auditor resolve disagreements before allocation.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-[var(--nm-surface-soft)] border-b nm-divider nm-muted font-medium">
                    <th className="py-2.5 px-5">Creator</th>
                    <th className="py-2.5 px-3">Trend Scout</th>
                    <th className="py-2.5 px-3">Influencer Intel</th>
                    <th className="py-2.5 px-3">Campaign Auditor</th>
                    <th className="py-2.5 px-3">Decision Engine Resolution</th>
                    <th className="py-2.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y nm-divider">
                  {campaign.reconciliations.map((rec) => (
                    <tr key={rec.creatorId}>
                      <td className="py-2.5 px-5 font-mono font-semibold nm-heading">
                        {rec.creatorId}
                      </td>
                      <td className="py-2.5 px-3 nm-body">{rec.trendSignal}</td>
                      <td className="py-2.5 px-3 nm-body">{rec.intelSignal}</td>
                      <td className="py-2.5 px-3 nm-body">{rec.auditSignal}</td>
                      <td className="py-2.5 px-3 nm-body">{rec.resolution}</td>
                      <td
                        className={`py-2.5 px-5 text-right font-medium whitespace-nowrap ${
                          rec.actionTaken === 'Excluded'
                            ? 'text-rose-700 dark:text-rose-300'
                            : rec.actionTaken === 'Selected'
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {rec.actionTaken}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
