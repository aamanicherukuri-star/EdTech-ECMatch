/**
 * EC Match — Hybrid Standalone Server-Side Scraper
 *
 * Uses Capplica's Database CSV as the canonical taxonomy & deduplication
 * baseline:
 *   1. Loads Capplica's Database (`../Capplica's Database - capplica-programs-2026-07-24.csv`
 *      or `src/Database.csv`) to extract allowed subjects/types, few-shot examples,
 *      and known URLs/titles for deduplication.
 *   2. With `--import-csv`, imports/syncs all rows from that CSV into Firestore.
 *   3. Otherwise scrapes public directories + Groq browser search, categorizes
 *      each result into the Capplica taxonomy, deduplicates against both the CSV
 *      baseline and existing Firestore records, and upserts only new items.
 *
 * Usage:
 *   npm run scrape                        # Scrape web + upsert novel ECs
 *   npm run scrape:dry                    # Scrape web dry-run (no Firestore writes)
 *   node scraper.js --import-csv          # Import/sync Capplica CSV to Firestore
 *   node scraper.js --import-csv --dry-run
 *   node scraper.js --csv path/to/file.csv
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import { Groq } from 'groq-sdk';
import * as cheerio from 'cheerio';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Never print raw JSON parse errors or SDK responses containing credentials.
let stage = 'CSV loading';
const statusOf = (error) => Number.isInteger(error?.status) ? error.status : 'unknown';

const MODEL = 'openai/gpt-oss-120b';
const isDryRun = process.argv.includes('--dry-run');
const isImportCsv = process.argv.includes('--import-csv');

const DEFAULT_SUBJECTS = [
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
];

const DEFAULT_TYPES = ['Program', 'Internship', 'Competition', 'Research', 'Academic'];

const DIRECTORIES = [
  {
    name: 'pathwaystoscience.org',
    url: 'https://www.pathwaystoscience.org/programs.aspx?u=HighSchool',
    focus: 'summer research & STEM programs for high school students',
  },
  {
    name: 'cur.org',
    url: 'https://www.cur.org/',
    focus: 'high school & student research opportunities',
  },
  {
    name: 'devpost.com/hackathons',
    url: 'https://devpost.com/hackathons',
    focus: 'high school & student hackathons 2026 2027',
  },
];

const SEARCH_QUERIES = [
  '"high school" summer research internship program 2027 application deadline',
  '"open to high school students" paid internship OR fellowship 2026 2027',
  'site:.edu "high school students" summer program OR lab internship application',
  'site:.gov "high school" internship OR apprenticeship STEM 2027',
  'high school student competition 2027 application deadline STEM',
  '"high school" research fellowship summer 2027 deadline',
];

const REQUEST_DELAY_MS = 2500;
const BATCH_SIZE = 450;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : String(val ?? '').trim();
}

function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function canonicalUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref'].forEach((p) =>
      u.searchParams.delete(p)
    );
    return u.href.replace(/\/+$/, '').toLowerCase();
  } catch {
    return String(rawUrl || '').trim().toLowerCase();
  }
}

function slugId(title, url) {
  const base = normalize(title).slice(0, 40).replace(/\s+/g, '-').replace(/^-|-$/g, '') || 'opportunity';
  const tail = Buffer.from(url || title).toString('base64url').slice(-6);
  return `${base}-${tail}`.replace(/[^a-z0-9_-]/g, '-');
}

function normalizeFormat(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s.includes('hybrid') || (s.includes('in-person') && s.includes('remote'))) return 'Hybrid';
  if (s.includes('in-person') || s.includes('in person') || s.includes('campus')) return 'In-person';
  return 'Online';
}

function resolveCsvPath() {
  const flagIdx = process.argv.indexOf('--csv');
  if (flagIdx !== -1 && process.argv[flagIdx + 1]) {
    return path.resolve(process.cwd(), process.argv[flagIdx + 1]);
  }
  const rootCapplica = path.resolve(
    process.cwd(),
    '..',
    "Capplica's Database - capplica-programs-2026-07-24.csv"
  );
  if (fs.existsSync(rootCapplica)) return rootCapplica;

  const localDatabase = path.resolve(process.cwd(), 'src/Database.csv');
  if (fs.existsSync(localDatabase)) return localDatabase;

  return null;
}

function csvRowToOpportunity(row) {
  const details = cleanStr(row.Details);
  const name = cleanStr(row.Name);
  const title = details || name || 'Untitled Opportunity';
  const organizationName = details && name && details.toLowerCase() !== name.toLowerCase() ? name : '';
  const format = normalizeFormat(row.Location);
  const state = cleanStr(row.State);
  const fullState = cleanStr(row.FullState);
  const location =
    fullState && state
      ? `${fullState} (${state})`
      : fullState || state || (format === 'Online' ? 'Remote' : format);

  const subject = cleanStr(row.Subject) || 'Mixed';
  const type = cleanStr(row.Type) || 'Program';
  const cost = cleanStr(row.Price) || 'Free';

  return {
    id: cleanStr(row.id) || slugId(title, row.URL),
    title,
    organizationName,
    organizationType: cleanStr(row.Organization),
    description: cleanStr(row.Summary),
    rationale: `${type} in ${subject}${organizationName ? ` hosted by ${organizationName}` : ''} (${cost}, ${format}).`,
    isVerified: cleanStr(row.Source) === 'capplica',
    format,
    cost,
    effortLevel: 'Medium',
    deadline: cleanStr(row.Deadline) || 'Rolling / Check Site',
    season: cleanStr(row.Season),
    international: cleanStr(row.International),
    state,
    fullState,
    location,
    materials: [],
    url: cleanStr(row.URL),
    prestigeRating: 3,
    subject,
    topic: subject,
    type,
    ageGroup: 'High School (14-18)',
    source: cleanStr(row.Source) || 'capplica',
  };
}

function loadCapplicaBaseline(csvPath) {
  const baseline = {
    csvPath,
    records: [],
    subjects: [...DEFAULT_SUBJECTS],
    types: [...DEFAULT_TYPES],
    urls: new Set(),
    titles: new Set(),
    examples: [],
  };

  if (!csvPath || !fs.existsSync(csvPath)) {
    console.warn('⚠️  No Capplica CSV baseline found; using default taxonomy.');
    return baseline;
  }

  const csvText = fs.readFileSync(csvPath, 'utf8');
  const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });
  const subjectSet = new Set();
  const typeSet = new Set();
  const seenIds = new Set();

  for (const row of parsed.data) {
    const opp = csvRowToOpportunity(row);
    if (!opp.id || !opp.title || !opp.url || seenIds.has(opp.id)) continue;
    seenIds.add(opp.id);
    baseline.records.push(opp);
    subjectSet.add(opp.subject);
    typeSet.add(opp.type);
    baseline.urls.add(canonicalUrl(opp.url));
    baseline.titles.add(normalize(opp.title));
  }

  if (subjectSet.size > 0) baseline.subjects = Array.from(subjectSet);
  if (typeSet.size > 0) baseline.types = Array.from(typeSet);
  baseline.examples = baseline.records.slice(0, 2).map((r) => ({
    title: r.title,
    organizationName: r.organizationName,
    subject: r.subject,
    type: r.type,
    cost: r.cost,
    format: r.format,
    season: r.season,
    international: r.international,
    url: r.url,
  }));

  console.log(
    `📚 Loaded Capplica CSV baseline (${path.basename(csvPath)}): ${baseline.records.length} programs, ${baseline.subjects.length} subjects, ${baseline.types.length} types.`
  );
  return baseline;
}

function constrainSubject(raw, allowedSubjects) {
  const s = String(raw || '').trim();
  const exact = allowedSubjects.find((item) => item.toLowerCase() === s.toLowerCase());
  if (exact) return exact;
  const lower = s.toLowerCase();
  if (lower.includes('cs') || lower.includes('comp') || lower.includes('coding') || lower.includes('ai')) {
    return 'Computer Science';
  }
  if (lower.includes('med') || lower.includes('health')) return 'Medicine';
  if (lower.includes('bio')) return 'Biology';
  if (lower.includes('chem')) return 'Chemistry';
  if (lower.includes('phys')) return 'Physics';
  if (lower.includes('math')) return 'Mathematics';
  if (lower.includes('eng')) return 'Engineering';
  if (lower.includes('astro') || lower.includes('space')) return 'Astronomy';
  if (lower.includes('bus') || lower.includes('econ') || lower.includes('fin')) return 'Business';
  if (lower.includes('art') || lower.includes('design') || lower.includes('music')) return 'Art';
  if (lower.includes('law') || lower.includes('policy') || lower.includes('gov')) return 'Law';
  if (lower.includes('lead')) return 'Leadership';
  if (lower.includes('logic') || lower.includes('debate')) return 'Logic';
  if (lower.includes('edu') || lower.includes('teach')) return 'Education';
  if (lower.includes('hum') || lower.includes('hist') || lower.includes('lit') || lower.includes('writ')) {
    return 'Humanities';
  }
  if (lower.includes('stem') || lower.includes('sci')) return 'STEM';
  return 'Mixed';
}

function constrainType(raw, allowedTypes) {
  const s = String(raw || '').trim();
  const exact = allowedTypes.find((item) => item.toLowerCase() === s.toLowerCase());
  if (exact) return exact;
  const lower = s.toLowerCase();
  if (lower.includes('intern') || lower.includes('apprentice')) return 'Internship';
  if (lower.includes('compet') || lower.includes('hack') || lower.includes('olymp') || lower.includes('challenge')) {
    return 'Competition';
  }
  if (lower.includes('research') || lower.includes('lab')) return 'Research';
  if (lower.includes('academ') || lower.includes('course')) return 'Academic';
  return 'Program';
}

function isValidOpportunity(o) {
  return (
    o &&
    typeof o.title === 'string' &&
    o.title.trim().length >= 3 &&
    typeof o.url === 'string' &&
    /^https?:\/\//i.test(o.url.trim())
  );
}

function resolveUrl(base, href) {
  try {
    return new URL(href, base).href;
  } catch {
    return null;
  }
}

function looksLikeProgram(text, href) {
  const t = (text || '').trim();
  if (!t || t.length < 4 || t.length > 160) return false;
  const lower = t.toLowerCase();
  const skip = ['home', 'about', 'contact', 'privacy', 'terms', 'login', 'sign up', 'search', 'menu', 'footer', 'header'];
  if (skip.includes(lower)) return false;
  const h = (href || '').toLowerCase();
  const programHint = /program|intern|research|hackathon|competition|fellowship|volunteer|opportunity|summer|stem|high school|student/i;
  return programHint.test(t) || programHint.test(h);
}

async function fetchDirectoryText(directory) {
  console.log(`📂 Fetching directory: ${directory.name} (${directory.url})`);
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    const res = await fetch(directory.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ECMatch-Scraper/1.0; +https://ecmatch.vercel.app)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      console.warn(`⚠️  ${directory.name} returned ${res.status}; skipping.`);
      return { candidates: [], pageText: '' };
    }
    const html = await res.text();
    const $ = cheerio.load(html);

    $('script, style, nav, footer, header').remove();

    const candidates = [];
    const seenUrls = new Set();
    $('a[href]').each((_i, el) => {
      const href = $(el).attr('href');
      const text = $(el).text().trim();
      if (!looksLikeProgram(text, href)) return;
      const url = resolveUrl(directory.url, href);
      if (!url || seenUrls.has(url)) return;
      seenUrls.add(url);
      candidates.push({
        title: text,
        url,
        source: directory.name,
        snippet: $(el).closest('article, .card, .listing, li, div').text().trim().slice(0, 300) || text,
      });
    });

    const pageText = $('main, article, body')
      .first()
      .text()
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 10000);

    console.log(`✅ ${directory.name}: ${candidates.length} candidate links found.`);
    return { candidates, pageText };
  } catch (error) {
    console.error(`❌ Failed to fetch ${directory.name}: status ${statusOf(error)}`);
    return { candidates: [], pageText: '' };
  }
}

let groq;
function getGroq() {
  if (!groq) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error('GROQ_API_KEY is not set. Add it to .env.local or your environment.');
    }
    groq = new Groq({ apiKey });
  }
  return groq;
}

function parseJsonObjectArray(text) {
  if (!text) return [];
  const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
  try {
    const obj = JSON.parse(cleaned);
    return Array.isArray(obj?.opportunities) ? obj.opportunities : [];
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const obj = JSON.parse(match[0]);
        return Array.isArray(obj?.opportunities) ? obj.opportunities : [];
      } catch {
        // ignore parse fallback
      }
    }
    console.warn('⚠️  Could not parse JSON object from Groq output.');
    return [];
  }
}

async function extractWithGroq(contextLabel, contextText, baseline) {
  const prompt = `
Extract extracurricular opportunities for HIGH SCHOOL students from the context below.
Categorize each opportunity to match our Capplica database taxonomy.

Capplica reference examples:
${JSON.stringify(baseline.examples, null, 2)}

Context source: ${contextLabel}
Context text:
"""
${contextText}
"""

Return ONLY a valid JSON object (no markdown fences) with a single key "opportunities" containing an array of objects:
{
  "title": string,
  "organizationName": string,
  "description": string,
  "type": ${JSON.stringify(baseline.types)},
  "subject": ${JSON.stringify(baseline.subjects)},
  "format": "Online" | "In-person" | "Hybrid",
  "cost": "Free" | "Paid" | string,
  "effortLevel": "Low" | "Medium" | "High",
  "deadline": string,
  "season": string,
  "international": "Domestic Students" | "International Students",
  "materials": string[],
  "url": string,
  "location": string,
  "rationale": string
}
If nothing valid is found, return { "opportunities": [] }.
`;

  try {
    const completion = await getGroq().chat.completions.create({
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    });
    const text = completion.choices[0]?.message?.content || '';
    return parseJsonObjectArray(text);
  } catch (error) {
    console.error(`❌ Groq extraction failed for "${contextLabel}": status ${statusOf(error)}`);
    return [];
  }
}

async function groqSearchQuery(queryText, baseline) {
  console.log(`🔍 Groq live search query: "${queryText}"`);
  const prompt = `
Use browser search to find real extracurricular opportunities for HIGH SCHOOL students with upcoming 2026/2027 deadlines matching: "${queryText}"
Categorize each opportunity to match our Capplica database taxonomy.

Capplica reference examples:
${JSON.stringify(baseline.examples, null, 2)}

Return ONLY a valid JSON object (no markdown fences) with key "opportunities" containing an array:
{
  "title": string,
  "organizationName": string,
  "description": string,
  "type": ${JSON.stringify(baseline.types)},
  "subject": ${JSON.stringify(baseline.subjects)},
  "format": "Online" | "In-person" | "Hybrid",
  "cost": "Free" | "Paid" | string,
  "effortLevel": "Low" | "Medium" | "High",
  "deadline": string,
  "season": string,
  "international": "Domestic Students" | "International Students",
  "materials": string[],
  "url": string,
  "location": string,
  "rationale": string
}
Only include real programs with valid https:// URLs. Return { "opportunities": [] } if nothing valid is found.
`;

  try {
    const completion = await getGroq().chat.completions.create({
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      tools: [{ type: 'browser_search' }],
      temperature: 0.2,
    });
    const text = completion.choices[0]?.message?.content || '';
    const items = parseJsonObjectArray(text);
    items.forEach((item) => {
      item.source = 'groq-search';
    });
    console.log(`   → ${items.length} opportunities extracted.`);
    return items;
  } catch (error) {
    console.error(`   ❌ Groq search query failed: status ${statusOf(error)}`);
    return [];
  }
}

function structureOpportunity(raw, fallbackSource, baseline) {
  const title = String(raw.title || '').trim();
  const url = String(raw.url || '').trim();
  const subject = constrainSubject(raw.subject, baseline.subjects);
  const type = constrainType(raw.type, baseline.types);
  const format = normalizeFormat(raw.format);
  const cost = String(raw.cost || 'Free').trim();

  return {
    id: slugId(title, url),
    title,
    organizationName: String(raw.organizationName || '').trim(),
    organizationType: '',
    description: String(raw.description || '').trim() || `Explore ${title} (${type} in ${subject}).`,
    rationale: String(raw.rationale || '').trim() || `${type} in ${subject} (${cost}, ${format}).`,
    isVerified: false,
    format,
    cost,
    effortLevel: ['Low', 'Medium', 'High'].includes(raw.effortLevel) ? raw.effortLevel : 'Medium',
    deadline: String(raw.deadline || '').trim() || 'Rolling / Check Site',
    season: String(raw.season || '').trim(),
    international: String(raw.international || '').trim(),
    state: '',
    fullState: '',
    location: String(raw.location || '').trim() || (format === 'Online' ? 'Remote' : format),
    materials: Array.isArray(raw.materials) ? raw.materials.map(String).slice(0, 6) : [],
    url,
    prestigeRating: 3,
    subject,
    topic: subject,
    type,
    ageGroup: 'High School (14-18)',
    source: raw.source || fallbackSource || 'hybrid-scraper',
    scrapedAt: new Date().toISOString(),
  };
}

async function gatherAllOpportunities(baseline) {
  const all = [];
  const seenTitles = new Set(baseline.titles);
  const seenUrls = new Set(baseline.urls);

  for (const directory of DIRECTORIES) {
    const { candidates, pageText } = await fetchDirectoryText(directory);
    if (pageText && process.env.GROQ_API_KEY) {
      const extracted = await extractWithGroq(`${directory.name} directory page`, pageText, baseline);
      for (const raw of extracted) {
        const o = structureOpportunity(raw, 'hybrid-scraper', baseline);
        if (!isValidOpportunity(o)) continue;
        const normUrl = canonicalUrl(o.url);
        const normTitle = normalize(o.title);
        if (seenTitles.has(normTitle) || seenUrls.has(normUrl)) continue;
        seenTitles.add(normTitle);
        seenUrls.add(normUrl);
        all.push(o);
      }
    }
    for (const cand of candidates) {
      const o = structureOpportunity({ ...cand, description: cand.snippet }, 'hybrid-scraper', baseline);
      if (!isValidOpportunity(o)) continue;
      const normUrl = canonicalUrl(o.url);
      const normTitle = normalize(o.title);
      if (seenTitles.has(normTitle) || seenUrls.has(normUrl)) continue;
      seenTitles.add(normTitle);
      seenUrls.add(normUrl);
      all.push(o);
    }
    await sleep(REQUEST_DELAY_MS);
  }

  if (process.env.GROQ_API_KEY) {
    for (const queryText of SEARCH_QUERIES) {
      const items = await groqSearchQuery(queryText, baseline);
      for (const raw of items) {
        const o = structureOpportunity(raw, 'groq-search', baseline);
        if (!isValidOpportunity(o)) continue;
        const normUrl = canonicalUrl(o.url);
        const normTitle = normalize(o.title);
        if (seenTitles.has(normTitle) || seenUrls.has(normUrl)) continue;
        seenTitles.add(normTitle);
        seenUrls.add(normUrl);
        all.push(o);
      }
      await sleep(REQUEST_DELAY_MS);
    }
  }

  console.log(`\n🧮 Total novel opportunities gathered (excluding Capplica baseline): ${all.length}`);
  return all;
}

function initFirestore() {
  if (getApps().length > 0) return getFirestore();

  let serviceAccount;
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  stage = 'parsing FIREBASE_SERVICE_ACCOUNT JSON';
  if (serviceAccountJson) {
    serviceAccount = JSON.parse(serviceAccountJson);
  } else {
    const keyPath = path.resolve(process.cwd(), 'serviceAccountKey.json');
    if (!fs.existsSync(keyPath)) {
      stage = 'Firebase setup (missing FIREBASE_SERVICE_ACCOUNT or serviceAccountKey.json)';
      throw new Error(
        'No Firebase credentials found. Set FIREBASE_SERVICE_ACCOUNT or add serviceAccountKey.json (gitignored).'
      );
    }
    serviceAccount = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  }

  stage = 'validating Firebase service account fields and key';
  initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id || serviceAccount.projectId,
  });
  return getFirestore();
}

async function upsertOpportunities(opportunities, { skipExistingCheck = false } = {}) {
  const db = initFirestore();
  const collectionRef = db.collection('extracurriculars');

  stage = 'Firestore read';
  const existingSnap = await collectionRef.select('url', 'title', 'reviewCount').get();
  const existingUrls = new Set();
  const existingTitles = new Set();
  const existingWithReviews = new Set();

  existingSnap.forEach((docSnap) => {
    const u = docSnap.get('url');
    const t = docSnap.get('title');
    if (u) existingUrls.add(canonicalUrl(u));
    if (t) existingTitles.add(normalize(t));
    if ((docSnap.get('reviewCount') || 0) > 0) existingWithReviews.add(docSnap.id);
  });

  const toWrite = skipExistingCheck
    ? opportunities
    : opportunities.filter(
        (opp) => !existingUrls.has(canonicalUrl(opp.url)) && !existingTitles.has(normalize(opp.title))
      );

  console.log(`🔎 Writing ${toWrite.length} of ${opportunities.length} opportunities to Firestore.`);

  stage = 'Firestore write';
  let committed = 0;
  let batch = db.batch();
  let opsInBatch = 0;

  for (const opp of toWrite) {
    const ref = collectionRef.doc(opp.id);
    const payload = existingWithReviews.has(opp.id)
      ? opp
      : {
          ...opp,
          overallRating: 0,
          reviewCount: 0,
          ratingBreakdown: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
          avgOverallExperience: 0,
          avgCompetitivenessPrestige: 0,
          avgTimeCommitment: 0,
          avgMentorshipSupport: 0,
          avgCollegeAppImpact: 0,
        };

    batch.set(ref, payload, { merge: true });
    opsInBatch++;

    if (opsInBatch >= BATCH_SIZE) {
      await batch.commit();
      committed += opsInBatch;
      console.log(`   💾 Committed ${committed}/${toWrite.length} ...`);
      batch = db.batch();
      opsInBatch = 0;
    }
  }

  if (opsInBatch > 0) {
    await batch.commit();
    committed += opsInBatch;
  }

  console.log(`\n✅ Upsert complete: ${committed} opportunities written to 'extracurriculars'.`);
  return committed;
}

async function main() {
  console.log(
    `🚀 EC Match hybrid scraper starting${isImportCsv ? ' (CAPPLICA CSV IMPORT)' : ''}${isDryRun ? ' (DRY RUN)' : ''}...\n`
  );

  const csvPath = resolveCsvPath();
  const baseline = loadCapplicaBaseline(csvPath);

  if (isImportCsv) {
    if (baseline.records.length === 0) {
      throw new Error('No records found in Capplica CSV to import.');
    }
    if (isDryRun) {
      console.log('🧪 CSV import dry-run sample:', JSON.stringify(baseline.records[0], null, 2));
      return;
    }
    await upsertOpportunities(baseline.records, { skipExistingCheck: true });
    console.log('\n🎉 Capplica CSV import finished successfully.');
    return;
  }

  if (!process.env.GROQ_API_KEY) {
    console.warn('⚠️  GROQ_API_KEY is not set — skipping Groq LLM extraction/search.');
  }

  stage = 'directory and Groq collection';
  const opportunities = await gatherAllOpportunities(baseline);
  if (opportunities.length === 0) {
    console.log('ℹ️  No novel opportunities gathered. Nothing to upsert.');
    return;
  }

  if (isDryRun) {
    console.log('🧪 Dry run sample:', JSON.stringify(opportunities[0], null, 2));
    return;
  }

  await upsertOpportunities(opportunities);
  console.log('\n🎉 Scraper finished successfully.');
}

main().catch((error) => {
  const codes = new Map([
    [7, 'PERMISSION_DENIED'], [8, 'RESOURCE_EXHAUSTED'],
    [14, 'UNAVAILABLE'], [16, 'UNAUTHENTICATED'],
    ['app/invalid-credential', 'INVALID_CREDENTIAL'],
  ]);
  const code = codes.get(error?.code) || (Number.isInteger(error?.code) ? error.code : '');
  console.error(`Scraper failed during ${stage}${code ? ' (' + code + ')' : ''}.`);
  process.exit(1);
});
