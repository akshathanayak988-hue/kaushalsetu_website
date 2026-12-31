/** Tiny in-memory cache with a time limit, so pages do not refetch the same public data on every visit. */
const store = new Map<string, { at: number; value: unknown }>();
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  store.set(key, { at: Date.now(), value });
  return value;
}
export const clearCache = (prefix = '') => { for (const k of [...store.keys()]) if (k.startsWith(prefix)) store.delete(k); };

export const LOAD_TIMEOUT_MS = 12_000;

/** Runs one Supabase query with a hard time limit. Throws a readable error on timeout, network or server failure. */
export async function timed<T>(run: (signal: AbortSignal) => PromiseLike<{ data: unknown; error: { message: string } | null }>, ms = LOAD_TIMEOUT_MS): Promise<T> {
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => { ctl.abort(); reject(new Error('The server took too long to answer. Please check your internet and try again.')); }, ms); });
  try {
    const { data, error } = await Promise.race([run(ctl.signal), limit]);
    if (error) throw new Error(error.message || 'The server returned an error.');
    return (data ?? []) as T;
  } finally { clearTimeout(timer); }
}
