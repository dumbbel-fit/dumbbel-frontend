// Profile photo picker: tap the photo → "Take photo" (camera) or "Choose from gallery" → instant preview.
// Phones and laptops both use the in-page camera when the browser allows it. Opening the phone's own camera app sends the
// browser to the background, and phones then often close the tab to free memory ("reloaded due to low memory"), losing
// the form. The phone's camera app is only a fallback. Every photo is shrunk right away so a 12 MP shot never sits in memory.
import { useEffect, useRef, useState } from 'react';
import DS from '../ds';
import { compressImage } from '../lib/api';
import { askForCamera, cameraProblem } from '../lib/camera';

const { Avatar, Icon, Button } = DS;
const MAX_SIDE = 1024;
export const canUseCamera = () => typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
export const isTouch = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

function Overlay({ children, onClose }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return <div style={{ position: 'fixed', inset: 0, zIndex: 3000, display: 'flex', alignItems: isTouch() ? 'flex-end' : 'center', justifyContent: 'center' }}>
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.45)' }} />
    <div role="dialog" style={{ position: 'relative', width: isTouch() ? '100%' : 'min(420px, calc(100vw - 32px))', background: '#fff', borderRadius: isTouch() ? '20px 20px 0 0' : 20, padding: `14px 14px ${isTouch() ? 'calc(16px + env(safe-area-inset-bottom))' : '14px'}`, boxShadow: 'var(--shadow-modal)', animation: 'dbf-rise var(--dur-base) var(--ease-out)' }}>{children}</div>
  </div>;
}

// In-page camera for laptops/desktops. `square` crops to a square (profile photos); otherwise the full frame.
export function Webcam({ onShot, onClose, onFail, initialFacing = 'user', square = true, maxSide = MAX_SIDE }) {
  const video = useRef(null);
  const [facing, setFacing] = useState(initialFacing);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stream;
    let dead = false;
    setReady(false);
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then((s) => { if (dead) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; video.current.srcObject = s; video.current.play().catch(() => {}); setReady(true); })
      .catch((e) => onFail(e));
    return () => { dead = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing]); // eslint-disable-line react-hooks/exhaustive-deps
  const snap = () => {
    const v = video.current; if (!v?.videoWidth) return;
    const w = square ? Math.min(v.videoWidth, v.videoHeight) : v.videoWidth;
    const h = square ? w : v.videoHeight;
    const k = Math.min(1, maxSide / Math.max(w, h)); // never keep more pixels than a profile photo needs
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext('2d');
    if (facing === 'user') { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, c.width, c.height);
    c.toBlob((b) => { c.width = 0; c.height = 0; if (b) onShot(new File([b], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' })); }, 'image/jpeg', 0.85);
  };
  return <Overlay onClose={onClose}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
      <div style={{ width: '100%', aspectRatio: square ? '1/1' : '4/3', borderRadius: 16, overflow: 'hidden', background: '#111', display: 'grid', placeItems: 'center' }}>
        <video ref={video} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: facing === 'user' ? 'scaleX(-1)' : 'none' }} />
      </div>
      <div style={{ display: 'flex', gap: 8, width: '100%' }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="secondary" icon="switch-camera" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>Flip</Button>
        <Button fullWidth icon="camera" disabled={!ready} onClick={snap}>Take photo</Button>
      </div>
    </div>
  </Overlay>;
}

/** Shown instead of jumping to the phone's camera app (which makes phones reload the page and lose the form):
 * what's wrong, the exact taps for this phone / browser, and a button that asks for the camera again. */
export function CameraProblem({ error, onRetry, onGallery, onNativeCamera, onClose }) {
  const p = cameraProblem(error);
  const [asking, setAsking] = useState(false);
  const [still, setStill] = useState(false);
  const allow = async () => {
    setAsking(true);
    const r = await askForCamera();
    setAsking(false);
    if (r.ok) onRetry(); else setStill(true);
  };
  return <Overlay onClose={onClose}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 4px 0', maxHeight: '80dvh', overflowY: 'auto' }}>
      <span style={{ display: 'flex', gap: 12, alignItems: 'center' }}><span style={{ width: 40, height: 40, flex: 'none', borderRadius: 12, background: 'var(--amber-50, #fffbeb)', display: 'grid', placeItems: 'center' }}><Icon name="camera-off" size={20} color="var(--amber-700, #b45309)" /></span>
        <b style={{ font: '600 16px/1.3 var(--font-sans)' }}>{p.title}</b></span>
      {still ? <span style={{ font: 'var(--type-body-s)', color: 'var(--red-600)' }}>Still blocked. Follow these steps, then tap Try again:</span> : null}
      <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6, font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>{p.steps.map((t) => <li key={t}>{t}</li>)}</ol>
      {p.kind === 'blocked' || p.kind === 'other' ? <Button fullWidth icon="camera" loading={asking} onClick={allow}>Allow camera</Button> : null}
      <div style={{ display: 'flex', gap: 8 }}>{p.kind !== 'none' ? <Button fullWidth variant="secondary" icon="rotate-ccw" onClick={onRetry}>Try again</Button> : null}<Button fullWidth variant="secondary" icon="image" onClick={onGallery}>Choose from gallery</Button></div>
      {onNativeCamera ? <button type="button" onClick={onNativeCamera} style={{ border: 'none', background: 'none', padding: 6, font: '500 13px/1.3 var(--font-sans)', color: 'var(--grey-500)', textDecoration: 'underline', cursor: 'pointer' }}>Use the phone’s camera app instead (some phones reload the page)</button> : null}
    </div>
  </Overlay>;
}

const Row = ({ icon, label, onClick, danger }) => <button type="button" onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', padding: '14px 12px', border: 'none', borderRadius: 12, background: 'transparent', cursor: 'pointer', font: '500 15px/1.2 var(--font-sans)', color: danger ? 'var(--red-600)' : 'var(--grey-900)', textAlign: 'left' }}
  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--grey-50)'; }} onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}>
  <span style={{ width: 38, height: 38, borderRadius: 12, background: danger ? 'var(--red-50, #fef2f2)' : 'var(--grey-100)', display: 'grid', placeItems: 'center' }}><Icon name={icon} size={18} color={danger ? 'var(--red-600)' : 'var(--grey-700)'} /></span>{label}
</button>;

/**
 * value: File | null (new photo picked), currentUrl: existing photo, onChange(file | null | 'remove').
 */
export default function PhotoPicker({ value, currentUrl, onChange, name, size = 84, label = 'Profile photo', hint = 'Optional · tap to take or choose a photo', square = false, facing = 'user' }) {
  const [menu, setMenu] = useState(false);
  const [cam, setCam] = useState(false);
  const [camErr, setCamErr] = useState(null);
  const [preview, setPreview] = useState(null);
  const camIn = useRef(null);
  const galIn = useRef(null);
  useEffect(() => {
    if (!(value instanceof File) && !(value instanceof Blob)) { setPreview(null); return undefined; }
    const u = URL.createObjectURL(value); setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [value]);
  const shown = value === 'remove' ? null : preview || currentUrl || null;
  const [shrinking, setShrinking] = useState(false);
  const pick = async (f) => { // shrink before it goes into state: the preview and the upload both use the small copy
    if (!f) return;
    setShrinking(true);
    try { onChange(await compressImage(f, { max: MAX_SIDE, quality: 0.85 })); } finally { setShrinking(false); }
  };
  const takePhoto = () => {
    setMenu(false);
    setCamErr(null);
    if (canUseCamera()) setCam(true);
    else if (isTouch()) setCamErr({ name: 'Unsupported' }); // phones: explain first, never jump straight to the camera app
    else camIn.current?.click();
  };
  return <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
    <button type="button" onClick={() => setMenu(true)} aria-label={shown ? 'Change photo' : 'Add photo'} style={{ position: 'relative', border: 'none', padding: 0, background: 'none', cursor: 'pointer', borderRadius: square ? 18 : '50%', flex: 'none' }}>
      {shown ? <img src={shown} alt="" style={{ width: size, height: size, borderRadius: square ? 18 : '50%', objectFit: 'cover', display: 'block', border: '1px solid var(--border-default)' }} />
        : name ? <Avatar name={name} size={size} square={square} /> : <span style={{ width: size, height: size, borderRadius: square ? 18 : '50%', background: 'var(--grey-100)', border: '1.5px dashed var(--grey-300)', display: 'grid', placeItems: 'center' }}><Icon name="user-round" size={size * 0.4} color="var(--grey-400)" /></span>}
      <span style={{ position: 'absolute', right: -2, bottom: -2, width: 30, height: 30, borderRadius: '50%', background: 'var(--grey-900)', color: '#fff', display: 'grid', placeItems: 'center', border: '2px solid #fff' }}><Icon name="camera" size={15} color="#fff" /></span>
    </button>
    <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
      <span style={{ font: '500 14px/1.2 var(--font-sans)' }}>{label}</span>
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{shrinking ? 'Preparing photo…' : preview ? 'New photo selected — it’s saved when you save' : hint}</span>
      <span><button type="button" onClick={() => setMenu(true)} style={{ border: 'none', background: 'none', padding: 0, font: '500 13px/1.2 var(--font-sans)', textDecoration: 'underline', cursor: 'pointer' }}>{shown ? 'Change photo' : 'Add photo'}</button></span>
    </span>
    <input ref={camIn} type="file" accept="image/*" capture={facing} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
    <input ref={galIn} type="file" accept="image/jpeg,image/png,image/webp,image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
    {menu ? <Overlay onClose={() => setMenu(false)}>
      <div style={{ font: '600 15px/1.2 var(--font-sans)', padding: '6px 12px 8px' }}>{label}</div>
      <Row icon="camera" label="Take photo" onClick={takePhoto} />
      <Row icon="image" label="Choose from gallery" onClick={() => { setMenu(false); galIn.current?.click(); }} />
      {shown ? <Row icon="trash-2" label="Remove photo" danger onClick={() => { setMenu(false); onChange(currentUrl ? 'remove' : null); }} /> : null}
      <Row icon="x" label="Cancel" onClick={() => setMenu(false)} />
    </Overlay> : null}
    {cam ? <Webcam initialFacing={facing} onClose={() => setCam(false)} onFail={(e) => { setCam(false); setCamErr(e || { name: 'Error' }); }} onShot={(f) => { setCam(false); onChange(f); }} /> : null}
    {camErr ? <CameraProblem error={camErr} onClose={() => setCamErr(null)} onRetry={() => { setCamErr(null); setCam(true); }}
      onGallery={() => { setCamErr(null); galIn.current?.click(); }} onNativeCamera={() => { setCamErr(null); camIn.current?.click(); }} /> : null}
  </div>;
}
