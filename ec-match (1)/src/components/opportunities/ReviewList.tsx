import { useMemo, useState } from 'react';
import { Review, REVIEW_METRICS, REVIEW_METRIC_LABELS } from '../../types';
import { Star, ArrowUpDown, Filter, Clock, Edit2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface ReviewListProps {
  reviews: Review[];
  viewerUid: string | null;
  onEditMyReview?: () => void;
}

type SortBy = 'newest' | 'oldest' | 'rating-high' | 'rating-low';
type StarFilter = 'all' | 1 | 2 | 3 | 4 | 5;

const STAR_OPTIONS: StarFilter[] = ['all', 5, 4, 3, 2, 1];

function renderStars(rating: number) {
  const stars = [];
  for (let i = 1; i <= 5; i++) {
    stars.push(
      <Star
        key={i}
        className={`w-3.5 h-3.5 ${rating >= i ? 'fill-yellow-400 text-yellow-400' : 'text-slate-300 dark:text-slate-600'
          }`}
      />
    );
  }
  return stars;
}

const SORT_LABELS: Record<SortBy, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  'rating-high': 'Highest rated',
  'rating-low': 'Lowest rated',
};

export function ReviewList({ reviews, viewerUid, onEditMyReview }: ReviewListProps) {
  const [sortBy, setSortBy] = useState<SortBy>('newest');
  const [starFilter, setStarFilter] = useState<StarFilter>('all');

  const filteredAndSorted = useMemo(() => {
    let list = [...reviews];
    if (starFilter !== 'all') {
      list = list.filter((r) => r.rating >= starFilter);
    }
    list.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === 'rating-high') {
        return b.rating - a.rating || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'rating-low') {
        return a.rating - b.rating || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return 0;
    });
    return list;
  }, [reviews, sortBy, starFilter]);

  if (reviews.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        No student reviews yet. Be the first to share your experience!
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <Select
            value={starFilter === 'all' ? 'all' : String(starFilter)}
            onValueChange={(v) => setStarFilter(!v || v === 'all' ? 'all' : (Number(v) as StarFilter))}
          >
            <SelectTrigger aria-label="Filter reviews by stars" className="w-36">
              <SelectValue placeholder="All stars">
                {starFilter === 'all' ? 'All stars' : starFilter === 5 ? '5 stars' : `${starFilter}+ stars`}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {STAR_OPTIONS.map((s) => (
                <SelectItem key={s} value={s === 'all' ? 'all' : String(s)}>
                  {s === 'all' ? 'All stars' : s === 5 ? '5 stars' : `${s}+ stars`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 sm:ml-auto">
          <ArrowUpDown className="w-4 h-4 text-muted-foreground" />
          <Select value={sortBy} onValueChange={(v) => setSortBy((v as SortBy) || 'newest')}>
            <SelectTrigger aria-label="Sort reviews" className="w-40">
              <SelectValue placeholder="Sort">
                {SORT_LABELS[sortBy] ?? 'Newest first'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="rating-high">Highest rated</SelectItem>
              <SelectItem value="rating-low">Lowest rated</SelectItem>
            </SelectContent>
          </Select>
          {(sortBy !== 'newest' || starFilter !== 'all') && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSortBy('newest');
                setStarFilter('all');
              }}
            >
              <Clock className="w-3 h-3 mr-1" /> Reset
            </Button>
          )}
        </div>
      </div>

      {filteredAndSorted.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          No reviews match your star filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAndSorted.map((review) => {
            const isOwner = review.userId === viewerUid;
            return (
              <div key={review.id || review.userId} className="p-4 bg-card border border-border rounded-2xl space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <span className="text-sm font-medium text-foreground">{review.userName}</span>
                    {isOwner && (
                      <span className="ml-2 text-xs text-primary font-medium">· Your review</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Class / Year: {review.yearParticipated}</span>
                    {isOwner && onEditMyReview && (
                      <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={onEditMyReview}>
                        <Edit2 className="w-3 h-3 mr-1" /> Edit
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5">{renderStars(review.rating)}</div>
                  <span className="text-sm font-medium text-foreground">{review.title}</span>
                </div>

                {review.body && (
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                    {review.body}
                  </p>
                )}

                {review.metrics && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {REVIEW_METRICS.map((m) => (
                      <span
                        key={m}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground"
                      >
                        {REVIEW_METRIC_LABELS[m]}: {review.metrics[m] ?? 0}/5
                      </span>
                    ))}
                  </div>
                )}

                <div className="text-xs text-muted-foreground pt-1">
                  {new Date(review.createdAt).toLocaleDateString()}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
