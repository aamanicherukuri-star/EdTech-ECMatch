import { useState, useEffect } from 'react';
import { Star, Trash2, CheckCircle2, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { auth } from '@/lib/firebase';
import { submitReview, deleteReview } from '@/services/reviewService';
import { Review, REVIEW_METRICS, REVIEW_METRIC_LABELS } from '@/types';

interface ReviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  opportunityId: string;
  opportunityTitle: string;
  existingReview: Review | null;
  onReviewSaved: () => void;
  onRequireAuth?: () => void;
}

const INITIAL_METRICS: Record<string, number> = {
  overallExperience: 4,
  competitivenessPrestige: 4,
  timeCommitment: 3,
  mentorshipSupport: 4,
  collegeAppImpact: 4,
};

function StarRating({
  value,
  onChange,
  className = '',
}: {
  value: number;
  onChange: (v: number) => void;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const display = hover ?? value;

  return (
    <div
      className={`flex items-center gap-1 ${className}`}
      onMouseLeave={() => setHover(null)}
      role="radiogroup"
      aria-label="Rating"
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          onMouseEnter={() => setHover(star)}
          aria-label={`${star} stars`}
          className="p-1 focus:outline-none"
        >
          <Star
            className={`w-5 h-5 transition-colors ${
              display >= star ? 'fill-yellow-400 text-yellow-400' : 'text-slate-300 dark:text-slate-600'
            }`}
          />
        </button>
      ))}
    </div>
  );
}

export function ReviewModal({
  open,
  onOpenChange,
  opportunityId,
  opportunityTitle,
  existingReview,
  onReviewSaved,
  onRequireAuth,
}: ReviewModalProps) {
  const user = auth.currentUser;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    rating: existingReview?.rating ?? 4,
    metrics: { ...INITIAL_METRICS, ...existingReview?.metrics },
    title: existingReview?.title ?? '',
    body: existingReview?.body ?? '',
    yearParticipated: existingReview?.yearParticipated ?? new Date().getFullYear().toString(),
  });

  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      setConfirmingDelete(false);
      setForm({
        rating: existingReview?.rating ?? 4,
        metrics: { ...INITIAL_METRICS, ...existingReview?.metrics },
        title: existingReview?.title ?? '',
        body: existingReview?.body ?? '',
        yearParticipated: existingReview?.yearParticipated ?? new Date().getFullYear().toString(),
      });
    }
  }, [open, existingReview]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth?.();
      return;
    }

    const trimmedTitle = form.title.trim();
    const trimmedYear = form.yearParticipated.trim();
    if (!trimmedTitle) {
      setErrorMsg('Please enter a short headline for your review.');
      return;
    }
    if (!trimmedYear) {
      setErrorMsg('Please enter the year you participated.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await submitReview(opportunityId, user, {
        rating: form.rating,
        metrics: form.metrics as never,
        title: trimmedTitle,
        body: form.body,
        yearParticipated: trimmedYear,
      });
      onReviewSaved();
      onOpenChange(false);
    } catch (err) {
      console.error('Failed to save review:', err);
      setErrorMsg('Could not save your review. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !existingReview) return;
    setErrorMsg(null);
    setDeleting(true);
    try {
      await deleteReview(opportunityId, user.uid);
      setConfirmingDelete(false);
      onReviewSaved();
      onOpenChange(false);
    } catch (err) {
      console.error('Failed to delete review:', err);
      setErrorMsg('Could not delete your review right now.');
    } finally {
      setDeleting(false);
    }
  };

  if (!user) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="rounded-full"
        onClick={() => onRequireAuth?.()}
      >
        Sign in to Write a Review
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button variant="outline" size="sm" className="rounded-full" />}>
        {existingReview && existingReview.userId === user.uid ? 'Edit Your Review' : 'Write a Review'}
      </DialogTrigger>

      <DialogContent className="sm:max-w-[540px] max-h-[90vh] overflow-y-auto p-6 z-[130]">
        <DialogHeader className="pr-8">
          <DialogTitle>
            {existingReview && existingReview.userId === user.uid ? 'Edit Your Review' : 'Share Your Review'}
          </DialogTitle>
          <DialogDescription>{opportunityTitle}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-5 mt-2">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Overall rating</Label>
            <div className="flex items-center gap-2">
              <StarRating value={form.rating} onChange={(v) => setForm({ ...form, rating: v })} />
              <span className="text-xs text-muted-foreground">
                {form.rating} star{form.rating !== 1 ? 's' : ''}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Student experience breakdown</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {REVIEW_METRICS.map((metric) => (
                <div key={metric} className="space-y-1">
                  <Label className="text-xs text-muted-foreground">{REVIEW_METRIC_LABELS[metric]}</Label>
                  <StarRating
                    value={form.metrics[metric] ?? 3}
                    onChange={(v) => setForm({ ...form, metrics: { ...form.metrics, [metric]: v } })}
                    className="justify-start"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="review-title" className="text-sm font-medium">Review headline *</Label>
            <Input
              id="review-title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Life-changing research mentorship"
              maxLength={100}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="review-body" className="text-sm font-medium">Your written testimonial</Label>
            <Textarea
              id="review-body"
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              placeholder="Share what you learned, application tips, and whether you recommend it..."
              rows={4}
              maxLength={2000}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="review-year" className="text-sm font-medium">Year participated *</Label>
            <Input
              id="review-year"
              required
              value={form.yearParticipated}
              onChange={(e) => setForm({ ...form, yearParticipated: e.target.value })}
              placeholder="2026"
              maxLength={20}
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-destructive">{errorMsg}</p>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border">
            {existingReview && existingReview.userId === user.uid ? (
              confirmingDelete ? (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={handleDelete}
                    disabled={deleting || isSubmitting}
                    className="flex-1 sm:flex-initial"
                  >
                    {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirm delete'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmingDelete(false)}
                    disabled={deleting}
                    className="flex-1 sm:flex-initial"
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setConfirmingDelete(true)}
                  disabled={deleting || isSubmitting}
                  className="w-full sm:w-auto flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" /> Delete review
                </Button>
              )
            ) : (
              <div />
            )}

            <Button type="submit" disabled={isSubmitting || deleting} className="w-full sm:w-auto">
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mr-2" />
              )}
              {existingReview ? 'Save changes' : 'Submit review'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
