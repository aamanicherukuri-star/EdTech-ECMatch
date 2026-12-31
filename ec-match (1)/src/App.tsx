/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { auth, db, signInWithGoogle, logout } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Button } from './components/ui/button';
import {
  GraduationCap,
  Settings,
  Moon,
  Sun,
  ChevronLeft,
  MessageCircleQuestion,
  X,
  LogIn,
  Loader2,
  AlertCircle,
  Compass,
  Home,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserProfile } from './types';
import type { LegalPageType } from './components/legal/LegalPage';
import LandingPage from './components/LandingPage';
import { useUserOpportunities } from './hooks/useUserOpportunities';

const OnboardingFlow = lazy(() =>
  import('./components/onboarding/OnboardingFlow').then((m) => ({ default: m.OnboardingFlow }))
);
const Dashboard = lazy(() =>
  import('./components/dashboard/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const OpportunityFeed = lazy(() =>
  import('./components/opportunities/OpportunityFeed').then((m) => ({ default: m.OpportunityFeed }))
);
const PersonalizationPage = lazy(() =>
  import('./components/personalization/PersonalizationPage').then((m) => ({
    default: m.PersonalizationPage,
  }))
);
const SettingsPage = lazy(() =>
  import('./components/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const ProfilePage = lazy(() =>
  import('./components/profile/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const LegalPage = lazy(() =>
  import('./components/legal/LegalPage').then((m) => ({ default: m.LegalPage }))
);

type View =
  | 'landing'
  | 'onboarding'
  | 'feed'
  | 'dashboard'
  | 'personalize'
  | 'settings'
  | 'profile'
  | 'notfound'
  | LegalPageType;

const PATH_TO_VIEW: Record<string, View> = {
  '/': 'landing',
  '/discover': 'feed',
  '/dashboard': 'dashboard',
  '/personalize': 'personalize',
  '/settings': 'settings',
  '/profile': 'profile',
  '/onboarding': 'onboarding',
  '/privacy': 'privacy',
  '/terms': 'terms',
  '/about': 'about',
  '/contact': 'contact',
};

const VIEW_TO_PATH: Partial<Record<View, string>> = {
  landing: '/',
  feed: '/discover',
  dashboard: '/dashboard',
  personalize: '/personalize',
  settings: '/settings',
  profile: '/profile',
  onboarding: '/onboarding',
  privacy: '/privacy',
  terms: '/terms',
  about: '/about',
  contact: '/contact',
};

const PROTECTED_VIEWS = new Set<View>([
  'dashboard',
  'personalize',
  'settings',
  'profile',
  'onboarding',
]);

function getReadableForeground(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#0f172a' : '#ffffff';
}

export function applyThemeColor(color: string | undefined, darkMode: boolean) {
  const root = document.documentElement;
  if (!color) {
    root.style.removeProperty('--primary');
    root.style.removeProperty('--primary-foreground');
    return;
  }
  const effective = darkMode && color.toLowerCase() === '#0f172a' ? '#f8fafc' : color;
  root.style.setProperty('--primary', effective);
  root.style.setProperty('--primary-foreground', getReadableForeground(effective));
}

function getInitialView(): View {
  if (typeof window === 'undefined') return 'landing';
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_VIEW[path] ?? 'notfound';
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState<View>(getInitialView);
  const [viewHistory, setViewHistory] = useState<View[]>([getInitialView()]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [showPersonalizePopup, setShowPersonalizePopup] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const pendingTargetViewRef = useRef<View | null>(null);
  const postOnboardingViewRef = useRef<View>('feed');
  const currentViewRef = useRef<View>(currentView);
  currentViewRef.current = currentView;
  const isDarkModeRef = useRef<boolean>(isDarkMode);
  isDarkModeRef.current = isDarkMode;
  const userProfileRef = useRef<UserProfile | null>(userProfile);
  userProfileRef.current = userProfile;

  const {
    opportunities: savedOpportunities,
    savedIds,
    loading: savedLoading,
    saveOpportunity,
    updateOpportunity,
    removeOpportunity,
  } = useUserOpportunities(user);

  const navigateTo = (view: View, pushUrl = true) => {
    setCurrentView(view);
    setViewHistory((prev) => (prev[prev.length - 1] === view ? prev : [...prev, view]));
    if (pushUrl && typeof window !== 'undefined') {
      const targetPath = VIEW_TO_PATH[view];
      if (targetPath && window.location.pathname !== targetPath) {
        window.history.pushState({ view }, '', targetPath);
      }
    }
  };

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentView(getInitialView());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    const prefersDark =
      savedTheme === 'dark' ||
      (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches);

    setIsDarkMode(prefersDark);
    isDarkModeRef.current = prefersDark;
    document.documentElement.classList.toggle('dark', prefersDark);

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemTheme = (e: MediaQueryListEvent) => {
      if (localStorage.getItem('theme')) return;
      setIsDarkMode(e.matches);
      isDarkModeRef.current = e.matches;
      document.documentElement.classList.toggle('dark', e.matches);
      applyThemeColor(userProfileRef.current?.themeColor, e.matches);
    };
    mediaQuery.addEventListener('change', handleSystemTheme);

    const timeout = setTimeout(() => {
      setLoading(false);
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
      setUser(authUser);
      if (authUser) {
        setAuthNotice(null);
        try {
          const profileDoc = await getDoc(doc(db, 'users', authUser.uid));
          const requestedView = pendingTargetViewRef.current;
          pendingTargetViewRef.current = null;

          if (profileDoc.exists()) {
            const profileData = profileDoc.data() as UserProfile;
            setUserProfile(profileData);
            userProfileRef.current = profileData;
            setOnboardingCompleted(profileData.onboardingCompleted);
            applyThemeColor(profileData.themeColor, isDarkModeRef.current);

            if (requestedView && requestedView !== 'notfound') {
              navigateTo(requestedView);
            } else if (currentViewRef.current === 'onboarding' && profileData.onboardingCompleted) {
              navigateTo('feed');
            }
          } else {
            setUserProfile(null);
            userProfileRef.current = null;
            setOnboardingCompleted(false);
            if (requestedView && requestedView !== 'onboarding' && requestedView !== 'notfound') {
              postOnboardingViewRef.current = requestedView;
            }
            if (requestedView || PROTECTED_VIEWS.has(currentViewRef.current)) {
              navigateTo('onboarding');
            }
          }
        } catch (error) {
          console.error('Error fetching profile:', error);
          setBannerError('Could not load your profile right now. Some personalized settings may be unavailable.');
        }
      } else {
        setUserProfile(null);
        userProfileRef.current = null;
        applyThemeColor(undefined, isDarkModeRef.current);
        if (PROTECTED_VIEWS.has(currentViewRef.current)) {
          const viewLabel =
            currentViewRef.current === 'dashboard'
              ? 'Dashboard'
              : currentViewRef.current === 'personalize'
                ? 'AI Advisor'
                : currentViewRef.current === 'settings'
                  ? 'Settings'
                  : currentViewRef.current === 'profile'
                    ? 'Profile'
                    : 'Onboarding';
          pendingTargetViewRef.current = currentViewRef.current;
          setAuthNotice(`Sign in with Google to access your ${viewLabel}.`);
          navigateTo('feed');
        }
      }
      setLoading(false);
      clearTimeout(timeout);
    });

    const popupTimer = setTimeout(() => {
      if (currentViewRef.current === 'feed') {
        setShowPersonalizePopup(true);
      }
    }, 15 * 60 * 1000);

    return () => {
      mediaQuery.removeEventListener('change', handleSystemTheme);
      unsubscribe();
      clearTimeout(timeout);
      clearTimeout(popupTimer);
    };
  }, []);

  const handleSignIn = async (targetAfterLogin?: View) => {
    setBannerError(null);
    if (user) {
      navigateTo(
        targetAfterLogin && targetAfterLogin !== 'notfound'
          ? targetAfterLogin
          : onboardingCompleted
            ? 'feed'
            : 'onboarding'
      );
      return;
    }
    if (targetAfterLogin && targetAfterLogin !== 'notfound') {
      pendingTargetViewRef.current = targetAfterLogin;
    }
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      pendingTargetViewRef.current = null;
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        console.error('Google Sign-In error:', err);
        setBannerError(
          code === 'auth/popup-blocked'
            ? 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
            : 'Could not complete Google Sign-In. Please try again.'
        );
      }
    }
  };

  const toggleDarkMode = () => {
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    isDarkModeRef.current = nextDark;
    document.documentElement.classList.toggle('dark', nextDark);
    localStorage.setItem('theme', nextDark ? 'dark' : 'light');
    applyThemeColor(userProfile?.themeColor, nextDark);
  };

  const goBack = () => {
    if (viewHistory.length > 1) {
      const newHistory = [...viewHistory];
      newHistory.pop();
      const lastView = newHistory[newHistory.length - 1];
      setCurrentView(lastView);
      setViewHistory(newHistory);
      const targetPath = VIEW_TO_PATH[lastView];
      if (targetPath) window.history.replaceState({ view: lastView }, '', targetPath);
    } else {
      navigateTo(user ? 'feed' : 'landing');
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleOnboardingComplete = async (data: any) => {
    if (!user) return;
    setBannerError(null);

    const profile: UserProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
      age: data.age || '',
      gender: data.gender || '',
      academicBaseline: {
        gpa: data.academic?.gpa || '',
        gradingScale: data.academic?.gradingScale || '',
        rigorousCourses: data.academic?.rigorousCourses || [],
        subjectInterests: data.academic?.subjectInterests || [],
      },
      activePortfolio: {
        pastECs: data.experience?.pastECs || [],
        competitions: data.experience?.competitions || [],
        experiences: data.experience?.experiences || [],
        careerGoals: data.experience?.careerGoals || '',
      },
      holisticIdentity: {
        background: data.holistic?.background || '',
        intellectualDiet: {
          books: data.holistic?.books || [],
          movies: data.holistic?.movies || [],
          podcasts: data.holistic?.podcasts || [],
        },
        personalOutlets: data.holistic?.personalOutlets || '',
      },
      onboardingCompleted: true,
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'users', user.uid), profile);
      setUserProfile(profile);
      userProfileRef.current = profile;
      setOnboardingCompleted(true);
      const destination = postOnboardingViewRef.current || 'feed';
      postOnboardingViewRef.current = 'feed';
      navigateTo(destination);
    } catch (error) {
      console.error('Error saving profile:', error);
      setBannerError('Could not save your profile right now. Please try again or skip for now.');
    }
  };

  const skipOnboarding = () => {
    setOnboardingCompleted(true);
    const destination = postOnboardingViewRef.current || 'feed';
    postOnboardingViewRef.current = 'feed';
    navigateTo(destination);
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 2 }}>
          <GraduationCap className="w-12 h-12 text-primary opacity-35" />
        </motion.div>
      </div>
    );
  }

  if (currentView === 'landing') {
    return (
      <>
        {bannerError && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[150] max-w-md w-[calc(100%-2rem)] bg-rose-50 border border-rose-200 text-rose-900 rounded-2xl px-4 py-3 shadow-lg flex items-center gap-2 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span className="flex-1">{bannerError}</span>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setBannerError(null)}
              className="p-0.5 rounded hover:bg-rose-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        <LandingPage
          isSignedIn={Boolean(user)}
          onBrowseOpportunities={() => navigateTo('feed')}
          onStartTrial={() => handleSignIn('dashboard')}
          onSignIn={() => handleSignIn('feed')}
          onNavigateLegal={(legalView) => navigateTo(legalView)}
        />
      </>
    );
  }

  const isLegalView =
    currentView === 'privacy' ||
    currentView === 'terms' ||
    currentView === 'about' ||
    currentView === 'contact';

  const initials = (user?.displayName || user?.email || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b border-border bg-background/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 min-w-0">
            {viewHistory.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Go back"
                onClick={goBack}
                className="hidden sm:inline-flex rounded-full h-9 w-9 shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
            )}
            <button
              type="button"
              className="flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap shrink-0"
              onClick={() => navigateTo('landing')}
            >
              <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6 text-primary shrink-0" />
              <span className="text-base sm:text-xl font-serif font-medium whitespace-nowrap">
                EC Match
              </span>
            </button>
          </div>

          <nav className="flex items-center gap-3 sm:gap-6 shrink-0" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => navigateTo('feed')}
              className={`text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                currentView === 'feed'
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Discover
            </button>
            <button
              type="button"
              onClick={() => (user ? navigateTo('dashboard') : handleSignIn('dashboard'))}
              className={`text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                currentView === 'dashboard'
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => (user ? navigateTo('personalize') : handleSignIn('personalize'))}
              className={`hidden sm:inline-block text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                currentView === 'personalize'
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              AI Advisor
            </button>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleDarkMode}
              aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-full text-foreground h-8 w-8 sm:h-9 sm:w-9 shrink-0"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>

            {user ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => navigateTo('settings')}
                  aria-label="Settings"
                  className="rounded-full text-foreground h-8 w-8 sm:h-9 sm:w-9 shrink-0"
                >
                  <Settings className="w-4 h-4" />
                </Button>
                <button
                  type="button"
                  aria-label="Profile"
                  className="w-8 h-8 rounded-full bg-primary text-primary-foreground overflow-hidden border border-border cursor-pointer shrink-0 flex items-center justify-center text-xs font-semibold"
                  onClick={() => navigateTo('profile')}
                >
                  {user.photoURL && !avatarFailed ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Profile'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => handleSignIn(currentView)}
                className="rounded-full gap-1.5 h-8 px-2.5 sm:px-3.5 text-xs whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 hidden sm:inline" /> Sign In
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 sm:py-8">
        {bannerError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="flex-1">{bannerError}</span>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setBannerError(null)}
              className="p-1 rounded hover:bg-destructive/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {authNotice && !user && (
          <div className="mb-6 rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3 text-sm text-foreground flex flex-wrap items-center justify-between gap-3">
            <span>{authNotice}</span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                className="rounded-full h-8 text-xs"
                onClick={() => handleSignIn(pendingTargetViewRef.current || 'dashboard')}
              >
                Sign In with Google
              </Button>
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={() => setAuthNotice(null)}
                className="p-1 rounded text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <Suspense
          fallback={
            <div className="h-64 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-sm font-medium">Loading...</p>
            </div>
          }
        >
          <AnimatePresence mode="wait">
            {currentView === 'notfound' ? (
              <motion.div
                key="notfound"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="max-w-lg mx-auto py-16 text-center space-y-5"
              >
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">404</p>
                <h1 className="text-3xl sm:text-4xl font-serif font-medium text-foreground">
                  Page not found
                </h1>
                <p className="text-sm sm:text-base text-muted-foreground">
                  The link you followed doesn&apos;t exist on EC Match. Head back home or browse all 1,142+ curated extracurriculars.
                </p>
                <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                  <Button type="button" onClick={() => navigateTo('landing')} className="rounded-full gap-2">
                    <Home className="w-4 h-4" /> Go Home
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigateTo('feed')}
                    className="rounded-full gap-2"
                  >
                    <Compass className="w-4 h-4" /> Browse Opportunities
                  </Button>
                </div>
              </motion.div>
            ) : isLegalView ? (
              <motion.div
                key={currentView}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
              >
                <LegalPage
                  page={currentView as LegalPageType}
                  onBack={goBack}
                  onBrowse={() => navigateTo('feed')}
                />
              </motion.div>
            ) : currentView === 'onboarding' && user && !onboardingCompleted ? (
              <motion.div
                key="onboarding"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div className="flex justify-end mb-4">
                  <Button type="button" variant="ghost" onClick={skipOnboarding} className="text-foreground">
                    Skip for now
                  </Button>
                </div>
                <OnboardingFlow onComplete={handleOnboardingComplete} />
              </motion.div>
            ) : currentView === 'dashboard' && user ? (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <Dashboard
                  opportunities={savedOpportunities}
                  loading={savedLoading}
                  onUpdateOpportunity={updateOpportunity}
                  onRemoveOpportunity={removeOpportunity}
                  onExploreClick={() => navigateTo('feed')}
                />
              </motion.div>
            ) : currentView === 'personalize' && user ? (
              <motion.div
                key="personalize"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
              >
                <PersonalizationPage
                  profile={userProfile || undefined}
                  savedIds={savedIds}
                  onSaveOpportunity={saveOpportunity}
                  onRequireAuth={() => handleSignIn('personalize')}
                />
              </motion.div>
            ) : currentView === 'settings' && user ? (
              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <SettingsPage
                  profile={userProfile}
                  isDarkMode={isDarkMode}
                  onLogout={async () => {
                    await logout();
                    navigateTo('landing');
                  }}
                  onNavigateContact={() => navigateTo('contact')}
                  onUpdateProfile={async (data) => {
                    setBannerError(null);
                    const newProfile = {
                      ...(userProfile || {
                        uid: user.uid,
                        email: user.email || '',
                        displayName: user.displayName || '',
                        onboardingCompleted,
                        createdAt: new Date().toISOString(),
                      }),
                      ...data,
                    } as UserProfile;
                    setUserProfile(newProfile);
                    userProfileRef.current = newProfile;
                    applyThemeColor(newProfile.themeColor, isDarkModeRef.current);
                    try {
                      await setDoc(doc(db, 'users', user.uid), newProfile, { merge: true });
                    } catch (error) {
                      console.error('Error saving settings:', error);
                      setBannerError('Could not save your settings right now. Please try again.');
                    }
                  }}
                />
              </motion.div>
            ) : currentView === 'profile' && user ? (
              <motion.div
                key="profile"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <ProfilePage
                  profile={userProfile}
                  onUpdate={(updated) => {
                    setUserProfile(updated);
                    userProfileRef.current = updated;
                  }}
                />
              </motion.div>
            ) : (
              <motion.div
                key="feed"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
              >
                <OpportunityFeed
                  profile={userProfile || undefined}
                  savedIds={savedIds}
                  onSaveOpportunity={saveOpportunity}
                  onRequireAuth={() => handleSignIn('feed')}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </Suspense>
      </main>

      <footer className="border-t border-border/60 bg-muted/20 py-6 px-4 mt-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} EC Match</span>
          <div className="flex flex-wrap items-center justify-center gap-5 font-medium">
            <button type="button" onClick={() => navigateTo('landing')} className="hover:text-foreground cursor-pointer">
              Home
            </button>
            <button type="button" onClick={() => navigateTo('about')} className="hover:text-foreground cursor-pointer">
              About
            </button>
            <button type="button" onClick={() => navigateTo('privacy')} className="hover:text-foreground cursor-pointer">
              Privacy Policy
            </button>
            <button type="button" onClick={() => navigateTo('terms')} className="hover:text-foreground cursor-pointer">
              Terms of Service
            </button>
            <button type="button" onClick={() => navigateTo('contact')} className="hover:text-foreground cursor-pointer">
              Contact
            </button>
          </div>
        </div>
      </footer>

      {/* Floating Personalization Button */}
      {currentView === 'feed' && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-4">
          <AnimatePresence>
            {showPersonalizePopup && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.8 }}
                className="relative bg-primary text-primary-foreground p-4 rounded-2xl shadow-xl max-w-xs mb-2"
              >
                <p className="text-sm font-medium">
                  Not sure what to pick? Let AI match opportunities to your profile!
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mt-3 w-full rounded-full"
                  onClick={() => {
                    setShowPersonalizePopup(false);
                    if (user) navigateTo('personalize');
                    else handleSignIn('personalize');
                  }}
                >
                  Personalize Now
                </Button>
                <button
                  type="button"
                  aria-label="Close prompt"
                  className="absolute -top-2 -right-2 bg-muted text-muted-foreground rounded-full p-1"
                  onClick={() => setShowPersonalizePopup(false)}
                >
                  <X className="w-3 h-3" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          <Button
            type="button"
            size="lg"
            className="rounded-full shadow-2xl h-11 sm:h-12 px-4 sm:px-5 gap-2 bg-foreground text-background hover:bg-foreground/90"
            onClick={() => (user ? navigateTo('personalize') : handleSignIn('personalize'))}
          >
            <MessageCircleQuestion className="w-4 h-4 shrink-0" />
            <span className="font-medium text-xs sm:text-sm whitespace-nowrap">Confused? Personalize!</span>
          </Button>
        </div>
      )}
    </div>
  );
}
