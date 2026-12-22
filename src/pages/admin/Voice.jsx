// Voice commands: speak in Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, English (or a mix) and the dashboard opens
// the right page or form. Nothing is spoken back. Start it from anywhere with startVoice().
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { useDash } from './AdminApp';
import { openAsk } from './Assistant';

const { Icon } = DS;
export const startVoice = () => window.dispatchEvent(new CustomEvent('dbf-voice'));

const LANGS = [['auto', 'Auto'], ['te', 'తెలుగు'], ['hi', 'हिंदी'], ['ta', 'தமிழ்'], ['kn', 'ಕನ್ನಡ'], ['ml', 'മലയാളം'], ['mr', 'मराठी'], ['en', 'English']];
const EXAMPLES = { auto: 'e.g. “member ni add cheyyali”', te: 'ఉదా. “కొత్త మెంబర్ ని యాడ్ చేయి”', hi: 'जैसे “नया मेंबर जोड़ो”', ta: 'உதா. “பணம் பதிவு செய்”',
  kn: 'ಉದಾ. “ಹೊಸ ಮೆಂಬರ್ ಸೇರಿಸು”', ml: 'ഉദാ. “പുതിയ അംഗത്തെ ചേർക്കുക”', mr: 'उदा. “नवीन मेंबर जोडा”', en: 'e.g. “Record a payment”' };
const LKEY = 'dbf.voice.lang';

export function VoiceButton({ size = 18, style, label = 'Voice command' }) {
  return <button type="button" onClick={startVoice} aria-label={label} title="Speak a command (any Indian language)"
    style={{ width: 38, height: 38, flex: 'none', borderRadius: 12, border: '1px solid #E5E5E5', background: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer', color: '#0A0A0A', ...style }}>
    <Icon name="mic" size={size} />
  </button>;
}

/** Mounted once in the dashboard. */
export function VoiceHost() {
  const [n, setN] = useState(0);
  useEffect(() => { const h = () => setN(Date.now()); window.addEventListener('dbf-voice', h); return () => window.removeEventListener('dbf-voice', h); }, []);
  return n ? <VoiceSheet key={n} onClose={() => setN(0)} /> : null;
}

function pickMime() {
  const opts = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return opts.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported?.(m)) || '';
}

function VoiceSheet({ onClose }) {
  const { api } = useAuth();
  const { gymId, openAction, notify } = useDash();
  const nav = useNavigate();
  const [lang, setLang] = useState(() => { try { return localStorage.getItem(LKEY) || 'auto'; } catch { return 'auto'; } });
  const [phase, setPhase] = useState('starting'); // starting · listening · working · done · error
  const [level, setLevel] = useState(0);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState(null);
  const rec = useRef(null);
  const stream = useRef(null);
  const chunks = useRef([]);
  const timers = useRef([]);
  const langRef = useRef(lang);
  langRef.current = lang;

  const cleanup = () => {
    timers.current.forEach(clearTimeout); timers.current = [];
    try { stream.current?.getTracks().forEach((t) => t.stop()); } catch { /* */ }
  };
  useEffect(() => () => cleanup(), []);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') { cleanup(); onClose(); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);

  const run = (it, heard) => {
    if (it.type === 'action' && it.to) {
      notify?.({ title: `🎤 ${it.label}`, message: heard ? `Heard: “${heard}”` : undefined });
      setTimeout(() => { onClose(); if (it.to.startsWith('action:')) openAction(it.to.slice(7)); else nav(it.to); }, 650);
    } else if (it.type === 'ask' && it.question) {
      setTimeout(() => { onClose(); openAsk(it.question); }, 650);
    }
  };

  const send = async (blob, type) => {
    setPhase('working');
    try {
      const fd = new FormData();
      fd.append('audio', blob, type.includes('mp4') ? 'voice.m4a' : type.includes('ogg') ? 'voice.ogg' : 'voice.webm');
      fd.append('lang', langRef.current);
      const r = await api.post(`/v1/gyms/${gymId}/assistant/voice`, undefined, { form: fd });
      setResult(r);
      if (r.intent?.type === 'unknown' || !r.transcript) { setPhase('error'); setErr(r.transcript ? 'I heard you, but couldn’t tell what to open. Try saying the page or action, like “add member” or “dues”.' : 'I didn’t catch anything. Please try again.'); return; }
      setPhase('done');
      run(r.intent, r.transcript);
    } catch (e) {
      setPhase('error');
      setErr(e.code === 'VOICE_UNAVAILABLE' ? 'Voice isn’t available right now. Please type your question instead.' : e.code === 'TOO_SHORT' ? 'I didn’t catch anything. Hold on a moment longer and speak.' : (e.message || 'Something went wrong. Please try again.'));
    }
  };

  const start = async () => {
    setErr(null); setResult(null); setPhase('starting');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setPhase('error'); setErr('This browser can’t record audio. Please use Chrome or Safari, or type instead.'); return; }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      setPhase('error'); setErr('Microphone access is off. Allow the microphone for this site in your browser, then try again.'); return;
    }
    const type = pickMime();
    const r = new MediaRecorder(stream.current, type ? { mimeType: type } : undefined);
    rec.current = r; chunks.current = [];
    r.ondataavailable = (e) => { if (e.data?.size) chunks.current.push(e.data); };
    r.onstop = () => { const t = r.mimeType || type || 'audio/webm'; const blob = new Blob(chunks.current, { type: t }); cleanup(); send(blob, t); };
    r.start(250);
    setPhase('listening');
    timers.current.push(setTimeout(() => stop(), 12000)); // hard limit, whatever the level meter does
    // stop by itself: ~1.3 s of quiet after speaking, or 12 s at most
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC(); ctx.resume?.(); const src = ctx.createMediaStreamSource(stream.current); const an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
      const buf = new Float32Array(an.fftSize); let spoke = false; let quietSince = 0; const t0 = performance.now();
      const tick = () => {
        if (rec.current?.state !== 'recording') { ctx.close?.(); return; }
        an.getFloatTimeDomainData(buf); let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length); setLevel(Math.min(1, rms * 12));
        const now = performance.now();
        if (rms > 0.025) { spoke = true; quietSince = 0; } else if (spoke) { quietSince = quietSince || now; if (now - quietSince > 1300) { stop(); return; } }
        if (now - t0 > 12000) { stop(); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch { timers.current.push(setTimeout(() => stop(), 8000)); }
  };
  const stop = () => { if (rec.current?.state === 'recording') rec.current.stop(); };
  useEffect(() => { start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const chooseLang = (l) => { setLang(l); try { localStorage.setItem(LKEY, l); } catch { /* */ } };

  const ring = 1 + level * 0.6;
  return createPortal(<div style={{ position: 'fixed', inset: 0, zIndex: 650, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
    <div onClick={() => { cleanup(); onClose(); }} style={{ position: 'absolute', inset: 0, background: 'rgba(10,10,10,.35)', animation: 'dbf-fade-in .2s ease' }} />
    <div role="dialog" aria-label="Voice command" style={{ position: 'relative', width: 'min(520px, 100%)', margin: '0 0 calc(16px + env(safe-area-inset-bottom))', padding: '22px 20px 18px', borderRadius: 24, background: '#fff', boxShadow: '0 24px 60px rgba(0,0,0,.22)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, animation: 'dbf-fade-in .22s ease' }}>
      <button type="button" onClick={() => { cleanup(); onClose(); }} aria-label="Close" style={{ position: 'absolute', top: 12, right: 12, width: 32, height: 32, borderRadius: 10, border: 'none', background: '#F4F4F5', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Icon name="x" size={16} /></button>
      <button type="button" onClick={phase === 'listening' ? stop : phase === 'error' ? start : undefined} aria-label={phase === 'listening' ? 'Stop' : 'Speak'}
        style={{ position: 'relative', width: 84, height: 84, borderRadius: '50%', border: 'none', background: phase === 'error' ? '#F4F4F5' : '#0A0A0A', color: phase === 'error' ? '#0A0A0A' : '#fff', display: 'grid', placeItems: 'center', cursor: phase === 'listening' || phase === 'error' ? 'pointer' : 'default', marginTop: 6 }}>
        {phase === 'listening' ? <span style={{ position: 'absolute', inset: -10, borderRadius: '50%', border: '2px solid #0A0A0A', opacity: 0.25, transform: `scale(${ring})`, transition: 'transform .08s linear' }} /> : null}
        {phase === 'working' ? <span className="dbf-dots" style={{ filter: 'invert(1)' }}><i /><i /><i /></span> : <Icon name={phase === 'done' ? 'check' : 'mic'} size={30} />}
      </button>
      <div style={{ textAlign: 'center', minHeight: 48, display: 'flex', flexDirection: 'column', gap: 4, padding: '0 8px' }}>
        <b style={{ font: '650 17px/1.3 var(--font-sans)', color: '#0A0A0A' }}>{
          phase === 'starting' ? 'Starting the microphone…' : phase === 'listening' ? 'Listening… speak now' : phase === 'working' ? 'Understanding…'
            : phase === 'done' ? (result?.intent?.type === 'ask' ? 'Asking DUMBBEL…' : `Opening ${result?.intent?.label || ''}`) : 'Let’s try that again'}</b>
        <span style={{ font: '400 14px/1.45 var(--font-sans)', color: '#737373' }}>{
          phase === 'error' ? err : result?.transcript ? `“${result.transcript}”` : phase === 'listening' ? `${EXAMPLES[lang] || EXAMPLES.auto} · stops when you pause` : 'Any language — Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi or English'}</span>
      </div>
      <div className="dbf-hscroll" style={{ display: 'flex', gap: 6, maxWidth: '100%', overflowX: 'auto', paddingBottom: 2 }}>
        {LANGS.map(([k, l]) => <button key={k} type="button" onClick={() => chooseLang(k)} style={{ flex: 'none', height: 30, padding: '0 11px', borderRadius: 99, border: 'none', background: lang === k ? '#0A0A0A' : '#F4F4F5', color: lang === k ? '#fff' : '#404040', font: '550 12.5px/1 var(--font-sans)', cursor: 'pointer' }}>{l}</button>)}
      </div>
      <div style={{ display: 'flex', gap: 8, width: '100%' }}>
        {phase === 'listening' ? <button type="button" onClick={stop} style={sheetBtn(true)}>Done</button> : null}
        {phase === 'error' ? <button type="button" onClick={start} style={sheetBtn(true)}><Icon name="mic" size={15} /> Try again</button> : null}
        {phase === 'error' ? <button type="button" onClick={() => { cleanup(); onClose(); openAsk(result?.transcript || ''); }} style={sheetBtn(false)}>Type instead</button> : null}
      </div>
      <span style={{ font: '400 11.5px/1.4 var(--font-sans)', color: '#A3A3A3', textAlign: 'center' }}>Your voice is turned into text to find the right page and isn’t stored.</span>
    </div>
  </div>, document.body);
}
const sheetBtn = (dark) => ({ flex: 1, height: 44, borderRadius: 14, border: dark ? 'none' : '1px solid #E5E5E5', background: dark ? '#0A0A0A' : '#fff', color: dark ? '#fff' : '#0A0A0A', font: '600 14.5px/1 var(--font-sans)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 });
