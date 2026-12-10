/**
 * Exports all emails from the Firestore `waitlist` collection into waitlist_export.csv.
 *
 * Usage:
 *   npm run export:waitlist
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import fs from 'fs';
import path from 'path';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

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
    'No Firebase credentials found. Set FIREBASE_SERVICE_ACCOUNT in .env.local or place serviceAccountKey.json in ec-match (1)/.'
  );
}

function escapeCsv(value) {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function main() {
  const serviceAccount = loadServiceAccount();
  if (getApps().length === 0) {
    initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id || serviceAccount.projectId,
    });
  }

  const db = getFirestore();
  const snap = await db.collection('waitlist').orderBy('createdAt', 'asc').get();

  const seenEmails = new Set();
  const rows = [['email', 'createdAt', 'source'].join(',')];

  snap.forEach((docSnap) => {
    const data = docSnap.data();
    const email = String(data.email || '').trim().toLowerCase();
    if (!email || seenEmails.has(email)) return;
    seenEmails.add(email);

    const createdAt =
      data.createdAt && typeof data.createdAt.toDate === 'function'
        ? data.createdAt.toDate().toISOString()
        : String(data.createdAt || '');

    rows.push([escapeCsv(email), escapeCsv(createdAt), escapeCsv(data.source || 'landing_page')].join(','));
  });

  const outPath = path.resolve(process.cwd(), 'waitlist_export.csv');
  fs.writeFileSync(outPath, rows.join('\n') + '\n', 'utf8');
  console.log(`✅ Exported ${seenEmails.size} unique waitlist emails to ${outPath}`);
}

main().catch((err) => {
  console.error('❌ Export failed:', err.message || err);
  process.exit(1);
});
