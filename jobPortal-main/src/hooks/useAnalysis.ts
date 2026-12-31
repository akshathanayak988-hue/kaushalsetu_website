import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { analyzeRules, coerceAnalysis, type StoredAnalysis } from '@/lib/analysis';
import { profileHash, type CandidateData } from '@/lib/profile';

export type AiStatus = 'unknown' | 'not_configured' | 'failed' | 'ok';

/** Extra context sent with a request: the language to write in and the skill counts from real nearby jobs. */
export interface AnalysisExtras { lang: string; market: { skill: string; jobs: number }[]; considered: number }

/**
 * Loads the saved analysis; if missing or stale, regenerates it. Order: AI edge function (if configured),
 * otherwise the rule-based analyser. The returned `engine` always says which one produced the text.
 */
export function useAnalysis(userId: string | undefined, data: CandidateData, ready: boolean, extras: AnalysisExtras = { lang: 'en', market: [], considered: 0 }) {
  const [result, setResult] = useState<StoredAnalysis | null>(null);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(true);
  const [aiStatus, setAiStatus] = useState<AiStatus>('unknown');
  const [aiMessage, setAiMessage] = useState('');
  const [resumeNote, setResumeNote] = useState('');
  const ex = useRef(extras); ex.current = extras;
  // The language is part of the hash: the AI writes in the chosen language, so a language change makes the saved text out of date.
  const hash = `${profileHash(data)}:${extras.lang}`;

  const generate = useCallback(async (opts: { includeResume?: boolean } = {}) => {
    if (!userId) return;
    setBusy(true); setResumeNote('');
    let out: StoredAnalysis | null = null;
    try {
      const { data: res, error } = await supabase.functions.invoke('analyze-profile', { body: { profileHash: hash, lang: ex.current.lang, market: ex.current.market, considered: ex.current.considered, includeResume: opts.includeResume === true } });
      if (error) throw error;
      if (res?.configured === false) { setAiStatus('not_configured'); setAiMessage(res.reason ?? ''); }
      else if (res?.analysis) {
        const a = coerceAnalysis(res.analysis);
        if (a) { out = { analysis: a, engine: 'ai', model: res.model ?? null, generatedAt: new Date().toISOString() }; setAiStatus('ok'); setResumeNote(res.resumeNote ?? ''); }
        else { setAiStatus('failed'); setAiMessage('The AI reply was not in a usable format.'); }
      } else { setAiStatus('failed'); setAiMessage(res?.error ?? 'The AI service returned no result.'); }
    } catch {
      // Function not deployed or unreachable. Say so instead of hiding it.
      setAiStatus('not_configured');
      setAiMessage('The AI analysis service is not deployed or could not be reached.');
    }
    if (!out) {
      out = { analysis: analyzeRules(data), engine: 'rules', model: null, generatedAt: new Date().toISOString() };
      await supabase.from('profile_analyses').upsert({ user_id: userId, data: out.analysis, engine: 'rules', model: null, profile_hash: hash, generated_at: out.generatedAt });
    }
    setResult(out); setStale(false); setBusy(false);
  }, [userId, data, hash]);

  useEffect(() => {
    if (!userId || !ready) return;
    let alive = true;
    (async () => {
      const { data: row } = await supabase.from('profile_analyses').select('*').eq('user_id', userId).maybeSingle();
      if (!alive) return;
      const a = row ? coerceAnalysis(row.data) : null;
      if (row && a) {
        setResult({ analysis: a, engine: row.engine, model: row.model, generatedAt: row.generated_at });
        setStale(row.profile_hash !== hash);
        setBusy(false);
        if (row.profile_hash !== hash && row.engine === 'rules') generate(); // rule-based is free: refresh silently
      } else generate();
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, ready, hash]);

  return { result, stale, busy, aiStatus, aiMessage, resumeNote, regenerate: generate };
}
