// DUMBBEL.fit API client — tokens per app (admin | member | web | console),
// automatic refresh-token rotation, Idempotency-Key support, typed errors.

export const API_BASE = (import.meta.env.VITE_API_BASE || 'https://dumbbel-api-424586757598.asia-south1.run.app').replace(/\/$/, '');
export const APP_VERSION = import.meta.env.VITE_APP_VERSION || '1.0.0';

export class ApiError extends Error {
  constructor(status, body) {
    const e = body?.error || {};
    let msg = e.message;
    if (!msg && Array.isArray(body?.detail)) msg = body.detail.map((d) => `${(d.loc || []).slice(1).join('.')}: ${d.msg}`).join(' · ');
    if (!msg && typeof body?.detail === 'string') msg = body.detail;
    const fields = e.details?.fields;
    if (fields && typeof fields === 'object' && Object.keys(fields).length) {
      const nice = (k) => k.split('.').pop().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
      msg = Object.entries(fields).map(([k, v]) => `${nice(k)}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' · ');
    }
    super(msg || `Request failed (${status})`);
    this.status = status;
    this.code = e.code || (status === 0 ? 'NETWORK' : `HTTP_${status}`);
    this.details = e.details || null;
    this.requestId = e.request_id || null;
  }
}

export const uuid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  }));

const key = (app) => `dumbbel.session.${app}`;
export const loadSession = (app) => {
  try { return JSON.parse(localStorage.getItem(key(app)) || 'null'); } catch { return null; }
};
export const saveSession = (app, s) => {
  try { s ? localStorage.setItem(key(app), JSON.stringify(s)) : localStorage.removeItem(key(app)); } catch { /* ignore */ }
};

const qs = (params) => {
  if (!params) return '';
  const u = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') u.append(k, v);
  });
  const s = u.toString();
  return s ? `?${s}` : '';
};

const refreshing = {};

// Keep at most MAX_CONCURRENT requests in flight so dashboards don't trip the API rate limit (429).
const MAX_CONCURRENT = 4;
let active = 0;
const waiting = [];
const acquire = () => new Promise((res) => { if (active < MAX_CONCURRENT) { active++; res(); } else waiting.push(res); });
const release = () => { const next = waiting.shift(); if (next) next(); else active--; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function throttledFetch(url, init) {
  for (let attempt = 0; ; attempt++) {
    await acquire();
    let res;
    try { res = await fetch(url, init); } finally { release(); }
    if (res.status !== 429 || attempt >= 3) return res;
    const ra = Number(res.headers.get('retry-after'));
    await sleep(ra > 0 ? Math.min(ra, 10) * 1000 : 800 * 2 ** attempt);
  }
}

// ---- "data changed" signal: after any successful write, every mounted useApi/usePaged quietly refetches,
// so screens update without a page refresh.
const NO_SIGNAL = /\/v1\/(auth\/|uploads\/presign|me\/devices|me\/coach|.*\/ai\/|.*\/estimate)/;
export const MUTATED = 'dumbbel:mutated';
export const FORBIDDEN = 'dumbbel:forbidden'; // the server refused: this person's access has probably changed
let mutTimer = null;
export function signalMutation() {
  clearTimeout(mutTimer);
  mutTimer = setTimeout(() => { try { window.dispatchEvent(new Event(MUTATED)); } catch { /* */ } }, 120);
}

/** Shrink photos before upload: phone camera shots are 3–12 MB; this makes them ~200–600 KB JPEGs.
 * Memory: decode at reduced size where the browser allows it (createImageBitmap resize), and free the canvas and
 * bitmap right after. iPhone Safari caps total canvas memory, and canvases left for GC made later photos fail. */
let shrinkCanvas = null;
export async function compressImage(file, { max = 1600, quality = 0.84 } = {}) {
  if (!file || !/^image\//.test(file.type || '') || /gif|svg/.test(file.type)) return file;
  let bmp = null; let url = null;
  try {
    let w; let h;
    if (typeof createImageBitmap === 'function') {
      try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = bmp.width; h = bmp.height; } catch { bmp = null; }
    }
    if (!bmp) {
      url = URL.createObjectURL(file);
      bmp = await new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = url; });
      w = bmp.naturalWidth; h = bmp.naturalHeight;
    }
    const scale = Math.min(1, max / Math.max(w, h));
    if (scale === 1 && file.size < 900 * 1024 && /jpe?g|webp/.test(file.type)) return file;
    const c = shrinkCanvas || (shrinkCanvas = document.createElement('canvas'));
    c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
    c.width = 0; c.height = 0; // give the memory back now, not at some later GC
    if (!blob) return file;
    return new File([blob], (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { return file; } // e.g. HEIC on a browser that can't decode it — upload as is
  finally {
    if (bmp && typeof bmp.close === 'function') bmp.close();
    else if (bmp && bmp.src !== undefined) bmp.src = '';
    if (url) URL.revokeObjectURL(url);
  }
}

export function createClient(app, { onLogout } = {}) {
  const headers = (extra = {}) => {
    const s = loadSession(app);
    const h = { 'X-App': app, ...extra };
    if (s?.access_token) h.Authorization = `Bearer ${s.access_token}`;
    return h;
  };

  async function refresh() {
    const s = loadSession(app);
    if (!s?.refresh_token) return false;
    if (!refreshing[app]) {
      refreshing[app] = (async () => {
        try {
          const r = await fetch(`${API_BASE}/v1/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-App': app },
            body: JSON.stringify({ refresh_token: s.refresh_token }),
          });
          if (!r.ok) return false;
          const d = await r.json();
          const tok = d.tokens || d;
          saveSession(app, { ...s, ...tok, access_token: tok.access_token || s.access_token, refresh_token: tok.refresh_token || s.refresh_token });
          return true;
        } catch { return false; } finally { setTimeout(() => { refreshing[app] = null; }, 0); }
      })();
    }
    return refreshing[app];
  }

  async function request(method, path, { params, body, idempotent, raw, form, retry = true } = {}) {
    const extra = {};
    if (body !== undefined && !form) extra['Content-Type'] = 'application/json';
    if (idempotent) extra['Idempotency-Key'] = typeof idempotent === 'string' ? idempotent : uuid();
    let res;
    try {
      res = await throttledFetch(`${API_BASE}${path}${qs(params)}`, {
        method,
        cache: 'no-store',
        headers: headers(extra),
        body: form ? form : body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, { error: { message: 'Network error — check your connection and try again.' } });
    }
    if (res.status === 401 && retry && loadSession(app)?.refresh_token) {
      if (await refresh()) return request(method, path, { params, body, idempotent, raw, form, retry: false });
      saveSession(app, null);
      onLogout?.();
    }
    if (!res.ok) {
      let b = null;
      try { b = await res.json(); } catch { /* ignore */ }
      // 403, or the gym itself is gone (deleted): re-read this person's access
      if (res.status === 403 || (res.status === 404 && /^\/v1\/gyms\/[^/]+$/.test(path.split('?')[0]))) { try { window.dispatchEvent(new Event(FORBIDDEN)); } catch { /* */ } }
      throw new ApiError(res.status, b);
    }
    if (method !== 'GET' && !NO_SIGNAL.test(path)) signalMutation();
    if (raw) return res;
    if (res.status === 204) return null;
    const ct = res.headers.get('content-type') || '';
    return ct.includes('json') ? res.json() : res.text();
  }

  return {
    app,
    get: (p, params, o) => request('GET', p, { params, ...o }),
    post: (p, body, o) => request('POST', p, { body, ...o }),
    patch: (p, body, o) => request('PATCH', p, { body, ...o }),
    put: (p, body, o) => request('PUT', p, { body, ...o }),
    del: (p, o) => request('DELETE', p, o),
    raw: request,
    async download(path, params, filename) {
      const res = await request('GET', path, { params, raw: true });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (filename) {
        const a = document.createElement('a');
        a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      } else {
        window.open(url, '_blank');
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
    // presign → PUT → file_key
    async upload(input, purpose) {
      const file = purpose === 'import_file' ? input : await compressImage(input, purpose === 'gym_document' ? { max: 2400, quality: 0.9 } : undefined);
      let type = file.type || 'application/octet-stream';
      if (type === 'image/jpg') type = 'image/jpeg';
      if (/^image\/(heic|heif)/.test(type)) throw new ApiError(415, { error: { code: 'FILE_TYPE', message: 'This photo format (HEIC) isn’t supported here. Choose “Most compatible” in camera settings or pick a JPG/PNG.' } });
      const p = await request('POST', '/v1/uploads/presign', { body: { purpose, content_type: type, size: file.size } });
      const url = p.upload_url || p.url;
      let r;
      try { r = await fetch(url, { method: p.method || 'PUT', headers: { ...(p.headers || {}), 'Content-Type': type }, body: file }); } catch { throw new ApiError(0, { error: { message: 'Upload failed — check your connection and try again.' } }); }
      if (!r.ok) throw new ApiError(r.status, { error: { message: r.status === 413 ? 'That file is too large.' : 'File upload failed. Please try again.' } });
      return p.file_key || p.key;
    },
  };
}

export const publicClient = createClient('web');

// Unwrap list responses whatever the envelope
export const items = (d) => { const r = Array.isArray(d) ? d : d?.items || d?.data || d?.results || d?.members || d?.payments || d?.checkins || d?.rows || d?.gyms || d?.staff || d?.plans || d?.imports || d?.memberships || d?.activity; return Array.isArray(r) ? r : []; };
