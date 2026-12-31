import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { cached, timed } from '@/lib/cache';
import { loadOccupeeJobs, mergeStoredAndLive } from '@/lib/occupee';
import type { Job } from '@/lib/types';

/** Open jobs near Moodbidri (stored copy plus live Occupee), for the skill-gap counts. A failure gives an empty list, never an error screen. */
export function useLocalJobs() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    (async () => {
      const [a, b] = await Promise.allSettled([
        cached('jobs:skillgap', 60_000, () => timed<Job[]>((sig) => supabase.from('jobs').select('*').eq('status', 'open').limit(1000).abortSignal(sig))),
        loadOccupeeJobs(),
      ]);
      if (!alive) return;
      setJobs(mergeStoredAndLive(a.status === 'fulfilled' ? a.value : [], b.status === 'fulfilled' ? b.value.jobs : []));
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);
  return { jobs, loading };
}
