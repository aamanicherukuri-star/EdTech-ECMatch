import { Opportunity, UserProfile } from '../types';
import { loadCatalogWithLiveOverlay } from './opportunityService';

const STOP_WORDS = new Set([
  'find',
  'me',
  'show',
  'opportunities',
  'opportunity',
  'extracurricular',
  'extracurriculars',
  'programs',
  'program',
  'related',
  'to',
  'a',
  'an',
  'the',
  'for',
  'any',
  'i',
  'want',
  'need',
  'in',
  'with',
  'about',
  'looking',
  'high',
  'school',
]);

function tokenize(text?: string): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function buildRationale(opp: Opportunity, matchedKeywords: string[], profile: Partial<UserProfile>): string {
  const parts: string[] = [];
  if (matchedKeywords.length > 0) {
    parts.push(`Matches your interest in ${matchedKeywords.slice(0, 3).join(', ')}`);
  } else if (profile.academicBaseline?.subjectInterests?.length) {
    parts.push(`Aligned with your academic interests in ${profile.academicBaseline.subjectInterests.slice(0, 2).join(' & ')}`);
  } else {
    parts.push(`Strong ${opp.type.toLowerCase()} option in ${opp.subject}`);
  }

  const meta: string[] = [];
  if (opp.organizationName) meta.push(`hosted by ${opp.organizationName}`);
  meta.push(opp.cost);
  meta.push(opp.format);
  if (opp.season) meta.push(opp.season);

  return `${parts.join(' ')} (${meta.join(' · ')}).`;
}

export interface CuratedResult {
  items: Opportunity[];
  matchedQueryCount: number;
}

/**
 * Matches and ranks opportunities from the real 1,142+ EC catalog using the
 * user's query and academic/holistic profile, also returning how many items
 * actually matched the user's query keywords.
 */
export async function curateOpportunitiesWithMeta(
  profile: Partial<UserProfile>,
  customQuery?: string
): Promise<CuratedResult> {
  const catalog = await loadCatalogWithLiveOverlay();

  const queryTokens = tokenize(customQuery);
  const interestTokens = tokenize(profile.academicBaseline?.subjectInterests?.join(' '));
  const goalTokens = tokenize(profile.activePortfolio?.careerGoals);
  const backgroundTokens = tokenize(profile.holisticIdentity?.background);

  const scored = catalog.map((opp) => {
    const titleLower = opp.title.toLowerCase();
    const subjectLower = opp.subject.toLowerCase();
    const typeLower = opp.type.toLowerCase();
    const orgLower = (opp.organizationName || '').toLowerCase();
    const descLower = opp.description.toLowerCase();
    const costLower = opp.cost.toLowerCase();
    const formatLower = opp.format.toLowerCase();
    const seasonLower = (opp.season || '').toLowerCase();

    let score = 0;
    const matchedKeywords: string[] = [];

    for (const token of queryTokens) {
      let matched = false;
      if (titleLower.includes(token)) {
        score += 12;
        matched = true;
      }
      if (subjectLower.includes(token)) {
        score += 10;
        matched = true;
      }
      if (typeLower.includes(token)) {
        score += 8;
        matched = true;
      }
      if (orgLower.includes(token)) {
        score += 6;
        matched = true;
      }
      if (costLower.includes(token) || formatLower.includes(token) || seasonLower.includes(token)) {
        score += 5;
        matched = true;
      }
      if (descLower.includes(token)) {
        score += 4;
        matched = true;
      }
      if (matched) matchedKeywords.push(token);
    }

    for (const token of interestTokens) {
      if (subjectLower.includes(token) || titleLower.includes(token)) score += 5;
      else if (descLower.includes(token)) score += 2;
    }

    for (const token of [...goalTokens, ...backgroundTokens]) {
      if (titleLower.includes(token) || subjectLower.includes(token)) score += 3;
      else if (descLower.includes(token)) score += 1;
    }

    if (opp.cost.toLowerCase() === 'free') score += 1.5;
    if ((opp.reviewCount || 0) > 0) score += (opp.overallRating || 0) * 0.8;

    return { opp, score, matchedKeywords };
  });

  scored.sort((a, b) => b.score - a.score);

  const positiveMatches = scored.filter((item) => item.score > (queryTokens.length > 0 ? 3 : 0));
  const matchedQueryCount =
    queryTokens.length > 0 ? scored.filter((item) => item.matchedKeywords.length > 0).length : positiveMatches.length;
  const topSlice = (positiveMatches.length >= 6 ? positiveMatches : scored).slice(0, 19);

  return {
    items: topSlice.map(({ opp, matchedKeywords }) => ({
      ...opp,
      rationale: buildRationale(opp, matchedKeywords, profile),
    })),
    matchedQueryCount,
  };
}

/**
 * Matches and ranks opportunities from the real 1,142+ EC catalog using the
 * user's query and academic/holistic profile.
 */
export async function curateOpportunities(
  profile: Partial<UserProfile>,
  customQuery?: string
): Promise<Opportunity[]> {
  const { items } = await curateOpportunitiesWithMeta(profile, customQuery);
  return items;
}
