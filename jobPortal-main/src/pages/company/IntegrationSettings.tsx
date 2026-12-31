import { useEffect, useState } from 'react';
import { Copy, RefreshCw, Code, Webhook, Key, Check } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Loader } from '@/components/Loader';
import type { Company, CompanyPrivate } from '@/lib/types';

export default function IntegrationSettings() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [priv, setPriv] = useState<CompanyPrivate | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [savingWebhook, setSavingWebhook] = useState(false);

  useEffect(() => {
    if (session?.user) fetchCompany();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user]);

  async function fetchCompany() {
    setLoading(true);
    const { data } = await supabase.from('companies').select('*').eq('owner_id', session!.user.id).maybeSingle();
    setCompany(data as Company | null);
    let pv: CompanyPrivate | null = null;
    if (data) {
      const r = await supabase.from('company_private').select('*').eq('company_id', (data as Company).id).maybeSingle();
      pv = (r.data as CompanyPrivate | null) ?? null;
    }
    setPriv(pv);
    setWebhookUrl(pv?.webhook_url || '');
    setLoading(false);
  }

  async function generateApiKey() {
    setGenerating(true);
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const key = `ks_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
    // Only a SHA-256 hash of the key is stored. The key itself is shown once and never saved.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
    const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    const { error } = await supabase.from('company_private').upsert({ company_id: company!.id, api_key_hash: hash, updated_at: new Date().toISOString() });
    if (error) {
      showToast(error.message, 'error');
    } else {
      setPriv({ company_id: company!.id, gst_number: priv?.gst_number ?? null, webhook_url: priv?.webhook_url ?? null, api_key_hash: hash });
      setApiKey(key);
      showToast("API key generated! Save it now - it won\u2019t be shown again.", 'success');
    }
    setGenerating(false);
  }

  function copyKey() {
    navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function saveWebhook() {
    setSavingWebhook(true);
    const { error } = await supabase.from('company_private').upsert({ company_id: company!.id, webhook_url: webhookUrl.trim() || null, updated_at: new Date().toISOString() });
    if (error) showToast(error.message, 'error');
    else showToast('Webhook URL saved', 'success');
    setSavingWebhook(false);
  }

  if (loading) return <Loader />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Integration Settings</h1>

      {!company?.is_approved && (
        <div className="mb-6 rounded-xl border border-accent-200 bg-accent-50 p-4 dark:border-accent-800 dark:bg-accent-950">
          <p className="text-sm text-accent-700 dark:text-accent-400">Your company must be approved before using the integration API.</p>
        </div>
      )}

      {/* API Key */}
      <div className="card mb-6">
        <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Key className="h-5 w-5 text-primary-600" /> API Key
        </h2>
        <p className="text-sm text-gray-500 mt-1">Use this key to authenticate API requests from your HR system</p>

        {apiKey ? (
          <div className="mt-4">
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-900">
              <code className="flex-1 text-sm font-mono text-gray-700 dark:text-gray-300 break-all">{apiKey}</code>
              <button onClick={copyKey} className="btn-secondary text-xs px-3 py-1.5 flex-shrink-0">
                {copied ? <><Check className="h-3.5 w-3.5" /> Copied</> : <><Copy className="h-3.5 w-3.5" /> Copy</>}
              </button>
            </div>
            <p className="text-xs text-error-600 mt-2">Save this key securely. For security, it won't be shown again.</p>
          </div>
        ) : priv?.api_key_hash ? (
          <div className="mt-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">An API key is already set. Generate a new one to replace it.</p>
            <button onClick={generateApiKey} disabled={generating} className="btn-secondary mt-3">
              <RefreshCw className="h-4 w-4" /> {generating ? 'Generating...' : 'Regenerate Key'}
            </button>
          </div>
        ) : (
          <button onClick={generateApiKey} disabled={generating || !company} className="btn-primary mt-4">
            <Key className="h-4 w-4" /> {generating ? 'Generating...' : 'Generate API Key'}
          </button>
        )}
      </div>

      {/* Webhook URL */}
      <div className="card mb-6">
        <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Webhook className="h-5 w-5 text-primary-600" /> Webhook URL
        </h2>
        <p className="text-sm text-gray-500 mt-1">We'll POST signed notifications to this URL on new applications and status changes</p>
        <div className="mt-4 flex gap-2">
          <input type="url" value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} placeholder="https://your-hr-system.com/webhook" className="input-field flex-1" />
          <button onClick={saveWebhook} disabled={savingWebhook} className="btn-secondary">
            {savingWebhook ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* API Documentation */}
      <div className="card">
        <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Code className="h-5 w-5 text-primary-600" /> API Documentation
        </h2>
        <p className="text-sm text-gray-500 mt-1">Use these endpoints to sync jobs and applications with your HR system</p>

        <div className="mt-4 space-y-4">
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Authentication</p>
            <p className="text-xs text-gray-500 mt-1">Include your API key in the <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">x-api-key</code> header</p>
          </div>

          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Endpoints</p>
            <div className="mt-2 space-y-2 text-xs font-mono text-gray-600 dark:text-gray-400">
              <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900"><span className="text-success-600 font-bold">POST</span> /api/integration/v1/jobs - Create/sync a job</div>
              <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900"><span className="text-primary-600 font-bold">GET</span> /api/integration/v1/jobs - List your jobs</div>
              <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900"><span className="text-warning-600 font-bold">PUT</span> /api/integration/v1/jobs/:id - Update a job</div>
              <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900"><span className="text-error-600 font-bold">DELETE</span> /api/integration/v1/jobs/:id - Delete a job</div>
              <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900"><span className="text-primary-600 font-bold">GET</span> /api/integration/v1/jobs/:id/applications - Get applications</div>
              <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900"><span className="text-primary-600 font-bold">GET</span> /api/integration/v1/candidates/search?skills=&city= - Search candidates</div>
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Example: Create a job (cURL)</p>
            <pre className="mt-2 rounded-lg bg-gray-900 p-3 text-xs text-gray-100 overflow-x-auto">
{`curl -X POST https://api.kaushalsetu.in/api/integration/v1/jobs \\
  -H "x-api-key: YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "Electrician",
    "description": "Wiring and maintenance",
    "required_skills": ["Electrician"],
    "job_type": "full-time",
    "salary_min": 15000,
    "salary_max": 25000,
    "city": "Moodbidri"
  }'`}
            </pre>
          </div>

          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Example: Node.js</p>
            <pre className="mt-2 rounded-lg bg-gray-900 p-3 text-xs text-gray-100 overflow-x-auto">
{`const res = await fetch('https://api.kaushalsetu.in/api/integration/v1/jobs', {
  method: 'POST',
  headers: {
    'x-api-key': 'YOUR_API_KEY',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    title: 'Electrician',
    description: 'Wiring and maintenance',
    required_skills: ['Electrician'],
    job_type: 'full-time',
    city: 'Moodbidri',
  }),
});
const data = await res.json();`}
            </pre>
          </div>

          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Webhook Payload</p>
            <pre className="mt-2 rounded-lg bg-gray-900 p-3 text-xs text-gray-100 overflow-x-auto">
{`{
  "event": "application.created",
  "timestamp": "2026-11-15T10:00:00Z",
  "data": {
    "application_id": "uuid",
    "job_id": "uuid",
    "job_title": "Electrician",
    "candidate_name": "Raj Kumar",
    "match_score": 85,
    "skills": ["Electrician", "Welding"]
  },
  "signature": "hmac-sha256-hash"
}`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
