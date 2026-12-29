import { ArrowRight, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';

interface AuthPageProps {
  authUser: FirebaseUser | null;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onContinueDemo: () => void;
  onBackLanding: () => void;
}

export function AuthPage({
  authUser,
  onSignInGoogle,
  onSignOutGoogle,
  onContinueDemo,
  onBackLanding,
}: AuthPageProps) {
  return (
    <div className="min-h-screen nm-canvas flex flex-col justify-center px-5 py-12 nm-fade-in">
      <div className="max-w-lg w-full mx-auto nm-card p-8 sm:p-10 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <button
            onClick={onBackLanding}
            className="font-display font-bold text-[19px] nm-heading cursor-pointer"
          >
            SpendWise AI
          </button>
          <span className="text-[12px] nm-muted">Authentication</span>
        </div>

        <div>
          <h1 className="text-[26px] font-bold tracking-tight nm-heading">
            {authUser ? 'You are signed in' : 'Sign in to sync campaigns'}
          </h1>
          <p className="text-[14px] nm-body mt-2 leading-relaxed">
            {authUser
              ? 'Your verified Google account is connected to Firebase Firestore for owner-scoped campaign persistence.'
              : 'Use your real Google account for cloud persistence in Firebase Firestore, or continue locally in Demo Mode without creating any account.'}
          </p>
        </div>

        {authUser ? (
          <div className="nm-inset p-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full nm-icon-blue flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold nm-heading truncate">
                  {authUser.displayName || 'Google Account'}
                </div>
                <div className="text-[12.5px] nm-muted truncate">{authUser.email}</div>
              </div>
            </div>
            <div className="pt-3 border-t nm-divider flex flex-wrap gap-3">
              <button onClick={onContinueDemo} className="nm-btn-primary">
                <span>Open Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button onClick={onSignOutGoogle} className="nm-btn">
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              onClick={onSignInGoogle}
              className="nm-btn-primary w-full py-3 text-[14px]"
            >
              <span>Continue with Google</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onContinueDemo}
              className="nm-btn w-full py-3 text-[14px]"
            >
              Continue in Local Demo Mode
            </button>
          </div>
        )}

        <div className="pt-4 border-t nm-divider space-y-2.5 text-[12.5px] nm-muted">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 nm-accent-text shrink-0 mt-0.5" />
            <span>
              Zero fake accounts or placeholder credentials. Firebase Authentication verifies
              real Google Sign-In sessions.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 nm-accent-text shrink-0 mt-0.5" />
            <span>
              Firestore security rules restrict campaign reads and writes strictly to the
              signed-in owner.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
