import {
  doc,
  runTransaction,
  getDoc,
  collection,
  query,
  orderBy,
  getDocs,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  Review,
  ReviewMetrics,
  ExtracurricularRatingAggregates,
  REVIEW_METRICS,
  RatingBreakdown,
} from '../types';

const EC_COLLECTION = 'extracurriculars';
const REVIEWS_SUBCOLLECTION = 'reviews';

export function ecRef(ecId: string) {
  return doc(db, EC_COLLECTION, ecId);
}

export function reviewRef(ecId: string, userId: string) {
  return doc(db, EC_COLLECTION, ecId, REVIEWS_SUBCOLLECTION, userId);
}

export interface ReviewInput {
  rating: number; // 1-5
  metrics: ReviewMetrics;
  title: string;
  body: string;
  yearParticipated: string;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function toIsoDate(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value && typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value) {
    return value;
  }
  return new Date().toISOString();
}

function mapReviewDoc(id: string, data: Record<string, unknown>): Review {
  return {
    id,
    userId: String(data.userId || id),
    userName: String(data.userName || 'Student'),
    userEmail: data.userEmail ? String(data.userEmail) : undefined,
    rating: Number(data.rating) || 0,
    metrics: (data.metrics as ReviewMetrics) ?? {
      overallExperience: 3,
      competitivenessPrestige: 3,
      timeCommitment: 3,
      mentorshipSupport: 3,
      collegeAppImpact: 3,
    },
    title: String(data.title || ''),
    body: String(data.body || ''),
    yearParticipated: String(data.yearParticipated || ''),
    createdAt: toIsoDate(data.createdAt),
    updatedAt: toIsoDate(data.updatedAt),
  };
}

/**
 * Recompute aggregated rating fields incrementally inside a Firestore transaction.
 */
export function computeAggregates(
  current: Partial<ExtracurricularRatingAggregates> | null,
  oldReview: Review | null,
  newReview: Review | null
): ExtracurricularRatingAggregates {
  const breakdown: RatingBreakdown = {
    ...(current?.ratingBreakdown ?? { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 }),
  };
  let count = current?.reviewCount ?? 0;

  const baseAvg = (m: (typeof REVIEW_METRICS)[number]) => {
    const key = `avg${capitalize(m)}` as keyof ExtracurricularRatingAggregates;
    return (current?.[key] as number | undefined) ?? 0;
  };

  if (oldReview) {
    const oldStar = String(Math.min(5, Math.max(1, Math.round(oldReview.rating)))) as keyof RatingBreakdown;
    breakdown[oldStar] -= 1;
    count -= 1;
  }

  if (newReview) {
    const newStar = String(Math.min(5, Math.max(1, Math.round(newReview.rating)))) as keyof RatingBreakdown;
    breakdown[newStar] += 1;
    count += 1;
  }

  for (const star of Object.keys(breakdown) as (keyof RatingBreakdown)[]) {
    if (breakdown[star] < 0) breakdown[star] = 0;
  }
  if (count < 0) count = 0;

  const overallRating =
    count > 0
      ? Math.round(
          ((1 * breakdown['1'] +
            2 * breakdown['2'] +
            3 * breakdown['3'] +
            4 * breakdown['4'] +
            5 * breakdown['5']) /
            count) *
            10
        ) / 10
      : 0;

  const averages: Record<string, number> = {};
  for (const m of REVIEW_METRICS) {
    const key = `avg${capitalize(m)}`;
    const oldCount = count + (oldReview ? 1 : 0) - (newReview ? 1 : 0);
    let sum = baseAvg(m) * oldCount;
    if (oldReview) sum -= oldReview.metrics[m];
    if (newReview) sum += newReview.metrics[m];
    averages[key] = count > 0 ? Math.round((sum / count) * 100) / 100 : 0;
  }

  return {
    overallRating,
    reviewCount: count,
    ratingBreakdown: breakdown,
    avgOverallExperience: averages.avgOverallExperience ?? 0,
    avgCompetitivenessPrestige: averages.avgCompetitivenessPrestige ?? 0,
    avgTimeCommitment: averages.avgTimeCommitment ?? 0,
    avgMentorshipSupport: averages.avgMentorshipSupport ?? 0,
    avgCollegeAppImpact: averages.avgCollegeAppImpact ?? 0,
  };
}

/**
 * Create or update the current user's review for an extracurricular inside a
 * Firestore transaction, then recompute the parent's aggregated ratings.
 */
export async function submitReview(
  ecId: string,
  user: { uid: string; displayName?: string | null; email?: string | null },
  input: ReviewInput
): Promise<void> {
  if (!user.uid) throw new Error('Authenticated user required.');

  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) throw new Error('Review title is required.');

  const parentRef = ecRef(ecId);
  const reviewDocRef = reviewRef(ecId, user.uid);

  await runTransaction(db, async (tx) => {
    const parentSnap = await tx.get(parentRef);
    const current: Partial<ExtracurricularRatingAggregates> | null = parentSnap.exists()
      ? (parentSnap.data() as Partial<ExtracurricularRatingAggregates>)
      : null;

    const oldSnap = await tx.get(reviewDocRef);
    const oldRaw = oldSnap.exists() ? oldSnap.data() : null;
    const oldReview: Review | null = oldRaw ? mapReviewDoc(oldSnap.id, oldRaw) : null;

    const nowIso = new Date().toISOString();
    const clampedRating = Math.min(5, Math.max(1, Math.round(input.rating)));

    const computedReview: Review = {
      id: user.uid,
      userId: user.uid,
      userName: user.displayName || user.email?.split('@')[0] || 'Student',
      rating: clampedRating,
      metrics: input.metrics,
      title: trimmedTitle.slice(0, 100),
      body: input.body.trim().slice(0, 2000),
      yearParticipated: (input.yearParticipated.trim() || new Date().getFullYear().toString()).slice(0, 20),
      createdAt: oldReview?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    const aggregates = computeAggregates(current, oldReview, computedReview);

    const existingCreatedAt =
      oldRaw?.createdAt instanceof Timestamp ? oldRaw.createdAt : serverTimestamp();

    const firestoreReviewPayload = {
      id: user.uid,
      userId: user.uid,
      userName: computedReview.userName,
      rating: computedReview.rating,
      metrics: computedReview.metrics,
      title: computedReview.title,
      body: computedReview.body,
      yearParticipated: computedReview.yearParticipated,
      createdAt: existingCreatedAt,
      updatedAt: serverTimestamp(),
    };

    tx.set(reviewDocRef, firestoreReviewPayload);

    if (parentSnap.exists()) {
      tx.update(parentRef, { ...aggregates, updatedAt: serverTimestamp() });
    } else {
      tx.set(parentRef, { id: ecId, ...aggregates, updatedAt: serverTimestamp() });
    }
  });
}

/**
 * Delete the current user's review for an extracurricular inside a transaction
 * and recompute the parent's aggregated ratings.
 */
export async function deleteReview(ecId: string, userId: string): Promise<void> {
  if (!userId) throw new Error('Authenticated user required.');

  const parentRef = ecRef(ecId);
  const reviewDocRef = reviewRef(ecId, userId);

  await runTransaction(db, async (tx) => {
    const parentSnap = await tx.get(parentRef);
    const current: Partial<ExtracurricularRatingAggregates> | null = parentSnap.exists()
      ? (parentSnap.data() as Partial<ExtracurricularRatingAggregates>)
      : null;

    const oldSnap = await tx.get(reviewDocRef);
    if (!oldSnap.exists()) throw new Error('No review to delete.');
    const oldReview = mapReviewDoc(oldSnap.id, oldSnap.data());

    const aggregates = computeAggregates(current, oldReview, null);

    tx.delete(reviewDocRef);
    if (parentSnap.exists()) {
      tx.update(parentRef, { ...aggregates, updatedAt: serverTimestamp() });
    }
  });
}

/** Fetch all reviews for an extracurricular (public read). */
export async function getReviews(ecId: string): Promise<Review[]> {
  const q = query(
    collection(db, EC_COLLECTION, ecId, REVIEWS_SUBCOLLECTION),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => mapReviewDoc(d.id, d.data()));
}

/** Subscribe to real-time reviews for an extracurricular. */
export function subscribeReviews(
  ecId: string,
  callback: (reviews: Review[]) => void,
  onError?: (error: Error) => void
) {
  const q = query(
    collection(db, EC_COLLECTION, ecId, REVIEWS_SUBCOLLECTION),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => mapReviewDoc(d.id, d.data())));
    },
    (err) => {
      console.warn('Review subscription error:', err);
      onError?.(err);
    }
  );
}

/** Get the current user's existing review for an extracurricular, if any. */
export async function getMyReview(ecId: string, userId: string): Promise<Review | null> {
  const snap = await getDoc(reviewRef(ecId, userId));
  if (!snap.exists()) return null;
  return mapReviewDoc(snap.id, snap.data());
}
