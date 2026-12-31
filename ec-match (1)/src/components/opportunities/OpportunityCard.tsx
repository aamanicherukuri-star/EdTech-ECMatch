import { useState, useMemo, useEffect } from 'react';
import { Opportunity } from '../../types';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2,
  Calendar,
  MapPin,
  DollarSign,
  Globe,
  ExternalLink,
  Star,
  BookmarkPlus,
  Loader2,
  Building2,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import { OpportunityDetails } from './OpportunityDetails';
import {
  getSafeExternalUrl,
  normalizeOpportunity,
  openSafeExternalUrl,
} from '../../lib/opportunityUtils';

interface OpportunityCardProps {
  opportunity: Opportunity | Record<string, unknown>;
  isFeatured?: boolean;
  isSaved?: boolean;
  onSave?: (opp: Opportunity) => Promise<void>;
  onRequireAuth?: () => void;
}

export default function OpportunityCard({
  opportunity,
  isFeatured = false,
  isSaved = false,
  onSave,
  onRequireAuth,
}: OpportunityCardProps) {
  const [saving, setSaving] = useState(false);
  const [optimisticSaved, setOptimisticSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (!isSaved) {
      setOptimisticSaved(false);
    }
  }, [isSaved]);

  const opp = useMemo(() => normalizeOpportunity(opportunity), [opportunity]);
  if (!opportunity) return null;

  const saved = isSaved || optimisticSaved;
  const safeUrl = getSafeExternalUrl(opp.url);

  const handleSave = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const user = auth.currentUser;
    if (!user) {
      onRequireAuth?.();
      return;
    }
    if (saved || !onSave) return;

    setSaveError(null);
    setSaving(true);
    try {
      await onSave(opp);
      setOptimisticSaved(true);
    } catch (error) {
      console.error('Error saving opportunity:', error);
      setSaveError('Failed to save. Check connection.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Card
        role="button"
        tabIndex={0}
        aria-label={`View details for ${opp.title}`}
        className={`group relative overflow-hidden transition-all duration-300 cursor-pointer h-full flex flex-col justify-between border border-border/60 shadow-sm hover:shadow-md hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isFeatured ? 'rounded-[32px] border-primary/30 shadow-xl bg-primary/5' : 'rounded-[28px] bg-card'
          }`}
        onClick={() => setShowDetails(true)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setShowDetails(true);
          }
        }}
      >
        <div>
          <CardHeader className="p-6 pb-3 space-y-3">
            <div className="flex justify-between items-start gap-2">
              <div className="flex flex-wrap gap-1.5">
                {opp.type && (
                  <Badge variant="secondary" className="rounded-full bg-muted text-muted-foreground border-none px-2.5 text-xs">
                    {opp.type}
                  </Badge>
                )}
                {opp.subject && (
                  <Badge variant="outline" className="rounded-full text-muted-foreground border-border px-2.5 text-xs">
                    {opp.subject}
                  </Badge>
                )}
              </div>

              {(opp.reviewCount || 0) > 0 && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-semibold shrink-0">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>{(opp.overallRating || 0).toFixed(1)}</span>
                  <span className="text-muted-foreground font-normal">({opp.reviewCount})</span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <h3
                className={`font-serif font-medium leading-snug group-hover:text-primary transition-colors text-foreground line-clamp-2 ${isFeatured ? 'text-2xl' : 'text-lg'
                  }`}
              >
                {opp.title}
              </h3>
              {opp.organizationName && (
                <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 truncate">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{opp.organizationName}</span>
                </p>
              )}
            </div>
          </CardHeader>

          <CardContent className="px-6 py-3 space-y-4">
            <div className="p-3.5 bg-muted/50 rounded-2xl border border-border/40">
              <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">
                {opp.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px] font-medium text-muted-foreground">
              <div className="flex items-center gap-1.5 truncate">
                <Calendar className="w-3.5 h-3.5 shrink-0 text-primary/70" />
                <span className="truncate">{opp.season || opp.deadline}</span>
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <DollarSign className="w-3.5 h-3.5 shrink-0 text-primary/70" />
                <span className="truncate">{opp.cost}</span>
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-primary/70" />
                <span className="truncate">{opp.location || opp.format}</span>
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <Globe className="w-3.5 h-3.5 shrink-0 text-primary/70" />
                <span className="truncate">{opp.international || opp.format}</span>
              </div>
            </div>
          </CardContent>
        </div>

        <CardFooter className="p-6 pt-3 flex flex-col gap-2 border-t-0 bg-transparent">
          <div className="w-full flex gap-2.5">
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving || saved}
              className={`flex-1 rounded-full h-10 text-xs sm:text-sm transition-all ${saved
                ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                : 'bg-foreground text-background hover:bg-foreground/90'
                }`}
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : saved ? (
                <CheckCircle2 className="w-4 h-4 mr-2" />
              ) : (
                <BookmarkPlus className="w-4 h-4 mr-2" />
              )}
              {saved ? 'Saved' : 'Add to Dashboard'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Open official website for ${opp.title}`}
              disabled={!safeUrl}
              className="rounded-full w-10 h-10 border-border/60 text-foreground shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                openSafeExternalUrl(opp.url);
              }}
            >
              <ExternalLink className="w-4 h-4" />
            </Button>
          </div>
          {saveError && (
            <p className="text-[11px] font-medium text-destructive w-full text-center">{saveError}</p>
          )}
        </CardFooter>
      </Card>

      {showDetails && (
        <OpportunityDetails
          opportunity={opp}
          onClose={() => setShowDetails(false)}
          isSaved={saved}
          onSave={
            onSave
              ? async (targetOpp) => {
                  await onSave(targetOpp);
                  setOptimisticSaved(true);
                }
              : undefined
          }
          onRequireAuth={onRequireAuth}
        />
      )}
    </>
  );
}
