import { filterTerm } from '@/lib/safe';
import { useEffect, useState } from 'react';
import { Search, UserX, CheckCircle, XCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { Loader } from '@/components/Loader';
import { getInitials, formatDate } from '@/lib/utils';
import type { Profile } from '@/lib/types';

export default function ManageUsers() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<Profile[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchUsers(); }, [search, roleFilter]);

  async function fetchUsers() {
    setLoading(true);
    let query = supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (roleFilter) query = query.eq('role', roleFilter);
    if (search) query = query.or(`name.ilike.%${filterTerm(search)}%,email.ilike.%${filterTerm(search)}%`);
    const { data } = await query.limit(50);
    setUsers((data as Profile[]) || []);
    setLoading(false);
  }

  async function toggleActive(user: Profile) {
    const newActive = !user.is_active;
    const { error } = await supabase.from('profiles').update({ is_active: newActive }).eq('id', user.id);
    if (error) showToast(error.message, 'error');
    else { showToast(`User ${newActive ? 'activated' : 'deactivated'}`, 'success'); fetchUsers(); }
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Manage Users</h1>

      <div className="mb-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email..." className="input-field pl-10" />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="input-field sm:w-48">
          <option value="">All Roles</option>
          <option value="candidate">Candidates</option>
          <option value="company">Companies</option>
          <option value="trainer">Trainers</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      {users.length > 0 ? (
        <div className="space-y-2">
          {users.map((user) => (
            <div key={user.id} className="card flex items-center justify-between py-3">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">{getInitials(user.name)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{user.name}</p>
                  <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  <p className="text-xs text-gray-400">{formatDate(user.created_at)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="badge bg-gray-100 text-gray-600 capitalize">{user.role}</span>
                {user.is_active ? (
                  <span className="badge bg-success-100 text-success-700"><CheckCircle className="h-3 w-3 mr-1" /> Active</span>
                ) : (
                  <span className="badge bg-error-100 text-error-700"><XCircle className="h-3 w-3 mr-1" /> Inactive</span>
                )}
                <button onClick={() => toggleActive(user)} className="btn-secondary text-xs px-3 py-1.5">
                  <UserX className="h-3.5 w-3.5" /> {user.is_active ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <p className="text-gray-500">No users found</p>
        </div>
      )}
    </div>
  );
}
