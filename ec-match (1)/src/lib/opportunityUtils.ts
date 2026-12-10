import { Opportunity, RatingBreakdown } from '../types';

export const CATALOG_SUBJECTS = [
  'Mixed',
  'STEM',
  'Medicine',
  'Humanities',
  'Art',
  'Business',
  'Engineering',
  'Computer Science',
  'Mathematics',
  'Biology',
  'Astronomy',
  'Physics',
  'Chemistry',
  'Law',
  'Leadership',
  'Logic',
  'Education',
] as const;

export const CATALOG_TYPES = [
  'Program',
  'Internship',
  'Competition',
  'Research',
  'Academic',
] as const;

export const EMPTY_RATING_BREAKDOWN: RatingBreakdown = {
  '1': 0,
  '2': 0,
  '3': 0,
  '4': 0,
  '5': 0,
};

export function getSafeExternalUrl(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function openSafeExternalUrl(rawUrl?: string): void {
  const safe = getSafeExternalUrl(rawUrl);
  if (safe) {
    window.open(safe, '_blank', 'noopener,noreferrer');
  }
}

export function normalizeFormat(raw?: string): 'Online' | 'In-person' | 'Hybrid' {
  const val = String(raw || '').trim().toLowerCase();
  if (!val) return 'Online';
  if (val.includes('hybrid') || (val.includes('in-person') && val.includes('remote'))) {
    return 'Hybrid';
  }
  if (val.includes('remote') || val.includes('online') || val.includes('virtual')) {
    return 'Online';
  }
  if (val.includes('in-person') || val.includes('in person') || val.includes('campus')) {
    return 'In-person';
  }
  return 'Online';
}

function cleanStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : String(val ?? '').trim();
}

function buildLocationDisplay(
  format: 'Online' | 'In-person' | 'Hybrid',
  fullState: string,
  state: string,
  rawLocation: string
): string {
  if (fullState && state) return `${fullState} (${state})`;
  if (fullState) return fullState;
  if (state) return state;
  if (rawLocation && !/^(in-person|remote|in-person and remote)$/i.test(rawLocation)) {
    return rawLocation;
  }
  return format === 'Online' ? 'Remote' : format;
}

function sanitizeBreakdown(raw: unknown): RatingBreakdown {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_RATING_BREAKDOWN };
  const rec = raw as Record<string, unknown>;
  return {
    '1': Number(rec['1']) || 0,
    '2': Number(rec['2']) || 0,
    '3': Number(rec['3']) || 0,
    '4': Number(rec['4']) || 0,
    '5': Number(rec['5']) || 0,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeOpportunity(raw: any): Opportunity {
  const details = cleanStr(raw?.Details);
  const csvName = cleanStr(raw?.Name);
  const explicitTitle = cleanStr(raw?.title);

  // In Database.csv, `Details` is the program title and `Name` is the institution/short name.
  const title = explicitTitle || details || csvName || 'Untitled Opportunity';
  const organizationName =
    cleanStr(raw?.organizationName) ||
    (details && csvName && details.toLowerCase() !== csvName.toLowerCase() ? csvName : '');
  const organizationType = cleanStr(raw?.organizationType || raw?.Organization);

  const description = cleanStr(raw?.description || raw?.Summary);
  const subject = cleanStr(raw?.subject || raw?.Subject) || 'Mixed';
  const type = cleanStr(raw?.type || raw?.Type) || 'Program';
  const cost = cleanStr(raw?.cost || raw?.Price) || 'Free';

  const rawLocation = cleanStr(raw?.Location);
  const rawFormat = cleanStr(raw?.format || rawLocation);
  const format = normalizeFormat(rawFormat);

  const state = cleanStr(raw?.state || raw?.State);
  const fullState = cleanStr(raw?.fullState || raw?.FullState);
  const location = cleanStr(raw?.location) || buildLocationDisplay(format, fullState, state, rawLocation);

  const season = cleanStr(raw?.season || raw?.Season);
  const international = cleanStr(raw?.international || raw?.International);
  const deadline = cleanStr(raw?.deadline || raw?.Deadline) || 'Rolling / Check Site';
  const url = cleanStr(raw?.url || raw?.URL);

  const effortRaw = cleanStr(raw?.effortLevel || raw?.EffortLevel);
  const effortLevel: 'Low' | 'Medium' | 'High' =
    effortRaw === 'Low' || effortRaw === 'High' ? effortRaw : 'Medium';

  const materials = Array.isArray(raw?.materials)
    ? raw.materials.map((m: unknown) => cleanStr(m)).filter(Boolean)
    : [];

  const prestigeNum = Number(raw?.prestigeRating);
  const prestigeRating = Number.isFinite(prestigeNum) && prestigeNum >= 1 && prestigeNum <= 5
    ? Math.round(prestigeNum)
    : 3;

  const id =
    cleanStr(raw?.id) ||
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);

  const rationale =
    cleanStr(raw?.rationale) ||
    `${type} in ${subject}${organizationName ? ` hosted by ${organizationName}` : ''} (${cost}, ${format}).`;

  return {
    id,
    title,
    organizationName: organizationName || undefined,
    organizationType: organizationType || undefined,
    description: description || 'Explore official program details, eligibility, and application dates.',
    rationale,
    isVerified: raw?.isVerified === true || cleanStr(raw?.source || raw?.Source) === 'capplica',
    format,
    cost,
    effortLevel,
    deadline,
    season: season || undefined,
    international: international || undefined,
    state: state || undefined,
    fullState: fullState || undefined,
    location,
    materials,
    url,
    prestigeRating,
    subject,
    topic: cleanStr(raw?.topic) || subject,
    type,
    ageGroup: cleanStr(raw?.ageGroup) || 'High School (14-18)',
    source: cleanStr(raw?.source || raw?.Source) || 'capplica',
    scrapedAt: cleanStr(raw?.scrapedAt) || undefined,
    overallRating: Number(raw?.overallRating) || 0,
    reviewCount: Number(raw?.reviewCount) || 0,
    ratingBreakdown: sanitizeBreakdown(raw?.ratingBreakdown),
    avgOverallExperience: Number(raw?.avgOverallExperience) || 0,
    avgCompetitivenessPrestige: Number(raw?.avgCompetitivenessPrestige) || 0,
    avgTimeCommitment: Number(raw?.avgTimeCommitment) || 0,
    avgMentorshipSupport: Number(raw?.avgMentorshipSupport) || 0,
    avgCollegeAppImpact: Number(raw?.avgCollegeAppImpact) || 0,
  };
}
