import { useState, useEffect } from 'react';
import { UserProfile } from '../../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { auth, db } from '../../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { Loader2, Save, User, GraduationCap, Briefcase, Heart, CheckCircle2, AlertCircle } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface ProfilePageProps {
  profile: UserProfile | null;
  onUpdate: (profile: UserProfile) => void;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export function ProfilePage({ profile, onUpdate }: ProfilePageProps) {
  const [loading, setLoading] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [formData, setFormData] = useState<Partial<UserProfile>>(profile || {});

  useEffect(() => {
    if (profile) setFormData(profile);
  }, [profile]);

  const handleSave = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setSaveMessage(null);

    const base: UserProfile = profile || {
      uid: auth.currentUser.uid,
      email: auth.currentUser.email || '',
      displayName: auth.currentUser.displayName || '',
      onboardingCompleted: true,
      createdAt: new Date().toISOString(),
    };

    const merged = stripUndefined<UserProfile>({
      ...base,
      ...formData,
      uid: base.uid,
      email: base.email,
      onboardingCompleted: Boolean(base.onboardingCompleted),
    });

    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await setDoc(userRef, merged, { merge: true });
      onUpdate(merged);
      setSaveMessage({ type: 'success', text: 'Profile saved successfully.' });
    } catch (error) {
      console.error('Error updating profile:', error);
      setSaveMessage({ type: 'error', text: 'Could not save your profile. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  if (!profile && !auth.currentUser) {
    return <div className="py-12 text-center text-muted-foreground">Please sign in to edit your profile.</div>;
  }

  return (
    <div className="w-full space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl sm:text-4xl font-serif font-medium text-foreground">Edit Profile</h1>
          <p className="text-sm sm:text-base text-muted-foreground">Customize your academic and personal identity.</p>
        </div>
        <Button type="button" onClick={handleSave} disabled={loading} className="rounded-full px-8 bg-primary text-primary-foreground hover:bg-primary/90 self-start sm:self-auto">
          {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          Save Changes
        </Button>
      </div>

      {saveMessage && (
        <div
          role={saveMessage.type === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-sm flex items-center gap-2 ${
            saveMessage.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          {saveMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{saveMessage.text}</span>
        </div>
      )}

      <Tabs defaultValue="basic" className="w-full flex flex-col">
        <TabsList className="flex w-full h-auto p-1 bg-muted rounded-2xl mb-6 sm:mb-10 overflow-x-auto">
          <TabsTrigger value="basic" className="flex-1 rounded-xl py-3 sm:py-4 gap-2 data-active:bg-background data-active:text-foreground data-active:shadow-md transition-all min-w-[100px]">
            <User className="w-4 h-4 sm:w-5 sm:h-5" /> <span className="font-medium">Basic</span>
          </TabsTrigger>
          <TabsTrigger value="academic" className="flex-1 rounded-xl py-3 sm:py-4 gap-2 data-active:bg-background data-active:text-foreground data-active:shadow-md transition-all min-w-[105px]">
            <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" /> <span className="font-medium">Academic</span>
          </TabsTrigger>
          <TabsTrigger value="portfolio" className="flex-1 rounded-xl py-3 sm:py-4 gap-2 data-active:bg-background data-active:text-foreground data-active:shadow-md transition-all min-w-[100px]">
            <Briefcase className="w-4 h-4 sm:w-5 sm:h-5" /> <span className="font-medium">Portfolio</span>
          </TabsTrigger>
          <TabsTrigger value="holistic" className="flex-1 rounded-xl py-3 sm:py-4 gap-2 data-active:bg-background data-active:text-foreground data-active:shadow-md transition-all min-w-[95px]">
            <Heart className="w-4 h-4 sm:w-5 sm:h-5" /> <span className="font-medium">Holistic</span>
          </TabsTrigger>
        </TabsList>

        <div className="w-full">
          <TabsContent value="basic" className="w-full focus-visible:outline-none">
            <Card className="rounded-[28px] sm:rounded-[40px] border-border/50 bg-card shadow-xl overflow-hidden">
              <CardHeader className="p-6 sm:p-10 pb-4 sm:pb-6">
                <CardTitle className="text-2xl sm:text-3xl font-serif font-medium text-foreground">Basic Information</CardTitle>
                <CardDescription className="text-base sm:text-lg">Essential details for personalization.</CardDescription>
              </CardHeader>
              <CardContent className="p-6 sm:p-10 pt-0 space-y-6 sm:space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
                  <div className="space-y-2.5">
                    <Label htmlFor="profile-display-name" className="text-sm sm:text-base font-medium text-foreground">Display Name</Label>
                    <Input
                      id="profile-display-name"
                      value={formData.displayName || ''}
                      onChange={e => setFormData({...formData, displayName: e.target.value})}
                      className="rounded-2xl h-12 sm:h-14 bg-background text-foreground border-border text-base sm:text-lg px-5 focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div className="space-y-2.5">
                    <Label htmlFor="profile-email" className="text-sm sm:text-base font-medium text-foreground">Email (Read-only)</Label>
                    <Input
                      id="profile-email"
                      value={formData.email || auth.currentUser?.email || ''}
                      disabled
                      className="rounded-2xl h-12 sm:h-14 bg-muted/50 text-muted-foreground border-border text-base sm:text-lg px-5"
                    />
                  </div>
                  <div className="space-y-2.5">
                    <Label htmlFor="profile-age" className="text-sm sm:text-base font-medium text-foreground">Age</Label>
                    <Input
                      id="profile-age"
                      value={formData.age || ''}
                      onChange={e => setFormData({...formData, age: e.target.value})}
                      placeholder="e.g. 17"
                      className="rounded-2xl h-12 sm:h-14 bg-background text-foreground border-border text-base sm:text-lg px-5 focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div className="space-y-2.5">
                    <Label htmlFor="profile-gender" className="text-sm sm:text-base font-medium text-foreground">Gender</Label>
                    <Input
                      id="profile-gender"
                      value={formData.gender || ''}
                      onChange={e => setFormData({...formData, gender: e.target.value})}
                      placeholder="e.g. Female"
                      className="rounded-2xl h-12 sm:h-14 bg-background text-foreground border-border text-base sm:text-lg px-5 focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="academic" className="w-full focus-visible:outline-none">
            <Card className="rounded-[28px] sm:rounded-[40px] border-border/50 bg-card shadow-xl overflow-hidden">
              <CardHeader className="p-6 sm:p-10 pb-4 sm:pb-6">
                <CardTitle className="text-2xl sm:text-3xl font-serif font-medium text-foreground">Academic Baseline</CardTitle>
                <CardDescription className="text-base sm:text-lg">Your grades and coursework.</CardDescription>
              </CardHeader>
              <CardContent className="p-6 sm:p-10 pt-0 space-y-6 sm:space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
                  <div className="space-y-2.5">
                    <Label htmlFor="profile-gpa" className="text-sm sm:text-base font-medium text-foreground">GPA</Label>
                    <Input
                      id="profile-gpa"
                      value={formData.academicBaseline?.gpa || ''}
                      onChange={e => setFormData({
                        ...formData,
                        academicBaseline: { ...formData.academicBaseline, gpa: e.target.value }
                      })}
                      placeholder="e.g. 3.9"
                      className="rounded-2xl h-12 sm:h-14 bg-background text-foreground border-border text-base sm:text-lg px-5 focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div className="space-y-2.5">
                    <Label htmlFor="profile-scale" className="text-sm sm:text-base font-medium text-foreground">Grading Scale</Label>
                    <Input
                      id="profile-scale"
                      value={formData.academicBaseline?.gradingScale || ''}
                      onChange={e => setFormData({
                        ...formData,
                        academicBaseline: { ...formData.academicBaseline, gradingScale: e.target.value }
                      })}
                      placeholder="e.g. 4.0 or 100"
                      className="rounded-2xl h-12 sm:h-14 bg-background text-foreground border-border text-base sm:text-lg px-5 focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
                <div className="space-y-2.5">
                  <Label htmlFor="profile-subjects" className="text-sm sm:text-base font-medium text-foreground">Subject Interests (Comma separated)</Label>
                  <Input
                    id="profile-subjects"
                    value={formData.academicBaseline?.subjectInterests?.join(', ') || ''}
                    onChange={e => setFormData({
                      ...formData,
                      academicBaseline: {
                        ...formData.academicBaseline,
                        subjectInterests: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                      }
                    })}
                    placeholder="e.g. Computer Science, Physics, Economics"
                    className="rounded-2xl h-12 sm:h-14 bg-background text-foreground border-border text-base sm:text-lg px-5 focus:ring-2 focus:ring-primary"
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="portfolio" className="w-full focus-visible:outline-none">
            <Card className="rounded-[28px] sm:rounded-[40px] border-border/50 bg-card shadow-xl overflow-hidden">
              <CardHeader className="p-6 sm:p-10 pb-4 sm:pb-6">
                <CardTitle className="text-2xl sm:text-3xl font-serif font-medium text-foreground">Active Portfolio</CardTitle>
                <CardDescription className="text-base sm:text-lg">Your experiences and achievements.</CardDescription>
              </CardHeader>
              <CardContent className="p-6 sm:p-10 pt-0 space-y-6 sm:space-y-8">
                <div className="space-y-2.5">
                  <Label htmlFor="profile-ecs" className="text-sm sm:text-base font-medium text-foreground">Past ECs &amp; Achievements</Label>
                  <Textarea
                    id="profile-ecs"
                    value={formData.activePortfolio?.pastECs?.join('\n') || ''}
                    onChange={e => setFormData({
                      ...formData,
                      activePortfolio: { ...formData.activePortfolio, pastECs: e.target.value.split('\n').map(s => s.trim()).filter(Boolean) }
                    })}
                    placeholder="List your previous activities, one per line..."
                    className="rounded-2xl min-h-[160px] sm:min-h-[200px] bg-background text-foreground border-border text-base sm:text-lg p-5 focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="space-y-2.5">
                  <Label htmlFor="profile-goals" className="text-sm sm:text-base font-medium text-foreground">Career Goals</Label>
                  <Input
                    id="profile-goals"
                    value={formData.activePortfolio?.careerGoals || ''}
                    onChange={e => setFormData({
                      ...formData,
                      activePortfolio: { ...formData.activePortfolio, careerGoals: e.target.value }
                    })}
                    placeholder="e.g. Software Engineer at a Top Tech Firm"
                    className="rounded-2xl h-12 sm:h-14 bg-background text-foreground border-border text-base sm:text-lg px-5 focus:ring-2 focus:ring-primary"
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="holistic" className="w-full focus-visible:outline-none">
            <Card className="rounded-[28px] sm:rounded-[40px] border-border/50 bg-card shadow-xl overflow-hidden">
              <CardHeader className="p-6 sm:p-10 pb-4 sm:pb-6">
                <CardTitle className="text-2xl sm:text-3xl font-serif font-medium text-foreground">Holistic Identity</CardTitle>
                <CardDescription className="text-base sm:text-lg">Your background, values, and personal story.</CardDescription>
              </CardHeader>
              <CardContent className="p-6 sm:p-10 pt-0 space-y-6 sm:space-y-8">
                <div className="space-y-2.5">
                  <Label htmlFor="profile-bg" className="text-sm sm:text-base font-medium text-foreground">Background &amp; Values</Label>
                  <Textarea
                    id="profile-bg"
                    value={formData.holisticIdentity?.background || ''}
                    onChange={e => setFormData({
                      ...formData,
                      holisticIdentity: { ...formData.holisticIdentity, background: e.target.value }
                    })}
                    placeholder="Tell us about your journey, what drives you, and your unique perspective..."
                    className="rounded-2xl min-h-[160px] sm:min-h-[200px] bg-background text-foreground border-border text-base sm:text-lg p-5 focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="space-y-2.5">
                  <Label htmlFor="profile-outlets" className="text-sm sm:text-base font-medium text-foreground">Personal Outlets (Hobbies, Sports, etc.)</Label>
                  <Input
                    id="profile-outlets"
                    value={formData.holisticIdentity?.personalOutlets || ''}
                    onChange={e => setFormData({
                      ...formData,
                      holisticIdentity: { ...formData.holisticIdentity, personalOutlets: e.target.value }
                    })}
                    placeholder="e.g. Competitive Swimming, Digital Art, Volunteering"
                    className="rounded-2xl h-12 sm:h-14 bg-background text-foreground border-border text-base sm:text-lg px-5 focus:ring-2 focus:ring-primary"
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
