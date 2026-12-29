import { useMemo, useState, type ReactNode } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Activity,
  BarChart3,
  Bell,
  Cloud,
  Compass,
  FileText,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sun,
  TrendingUp,
  User,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { formatTimeAgo } from '../lib/format';
import type { CampaignRecord, CampaignRevision } from '../shared/types';
import type { CreatorBundleItem } from '../lib/api';

export type PageId =
  | 'landing'
  | 'auth'
  | 'overview'
  | 'create'
  | 'studio'
  | 'discovery'
  | 'creators'
  | 'trends'
  | 'auditor'
  | 'optimizer'
  | 'models'
  | 'reports'
  | 'history'
  | 'settings'
  | 'profile';

export const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'create', label: 'Create Campaign', icon: PlusCircle },
  { id: 'studio', label: 'Campaign Planner', icon: Wand2 },
  { id: 'discovery', label: 'Creator Discovery', icon: Compass },
  { id: 'trends', label: 'Trend Scout', icon: TrendingUp },
  { id: 'creators', label: 'Influencer Intel', icon: Users },
  { id: 'auditor', label: 'Campaign Auditor', icon: ShieldCheck },
  { id: 'optimizer', label: 'Budget Optimizer', icon: Sliders },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'history', label: 'Campaign History', icon: History },
  { id: 'models', label: 'Model Evaluation', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface AppShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onSelectCampaign: (id: string) => void;
  workspaceName: string;
  managerName: string;
  flaggedCount: number;
  recentRevisions: CampaignRevision[];
  campaigns: CampaignRecord[];
  creators: CreatorBundleItem[];
  isDemoMode: boolean;
  darkMode: boolean;
  onToggleTheme: () => void;
  authUser: FirebaseUser | null;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onSyncFirestore: () => void;
  syncingCloud: boolean;
  children: ReactNode;
}

export function BrandMark() {
  return (
    <div className="w-8 h-8 rounded-xl nm-icon-blue flex items-center justify-center shrink-0">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4 17L9.5 11.5L13.5 15L20 7"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="7" r="2" fill="var(--nm-accent)" />
      </svg>
    </div>
  );
}

export function AppShell({
  activePage,
  onNavigate,
  onSelectCampaign,
  workspaceName,
  managerName,
  flaggedCount,
  recentRevisions,
  campaigns,
  creators,
  isDemoMode,
  darkMode,
  onToggleTheme,
  authUser,
  onSignInGoogle,
  onSignOutGoogle,
  onSyncFirestore,
  syncingCloud,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const activeNavLabel =
    activePage === 'profile'
      ? 'User Profile'
      : NAV_ITEMS.find((n) => n.id === activePage)?.label ?? 'Overview';

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { pages: [], campaigns: [], creators: [] };
    return {
      pages: NAV_ITEMS.filter((n) => n.label.toLowerCase().includes(q)).slice(0, 4),
      campaigns: campaigns
        .filter((c) => c.title.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
        .slice(0, 3),
      creators: creators
        .filter(
          (i) =>
            i.creator.id.toLowerCase().includes(q) ||
            i.creator.primaryCategory.toLowerCase().includes(q) ||
            i.creator.region.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [searchQuery, campaigns, creators]);

  const hasSearchHits =
    searchResults.pages.length > 0 ||
    searchResults.campaigns.length > 0 ||
    searchResults.creators.length > 0;

  const handleSelectNav = (id: PageId) => {
    onNavigate(id);
    setMobileOpen(false);
    setSearchQuery('');
    setSearchFocused(false);
  };

  return (
    <div className="min-h-screen flex nm-canvas">
      {/* Neumorphic Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col w-[248px] shrink-0 border-r nm-divider sticky top-0 h-screen px-4 py-5 nm-canvas">
        <button
          onClick={() => handleSelectNav('landing')}
          className="flex items-center gap-2.5 px-2 pb-5 border-b nm-divider cursor-pointer text-left"
          title="Back to Landing Page"
        >
          <BrandMark />
          <span className="font-display font-bold text-[17px] tracking-tight nm-heading whitespace-nowrap">
            SpendWise AI
          </span>
        </button>

        <nav className="flex-1 overflow-y-auto py-4 space-y-1.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-[13px] font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'nm-inset-sm nm-accent-text font-semibold'
                    : 'nm-body hover:text-[var(--nm-accent-text)]'
                }`}
              >
                <Icon className="w-[16px] h-[16px] shrink-0" strokeWidth={active ? 2.2 : 1.75} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="nm-inset-sm p-3.5 space-y-1 text-[11.5px]">
          <div className="font-semibold nm-heading truncate">{workspaceName}</div>
          <div className="nm-muted">
            {isDemoMode ? 'DEMO MODE · Synthetic data' : 'Live data connected'}
          </div>
          <div className="font-mono text-[10.5px] nm-accent-text">
            ML: DEMO / NOT VALIDATED
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[272px] max-w-[84vw] nm-canvas h-full flex flex-col px-4 py-5 z-10 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b nm-divider">
              <button
                onClick={() => handleSelectNav('landing')}
                className="flex items-center gap-2.5 cursor-pointer"
              >
                <BrandMark />
                <span className="font-display font-bold text-[16px] nm-heading">SpendWise AI</span>
              </button>
              <button
                onClick={() => setMobileOpen(false)}
                className="nm-btn p-2"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-4 space-y-1.5" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-[13.5px] font-medium cursor-pointer ${
                      active ? 'nm-inset-sm nm-accent-text font-semibold' : 'nm-body'
                    }`}
                  >
                    <Icon className="w-[17px] h-[17px] shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print h-16 nm-canvas border-b nm-divider sticky top-0 z-30 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden nm-btn p-2"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <button
                onClick={() => handleSelectNav('landing')}
                className="hidden sm:inline lg:hidden font-display font-bold nm-heading whitespace-nowrap cursor-pointer"
              >
                SpendWise AI
              </button>
              <span className="hidden sm:inline lg:hidden nm-muted">/</span>
              <span className="font-display font-semibold text-[15px] nm-heading truncate">
                {activeNavLabel}
              </span>
            </div>
          </div>

          {/* Search */}
          <div className="hidden md:block relative flex-1 max-w-sm">
            <Search className="w-4 h-4 nm-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search creators, campaigns, pages..."
              aria-label="Global search"
              className="nm-input pl-10 py-2 text-[13px] rounded-full"
            />
            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-11 nm-card p-3 z-50 space-y-2 text-[12.5px]">
                {!hasSearchHits ? (
                  <div className="px-2 py-2 nm-muted">No matches for “{searchQuery}”.</div>
                ) : (
                  <>
                    {searchResults.pages.map((p) => (
                      <button
                        key={p.id}
                        onMouseDown={() => handleSelectNav(p.id)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--nm-surface-soft)] nm-heading cursor-pointer"
                      >
                        Page · {p.label}
                      </button>
                    ))}
                    {searchResults.campaigns.map((c) => (
                      <button
                        key={c.id}
                        onMouseDown={() => {
                          onSelectCampaign(c.id);
                          handleSelectNav('studio');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--nm-surface-soft)] nm-body cursor-pointer truncate"
                      >
                        Campaign · {c.title}
                      </button>
                    ))}
                    {searchResults.creators.map(({ creator }) => (
                      <button
                        key={creator.id}
                        onMouseDown={() => handleSelectNav('discovery')}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--nm-surface-soft)] nm-body cursor-pointer"
                      >
                        Creator · {creator.id} ({creator.primaryCategory})
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Action Controls */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              onClick={onToggleTheme}
              className="nm-btn p-2.5"
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Light mode' : 'Dark mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                setHelpOpen(true);
                setNotifOpen(false);
                setProfileOpen(false);
              }}
              className="nm-btn p-2.5"
              aria-label="Help and guide"
              title="Help"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              className="nm-btn p-2.5 relative"
              aria-label={`Notifications (${flaggedCount} flagged profiles)`}
            >
              <Bell className="w-4 h-4" />
              {flaggedCount > 0 && (
                <span className="sr-only">{flaggedCount} items need review</span>
              )}
            </button>

            <button
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="nm-btn px-2.5 py-1.5 gap-2"
              aria-label="User profile menu"
            >
              <div className="w-6 h-6 rounded-full nm-icon-pink flex items-center justify-center shrink-0">
                <User className="w-3.5 h-3.5" />
              </div>
              <span className="hidden xl:inline text-[12.5px] font-medium max-w-[120px] truncate">
                {authUser?.displayName || managerName || 'Profile'}
              </span>
            </button>

            {/* Notifications Popover */}
            {notifOpen && (
              <div className="absolute right-0 top-13 w-80 max-w-[90vw] nm-card p-4 z-40">
                <div className="flex items-center justify-between pb-2.5 border-b nm-divider">
                  <span className="font-display font-semibold text-[13.5px] nm-heading">
                    Workspace Updates
                  </span>
                  <button
                    onClick={() => setNotifOpen(false)}
                    className="text-[12px] nm-muted hover:text-[var(--nm-accent-text)] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="divide-y nm-divider mt-1 max-h-72 overflow-y-auto">
                  <button
                    onClick={() => {
                      setNotifOpen(false);
                      onNavigate('auditor');
                    }}
                    className="w-full text-left py-2.5 hover:opacity-85 cursor-pointer"
                  >
                    <div className="text-[12.5px] font-semibold nm-heading">
                      {flaggedCount} creator profile{flaggedCount === 1 ? '' : 's'} flagged for verification
                    </div>
                    <div className="text-[11.5px] nm-muted mt-0.5">
                      Review Campaign Auditor findings before approval.
                    </div>
                  </button>
                  {recentRevisions.slice(0, 4).map((rev) => (
                    <button
                      key={rev.id}
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate('studio');
                      }}
                      className="w-full text-left py-2.5 hover:opacity-85 cursor-pointer"
                    >
                      <div className="text-[12.5px] font-medium nm-heading truncate">
                        {rev.interpretedAction}
                      </div>
                      <div className="text-[11.5px] nm-muted mt-0.5 flex items-center gap-1.5">
                        <Activity className="w-3 h-3" />
                        <span>{formatTimeAgo(rev.createdAt)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Profile Popover */}
            {profileOpen && (
              <div className="absolute right-0 top-13 w-64 nm-card p-3.5 z-40 space-y-2">
                <div className="px-2 pb-2 border-b nm-divider">
                  <div className="font-display font-semibold text-[13.5px] nm-heading truncate">
                    {authUser?.displayName || managerName || 'Guest Session'}
                  </div>
                  <div className="text-[12px] nm-muted truncate">
                    {authUser?.email || 'Local Demo Mode'}
                  </div>
                </div>

                {authUser ? (
                  <div className="space-y-1">
                    <button
                      disabled={syncingCloud}
                      onClick={() => {
                        setProfileOpen(false);
                        onSyncFirestore();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-[13px] nm-body hover:bg-[var(--nm-surface-soft)] cursor-pointer disabled:opacity-50"
                    >
                      <Cloud className="w-4 h-4 nm-accent-text" />
                      <span>{syncingCloud ? 'Syncing Firestore...' : 'Save Plan to Firestore'}</span>
                    </button>
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        onSignOutGoogle();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-[13px] text-rose-700 dark:text-rose-300 hover:bg-[var(--nm-surface-soft)] cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate('auth');
                    }}
                    className="nm-btn-primary w-full text-[12.5px]"
                  >
                    Sign in with Google
                  </button>
                )}

                <div className="pt-1 border-t nm-divider space-y-0.5 text-[13px]">
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate('profile');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-xl nm-body hover:bg-[var(--nm-surface-soft)] cursor-pointer"
                  >
                    User Profile
                  </button>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate('settings');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-xl nm-body hover:bg-[var(--nm-surface-soft)] cursor-pointer"
                  >
                    Settings
                  </button>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate('landing');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-xl nm-body hover:bg-[var(--nm-surface-soft)] cursor-pointer"
                  >
                    View Landing Page
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Honest Demo Mode Disclosure */}
        {isDemoMode && (
          <div className="no-print border-b nm-divider px-4 sm:px-6 lg:px-8 py-2 text-[12px] nm-body flex flex-wrap items-center justify-between gap-2 bg-[var(--nm-surface-soft)]/70">
            <div>
              <span className="font-semibold nm-heading">DEMO MODE:</span> Synthetic creator records & simulated INR fees. ML validation status:{' '}
              <span className="font-mono font-semibold nm-accent-text">DEMO / NOT VALIDATED</span> on real-world data.
            </div>
            <button
              onClick={() => onNavigate('models')}
              className="font-semibold nm-accent-text hover:underline whitespace-nowrap cursor-pointer"
            >
              Inspect Model Evaluation
            </button>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Help Modal */}
      {helpOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="nm-card max-w-lg w-full p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between border-b nm-divider pb-3">
              <h2 className="text-[18px] font-bold nm-heading">SpendWise AI Guide</h2>
              <button
                onClick={() => setHelpOpen(false)}
                className="nm-btn p-1.5"
                aria-label="Close help"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-[13.5px] nm-body leading-relaxed">
              <p>
                <strong>1. Create or Modify a Campaign:</strong> Start in Create Campaign or the
                Campaign Planner. Try instructions like “Increase budget to ₹12 lakh” or
                “Prioritize emerging creators” to recalculate allocations live.
              </p>
              <p>
                <strong>2. Three Specialist Agents:</strong> Trend Scout forecasts topic growth,
                Influencer Intel predicts views with 80% intervals, and Campaign Auditor surfaces
                statistical anomalies for human review.
              </p>
              <p>
                <strong>3. Cloud Sync & Privacy:</strong> Sign in with Google to save plans to
                your personal Firebase Firestore workspace. Creator records are anonymized and
                API keys stay strictly server-side.
              </p>
            </div>
            <div className="pt-2 flex justify-end gap-3">
              <button
                onClick={() => {
                  setHelpOpen(false);
                  onNavigate('studio');
                }}
                className="nm-btn-primary"
              >
                Open Campaign Planner
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
