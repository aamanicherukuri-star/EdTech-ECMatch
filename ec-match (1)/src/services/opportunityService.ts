import Papa from 'papaparse';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import csvData from '../Database.csv?raw';
import { db } from '../lib/firebase';
import { normalizeOpportunity } from '../lib/opportunityUtils';
import { Opportunity } from '../types';

let cachedStaticCatalog: Opportunity[] | null = null;

/**
 * Parses and memoizes the 1,142+ curated opportunities from Database.csv once.
 */
export function getStaticCatalog(): Opportunity[] {
  if (cachedStaticCatalog) return cachedStaticCatalog;

  const parsed = Papa.parse<Record<string, string>>(csvData, {
    header: true,
    skipEmptyLines: true,
  });

  const seen = new Set<string>();
  const items: Opportunity[] = [];

  for (const row of parsed.data) {
    const opp = normalizeOpportunity(row);
    if (!opp.id || seen.has(opp.id)) continue;
    seen.add(opp.id);
    items.push(opp);
  }

  cachedStaticCatalog = items;
  return items;
}

/**
 * Returns the full catalog from the local 1,142-EC snapshot and overlays:
 * 1) Live student ratings for any EC with reviewCount > 0
 * 2) Newly scraped ECs stored in Firestore (`hybrid-scraper` / `groq-search`)
 *
 * This avoids reading 1,142+ documents from Firestore on every page load while
 * keeping ratings and newly discovered programs live.
 */
export async function loadCatalogWithLiveOverlay(): Promise<Opportunity[]> {
  const baseCatalog = getStaticCatalog();
  const byId = new Map<string, Opportunity>(baseCatalog.map((item) => [item.id, item]));

  try {
    const ecCollection = collection(db, 'extracurriculars');

    const [ratedSnap, scrapedSnap] = await Promise.all([
      getDocs(query(ecCollection, where('reviewCount', '>', 0), limit(500))),
      getDocs(query(ecCollection, where('source', 'in', ['hybrid-scraper', 'groq-search']), limit(200))),
    ]);

    ratedSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const existing = byId.get(docSnap.id);
      if (existing) {
        byId.set(docSnap.id, {
          ...existing,
          overallRating: Number(data.overallRating) || 0,
          reviewCount: Number(data.reviewCount) || 0,
          ratingBreakdown: data.ratingBreakdown ?? existing.ratingBreakdown,
          avgOverallExperience: Number(data.avgOverallExperience) || 0,
          avgCompetitivenessPrestige: Number(data.avgCompetitivenessPrestige) || 0,
          avgTimeCommitment: Number(data.avgTimeCommitment) || 0,
          avgMentorshipSupport: Number(data.avgMentorshipSupport) || 0,
          avgCollegeAppImpact: Number(data.avgCollegeAppImpact) || 0,
        });
      } else {
        byId.set(docSnap.id, normalizeOpportunity({ id: docSnap.id, ...data }));
      }
    });

    scrapedSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const existing = byId.get(docSnap.id);
      const normalized = normalizeOpportunity({ id: docSnap.id, ...data });
      byId.set(docSnap.id, existing ? { ...existing, ...normalized } : normalized);
    });
  } catch (error) {
    console.warn('Firestore live catalog overlay unavailable; using static catalog.', error);
  }

  return Array.from(byId.values());
}
