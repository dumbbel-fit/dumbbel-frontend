import { useCallback, useEffect, useRef, useState } from 'react';
import { items, MUTATED } from './api';

export function useApi(fn, deps = [], { skip = false } = {}) {
  const [state, set] = useState({ data: null, loading: !skip, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const load = useCallback(async (silent) => {
    if (!silent) set((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fnRef.current();
      set({ data, loading: false, error: null });
      return data;
    } catch (error) {
      set((s) => ({ ...s, loading: false, error }));
      return null;
    }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!skip) load(); }, [...deps, skip]);
  useLiveRefresh(() => { if (!skip) load(true); }, !skip);
  return { ...state, reload: load, setData: (d) => set((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}

/** Cursor pagination: fetchPage(cursor) → response with items + next_cursor */
export function usePaged(fetchPage, deps = []) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const ref = useRef(fetchPage);
  ref.current = fetchPage;
  const seq = useRef(0);

  const load = useCallback(async (reset = true, cur = null) => {
    const my = ++seq.current;
    setLoading(true); setError(null);
    try {
      const d = await ref.current(reset ? undefined : cur);
      if (my !== seq.current) return;
      setRows((r) => (reset ? items(d) : [...r, ...items(d)]));
      setMeta(d);
      setCursor(d?.next_cursor || d?.page?.next_cursor || null);
    } catch (e) { if (my === seq.current) setError(e); } finally { if (my === seq.current) setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(true); }, deps);
  const pages = useRef(1);
  useEffect(() => { pages.current = 1; }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  // Quietly refresh the first page after a change (only if the user hasn't paged further)
  useLiveRefresh(async () => {
    if (pages.current > 1) return;
    const my = ++seq.current;
    try { const d = await ref.current(undefined); if (my !== seq.current) return; setRows(items(d)); setMeta(d); setCursor(d?.next_cursor || d?.page?.next_cursor || null); } catch { /* keep what we have */ }
  });
  return { rows, meta, loading, error, hasMore: !!cursor, more: () => { pages.current += 1; return load(false, cursor); }, reload: () => load(true), setRows };
}

export function useInterval(fn, ms, active = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!active || !ms) return undefined;
    const id = setInterval(() => ref.current(), ms);
    return () => clearInterval(id);
  }, [ms, active]);
}

export function useDebounced(v, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

/** Re-run `fn` (quietly) after any successful write anywhere in the app, and when the tab comes back into view. */
export function useLiveRefresh(fn, active = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!active) return undefined;
    let last = Date.now();
    const run = () => { last = Date.now(); ref.current(); };
    const vis = () => { if (document.visibilityState === 'visible' && Date.now() - last > 30000) run(); };
    window.addEventListener(MUTATED, run);
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener(MUTATED, run); document.removeEventListener('visibilitychange', vis); };
  }, [active]);
}
