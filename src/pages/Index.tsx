import { AppProvider, useApp } from '@/context/AppContext';
import { useAuth } from '@/hooks/useAuth';
import { useAppAccess } from '@/hooks/useAppAccess';
import { AccessLocked } from '@/components/paywall/AccessLocked';
import { usePageTransition } from '@/hooks/usePageTransition';
import { useEffect, useRef, useState } from 'react';
import { OnboardingWelcome } from '@/components/onboarding/OnboardingWelcome';
import { OnboardingHow } from '@/components/onboarding/OnboardingHow';
import { OnboardingCommitment } from '@/components/onboarding/OnboardingCommitment';
import { MindDumpInput } from '@/components/mind-dump/MindDumpInput';
import { MindDumpSort } from '@/components/mind-dump/MindDumpSort';
import { TimeMatrix } from '@/components/time-matrix/TimeMatrix';
import { ClarityCheck } from '@/components/onboarding/ClarityCheck';
import { TimeMatrixIntro } from '@/components/time-matrix/TimeMatrixIntro';
import { AuthPage } from '@/components/auth/AuthPage';
import { ResetPasswordPage } from '@/components/auth/ResetPasswordPage';
import type { AppStep } from '@/types';
import { EmailTipsConsent } from '@/components/email/EmailTipsConsent';
import { Paywall } from '@/components/paywall/Paywall';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { BottomNav } from '@/components/layout/BottomNav';
import { PurposeIntro } from '@/components/alignment/purpose/PurposeIntro';
import { PurposeQuestions } from '@/components/alignment/purpose/PurposeQuestions';
import { PurposeSummary } from '@/components/alignment/purpose/PurposeSummary';
import { ValuesSelect } from '@/components/alignment/values/ValuesSelect';
import { ValuesNarrow } from '@/components/alignment/values/ValuesNarrow';
import { ValuesRank } from '@/components/alignment/values/ValuesRank';
import { WheelIntro } from '@/components/alignment/wheel/WheelIntro';
import { WheelScores } from '@/components/alignment/wheel/WheelScores';
import { WheelChart } from '@/components/alignment/wheel/WheelChart';
import { GoalsIntro } from '@/components/alignment/goals/GoalsIntro';
import { GoalsCreate } from '@/components/alignment/goals/GoalsCreate';
import { MonthlyPlanning } from '@/components/planning/MonthlyPlanning';
import { WeeklyPlanning } from '@/components/planning/WeeklyPlanning';
import { DailyPlan } from '@/components/planning/DailyPlan';
import { SaversSetup } from '@/components/planning/SaversSetup';
import { SaversDaily } from '@/components/planning/SaversDaily';
import { LearnSystem } from '@/components/learn/LearnSystem';
import { PremiumOverview } from '@/components/premium/PremiumOverview';
import { Loader2 } from 'lucide-react';
import { AlchemistBadge } from '@/components/ui/Logo';

/** Direct links that open the account screens, so the post-payment email can point at a real URL. */
const ROUTE_STEPS: Record<string, AppStep> = {
  '/signin': 'auth-signin',
  '/signup': 'auth-signup',
  '/auth': 'auth-signup',
  '/reset-password': 'reset-password',
};

/** Screens that only make sense for a signed-in user. A signed-out visitor is sent back to the start. */
const ACCOUNT_ONLY_STEPS: AppStep[] = [
  'dashboard', 'settings', 'learn-system', 'premium-overview', 'paywall', 'email-consent',
  'purpose-intro', 'purpose-questions', 'purpose-summary',
  'values-select', 'values-narrow', 'values-rank',
  'wheel-intro', 'wheel-scores', 'wheel-chart',
  'goals-intro', 'goals-create', 'goals-summary',
  'planning-monthly', 'planning-weekly', 'planning-daily',
  'savers-setup', 'savers-daily',
];

const ONBOARDING_STEPS = [
  'onboarding-welcome',
  'onboarding-how',
  'onboarding-commitment',
];

function AppContent() {
  const { currentStep, setStep } = useApp();
  const { isAuthenticated, loading, signOut } = useAuth();
  const { hasAccess, reason, checking, restore, restoring, restoreMessage } = useAppAccess();
  const { recordTransition, getTransitionClass } = usePageTransition();
  const prevStepRef = useRef(currentStep);
  const [transitionKey, setTransitionKey] = useState(0);
  const routeStepRef = useRef<AppStep | null>(ROUTE_STEPS[window.location.pathname] ?? null);
  const routeAppliedRef = useRef(false);

  // A direct link (/signin, /signup, /auth, /reset-password) opens the account screen even if this
  // browser remembers a half-finished guest session.
  useEffect(() => {
    if (loading || !routeStepRef.current || routeAppliedRef.current) return;
    routeAppliedRef.current = true;
    if (isAuthenticated && routeStepRef.current !== 'reset-password') {
      setStep('dashboard');
    } else {
      setStep(routeStepRef.current);
    }
  }, [loading, isAuthenticated, setStep]);

  // Signed out but localStorage still points at an account-only screen: back to the start,
  // where "Sign in" and "Create account" are visible.
  useEffect(() => {
    if (loading || isAuthenticated) return;
    if (ACCOUNT_ONLY_STEPS.includes(currentStep)) setStep('onboarding-welcome');
  }, [loading, isAuthenticated, currentStep, setStep]);

  const finishAuth = () => {
    if (ROUTE_STEPS[window.location.pathname]) window.history.replaceState({}, '', '/');
    setStep('dashboard');
  };

  // Track step changes for page transitions
  useEffect(() => {
    if (prevStepRef.current !== currentStep) {
      recordTransition(prevStepRef.current, currentStep);
      prevStepRef.current = currentStep;
      setTransitionKey(k => k + 1);
    }
  }, [currentStep, recordTransition]);

  // Redirect authenticated users away from onboarding
  useEffect(() => {
    if (!loading && isAuthenticated && (ONBOARDING_STEPS.includes(currentStep) || currentStep === 'save-progress')) {
      setStep('dashboard');
    }
  }, [loading, isAuthenticated, currentStep, setStep]);

  if (loading || (isAuthenticated && checking)) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-5 bg-zen-gradient">
        <AlchemistBadge className="w-28 h-28 animate-breathe shadow-[0_0_30px_-6px_hsl(var(--primary)/0.6)]" />
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  // Signed in with no trial left and no verified purchase: nothing in the app opens.
  if (isAuthenticated && !hasAccess) {
    return <AccessLocked reason={reason} onRecheck={restore} restoring={restoring} message={restoreMessage} onSignOut={() => { signOut(); }} />;
  }

  const renderStep = () => {
    switch (currentStep) {
      case 'onboarding-welcome': return <OnboardingWelcome />;
      case 'welcome': return <OnboardingWelcome returning />;
      case 'onboarding-how': return <OnboardingHow />;
      case 'onboarding-commitment': return <OnboardingCommitment />;
      case 'mind-dump': return <MindDumpInput />;
      case 'mind-dump-sort': return <MindDumpSort />;
      case 'time-matrix-intro': return <TimeMatrixIntro />;
      case 'time-matrix': return <TimeMatrix />;
      case 'clarity-check': return <ClarityCheck />;
      case 'save-progress': 
        return <AuthPage 
          onBack={() => setStep('time-matrix')}
          onSuccess={() => setStep('dashboard')} 
          defaultMode="signup"
        />;
      case 'auth-signup':
        return <AuthPage onBack={() => setStep('onboarding-welcome')} onSuccess={finishAuth} defaultMode="signup" />;
      case 'auth-signin':
        return <AuthPage onBack={() => setStep('onboarding-welcome')} onSuccess={finishAuth} defaultMode="signin" />;
      case 'reset-password':
        return <ResetPasswordPage onDone={() => { if (ROUTE_STEPS[window.location.pathname]) window.history.replaceState({}, '', '/'); setStep('auth-signin'); }} />;
      case 'email-consent': return <EmailTipsConsent />;
      case 'paywall': return <Paywall />;
      case 'dashboard': return <Dashboard />;
      case 'settings': return <SettingsPage />;
      case 'learn-system': return <LearnSystem />;
      case 'premium-overview': return <PremiumOverview />;
      case 'purpose-intro': return <PurposeIntro />;
      case 'purpose-questions': return <PurposeQuestions />;
      case 'purpose-summary': return <PurposeSummary />;
      case 'values-select': return <ValuesSelect />;
      case 'values-narrow': return <ValuesNarrow />;
      case 'values-rank': return <ValuesRank />;
      case 'wheel-intro': return <WheelIntro />;
      case 'wheel-scores': return <WheelScores />;
      case 'wheel-chart': return <WheelChart />;
      case 'goals-intro': return <GoalsIntro />;
      case 'goals-create': return <GoalsCreate />;
      case 'goals-summary': return <Dashboard />;
      case 'planning-monthly': return <MonthlyPlanning />;
      case 'planning-weekly': return <WeeklyPlanning />;
      case 'planning-daily': return <DailyPlan />;
      case 'savers-setup': return <SaversSetup />;
      case 'savers-daily': return <SaversDaily />;
      default: return <OnboardingWelcome />;
    }
  };

  return (
    <div className="app-shell">
      {/* Main content with native scroll */}
      <main className="app-content scrollable">
        <div key={transitionKey} className={getTransitionClass()}>
          {renderStep()}
        </div>
      </main>
      
      {/* Bottom nav */}
      <BottomNav />
    </div>
  );
}

const Index = () => (
  <AppProvider>
    <AppContent />
  </AppProvider>
);

export default Index;
