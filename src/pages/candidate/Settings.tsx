import DeviceList from '@/components/DeviceList';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { useLang } from '@/context/LanguageContext';

export default function Settings() {
  const { session, profile, signOut } = useAuth();
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { tx } = useLang();
  const [exporting, setExporting] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [busy, setBusy] = useState(false);
  const google = session?.user.app_metadata?.provider === 'google' || session?.user.identities?.some((i) => i.provider === 'google');

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return showToast('Use at least 8 characters.', 'error');
    if (pw !== pw2) return showToast('The two passwords do not match.', 'error');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return showToast(error.message, 'error');
    setPw(''); setPw2(''); showToast('Password updated.', 'success');
  }

  /** Everything we hold about this person that row-level security lets them read, as one JSON file. Done in the browser; nothing is sent anywhere. */
  async function downloadData() {
    if (!session) return;
    setExporting(true);
    const uid = session.user.id;
    const own = (table: string, col: string) => supabase.from(table).select('*').eq(col, uid);
    const [profiles, cand, certs, apps, saved, enr, prog, recs, an, notes, comp] = await Promise.all([
      own('profiles', 'id'), own('candidate_profiles', 'user_id'), own('certifications', 'user_id'), own('applications', 'candidate_id'), own('saved_jobs', 'user_id'),
      own('enrollments', 'candidate_id'), own('learning_progress', 'user_id'), own('course_recommendations', 'user_id'), own('profile_analyses', 'user_id'), own('notifications', 'user_id'), own('companies', 'owner_id'),
    ]);
    const failed = [profiles, cand, certs, apps, saved, enr, prog, recs, an, notes, comp].some((r) => r.error);
    const out = {
      exported_at: new Date().toISOString(), account_email: session.user.email,
      profile: profiles.data, candidate_profile: cand.data, certificates: certs.data, applications: apps.data, saved_jobs: saved.data, enrollments: enr.data,
      learning_progress: prog.data, course_recommendations: recs.data, profile_analysis: an.data, notifications: notes.data, company: comp.data,
      note: 'Your uploaded resume and certificate files are private files. Download them from your profile page.',
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `kaushalsetu-my-data-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
    setExporting(false);
    showToast(failed ? tx('Some parts could not be read, so the file may be incomplete.') : tx('Your data file was downloaded.'), failed ? 'warning' : 'success');
  }

  async function deleteAccount() {
    setDeleting(true);
    const { data, error } = await supabase.functions.invoke('delete-account', { body: { confirm: 'DELETE' } });
    let why = error?.message ?? data?.message;
    if (error) { try { const b = await (error as { context?: Response }).context?.json(); if (b?.message) why = b.message; } catch { /* keep generic */ } }
    if (error || !data?.ok) { setDeleting(false); return showToast(why ?? tx('Could not delete the account.'), 'error'); }
    await signOut().catch(() => undefined);
    showToast(tx('Your account was deleted.'), 'success');
    navigate('/');
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
      <section className="card"><h2 className="mb-2 font-semibold">Account</h2>
        <p className="text-sm text-gray-600 dark:text-gray-300">Signed in as <span className="font-medium">{session?.user.email}</span>{profile ? ` (${profile.role})` : ''}.</p>
        <p className="mt-1 text-xs text-gray-500">Your password is stored only as a salted hash by our authentication service. We never see or keep the password itself.</p></section>
      <section className="card"><h2 className="mb-3 font-semibold">Change password</h2>
        {google && <p className="mb-3 text-sm text-gray-500">You signed in with Google. Setting a password here lets you also sign in with your email.</p>}
        <form onSubmit={changePassword} className="space-y-3">
          <input type="password" autoComplete="new-password" className="input-field" placeholder="New password (8+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="New password" />
          <input type="password" autoComplete="new-password" className="input-field" placeholder="Repeat new password" value={pw2} onChange={(e) => setPw2(e.target.value)} aria-label="Repeat new password" />
          <button className="btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Update password</button></form></section>
      <section className="card"><h2 className="mb-2 font-semibold">Appearance</h2>
        <button className="btn-secondary" onClick={toggleTheme}>Switch to {theme === 'light' ? 'dark' : 'light'} mode</button></section>
      <section className="card"><h2 className="mb-2 font-semibold">Privacy</h2>
        <p className="text-sm text-gray-600 dark:text-gray-300">Your resume and certificate files are private. Only you can open them. An employer can open your resume only after you apply to one of their jobs with it. The AI analysis never receives your name, phone number or email.</p></section>
      <section className="card"><h2 className="mb-2 font-semibold">{tx('Download my data')}</h2>
        <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">{tx('Get a file with the profile, applications, saved jobs and other details we hold about you.')}</p>
        <button className="btn-secondary" onClick={downloadData} disabled={exporting}>{exporting && <Loader2 className="h-4 w-4 animate-spin" />} {tx('Download my data')}</button></section>
      <DeviceList />
      <button className="btn-secondary" onClick={async () => { await signOut(); navigate('/'); }}>Log out</button>
      <section className="card border-error-200 dark:border-error-800"><h2 className="mb-2 font-semibold text-error-700">{tx('Delete my account')}</h2>
        {profile?.role === 'admin' ? <p className="text-sm text-gray-600 dark:text-gray-300">{tx('Admin accounts cannot be deleted here. Ask another admin to change your role first.')}</p> : (<>
          <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">{tx('This deletes your account, profile, applications, saved jobs, resume and certificate files for good. It cannot be undone.')}{profile?.role === 'company' ? ` ${tx('Your company profile and all its job posts will be deleted too.')}` : ''}</p>
          <label className="text-sm font-medium" htmlFor="del-confirm">{tx('Type DELETE to confirm')}</label>
          <input id="del-confirm" className="input-field mt-1" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
          <button className="btn-danger mt-3" disabled={confirmText !== 'DELETE' || deleting} onClick={deleteAccount}>{deleting && <Loader2 className="h-4 w-4 animate-spin" />} {tx('Delete my account')}</button></>)}</section>
    </div>
  );
}
