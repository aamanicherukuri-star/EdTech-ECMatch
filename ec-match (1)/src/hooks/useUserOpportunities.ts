import { useState, useEffect, useMemo, useCallback } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { normalizeOpportunity } from '../lib/opportunityUtils';
import { Opportunity, UserOpportunity, UserRanking } from '../types';

function sanitizeDocId(id: string): string {
  return id.replace(/\//g, '_');
}

function defaultRankingFor(opp: Opportunity): UserRanking {
  if (opp.prestigeRating >= 4) return 'Best';
  if (opp.cost.toLowerCase() === 'free') return 'Best';
  return 'Medium';
}

export function useUserOpportunities(user: User | null) {
  const [opportunities, setOpportunities] = useState<UserOpportunity[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!user) {
      setOpportunities([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const colRef = collection(db, 'users', user.uid, 'opportunities');

    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((d) => {
          const raw = d.data() as Partial<UserOpportunity>;
          const normalized = normalizeOpportunity({ id: raw.id || d.id, ...raw });
          return {
            ...normalized,
            status: raw.status ?? 'Saved',
            ranking: raw.ranking ?? defaultRankingFor(normalized),
            savedAt: raw.savedAt ?? '',
            hoursLogged: Number(raw.hoursLogged) || 0,
            impactSummary: raw.impactSummary ?? '',
            notes: raw.notes ?? '',
          } as UserOpportunity;
        });

        items.sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
        setOpportunities(items);
        setLoading(false);
      },
      (error) => {
        console.error('Error subscribing to user opportunities:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const savedIds = useMemo(
    () => new Set(opportunities.map((o) => o.id)),
    [opportunities]
  );

  const saveOpportunity = useCallback(
    async (rawOpp: Opportunity) => {
      if (!user) throw new Error('Sign in required to save opportunities.');
      const opp = normalizeOpportunity(rawOpp);
      if (savedIds.has(opp.id)) return;

      const docId = sanitizeDocId(opp.id);
      const payload: UserOpportunity = {
        ...opp,
        status: 'Saved',
        ranking: defaultRankingFor(opp),
        savedAt: new Date().toISOString(),
        hoursLogged: 0,
        impactSummary: '',
        notes: '',
      };

      await setDoc(doc(db, 'users', user.uid, 'opportunities', docId), payload);
    },
    [user, savedIds]
  );

  const updateOpportunity = useCallback(
    async (oppId: string, patch: Partial<UserOpportunity>) => {
      if (!user) return;
      const docId = sanitizeDocId(oppId);
      await updateDoc(doc(db, 'users', user.uid, 'opportunities', docId), patch);
    },
    [user]
  );

  const removeOpportunity = useCallback(
    async (oppId: string) => {
      if (!user) return;
      const docId = sanitizeDocId(oppId);
      await deleteDoc(doc(db, 'users', user.uid, 'opportunities', docId));
    },
    [user]
  );

  return {
    opportunities,
    savedIds,
    loading,
    saveOpportunity,
    updateOpportunity,
    removeOpportunity,
  };
}
