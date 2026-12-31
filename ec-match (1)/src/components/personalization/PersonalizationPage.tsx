import { useState, useEffect, useRef } from 'react';
import { UserProfile, Opportunity } from '../../types';
import { curateOpportunitiesWithMeta } from '../../services/geminiService';
import { auth } from '../../lib/firebase';
import OpportunityCard from '../opportunities/OpportunityCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Sparkles,
  Send,
  Loader2,
  BrainCircuit,
  Trophy,
  Target,
  Star,
  MessageSquare,
  Menu,
  Plus,
  MoreVertical,
  Trash2,
  Edit2,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AdSlot } from '../ads/AdSlot';

interface PersonalizationPageProps {
  profile?: UserProfile;
  savedIds?: Set<string>;
  onSaveOpportunity?: (opp: Opportunity) => Promise<void>;
  onRequireAuth?: () => void;
}

interface Message {
  role: 'user' | 'ai';
  text: string;
  results?: Opportunity[];
}

interface ChatSession {
  id: string;
  name: string;
  messages: Message[];
  createdAt: number;
}

export function PersonalizationPage({
  profile,
  savedIds,
  onSaveOpportunity,
  onRequireAuth,
}: PersonalizationPageProps) {
  const storageScope = profile?.uid || auth.currentUser?.uid || 'guest';
  const sessionsKey = `chat_sessions_${storageScope}`;
  const currentSessionKey = `current_session_id_${storageScope}`;

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    try {
      const saved = localStorage.getItem(sessionsKey);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error('Error parsing chat_sessions', e);
      return [];
    }
  });

  const [currentSessionId, setCurrentSessionId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(currentSessionKey) || null;
    } catch {
      return null;
    }
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Opportunity[]>([]);
  const [showSidebar, setShowSidebar] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [tempName, setTempName] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(sessionsKey);
      const parsed = saved ? JSON.parse(saved) : [];
      setSessions(Array.isArray(parsed) ? parsed : []);
      setCurrentSessionId(localStorage.getItem(currentSessionKey) || null);
      setResults([]);
    } catch {
      setSessions([]);
      setCurrentSessionId(null);
      setResults([]);
    }
  }, [sessionsKey, currentSessionKey]);

  const currentSession =
    sessions.find((s) => s.id === currentSessionId) || (sessions.length > 0 ? sessions[0] : null);

  useEffect(() => {
    try {
      localStorage.setItem(sessionsKey, JSON.stringify(sessions));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [sessions, sessionsKey]);

  useEffect(() => {
    try {
      if (currentSessionId) {
        localStorage.setItem(currentSessionKey, currentSessionId);
      } else {
        localStorage.removeItem(currentSessionKey);
      }
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [currentSessionId, currentSessionKey]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [currentSession?.messages, loading]);

  const createNewChat = () => {
    const newSessionId = Date.now().toString();
    const newSession: ChatSession = {
      id: newSessionId,
      name: 'New Chat',
      messages: [
        {
          role: 'ai',
          text: "Welcome to your Personalization Space! Tell me what you're looking for—such as a subject, location, cost, or career goal—and I'll rank matches from our 1,142+ opportunity catalog.",
        },
      ],
      createdAt: Date.now(),
    };
    setSessions((prev) => [newSession, ...prev]);
    setCurrentSessionId(newSessionId);
    setResults([]);
    setShowSidebar(false);
  };

  const deleteSession = (id: string, e?: { stopPropagation?: () => void }) => {
    e?.stopPropagation?.();
    const newSessions = sessions.filter((s) => s.id !== id);
    setSessions(newSessions);
    try {
      localStorage.setItem(sessionsKey, JSON.stringify(newSessions));
    } catch {
      // Ignore storage errors
    }
    if (currentSessionId === id) {
      setCurrentSessionId(newSessions.length > 0 ? newSessions[0].id : null);
      if (newSessions.length === 0) setResults([]);
    }
  };

  const renameSession = (id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, name: trimmed } : s)));
    setRenamingId(null);
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    // Auto-minimize chat history so recommendations get full space
    setShowSidebar(false);

    let sessionId = currentSessionId;
    let allSessions = [...sessions];
    let session = allSessions.find((s) => s.id === sessionId);

    if (!session) {
      const newSession: ChatSession = {
        id: Date.now().toString(),
        name: input.slice(0, 30) + (input.length > 30 ? '...' : ''),
        messages: [],
        createdAt: Date.now(),
      };
      allSessions = [newSession, ...allSessions];
      sessionId = newSession.id;
      session = newSession;
      setCurrentSessionId(sessionId);
    }

    const userMsg = input;
    setInput('');

    const updatedMessages: Message[] = [
      ...(session.messages || []),
      { role: 'user', text: userMsg },
    ];

    const sessionsWithUserMsg = allSessions.map((s) =>
      s.id === sessionId ? { ...s, messages: updatedMessages } : s
    );
    setSessions(sessionsWithUserMsg);
    setLoading(true);

    try {
      const { items: curated, matchedQueryCount } = await curateOpportunitiesWithMeta(
        profile || ({} as UserProfile),
        userMsg
      );
      const aiText =
        matchedQueryCount > 0
          ? `Found ${matchedQueryCount.toLocaleString()} keyword match${matchedQueryCount === 1 ? '' : 'es'} in our catalog and ranked the top ${curated.length} opportunities for you.`
          : `I didn't find exact keyword matches for "${userMsg.trim()}", so here are ${curated.length} broad recommendations based on your profile and catalog ratings. Try terms like "CS", "biology", "free", or "summer".`;

      const aiMsg: Message = {
        role: 'ai',
        text: aiText,
        results: curated,
      };

      const finalSessions = sessionsWithUserMsg.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              messages: [...updatedMessages, aiMsg],
              name: s.name === 'New Chat' ? userMsg.slice(0, 30) + (userMsg.length > 30 ? '...' : '') : s.name,
            }
          : s
      );

      setSessions(finalSessions);
      setResults(curated);
    } catch (error) {
      console.error('Personalization error:', error);
      const errorMsg: Message = {
        role: 'ai',
        text: 'Sorry, I could not load the opportunity catalog right now. Please try again in a moment.',
      };
      setSessions(
        sessionsWithUserMsg.map((s) =>
          s.id === sessionId ? { ...s, messages: [...updatedMessages, errorMsg] } : s
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const loadECs = (opps: Opportunity[]) => {
    setResults(opps);
    setShowSidebar(false);
  };

  const top1 = results[0];
  const top3 = results.slice(1, 4);
  const next5 = results.slice(4, 9);
  const next10 = results.slice(9, 19);

  return (
    <div className="flex flex-col lg:flex-row gap-0 min-h-[70vh] lg:h-[calc(100vh-140px)] relative overflow-hidden bg-background border border-border/50 rounded-[32px] shadow-2xl">
      {/* Slide-over Chat History Drawer (never smushes recommendations) */}
      <AnimatePresence>
        {showSidebar && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSidebar(false)}
              className="absolute inset-0 bg-black/25 backdrop-blur-[1px] z-30"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-background/95 backdrop-blur-md border-r border-border flex flex-col overflow-hidden z-40 shadow-2xl"
            >
              <div className="p-5 border-b border-border/50 flex items-center justify-between shrink-0">
                <h3 className="font-serif font-medium text-foreground flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-primary" /> Chat History
                </h3>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={createNewChat}
                    title="New Chat"
                    className="rounded-full hover:bg-primary/10 text-primary h-8 w-8"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowSidebar(false)}
                    title="Minimize History"
                    className="rounded-full h-8 w-8"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="flex-1 min-h-0">
                <ScrollArea className="h-full overflow-hidden">
                  <div className="p-3 space-y-2">
                    {sessions.length === 0 && (
                      <div className="text-center py-10">
                        <p className="text-xs text-muted-foreground font-medium">No chat history yet</p>
                      </div>
                    )}
                    {sessions.map((session) => (
                      <div
                        key={session.id}
                        onClick={() => {
                          setCurrentSessionId(session.id);
                          const lastAiMsg = [...session.messages]
                            .reverse()
                            .find((m) => m.role === 'ai' && m.results);
                          if (lastAiMsg?.results) setResults(lastAiMsg.results);
                          else setResults([]);
                          setShowSidebar(false);
                        }}
                        className={`group relative flex items-center gap-2.5 p-3 rounded-2xl cursor-pointer transition-all ${
                          currentSessionId === session.id
                            ? 'bg-primary text-primary-foreground shadow-md'
                            : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <MessageSquare className="w-4 h-4 shrink-0" />

                        {renamingId === session.id ? (
                          <div className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                            <Input
                              autoFocus
                              value={tempName}
                              onChange={(e) => setTempName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') renameSession(session.id, tempName);
                                if (e.key === 'Escape') setRenamingId(null);
                              }}
                              onBlur={() => renameSession(session.id, tempName)}
                              className="h-7 py-0 px-2 text-sm bg-background text-foreground border-none"
                            />
                          </div>
                        ) : (
                          <span className="text-sm font-medium truncate flex-1">{session.name}</span>
                        )}

                        <div onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              className={`h-7 w-7 rounded-full flex items-center justify-center transition-all ${
                                currentSessionId === session.id
                                  ? 'text-primary-foreground hover:bg-white/20'
                                  : 'text-muted-foreground hover:text-foreground hover:bg-muted opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-xl z-50">
                              <DropdownMenuItem
                                onClick={() => {
                                  setRenamingId(session.id);
                                  setTempName(session.name);
                                }}
                              >
                                <Edit2 className="w-4 h-4 mr-2" /> Rename
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                className="focus:bg-destructive/10"
                                onClick={(e) => deleteSession(session.id, e as unknown as React.MouseEvent)}
                              >
                                <Trash2 className="w-4 h-4 mr-2" /> Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* AI Chat Column (stacks vertically on <lg, slim side pane on lg+) */}
      <div className="w-full lg:w-[350px] xl:w-[370px] shrink-0 flex flex-col bg-muted/10 border-b lg:border-b-0 lg:border-r border-border/50 h-[440px] lg:h-full overflow-hidden">
        <div className="px-4 py-3.5 border-b border-border/50 bg-background/60 backdrop-blur-md flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setShowSidebar(true)}
              title="Open chat history"
              className="rounded-full h-9 w-9 shrink-0 border-border/70"
            >
              <Menu className="w-4 h-4" />
            </Button>
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shadow-md shadow-primary/20 shrink-0">
              <BrainCircuit className="w-5 h-5 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif font-medium text-foreground text-sm sm:text-base truncate">
                AI Advisor
              </h3>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold truncate">
                Personalization
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {loading && <Loader2 className="w-4 h-4 animate-spin text-primary mr-1" />}
            <Button
              variant="ghost"
              size="icon"
              onClick={createNewChat}
              title="New chat"
              className="rounded-full h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <Plus className="w-4 h-4" />
            </Button>
            {currentSession && (
              <DropdownMenu>
                <DropdownMenuTrigger className="h-8 w-8 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground">
                  <MoreVertical className="w-4 h-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => {
                      setRenamingId(currentSession.id);
                      setTempName(currentSession.name);
                      setShowSidebar(true);
                    }}
                  >
                    <Edit2 className="w-4 h-4 mr-2" /> Rename Chat
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={(e) => deleteSession(currentSession.id, e as unknown as React.MouseEvent)}
                  >
                    <Trash2 className="w-4 h-4 mr-2" /> Delete Chat
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 bg-background/5 overflow-hidden">
          <ScrollArea className="h-full">
            <div className="p-4 sm:p-5 space-y-4">
              {(!currentSession || currentSession.messages.length === 0) && !loading && (
                <div className="bg-background border border-border px-4 py-3 rounded-2xl rounded-tl-none text-sm text-foreground leading-relaxed shadow-sm">
                  Tell me a subject, cost preference, format, or career goal and I&apos;ll rank matches from our 1,142+ opportunity catalog.
                </div>
              )}
              {currentSession?.messages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-tr-none'
                        : 'bg-background border border-border rounded-tl-none text-foreground'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.role === 'ai' && msg.results && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => loadECs(msg.results!)}
                      className="mt-2 rounded-full gap-1.5 text-xs font-semibold border-primary/30 text-primary hover:bg-primary/5 shadow-sm"
                    >
                      <Sparkles className="w-3 h-3 text-amber-500" /> View {msg.results.length} ECs
                    </Button>
                  )}
                </motion.div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-background border border-border px-4 py-3 rounded-2xl rounded-tl-none shadow-sm">
                    <div className="flex gap-1.5">
                      <span className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" />
                      <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce [animation-delay:0.2s]" />
                      <span className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:0.4s]" />
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} className="h-2" />
            </div>
          </ScrollArea>
        </div>

        <div className="p-4 bg-background/60 backdrop-blur-md border-t border-border/50 shrink-0">
          <div className="relative">
            <Input
              placeholder="Ask me anything..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              className="rounded-full pr-12 h-12 bg-background text-foreground border-border focus:ring-primary text-sm px-5 shadow-sm"
              disabled={loading}
            />
            <Button
              size="icon"
              onClick={handleSend}
              className="absolute right-1.5 top-1.5 rounded-full w-9 h-9 bg-primary text-primary-foreground hover:bg-primary/90 shadow-md"
              disabled={loading || !input.trim()}
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Results Segment (Full-room vertical scroll) */}
      <div className="flex-1 min-w-0 bg-muted/5 lg:h-full lg:overflow-hidden">
        <ScrollArea className="h-full">
          <div className="p-5 sm:p-8 space-y-12 pb-16">
            <AnimatePresence mode="wait">
              {results.length > 0 ? (
                <motion.div
                  key="results"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  className="space-y-12 max-w-5xl mx-auto"
                >
                  {/* TOP 1 */}
                  <section className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 text-amber-500">
                        <div className="w-11 h-11 rounded-2xl bg-amber-500/10 flex items-center justify-center shrink-0">
                          <Star className="w-6 h-6 fill-current" />
                        </div>
                        <div>
                          <h2 className="text-2xl sm:text-3xl font-serif font-medium text-foreground">
                            The Ultimate Match
                          </h2>
                          <p className="text-muted-foreground text-xs sm:text-sm">
                            Best fit for your query and profile
                          </p>
                        </div>
                      </div>
                      <div className="self-start sm:self-center px-4 py-1.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-bold uppercase tracking-widest border border-amber-500/20">
                        Top Match
                      </div>
                    </div>
                    <div className="max-w-3xl">
                      <OpportunityCard
                        opportunity={top1}
                        isFeatured
                        isSaved={savedIds?.has(top1.id) ?? false}
                        onSave={onSaveOpportunity}
                        onRequireAuth={onRequireAuth}
                      />
                    </div>
                  </section>

                  {/* TOP 3 */}
                  {top3.length > 0 && (
                    <section className="space-y-6">
                      <div className="flex items-center gap-3 text-primary">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                          <Trophy className="w-5 h-5" />
                        </div>
                        <h2 className="text-2xl font-serif font-medium text-foreground">
                          Top Recommendations
                        </h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {top3.map((opp) => (
                          <OpportunityCard
                            key={opp.id}
                            opportunity={opp}
                            isSaved={savedIds?.has(opp.id) ?? false}
                            onSave={onSaveOpportunity}
                            onRequireAuth={onRequireAuth}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {/* STRONG CONTENDERS (stacked vertically for spacious cards) */}
                  {next5.length > 0 && (
                    <section className="space-y-6">
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                          <Target className="w-5 h-5" />
                        </div>
                        <h2 className="text-2xl font-serif font-medium text-foreground">
                          Strong Contenders
                        </h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {next5.map((opp) => (
                          <OpportunityCard
                            key={opp.id}
                            opportunity={opp}
                            isSaved={savedIds?.has(opp.id) ?? false}
                            onSave={onSaveOpportunity}
                            onRequireAuth={onRequireAuth}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {/* DISCOVERY POOL */}
                  {next10.length > 0 && (
                    <section className="space-y-6">
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                          <Sparkles className="w-5 h-5" />
                        </div>
                        <h2 className="text-2xl font-serif font-medium text-foreground">
                          Discovery Pool
                        </h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {next10.map((opp) => (
                          <OpportunityCard
                            key={opp.id}
                            opportunity={opp}
                            isSaved={savedIds?.has(opp.id) ?? false}
                            onSave={onSaveOpportunity}
                            onRequireAuth={onRequireAuth}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  <AdSlot slot={import.meta.env.VITE_ADSENSE_SLOT_FEED} format="horizontal" />
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="min-h-[420px] lg:h-[60vh] flex flex-col items-center justify-center text-center space-y-8 px-2"
                >
                  <div className="relative">
                    <div className="w-24 h-24 rounded-3xl bg-muted/50 flex items-center justify-center animate-pulse">
                      <MessageSquare className="w-12 h-12 text-muted-foreground/50" />
                    </div>
                    <div className="absolute -top-3 -right-3 w-10 h-10 rounded-2xl bg-primary flex items-center justify-center shadow-lg shadow-primary/30">
                      <Sparkles className="w-5 h-5 text-primary-foreground" />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <h2 className="text-3xl font-serif font-medium text-foreground">
                      {loading ? 'Analyzing your request...' : 'Start the Conversation'}
                    </h2>
                    <p className="text-muted-foreground max-w-md text-base leading-relaxed">
                      {loading
                        ? 'Matching your request against 1,142+ extracurricular opportunities.'
                        : 'Tell the AI Advisor what you are looking for to see personalized recommendations here.'}
                    </p>
                  </div>
                  {!loading && (
                    <div className="flex flex-wrap justify-center gap-3 max-w-xl">
                      {['Computer Science', 'Biology', 'Medicine', 'Free Summer Programs', 'Research'].map(
                        (tag) => (
                          <Button
                            key={tag}
                            variant="outline"
                            className="rounded-full px-5 py-2.5 text-sm hover:bg-primary hover:text-primary-foreground transition-all shadow-sm"
                            onClick={() => setInput(`Find me opportunities related to ${tag}`)}
                          >
                            {tag}
                          </Button>
                        )
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
