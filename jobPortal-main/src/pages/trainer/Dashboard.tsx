import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Plus, Users, TrendingUp } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Loader } from '@/components/Loader';
import Modal from '@/components/Modal';
import type { Course, Enrollment, Skill } from '@/lib/types';

export default function TrainerDashboard() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<(Course & { enrollment_count?: number })[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '', description: '', category: '', skills_taught: [] as string[], institute: '',
    mode: 'online', duration: '', fee: 0, city: '', seats: 30, is_government_scheme: false, certificate_provided: true,
  });
  const [newSkill, setNewSkill] = useState('');

  useEffect(() => {
    if (session?.user) fetchData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user]);

  async function fetchData() {
    setLoading(true);
    const [coursesRes, skillsRes] = await Promise.all([
      supabase.from('courses').select('*').eq('trainer_id', session!.user.id).order('created_at', { ascending: false }),
      supabase.from('skills').select('*').order('name'),
    ]);
    const coursesData = (coursesRes.data as Course[]) || [];
    setSkills((skillsRes.data as Skill[]) || []);

    const withCounts = await Promise.all(
      coursesData.map(async (course) => {
        const { count } = await supabase.from('enrollments').select('id', { count: 'exact', head: true }).eq('course_id', course.id);
        return { ...course, enrollment_count: count || 0 };
      })
    );
    setCourses(withCounts);

    // Recent enrollments
    if (coursesData.length > 0) {
      const courseIds = coursesData.map((c) => c.id);
      const { data: enrData } = await supabase
        .from('enrollments')
        .select('*, course:courses(*)')
        .in('course_id', courseIds)
        .order('enrolled_at', { ascending: false })
        .limit(10);
      setEnrollments((enrData as Enrollment[]) || []);
    }
    setLoading(false);
  }

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.from('courses').insert({
      ...form,
      trainer_id: session!.user.id,
      start_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    });
    if (error) showToast(error.message, 'error');
    else { showToast('Course created successfully', 'success'); setShowModal(false); fetchData(); setForm({ title: '', description: '', category: '', skills_taught: [], institute: '', mode: 'online', duration: '', fee: 0, city: '', seats: 30, is_government_scheme: false, certificate_provided: true }); }
    setSaving(false);
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Trainer Dashboard</h1>
        <button onClick={() => setShowModal(true)} className="btn-primary"><Plus className="h-4 w-4" /> New Course</button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 mb-8">
        <div className="card flex items-center gap-3 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-950"><GraduationCap className="h-5 w-5" /></div>
          <div><p className="text-xl font-bold text-gray-900 dark:text-white">{courses.length}</p><p className="text-xs text-gray-500">Courses</p></div>
        </div>
        <div className="card flex items-center gap-3 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success-50 text-success-600 dark:bg-success-950"><Users className="h-5 w-5" /></div>
          <div><p className="text-xl font-bold text-gray-900 dark:text-white">{courses.reduce((sum, c) => sum + (c.enrollment_count || 0), 0)}</p><p className="text-xs text-gray-500">Total Enrollments</p></div>
        </div>
        <div className="card flex items-center gap-3 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-50 text-accent-600 dark:bg-accent-950"><TrendingUp className="h-5 w-5" /></div>
          <div><p className="text-xl font-bold text-gray-900 dark:text-white">{enrollments.filter((e) => e.status === 'completed').length}</p><p className="text-xs text-gray-500">Completed</p></div>
        </div>
      </div>

      {/* Courses */}
      <div className="card mb-6">
        <h2 className="font-semibold text-gray-900 dark:text-white mb-4">My Courses</h2>
        {courses.length > 0 ? (
          <div className="space-y-3">
            {courses.map((course) => (
              <div key={course.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 dark:border-gray-700">
                <div className="min-w-0 flex-1">
                  <Link to={`/courses/${course.id}`} className="text-sm font-medium text-gray-900 dark:text-white hover:text-primary-600">{course.title}</Link>
                  <p className="text-xs text-gray-500 mt-0.5">{course.mode} • {course.city || 'Online'} • {course.duration || 'Self-paced'}</p>
                </div>
                <span className="flex items-center gap-1 text-xs text-gray-500"><Users className="h-3.5 w-3.5" /> {course.enrollment_count}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <GraduationCap className="mx-auto h-8 w-8 text-gray-300" />
            <p className="mt-2 text-sm text-gray-500">No courses created yet</p>
            <button onClick={() => setShowModal(true)} className="btn-secondary mt-3 text-xs">Create your first course</button>
          </div>
        )}
      </div>

      {/* Recent Enrollments */}
      <div className="card">
        <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Recent Enrollments</h2>
        {enrollments.length > 0 ? (
          <div className="space-y-3">
            {enrollments.map((enr) => (
              <div key={enr.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 dark:border-gray-700">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{enr.course?.title}</p>
                  <div className="mt-1 h-1.5 w-24 rounded-full bg-gray-200 dark:bg-gray-700">
                    <div className="h-1.5 rounded-full bg-primary-600" style={{ width: `${enr.progress}%` }} />
                  </div>
                </div>
                <span className={`badge ${enr.status === 'completed' ? 'bg-success-100 text-success-700' : enr.status === 'dropped' ? 'bg-error-100 text-error-700' : 'bg-primary-50 text-primary-700'}`}>{enr.status}</span>
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-gray-500 text-center py-6">No enrollments yet</p>}
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Create New Course" size="lg">
        <form onSubmit={handleCreateCourse} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Course Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-field mt-1" placeholder="e.g., Advanced Welding" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Description *</label>
            <textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field mt-1 resize-none" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-field mt-1">
                <option value="">Select category</option>
                <option value="IT">IT</option>
                <option value="Technical">Technical</option>
                <option value="Textile">Textile</option>
                <option value="Service">Service</option>
                <option value="Green Energy">Green Energy</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Mode</label>
              <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="input-field mt-1">
                <option value="online">Online</option>
                <option value="offline">Offline</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Institute</label>
              <input value={form.institute} onChange={(e) => setForm({ ...form, institute: e.target.value })} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Duration</label>
              <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="e.g., 3 months" className="input-field mt-1" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Fee (₹)</label>
              <input type="number" min="0" value={form.fee} onChange={(e) => setForm({ ...form, fee: parseInt(e.target.value) || 0 })} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Seats</label>
              <input type="number" min="1" value={form.seats} onChange={(e) => setForm({ ...form, seats: parseInt(e.target.value) || 1 })} className="input-field mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">City</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-field mt-1" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Skills Taught</label>
            <div className="mt-1 flex flex-wrap gap-2 mb-2">
              {form.skills_taught.map((s) => (
                <span key={s} className="badge bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300 flex items-center gap-1">
                  {s}
                  <button type="button" onClick={() => setForm({ ...form, skills_taught: form.skills_taught.filter((x) => x !== s) })}>×</button>
                </span>
              ))}
            </div>
            <select value={newSkill} onChange={(e) => { if (e.target.value && !form.skills_taught.includes(e.target.value)) { setForm({ ...form, skills_taught: [...form.skills_taught, e.target.value] }); } setNewSkill(''); }} className="input-field">
              <option value="">Add a skill...</option>
              {skills.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.is_government_scheme} onChange={(e) => setForm({ ...form, is_government_scheme: e.target.checked })} className="rounded border-gray-300 text-primary-600" />
              Government Scheme
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.certificate_provided} onChange={(e) => setForm({ ...form, certificate_provided: e.target.checked })} className="rounded border-gray-300 text-primary-600" />
              Certificate Provided
            </label>
          </div>
          <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? 'Creating...' : 'Create Course'}</button>
        </form>
      </Modal>
    </div>
  );
}
