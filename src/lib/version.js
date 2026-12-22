// Keeps an open tab on the latest build. The build id is compiled in; /version.json (never cached) holds the id
// of the build on the server. When they differ the app reloads at the next safe moment: the next page change,
// or the next time the tab comes back into view. A small bar lets the person update straight away.
/* global __BUILD_ID__ */
const MINE = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';
const CHECK_MS = 3 * 60 * 1000;
let stale = false;
let lastCheck = 0;

const reload = () => { try { sessionStorage.setItem('dumbbel.reloaded', String(Date.now())); } catch { /* */ } window.location.reload(); };
const reloadedJustNow = () => { try { return Date.now() - Number(sessionStorage.getItem('dumbbel.reloaded') || 0) < 60000; } catch { return false; } };
const editing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };

function showBar() {
  if (document.getElementById('dumbbel-update')) return;
  const bar = document.createElement('div');
  bar.id = 'dumbbel-update';
  bar.setAttribute('role', 'status');
  bar.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99999;display:flex;gap:12px;align-items:center;max-width:calc(100vw - 32px);padding:10px 12px 10px 16px;border-radius:999px;background:#171717;color:#fff;font:500 14px/1.3 -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.25)';
  const text = document.createElement('span');
  text.textContent = 'A newer version is ready';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Update';
  btn.style.cssText = 'border:0;border-radius:999px;padding:8px 14px;background:#fff;color:#171717;font:inherit;cursor:pointer';
  btn.onclick = reload;
  bar.append(text, btn);
  document.body.appendChild(bar);
}

async function check() {
  if (MINE === 'dev' || stale || Date.now() - lastCheck < 20000) return;
  lastCheck = Date.now();
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const v = await r.json();
    if (v?.id && v.id !== MINE) { stale = true; if (!reloadedJustNow()) showBar(); }
  } catch { /* offline: try again later */ }
}

export function startVersionWatch() {
  if (MINE === 'dev' || typeof window === 'undefined') return;
  setInterval(() => { if (document.visibilityState === 'visible') check(); }, CHECK_MS);
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    if (stale && !editing() && !reloadedJustNow()) { reload(); return; }
    check();
  });
  // a page change is a safe moment: nothing half-typed is on screen
  const wrap = (name) => { const orig = window.history[name]; window.history[name] = function patched(...a) { const out = orig.apply(this, a); if (stale && !reloadedJustNow()) setTimeout(reload, 0); else check(); return out; }; };
  wrap('pushState');
  // a tab that still runs an old build asks for script files that no longer exist after an upload
  window.addEventListener('vite:preloadError', (e) => { if (!reloadedJustNow()) { e.preventDefault(); reload(); } });
  check();
}
