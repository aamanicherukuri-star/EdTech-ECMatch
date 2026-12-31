import { FormEvent, useEffect, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { LegalPageType } from './legal/LegalPage';
import { AdSlot } from './ads/AdSlot';
import { WALL_OF_LOVE_REVIEWS } from '../data/wallOfLoveReviews';

type Props = {
  isSignedIn?: boolean;
  onBrowseOpportunities?: () => void;
  onStartTrial?: () => void;
  onSignIn?: () => void;
  onNavigateLegal?: (page: LegalPageType) => void;
};

type PricingPlan = {
  title: string;
  price: string;
  suffix: string;
  features: string[];
  buttonLabel: string;
  featured?: boolean;
  badge?: string;
};

const pricingPlans: PricingPlan[] = [
  {
    title: '100% Free',
    price: '$0',
    suffix: '/mo',
    features: [
      'Browse all 1,142+ verified extracurriculars',
      'Full search, filters & AI Advisor matching',
      'Read & write individual student reviews',
      'Application Progress Dashboard & portfolio export',
      'Supported by light, non-intrusive ads',
    ],
    buttonLabel: 'Start Exploring Free',
    featured: true,
    badge: 'Everything Included',
  },
  {
    title: 'Ad-Free Supporter',
    price: '$5',
    suffix: '/mo',
    features: [
      '100% ad-free browsing experience (the only difference)',
      'Exact same features as the free plan — nothing locked',
      'Helps keep EC Match free & accessible for every student',
      'Completely optional — never an obligation, cancel anytime',
    ],
    buttonLabel: 'Support Ad-Free',
    featured: false,
    badge: 'Optional Donation',
  },
];

const faqItems = [
  {
    question: 'How does the matching algorithm work?',
    answer:
      'Our advisor matches your academic interests, career goals, and search preferences against our curated database of 1,142+ internships, research programs, and competitions.',
  },
  {
    question: 'Are the opportunities verified?',
    answer:
      'Yes. Our catalog is sourced from verified university, nonprofit, and educational directories, and students can leave star ratings and reviews on each individual opportunity.',
  },
  {
    question: 'Is EC Match free to use?',
    answer:
      'Yes—EC Match is 100% free with every feature unlocked so the platform stays accessible to every student. There is an optional $5/month donation to remove ads, which is the only difference and is never an obligation.',
  },
  {
    question: 'Can I use EC Match on mobile?',
    answer:
      'Yes, our platform is fully responsive and designed to work seamlessly on phones, tablets, and desktop browsers.',
  },
];

const DEFAULT_LAUNCH_DATE = '2027-01-01T00:00:00Z';

function getLaunchTimestamp(): number {
  const configured = (import.meta.env.VITE_LAUNCH_DATE || DEFAULT_LAUNCH_DATE).trim();
  const parsed = Date.parse(configured);
  if (Number.isFinite(parsed)) return parsed;
  return Date.parse(DEFAULT_LAUNCH_DATE);
}

export default function LandingPage({
  isSignedIn = false,
  onBrowseOpportunities,
  onStartTrial,
  onSignIn,
  onNavigateLegal,
}: Props = {}) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const [showDevPasswordPrompt, setShowDevPasswordPrompt] = useState(false);
  const [devPasswordInput, setDevPasswordInput] = useState('');

  const [timeLeft, setTimeLeft] = useState({
    days: '00',
    hours: '00',
    minutes: '00',
    seconds: '00',
    isLive: false,
  });

  const handleBrowse = () => {
    if (onBrowseOpportunities) {
      onBrowseOpportunities();
    } else if (onStartTrial) {
      onStartTrial();
    }
  };

  const handleSignInClick = () => {
    if (onSignIn) {
      onSignIn();
    } else if (onStartTrial) {
      onStartTrial();
    }
  };

  const handleDevPasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (devPasswordInput === 'ECMatchDevs2026') {
      setShowDevPasswordPrompt(false);
      setDevPasswordInput('');
      handleSignInClick();
    } else {
      alert('Incorrect Developer Passcode!');
    }
  };

  // Real fixed-target countdown (does not reset on refresh)
  useEffect(() => {
    const targetTime = getLaunchTimestamp();

    const updateTimer = () => {
      const distance = targetTime - Date.now();
      if (distance <= 0) {
        setTimeLeft({
          days: '00',
          hours: '00',
          minutes: '00',
          seconds: '00',
          isLive: true,
        });
        return;
      }

      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      setTimeLeft({
        days: String(days).padStart(2, '0'),
        hours: String(hours).padStart(2, '0'),
        minutes: String(minutes).padStart(2, '0'),
        seconds: String(seconds).padStart(2, '0'),
        isLive: false,
      });
    };

    updateTimer();
    const timerInterval = setInterval(updateTimer, 1000);
    return () => clearInterval(timerInterval);
  }, []);

  // Scroll fade-in animations (ensure already-in-view or reduced-motion elements are never hidden)
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.fade-up'));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05 }
    );

    els.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight) {
        el.classList.add('visible');
      } else {
        observer.observe(el);
      }
    });
    return () => observer.disconnect();
  }, []);

  const handleWaitlistSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setStatus('error');
      setMessage('Please enter a valid email address.');
      return;
    }

    setStatus('submitting');
    setMessage('Joining waitlist...');

    try {
      await addDoc(collection(db, 'waitlist'), {
        email: normalizedEmail,
        createdAt: serverTimestamp(),
        source: 'landing_page',
      });
      setStatus('success');
      setMessage('You are on the list! We will notify you with launch updates.');
      setEmail('');
    } catch (error) {
      console.error('Waitlist submission failed:', error);
      setStatus('error');
      setMessage('Could not submit right now. Please try again in a moment.');
    }
  };

  return (
    <div className="landing-light-scope font-sans antialiased relative bg-[#fdfcfb] text-[#0f172a] overflow-x-hidden min-h-screen flex flex-col">
      <div className="dot-pattern" id="bg-pattern"></div>
      <div className="bg-orb orb-1"></div>
      <div className="bg-orb orb-2"></div>

      <div className="w-full relative flex flex-col">
        {/* Floating Header */}
        <header className="relative z-10 w-full px-4 sm:px-8 lg:px-12 pt-5 flex justify-between items-center gap-3 max-w-7xl mx-auto">
          <div className="bg-white/90 border border-slate-200 shadow-sm rounded-full h-14 px-4 sm:px-5 flex items-center gap-4 sm:gap-6 min-w-0">
            <button
              type="button"
              onClick={handleBrowse}
              className="flex items-center gap-2.5 cursor-pointer hover:opacity-90 transition-opacity shrink-0 whitespace-nowrap"
            >
              <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center text-white shadow-md shadow-primary/20 shrink-0">
                <svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21.42 10.922a2 2 0 0 0-.019-3.838L12.83 4.32a2 2 0 0 0-1.66 0L2.6 7.08a2 2 0 0 0 0 3.832l8.57 3.698a2 2 0 0 0 1.66 0z" />
                  <path d="M22 10v6" />
                  <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
                </svg>
              </div>
              <span className="font-serif font-bold text-lg sm:text-xl leading-none uppercase tracking-tighter bg-gradient-to-r from-primary to-amber-500 bg-clip-text text-transparent">
                EC Match
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-2" aria-label="Primary">
              <button
                type="button"
                onClick={handleBrowse}
                className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary bg-slate-100 rounded-full hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                Browse 1,142+ ECs
              </button>
              <a
                href="#pricing"
                className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 rounded-full hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Plans
              </a>
              <a
                href="#wall-of-love"
                className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 rounded-full hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Reviews
              </a>
              <a
                href="#faqs"
                className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 rounded-full hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                FAQs
              </a>
            </nav>
          </div>

          <div className="bg-white/90 border border-slate-200 shadow-sm rounded-full h-14 px-2.5 sm:px-3 flex items-center gap-2 shrink-0">
            <a
              href="#waitlist-section"
              className="hidden sm:flex rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200 px-4 h-9 items-center justify-center uppercase text-xs font-bold tracking-wider transition whitespace-nowrap"
            >
              Waitlist
            </a>
            <button
              type="button"
              onClick={() => setShowDevPasswordPrompt(true)}
              className="rounded-full bg-primary text-white hover:bg-primary/90 px-4 sm:px-5 h-9 uppercase text-xs font-bold tracking-wider shadow-md shadow-primary/20 transition whitespace-nowrap cursor-pointer"
            >
              Dev Login
            </button>
          </div>
        </header>

        {/* Hero Content */}
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-10 sm:py-14 text-center max-w-5xl mx-auto w-full">
          <div className="flex flex-col items-center gap-3 mb-6">
            <div className="bg-amber-400 text-amber-950 px-5 py-2 rounded-full flex items-center gap-2 shadow-md border border-amber-500/20">
              <span className="text-xs font-bold uppercase tracking-wider leading-none">
                1,142+ Curated Student Extracurriculars
              </span>
            </div>
          </div>

          <div className="mb-5 relative">
            <h1 className="text-[2.4rem] sm:text-[3.7rem] md:text-[4.5rem] leading-[1.06] font-serif font-medium tracking-tight text-primary max-w-4xl mx-auto">
              Premium Advisory for Extracurriculars,
              <br />
              <span className="text-primary/80 italic font-normal">All in One Place.</span>
            </h1>
          </div>

          <p className="text-base sm:text-xl text-slate-600 max-w-2xl mx-auto font-medium leading-relaxed mb-7">
            Explore verified internships, summer programs, competitions, and research experiences—complete with student star reviews and your personal progress board.
          </p>

          {/* Primary Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 w-full justify-center mb-10">
            <button
              type="button"
              onClick={handleBrowse}
              className="rounded-full bg-primary hover:bg-primary/90 text-white px-8 h-13 sm:h-14 text-sm font-bold uppercase tracking-wider w-full sm:w-auto shadow-xl shadow-primary/20 transition transform hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              Browse 1,142+ Opportunities →
            </button>
            <button
              type="button"
              onClick={isSignedIn ? () => onStartTrial?.() : handleSignInClick}
              className="rounded-full bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-8 h-13 sm:h-14 text-sm font-bold uppercase tracking-wider w-full sm:w-auto shadow-sm transition transform hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              {isSignedIn ? 'Go to Dashboard' : 'Sign In with Google'}
            </button>
          </div>

          {/* Waitlist & Live Countdown Container (always visible — never gated behind opacity:0) */}
          <div
            id="waitlist-section"
            className="mb-8 w-full max-w-2xl mx-auto bg-gradient-to-br from-white/95 via-white/95 to-amber-50/40 rounded-3xl border border-amber-200/40 p-6 sm:p-8 md:p-10 shadow-xl shadow-amber-500/10 relative overflow-hidden"
          >
            <div className="text-center mb-6 relative z-10">
              <span className="text-amber-600 font-bold uppercase tracking-widest text-[10px] block mb-2">
                {timeLeft.isLive ? 'Public Launch Live' : 'Launch Countdown'}
              </span>
              <h2 className="text-2xl font-bold text-primary font-serif">
                {timeLeft.isLive ? 'EC Match Is Live — Join Our Newsletter' : 'Join the Launch Waitlist'}
              </h2>
              <p className="text-sm text-slate-500 mt-2 font-medium">
                Get early updates when new 2026/2027 opportunities and advisor features drop.
              </p>
            </div>

            {!timeLeft.isLive && (
              <div className="flex justify-center items-start gap-3 sm:gap-4 mb-8 relative z-10">
                {[
                  { label: 'Days', value: timeLeft.days },
                  { label: 'Hours', value: timeLeft.hours },
                  { label: 'Mins', value: timeLeft.minutes },
                  { label: 'Secs', value: timeLeft.seconds },
                ].map((unit, idx) => (
                  <div key={unit.label} className="flex items-start gap-3 sm:gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-14 h-14 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center mb-1.5">
                        <span className="text-2xl font-mono font-bold text-slate-800">{unit.value}</span>
                      </div>
                      <span className="text-[9px] uppercase tracking-widest text-slate-400 font-bold">
                        {unit.label}
                      </span>
                    </div>
                    {idx < 3 && <span className="text-2xl font-bold text-slate-300 mt-3">:</span>}
                  </div>
                ))}
              </div>
            )}

            <form className="flex flex-col sm:flex-row gap-3 relative z-10" onSubmit={handleWaitlistSubmit}>
              <label htmlFor="waitlist-email" className="sr-only">
                Email address
              </label>
              <input
                id="waitlist-email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                placeholder="Enter your email address"
                className="flex-1 w-full px-5 h-12 rounded-xl border border-slate-200 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 text-sm transition font-medium bg-white text-slate-900 placeholder:text-slate-400"
                required
              />
              <button
                disabled={status === 'submitting'}
                type="submit"
                className="w-full sm:w-auto sm:px-8 h-12 rounded-xl bg-primary text-white font-bold uppercase text-xs tracking-wider hover:bg-primary/90 transition shadow-md shadow-primary/20 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
              >
                {status === 'submitting' ? 'Saving...' : 'Secure My Spot'}
              </button>
            </form>

            {message && (
              <p
                className={`mt-4 text-sm font-medium ${
                  status === 'success'
                    ? 'text-emerald-700'
                    : status === 'error'
                      ? 'text-rose-600'
                      : 'text-slate-600'
                }`}
              >
                {message}
              </p>
            )}
          </div>
        </main>
      </div>

      {/* Pricing / Plans Section */}
      <section id="pricing" className="relative z-10 w-full max-w-5xl mx-auto px-4 py-20 border-t border-slate-200/60">
        <div className="text-center mb-10">
          <span className="text-amber-600 font-bold tracking-widest uppercase text-xs mb-2 block">
            100% Free Access
          </span>
          <h2 className="text-3xl md:text-4xl font-serif font-medium text-primary mb-3">
            Accessible to Every Student
          </h2>
          <p className="text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Our mission is to make extracurricular discovery completely free for everyone—no paywalls and no locked features. You can optionally donate <strong>$5/month</strong> simply to remove ads, with zero obligation.
          </p>
        </div>

        <div className="mb-10 max-w-3xl mx-auto rounded-2xl border border-amber-200/80 bg-amber-50/70 px-6 py-4 text-center text-sm text-amber-950 font-medium">
          Every feature on EC Match is included for free. Donating for an ad-free experience is 100% optional and never required.
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {pricingPlans.map((plan) => (
            <div
              key={plan.title}
              className={`rounded-3xl p-8 border flex flex-col justify-between bg-white ${
                plan.featured ? 'border-primary shadow-xl ring-1 ring-primary/20' : 'border-slate-200 shadow-sm'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-serif font-semibold text-primary">{plan.title}</h3>
                  {plan.badge && (
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                        plan.featured
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {plan.badge}
                    </span>
                  )}
                </div>
                <div className="mb-6">
                  <span className="text-4xl font-serif font-bold text-slate-900">{plan.price}</span>
                  <span className="text-sm text-slate-500">{plan.suffix}</span>
                </div>
                <ul className="space-y-3 text-sm text-slate-600 mb-8">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={
                  plan.featured
                    ? handleBrowse
                    : () => document.getElementById('waitlist-section')?.scrollIntoView({ behavior: 'smooth' })
                }
                className={`w-full h-11 rounded-full text-xs font-bold uppercase tracking-wider transition ${
                  plan.featured
                    ? 'bg-primary text-white hover:bg-primary/90'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                {plan.buttonLabel}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Wall of Love Section */}
      <section id="wall-of-love" className="relative z-10 w-full max-w-6xl mx-auto px-4 py-20 border-t border-slate-200/60">
        <div className="text-center mb-12">
          <span className="text-amber-600 font-bold tracking-widest uppercase text-xs mb-2 block">
            Testimonials
          </span>
          <h2 className="text-3xl md:text-4xl font-serif font-medium text-primary mb-3">
            Wall of Love
          </h2>
          <p className="text-slate-600 max-w-xl mx-auto">
            Hear from students who discovered and reviewed programs through EC Match.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {WALL_OF_LOVE_REVIEWS.map((item) => (
            <div
              key={item.id}
              className="bg-white/95 border border-slate-200 rounded-3xl p-8 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex text-amber-400 gap-1 mb-4" aria-label={`${item.rating} out of 5 stars`}>
                  {Array.from({ length: item.rating }).map((_, i) => (
                    <svg key={i} className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
                <p className="text-slate-700 text-lg leading-relaxed mb-6">"{item.quote}"</p>
              </div>
              <div>
                <div className="font-bold text-primary">{item.author}</div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {item.role}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQs Section */}
      <section id="faqs" className="relative z-10 w-full max-w-4xl mx-auto px-4 py-20 border-t border-slate-200/60">
        <div className="text-center mb-12">
          <span className="text-amber-600 font-bold tracking-widest uppercase text-xs mb-2 block">
            Questions
          </span>
          <h2 className="text-3xl md:text-4xl font-serif font-medium text-primary">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-4">
          {faqItems.map((item) => (
            <details
              key={item.question}
              className="group bg-white border border-slate-200 rounded-2xl p-5 shadow-sm"
            >
              <summary className="cursor-pointer font-semibold text-primary flex items-center justify-between list-none">
                <span>{item.question}</span>
                <span className="faq-icon text-slate-400">▼</span>
              </summary>
              <div className="faq-answer pt-3 text-sm text-slate-600 leading-relaxed">
                {item.answer}
              </div>
            </details>
          ))}
        </div>

        <div className="mt-12">
          <AdSlot slot={import.meta.env.VITE_ADSENSE_SLOT_FEED} format="horizontal" />
        </div>
      </section>

      {/* Global Landing Footer */}
      <footer className="relative z-10 w-full border-t border-slate-200 bg-white/80 py-8 px-4 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} EC Match. All rights reserved.</span>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <button type="button" onClick={() => onNavigateLegal?.('about')} className="hover:text-primary cursor-pointer">
              About
            </button>
            <button type="button" onClick={() => onNavigateLegal?.('privacy')} className="hover:text-primary cursor-pointer">
              Privacy Policy
            </button>
            <button type="button" onClick={() => onNavigateLegal?.('terms')} className="hover:text-primary cursor-pointer">
              Terms of Service
            </button>
            <button type="button" onClick={() => onNavigateLegal?.('contact')} className="hover:text-primary cursor-pointer">
              Contact
            </button>
          </div>
        </div>
      </footer>

      {/* Developer Passcode Modal */}
      {showDevPasswordPrompt && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 w-full max-w-sm shadow-xl">
            <h4 className="text-lg font-bold font-serif text-primary mb-2">Developer Entrance</h4>
            <p className="text-xs text-slate-500 mb-4 font-medium">
              Enter your passcode to sign in via Google and access administrative/dev tools.
            </p>
            <form onSubmit={handleDevPasswordSubmit} className="flex flex-col gap-3">
              <input
                type="password"
                placeholder="Passcode Entry"
                value={devPasswordInput}
                onChange={(e) => setDevPasswordInput(e.target.value)}
                className="px-4 h-11 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:border-amber-400 transition"
                required
                autoFocus
              />
              <div className="flex items-center gap-2 justify-end mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowDevPasswordPrompt(false);
                    setDevPasswordInput('');
                  }}
                  className="px-4 h-9 text-xs font-bold uppercase tracking-wider text-slate-500 rounded-lg hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 h-9 text-xs font-bold uppercase tracking-wider text-white bg-primary rounded-lg shadow-md shadow-primary/10 transition hover:bg-primary/90"
                >
                  Verify Passcode
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
