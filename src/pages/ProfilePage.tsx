import { Cloud, LogOut, ShieldCheck, User } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';

interface ProfilePageProps {
  authUser: FirebaseUser | null;
  workspaceName: string;
  organization: string;
  managerRole: string;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onSyncFirestore: () => void;
  syncingCloud: boolean;
}

export function ProfilePage({
  authUser,
  workspaceName,
  organization,
  managerRole,
  onSignInGoogle,
  onSignOutGoogle,
  onSyncFirestore,
  syncingCloud,
}: ProfilePageProps) {
  return (
    <div className="max-w-3xl mx-auto space-y-6 nm-fade-in">
      <div className="border-b nm-divider pb-4">
        <h1 className="text-[24px] font-bold tracking-tight nm-heading">User Profile</h1>
        <p className="text-[13.5px] nm-body mt-1">
          Manage your real Google Sign-In session and Firestore workspace connection.
        </p>
      </div>

      <section className="nm-card p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          {authUser?.photoURL ? (
            <img
              src={authUser.photoURL}
              alt={authUser.displayName || 'Google user avatar'}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover nm-card-sm shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl nm-icon-blue flex items-center justify-center shrink-0">
              <User className="w-7 h-7" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] font-bold nm-heading truncate">
              {authUser?.displayName || 'Not signed in'}
            </h2>
            <p className="text-[13.5px] nm-body truncate">
              {authUser?.email || 'Local Demo Mode · No fake account created'}
            </p>
            <div className="text-[12px] nm-muted mt-1">
              {authUser
                ? `Email verification: ${authUser.emailVerified ? 'Verified' : 'Unverified'}`
                : 'Sign in with Google to save private campaign snapshots to Firestore.'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="nm-inset-sm p-4">
            <div className="text-[11.5px] nm-muted">Workspace</div>
            <div className="font-semibold nm-heading mt-1 truncate">{workspaceName}</div>
          </div>
          <div className="nm-inset-sm p-4">
            <div className="text-[11.5px] nm-muted">Organization</div>
            <div className="font-semibold nm-heading mt-1 truncate">{organization || 'Not set'}</div>
          </div>
          <div className="nm-inset-sm p-4">
            <div className="text-[11.5px] nm-muted">Role</div>
            <div className="font-semibold nm-heading mt-1 truncate">{managerRole}</div>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          {authUser ? (
            <>
              <button
                onClick={onSyncFirestore}
                disabled={syncingCloud}
                className="nm-btn-primary"
              >
                <Cloud className="w-4 h-4" />
                <span>{syncingCloud ? 'Syncing Firestore...' : 'Save Plan to Firestore'}</span>
              </button>
              <button onClick={onSignOutGoogle} className="nm-btn">
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <button onClick={onSignInGoogle} className="nm-btn-primary">
              Sign in with Google
            </button>
          )}
        </div>

        <div className="pt-4 border-t nm-divider flex items-start gap-2.5 text-[12.5px] nm-muted">
          <ShieldCheck className="w-4 h-4 nm-accent-text shrink-0 mt-0.5" />
          <span>
            SpendWise AI does not generate mock accounts or store API keys in the browser. All
            Gemini calls execute strictly on the server.
          </span>
        </div>
      </section>
    </div>
  );
}
