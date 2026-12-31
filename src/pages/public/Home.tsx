import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Landmark, ArrowRight, MapPin } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useLang } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { gsap, ease, prefersReducedMotion } from '@/lib/motion';
import JobCard from '@/components/JobCard';
import ResourceCard from '@/components/ResourceCard';
import type { LearningResource } from '@/lib/types';
import SchemeCard from '@/components/SchemeCard';
import WaterShimmer from '@/components/WaterShimmer';
import { GridSkeleton } from '@/components/Loader';
import { formatJobSalary } from '@/lib/jobFilters';
import type { Job, Scheme, Skill } from '@/lib/types';

export default function Home() {
  const { t, tx } = useLang();
  const { profile } = useAuth();
  const root = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [skillQuery, setSkillQuery] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [featuredJobs, setFeaturedJobs] = useState<Job[]>([]);
  const [topCourses, setTopCourses] = useState<LearningResource[]>([]);
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ jobs: 0, courses: 0, companies: 0, candidates: 0 });

  useEffect(() => {
    fetchHomeData();
  }, []);

  useLayoutEffect(() => {
    if (!root.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-hero]', { y: 28, opacity: 0, duration: 0.8, ease, stagger: 0.1 });
    }, root);
    return () => ctx.revert();
  }, []);

  async function fetchHomeData() {
    setLoading(true);
    const [jobsRes, coursesRes, schemesRes, skillsRes, companiesRes, candidatesRes] = await Promise.all([
      supabase.from('jobs').select('*, company:companies(*)', { count: 'exact' }).eq('status', 'open').order('created_at', { ascending: false }).limit(6),
      supabase.from('learning_resources').select('*', { count: 'exact' }).neq('kind', 'training_centre').order('cost_type', { ascending: true }).limit(4),
      supabase.from('schemes').select('*').limit(3),
      supabase.from('skills').select('*').limit(12),
      supabase.from('companies').select('id', { count: 'exact', head: true }).eq('is_approved', true),
      supabase.rpc('public_stats'),
    ]);

    setFeaturedJobs((jobsRes.data as Job[]) || []);
    setTopCourses((coursesRes.data as LearningResource[]) || []);
    setSchemes((schemesRes.data as Scheme[]) || []);
    setSkills((skillsRes.data as Skill[]) || []);
    setStats({
      jobs: jobsRes.count || 0,
      courses: coursesRes.count || 0,
      companies: companiesRes.count || 0,
      candidates: Number((candidatesRes.data as { candidates?: number } | null)?.candidates ?? 0),
    });
    setLoading(false);
  }

  const mine = Array.isArray(profile?.preferences?.skills) ? (profile!.preferences!.skills as string[]) : [];
  const chips = (mine.length > 0 ? mine : skills.map((k) => k.name)).slice(0, 6);

  const isLocal = (j: Job) => /moodbidri|moodabidri|mudbidri/i.test(`${j.city ?? ''} ${j.location_text ?? ''}`);
  const boardJobs = [...featuredJobs].sort((x, y) => Number(isLocal(y)) - Number(isLocal(x))).slice(0, 5);

  function handleSearch() {
    const params = new URLSearchParams();
    if (skillQuery) params.set('skill', skillQuery);
    if (cityQuery) params.set('city', cityQuery);
    navigate(`/jobs?${params.toString()}`);
  }

  return (
    <div ref={root}>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-gray-200 dark:border-gray-800">
        <WaterShimmer className="hidden dark:block" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:gap-14 lg:px-8 lg:py-20">
          <div>
            {profile && <p data-hero className="mb-3 text-base font-medium text-accent-700 dark:text-accent-400">Welcome, {profile.name.split(' ')[0]}</p>}
            <h1 data-hero className="text-[2.6rem] font-extrabold leading-[1.12] text-primary-900 dark:text-white sm:text-6xl lg:text-[4.25rem]" style={{ fontStretch: '125%' }}>
              {t('hero.title')}
            </h1>
            <p data-hero className="mt-5 max-w-xl text-lg leading-relaxed text-gray-600 dark:text-gray-400">
              {t('hero.subtitle')}
            </p>

            <div data-hero className="mt-8 rounded-xl border border-gray-300 bg-white p-2.5 shadow-sm dark:border-gray-700 dark:bg-gray-900">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                  <input type="text" value={skillQuery} onChange={(e) => setSkillQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSearch()} placeholder={t('hero.skillPlaceholder')} aria-label="Skill" className="input-field h-12 border-transparent pl-10" />
                </div>
                <div className="relative flex-1 sm:border-l sm:border-gray-200 sm:dark:border-gray-700">
                  <MapPin className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                  <input type="text" value={cityQuery} onChange={(e) => setCityQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSearch()} placeholder={t('hero.cityPlaceholder')} aria-label="City" className="input-field h-12 border-transparent pl-10" />
                </div>
                <button onClick={handleSearch} className="btn-accent h-12 sm:px-7">
                  <Search className="h-4 w-4" /> {t('hero.search')}
                </button>
              </div>
            </div>
            {chips.length > 0 && (
              <div data-hero className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-sm text-gray-500">{mine.length > 0 ? 'Picked for you:' : 'Popular:'}</span>
                {chips.map((name) => (
                  <button key={name} onClick={() => navigate(`/jobs?skill=${encodeURIComponent(name)}`)} className="rounded-md bg-primary-50 px-2.5 py-1 text-sm font-medium text-primary-800 transition-colors hover:bg-primary-100 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700">
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Live local board */}
          <aside data-hero aria-label="Latest jobs" className="self-start overflow-hidden rounded-2xl bg-primary-800 text-white shadow-xl shadow-primary-900/15 dark:bg-gray-900 dark:ring-1 dark:ring-gray-800">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <h2 className="text-base font-bold" style={{ fontStretch: '110%' }}>{tx('Open near Moodbidri')}</h2>
              <Link to="/jobs" className="text-sm font-medium text-accent-300 hover:text-white">{tx('See all')}</Link>
            </div>
            {loading ? (
              <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded bg-white/10" />)}</div>
            ) : boardJobs.length > 0 ? (
              <ul className="divide-y divide-white/10">
                {boardJobs.map((j) => (
                  <li key={j.id}>
                    <Link to={`/jobs/${j.id}`} className="flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-white/5">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{j.title}</span>
                        <span className="mt-0.5 block truncate text-sm text-primary-200">{j.company_name || j.company?.company_name || 'Employer not named'}</span>
                      </span>
                      <span className="shrink-0 text-right text-sm">
                        <span className={`block font-semibold ${isLocal(j) ? 'text-accent-300' : 'text-primary-100'}`}>{j.city || j.location_text || ''}</span>
                        <span className="block text-primary-200">{formatJobSalary(j)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-5 text-sm text-primary-100">No live listings right now. Employers can post jobs here, and we never show made-up jobs.</p>
            )}
          </aside>
        </div>
      </section>

      {/* Stats: only numbers that are real and non-zero */}
      {[
        [stats.jobs, 'open jobs'],
        [stats.courses, 'courses and resources'],
        [stats.companies, 'approved employers'],
      ].some(([n]) => Number(n) > 0) && (
        <section className="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900/40">
          <dl className="mx-auto flex max-w-7xl flex-wrap gap-x-10 gap-y-2 px-4 py-5 text-sm sm:px-6 lg:px-8">
            {([[stats.jobs, 'open jobs'], [stats.courses, 'courses and resources'], [stats.companies, 'approved employers']] as [number, string][]).filter(([n]) => n > 0).map(([n, l]) => (
              <div key={l} className="flex items-baseline gap-2">
                <dt className="sr-only">{l}</dt>
                <dd className="text-xl font-extrabold text-primary-800 dark:text-accent-400">{n}</dd>
                <dd className="text-gray-600 dark:text-gray-400">{l}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Featured Jobs */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Featured Jobs</h2>
          <Link to="/jobs" className="flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {loading ? (
          <GridSkeleton count={3} />
        ) : featuredJobs.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <p className="text-center text-gray-500 py-12">No live job listings right now. Employers can post jobs here, and we also pull listings from a licensed job feed. We never show made-up jobs.</p>
        )}
      </section>

      {/* Top Courses */}
      <section className="bg-gray-100/60 dark:bg-gray-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Top Training Courses</h2>
            <Link to="/courses" className="flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {loading ? (
            <GridSkeleton count={4} />
          ) : topCourses.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {topCourses.map((course) => (
                <ResourceCard key={course.id} resource={course} />
              ))}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-12">No courses available yet.</p>
          )}
        </div>
      </section>

      {/* Government Schemes */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Landmark className="h-6 w-6 text-accent-500" /> Government Schemes
            </h2>
            <p className="text-sm text-gray-500 mt-1">Benefit from government skill development and employment programs</p>
          </div>
          <Link to="/schemes" className="flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {loading ? (
          <GridSkeleton count={3} />
        ) : schemes.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {schemes.map((scheme) => (
              <SchemeCard key={scheme.id} scheme={scheme} />
            ))}
          </div>
        ) : (
          <p className="text-center text-gray-500 py-12">No schemes available.</p>
        )}
      </section>

      {/* How it works */}
      <section className="bg-primary-800 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold sm:text-3xl">How KaushalSetu works</h2>
          
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {[
              { step: 1, title: 'Create Your Profile', desc: 'Sign up as a candidate, add your skills, education, and preferred locations.' },
              { step: 2, title: 'Get Matched', desc: 'Our smart matching system recommends jobs and courses based on your skills and location.' },
              { step: 3, title: 'Apply & Get Hired', desc: 'Apply to jobs with your match score, track applications, and get hired by local companies.' },
            ].map((item) => (
              <div key={item.step}>
                <div className="text-5xl font-extrabold text-accent-300" style={{ fontStretch: '125%' }}>{item.step}</div>
                <h3 className="mt-2 text-lg font-bold">{item.title}</h3>
                <p className="mt-2 text-sm text-gray-300">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA (signed-out visitors only) */}
      {!profile && (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">Ready to apply?</h2>
        <p className="mt-2 text-gray-600 dark:text-gray-400">Create a free profile, add your skills and apply to local jobs.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link to="/register" className="btn-primary">Register as Candidate</Link>
          <Link to="/register" className="btn-secondary">Register as Company</Link>
        </div>
      </section>
      )}
    </div>
  );
}
