import { useParams, Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowLeft, MapPin, Clock, IndianRupee, Award, GraduationCap, Users, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { formatDate } from '@/lib/utils';
import { Loader } from '@/components/Loader';
import Modal from '@/components/Modal';
import type { Course } from '@/lib/types';

export default function CourseDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile, session } = useAuth();
  const { showToast } = useToast();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrolled, setEnrolled] = useState(false);
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    if (id) fetchCourse();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function fetchCourse() {
    setLoading(true);
    const { data } = await supabase.from('courses').select('*').eq('id', id!).maybeSingle();
    setCourse(data as Course | null);

    if (session?.user && profile?.role === 'candidate') {
      const { data: existingEnrollment } = await supabase
        .from('enrollments')
        .select('id')
        .eq('course_id', id!)
        .eq('candidate_id', session.user.id)
        .maybeSingle();
      setEnrolled(!!existingEnrollment);
    }
    setLoading(false);
  }

  async function handleEnroll() {
    if (!session?.user || profile?.role !== 'candidate') {
      showToast('Please login as a candidate to enroll', 'warning');
      navigate('/login');
      return;
    }
    setEnrolling(true);
    const { error } = await supabase.from('enrollments').insert({
      course_id: course!.id,
      candidate_id: session.user.id,
    });
    if (error) {
      showToast(error.message, 'error');
    } else {
      showToast('Enrolled successfully!', 'success');
      setEnrolled(true);
      setShowEnrollModal(false);
    }
    setEnrolling(false);
  }

  if (loading) return <Loader />;
  if (!course) {
    return (
      <div className="text-center py-20">
        <p className="text-lg text-gray-500">Course not found</p>
        <Link to="/courses" className="btn-primary mt-4">Back to Courses</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/courses" className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-primary-600 mb-6">
        <ArrowLeft className="h-4 w-4" /> Back to Courses
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-start gap-3">
              {course.is_government_scheme && (
                <span className="badge bg-accent-100 text-accent-700"><Award className="h-3 w-3 mr-1" /> Govt Scheme</span>
              )}
              <span className="badge bg-primary-50 text-primary-700 capitalize dark:bg-primary-950 dark:text-primary-300">{course.mode}</span>
              {course.certificate_provided && (
                <span className="badge bg-success-100 text-success-700"><GraduationCap className="h-3 w-3 mr-1" /> Certified</span>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-bold text-gray-900 dark:text-white">{course.title}</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{course.institute}</p>
            <p className="mt-4 text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{course.description}</p>

            {course.skills_taught.length > 0 && (
              <div className="mt-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Skills You'll Learn</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {course.skills_taught.map((skill) => (
                    <span key={skill} className="badge bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">{skill}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="card">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Course Details</h3>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-gray-500 flex items-center gap-1"><IndianRupee className="h-4 w-4" /> Fee</dt>
                <dd className="font-medium text-gray-900 dark:text-white">{course.fee === 0 ? 'Free' : `₹${course.fee.toLocaleString('en-IN')}`}</dd>
              </div>
              {course.duration && (
                <div className="flex items-center justify-between">
                  <dt className="text-gray-500 flex items-center gap-1"><Clock className="h-4 w-4" /> Duration</dt>
                  <dd className="font-medium text-gray-900 dark:text-white">{course.duration}</dd>
                </div>
              )}
              {course.city && (
                <div className="flex items-center justify-between">
                  <dt className="text-gray-500 flex items-center gap-1"><MapPin className="h-4 w-4" /> Location</dt>
                  <dd className="font-medium text-gray-900 dark:text-white">{course.city}</dd>
                </div>
              )}
              <div className="flex items-center justify-between">
                <dt className="text-gray-500 flex items-center gap-1"><Users className="h-4 w-4" /> Seats</dt>
                <dd className="font-medium text-gray-900 dark:text-white">{course.seats}</dd>
              </div>
              {course.start_date && (
                <div className="flex items-center justify-between">
                  <dt className="text-gray-500">Start Date</dt>
                  <dd className="font-medium text-gray-900 dark:text-white">{formatDate(course.start_date)}</dd>
                </div>
              )}
            </dl>
            <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
              {enrolled ? (
                <div className="flex items-center justify-center gap-2 rounded-lg bg-success-50 py-3 text-sm font-medium text-success-700 dark:bg-success-950 dark:text-success-400">
                  <CheckCircle className="h-5 w-5" /> Enrolled
                </div>
              ) : (
                <button onClick={() => setShowEnrollModal(true)} className="btn-primary w-full">
                  Enroll Now
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <Modal isOpen={showEnrollModal} onClose={() => setShowEnrollModal(false)} title="Enroll in Course">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            You are about to enroll in <strong className="text-gray-900 dark:text-white">{course.title}</strong> at {course.institute}.
          </p>
          {course.fee > 0 && (
            <div className="rounded-lg bg-warning-50 p-3 dark:bg-warning-950">
              <p className="text-sm font-medium text-warning-700 dark:text-warning-400">Course Fee: ₹{course.fee.toLocaleString('en-IN')}</p>
            </div>
          )}
          <div className="flex items-start gap-2 text-xs text-gray-500">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <p>You can track your progress and download your certificate after completion from your dashboard.</p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => setShowEnrollModal(false)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={handleEnroll} disabled={enrolling} className="btn-primary flex-1">
              {enrolling ? 'Enrolling...' : 'Confirm Enrollment'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
