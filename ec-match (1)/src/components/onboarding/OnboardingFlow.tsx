import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Plus, X, ArrowRight, ArrowLeft, Check, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export interface OnboardingData {
  age: string;
  gender: string;
  academic: {
    gpa: string;
    gradingScale: string;
    rigorousCourses: string[];
    subjectInterests: string[];
  };
  experience: {
    pastECs: string[];
    competitions: string[];
    experiences: string[];
    careerGoals: string;
  };
  holistic: {
    background: string;
    books: string[];
    movies: string[];
    podcasts: string[];
    personalOutlets: string;
  };
}

interface OnboardingFlowProps {
  onComplete: (data: OnboardingData) => void | Promise<void>;
}

const EXPERIENCE_LABELS: Record<'pastECs' | 'competitions' | 'experiences', string> = {
  pastECs: 'Past Extracurriculars',
  competitions: 'Competitions',
  experiences: 'Experiences & Projects',
};

const DIET_LABELS: Record<'books' | 'movies' | 'podcasts', { label: string; placeholder: string }> = {
  books: { label: 'Books', placeholder: 'Add a book...' },
  movies: { label: 'Movies / Documentaries', placeholder: 'Add a movie or documentary...' },
  podcasts: { label: 'Podcasts', placeholder: 'Add a podcast...' },
};

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState<OnboardingData>({
    age: '',
    gender: '',
    academic: { gpa: '', gradingScale: '', rigorousCourses: [], subjectInterests: [] },
    experience: { pastECs: [], competitions: [], experiences: [], careerGoals: '' },
    holistic: { background: '', books: [], movies: [], podcasts: [], personalOutlets: '' },
  });

  const [tagInputs, setTagInputs] = useState<Record<string, string>>({});

  const addTag = (category: string) => {
    const value = (tagInputs[category] || '').trim();
    if (!value) return;

    setFormData((prev) => {
      if (category === 'pastECs' || category === 'competitions' || category === 'experiences') {
        const list = prev.experience[category];
        if (list.includes(value)) return prev;
        return {
          ...prev,
          experience: { ...prev.experience, [category]: [...list, value] },
        };
      }
      if (category === 'books' || category === 'movies' || category === 'podcasts') {
        const list = prev.holistic[category];
        if (list.includes(value)) return prev;
        return {
          ...prev,
          holistic: { ...prev.holistic, [category]: [...list, value] },
        };
      }
      if (category === 'rigorousCourses' || category === 'subjectInterests') {
        const list = prev.academic[category];
        if (list.includes(value)) return prev;
        return {
          ...prev,
          academic: { ...prev.academic, [category]: [...list, value] },
        };
      }
      return prev;
    });

    setTagInputs((prev) => ({ ...prev, [category]: '' }));
  };

  const removeTag = (category: string, index: number) => {
    setFormData((prev) => {
      if (category === 'pastECs' || category === 'competitions' || category === 'experiences') {
        const list = [...prev.experience[category]];
        list.splice(index, 1);
        return { ...prev, experience: { ...prev.experience, [category]: list } };
      }
      if (category === 'books' || category === 'movies' || category === 'podcasts') {
        const list = [...prev.holistic[category]];
        list.splice(index, 1);
        return { ...prev, holistic: { ...prev.holistic, [category]: list } };
      }
      if (category === 'rigorousCourses' || category === 'subjectInterests') {
        const list = [...prev.academic[category]];
        list.splice(index, 1);
        return { ...prev, academic: { ...prev.academic, [category]: list } };
      }
      return prev;
    });
  };

  const handleFinish = async () => {
    setSubmitting(true);
    try {
      await onComplete(formData);
    } finally {
      setSubmitting(false);
    }
  };

  const nextStep = () => setStep((s) => s + 1);
  const prevStep = () => setStep((s) => s - 1);

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8 flex justify-center items-center px-2">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                step >= s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}
            >
              {step > s ? <Check className="w-4 h-4" /> : s}
            </div>
            {s < 3 && <div className={`w-16 sm:w-24 h-px mx-2 ${step > s ? 'bg-primary' : 'bg-muted'}`} />}
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="rounded-[28px] sm:rounded-[32px] border-border/50 bg-card">
              <CardHeader>
                <CardTitle className="text-2xl font-serif">Basic &amp; Academic</CardTitle>
                <CardDescription>Tell us a bit about yourself. All fields are optional.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="onb-age">Age</Label>
                    <Input
                      id="onb-age"
                      placeholder="e.g. 17"
                      value={formData.age}
                      onChange={(e) => setFormData((prev) => ({ ...prev, age: e.target.value }))}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="onb-gender">Gender</Label>
                    <Input
                      id="onb-gender"
                      placeholder="e.g. Female"
                      value={formData.gender}
                      onChange={(e) => setFormData((prev) => ({ ...prev, gender: e.target.value }))}
                      className="rounded-xl"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="onb-gpa">Cumulative GPA</Label>
                    <Input
                      id="onb-gpa"
                      placeholder="e.g. 3.9"
                      value={formData.academic.gpa}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, academic: { ...prev.academic, gpa: e.target.value } }))
                      }
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="onb-scale">Grading Scale</Label>
                    <Input
                      id="onb-scale"
                      placeholder="e.g. 4.0 or 100%"
                      value={formData.academic.gradingScale}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          academic: { ...prev.academic, gradingScale: e.target.value },
                        }))
                      }
                      className="rounded-xl"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="onb-interests">Subject Interests</Label>
                  <div className="flex gap-2">
                    <Input
                      id="onb-interests"
                      placeholder="e.g. Computer Science, Biology..."
                      value={tagInputs.subjectInterests || ''}
                      onChange={(e) => setTagInputs((prev) => ({ ...prev, subjectInterests: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTag('subjectInterests');
                        }
                      }}
                      className="rounded-xl"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Add subject interest"
                      onClick={() => addTag('subjectInterests')}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {formData.academic.subjectInterests.map((item, i) => (
                      <span
                        key={`${item}-${i}`}
                        className="px-3 py-1 bg-muted text-muted-foreground rounded-full text-xs flex items-center gap-1.5 border border-border"
                      >
                        {item}
                        <button
                          type="button"
                          aria-label={`Remove ${item}`}
                          onClick={() => removeTag('subjectInterests', i)}
                          className="hover:text-foreground"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="onb-courses">Rigorous Courses (AP, IB, Advanced)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="onb-courses"
                      placeholder="Add a course..."
                      value={tagInputs.rigorousCourses || ''}
                      onChange={(e) => setTagInputs((prev) => ({ ...prev, rigorousCourses: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTag('rigorousCourses');
                        }
                      }}
                      className="rounded-xl"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Add course"
                      onClick={() => addTag('rigorousCourses')}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {formData.academic.rigorousCourses.map((c, i) => (
                      <span
                        key={`${c}-${i}`}
                        className="px-3 py-1 bg-muted text-muted-foreground rounded-full text-xs flex items-center gap-1.5 border border-border"
                      >
                        {c}
                        <button
                          type="button"
                          aria-label={`Remove ${c}`}
                          onClick={() => removeTag('rigorousCourses', i)}
                          className="hover:text-foreground"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button type="button" onClick={nextStep} className="w-full bg-primary text-primary-foreground rounded-full">
                  Continue <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </CardFooter>
            </Card>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="rounded-[28px] sm:rounded-[32px] border-border/50 bg-card">
              <CardHeader>
                <CardTitle className="text-2xl font-serif">Active Portfolio</CardTitle>
                <CardDescription>Your extracurriculars, competitions, and goals.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {(['pastECs', 'competitions', 'experiences'] as const).map((cat) => (
                  <div key={cat} className="space-y-2">
                    <Label htmlFor={`onb-${cat}`}>{EXPERIENCE_LABELS[cat]}</Label>
                    <div className="flex gap-2">
                      <Input
                        id={`onb-${cat}`}
                        placeholder={`Add ${EXPERIENCE_LABELS[cat].toLowerCase()}...`}
                        value={tagInputs[cat] || ''}
                        onChange={(e) => setTagInputs((prev) => ({ ...prev, [cat]: e.target.value }))}
                        className="rounded-xl"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addTag(cat);
                          }
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`Add ${EXPERIENCE_LABELS[cat]}`}
                        onClick={() => addTag(cat)}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {formData.experience[cat].map((item, i) => (
                        <span
                          key={`${item}-${i}`}
                          className="px-3 py-1 bg-muted text-muted-foreground rounded-full text-xs flex items-center gap-1.5 border border-border"
                        >
                          {item}
                          <button
                            type="button"
                            aria-label={`Remove ${item}`}
                            onClick={() => removeTag(cat, i)}
                            className="hover:text-foreground"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="space-y-2">
                  <Label htmlFor="onb-career-goals">Career Goals</Label>
                  <Input
                    id="onb-career-goals"
                    placeholder="e.g. Biomedical researcher, software engineer, economist..."
                    value={formData.experience.careerGoals}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        experience: { ...prev.experience, careerGoals: e.target.value },
                      }))
                    }
                    className="rounded-xl"
                  />
                </div>
              </CardContent>
              <CardFooter className="flex gap-4">
                <Button type="button" variant="outline" onClick={prevStep} className="flex-1 rounded-full">
                  <ArrowLeft className="w-4 h-4 mr-2" /> Back
                </Button>
                <Button type="button" onClick={nextStep} className="flex-[2] bg-primary text-primary-foreground rounded-full">
                  Continue <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </CardFooter>
            </Card>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card className="rounded-[28px] sm:rounded-[32px] border-border/50 bg-card">
              <CardHeader>
                <CardTitle className="text-2xl font-serif">Holistic Identity</CardTitle>
                <CardDescription>The personal context that makes you unique.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="onb-bg">Background &amp; Identity</Label>
                  <Textarea
                    id="onb-bg"
                    placeholder="Tell us about your background, location, or personal stories..."
                    className="min-h-[100px] resize-none rounded-xl"
                    value={formData.holistic.background}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        holistic: { ...prev.holistic, background: e.target.value },
                      }))
                    }
                  />
                </div>

                <div className="space-y-4">
                  <Label>Intellectual Diet</Label>
                  {(['books', 'movies', 'podcasts'] as const).map((cat) => (
                    <div key={cat} className="space-y-2">
                      <div className="flex gap-2">
                        <Input
                          aria-label={DIET_LABELS[cat].label}
                          placeholder={DIET_LABELS[cat].placeholder}
                          value={tagInputs[cat] || ''}
                          onChange={(e) => setTagInputs((prev) => ({ ...prev, [cat]: e.target.value }))}
                          className="rounded-xl"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addTag(cat);
                            }
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Add ${cat.slice(0, -1)}`}
                          onClick={() => addTag(cat)}
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {formData.holistic[cat].map((item, i) => (
                          <span
                            key={`${item}-${i}`}
                            className="px-3 py-1 bg-muted text-muted-foreground rounded-full text-xs flex items-center gap-1.5 border border-border"
                          >
                            {item}
                            <button
                              type="button"
                              aria-label={`Remove ${item}`}
                              onClick={() => removeTag(cat, i)}
                              className="hover:text-foreground"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="onb-outlets">Personal Outlets</Label>
                  <Textarea
                    id="onb-outlets"
                    placeholder="Journaling themes, creative writing, or niche hobbies..."
                    className="min-h-[100px] resize-none rounded-xl"
                    value={formData.holistic.personalOutlets}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        holistic: { ...prev.holistic, personalOutlets: e.target.value },
                      }))
                    }
                  />
                </div>
              </CardContent>
              <CardFooter className="flex gap-4">
                <Button type="button" variant="outline" onClick={prevStep} disabled={submitting} className="flex-1 rounded-full">
                  <ArrowLeft className="w-4 h-4 mr-2" /> Back
                </Button>
                <Button
                  type="button"
                  onClick={handleFinish}
                  disabled={submitting}
                  className="flex-[2] bg-primary text-primary-foreground rounded-full"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 mr-2" />
                  )}
                  {submitting ? 'Saving...' : 'Complete Profile'}
                </Button>
              </CardFooter>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
