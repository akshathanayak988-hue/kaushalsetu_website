import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { isSupabaseConfigured } from '@/lib/supabase';
import { installGlobalErrorReporting } from '@/lib/report';
import '@fontsource-variable/anek-latin/standard.css';
import '@fontsource-variable/anek-devanagari/wght.css';
import '@fontsource-variable/anek-kannada/wght.css';
import './index.css';

installGlobalErrorReporting();

function SetupNotice() {
  return (
    <div style={{ maxWidth: 560, margin: '12vh auto', padding: 24, fontFamily: 'system-ui, sans-serif', lineHeight: 1.6 }}>
      <h1 style={{ fontSize: 28, marginBottom: 8 }}>Almost there: add your Supabase keys</h1>
      <p>Create a file named <code>.env</code> in the project folder (next to <code>package.json</code>) with:</p>
      <pre style={{ background: '#f4efe5', padding: 16, borderRadius: 8, overflow: 'auto' }}>{`VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key`}</pre>
      <p>Then stop the dev server (Ctrl+C) and run <code>npm run dev</code> again.</p>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isSupabaseConfigured ? <App /> : <SetupNotice />}</StrictMode>
);
