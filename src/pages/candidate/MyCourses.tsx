import { safeUrl } from '@/lib/safe';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Award } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Loader } from '@/components/Loader';
import { formatDate } from '@/lib/utils';
import type { Enrollment, Row } from '@/lib/types';

export default function MyCourses() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (session?.user) fetchEnrollments();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user]);

  async function fetchEnrollments() {
    setLoading(true);
    const { data } = await supabase
      .from('enrollments')
      .select('*, course:courses(*)')
      .eq('candidate_id', session!.user.id)
      .order('enrolled_at', { ascending: false });
    setEnrollments((data as Enrollment[]) || []);
    setLoading(false);
  }

  async function updateProgress(enrollmentId: string, progress: number) {
    const updates: Row = { progress };
    if (progress === 100) {
      updates.status = 'completed';
      updates.certificate_url = `https://kaushalsetu.in/cert/${enrollmentId}`;
    }
    const { error } = await supabase.from('enrollments').update(updates).eq('id', enrollmentId);
    if (error) {
      showToast(error.message, 'error');
    } else {
      showToast('Progress updated', 'success');
      fetchEnrollments();
    }
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">My Courses</h1>
      {enrollments.length > 0 ? (
        <div className="space-y-4">
          {enrollments.map((enr) => (
            <div key={enr.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <Link to={`/courses/${enr.course_id}`} className="text-base font-semibold text-gray-900 dark:text-white hover:text-primary-600">
                    {enr.course?.title}
                  </Link>
                  <p className="text-sm text-gray-500 mt-0.5">{enr.course?.institute}</p>
                  <p className="text-xs text-gray-400 mt-1">Enrolled {formatDate(enr.enrolled_at)}</p>
                </div>
                <span className={`badge ${enr.status === 'completed' ? 'bg-success-100 text-success-700' : enr.status === 'dropped' ? 'bg-error-100 text-error-700' : 'bg-primary-50 text-primary-700'}`}>
                  {enr.status}
                </span>
              </div>

              {enr.status === 'enrolled' && (
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-gray-500">Progress: {enr.progress}%</span>
                    <div className="flex gap-2">
                      <button onClick={() => updateProgress(enr.id, Math.min(enr.progress + 25, 100))} className="btn-secondary text-xs px-3 py-1">+25%</button>
                      <button onClick={() => updateProgress(enr.id, 100)} className="btn-secondary text-xs px-3 py-1">Mark Complete</button>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700">
                    <div className="h-2 rounded-full bg-primary-600 transition-all" style={{ width: `${enr.progress}%` }} />
                  </div>
                </div>
              )}

              {enr.status === 'completed' && enr.certificate_url && (
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-success-50 p-3 dark:bg-success-950">
                  <Award className="h-5 w-5 text-success-600" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-success-700 dark:text-success-400">Certificate Available</p>
                  </div>
                  <a href={safeUrl(enr.certificate_url) ?? "#"} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-success-600 hover:underline">Download</a>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <GraduationCap className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-4 text-gray-500">No courses enrolled yet</p>
          <Link to="/courses" className="btn-primary mt-4">Browse Courses</Link>
        </div>
      )}
    </div>
  );
}
