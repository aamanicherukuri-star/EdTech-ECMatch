import { useState, useEffect, useCallback, useMemo } from 'react';
import { Opportunity, Review } from '../../types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  X,
  ExternalLink,
  Calendar,
  MapPin,
  DollarSign,
  Globe,
  CheckCircle2,
  Info,
  ArrowRight,
  BookmarkPlus,
  Building2,
  Sun,
} from 'lucide-react';
import { motion } from 'motion/react';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { RatingSummary } from './RatingSummary';
import { ReviewList } from './ReviewList';
import { ReviewModal } from './ReviewModal';
import { subscribeReviews, getMyReview } from '../../services/reviewService';
import {
  EMPTY_RATING_BREAKDOWN,
  getSafeExternalUrl,
  normalizeOpportunity,
  openSafeExternalUrl,
} from '../../lib/opportunityUtils';
import { AdSlot } from '../ads/AdSlot';

interface OpportunityDetailsProps {
  opportunity: Opportunity | Record<string, unknown>;
  onClose: () => void;
  isSaved?: boolean;
  onSave?: (opp: Opportunity) => Promise<void>;
  onRequireAuth?: () => void;
}

export function OpportunityDetails({
  opportunity,
  onClose,
  isSaved = false,
  onSave,
  onRequireAuth,
}: OpportunityDetailsProps) {
  const opp = useMemo(() => normalizeOpportunity(opportunity), [opportunity]);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [myReview, setMyReview] = useState<Review | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localSaved, setLocalSaved] = useState(isSaved);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [aggregates, setAggregates] = useState({
    overallRating: opp.overallRating ?? 0,
    reviewCount: opp.reviewCount ?? 0,
    ratingBreakdown: opp.ratingBreakdown ?? { ...EMPTY_RATING_BREAKDOWN },
    averages: {
      overallExperience: opp.avgOverallExperience ?? 0,
      competitivenessPrestige: opp.avgCompetitivenessPrestige ?? 0,
      timeCommitment: opp.avgTimeCommitment ?? 0,
      mentorshipSupport: opp.avgMentorshipSupport ?? 0,
      collegeAppImpact: opp.avgCollegeAppImpact ?? 0,
    },
  });

  useEffect(() => {
    setLocalSaved(isSaved);
  }, [isSaved]);

  useEffect(() => {
    setAggregates({
      overallRating: opp.overallRating ?? 0,
      reviewCount: opp.reviewCount ?? 0,
      ratingBreakdown: opp.ratingBreakdown ?? { ...EMPTY_RATING_BREAKDOWN },
      averages: {
        overallExperience: opp.avgOverallExperience ?? 0,
        competitivenessPrestige: opp.avgCompetitivenessPrestige ?? 0,
        timeCommitment: opp.avgTimeCommitment ?? 0,
        mentorshipSupport: opp.avgMentorshipSupport ?? 0,
        collegeAppImpact: opp.avgCollegeAppImpact ?? 0,
      },
    });
  }, [opp]);

  const refreshMyReview = useCallback(async () => {
    try {
      const currentUser = auth.currentUser;
      if (currentUser) {
        const my = await getMyReview(opp.id, currentUser.uid);
        setMyReview(my);
      } else {
        setMyReview(null);
      }
    } catch (e) {
      console.warn('Could not load my review:', e);
    }
  }, [opp.id]);

  useEffect(() => {
    const unsubscribeParent = onSnapshot(
      doc(db, 'extracurriculars', opp.id),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setAggregates({
            overallRating: data.overallRating ?? 0,
            reviewCount: data.reviewCount ?? 0,
            ratingBreakdown: data.ratingBreakdown ?? { ...EMPTY_RATING_BREAKDOWN },
            averages: {
              overallExperience: data.avgOverallExperience ?? 0,
              competitivenessPrestige: data.avgCompetitivenessPrestige ?? 0,
              timeCommitment: data.avgTimeCommitment ?? 0,
              mentorshipSupport: data.avgMentorshipSupport ?? 0,
              collegeAppImpact: data.avgCollegeAppImpact ?? 0,
            },
          });
        }
      },
      (err) => console.warn('Could not subscribe to aggregate ratings:', err)
    );

    const unsubscribeReviews = subscribeReviews(opp.id, (list) => {
      setReviews(list);
    });

    refreshMyReview();

    return () => {
      unsubscribeParent();
      unsubscribeReviews();
    };
  }, [opp.id, refreshMyReview]);

  const handleReviewSaved = useCallback(() => {
    setModalOpen(false);
    refreshMyReview();
  }, [refreshMyReview]);

  const handleSaveClick = async () => {
    if (!auth.currentUser) {
      onRequireAuth?.();
      return;
    }
    if (localSaved || !onSave) return;
    setSaveError(null);
    setSaving(true);
    try {
      await onSave(opp);
      setLocalSaved(true);
    } catch (err) {
      console.error('Error saving opportunity from details:', err);
      setSaveError('Could not save to dashboard. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const safeUrl = getSafeExternalUrl(opp.url);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 16 }}
        className="bg-card border border-border w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-[32px] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-slate-900 dark:bg-slate-800 p-6 sm:p-8 flex flex-col justify-end shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close details"
            className="absolute top-4 right-4 text-white/70 hover:text-white hover:bg-white/10 rounded-full"
          >
            <X className="w-5 h-5" />
          </Button>
          <div className="space-y-2 pr-10">
            <div className="flex flex-wrap gap-2">
              <Badge className="bg-white/15 text-white border-none">{opp.type}</Badge>
              <Badge className="bg-white/15 text-white border-none">{opp.subject}</Badge>
              {opp.season && <Badge className="bg-amber-400/20 text-amber-200 border-none">{opp.season}</Badge>}
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-medium text-white leading-snug">
              {opp.title}
            </h2>
            {opp.organizationName && (
              <p className="text-sm text-white/80 flex items-center gap-1.5">
                <Building2 className="w-4 h-4" />
                {opp.organizationName}
                {opp.organizationType ? ` · ${opp.organizationType}` : ''}
              </p>
            )}
          </div>
        </div>

        {/* Scrollable Body (Details + Reviews + Ad) */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            <div className="p-3.5 bg-muted rounded-2xl space-y-1">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Format</p>
              <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate">{opp.format}</span>
              </div>
            </div>
            <div className="p-3.5 bg-muted rounded-2xl space-y-1">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Cost</p>
              <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <DollarSign className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate">{opp.cost}</span>
              </div>
            </div>
            <div className="p-3.5 bg-muted rounded-2xl space-y-1">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Location</p>
              <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate">{opp.location || 'Remote'}</span>
              </div>
            </div>
            <div className="p-3.5 bg-muted rounded-2xl space-y-1">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Eligibility</p>
              <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate">{opp.international || opp.ageGroup}</span>
              </div>
            </div>
            <div className="p-3.5 bg-muted rounded-2xl space-y-1 col-span-2 sm:col-span-1">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Deadline</p>
              <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                {opp.season ? (
                  <Sun className="w-3.5 h-3.5 text-primary shrink-0" />
                ) : (
                  <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                )}
                <span className="truncate">{opp.deadline}</span>
              </div>
            </div>
          </div>

          {opp.rationale && (
            <div className="space-y-2">
              <h3 className="text-lg font-serif font-medium flex items-center gap-2">
                <Info className="w-4 h-4 text-primary" />
                Overview Highlight
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed italic">"{opp.rationale}"</p>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-lg font-serif font-medium">Description</h3>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">{opp.description}</p>
          </div>

          {opp.materials.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-lg font-serif font-medium">Required Materials</h3>
              <div className="flex flex-wrap gap-2">
                {opp.materials.map((m, i) => (
                  <Badge key={i} variant="outline" className="rounded-full px-4 py-1 border-border/60">
                    <CheckCircle2 className="w-3 h-3 mr-2 text-emerald-500" />
                    {m}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Student Reviews Section (inside scrollable container) */}
          <div className="space-y-6 pt-6 border-t border-border">
            <RatingSummary
              overallRating={aggregates.overallRating}
              reviewCount={aggregates.reviewCount}
              ratingBreakdown={aggregates.ratingBreakdown}
              averages={aggregates.averages}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xl font-serif font-medium">
                Student Reviews ({aggregates.reviewCount})
              </h3>
              <ReviewModal
                open={modalOpen}
                onOpenChange={setModalOpen}
                opportunityId={opp.id}
                opportunityTitle={opp.title}
                existingReview={myReview}
                onReviewSaved={handleReviewSaved}
                onRequireAuth={onRequireAuth}
              />
            </div>

            <ReviewList
              reviews={reviews}
              viewerUid={auth.currentUser?.uid ?? null}
              onEditMyReview={() => setModalOpen(true)}
            />
          </div>

          <AdSlot
            slot={import.meta.env.VITE_ADSENSE_SLOT_DETAILS}
            format="horizontal"
            className="mt-4"
          />
        </div>

        {/* Sticky Footer Actions */}
        <div className="p-5 sm:p-6 border-t border-border bg-muted/30 flex flex-col gap-2 shrink-0">
          {saveError && (
            <p className="text-xs font-medium text-destructive text-center">{saveError}</p>
          )}
          <div className="flex flex-col sm:flex-row gap-3">
          {onSave && (
            <Button
              onClick={handleSaveClick}
              disabled={saving || localSaved}
              className={`rounded-full h-11 px-6 gap-2 ${localSaved
                ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                : 'bg-primary text-primary-foreground hover:bg-primary/90'
                }`}
            >
              {localSaved ? <CheckCircle2 className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
              {localSaved ? 'Saved to Dashboard' : 'Save to Dashboard'}
            </Button>
          )}
          <Button
            className="flex-1 rounded-full h-11 bg-slate-900 dark:bg-slate-100 dark:text-slate-900 gap-2"
            disabled={!safeUrl}
            onClick={() => openSafeExternalUrl(opp.url)}
          >
            Official Website
            <ExternalLink className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            className="flex-1 rounded-full h-11 border-border gap-2"
            disabled={!safeUrl}
            onClick={() => openSafeExternalUrl(opp.url)}
          >
            Apply / Portal
            <ArrowRight className="w-4 h-4" />
          </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
