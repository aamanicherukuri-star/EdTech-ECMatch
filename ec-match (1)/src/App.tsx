/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { auth, db, signInWithGoogle, logout } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import { Dashboard } from './components/dashboard/Dashboard';
import { OpportunityFeed } from './components/opportunities/OpportunityFeed';
import { PersonalizationPage } from './components/personalization/PersonalizationPage';
import { SettingsPage } from './components/settings/SettingsPage';
import { ProfilePage } from './components/profile/ProfilePage';
import { LegalPage, LegalPageType } from './components/legal/LegalPage';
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
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserProfile } from './types';
import LandingPage from './components/LandingPage';
import { useUserOpportunities } from './hooks/useUserOpportunities';

type View =
  | 'landing'
  | 'onboarding'
  | 'feed'
  | 'dashboard'
  | 'personalize'
  | 'settings'
  | 'profile'
  | LegalPageType;

const PATH_TO_VIEW: Record<string, View> = {
  '/': 'landing',
  '/discover': 'feed',
  '/dashboard': 'dashboard',
  '/personalize': 'personalize',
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
  privacy: '/privacy',
  terms: '/terms',
  about: '/about',
  contact: '/contact',
};

function getInitialView(): View {
  if (typeof window === 'undefined') return 'landing';
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_VIEW[path] ?? 'landing';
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

  const pendingTargetViewRef = useRef<View | null>(null);
  const currentViewRef = useRef<View>(currentView);
  currentViewRef.current = currentView;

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
    const onPopState = () => {
      const next = getInitialView();
      setCurrentView(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (
      savedTheme === 'dark' ||
      (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)
    ) {
      setIsDarkMode(true);
      document.documentElement.classList.add('dark');
    }

    const timeout = setTimeout(() => {
      setLoading(false);
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
      setUser(authUser);
      if (authUser) {
        try {
          const profileDoc = await getDoc(doc(db, 'users', authUser.uid));
          const requestedView = pendingTargetViewRef.current;
          pendingTargetViewRef.current = null;

          if (profileDoc.exists()) {
            const profileData = profileDoc.data() as UserProfile;
            setUserProfile(profileData);
            setOnboardingCompleted(profileData.onboardingCompleted);

            if (profileData.themeColor) {
              document.documentElement.style.setProperty('--primary', profileData.themeColor);
            }

            if (requestedView) {
              navigateTo(requestedView);
            } else if (currentViewRef.current === 'landing') {
              navigateTo(profileData.onboardingCompleted ? 'feed' : 'onboarding');
            }
          } else {
            setOnboardingCompleted(false);
            if (requestedView) {
              navigateTo(requestedView);
            } else if (currentViewRef.current === 'landing') {
              navigateTo('onboarding');
            }
          }
        } catch (error) {
          console.error('Error fetching profile:', error);
        }
      } else {
        setUserProfile(null);
        if (
          currentViewRef.current === 'dashboard' ||
          currentViewRef.current === 'personalize' ||
          currentViewRef.current === 'settings' ||
          currentViewRef.current === 'profile' ||
          currentViewRef.current === 'onboarding'
        ) {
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
      unsubscribe();
      clearTimeout(timeout);
      clearTimeout(popupTimer);
    };
  }, []);

  const handleSignIn = async (targetAfterLogin?: View) => {
    if (targetAfterLogin) {
      pendingTargetViewRef.current = targetAfterLogin;
    }
    try {
      await signInWithGoogle();
    } catch (err) {
      pendingTargetViewRef.current = null;
      console.error('Google Sign-In error:', err);
    }
  };

  const toggleDarkMode = () => {
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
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

    const profile: UserProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
      age: data.age,
      gender: data.gender,
      academicBaseline: data.academic,
      activePortfolio: data.experience,
      holisticIdentity: data.holistic,
      onboardingCompleted: true,
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'users', user.uid), profile);
      setUserProfile(profile);
      setOnboardingCompleted(true);
      navigateTo('feed');
    } catch (error) {
      console.error('Error saving profile:', error);
    }
  };

  const skipOnboarding = () => {
    setOnboardingCompleted(true);
    navigateTo('feed');
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 2 }}>
          <GraduationCap className="w-12 h-12 text-primary opacity-25" />
        </motion.div>
      </div>
    );
  }

  if (currentView === 'landing') {
    return (
      <LandingPage
        onBrowseOpportunities={() => navigateTo('feed')}
        onStartTrial={() => handleSignIn('dashboard')}
        onSignIn={() => handleSignIn('feed')}
        onNavigateLegal={(legalView) => navigateTo(legalView)}
      />
    );
  }

  const isLegalView =
    currentView === 'privacy' ||
    currentView === 'terms' ||
    currentView === 'about' ||
    currentView === 'contact';

  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b border-border bg-background/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {viewHistory.length > 1 && (
              <Button variant="ghost" size="icon" onClick={goBack} className="rounded-full">
                <ChevronLeft className="w-4 h-4" />
              </Button>
            )}
            <button
              type="button"
              className="flex items-center gap-2 cursor-pointer"
              onClick={() => navigateTo(user ? 'feed' : 'landing')}
            >
              <GraduationCap className="w-6 h-6 text-primary" />
              <span className="text-xl font-serif font-medium">EC Match</span>
            </button>
          </div>

          <nav className="flex items-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={() => navigateTo('feed')}
              className={`text-sm font-medium transition-colors ${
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
              className={`text-sm font-medium transition-colors ${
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
              className={`hidden sm:inline-block text-sm font-medium transition-colors ${
                currentView === 'personalize'
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              AI Advisor
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className="rounded-full text-foreground"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>

            {user ? (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => navigateTo('settings')}
                  aria-label="Settings"
                  className="rounded-full text-foreground"
                >
                  <Settings className="w-4 h-4" />
                </Button>
                <button
                  type="button"
                  aria-label="Profile"
                  className="w-8 h-8 rounded-full bg-muted overflow-hidden border border-border cursor-pointer"
                  onClick={() => navigateTo('profile')}
                >
                  <img
                    src={user.photoURL || ''}
                    alt={user.displayName || 'Profile'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              </>
            ) : (
              <Button
                size="sm"
                onClick={() => handleSignIn(currentView)}
                className="rounded-full gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" /> Sign In
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8">
        <AnimatePresence mode="wait">
          {isLegalView ? (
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
                <Button variant="ghost" onClick={skipOnboarding} className="text-foreground">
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
                onLogout={async () => {
                  await logout();
                  navigateTo('landing');
                }}
                onUpdateProfile={(data) => {
                  const newProfile = { ...userProfile, ...data } as UserProfile;
                  setUserProfile(newProfile);
                  setDoc(doc(db, 'users', user.uid), newProfile, { merge: true });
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
              <ProfilePage profile={userProfile} onUpdate={setUserProfile} />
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
      </main>

      <footer className="border-t border-border/60 bg-muted/20 py-6 px-4 mt-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} EC Match</span>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <button type="button" onClick={() => navigateTo('landing')} className="hover:text-foreground">
              Home
            </button>
            <button type="button" onClick={() => navigateTo('about')} className="hover:text-foreground">
              About
            </button>
            <button type="button" onClick={() => navigateTo('privacy')} className="hover:text-foreground">
              Privacy Policy
            </button>
            <button type="button" onClick={() => navigateTo('terms')} className="hover:text-foreground">
              Terms of Service
            </button>
            <button type="button" onClick={() => navigateTo('contact')} className="hover:text-foreground">
              Contact
            </button>
          </div>
        </div>
      </footer>

      {/* Floating Personalization Button */}
      {currentView === 'feed' && (
        <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-4">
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
            size="lg"
            className="rounded-full shadow-2xl h-12 px-5 gap-2 bg-foreground text-background hover:bg-foreground/90"
            onClick={() => (user ? navigateTo('personalize') : handleSignIn('personalize'))}
          >
            <MessageCircleQuestion className="w-4 h-4" />
            <span className="font-medium text-sm">Confused? Personalize!</span>
          </Button>
        </div>
      )}
    </div>
  );
}
