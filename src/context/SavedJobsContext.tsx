import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

interface Ctx { saved: Set<string>; toggle: (jobId: string) => Promise<boolean> }
const SavedJobsContext = createContext<Ctx>({ saved: new Set(), toggle: async () => false });

/** Loads the user's saved job ids ONCE, instead of one query per job card. */
export function SavedJobsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [saved, setSaved] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!uid) { setSaved(new Set()); return; }
    supabase.from('saved_jobs').select('job_id').eq('user_id', uid).then(({ data }) => setSaved(new Set((data ?? []).map((r: { job_id: string }) => r.job_id))));
  }, [uid]);

  const toggle = useCallback(async (jobId: string) => {
    if (!uid) return false;
    const has = saved.has(jobId);
    setSaved((s) => { const n = new Set(s); if (has) n.delete(jobId); else n.add(jobId); return n; }); // optimistic
    const { error } = has
      ? await supabase.from('saved_jobs').delete().eq('user_id', uid).eq('job_id', jobId)
      : await supabase.from('saved_jobs').insert({ user_id: uid, job_id: jobId });
    if (error) setSaved((s) => { const n = new Set(s); if (has) n.add(jobId); else n.delete(jobId); return n; }); // roll back
    return !error;
  }, [uid, saved]);

  const value = useMemo(() => ({ saved, toggle }), [saved, toggle]);
  return <SavedJobsContext.Provider value={value}>{children}</SavedJobsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSavedJobs = () => useContext(SavedJobsContext);
