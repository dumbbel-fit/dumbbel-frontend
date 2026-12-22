import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createClient, loadSession, saveSession, publicClient } from './api';

let configPromise;
export const getConfig = () => {
  if (!configPromise) configPromise = publicClient.get('/v1/config').catch(() => ({ auth_provider: 'firebase' }));
  return configPromise;
};

// ---------- Firebase phone auth (lazy loaded) ----------
let fb;
async function firebase() {
  if (fb) return fb;
  const cfg = await getConfig();
  const [{ initializeApp }, authMod] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
  // v1.1: the API serves the Firebase web config; .env values are only a fallback.
  const fc = cfg.firebase || {};
  const env = import.meta.env;
  const apiKey = fc.apiKey || env.VITE_FIREBASE_API_KEY;
  if (!apiKey) throw new Error('Firebase is not configured (no apiKey from /v1/config or .env).');
  const projectId = fc.projectId || env.VITE_FIREBASE_PROJECT_ID || cfg.firebase_project_id;
  const app = initializeApp({
    apiKey,
    authDomain: fc.authDomain || env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    projectId,
    appId: fc.appId || env.VITE_FIREBASE_APP_ID || undefined,
    messagingSenderId: fc.messagingSenderId || undefined,
    storageBucket: fc.storageBucket || undefined,
  });
  const auth = authMod.getAuth(app);
  auth.languageCode = 'en';
  fb = { auth, ...authMod };
  return fb;
}

const device = () => ({ name: `Web · ${navigator.userAgent.match(/(Chrome|Safari|Firefox|Edg)\/[\d.]+/)?.[0] || 'Browser'}`, platform: 'web' });

/** Starts login; returns an opaque handle to pass to verifyOtp. */
export async function sendOtp(app, phone, recaptchaEl, onNeedCheckbox) {
  const cfg = await getConfig();
  if (cfg.auth_provider === '2factor') {
    const r = await publicClient.post('/v1/auth/otp/send', { phone, app });
    return { kind: '2factor', request_id: r.request_id || r.id, app, phone };
  }
  const f = await firebase();
  // Test mode: lets Firebase "Phone numbers for testing" skip reCAPTCHA (dev only — real numbers won't work).
  // Skip reCAPTCHA ONLY for Firebase test numbers listed in VITE_FIREBASE_TEST_NUMBERS (comma-separated, 10 digits).
  // Real numbers always use reCAPTCHA — skipping it makes Firebase reject them with auth/captcha-check-failed.
  const testNumbers = String(import.meta.env.VITE_FIREBASE_TEST_NUMBERS || '').split(',').map((x) => x.replace(/\D/g, '').slice(-10)).filter(Boolean);
  f.auth.settings.appVerificationDisabledForTesting = testNumbers.includes(phone.number);
  const e164 = `+91${phone.number}`;
  const map = {
    'auth/invalid-phone-number': 'That phone number looks invalid.',
    'auth/too-many-requests': 'Too many attempts from this number or device. Wait a while and try again.',
    'auth/unauthorized-domain': 'This domain is not authorised in Firebase. Add it under Authentication → Settings → Authorised domains.',
    'auth/captcha-check-failed': 'The “I’m not a robot” check failed. Please try again.',
    'auth/invalid-app-credential': 'The “I’m not a robot” check was rejected. Please tick the box again.',
    'auth/billing-not-enabled': 'SMS login needs the Firebase Blaze plan. Use a test phone number or enable billing.',
    'auth/quota-exceeded': 'Daily SMS limit reached for this project. Try again later.',
  };
  // Attempt 1: invisible reCAPTCHA. Attempt 2 (if Google rejects the invisible token — common with
  // ad-blockers, privacy extensions or blocked third-party cookies): the visible "I'm not a robot" checkbox.
  const attempt = async (size) => {
    if (window.__dumbbelRecaptcha) { try { window.__dumbbelRecaptcha.clear(); } catch { /* */ } window.__dumbbelRecaptcha = null; }
    recaptchaEl.innerHTML = '';
    const holder = document.createElement('div');
    recaptchaEl.appendChild(holder);
    const verifier = new f.RecaptchaVerifier(f.auth, holder, { size });
    window.__dumbbelRecaptcha = verifier;
    await verifier.render();
    return f.signInWithPhoneNumber(f.auth, e164, verifier);
  };
  const retryable = (e) => ['auth/invalid-app-credential', 'auth/captcha-check-failed', 'auth/internal-error'].includes(e?.code);
  try {
    let confirmation;
    try { confirmation = await attempt('invisible'); } catch (e) {
      if (!retryable(e) || f.auth.settings.appVerificationDisabledForTesting) throw e;
      onNeedCheckbox?.();
      confirmation = await attempt('normal'); // resolves after the user ticks the checkbox
    }
    recaptchaEl.innerHTML = '';
    return { kind: 'firebase', confirmation, app, phone };
  } catch (e) {
    if (window.__dumbbelRecaptcha) { try { window.__dumbbelRecaptcha.clear(); } catch { /* */ } window.__dumbbelRecaptcha = null; }
    recaptchaEl.innerHTML = '';
    const err = new Error(`${map[e.code] || e.message || 'Could not send the code.'}${e.code ? ` (${e.code})` : ''}`);
    err.code = e.code;
    throw err;
  }
}

export async function verifyOtp(handle, code) {
  const client = createClient(handle.app);
  if (handle.kind === '2factor') {
    return client.post('/v1/auth/otp/verify', { request_id: handle.request_id, code, device: device() }, { retry: false });
  }
  let cred;
  try { cred = await handle.confirmation.confirm(code); } catch (e) {
    const err = new Error(e.code === 'auth/invalid-verification-code' ? 'That code is incorrect.' : e.code === 'auth/code-expired' ? 'That code has expired. Request a new one.' : e.message);
    err.code = e.code === 'auth/invalid-verification-code' ? 'OTP_INVALID' : e.code === 'auth/code-expired' ? 'OTP_EXPIRED' : e.code === 'auth/too-many-requests' ? 'OTP_LOCKED' : e.code;
    throw err;
  }
  const id_token = await cred.user.getIdToken();
  const res = await client.post('/v1/auth/firebase', { id_token, app: handle.app, device: device() }, { retry: false });
  try { const f = await firebase(); await f.signOut(f.auth); } catch { /* */ }
  return res;
}

// ---------- Context ----------
const AuthCtx = createContext(null);

export function AuthProvider({ app, children }) {
  const [session, setSession] = useState(() => loadSession(app));
  const [me, setMe] = useState(null);
  const [meError, setMeError] = useState(null);
  const logoutLocal = useCallback(() => { saveSession(app, null); setSession(null); setMe(null); }, [app]);
  const api = useMemo(() => createClient(app, { onLogout: logoutLocal }), [app, logoutLocal]);

  const reloadMe = useCallback(async () => {
    try { const m = await api.get('/v1/me'); setMe((old) => (JSON.stringify(old) === JSON.stringify(m) ? old : m)); setMeError(null); return m; } catch (e) { setMeError(e); if (e.status === 401) logoutLocal(); return null; }
  }, [api, logoutLocal]);

  useEffect(() => { if (session?.access_token) reloadMe(); }, [session?.access_token, reloadMe]);

  const completeLogin = useCallback((res) => {
    const tok = res.tokens || res;
    const s = { ...res, access_token: tok.access_token, refresh_token: tok.refresh_token };
    saveSession(app, s);
    setSession(s);
    return s;
  }, [app]);

  const logout = useCallback(async () => {
    try { await api.post('/v1/auth/logout', undefined, { retry: false }); } catch { /* */ }
    logoutLocal();
  }, [api, logoutLocal]);

  const value = { app, api, session, me, meError, reloadMe, completeLogin, logout, isAuthed: !!session?.access_token };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

// Gyms the user staffs, normalised.
export function staffGyms(me, session) {
  const src = me?.gyms || me?.staff_of || me?.staff || session?.staff_of || session?.gyms || [];
  return (Array.isArray(src) ? src : []).map((g) => ({
    ...g,
    id: g.gym_id || g.gym?.id || g.id,
    name: g.gym_name || g.gym?.name || g.name,
    role: g.role || (g.is_owner ? 'owner' : 'staff'),
    status: g.gym_status || g.gym?.status || g.status,
    can_record_payments: g.can_record_payments ?? g.role === 'owner',
    staff_role: g.staff_role,
    permissions: Array.isArray(g.permissions) ? g.permissions : null,
    org_id: g.org_id,
  }));
}
