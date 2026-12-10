import React, { useState, useEffect, useMemo } from 'react';
import OpportunityCard from './OpportunityCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Search, RotateCcw, Sparkles, SlidersHorizontal, Loader2 } from 'lucide-react';
import { Opportunity, UserProfile } from '../../types';
import { loadCatalogWithLiveOverlay } from '../../services/opportunityService';
import { CATALOG_SUBJECTS, CATALOG_TYPES } from '../../lib/opportunityUtils';
import { AdSlot } from '../ads/AdSlot';

interface OpportunityFeedProps {
  profile?: UserProfile;
  savedIds?: Set<string>;
  onSaveOpportunity?: (opp: Opportunity) => Promise<void>;
  onRequireAuth?: () => void;
}

type SortOption = 'featured' | 'rating' | 'reviews' | 'az';

export function OpportunityFeed({
  profile,
  savedIds,
  onSaveOpportunity,
  onRequireAuth,
}: OpportunityFeedProps) {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(24);

  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [costFilter, setCostFilter] = useState('all');
  const [formatFilter, setFormatFilter] = useState('all');
  const [internationalFilter, setInternationalFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  useEffect(() => {
    let active = true;
    loadCatalogWithLiveOverlay()
      .then((data) => {
        if (active) {
          setOpportunities(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Failed to load opportunities:', err);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const subjectOptions = useMemo(() => {
    const dynamic = new Set<string>(CATALOG_SUBJECTS);
    opportunities.forEach((o) => {
      if (o.subject) dynamic.add(o.subject);
    });
    return Array.from(dynamic);
  }, [opportunities]);

  const typeOptions = useMemo(() => {
    const dynamic = new Set<string>(CATALOG_TYPES);
    opportunities.forEach((o) => {
      if (o.type) dynamic.add(o.type);
    });
    return Array.from(dynamic);
  }, [opportunities]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const userInterests = new Set(
      (profile?.academicBaseline?.subjectInterests || []).map((s) => s.toLowerCase())
    );

    const matches = opportunities.filter((opp) => {
      if (q) {
        const hay = `${opp.title} ${opp.organizationName || ''} ${opp.description} ${opp.subject} ${opp.type} ${opp.fullState || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (subjectFilter !== 'all' && opp.subject !== subjectFilter) return false;
      if (typeFilter !== 'all' && opp.type !== typeFilter) return false;
      if (costFilter === 'free' && !opp.cost.toLowerCase().includes('free')) return false;
      if (costFilter === 'paid' && opp.cost.toLowerCase().includes('free')) return false;
      if (formatFilter !== 'all' && opp.format !== formatFilter) return false;
      if (
        internationalFilter === 'international' &&
        !(opp.international || '').toLowerCase().includes('international')
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...matches];
    if (sortBy === 'rating') {
      sorted.sort((a, b) => (b.overallRating || 0) - (a.overallRating || 0) || (b.reviewCount || 0) - (a.reviewCount || 0));
    } else if (sortBy === 'reviews') {
      sorted.sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0) || (b.overallRating || 0) - (a.overallRating || 0));
    } else if (sortBy === 'az') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (userInterests.size > 0) {
      sorted.sort((a, b) => {
        const aHit = userInterests.has(a.subject.toLowerCase()) ? 1 : 0;
        const bHit = userInterests.has(b.subject.toLowerCase()) ? 1 : 0;
        return bHit - aHit || (b.reviewCount || 0) - (a.reviewCount || 0);
      });
    } else {
      sorted.sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0));
    }

    return sorted;
  }, [
    opportunities,
    searchQuery,
    subjectFilter,
    typeFilter,
    costFilter,
    formatFilter,
    internationalFilter,
    sortBy,
    profile,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    subjectFilter !== 'all' ||
    typeFilter !== 'all' ||
    costFilter !== 'all' ||
    formatFilter !== 'all' ||
    internationalFilter !== 'all' ||
    sortBy !== 'featured';

  const resetFilters = () => {
    setSearchQuery('');
    setSubjectFilter('all');
    setTypeFilter('all');
    setCostFilter('all');
    setFormatFilter('all');
    setInternationalFilter('all');
    setSortBy('featured');
    setVisibleCount(24);
  };

  if (loading) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm font-medium">Loading curated extracurricular opportunities...</p>
      </div>
    );
  }

  const visibleOpportunities = filtered.slice(0, visibleCount);
  const feedSlot = import.meta.env.VITE_ADSENSE_SLOT_FEED;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            {opportunities.length.toLocaleString()} Verified Extracurriculars
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-medium text-foreground">
            Discover Opportunities
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-2xl">
            Search internships, summer programs, competitions, and research experiences. Click any listing to read student reviews or save it to your dashboard.
          </p>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="p-4 sm:p-5 rounded-3xl bg-card border border-border/70 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted-foreground absolute left-4 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(24);
              }}
              placeholder="Search by program name, university, subject, state, or keyword..."
              className="pl-11 h-11 rounded-2xl bg-background"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={subjectFilter}
              onValueChange={(v) => {
                setSubjectFilter(v || 'all');
                setVisibleCount(24);
              }}
            >
              <SelectTrigger className="w-[150px] h-11 rounded-2xl">
                <SelectValue placeholder="Subject" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subjects</SelectItem>
                {subjectOptions.map((subj) => (
                  <SelectItem key={subj} value={subj}>
                    {subj}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v || 'all');
                setVisibleCount(24);
              }}
            >
              <SelectTrigger className="w-[135px] h-11 rounded-2xl">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {typeOptions.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={costFilter}
              onValueChange={(v) => {
                setCostFilter(v || 'all');
                setVisibleCount(24);
              }}
            >
              <SelectTrigger className="w-[115px] h-11 rounded-2xl">
                <SelectValue placeholder="Cost" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Costs</SelectItem>
                <SelectItem value="free">Free</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={formatFilter}
              onValueChange={(v) => {
                setFormatFilter(v || 'all');
                setVisibleCount(24);
              }}
            >
              <SelectTrigger className="w-[130px] h-11 rounded-2xl">
                <SelectValue placeholder="Format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Formats</SelectItem>
                <SelectItem value="In-person">In-person</SelectItem>
                <SelectItem value="Online">Online / Remote</SelectItem>
                <SelectItem value="Hybrid">Hybrid</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={internationalFilter}
              onValueChange={(v) => {
                setInternationalFilter(v || 'all');
                setVisibleCount(24);
              }}
            >
              <SelectTrigger className="w-[145px] h-11 rounded-2xl">
                <SelectValue placeholder="Eligibility" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Students</SelectItem>
                <SelectItem value="international">International Open</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={sortBy}
              onValueChange={(v) => setSortBy((v as SortOption) || 'featured')}
            >
              <SelectTrigger className="w-[145px] h-11 rounded-2xl">
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="featured">Recommended</SelectItem>
                <SelectItem value="rating">Highest Rated</SelectItem>
                <SelectItem value="reviews">Most Reviewed</SelectItem>
                <SelectItem value="az">Title (A–Z)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground pt-1">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              Showing <strong>{visibleOpportunities.length}</strong> of{' '}
              <strong>{filtered.length.toLocaleString()}</strong> matching opportunities
              {filtered.length !== opportunities.length
                ? ` (${opportunities.length.toLocaleString()} total)`
                : ''}
            </span>
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters} className="h-7 px-2.5 text-xs">
              <RotateCcw className="w-3 h-3 mr-1" /> Reset filters
            </Button>
          )}
        </div>
      </div>

      {/* Results Grid with In-Feed Ad Placements */}
      {filtered.length === 0 ? (
        <div className="p-12 rounded-3xl border border-dashed border-border text-center space-y-4">
          <p className="text-lg font-serif font-medium text-foreground">
            No opportunities matched your current filters.
          </p>
          <p className="text-sm text-muted-foreground">
            Try clearing a filter or searching with broader keywords.
          </p>
          <Button variant="outline" onClick={resetFilters} className="rounded-full">
            Reset all filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleOpportunities.map((opp, index) => (
            <React.Fragment key={opp.id}>
              <OpportunityCard
                opportunity={opp}
                isSaved={savedIds?.has(opp.id) ?? false}
                onSave={onSaveOpportunity}
                onRequireAuth={onRequireAuth}
              />
              {(index + 1) % 12 === 0 && (
                <div className="col-span-1 md:col-span-2 lg:col-span-3">
                  <AdSlot slot={feedSlot} format="fluid" />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      )}

      {visibleCount < filtered.length && (
        <div className="flex justify-center pb-12">
          <Button
            onClick={() => setVisibleCount((prev) => prev + 24)}
            className="rounded-full px-8 py-6 text-base"
          >
            Load More Opportunities ({filtered.length - visibleCount} remaining)
          </Button>
        </div>
      )}
    </div>
  );
}
