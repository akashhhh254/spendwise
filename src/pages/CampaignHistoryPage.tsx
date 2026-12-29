import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Cloud, FileText, ShieldAlert } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { formatCount, formatINR, formatTimeAgo } from '../lib/format';
import { listUserCampaignIdsFromFirestore } from '../lib/firestoreSync';
import type { CampaignRecord } from '../shared/types';
import type { PageId } from '../components/Shell';

interface CampaignHistoryPageProps {
  campaigns: CampaignRecord[];
  authUser: FirebaseUser | null;
  onSelectCampaign: (campaignId: string) => void;
  onNavigate: (page: PageId) => void;
}

export function CampaignHistoryPage({
  campaigns,
  authUser,
  onSelectCampaign,
  onNavigate,
}: CampaignHistoryPageProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | 'Draft' | 'In Review' | 'Approved'>('All');
  const [cloudCampaigns, setCloudCampaigns] = useState<
    Array<{ id: string; title: string; status: string; totalSpend: number; totalBudget: number }>
  >([]);
  const [cloudError, setCloudError] = useState<string | null>(null);

  useEffect(() => {
    if (!authUser) {
      setCloudCampaigns([]);
      return;
    }
    let mounted = true;
    listUserCampaignIdsFromFirestore()
      .then((rows) => {
        if (mounted) setCloudCampaigns(rows);
      })
      .catch((err: unknown) => {
        if (mounted) setCloudError(err instanceof Error ? err.message : 'Could not load cloud history.');
      });
    return () => {
      mounted = false;
    };
  }, [authUser]);

  const filtered = campaigns.filter((c) =>
    statusFilter === 'All' ? true : c.status === statusFilter
  );

  return (
    <div className="space-y-6 nm-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b nm-divider pb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight nm-heading">Campaign History</h1>
          <p className="text-[13.5px] nm-body mt-1">
            Review past plans, revision counts, approvals, and Firestore cloud snapshots.
          </p>
        </div>
        <button onClick={() => onNavigate('create')} className="nm-btn-primary self-start md:self-auto">
          <span>New Campaign</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Status Filter */}
      <div className="flex flex-wrap items-center gap-2.5">
        {(['All', 'Draft', 'In Review', 'Approved'] as const).map((status) => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            className={`nm-btn text-[12.5px] ${statusFilter === status ? 'nm-btn-active' : ''}`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Local / Active Workspace Campaigns */}
      <section className="nm-card overflow-hidden">
        <div className="px-6 py-4 border-b nm-divider flex items-center justify-between">
          <h2 className="text-[16px] font-semibold nm-heading">
            Workspace Campaigns ({filtered.length})
          </h2>
          <span className="text-[12px] nm-muted">Demo Mode & Session State</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b nm-divider text-[12px] nm-muted">
                <th className="py-3 px-6">Campaign</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Budget</th>
                <th className="py-3 px-3 text-right">Pred. Views</th>
                <th className="py-3 px-3 text-right">Revisions</th>
                <th className="py-3 px-3 text-right">Updated</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y nm-divider text-[13px]">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--nm-surface-soft)]/50 transition-colors">
                  <td className="py-3.5 px-6">
                    <div className="font-semibold nm-heading">{c.title}</div>
                    <div className="text-[11.5px] nm-muted font-mono">
                      {c.id} · {c.selectedCreators.length} creators
                    </div>
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium ${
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
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums nm-heading">
                    {formatINR(c.totalBudget, true)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums nm-heading">
                    {formatCount(c.expectedViewsAdjusted, true)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums nm-muted">
                    {c.revisions.length}
                  </td>
                  <td className="py-3.5 px-3 text-right text-[12px] nm-muted whitespace-nowrap">
                    {formatTimeAgo(c.updatedAt)}
                  </td>
                  <td className="py-3.5 px-6 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => {
                          onSelectCampaign(c.id);
                          onNavigate('studio');
                        }}
                        className="nm-btn text-[12px] px-3 py-1.5"
                      >
                        Open
                      </button>
                      <button
                        onClick={() => {
                          onSelectCampaign(c.id);
                          onNavigate('reports');
                        }}
                        className="nm-btn text-[12px] px-3 py-1.5"
                        aria-label={`Export report for ${c.title}`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Firestore Cloud History */}
      <section className="nm-card p-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-4 h-4 nm-accent-text" />
            <h2 className="text-[16px] font-semibold nm-heading">Firestore Cloud Snapshots</h2>
          </div>
          <span className="text-[12px] nm-muted">
            {authUser ? `Signed in as ${authUser.email}` : 'Sign in required'}
          </span>
        </div>

        {cloudError && (
          <div className="text-[12.5px] text-rose-700 dark:text-rose-300">{cloudError}</div>
        )}

        {!authUser ? (
          <p className="text-[13px] nm-body">
            Sign in with Google to view campaigns synced to your private Firestore database.
          </p>
        ) : cloudCampaigns.length === 0 ? (
          <p className="text-[13px] nm-body">
            No campaigns synced to Firestore yet. Use “Save Plan to Firestore” from the top menu or
            Settings.
          </p>
        ) : (
          <div className="divide-y nm-divider">
            {cloudCampaigns.map((row, idx) => (
              <div key={String(row.id ?? idx)} className="py-3 flex items-center justify-between gap-4 text-[13px]">
                <div>
                  <div className="font-semibold nm-heading">
                    {String(row.title ?? row.id ?? 'Campaign')}
                  </div>
                  <div className="font-mono text-[11.5px] nm-muted">
                    {String(row.id ?? '')} · {String(row.status ?? 'Draft')}
                  </div>
                </div>
                <div className="font-mono tabular-nums nm-body">
                  {formatINR(Number(row.totalBudget ?? 0), true)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
