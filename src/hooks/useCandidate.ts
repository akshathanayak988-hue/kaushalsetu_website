import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { EMPTY_CANDIDATE, loadCandidate, type CandidateData } from '@/lib/profile';

/** Loads the signed-in candidate's full profile. `reload` refetches after edits. */
export function useCandidate() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const email = session?.user.email ?? '';
  const [data, setData] = useState<CandidateData>(EMPTY_CANDIDATE);
  const [setupCompleted, setSetupCompleted] = useState(false);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!userId) return;
    const r = await loadCandidate(userId, email);
    setData(r.data); setSetupCompleted(r.setupCompleted); setLoading(false);
  }, [userId, email]);

  useEffect(() => { reload(); }, [reload]);
  return { data, setData, setupCompleted, loading, reload, userId };
}
