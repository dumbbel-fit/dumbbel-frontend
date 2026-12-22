// Member health on Home: today's steps, calories and distance (counted by the phone's motion sensor while the app
// is open, synced to /v1/me/steps) and BMI from height and weight (/v1/me/health), shown with body figures.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { useIsMobile } from '../admin/kit';

const { Button, Icon, Input, BottomSheet, Modal, Alert } = DS;
const card = { background: '#fff', borderRadius: 24, padding: 18 };
const cap = { font: '600 12px/1.2 var(--font-sans)', letterSpacing: '.06em', textTransform: 'uppercase', color: '#8E8E93' };
const n0 = (v) => Math.round(Number(v) || 0).toLocaleString('en-IN');
const istDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const KEY = 'dumbbel.steps';
const ON = 'dumbbel.steps.on';

// ------------------------------------------------------------------ step counter (phone motion sensor)
/** Counts steps from the accelerometer while the page is open. A step is a peak in the movement above a threshold;
 *  counting starts only after 6 steps in a steady walking rhythm, so shaking or picking up the phone isn't counted. */
const readLocal = () => { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return s.day === istDay() ? s : { day: istDay(), steps: 0, synced: 0 }; } catch { return { day: istDay(), steps: 0, synced: 0 }; } };
const writeLocal = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* */ } };

export function usePedometer(onSync) {
  const supported = typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
  const needsPermission = supported && typeof window.DeviceMotionEvent.requestPermission === 'function'; // iPhone
  const [steps, setSteps] = useState(() => readLocal().steps);
  const [active, setActive] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const st = useRef({ base: 9.8, smooth: 0, above: false, last: 0, run: 0, pending: 0, gotEvent: false });
  const handler = useRef(null);
  const syncRef = useRef(onSync);
  syncRef.current = onSync;

  const add = useCallback((k) => {
    const s = readLocal();
    s.steps += k;
    writeLocal(s);
    setSteps(s.steps);
  }, []);

  const listen = useCallback((why) => {
    if (handler.current) return;
    const h = (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null) return;
      const x = st.current;
      x.gotEvent = true;
      const mag = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
      x.base += (mag - x.base) * 0.02; // slow average = gravity
      x.smooth += (mag - x.base - x.smooth) * 0.35; // fast, smoothed movement
      const now = performance.now();
      if (!x.above && x.smooth > 1.15) {
        x.above = true;
        const gap = now - x.last;
        if (gap < 250) return; // too fast to be a step
        x.last = now;
        if (gap > 2000) { x.run = 1; x.pending = 1; return; } // walking (re)started
        x.run += 1;
        if (x.run < 6) { x.pending += 1; return; }
        if (x.pending) { add(x.pending); x.pending = 0; }
        add(1);
      } else if (x.above && x.smooth < 0.4) x.above = false;
    };
    st.current.gotEvent = false;
    handler.current = h;
    window.addEventListener('devicemotion', h);
    setActive(true);
    // No motion events: a computer, or the browser wants a tap to allow motion (iPhone; some Android browsers).
    setTimeout(() => { if (!st.current.gotEvent) { window.removeEventListener('devicemotion', h); handler.current = null; setActive(false); setBlocked(why); } }, 2500);
  }, [add]);

  const start = useCallback(async () => {
    setBlocked(false);
    if (!supported) { setBlocked('nosensor'); return; }
    let denied = false;
    if (needsPermission) { try { denied = (await window.DeviceMotionEvent.requestPermission()) !== 'granted'; } catch { denied = true; } }
    try { localStorage.setItem(ON, '1'); } catch { /* */ }
    listen(denied ? 'denied' : 'nosensor');
  }, [supported, needsPermission, listen]);

  // Once turned on, try to keep counting every time the app opens. If the browser wants a tap first, the card
  // shows "Resume step counting".
  useEffect(() => {
    let on = false;
    try { on = localStorage.getItem(ON) === '1'; } catch { /* */ }
    if (on && supported) listen('resume');
    return () => { if (handler.current) window.removeEventListener('devicemotion', handler.current); handler.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Send the day's total every 20 s while it changes, and when the app goes to the background.
  useEffect(() => {
    const push = () => {
      const s = readLocal();
      if (s.steps > (s.synced || 0) && syncRef.current) { syncRef.current(s.steps, s.day).then(() => writeLocal({ ...readLocal(), synced: s.steps })).catch(() => {}); }
      if (s.day !== istDay()) setSteps(0);
    };
    const t = setInterval(push, 20000);
    const vis = () => { if (document.hidden) push(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); push(); };
  }, []);

  return { supported, needsPermission, active, blocked, steps, start };
}

const StepCtx = createContext(null);
/** Wrap the member app so steps keep counting on every tab. Each sync result goes to whoever listens (Home). */
export function StepProvider({ children }) {
  const { api, isAuthed } = useAuth();
  const listeners = useRef(new Set());
  const sync = useCallback((steps, day) => (isAuthed ? api.post('/v1/me/steps', { steps, date: day, source: 'web' }).then((r) => { listeners.current.forEach((f) => f(r)); return r; }) : Promise.reject()), [api, isAuthed]);
  const ped = usePedometer(sync);
  return <StepCtx.Provider value={{ ...ped, listeners: listeners.current }}>{children}</StepCtx.Provider>;
}

// ------------------------------------------------------------------ Today: steps, calories, distance
function Ring({ value, size = 136, stroke = 13, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return <span style={{ position: 'relative', width: size, height: size, flex: 'none', display: 'grid', placeItems: 'center' }}>
    <svg width={size} height={size} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }} aria-hidden>
      <defs><linearGradient id="dbf-step-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#34D399" /><stop offset="100%" stopColor="#059669" /></linearGradient></defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ECFDF5" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#dbf-step-g)" strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0.001, value)))} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }} />
    </svg>
    <span style={{ position: 'relative', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>{children}</span>
  </span>;
}

const Stat = ({ icon, color, bg, value, unit, label }) => <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
  <span style={{ width: 36, height: 36, flex: 'none', borderRadius: 12, background: bg, color, display: 'grid', placeItems: 'center' }}><Icon name={icon} size={18} /></span>
  <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
    <span style={{ font: '700 19px/1.1 var(--font-display)', letterSpacing: '-0.02em' }}>{value}<span style={{ font: '500 12px/1 var(--font-sans)', color: '#8E8E93', marginLeft: 3 }}>{unit}</span></span>
    <span style={{ font: '500 12px/1.2 var(--font-sans)', color: '#8E8E93' }}>{label}</span>
  </span>
</span>;

/** Calories and distance from steps, same formula as the API (used between syncs so numbers move live). */
const walk = (steps, h, w) => { const km = steps * (h || 165) * 0.00414 / 1000; return { km, kcal: km * (w || 65) * 0.6, min: steps / 100 }; };

export function TodayCard({ health, onSynced, onAddSteps }) {
  const ped = useContext(StepCtx) || { steps: 0, active: false, start: () => {} };
  useEffect(() => { if (!ped.listeners || !onSynced) return undefined; ped.listeners.add(onSynced); return () => ped.listeners.delete(onSynced); }, [ped.listeners, onSynced]);
  const t = health?.today || { steps: 0, goal: 8000 };
  const b = health?.body || {};
  const steps = Math.max(t.steps || 0, ped.steps || 0);
  const est = walk(steps, b.height_cm, b.weight_kg);
  // Health Connect / Apple Health numbers win when the app has synced them
  const w = { ...est, kcal: t.calories_from === 'phone' ? t.calories : est.kcal, km: t.distance_from === 'phone' ? t.distance_km : est.km };
  const synced = { android: 'Synced from Health Connect', ios: 'Synced from Apple Health' }[t.source];
  const goal = t.goal || 8000;
  const pct = steps / goal;
  const week = (health?.week || []).map((d, i, a) => (i === a.length - 1 ? { ...d, steps: Math.max(d.steps, steps) } : d));
  const max = Math.max(goal, ...week.map((d) => d.steps));
  const msg = steps >= goal ? 'Goal done. Every extra step is a bonus.' : steps === 0 ? 'Start walking. Your steps show up here.' : `${n0(goal - steps)} steps to your goal`;
  return <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 16 }}>
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <span style={cap}>Today’s activity</span>
      {synced && !ped.active ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 99, background: '#ECFDF5', color: '#047857', font: '600 12px/1 var(--font-sans)' }}><Icon name="heart-pulse" size={13} />{synced}</span>
        : ped.active ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 99, background: '#ECFDF5', color: '#047857', font: '600 12px/1 var(--font-sans)' }}><span className="dbf-pulse" style={{ width: 7, height: 7, background: '#10B981' }} />Counting steps</span>
        : <button type="button" onClick={onAddSteps} style={{ border: 'none', background: 'none', padding: 0, color: '#007AFF', font: '600 13px/1 var(--font-sans)', cursor: 'pointer' }}>Enter steps</button>}
    </span>
    <span style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <Ring value={pct}>
        <Icon name="footprints" size={18} color="#059669" />
        <span style={{ font: '800 28px/1 var(--font-display)', letterSpacing: '-0.03em' }}>{n0(steps)}</span>
        <span style={{ font: '500 12px/1.2 var(--font-sans)', color: '#8E8E93' }}>of {n0(goal)} steps</span>
      </Ring>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Stat icon="flame" color="#EA580C" bg="#FFF7ED" value={n0(w.kcal)} unit="kcal" label="Calories burned" />
        <Stat icon="map-pin" color="#2563EB" bg="#EFF6FF" value={w.km.toFixed(1)} unit="km" label="Distance" />
        <Stat icon="clock" color="#7C3AED" bg="#F5F3FF" value={Math.round(w.min)} unit="min" label="Active time" />
      </span>
    </span>
    <span style={{ font: '600 14px/1.3 var(--font-sans)', color: steps >= goal ? '#047857' : 'var(--grey-800)' }}>{msg}</span>
    {week.length ? <span style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8, alignItems: 'end' }}>
      {week.map((d, i) => { const today = i === week.length - 1; const h = Math.max(4, Math.round((d.steps / max) * 44)); return <span key={d.date} title={`${n0(d.steps)} steps`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
        <span style={{ width: '100%', maxWidth: 22, height: 44, display: 'flex', alignItems: 'flex-end' }}><span style={{ width: '100%', height: h, borderRadius: 6, background: d.steps >= goal ? '#10B981' : today ? '#6EE7B7' : '#E5E7EB' }} /></span>
        <span style={{ font: `${today ? 700 : 500} 11px/1 var(--font-sans)`, color: today ? 'var(--grey-900)' : '#8E8E93' }}>{today ? 'Today' : new Date(d.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'narrow' })}</span>
      </span>; })}
    </span> : null}
    {!ped.active && !synced ? <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 14, borderRadius: 16, background: '#F0FDF4' }}>
      {ped.blocked === 'nosensor' ? <span style={{ font: '500 13px/1.45 var(--font-sans)', color: 'var(--grey-700)' }}>This device can’t count steps. Open DUMBBEL on your phone, or tap <b>Enter steps</b> to add them from your phone’s health app.</span>
        : ped.blocked === 'denied' ? <span style={{ font: '500 13px/1.45 var(--font-sans)', color: 'var(--grey-700)' }}>Motion access is off. Allow motion for this site (iPhone: Settings → Safari → Motion &amp; Orientation Access; Android: tap the lock in the address bar → Permissions → Motion sensors), then try again.</span>
          : ped.blocked === 'resume' ? <span style={{ font: '500 13px/1.45 var(--font-sans)', color: 'var(--grey-700)' }}>Step counting is paused. Tap below to carry on counting today’s steps.</span>
          : <span style={{ font: '500 13px/1.45 var(--font-sans)', color: 'var(--grey-700)' }}>Turn on step counting. Your phone counts steps while DUMBBEL is open, even in your pocket.</span>}
      {ped.blocked !== 'nosensor' ? <Button shape="pill" icon="footprints" onClick={ped.start} style={{ background: '#059669', borderColor: '#059669' }}>{ped.blocked === 'resume' ? 'Resume step counting' : 'Start counting my steps'}</Button> : null}
    </div> : null}
    {t.estimated && !synced && steps > 0 ? <span style={{ font: '500 12px/1.4 var(--font-sans)', color: '#8E8E93' }}>Calories are an estimate. Add your height and weight for a closer number.</span> : null}
  </div>;
}

// ------------------------------------------------------------------ BMI with body figures
export const BMI_COLORS = { underweight: '#3B82F6', healthy: '#10B981', overweight: '#F59E0B', obese: '#EF4444' };
const FIG = [['underweight', 'Underweight', 0.72, '< 18.5'], ['healthy', 'Healthy', 1, '18.5–22.9'], ['overweight', 'Overweight', 1.28, '23–24.9'], ['obese', 'Obese', 1.6, '25+']];

/** 3D person for a BMI category, matching the member's gender (images in /public/body, from Microsoft Fluent Emoji
 *  3D, MIT licence; the body is widened per category, the head is left as it is). */
export function BodyFigure({ cat = 'healthy', size = 96, muted = false }) {
  const { me } = useAuth();
  const g = (me?.user || me || {}).gender;
  const who = g === 'female' ? 'female' : g === 'male' ? 'male' : 'other';
  return <img src={`/body/body-${who}-${cat}.png`} alt="" width={size} height={size} loading="lazy"
    style={{ width: size, height: size, objectFit: 'contain', flex: 'none', filter: muted ? 'grayscale(1) opacity(.45)' : 'drop-shadow(0 6px 10px rgba(0,0,0,.12))' }} />;
}

export function BmiCard({ health, onEdit }) {
  const b = health?.body || {};
  if (!b.bmi) return <button type="button" onClick={onEdit} style={{ ...card, border: 'none', cursor: 'pointer', textAlign: 'left', width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
    <span style={cap}>Your body</span>
    <span style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', padding: 0 }}>{FIG.map(([k]) => <BodyFigure key={k} cat={k} size={78} muted />)}</span>
    <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><b style={{ font: '700 20px/1.2 var(--font-display)', letterSpacing: '-0.02em' }}>Know your BMI</b><span style={{ font: '500 14px/1.4 var(--font-sans)', color: 'var(--grey-600)' }}>Add your height and weight to see if you’re underweight, healthy or overweight, and your calories get more accurate.</span></span>
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '13px 16px', borderRadius: 99, background: 'var(--grey-950)', color: '#fff', font: '700 15px/1 var(--font-sans)' }}><Icon name="ruler" size={17} />Add height &amp; weight</span>
  </button>;
  const color = BMI_COLORS[b.category] || '#10B981';
  const pos = Math.min(100, Math.max(0, ((b.bmi - 15) / (32 - 15)) * 100)); // gauge runs 15 → 32
  const stops = [[15, 'underweight'], [18.5, 'healthy'], [23, 'overweight'], [25, 'obese'], [32]];
  const [lo, hi] = b.healthy_weight_kg || [];
  return <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 14 }}>
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><span style={cap}>Your body</span><button type="button" onClick={onEdit} style={{ border: 'none', background: 'none', padding: 0, color: '#007AFF', font: '600 13px/1 var(--font-sans)', cursor: 'pointer' }}>Update</button></span>
    <span style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <span style={{ width: 104, height: 120, flex: 'none', borderRadius: 22, background: `radial-gradient(circle at 50% 60%, ${color}33, ${color}10 70%)`, display: 'grid', placeItems: 'center', overflow: 'hidden' }}><BodyFigure cat={b.category} size={128} /></span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ font: '500 13px/1 var(--font-sans)', color: '#8E8E93' }}>BMI</span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ font: '800 40px/1 var(--font-display)', letterSpacing: '-0.03em' }}>{b.bmi}</span>
          <span style={{ padding: '6px 12px', borderRadius: 99, background: color, color: '#fff', font: '700 14px/1 var(--font-sans)' }}>{b.label}</span>
        </span>
        <span style={{ font: '500 13px/1.4 var(--font-sans)', color: 'var(--grey-600)' }}>{b.height_cm} cm · {b.weight_kg} kg</span>
      </span>
    </span>
    <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ position: 'relative', display: 'flex', gap: 3, height: 10 }}>
        {stops.slice(0, -1).map(([from, k], i) => <span key={k} style={{ flex: stops[i + 1][0] - from, borderRadius: 99, background: BMI_COLORS[k], opacity: k === b.category ? 1 : 0.35 }} />)}
        <span style={{ position: 'absolute', left: `calc(${pos}% - 9px)`, top: -5, width: 18, height: 18, borderRadius: '50%', background: '#fff', boxShadow: `0 0 0 4px ${color}, 0 2px 6px rgba(0,0,0,.25)` }} />
      </span>
      <span style={{ display: 'flex', justifyContent: 'space-between', font: '500 11px/1 var(--font-sans)', color: '#8E8E93' }}>{FIG.map(([k, l]) => <span key={k} style={{ color: k === b.category ? color : undefined, fontWeight: k === b.category ? 700 : 500 }}>{l}</span>)}</span>
    </span>
    <span style={{ font: '500 14px/1.45 var(--font-sans)', color: 'var(--grey-800)' }}>{b.message}</span>
    {lo ? <span style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, background: '#F2F2F7' }}>
      <Icon name="target" size={18} color={color} />
      <span style={{ font: '500 13px/1.4 var(--font-sans)', color: 'var(--grey-700)' }}>Healthy weight for your height: <b>{Math.round(lo)}–{Math.round(hi)} kg</b>{b.kg_to_healthy ? <>. That’s <b>{b.kg_to_healthy} kg</b> {b.category === 'underweight' ? 'to gain' : 'to lose'}.</> : '. You’re right in it.'}</span>
    </span> : null}
    <span style={{ font: '500 11px/1.4 var(--font-sans)', color: '#AEAEB2' }}>Based on Indian BMI guidelines. A guide, not a diagnosis.</span>
  </div>;
}

// ------------------------------------------------------------------ sheets
function Sheet({ title, onClose, children, footer }) {
  const mobile = useIsMobile();
  if (mobile) return <BottomSheet open onClose={onClose} title={title} footer={footer}>{children}</BottomSheet>;
  return <Modal open onClose={onClose} title={title} footer={footer} width={440}>{children}</Modal>;
}

export const bmiOf = (h, w) => (h > 0 && w > 0 ? Math.round((w / ((h / 100) ** 2)) * 10) / 10 : null);
export const bmiLabel = (v) => (v == null ? null : v < 18.5 ? ['underweight', 'Underweight'] : v < 23 ? ['healthy', 'Healthy'] : v < 25 ? ['overweight', 'Overweight'] : ['obese', 'Obese']);

export function BodySheet({ health, onClose, onSaved }) {
  const { api } = useAuth();
  const b = health?.body || {};
  const [h, setH] = useState(b.height_cm ? String(b.height_cm) : '');
  const [w, setW] = useState(b.weight_kg ? String(b.weight_kg) : '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const v = bmiOf(Number(h), Number(w));
  const lab = bmiLabel(v);
  const save = async () => {
    setBusy(true); setErr(null);
    try { onSaved(await api.patch('/v1/me/health', { height_cm: Number(h), weight_kg: Number(w) })); } catch (e) { setErr(e.fields ? 'Height must be 100–230 cm and weight 25–250 kg.' : e.message); } finally { setBusy(false); }
  };
  return <Sheet title="Height & weight" onClose={onClose} footer={<Button size="lg" fullWidth loading={busy} disabled={!(Number(h) > 0 && Number(w) > 0)} onClick={save}>Save</Button>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
        <Input label="Height" value={h} onChange={(x) => setH(x.replace(/[^\d.]/g, ''))} inputMode="decimal" suffix="cm" placeholder="170" size="lg" inputStyle={{ minWidth: 0, width: "100%" }} autoFocus />
        <Input label="Weight" value={w} onChange={(x) => setW(x.replace(/[^\d.]/g, ''))} inputMode="decimal" suffix="kg" placeholder="70" size="lg" inputStyle={{ minWidth: 0, width: "100%" }} />
      </div>
      {v && v > 8 && v < 80 ? <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, background: `${BMI_COLORS[lab[0]]}14` }}>
        <BodyFigure cat={lab[0]} size={58} />
        <span style={{ font: '500 14px/1.4 var(--font-sans)' }}>Your BMI will be <b>{v}</b>, <b style={{ color: BMI_COLORS[lab[0]] }}>{lab[1].toLowerCase()}</b>.</span>
      </div> : <span style={{ font: '500 13px/1.4 var(--font-sans)', color: '#8E8E93' }}>We use these for your BMI and to work out calories from your steps. Only you can see them.</span>}
      {err ? <Alert tone="danger">{err}</Alert> : null}
    </div>
  </Sheet>;
}

export function StepsSheet({ health, onClose, onSaved }) {
  const { api } = useAuth();
  const [s, setS] = useState(health?.today?.steps ? String(health.today.steps) : '');
  const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); try { const r = await api.post('/v1/me/steps', { steps: Number(s), source: 'manual' }); const l = readLocal(); writeLocal({ ...l, steps: Math.max(l.steps, Number(s)), synced: Math.max(l.synced || 0, Number(s)) }); onSaved(r); } finally { setBusy(false); } };
  return <Sheet title="Today’s steps" onClose={onClose} footer={<Button size="lg" fullWidth loading={busy} disabled={!(Number(s) > 0)} onClick={save}>Save</Button>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Input label="Steps walked today" value={s} onChange={(x) => setS(x.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" suffix="steps" placeholder="6,500" size="lg" autoFocus />
      <span style={{ font: '500 13px/1.45 var(--font-sans)', color: '#8E8E93' }}>Copy today’s total from Google Fit, Samsung Health or Apple Health. Your calories and distance update from it.</span>
    </div>
  </Sheet>;
}

/** Home's health block: today's activity + BMI, with their sheets. */
export function HealthBlock() {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/me/health'), []);
  const [data, setData] = useState(null);
  const [sheet, setSheet] = useState(null);
  useEffect(() => { if (q.data) setData(q.data); }, [q.data]);
  const onSynced = useCallback((r) => setData(r), []);
  if (q.error && !data) return null;
  return <>
    <TodayCard health={data} onSynced={onSynced} onAddSteps={() => setSheet('steps')} />
    {data ? <BmiCard health={data} onEdit={() => setSheet('body')} /> : null}
    {sheet === 'body' ? <BodySheet health={data} onClose={() => setSheet(null)} onSaved={(r) => { setData(r); setSheet(null); }} /> : null}
    {sheet === 'steps' ? <StepsSheet health={data} onClose={() => setSheet(null)} onSaved={(r) => { setData(r); setSheet(null); }} /> : null}
  </>;
}
