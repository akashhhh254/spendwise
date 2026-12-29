import { useCallback, useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { AppShell, type PageId } from './components/Shell';
import { api, type CreatorBundleItem } from './lib/api';
import {
  signInWithGooglePopup,
  signOutFirebase,
  subscribeAuth,
  testConnection,
} from './lib/firebase';
import {
  saveCampaignToFirestore,
  saveSnapshotsToFirestore,
  saveWorkspaceToFirestore,
} from './lib/firestoreSync';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { OverviewPage } from './pages/OverviewPage';
import { CreateCampaignPage } from './pages/CreateCampaignPage';
import { CampaignStudioPage } from './pages/CampaignStudioPage';
import { CreatorDiscoveryPage } from './pages/CreatorDiscoveryPage';
import { CreatorIntelligencePage } from './pages/CreatorIntelligencePage';
import { TrendScoutPage } from './pages/TrendScoutPage';
import { CampaignAuditorPage } from './pages/CampaignAuditorPage';
import { BudgetOptimizerPage } from './pages/BudgetOptimizerPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { ReportsPage } from './pages/ReportsPage';
import { CampaignHistoryPage } from './pages/CampaignHistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';
import type {
  AuditResult,
  CampaignRecord,
  CreatorRecord,
  DataProvenance,
  ModelEvaluationRecord,
  ModelVersionRecord,
  OverviewPayload,
  TrendForecast,
  WorkspaceSettings,
} from './shared/types';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('landing');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('spendwise-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [creatorItems, setCreatorItems] = useState<CreatorBundleItem[]>([]);
  const [trends, setTrends] = useState<TrendForecast[]>([]);
  const [audits, setAudits] = useState<Array<{ audit: AuditResult; creator: CreatorRecord }>>([]);
  const [activeModelVersion, setActiveModelVersion] = useState<ModelVersionRecord | null>(null);
  const [evaluation, setEvaluation] = useState<ModelEvaluationRecord | null>(null);
  const [provenance, setProvenance] = useState<DataProvenance | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [settings, setSettings] = useState<WorkspaceSettings | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('spendwise-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    void testConnection();
    const unsub = subscribeAuth((user) => setAuthUser(user));
    return unsub;
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [ov, cmps, crs, trd, aud, mdl, st] = await Promise.all([
        api.getOverview(),
        api.getCampaigns(),
        api.getCreators(),
        api.getTrends(),
        api.getAudits(),
        api.getModelPerformance(),
        api.getSettings(),
      ]);
      setOverview(ov);
      setCampaigns(cmps.campaigns);
      setSelectedCampaignId((prev) => prev ?? cmps.campaigns[0]?.id ?? null);
      setCreatorItems(crs.creators);
      setTrends(trd.trends);
      setAudits(aud.audits);
      setActiveModelVersion(mdl.activeVersion);
      setEvaluation(mdl.evaluation);
      setProvenance(mdl.provenance);
      setGeminiConfigured(mdl.geminiConfigured);
      setSettings(st.settings);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach SpendWise AI backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCampaignUpdated = useCallback((updated: CampaignRecord) => {
    setCampaigns((prev) => {
      const exists = prev.some((c) => c.id === updated.id);
      return exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...prev];
    });
    setSelectedCampaignId(updated.id);
    void api.getOverview().then(setOverview).catch(() => {});
  }, []);

  const handleModelUpdated = useCallback(
    (version: ModelVersionRecord, ev: ModelEvaluationRecord) => {
      setActiveModelVersion(version);
      setEvaluation(ev);
      void api.getOverview().then(setOverview).catch(() => {});
      void api.getCreators().then((r) => setCreatorItems(r.creators)).catch(() => {});
    },
    []
  );

  const activeCampaign =
    campaigns.find((c) => c.id === selectedCampaignId) ?? campaigns[0] ?? null;

  const handleSignInGoogle = useCallback(async () => {
    setErrorMsg(null);
    try {
      await signInWithGooglePopup();
      setToastMsg('Signed in with Google. You can now sync campaigns and snapshots to Firestore.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    await signOutFirebase();
    setToastMsg('Signed out.');
  }, []);

  const handleSyncFirestore = useCallback(async () => {
    if (!authUser || !activeCampaign) {
      setErrorMsg('Sign in with Google first to save records to Firestore.');
      return;
    }
    setSyncingCloud(true);
    setErrorMsg(null);
    setToastMsg(null);
    try {
      if (settings) {
        await saveWorkspaceToFirestore(settings);
      }
      await saveCampaignToFirestore(activeCampaign, audits);
      const snapRes = await saveSnapshotsToFirestore(
        creatorItems.map(({ creator, prediction }) => ({ creator, prediction })),
        trends
      );
      setToastMsg(
        `Synced ${activeCampaign.id} (${activeCampaign.selectedCreators.length} allocations, ${snapRes.creatorsSaved} creator forecasts, ${snapRes.trendsSaved} trends) to Firestore.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Firestore sync failed.');
    } finally {
      setSyncingCloud(false);
    }
  }, [authUser, activeCampaign, settings, audits, creatorItems, trends]);

  if (activePage === 'landing') {
    return (
      <LandingPage
        data={overview}
        darkMode={darkMode}
        onNavigate={(page) => setActivePage(page)}
        onOpenAuth={() => setActivePage('auth')}
      />
    );
  }

  if (activePage === 'auth') {
    return (
      <AuthPage
        authUser={authUser}
        onSignInGoogle={() => void handleSignInGoogle()}
        onSignOutGoogle={() => void handleSignOutGoogle()}
        onContinueDemo={() => setActivePage('overview')}
        onBackLanding={() => setActivePage('landing')}
      />
    );
  }

  return (
    <AppShell
      activePage={activePage}
      onNavigate={setActivePage}
      onSelectCampaign={(id) => setSelectedCampaignId(id)}
      workspaceName={settings?.workspaceName ?? 'SunShield India Workspace'}
      managerName={settings?.managerName ?? ''}
      flaggedCount={overview?.summary.flaggedForReview ?? 0}
      recentRevisions={overview?.recentRevisions ?? []}
      campaigns={campaigns}
      creators={creatorItems}
      isDemoMode={overview?.summary.isDemoMode ?? true}
      darkMode={darkMode}
      onToggleTheme={() => setDarkMode((prev) => !prev)}
      authUser={authUser}
      onSignInGoogle={() => void handleSignInGoogle()}
      onSignOutGoogle={() => void handleSignOutGoogle()}
      onSyncFirestore={() => void handleSyncFirestore()}
      syncingCloud={syncingCloud}
    >
      {toastMsg && (
        <div className="mb-5 nm-inset-sm px-4 py-3 text-[13px] text-teal-800 dark:text-teal-300 flex items-center justify-between gap-4">
          <span>{toastMsg}</span>
          <button
            onClick={() => setToastMsg(null)}
            className="underline font-medium cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="mb-5 nm-inset-sm px-4 py-3 text-[13px] text-rose-800 dark:text-rose-300 flex items-center justify-between gap-4">
          <span className="break-words">{errorMsg}</span>
          <button
            onClick={() => setErrorMsg(null)}
            className="underline font-medium cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {activePage === 'overview' && (
        <OverviewPage
          data={overview}
          loading={loading}
          darkMode={darkMode}
          onNavigate={setActivePage}
          onSelectCampaign={(id) => setSelectedCampaignId(id)}
        />
      )}

      {activePage === 'create' && (
        <CreateCampaignPage
          onCreated={(created) => {
            handleCampaignUpdated(created);
            setToastMsg(`Created ${created.id}: ${created.title}`);
            setActivePage('studio');
          }}
          onCancel={() => setActivePage('studio')}
        />
      )}

      {activePage === 'studio' && (
        <CampaignStudioPage
          campaigns={campaigns}
          activeCampaign={activeCampaign}
          onSelectCampaign={(id) => setSelectedCampaignId(id)}
          onCampaignUpdated={handleCampaignUpdated}
        />
      )}

      {activePage === 'discovery' && (
        <CreatorDiscoveryPage
          items={creatorItems}
          loading={loading}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'creators' && (
        <CreatorIntelligencePage
          items={creatorItems}
          loading={loading}
          modelVersionId={activeModelVersion?.id ?? 'sw-gbdt-v1.2'}
        />
      )}

      {activePage === 'trends' && <TrendScoutPage trends={trends} loading={loading} />}

      {activePage === 'auditor' && <CampaignAuditorPage items={audits} loading={loading} />}

      {activePage === 'optimizer' && (
        <BudgetOptimizerPage
          campaign={activeCampaign}
          onCampaignUpdated={handleCampaignUpdated}
        />
      )}

      {activePage === 'models' && (
        <ModelPerformancePage
          activeVersion={activeModelVersion}
          evaluation={evaluation}
          geminiConfigured={geminiConfigured}
          onUpdated={handleModelUpdated}
        />
      )}

      {activePage === 'reports' && (
        <ReportsPage
          campaign={activeCampaign}
          evaluation={evaluation}
          provenance={provenance}
        />
      )}

      {activePage === 'history' && (
        <CampaignHistoryPage
          campaigns={campaigns}
          authUser={authUser}
          onSelectCampaign={(id) => setSelectedCampaignId(id)}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'settings' && (
        <SettingsPage
          onSettingsChanged={(s) => setSettings(s)}
          authUser={authUser}
          onSignInGoogle={() => void handleSignInGoogle()}
          onSignOutGoogle={() => void handleSignOutGoogle()}
          onSyncFirestore={() => void handleSyncFirestore()}
          syncingCloud={syncingCloud}
        />
      )}

      {activePage === 'profile' && (
        <ProfilePage
          authUser={authUser}
          workspaceName={settings?.workspaceName ?? 'SunShield India Workspace'}
          organization={settings?.organization ?? ''}
          managerRole={settings?.managerRole ?? 'Brand Manager'}
          onSignInGoogle={() => void handleSignInGoogle()}
          onSignOutGoogle={() => void handleSignOutGoogle()}
          onSyncFirestore={() => void handleSyncFirestore()}
          syncingCloud={syncingCloud}
        />
      )}
    </AppShell>
  );
}
