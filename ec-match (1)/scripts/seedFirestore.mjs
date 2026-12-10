/**
 * Seeds Firestore `extracurriculars/{id}` with all 1,142 rows from src/Database.csv.
 *
 * Usage:
 *   npm run seed:dry         # Validate & preview without writing to Firestore
 *   npm run seed:firestore   # Upsert all rows into Firestore (requires credentials)
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const isDryRun = process.argv.includes('--dry-run');
const BATCH_SIZE = 450;

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : String(val ?? '').trim();
}

function normalizeFormat(raw) {
  const val = cleanStr(raw).toLowerCase();
  if (!val) return 'Online';
  if (val.includes('hybrid') || (val.includes('in-person') && val.includes('remote'))) return 'Hybrid';
  if (val.includes('remote') || val.includes('online') || val.includes('virtual')) return 'Online';
  if (val.includes('in-person') || val.includes('in person')) return 'In-person';
  return 'Online';
}

function rowToDoc(row) {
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
    id: cleanStr(row.id),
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

function loadServiceAccount() {
  const envJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (envJson) {
    return JSON.parse(envJson);
  }
  const keyPath = path.resolve(process.cwd(), 'serviceAccountKey.json');
  if (fs.existsSync(keyPath)) {
    return JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  }
  throw new Error(
    'No Firebase credentials found. Set FIREBASE_SERVICE_ACCOUNT in .env.local or place serviceAccountKey.json (gitignored) in ec-match (1)/.'
  );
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
  return path.resolve(process.cwd(), 'src/Database.csv');
}

async function main() {
  const csvPath = resolveCsvPath();
  if (!fs.existsSync(csvPath)) {
    throw new Error(`CSV file not found at ${csvPath}`);
  }
  console.log(`📄 Reading CSV: ${csvPath}`);

  const csvText = fs.readFileSync(csvPath, 'utf8');
  const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });
  if (parsed.errors?.length) {
    console.warn(`⚠️  CSV parse warnings: ${parsed.errors.length}`);
  }

  const docs = [];
  const seenIds = new Set();
  const subjects = new Set();
  const types = new Set();
  let missingFields = 0;

  for (const row of parsed.data) {
    const docData = rowToDoc(row);
    if (!docData.id || !docData.title || !docData.url) {
      missingFields++;
      continue;
    }
    if (seenIds.has(docData.id)) continue;
    seenIds.add(docData.id);
    subjects.add(docData.subject);
    types.add(docData.type);
    docs.push(docData);
  }

  console.log(`📊 Parsed ${docs.length} unique extracurriculars from Database.csv (skipped ${missingFields} invalid rows).`);
  console.log(`   Subjects (${subjects.size}): ${Array.from(subjects).join(', ')}`);
  console.log(`   Types (${types.size}): ${Array.from(types).join(', ')}`);
  console.log(`   Sample doc:`, JSON.stringify(docs[0], null, 2));

  if (isDryRun) {
    console.log('\n✅ Dry run succeeded. Re-run with `npm run seed:firestore` once credentials are ready.');
    return;
  }

  const serviceAccount = loadServiceAccount();
  if (getApps().length === 0) {
    initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id || serviceAccount.projectId,
    });
  }

  const db = getFirestore();
  const collectionRef = db.collection('extracurriculars');

  // Check existing docs so we only initialize rating aggregates on docs without reviews
  const existingSnap = await collectionRef.select('reviewCount').get();
  const existingIdsWithReviews = new Set();
  existingSnap.forEach((d) => {
    if ((d.get('reviewCount') || 0) > 0) {
      existingIdsWithReviews.add(d.id);
    }
  });

  let written = 0;
  let batch = db.batch();
  let opsInBatch = 0;

  for (const item of docs) {
    const docRef = collectionRef.doc(item.id);
    const payload = existingIdsWithReviews.has(item.id)
      ? item
      : {
          ...item,
          overallRating: 0,
          reviewCount: 0,
          ratingBreakdown: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
          avgOverallExperience: 0,
          avgCompetitivenessPrestige: 0,
          avgTimeCommitment: 0,
          avgMentorshipSupport: 0,
          avgCollegeAppImpact: 0,
        };

    batch.set(docRef, payload, { merge: true });
    opsInBatch++;

    if (opsInBatch >= BATCH_SIZE) {
      await batch.commit();
      written += opsInBatch;
      console.log(`   💾 Committed ${written}/${docs.length}...`);
      batch = db.batch();
      opsInBatch = 0;
    }
  }

  if (opsInBatch > 0) {
    await batch.commit();
    written += opsInBatch;
  }

  console.log(`\n✅ Firestore seed complete: ${written} documents upserted to 'extracurriculars'.`);
}

main().catch((err) => {
  console.error('❌ Seed failed:', err.message || err);
  process.exit(1);
});
