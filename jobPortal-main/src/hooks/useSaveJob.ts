import { useSavedJobs } from '@/context/SavedJobsContext';
import { useToast } from '@/context/ToastContext';

export function useSaveJob(jobId: string) {
  const { saved, toggle } = useSavedJobs();
  const { showToast } = useToast();
  const isSaved = saved.has(jobId);
  return {
    isSaved,
    toggleSave: async () => {
      const ok = await toggle(jobId);
      if (ok === false) showToast('Could not update saved jobs. Please try again.', 'error');
      else showToast(isSaved ? 'Removed from saved jobs.' : 'Job saved.', 'success');
    },
  };
}
