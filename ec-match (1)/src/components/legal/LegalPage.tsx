import { Button } from '@/components/ui/button';
import { ArrowLeft, Shield, FileText, Info, Mail } from 'lucide-react';

export type LegalPageType = 'privacy' | 'terms' | 'about' | 'contact';

interface LegalPageProps {
  page: LegalPageType;
  onBack: () => void;
  onBrowse?: () => void;
}

export function LegalPage({ page, onBack, onBrowse }: LegalPageProps) {
  return (
    <div className="max-w-3xl mx-auto py-8 px-4 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" onClick={onBack} className="rounded-full gap-2">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        {onBrowse && (
          <Button variant="outline" onClick={onBrowse} className="rounded-full">
            Browse Opportunities
          </Button>
        )}
      </div>

      {page === 'privacy' && (
        <article className="space-y-6 bg-card border border-border/60 rounded-3xl p-6 sm:p-10 shadow-sm">
          <div className="flex items-center gap-3 text-primary">
            <Shield className="w-6 h-6" />
            <h1 className="text-3xl font-serif font-medium text-foreground">Privacy Policy</h1>
          </div>
          <p className="text-xs text-muted-foreground">Last updated: December 2026</p>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-lg font-serif font-medium text-foreground">1. Information We Collect</h2>
            <p>
              EC Match collects only the information needed to provide our extracurricular discovery and application-tracking service:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Waitlist Signups:</strong> Email addresses voluntarily submitted through our waitlist form.
              </li>
              <li>
                <strong>Account & Profile Data:</strong> When you sign in with Google (via Firebase Authentication), we store your name, email address, and optional academic/portfolio preferences in Cloud Firestore.
              </li>
              <li>
                <strong>Reviews & Saved Opportunities:</strong> Star ratings, written testimonials, and application tracking statuses you choose to save or publish.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-lg font-serif font-medium text-foreground">
              2. Google AdSense & Third-Party Advertising Cookies
            </h2>
            <p>
              EC Match uses <strong>Google AdSense</strong> to display advertisements and keep our database of 1,142+ student extracurricular opportunities free to browse.
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s prior visits to this website or other websites.
              </li>
              <li>
                Google&apos;s use of advertising cookies (such as the DoubleClick cookie) enables it and its partners to serve ads based on your visit to EC Match and/or other sites on the Internet.
              </li>
              <li>
                You may opt out of personalized advertising by visiting{' '}
                <a
                  href="https://adssettings.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline"
                >
                  Google Ads Settings
                </a>{' '}
                or opt out of third-party vendor cookie use at{' '}
                <a
                  href="https://optout.aboutads.info"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline"
                >
                  aboutads.info
                </a>
                .
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-lg font-serif font-medium text-foreground">3. Student Privacy, Security &amp; Deletion</h2>
            <p>
              EC Match is designed for high school students (ages 13+) and does not knowingly collect personal information from children under 13. We do not sell your personal email or academic profile to third parties. Public student reviews display your chosen display name, rating, and testimonial. You may delete your own reviews at any time from the opportunity details panel or request full account deletion via our Contact page.
            </p>
          </section>
        </article>
      )}

      {page === 'terms' && (
        <article className="space-y-6 bg-card border border-border/60 rounded-3xl p-6 sm:p-10 shadow-sm">
          <div className="flex items-center gap-3 text-primary">
            <FileText className="w-6 h-6" />
            <h1 className="text-3xl font-serif font-medium text-foreground">Terms of Service</h1>
          </div>
          <p className="text-xs text-muted-foreground">Last updated: December 2026</p>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-lg font-serif font-medium text-foreground">1. Acceptance of Terms</h2>
            <p>
              By accessing or using EC Match, you agree to these Terms of Service. EC Match provides informational listings of internships, summer programs, competitions, and research opportunities for students.
            </p>
          </section>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-lg font-serif font-medium text-foreground">2. Program Accuracy & External Links</h2>
            <p>
              Program deadlines, tuition/stipends, and eligibility requirements are maintained for convenience, but official host websites remain the authoritative source. Always verify deadlines directly on the host organization&apos;s portal before applying.
            </p>
          </section>

          <section className="space-y-2 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-lg font-serif font-medium text-foreground">3. Student Reviews & Conduct</h2>
            <p>
              Reviews submitted to EC Match must reflect genuine experiences and must not contain spam, harassment, hate speech, or personally identifiable information of other students. We reserve the right to remove reviews that violate these standards.
            </p>
          </section>
        </article>
      )}

      {page === 'about' && (
        <article className="space-y-6 bg-card border border-border/60 rounded-3xl p-6 sm:p-10 shadow-sm">
          <div className="flex items-center gap-3 text-primary">
            <Info className="w-6 h-6" />
            <h1 className="text-3xl font-serif font-medium text-foreground">About EC Match</h1>
          </div>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            EC Match helps high school students discover, evaluate, and track meaningful extracurricular opportunities—from STEM research internships and university summer academies to national competitions and community fellowships—all in one place.
          </p>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Our curated catalog of over 1,142 verified opportunities pairs structured filtering (by subject, cost, location, and format) with real student reviews and a personal application Kanban dashboard so students can plan ahead with confidence.
          </p>
        </article>
      )}

      {page === 'contact' && (
        <article className="space-y-6 bg-card border border-border/60 rounded-3xl p-6 sm:p-10 shadow-sm">
          <div className="flex items-center gap-3 text-primary">
            <Mail className="w-6 h-6" />
            <h1 className="text-3xl font-serif font-medium text-foreground">Contact Us</h1>
          </div>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Have a question about an extracurricular listing, want to submit a new program, or need help with your account or privacy request?
          </p>
          <div className="p-5 rounded-2xl bg-muted/50 border border-border/60 space-y-2 text-sm">
            <p>
              <strong>Support & Listing Updates:</strong>{' '}
              <a href="mailto:team@ecmatch.org" className="text-primary underline">
                team@ecmatch.org
              </a>
            </p>
            <p>
              <strong>Platform URL:</strong>{' '}
              <a
                href="https://ecmatch.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                https://ecmatch.vercel.app
              </a>
            </p>
          </div>
        </article>
      )}
    </div>
  );
}
