import { AdminMfaSetup } from '@/components/AdminMfa';
import DeviceList from '@/components/DeviceList';
import AuditLog from '@/components/AuditLog';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Briefcase, Building2, TrendingUp, GraduationCap, Award, CheckCircle, Clock } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Loader } from '@/components/Loader';
import type { Profile, Company, Row } from '@/lib/types';
import { getInitials } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0, candidates: 0, companies: 0, trainers: 0,
    totalJobs: 0, openJobs: 0, totalApplications: 0, hired: 0,
    pendingCompanies: 0, totalCourses: 0, totalSchemes: 0,
  });
  const [recentUsers, setRecentUsers] = useState<Profile[]>([]);
  const [pendingCompanies, setPendingCompanies] = useState<Company[]>([]);

  useEffect(() => { fetchAllData(); }, []);

  async function fetchAllData() {
    setLoading(true);
    const [usersRes, candidatesRes, companiesRes, trainersRes, jobsRes, openJobsRes, appsRes, hiredRes, pendingRes, coursesRes, schemesRes, recentUsersRes, pendingCompRes] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'candidate'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'company'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'trainer'),
      supabase.from('jobs').select('id', { count: 'exact', head: true }),
      supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('status', 'open'),
      supabase.from('applications').select('id', { count: 'exact', head: true }),
      supabase.from('applications').select('id', { count: 'exact', head: true }).eq('status', 'hired'),
      supabase.from('companies').select('id', { count: 'exact', head: true }).eq('is_approved', false),
      supabase.from('courses').select('id', { count: 'exact', head: true }),
      supabase.from('schemes').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(5),
      supabase.from('companies').select('*').eq('is_approved', false).order('created_at', { ascending: false }),
    ]);

    setStats({
      totalUsers: usersRes.count || 0,
      candidates: candidatesRes.count || 0,
      companies: companiesRes.count || 0,
      trainers: trainersRes.count || 0,
      totalJobs: jobsRes.count || 0,
      openJobs: openJobsRes.count || 0,
      totalApplications: appsRes.count || 0,
      hired: hiredRes.count || 0,
      pendingCompanies: pendingRes.count || 0,
      totalCourses: coursesRes.count || 0,
      totalSchemes: schemesRes.count || 0,
    });
    setRecentUsers((recentUsersRes.data as Profile[]) || []);
    setPendingCompanies((pendingCompRes.data as Company[]) || []);

    // Fetch application status distribution
    const { data: appsData } = await supabase.from('applications').select('status');
    const statusMap: Record<string, number> = {};
    (appsData || []).forEach((a: Row) => { statusMap[a.status] = (statusMap[a.status] || 0) + 1; });

    setLoading(false);
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Admin Dashboard</h1>

      {/* Pending companies alert */}
      {pendingCompanies.length > 0 && (
        <div className="mb-6 flex items-center justify-between rounded-xl border border-accent-200 bg-accent-50 p-4 dark:border-accent-800 dark:bg-accent-950">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-accent-600" />
            <p className="text-sm font-medium text-accent-700 dark:text-accent-400">{pendingCompanies.length} company(s) awaiting approval</p>
          </div>
          <Link to="/admin/companies" className="btn-primary text-xs">Review Now</Link>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 mb-8">
        <StatCard icon={Users} label="Total Users" value={stats.totalUsers} color="primary" />
        <StatCard icon={Briefcase} label="Total Jobs" value={stats.totalJobs} color="success" />
        <StatCard icon={Building2} label="Companies" value={stats.companies} color="accent" />
        <StatCard icon={TrendingUp} label="Hired" value={stats.hired} color="primary" />
      </div>

      {/* User breakdown */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 mb-8">
        <MiniStat label="Candidates" value={stats.candidates} />
        <MiniStat label="Companies" value={stats.companies} />
        <MiniStat label="Trainers" value={stats.trainers} />
        <MiniStat label="Open Jobs" value={stats.openJobs} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Companies */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Pending Company Approvals</h2>
            {pendingCompanies.length > 0 && <Link to="/admin/companies" className="text-sm text-primary-600 hover:underline">View all</Link>}
          </div>
          {pendingCompanies.length > 0 ? (
            <div className="space-y-3">
              {pendingCompanies.slice(0, 3).map((company) => (
                <div key={company.id} className="flex items-center justify-between rounded-lg border border-gray-100 p-3 dark:border-gray-700">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{company.company_name}</p>
                    <p className="text-xs text-gray-500">{company.industry} • {company.city}</p>
                  </div>
                  <Link to="/admin/companies" className="btn-secondary text-xs px-3 py-1.5">Review</Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-gray-500 py-4">
              <CheckCircle className="h-5 w-5 text-success-500" /> All companies approved
            </div>
          )}
        </div>

        {/* Recent Users */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Recent Users</h2>
            <Link to="/admin/users" className="text-sm text-primary-600 hover:underline">Manage users</Link>
          </div>
          {recentUsers.length > 0 ? (
            <div className="space-y-3">
              {recentUsers.map((user) => (
                <div key={user.id} className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">{getInitials(user.name)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{user.name}</p>
                    <p className="text-xs text-gray-500">{user.email}</p>
                  </div>
                  <span className="badge bg-gray-100 text-gray-600 capitalize">{user.role}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-gray-500 py-4">No users registered yet</p>}
        </div>
      </div>

      {/* Quick Links */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/admin/companies" className="card text-center group hover:border-primary-300">
          <Building2 className="mx-auto h-8 w-8 text-primary-600" />
          <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white group-hover:text-primary-600">Approve Companies</p>
        </Link>
        <Link to="/admin/jobs" className="card text-center group hover:border-primary-300"><span className="font-semibold">Job listings and feeds</span></Link>
        <Link to="/admin/users" className="card text-center group hover:border-primary-300">
          <Users className="mx-auto h-8 w-8 text-primary-600" />
          <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white group-hover:text-primary-600">Manage Users</p>
        </Link>
        <Link to="/courses" className="card text-center group hover:border-primary-300">
          <GraduationCap className="mx-auto h-8 w-8 text-primary-600" />
          <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white group-hover:text-primary-600">View Courses</p>
        </Link>
        <Link to="/schemes" className="card text-center group hover:border-primary-300">
          <Award className="mx-auto h-8 w-8 text-primary-600" />
          <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white group-hover:text-primary-600">View Schemes</p>
        </Link>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: LucideIcon; label: string; value: number; color: string }) {
  const colorMap: Record<string, string> = {
    primary: 'bg-primary-50 text-primary-600 dark:bg-primary-950',
    success: 'bg-success-50 text-success-600 dark:bg-success-950',
    accent: 'bg-accent-50 text-accent-600 dark:bg-accent-950',
  };
  return (
    <div className="card flex items-center gap-3 py-4">
      <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${colorMap[color]}`}><Icon className="h-5 w-5" /></div>
      <div><p className="text-xl font-bold text-gray-900 dark:text-white">{value}</p><p className="text-xs text-gray-500">{label}</p></div>
      <div className="mt-6 grid gap-4 md:grid-cols-2"><AdminMfaSetup /><DeviceList /></div>
      <div className="mt-4"><AuditLog /></div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 text-center dark:border-gray-700 dark:bg-gray-800">
      <p className="text-lg font-bold text-gray-900 dark:text-white">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}
