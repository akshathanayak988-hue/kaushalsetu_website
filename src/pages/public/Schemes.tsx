import { filterTerm } from '@/lib/safe';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import SchemeCard from '@/components/SchemeCard';
import { GridSkeleton } from '@/components/Loader';
import type { Scheme } from '@/lib/types';

export default function Schemes() {
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    fetchSchemes();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category]);

  async function fetchSchemes() {
    setLoading(true);
    let query = supabase.from('schemes').select('*').order('created_at', { ascending: false });
    if (search) query = query.or(`name.ilike.%${filterTerm(search)}%,description.ilike.%${filterTerm(search)}%`);
    if (category) query = query.eq('category', category);
    const { data } = await query;
    setSchemes((data as Scheme[]) || []);
    setLoading(false);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Government Schemes</h1>
        <p className="mt-1 text-sm text-gray-500">Skill development and employment schemes from the government</p>
      </div>

      <div className="mb-6 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search schemes..."
          className="input-field flex-1"
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field sm:w-56">
          <option value="">All Categories</option>
          <option value="Skill Training">Skill Training</option>
          <option value="Entrepreneurship">Entrepreneurship</option>
          <option value="Rural Development">Rural Development</option>
          <option value="Urban Livelihoods">Urban Livelihoods</option>
        </select>
      </div>

      {loading ? (
        <GridSkeleton count={6} />
      ) : schemes.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {schemes.map((scheme) => (
            <SchemeCard key={scheme.id} scheme={scheme} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
          <p className="text-lg text-gray-500">No schemes found</p>
        </div>
      )}
    </div>
  );
}
