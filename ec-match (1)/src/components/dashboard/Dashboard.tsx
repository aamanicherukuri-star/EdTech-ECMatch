import { useState } from 'react';
import { PipelineStatus, UserOpportunity, UserRanking } from '../../types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Download,
  Clock,
  Loader2,
  ChevronRight,
  ChevronLeft,
  Trash2,
  ExternalLink,
  Pencil,
  Check,
  X,
  Compass,
  Bookmark,
  Send,
  Trophy,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { OpportunityDetails } from '../opportunities/OpportunityDetails';
import { getSafeExternalUrl, openSafeExternalUrl } from '../../lib/opportunityUtils';
import { AdSlot } from '../ads/AdSlot';

const COLUMNS: PipelineStatus[] = ['Saved', 'In Progress', 'Applied', 'Completed'];

interface DashboardProps {
  opportunities: UserOpportunity[];
  loading: boolean;
  onUpdateOpportunity: (oppId: string, patch: Partial<UserOpportunity>) => Promise<void>;
  onRemoveOpportunity: (oppId: string) => Promise<void>;
  onExploreClick: () => void;
}

export function Dashboard({
  opportunities,
  loading,
  onUpdateOpportunity,
  onRemoveOpportunity,
  onExploreClick,
}: DashboardProps) {
  const [selectedOpp, setSelectedOpp] = useState<UserOpportunity | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [hoursInput, setHoursInput] = useState<string>('0');
  const [notesInput, setNotesInput] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const updateStatus = async (
    oppId: string,
    currentStatus: PipelineStatus,
    direction: 'next' | 'prev'
  ) => {
    const currentIndex = COLUMNS.indexOf(currentStatus);
    const nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    if (nextIndex < 0 || nextIndex >= COLUMNS.length) return;
    setActionError(null);
    try {
      await onUpdateOpportunity(oppId, { status: COLUMNS[nextIndex] });
    } catch (error) {
      console.error('Failed to update status:', error);
      setActionError('Could not move this item. Please check your connection and try again.');
    }
  };

  const updateRanking = async (oppId: string, newRanking: UserRanking) => {
    setActionError(null);
    try {
      await onUpdateOpportunity(oppId, { ranking: newRanking });
    } catch (error) {
      console.error('Failed to update ranking:', error);
      setActionError('Could not update priority ranking. Please try again.');
    }
  };

  const startEditing = (opp: UserOpportunity) => {
    setEditingId(opp.id);
    setConfirmDeleteId(null);
    setHoursInput(String(opp.hoursLogged ?? 0));
    setNotesInput(opp.impactSummary || opp.notes || '');
  };

  const saveEdit = async (oppId: string) => {
    setSavingEdit(true);
    setActionError(null);
    try {
      const parsedHours = Math.min(5000, Math.max(0, Number(hoursInput) || 0));
      await onUpdateOpportunity(oppId, {
        hoursLogged: parsedHours,
        impactSummary: notesInput.trim(),
        notes: notesInput.trim(),
      });
      setEditingId(null);
    } catch (error) {
      console.error('Failed to save opportunity edits:', error);
      setActionError('Could not save your edits. Please try again.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (opp: UserOpportunity) => {
    setActionError(null);
    try {
      await onRemoveOpportunity(opp.id);
      setConfirmDeleteId(null);
    } catch (error) {
      console.error('Failed to remove opportunity:', error);
      setActionError('Could not remove this item right now. Please try again.');
    }
  };

  const generatePortfolio = () => {
    const priorityMap: Record<UserRanking, number> = { Best: 0, Medium: 1, Low: 2 };
    const sorted = [...opportunities].sort(
      (a, b) => (priorityMap[a.ranking] ?? 1) - (priorityMap[b.ranking] ?? 1)
    );

    let portfolio = 'EXTRACURRICULAR PORTFOLIO\n';
    portfolio += '==========================\n\n';

    sorted.forEach((opp, index) => {
      portfolio += `${index + 1}. ${opp.title.toUpperCase()}\n`;
      if (opp.organizationName) portfolio += `Organization: ${opp.organizationName}\n`;
      portfolio += `Priority: ${opp.ranking}\n`;
      portfolio += `Type: ${opp.type} | Subject: ${opp.subject}\n`;
      portfolio += `Status: ${opp.status}\n`;

      if (opp.ranking === 'Best') {
        portfolio += `Description: ${opp.description || opp.rationale}\n`;
        portfolio += `Impact / Notes: ${opp.impactSummary || 'Significant contribution to the field.'}\n`;
        portfolio += `Hours Logged: ${opp.hoursLogged}h\n`;
      } else if (opp.ranking === 'Medium') {
        portfolio += `Description: ${opp.description || opp.rationale}\n`;
        if (opp.impactSummary) portfolio += `Notes: ${opp.impactSummary}\n`;
        portfolio += `Hours Logged: ${opp.hoursLogged}h\n`;
      } else {
        portfolio += `Brief: ${opp.title} - ${opp.type}\n`;
      }

      portfolio += '--------------------------\n\n';
    });

    const blob = new Blob([portfolio], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'EC-Match-Portfolio.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const getColumnItems = (status: PipelineStatus) =>
    opportunities.filter((o) => o.status === status);

  const totalHours = opportunities.reduce((sum, o) => sum + (Number(o.hoursLogged) || 0), 0);

  if (loading) {
    return (
      <div className="h-64 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-3xl sm:text-4xl font-serif font-medium text-foreground">
            Application Progress Dashboard
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Track your saved extracurriculars, log hours and notes, and export your portfolio.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onExploreClick} className="rounded-full gap-2">
            <Compass className="w-4 h-4" /> Browse More ECs
          </Button>
          <Button
            onClick={generatePortfolio}
            disabled={opportunities.length === 0}
            className="bg-primary text-primary-foreground rounded-full gap-2"
          >
            <Download className="w-4 h-4" /> Export Portfolio
          </Button>
        </div>
      </div>

      {/* Stats Summary */}
      {actionError && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{actionError}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setActionError(null)}
            className="p-1 rounded hover:bg-destructive/10"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-card border border-border/60 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Bookmark className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Tracked</p>
            <p className="text-2xl font-serif font-semibold">{opportunities.length}</p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-card border border-border/60 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">In Progress</p>
            <p className="text-2xl font-serif font-semibold">{getColumnItems('In Progress').length}</p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-card border border-border/60 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Applied / Done</p>
            <p className="text-2xl font-serif font-semibold">
              {getColumnItems('Applied').length + getColumnItems('Completed').length}
            </p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-card border border-border/60 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Hours Logged</p>
            <p className="text-2xl font-serif font-semibold">{totalHours}h</p>
          </div>
        </div>
      </div>

      {opportunities.length === 0 ? (
        <div className="p-12 rounded-3xl border border-dashed border-border text-center space-y-4 bg-card/50">
          <h2 className="text-2xl font-serif font-medium text-foreground">
            Your dashboard is empty
          </h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Browse our catalog of 1,142+ extracurricular opportunities and click "Add to Dashboard" to start tracking deadlines, hours, and application progress.
          </p>
          <Button onClick={onExploreClick} className="rounded-full px-8 h-11">
            <Compass className="w-4 h-4 mr-2" /> Explore Opportunities
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {COLUMNS.map((col, colIndex) => (
            <div key={col} className="space-y-4">
              <div className="flex items-center justify-between px-2">
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                  {col}
                </h3>
                <Badge variant="secondary" className="rounded-full bg-muted text-muted-foreground border-none">
                  {getColumnItems(col).length}
                </Badge>
              </div>

              <ScrollArea className="h-[580px] pr-3">
                <div className="space-y-4">
                  {getColumnItems(col).map((opp) => {
                    const isEditing = editingId === opp.id;
                    const safeUrl = getSafeExternalUrl(opp.url);

                    return (
                      <motion.div
                        key={opp.id}
                        layout
                        className="p-4 bg-card rounded-2xl shadow-sm border border-border/60 space-y-3 hover:border-primary/40 transition-all"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOpp(opp)}
                            className="text-left space-y-1 flex-1 min-w-0 group"
                          >
                            <h4 className="text-sm font-medium leading-snug text-foreground group-hover:text-primary transition-colors line-clamp-2">
                              {opp.title}
                            </h4>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {opp.organizationName || opp.subject} · {opp.cost}
                            </p>
                          </button>

                          <div className="flex gap-1 shrink-0">
                            {colIndex > 0 && (
                              <button
                                type="button"
                                aria-label={`Move ${opp.title} back`}
                                onClick={() => updateStatus(opp.id, opp.status, 'prev')}
                                className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                            )}
                            {colIndex < COLUMNS.length - 1 && (
                              <button
                                type="button"
                                aria-label={`Move ${opp.title} forward`}
                                onClick={() => updateStatus(opp.id, opp.status, 'next')}
                                className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="space-y-2 pt-2 border-t border-border/60">
                            <div className="flex items-center gap-2">
                              <label htmlFor={`hours-${opp.id}`} className="text-[11px] text-muted-foreground whitespace-nowrap">
                                Hours:
                              </label>
                              <Input
                                id={`hours-${opp.id}`}
                                type="number"
                                min={0}
                                max={5000}
                                value={hoursInput}
                                onChange={(e) => setHoursInput(e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                            <Textarea
                              aria-label={`Notes for ${opp.title}`}
                              value={notesInput}
                              onChange={(e) => setNotesInput(e.target.value)}
                              placeholder="Notes, deadline, or impact summary..."
                              rows={2}
                              className="text-xs"
                            />
                            <div className="flex justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => setEditingId(null)}
                              >
                                <X className="w-3 h-3 mr-1" /> Cancel
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={savingEdit}
                                className="h-7 px-2.5 text-xs"
                                onClick={() => saveEdit(opp.id)}
                              >
                                <Check className="w-3 h-3 mr-1" /> Save
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {opp.impactSummary && (
                              <p className="text-xs text-muted-foreground line-clamp-2 bg-muted/40 rounded-lg px-2.5 py-1.5">
                                {opp.impactSummary}
                              </p>
                            )}

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {opp.hoursLogged || 0}h
                                </span>
                                <button
                                  type="button"
                                  onClick={() => startEditing(opp)}
                                  className="inline-flex items-center gap-1 hover:text-primary transition-colors"
                                >
                                  <Pencil className="w-3 h-3" /> Edit
                                </button>
                              </div>

                              <div className="flex gap-1">
                                {(['Best', 'Medium', 'Low'] as UserRanking[]).map((r) => (
                                  <button
                                    key={r}
                                    type="button"
                                    onClick={() => updateRanking(opp.id, r)}
                                    className={`text-[9px] px-1.5 py-0.5 rounded-full border transition-all ${opp.ranking === r
                                      ? 'bg-primary text-primary-foreground border-primary'
                                      : 'bg-muted text-muted-foreground border-border'
                                      }`}
                                  >
                                    {r}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-border/40 text-xs">
                              <button
                                type="button"
                                onClick={() => setSelectedOpp(opp)}
                                className="text-primary font-medium hover:underline"
                              >
                                View & Reviews
                              </button>
                              <div className="flex items-center gap-1.5">
                                {safeUrl && (
                                  <button
                                    type="button"
                                    aria-label="Open application link"
                                    onClick={() => openSafeExternalUrl(opp.url)}
                                    className="p-1 text-muted-foreground hover:text-foreground rounded"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {confirmDeleteId === opp.id ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(opp)}
                                      className="px-2 py-0.5 text-[10px] font-semibold rounded bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      Remove
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Remove ${opp.title}`}
                                    onClick={() => setConfirmDeleteId(opp.id)}
                                    className="p-1 text-muted-foreground hover:text-destructive rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </motion.div>
                    );
                  })}

                  {getColumnItems(col).length === 0 && (
                    <div className="h-32 border-2 border-dashed border-border/50 rounded-2xl flex items-center justify-center">
                      <span className="text-xs text-muted-foreground font-medium">Empty</span>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </div>
          ))}
        </div>
      )}

      <AdSlot
        slot={import.meta.env.VITE_ADSENSE_SLOT_DASHBOARD}
        format="horizontal"
        className="mt-4"
      />

      {selectedOpp && (
        <OpportunityDetails
          opportunity={selectedOpp}
          onClose={() => setSelectedOpp(null)}
          isSaved={true}
        />
      )}
    </div>
  );
}
