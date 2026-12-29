import { useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { CheckCircle2, Cloud, LogOut } from 'lucide-react';
import { api } from '../lib/api';
import { listUserCampaignIdsFromFirestore } from '../lib/firestoreSync';
import { formatINR } from '../lib/format';
import firebaseConfig from '../../firebase-applet-config.json';
import type { DataProvenance, WorkspaceSettings } from '../shared/types';

interface SettingsPageProps {
  onSettingsChanged: (s: WorkspaceSettings) => void;
  authUser: FirebaseUser | null;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onSyncFirestore: () => void;
  syncingCloud: boolean;
}

export function SettingsPage({
  onSettingsChanged,
  authUser,
  onSignInGoogle,
  onSignOutGoogle,
  onSyncFirestore,
  syncingCloud,
}: SettingsPageProps) {
  const [settings, setSettings] = useState<WorkspaceSettings | null>(null);
  const [provenance, setProvenance] = useState<DataProvenance | null>(null);
  const [stats, setStats] = useState<{
    creators: number;
    historicalPosts: number;
    topicSeries: number;
    campaigns: number;
    revisions: number;
    approvals: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [cloudCampaigns, setCloudCampaigns] = useState<
    Array<{ id: string; title: string; status: string; totalSpend: number; totalBudget: number }>
  >([]);
  const [cloudError, setCloudError] = useState<string | null>(null);

  useEffect(() => {
    void api.getSettings().then((res) => {
      setSettings(res.settings);
      setProvenance(res.provenance);
      setStats(res.datasetStats);
    });
  }, []);

  useEffect(() => {
    if (!authUser || !authUser.emailVerified) {
      setCloudCampaigns([]);
      return;
    }
    setCloudError(null);
    void listUserCampaignIdsFromFirestore()
      .then(setCloudCampaigns)
      .catch((err) => setCloudError(err instanceof Error ? err.message : 'Unable to query Firestore.'));
  }, [authUser, syncingCloud]);

  if (!settings || !provenance || !stats) {
    return <div className="h-96 nm-card animate-pulse" />;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await api.updateSettings({
        workspaceName: settings.workspaceName,
        organization: settings.organization,
        managerName: settings.managerName,
        managerRole: settings.managerRole,
        defaultBudget: settings.defaultBudget,
      });
      setSettings(res.settings);
      onSettingsChanged(res.settings);
      setSavedMsg('Workspace preferences saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-3 border-b nm-divider">
        <h1 className="text-[24px] font-bold tracking-tight nm-heading">
          Settings & Governance
        </h1>
        <p className="text-[13.5px] nm-body mt-1">
          Workspace preferences, Firebase Firestore persistence, model configuration, and data source provenance.
        </p>
      </div>

      {savedMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 dark:text-emerald-300 rounded-lg px-4 py-3 text-[13px] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="nm-card p-6 space-y-4"
        >
          <h2 className="text-[16px] font-semibold nm-heading pb-2 border-b nm-divider">
            Workspace Configuration
          </h2>

          <div>
            <label className="block text-[12.5px] font-medium nm-body mb-1">
              Workspace Name
            </label>
            <input
              type="text"
              value={settings.workspaceName}
              onChange={(e) => setSettings({ ...settings, workspaceName: e.target.value })}
              className="w-full rounded-lg border nm-divider px-3 py-2 text-[13.5px]"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium nm-body mb-1">
              Organization / Brand Group
            </label>
            <input
              type="text"
              value={settings.organization}
              onChange={(e) => setSettings({ ...settings, organization: e.target.value })}
              className="w-full rounded-lg border nm-divider px-3 py-2 text-[13.5px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-medium nm-body mb-1">
                Approving Reviewer Name (optional)
              </label>
              <input
                type="text"
                value={settings.managerName}
                placeholder="Enter your name"
                onChange={(e) => setSettings({ ...settings, managerName: e.target.value })}
                className="w-full rounded-lg border nm-divider px-3 py-2 text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium nm-body mb-1">
                Role Title
              </label>
              <input
                type="text"
                value={settings.managerRole}
                onChange={(e) => setSettings({ ...settings, managerRole: e.target.value })}
                className="w-full rounded-lg border nm-divider px-3 py-2 text-[13.5px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium nm-body mb-1">
              Default Campaign Budget (INR)
            </label>
            <input
              type="number"
              min={50000}
              step={50000}
              value={settings.defaultBudget}
              onChange={(e) =>
                setSettings({ ...settings, defaultBudget: Number(e.target.value) || 1000000 })
              }
              className="w-full rounded-lg border nm-divider px-3 py-2 font-mono tabular-nums text-[13.5px]"
            />
            <div className="text-[11.5px] nm-muted mt-1">
              Currently defaults to {formatINR(settings.defaultBudget)}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg nm-btn-primary text-[13px] font-medium cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>

        <div className="space-y-6">
          {/* Firebase Firestore Cloud Sync Card */}
          <section className="nm-card p-6 space-y-4">
            <div className="pb-2 border-b nm-divider flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold nm-heading">
                Firebase Firestore Persistence
              </h2>
              <span className="font-mono text-[11.5px] nm-muted">
                {firebaseConfig.projectId}
              </span>
            </div>

            {authUser ? (
              <div className="space-y-3">
                <div className="text-[13px] nm-body">
                  Signed in as <span className="font-semibold nm-heading">{authUser.email}</span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    disabled={syncingCloud}
                    onClick={onSyncFirestore}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg nm-btn-primary text-[13px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    <Cloud className="w-4 h-4" />
                    <span>{syncingCloud ? 'Syncing...' : 'Sync Active Plan & Snapshots'}</span>
                  </button>
                  <button
                    onClick={onSignOutGoogle}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border nm-divider nm-body hover:bg-[var(--nm-surface-soft)] text-[13px] font-medium cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>

                {cloudError && (
                  <div className="text-[12px] text-rose-700 dark:text-rose-300 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                    {cloudError}
                  </div>
                )}

                {cloudCampaigns.length > 0 && (
                  <div className="pt-2 border-t nm-divider space-y-1.5">
                    <div className="text-[12px] font-semibold nm-heading">
                      Saved in Firestore ({cloudCampaigns.length})
                    </div>
                    {cloudCampaigns.map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-[12px] nm-body">
                        <span className="truncate pr-2">
                          <span className="font-mono nm-heading">{c.id}</span> · {c.title}
                        </span>
                        <span className="font-mono tabular-nums shrink-0">{c.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[12.5px] nm-body leading-relaxed">
                  No account is signed in. Demo Mode runs locally with synthetic data. Sign in with Google to save campaigns, allocations, audits, revisions, and approval records to your private owner-scoped Firestore collections.
                </p>
                <button
                  onClick={onSignInGoogle}
                  className="px-4 py-2 rounded-lg nm-btn-primary text-[13px] font-medium cursor-pointer"
                >
                  Sign in with Google
                </button>
              </div>
            )}
          </section>

          <section className="nm-card p-6 space-y-3">
            <h2 className="text-[16px] font-semibold nm-heading pb-2 border-b nm-divider">
              AI & Model Runtime
            </h2>
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span className="nm-body">Active Runtime Pipeline</span>
                <span className="font-mono font-medium nm-heading">{settings.activeModelVersionId}</span>
              </div>
              <div className="flex justify-between">
                <span className="nm-body">ML Validation Status</span>
                <span className="font-mono font-semibold text-amber-800 dark:text-amber-300">DEMO / NOT VALIDATED</span>
              </div>
              <div className="flex justify-between">
                <span className="nm-body">Python ML Workspace</span>
                <span className="font-mono nm-heading">ml/ (Random Forest)</span>
              </div>
              <div className="flex justify-between">
                <span className="nm-body">Language Reasoning Mode</span>
                <span className="font-medium nm-heading">
                  {settings.aiIntegrationStatus === 'gemini_configured'
                    ? 'Server-Managed Gemini API'
                    : 'Demo Deterministic Fallback'}
                </span>
              </div>
            </div>
          </section>

          <section className="nm-card p-6 space-y-3">
            <h2 className="text-[16px] font-semibold nm-heading pb-2 border-b nm-divider">
              Data Source Provenance
            </h2>
            <div className="text-[13px] font-medium nm-heading">{provenance.sourceLabel}</div>
            <p className="text-[12.5px] nm-body leading-relaxed">{provenance.note}</p>
            <div className="grid grid-cols-3 gap-3 pt-2 border-t nm-divider font-mono tabular-nums text-[12px]">
              <div>
                <div className="nm-muted font-sans">Creators</div>
                <div className="font-semibold nm-heading">{stats.creators}</div>
              </div>
              <div>
                <div className="nm-muted font-sans">Historical Posts</div>
                <div className="font-semibold nm-heading">{stats.historicalPosts}</div>
              </div>
              <div>
                <div className="nm-muted font-sans">Topic Series</div>
                <div className="font-semibold nm-heading">{stats.topicSeries}</div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
