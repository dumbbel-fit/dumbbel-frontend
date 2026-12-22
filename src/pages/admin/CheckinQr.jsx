// Branch check-in QR: every branch has ONE standard QR (never changes by itself). Members scan it with their phone.
// Print it or show it full-screen — same code. Protected by the location check; the owner can reset it if a copy leaks.
import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { useApi, useInterval } from '../../lib/hooks';
import { useDash } from './AdminApp';
import { Boxed, caption, col, ErrorAlert, Loading, notifyError, PageHeader, Panel, useNotify } from './kit';
import { drawPoster, drawQrOnly, printCanvas, saveCanvas } from './qrPoster';

const { Button, Tabs, Alert, Switch, Input, Badge, Modal, SegmentedControl } = DS;

function useClock() {
  const [now, setNow] = useState(new Date());
  useInterval(() => setNow(new Date()), 1000);
  return now;
}

const qrUrl = (d) => d?.qr?.url || d?.poster?.url || d?.display?.url;

/** Full-screen entrance display of the branch's standard QR. */
function KioskDisplay({ data: d, onClose }) {
  const box = useRef(null);
  const now = useClock();
  useEffect(() => {
    const el = box.current;
    el?.requestFullscreen?.().catch(() => {});
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('keydown', esc); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  }, [onClose]);
  const size = Math.min(window.innerHeight * 0.62, window.innerWidth * 0.8);
  return (
    <div ref={box} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24 }}>
      <button type="button" onClick={onClose} aria-label="Close" style={{ position: 'absolute', top: 16, right: 20, border: 0, background: 'transparent', fontSize: 28, cursor: 'pointer', color: '#999' }}>×</button>
      <div style={{ font: '700 clamp(24px,4vw,44px)/1.1 var(--font-display)', textAlign: 'center' }}>{d?.gym?.name || ' '}</div>
      <div style={{ padding: 18, border: '1px solid #e5e5e5', borderRadius: 'var(--box-r, 28px)' }}>{d ? <QRCodeSVG value={qrUrl(d)} size={size} level="M" /> : <div style={{ width: size, height: size, display: 'grid', placeItems: 'center' }}><Loading /></div>}</div>
      <div style={{ font: '600 clamp(18px,2.6vw,30px)/1.3 var(--font-sans)', textAlign: 'center' }}>Scan with your phone camera to check in</div>
      <div style={{ font: '400 clamp(13px,1.6vw,18px)/1.4 var(--font-sans)', color: '#777', textAlign: 'center' }}>Allow location when asked · {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
    </div>
  );
}

const fileBase = (name) => (name || 'gym').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');

// Live preview of the branded poster: exactly what downloads and prints.
function PosterPreview({ svgRef, gymName, place, theme, url, onReady }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const svg = svgRef.current?.querySelector('svg');
      if (!svg) return;
      const c = await drawPoster(svg, { gymName, place, theme });
      if (live) { setSrc(c.toDataURL('image/png')); onReady(c); }
    }, 60);
    return () => { live = false; clearTimeout(t); };
  }, [gymName, place, theme, url]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div style={{ width: '100%', maxWidth: 380, aspectRatio: '2480 / 3508', borderRadius: 'var(--box-r, 14px)', overflow: 'hidden', boxShadow: '0 18px 50px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.06)', background: theme === 'dark' ? '#0D0D0F' : '#fff', display: 'grid', placeItems: 'center' }}>
    {src ? <img src={src} alt="Check-in poster preview" style={{ width: '100%', height: '100%', display: 'block' }} /> : <Loading />}
  </div>;
}

export function GymCheckinQr() {
  const { api } = useAuth();
  const { gymId, can, gym } = useDash();
  const notify = useNotify();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/checkin-qr`), [gymId]);
  const [tab, setTab] = useState(() => (new URLSearchParams(window.location.search).get('tab') === 'settings' ? 'settings' : 'qr'));
  const posterDone = () => { api.post(`/v1/gyms/${gymId}/setup/qr_poster`).catch(() => {}); }; // ticks “Print the poster” in the setup guide
  const [kiosk, setKiosk] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [busy, setBusy] = useState(null);
  const [f, setF] = useState(null);
  const poster = useRef(null);
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('dumbbel.poster.theme') || 'dark'; } catch { return 'dark'; } });
  const [canvas, setCanvas] = useState(null);
  const pickTheme = (v) => { setTheme(v); setCanvas(null); try { localStorage.setItem('dumbbel.poster.theme', v); } catch { /* */ } };
  const d = q.data && q.data.settings ? { ...q.data, location: q.data.location || {} } : null;
  const edit = can('settings.manage');
  useEffect(() => { if (d && !f) setF({ require: d.settings.require_location, radius: String(d.settings.radius_m), lat: d.location.lat ?? '', lng: d.location.lng ?? '', capacity: String(gym?.settings?.capacity ?? ''), session: String(gym?.settings?.avg_session_min ?? 75) }); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (body, msg) => {
    setBusy('save');
    try { await api.patch(`/v1/gyms/${gymId}`, body); notify({ title: msg }); setF(null); await q.reload(true); } catch (e) { notifyError(notify, e); } finally { setBusy(null); }
  };
  const useHere = () => {
    if (!navigator.geolocation) { notify({ tone: 'danger', title: 'Location isn’t available on this device' }); return; }
    setBusy('loc');
    navigator.geolocation.getCurrentPosition(
      (p) => { setBusy(null); setF((x) => ({ ...x, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })); notify({ title: 'Location captured', message: `±${Math.round(p.coords.accuracy)} m — tap Save` }); },
      () => { setBusy(null); notify({ tone: 'danger', title: 'Couldn’t get location', message: 'Allow location for this site and try again.' }); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };
  const rotate = async () => {
    setBusy('rotate');
    try { await api.post(`/v1/gyms/${gymId}/checkin-qr/rotate`); notify({ title: 'New QR created', message: 'The old QR no longer works — print the new one.' }); setConfirmRotate(false); await q.reload(true); } catch (e) { notifyError(notify, e); } finally { setBusy(null); }
  };

  return <div data-screen-label="Dashboard / Check-in QR">
    <PageHeader title="Check-in QR" subtitle="Members check in by scanning this branch’s QR with their phone." actions={d ? <Button icon="maximize" onClick={() => setKiosk(true)}>Show full screen</Button> : null} />
    {gym?.status !== 'active' ? <Alert tone="warning" title="QR check-in starts after approval" style={{ marginBottom: 16 }}>Until your gym is approved, use manual check-in.</Alert> : null}
    {d && d.settings.require_location && !d.location.set ? <Alert tone="warning" title="Set your gym’s location" style={{ marginBottom: 16 }}>Staff attendance checks location, but your gym’s location isn’t saved yet. Save it under Rules & location. Members are not affected.</Alert> : null}
    <ErrorAlert error={q.error} onRetry={q.reload} />
    <Tabs value={tab} onChange={setTab} items={[{ id: 'qr', label: 'Branch QR' }, { id: 'settings', label: 'Rules & location' }]} style={{ marginBottom: 16 }} />
    {!d ? <Boxed><Loading /></Boxed> : tab === 'qr' ? <Panel>
      {/* high-error-correction QR used to draw the poster (the centre logo covers part of it) */}
      <div ref={poster} aria-hidden="true" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0, pointerEvents: 'none' }}><QRCodeSVG value={qrUrl(d)} size={1000} level="H" marginSize={0} /></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', gap: 28, alignItems: 'start' }}>
        <div style={{ display: 'grid', placeItems: 'center' }}>
          <PosterPreview svgRef={poster} gymName={d.gym?.name} place={[gym?.area, gym?.city].filter(Boolean).join(', ')} theme={theme} url={qrUrl(d)} onReady={setCanvas} />
        </div>
        <div style={col(14)}>
          <Badge tone="success" dot>Standard QR · doesn’t change</Badge>
          <span style={{ font: 'var(--type-h3)' }}>{d.gym?.name || 'This branch'}’s check-in poster</span>
          <span style={caption}>Print it for the entrance or the front desk. It’s A4 at print quality, with the DUMBBEL.fit branding and three simple steps for members. The QR on it stays the same every day; each branch has its own.</span>
          <div style={col(6)}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Look</span>
            <SegmentedControl value={theme} onChange={pickTheme} options={[{ value: 'dark', label: 'Dark · premium' }, { value: 'light', label: 'Light · saves ink' }]} /></div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button icon="download" disabled={!canvas} onClick={() => { saveCanvas(canvas, `${fileBase(d.gym?.name)}-DUMBBEL-checkin-poster.png`); posterDone(); }}>Download poster</Button>
            <Button variant="outline" icon="printer" disabled={!canvas} onClick={() => { if (!printCanvas(canvas, `${d.gym?.name} check-in poster`)) notify({ tone: 'danger', title: 'Allow pop-ups to print' }); else posterDone(); }}>Print (A4)</Button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button size="sm" variant="ghost" icon="qr-code" onClick={async () => { const svg = poster.current?.querySelector('svg'); if (svg) saveCanvas(await drawQrOnly(svg), `${fileBase(d.gym?.name)}-checkin-qr.png`); }}>QR only (PNG)</Button>
            <Button size="sm" variant="ghost" icon="maximize" onClick={() => setKiosk(true)}>Show full screen</Button>
          </div>
          <span style={caption}>Members scan it with their phone camera (or the Scan button in the DUMBBEL app). No location needed: the QR alone checks them in.</span>
          {edit ? <span style={caption}>Copy of the QR leaked? <button type="button" onClick={() => setConfirmRotate(true)} style={{ border: 0, background: 'none', padding: 0, font: 'inherit', textDecoration: 'underline', cursor: 'pointer', color: 'var(--grey-700)' }}>Reset QR</button> — only if you really need to; you’ll have to print it again.</span> : null}
        </div>
      </div>
    </Panel> : <Panel>
      {!f ? <Loading /> : <div style={{ ...col(18), maxWidth: 560 }}>
        <div style={col(8)}>
          <span style={{ font: 'var(--type-h3)' }}>Gym location</span>
          <span style={caption}>{d.location.set ? `Saved: ${d.location.lat?.toFixed(5)}, ${d.location.lng?.toFixed(5)}` : 'Not set yet.'} Stand inside the gym and tap the button, or paste coordinates from Google Maps.</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <Input label="Latitude" value={String(f.lat)} onChange={(v) => setF({ ...f, lat: v })} disabled={!edit} />
            <Input label="Longitude" value={String(f.lng)} onChange={(v) => setF({ ...f, lng: v })} disabled={!edit} />
            {edit ? <Button variant="outline" icon="locate-fixed" loading={busy === 'loc'} onClick={useHere}>Use this device’s location</Button> : null}
          </div>
        </div>
        <Switch checked={f.require} onChange={(v) => setF({ ...f, require: v })} disabled={!edit} label="Check location when staff scan for attendance (members never need location)" />
        <Input label="Allowed distance (metres)" value={f.radius} onChange={(v) => setF({ ...f, radius: v.replace(/\D/g, '') })} disabled={!edit || !f.require} hint="150 m suits most gyms. Increase it if members get “too far” while inside (weak GPS indoors)." />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          <Input label="Capacity (people)" value={f.capacity} onChange={(v) => setF({ ...f, capacity: v.replace(/\D/g, '') })} disabled={!edit} hint="Max comfortable crowd — makes “How crowded” exact" />
          <Input label="Typical workout (min)" value={f.session} onChange={(v) => setF({ ...f, session: v.replace(/\D/g, '') })} disabled={!edit} hint="Used to estimate who’s still inside" />
        </div>
        {edit ? <div><Button loading={busy === 'save'} disabled={(f.lat !== '' && Number.isNaN(Number(f.lat))) || (f.lng !== '' && Number.isNaN(Number(f.lng))) || !(Number(f.radius) >= 30)}
          onClick={() => save({ ...(f.lat !== '' && f.lng !== '' ? { lat: Number(f.lat), lng: Number(f.lng) } : {}), settings: { checkin_require_location: f.require, checkin_radius_m: Number(f.radius), ...(f.capacity ? { capacity: Number(f.capacity) } : {}), avg_session_min: Number(f.session) || 75 } }, 'Check-in rules saved')}>Save</Button></div>
          : <span style={caption}>Only the owner (or roles with settings access) can change these.</span>}
      </div>}
    </Panel>}
    {kiosk && d ? <KioskDisplay data={d} onClose={() => setKiosk(false)} /> : null}
    {confirmRotate ? <Modal title="Reset this branch’s QR?" description="The current QR stops working right away — on every print and screen. You’ll need to print the new one." onClose={() => setConfirmRotate(false)}
      footer={<><Button variant="secondary" onClick={() => setConfirmRotate(false)}>Cancel</Button><Button variant="danger" loading={busy === 'rotate'} onClick={rotate}>Reset QR</Button></>}><span /></Modal> : null}
  </div>;
}
