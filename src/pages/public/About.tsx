import { Briefcase, Target, Heart, Mail, Phone, MapPin, Send } from 'lucide-react';
import { useRef, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { CATEGORIES } from '../../../supabase/functions/contact/handler';
import { CONTACT_EMAIL, CONTACT_PHONE, phoneHref } from '@/lib/contact';

export default function About() {
  const { showToast } = useToast();
  const empty = { name: '', email: '', subject: '', category: CATEGORIES[0] as string, message: '', website: '' };
  const [form, setForm] = useState(empty);
  const openedAt = useRef(Date.now());

  const [sending, setSending] = useState(false);
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    const { data, error } = await supabase.functions.invoke('contact', { body: { ...form, elapsedMs: Date.now() - openedAt.current } });
    setSending(false);
    if (error || data?.ok !== true) {
      // On a non-2xx reply supabase-js puts the response in error.context.
      const reason = await (error as { context?: Response } | null)?.context?.json?.().then((b) => b?.error).catch(() => null);
      return showToast(reason || 'Your message could not be sent. Please try again later.', 'error');
    }
    showToast('Message accepted for delivery. Thank you.', 'success');
    setForm(empty);
    openedAt.current = Date.now();
  }

  return (
    <div>
      {/* About Section */}
      <section className="bg-gradient-to-br from-primary-700 to-primary-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold sm:text-4xl">About KaushalSetu</h1>
          <p className="mt-4 max-w-3xl text-lg text-primary-100">
            KaushalSetu is a local skill development and employment information portal that bridges the gap between
            youth seeking opportunities and companies looking for skilled talent. We connect training providers,
            job seekers, employers, and government schemes on one unified platform.
          </p>
        </div>
      </section>

      {/* Mission */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div className="card text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950">
              <Target className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">Our Mission</h3>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              Empower local youth with relevant skills and connect them to employment opportunities in their region.
            </p>
          </div>
          <div className="card text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-success-50 text-success-600 dark:bg-success-950">
              <Briefcase className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">For Employers</h3>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              Companies can post jobs, search skilled candidates, and manage applications with smart match scoring.
            </p>
          </div>
          <div className="card text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-accent-50 text-accent-600 dark:bg-accent-950">
              <Heart className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">For Youth</h3>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              Find training courses, apply to jobs, track applications, and benefit from government schemes — all free.
            </p>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="bg-gray-50 dark:bg-gray-800/50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Get in Touch</h2>
              <p className="mt-2 text-gray-600 dark:text-gray-400">Have questions? We'd love to hear from you.</p>
              <div className="mt-6 space-y-4">
                <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-950"><Mail className="h-5 w-5" /></div>
                  {CONTACT_EMAIL ? <a className="hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : 'Use the form to write to us'}
                </div>
                {CONTACT_PHONE && <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-950"><Phone className="h-5 w-5" /></div>
                  <a className="hover:underline" href={phoneHref(CONTACT_PHONE)}>{CONTACT_PHONE}</a>
                </div>}
                <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-950"><MapPin className="h-5 w-5" /></div>
                  Moodbidri, Karnataka, India
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="card space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Name</label>
                <input type="text" required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field mt-1" placeholder="Your name" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Email</label>
                <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field mt-1" placeholder="you@example.com" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Category</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-field mt-1">
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Subject</label>
                <input type="text" required minLength={3} maxLength={150} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="input-field mt-1" placeholder="Subject" />
              </div>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="hidden" />
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Message</label>
                <textarea required rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="input-field mt-1 resize-none" minLength={5} maxLength={2000} placeholder="How can we help?" />
              </div>
              <button type="submit" disabled={sending} className="btn-primary w-full">
                <Send className="h-4 w-4" /> Send Message
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
