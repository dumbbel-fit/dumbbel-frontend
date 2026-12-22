// WhatsApp for the gym (Meta's official Cloud API): connect a number, renewal reminders with personal links,
// automations, templates (approved by WhatsApp) and delivery history.
// API: /v1/gyms/{id}/whatsapp …  (see backend app/routers/whatsapp.py)
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi, useDebounced, useInterval } from '../../lib/hooks';
import { useDash } from './AdminApp';
import { Boxed, caption, col, ErrorAlert, inr, Loading, notifyError, PageHeader, Panel, useIsMobile, useNotify } from './kit';

const { Button, Badge, Tabs, Alert, Switch, Input, Textarea, Modal, Drawer, EmptyState, StatCard, SegmentedControl, FilterChip, SearchInput, Checkbox, Avatar, ProgressBar, Select, Icon } = DS;

const TPL = { ready: ['success', 'Ready'], draft: ['neutral', 'Not submitted'], pending: ['warning', 'In review'], approved: ['success', 'Approved'], rejected: ['danger', 'Rejected'], paused: ['warning', 'Paused by WhatsApp'], disabled: ['danger', 'Disabled'] };
const MSG = { queued: ['neutral', 'Queued'], sending: ['neutral', 'Sending'], sent: ['info', 'Sent'], delivered: ['success', 'Delivered'], read: ['success', 'Read'], failed: ['danger', 'Failed'], cancelled: ['neutral', 'Cancelled'] };
const VARS = [['member_name', 'Member’s first name'], ['gym_name', 'Gym name'], ['membership_plan', 'Plan name'], ['expiry_date', 'Membership end date'], ['gym_phone', 'Gym phone'], ['membership_amount', 'Amount due / plan price'], ['amount', 'Amount paid'], ['payment_note', 'What was paid / still pending'], ['app_link', 'Member app link'], ['announcement', 'Announcement text']];
const when = (s) => (s ? new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');
const dayLabel = (n) => (n === 0 ? 'Ends today' : n === 1 ? 'Ends tomorrow' : n > 1 ? `${n} days left` : n === -1 ? 'Ended yesterday' : `Ended ${-n} days ago`);
const bubble = { background: '#e7ffdb', borderRadius: '4px 14px 14px 14px', padding: '10px 12px', font: '400 14px/1.45 var(--font-sans)', color: '#111', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: 420, boxShadow: '0 1px 1px rgba(0,0,0,.08)' };

function MessagePreview({ text, button }) {
  return <div style={{ background: '#efeae2', borderRadius: 'var(--box-r, 14px)', padding: 14, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
    <div style={bubble}>{text}</div>
    {button ? <div style={{ ...bubble, background: '#fff', borderRadius: 'var(--box-r, 14px)', color: '#0b7a5c', fontWeight: 500, display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'center', minWidth: 200 }}><Icon name="external-link" size={14} color="#0b7a5c" />{button}</div> : null}
  </div>;
}

// ---------------------------------------------------------------- connect
function loadFb(appId, version) {
  return new Promise((resolve, reject) => {
    if (window.FB) { resolve(window.FB); return; }
    window.fbAsyncInit = () => { window.FB.init({ appId, autoLogAppEvents: false, xfbml: false, version }); resolve(window.FB); };
    const s = document.createElement('script');
    s.src = 'https://connect.facebook.net/en_US/sdk.js'; s.async = true; s.defer = true; s.crossOrigin = 'anonymous';
    s.onerror = () => reject(new Error('Couldn’t load Facebook. Check your connection or ad blocker.'));
    document.body.appendChild(s);
  });
}

function QrLink({ data, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const mobile = useIsMobile();
  const [ack, setAck] = useState(false);
  const [consent, setConsent] = useState(data.consent_confirmed);
  const [link, setLink] = useState(null);
  const [mode, setMode] = useState(mobile ? 'code' : 'qr');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const done = useRef(false);
  const start = async () => {
    setErr(null); setBusy(true);
    try { const r = await api.post(`/v1/gyms/${gymId}/whatsapp/web/link`, { risk_ack: ack, consent_confirmed: consent, pairing_phone: mode === 'code' && phone.length === 10 ? phone : undefined }); if (r.pairing_code) codeAt.current = Date.now(); setLink(r); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  // The gateway issues a new pairing code (and QR) about every 45 s and the old one stops working, so the screen
  // must always show the current one: poll every 3 s, and at once when the page becomes visible again
  // (phones pause pages when the screen is off or another app is in front).
  const codeAt = useRef(0);
  const [, tick] = useState(0);
  const poll = async () => {
    if (done.current) return;
    try {
      const r = await api.get(`/v1/gyms/${gymId}/whatsapp/web/link`, mode === 'code' && phone.length === 10 && !link?.pairing_code ? { pairing_phone: phone } : undefined);
      if (r.connected) { done.current = true; notify({ title: 'WhatsApp linked', message: r.phone || undefined }); onDone(r); return; }
      setLink((l) => {
        if (r.pairing_code && r.pairing_code !== l?.pairing_code) codeAt.current = Date.now();
        return { ...r, pairing_code: r.pairing_code || l?.pairing_code, qr_base64: r.qr_base64 || l?.qr_base64 };
      });
    } catch (e) { setErr(e); }
  };
  useEffect(() => {
    if (!link) return undefined;
    const vis = () => { if (document.visibilityState === 'visible') poll(); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  useInterval(() => tick((n) => n + 1), 1000, !!link && mode === 'code' && !done.current);
  useInterval(async () => {
    await poll();
  }, 3000, !!link && !done.current);
  const step = { font: 'var(--type-body-s)', color: 'var(--grey-700)', lineHeight: 1.6 };
  if (!link) return <div style={col(14)}>
    {err ? <Alert tone="danger" title="Couldn’t start linking">{err.message}</Alert> : null}
    <SegmentedControl value={mode} onChange={setMode} options={[{ value: 'qr', label: 'Scan a QR code' }, { value: 'code', label: 'Use a code instead' }]} />
    {mode === 'code' ? <Input label="Gym’s WhatsApp number" value={phone} onChange={(v) => setPhone(v.replace(/\D/g, '').slice(-10))} inputMode="numeric" placeholder="98765 43210" hint="Best when this dashboard is open on the same phone" /> : null}
    <div style={{ background: 'var(--grey-50)', borderRadius: 'var(--box-r, 12px)', padding: 14, ...col(8) }}>
      <span style={{ font: '600 14px/1.3 var(--font-sans)' }}>Before you link</span>
      <span style={step}>Your gym’s normal WhatsApp (or WhatsApp Business app) is linked like WhatsApp Web, and DUMBBEL.fit sends from it. Use a number your members already know.</span>
      <span style={step}>WhatsApp can restrict numbers that send automated messages, so we only message your own members, pause {data.web?.quiet_hours ? `${data.web.quiet_hours[0]}:00–${String(data.web.quiet_hours[1]).padStart(2, '0')}:00` : 'at night'}, leave a gap between messages and stop at {data.web?.daily_limit || 200} a day. Members can reply STOP any time.</span>
      <Checkbox checked={ack} onChange={setAck} label={<span style={{ font: 'var(--type-body-s)', fontWeight: 500 }}>I understand and want to link my gym’s WhatsApp</span>} />
      <Checkbox checked={consent} onChange={setConsent} label={<span style={{ font: 'var(--type-body-s)' }}>My members agreed to receive updates from the gym on WhatsApp.</span>} />
    </div>
    <div><Button icon={mode === 'qr' ? 'qr-code' : 'smartphone'} loading={busy} disabled={!ack || (mode === 'code' && phone.length !== 10)} onClick={start}>{busy ? (mode === 'qr' ? 'Preparing your QR code…' : 'Getting your code…') : mode === 'qr' ? 'Show QR code' : 'Get linking code'}</Button></div>
    {busy ? <span style={caption}>Setting up a secure link for your gym. This takes a few seconds the first time.</span> : null}
  </div>;
  return <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'auto 1fr', gap: 24, alignItems: 'center' }}>
    <div style={{ display: 'grid', placeItems: 'center' }}>
      {mode === 'code' ? (() => {
        const age = link.pairing_code && codeAt.current ? Math.floor((Date.now() - codeAt.current) / 1000) : null;
        const old = age !== null && age > 40;
        return <div style={{ padding: '22px 26px', border: `1px solid ${old ? 'var(--amber-600)' : 'var(--border-default)'}`, borderRadius: 'var(--box-r, 18px)', background: '#fff', textAlign: 'center', ...col(6) }}>
          <span style={caption}>Current linking code</span>
          <b style={{ font: '700 30px/1.1 var(--font-mono)', letterSpacing: '0.12em', opacity: old ? 0.45 : 1 }}>{link.pairing_code ? `${link.pairing_code.slice(0, 4)}-${link.pairing_code.slice(4)}` : '…'}</b>
          {age !== null ? <span style={{ ...caption, color: old ? 'var(--amber-700)' : 'var(--grey-600)' }}>{old ? 'This code may have changed. Wait for the new one.' : `Shown ${age}s ago · use it within ${Math.max(0, 40 - age)}s`}</span> : null}
          {link.pairing_code && !old ? <Button size="sm" variant="secondary" icon="copy" onClick={() => { try { navigator.clipboard.writeText(link.pairing_code); notify({ title: 'Code copied' }); } catch { /* typing works too */ } }}>Copy</Button> : null}
        </div>;
      })()
        : <div style={{ padding: 12, border: '1px solid var(--border-default)', borderRadius: 'var(--box-r, 18px)', background: '#fff', width: 260, height: 260, display: 'grid', placeItems: 'center' }}>{link.qr_base64 ? <img src={link.qr_base64} alt="WhatsApp QR code" style={{ width: 236, height: 236, imageRendering: 'pixelated' }} /> : <DS.Spinner />}</div>}
    </div>
    <div style={col(10)}>
      <b style={{ font: '600 17px/1.3 var(--font-sans)' }}>{mode === 'code' ? 'Enter this code on the gym’s phone' : 'Scan with the gym’s phone'}</b>
      <ol style={{ ...step, margin: 0, paddingLeft: 18 }}>
        <li>Open <b>WhatsApp</b> on the gym’s phone.</li>
        <li>Tap <b>⋮</b> (Android) or <b>Settings</b> (iPhone) → <b>Linked devices</b> → <b>Link a device</b>.</li>
        {mode === 'code' ? <li>Tap <b>Link with phone number instead</b> and keep that screen open.</li> : <li>Point the phone at this QR code.</li>}
        {mode === 'code' ? <li>Now type the <b>current</b> code shown here, straight away.</li> : null}
      </ol>
      {mode === 'code' ? <Alert tone="info" title="The code changes about every 45 seconds">Only the newest code works. Get WhatsApp’s “Link with phone number” screen ready first, then type the code within a few seconds. If WhatsApp says it couldn’t link, wait for the next code here and try once more. Linking from a laptop with the QR code is the easiest.</Alert> : null}
      <span style={{ ...caption, display: 'flex', gap: 8, alignItems: 'center' }}><DS.Spinner size={12} />Waiting for the phone… {mode === 'qr' ? 'The code refreshes on its own.' : ''}</span>
      {err ? <Alert tone="danger">{err.message}</Alert> : null}
      <div><Button size="sm" variant="ghost" onClick={() => { setLink(null); setErr(null); }}>Start over</Button></div>
    </div>
  </div>;
}

function ConnectCard({ data, onDone }) {
  const [official, setOfficial] = useState(!data.web?.available);
  if (!data.web?.available) return <CloudConnect data={data} onDone={onDone} />;
  return <div style={col(12)}>
    <Panel title="Link your gym’s WhatsApp"><QrLink data={data} onDone={onDone} /></Panel>
    <button type="button" onClick={() => setOfficial(!official)} style={{ alignSelf: 'flex-start', border: 0, background: 'none', padding: 0, font: '500 13px/1 var(--font-sans)', textDecoration: 'underline', cursor: 'pointer', color: 'var(--grey-600)' }}>{official ? 'Hide' : 'Use'} the official WhatsApp Business API instead (Meta account needed)</button>
    {official ? <CloudConnect data={data} onDone={onDone} /> : null}
  </div>;
}

function CloudConnect({ data, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const [f, setF] = useState({ waba_id: '', phone_number_id: '', access_token: '' });
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const [manual, setManual] = useState(!data.platform.embedded_signup);
  const session = useRef({});
  useEffect(() => {
    const onMsg = (e) => {
      if (!/facebook\.com$/.test(new URL(e.origin).hostname)) return;
      try { const d = JSON.parse(e.data); if (d.type === 'WA_EMBEDDED_SIGNUP' && d.data?.phone_number_id) session.current = { phone_number_id: String(d.data.phone_number_id), waba_id: String(d.data.waba_id) }; } catch { /* not ours */ }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);
  const finish = (r) => { notify({ title: 'WhatsApp connected', message: r.phone || undefined }); onDone(r); };
  const embedded = async () => {
    setErr(null); setBusy('fb');
    try {
      const FB = await loadFb(data.platform.app_id, data.platform.graph_version);
      FB.login((resp) => {
        const code = resp?.authResponse?.code;
        if (!code) { setBusy(null); setErr({ message: 'Sign-up was cancelled before it finished.' }); return; }
        setTimeout(async () => {
          if (!session.current.phone_number_id) { setBusy(null); setErr({ message: 'Meta didn’t return the phone number. Finish every step in the pop-up and try again.' }); return; }
          try { finish(await api.post(`/v1/gyms/${gymId}/whatsapp/connect/embedded`, { code, ...session.current, consent_confirmed: consent })); } catch (e) { setErr(e); } finally { setBusy(null); }
        }, 600);
      }, { config_id: data.platform.config_id, response_type: 'code', override_default_response_type: true, extras: { setup: {}, featureType: '', sessionInfoVersion: '3' } });
    } catch (e) { setBusy(null); setErr(e); }
  };
  const connect = async () => {
    setErr(null); setBusy('manual');
    try { finish(await api.post(`/v1/gyms/${gymId}/whatsapp/connect`, { ...f, waba_id: f.waba_id.trim(), phone_number_id: f.phone_number_id.trim(), access_token: f.access_token.trim(), consent_confirmed: consent })); } catch (e) { setErr(e); } finally { setBusy(null); }
  };
  const ok = /^\d{5,25}$/.test(f.waba_id.trim()) && /^\d{5,25}$/.test(f.phone_number_id.trim()) && f.access_token.trim().length >= 20;
  return <Panel title="Official WhatsApp Business API">
    <div style={{ ...col(16), maxWidth: 620 }}>
      <span style={caption}>Messages go out from your gym’s own WhatsApp Business number, through WhatsApp’s official Business Platform. Each branch connects its own number.</span>
      {err ? <Alert tone="danger" title="Couldn’t connect">{err.message}</Alert> : null}
      <Checkbox checked={consent} onChange={setConsent} label={<span style={{ font: 'var(--type-body-s)' }}>My members agreed to receive membership updates on WhatsApp (for example on the joining form).</span>} />
      {data.platform.embedded_signup ? <div style={col(10)}>
        <div><Button icon="message-circle" loading={busy === 'fb'} onClick={embedded}>Continue with Facebook</Button></div>
        <span style={caption}>A Meta window opens. Pick or create your WhatsApp Business account and verify the phone number with an OTP.</span>
        <button type="button" onClick={() => setManual(!manual)} style={{ alignSelf: 'flex-start', border: 0, background: 'none', padding: 0, font: '500 13px/1 var(--font-sans)', textDecoration: 'underline', cursor: 'pointer', color: 'var(--grey-700)' }}>{manual ? 'Hide manual setup' : 'I already have API details'}</button>
      </div> : null}
      {manual ? <div style={col(12)}>
        <span style={{ font: '500 14px/1.3 var(--font-sans)' }}>Enter your WhatsApp Business details</span>
        <span style={caption}>Find these in Meta Business settings → WhatsApp accounts, and create a System User token with <b>whatsapp_business_messaging</b> and <b>whatsapp_business_management</b>.</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,220px),1fr))', gap: 12 }}>
          <Input label="WhatsApp Business Account ID" value={f.waba_id} onChange={(v) => setF({ ...f, waba_id: v.replace(/\D/g, '') })} inputMode="numeric" placeholder="1029384756" />
          <Input label="Phone number ID" value={f.phone_number_id} onChange={(v) => setF({ ...f, phone_number_id: v.replace(/\D/g, '') })} inputMode="numeric" placeholder="1098765432" />
        </div>
        <Input label="Access token" type="password" autoComplete="off" value={f.access_token} onChange={(v) => setF({ ...f, access_token: v })} hint="Stored encrypted. It’s never shown again or sent back to this browser." />
        <div><Button loading={busy === 'manual'} disabled={!ok} onClick={connect}>Verify and connect</Button></div>
      </div> : null}
    </div>
  </Panel>;
}

function Overview({ data, reload, go }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const [busy, setBusy] = useState(null);
  const [off, setOff] = useState(false);
  const s = data.stats || {};
  const t = s.today || {}; const m = s.month || {};
  const test = async () => { setBusy('test'); try { const r = await api.post(`/v1/gyms/${gymId}/whatsapp/test`); notify(r.connected ? { title: 'Connection is working', message: r.phone } : { tone: 'danger', title: 'Connection problem', message: r.last_error }); reload(); } catch (e) { notifyError(notify, e); } finally { setBusy(null); } };
  const disconnect = async () => { setBusy('off'); try { await api.del(`/v1/gyms/${gymId}/whatsapp`); notify({ title: 'WhatsApp disconnected' }); setOff(false); reload(); } catch (e) { notifyError(notify, e); } finally { setBusy(null); } };
  const drafts = data.templates.filter((x) => ['draft', 'rejected'].includes(x.status)).length;
  const approved = data.templates.filter((x) => x.status === 'approved').length;
  const hasToken = data.status !== 'disconnected';
  return <div style={col(16)}>
    {data.provider === 'cloud' && data.status !== 'disconnected' && !data.platform.webhook_ready && data.can_manage ? <Alert tone="warning" title="Delivery receipts aren’t set up on the server yet">Messages can be sent, but “delivered” and “read” won’t update until the DUMBBEL.fit team finishes the WhatsApp webhook setup.</Alert> : null}
    {data.reconnecting ? <Alert tone="info" title="WhatsApp is reconnecting" action={data.can_manage ? <Button size="sm" variant="secondary" loading={busy === 'test'} onClick={test}>Check now</Button> : null}>The link to your phone dropped for a moment and is coming back by itself — no need to scan again. Messages wait and go out as soon as it’s back. Keep the phone on the internet.</Alert> : null}
    {data.status === 'error' ? <Alert tone="danger" title={data.provider === 'web' ? 'WhatsApp needs linking again' : 'WhatsApp needs reconnecting'} action={data.can_manage ? <Button size="sm" variant="secondary" loading={busy === 'test'} onClick={test}>Check again</Button> : null}>{data.last_error || 'The connection stopped working.'} Reminders are paused until it’s fixed.</Alert> : null}
    {data.connected || data.status === 'error' ? <Panel>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ width: 48, height: 48, borderRadius: 'var(--box-r, 14px)', background: data.connected ? '#25d366' : 'var(--grey-300)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="message-circle" size={24} color="#fff" /></span>
        <span style={{ flex: '1 1 220px', display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ font: '600 17px/1.2 var(--font-sans)' }}>{data.phone || 'WhatsApp number'}</b><Badge size="sm" dot tone={data.reconnecting ? 'warning' : data.connected ? 'success' : 'danger'}>{data.reconnecting ? 'Reconnecting' : data.connected ? 'Connected' : 'Not working'}</Badge><Badge size="sm" tone="outline">{data.provider === 'web' ? 'Linked by QR' : 'Business API'}</Badge>{data.quality ? <Badge size="sm" tone="outline">Quality: {String(data.quality).toLowerCase()}</Badge> : null}</span>
          <span style={caption}>{[data.business_name, data.connected_at ? `connected ${when(data.connected_at)}` : null, data.provider === 'web' ? `up to ${data.web?.daily_limit || 200} messages a day, spaced out` : null].filter(Boolean).join(' · ')}</span>
        </span>
        {data.can_manage ? <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Button variant="secondary" icon="activity" loading={busy === 'test'} onClick={test}>Test connection</Button><Button variant="danger-ghost" onClick={() => setOff(true)}>Disconnect</Button></span> : null}
      </div>
    </Panel> : null}
    {data.status === 'error' && data.can_manage ? <ConnectCard data={data} onDone={reload} /> : null}
    {!hasToken ? (data.can_manage ? <ConnectCard data={data} onDone={reload} /> : <Boxed><EmptyState icon="message-circle" title="WhatsApp isn’t connected" description="Ask the gym owner to connect the gym’s WhatsApp Business number." /></Boxed>) : null}
    {data.connected && data.provider === 'cloud' && drafts ? <Alert tone="info" title={approved ? `${drafts} message template${drafts > 1 ? 's' : ''} not submitted yet` : 'Next: get your message templates approved'} action={<Button size="sm" onClick={() => go('templates')}>Open templates</Button>}>WhatsApp reviews each message format before it can be sent. It usually takes a few minutes.</Alert> : null}
    {data.connected && !data.upi_ready ? <Alert tone="warning" title="Add a UPI ID so members can pay from the renewal link" action={<Button size="sm" variant="secondary" onClick={() => go(null, '/admin/profile?tab=upi')}>Add UPI</Button>}>Without it the link shows your plans but members can’t pay online.</Alert> : null}
    {hasToken ? <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,160px),1fr))', gap: 12 }}>
        <StatCard label="Sent today" value={String(t.sent ?? 0)} hint={t.pending ? `${t.pending} waiting to send` : 'accepted by WhatsApp'} trend="flat" icon="send" />
        <StatCard label="Delivered today" value={String(t.delivered ?? 0)} hint={t.read ? `${t.read} read` : 'reached the phone'} trend="flat" icon="check-check" />
        <StatCard label="Failed today" value={String(t.failed ?? 0)} hint={m.failed ? `${m.failed} this month` : 'none this month'} trend="flat" icon="circle-alert" onClick={() => go('history')} />
        <StatCard label="Renewals from WhatsApp" value={String(s.renewals_month ?? 0)} hint={s.renewal_revenue_paise ? `${inr(s.renewal_revenue_paise)} this month` : 'this month'} trend="flat" icon="refresh-cw" variant="inverse" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,150px),1fr))', gap: 12 }}>
        {[['Reminders sent', s.reminders_month ?? 0, 'this month'], ['Renewal links opened', s.links_opened_month ?? 0, 'this month'], ['Messages this month', m.sent ?? 0, `${m.delivered ?? 0} delivered`], ['Opted out', s.opted_out ?? 0, 'members']].map(([l, v, h]) => <StatCard key={l} size="sm" label={l} value={String(v)} hint={h} />)}
      </div>
    </> : null}
    {off ? <Modal open onClose={() => setOff(false)} title="Disconnect WhatsApp?" description="Automatic reminders stop and queued messages are cancelled. The saved access token is erased. Your message history stays." width={440}
      footer={<><Button variant="secondary" onClick={() => setOff(false)}>Keep connected</Button><Button variant="danger" loading={busy === 'off'} onClick={disconnect}>Disconnect</Button></>}><span /></Modal> : null}
  </div>;
}

// ---------------------------------------------------------------- reminders
function SendProgress({ batchId, queued, skipped, onClose }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/whatsapp/batches/${batchId}`), [batchId], { skip: !batchId });
  const b = q.data;
  useInterval(() => q.reload(true), 1500, !!batchId && !b?.done);
  const done = !batchId || b?.done;
  const sent = b ? b.total - b.pending : 0;
  return <Modal open onClose={done ? onClose : () => {}} title={done ? 'Finished sending' : 'Sending…'} width={480}
    footer={<Button onClick={onClose} variant={done ? 'primary' : 'secondary'}>{done ? 'Done' : 'Run in background'}</Button>}>
    <div style={col(14)}>
      {batchId ? <>
        <ProgressBar value={sent} max={b?.total || queued || 1} height={8} label={`${sent} of ${b?.total ?? queued}`} valueLabel={b ? Math.round((sent / Math.max(1, b.total)) * 100) + '%' : '0%'} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
          {[['Sent', b?.accepted ?? 0, 'var(--grey-900)'], ['Delivered', b?.delivered ?? 0, 'var(--green-700)'], ['Failed', b?.failed ?? 0, b?.failed ? 'var(--red-600)' : 'var(--grey-900)']].map(([l, v, c]) => <div key={l} style={{ border: '1px solid var(--border-default)', borderRadius: 'var(--box-r, 12px)', padding: 12 }}><div style={caption}>{l}</div><div style={{ font: '600 22px/1.2 var(--font-display)', color: c }}>{v}</div></div>)}
        </div>
        {done ? <span style={caption}>“Delivered” keeps updating as phones receive the message. See Message history for each one.</span> : <span style={caption}>You can close this. Messages keep sending.</span>}
        {b?.failures?.length ? <div style={col(6)}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Couldn’t send</span>{b.failures.map((f) => <div key={f.id} style={{ font: 'var(--type-body-s)', display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{f.member?.name || f.phone}</span><span style={{ color: 'var(--red-600)', textAlign: 'right' }}>{f.error}</span></div>)}</div> : null}
      </> : <Alert tone="info">Nothing was sent.</Alert>}
      {skipped?.length ? <div style={col(6)}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Skipped · {skipped.length}</span><div style={{ maxHeight: 160, overflowY: 'auto', ...col(4) }}>{skipped.map((x) => <div key={x.member_id} style={{ font: 'var(--type-body-s)', display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{x.name}</span><span style={{ color: 'var(--grey-500)', textAlign: 'right' }}>{x.label}</span></div>)}</div></div> : null}
    </div>
  </Modal>;
}

function Reminders({ data, go }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const nav = useNavigate();
  const mobile = useIsMobile();
  const [view, setView] = useState('expiring');
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/whatsapp/reminders`, { view }), [gymId, view]);
  const [sel, setSel] = useState(new Set());
  const [confirm, setConfirm] = useState(null); // {ids|null, count, preview}
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  useEffect(() => { setSel(new Set()); }, [view]);
  const list = items(q.data);
  const d = q.data || {};
  const sendable = list.filter((x) => x.can_send);
  const picked = sendable.filter((x) => sel.has(x.member_id));
  const allOn = sendable.length > 0 && picked.length === sendable.length;
  const toggle = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const ask = async (ids) => {
    const first = ids ? ids[0] : sendable[0]?.member_id;
    let pv = null;
    try { pv = await api.post(`/v1/gyms/${gymId}/whatsapp/preview`, { event: d.event, member_id: first }); } catch { /* preview is optional */ }
    setConfirm({ ids, count: ids ? ids.length : sendable.length, preview: pv });
  };
  const send = async () => {
    setBusy(true);
    try {
      const r = await api.post(`/v1/gyms/${gymId}/whatsapp/send`, confirm.ids ? { event: d.event, member_ids: confirm.ids } : { event: d.event, view });
      setConfirm(null); setSel(new Set()); setProgress(r);
    } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  const blocked = d.blocked;
  return <div style={col(14)}>
    {blocked === 'not_connected' ? <Alert tone="warning" title="Connect WhatsApp to send reminders" action={<Button size="sm" onClick={() => go('overview')}>Connect</Button>}>You can still see who’s expiring below.</Alert> : null}
    {blocked === 'template_not_approved' ? <Alert tone="warning" title="The reminder message isn’t approved by WhatsApp yet" action={<Button size="sm" onClick={() => go('templates')}>Open templates</Button>}>Status: {(TPL[d.template_status] || TPL.draft)[1].toLowerCase()}. Sending unlocks as soon as it’s approved.</Alert> : null}
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
      <SegmentedControl value={view} onChange={setView} options={[{ value: 'expiring', label: 'Next 7 days' }, { value: 'today', label: 'Today' }, { value: 'month', label: 'Next 30 days' }, { value: 'expired', label: 'Expired' }]} />
      <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {picked.length ? <Button variant="secondary" icon="send" disabled={!!blocked || !data.can_send} onClick={() => ask(picked.map((x) => x.member_id))}>Send to selected · {picked.length}</Button> : null}
        <Button icon="send" disabled={!!blocked || !sendable.length || !data.can_send} onClick={() => ask(null)}>Send to all eligible{sendable.length ? ` · ${sendable.length}` : ''}</Button>
      </span>
    </div>
    <ErrorAlert error={q.error} onRetry={q.reload} />
    {q.loading && !q.data ? <Boxed><Loading /></Boxed> : !list.length ? <Boxed><EmptyState icon="calendar-check" title={view === 'expired' ? 'Nobody expired in the last 30 days' : 'No memberships ending in this period'} description="Members who already renewed aren’t listed." /></Boxed> : <Boxed>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--grey-25)', font: 'var(--type-caption)', color: 'var(--grey-600)' }}>
        <Checkbox checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set(sendable.map((x) => x.member_id)))} disabled={!sendable.length} style={{ padding: 12, margin: -12 }} />
        <span>{picked.length ? `${picked.length} selected` : `${list.length} member${list.length > 1 ? 's' : ''} · ${sendable.length} can be messaged now`}{!sendable.length && list.some((x) => x.skip_reason === 'duplicate') ? ' · already reminded today, you can send again tomorrow' : ''}</span>
      </div>
      {list.map((x, i) => { const st = x.last_message ? MSG[x.last_message.status] : null; return <div key={x.member_id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderTop: i ? '1px solid var(--border-subtle)' : 'none', flexWrap: mobile ? 'wrap' : 'nowrap' }}>
        {x.can_send ? <Checkbox checked={sel.has(x.member_id)} onChange={() => toggle(x.member_id)} style={{ padding: 12, margin: -12 }} />
          : <span role="button" tabIndex={0} title={x.skip_reason === 'duplicate' ? 'Already reminded today' : x.skip_label} onClick={() => notify({ tone: 'info', title: x.skip_reason === 'duplicate' ? 'Already reminded today' : 'Can’t message this member', message: x.skip_reason === 'duplicate' ? `${x.name} got this reminder today. You can send it again tomorrow.` : `${x.name}: ${x.skip_label || 'not possible right now'}.` })} style={{ padding: 12, margin: -12, display: 'inline-flex', cursor: 'pointer' }}><Checkbox checked={false} disabled /></span>}
        <button type="button" onClick={() => nav(`/admin/members/${x.member_id}`)} style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 200px', minWidth: 0, border: 0, background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}>
          <Avatar name={x.name} src={x.photo_url} size={36} />
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}><span style={{ font: '500 14px/1.2 var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</span><span style={caption}>{x.plan_name} · {x.phone ? '+91 ' + String(x.phone).replace(/^\+91/, '').replace(/(\d{5})(\d{5})/, '$1 $2') : 'no number'}</span></span>
        </button>
        <span style={{ width: mobile ? 'auto' : 150, font: '500 13px/1.3 var(--font-sans)', color: x.days_left < 0 ? 'var(--red-600)' : x.days_left <= 1 ? 'var(--amber-700)' : 'var(--grey-800)' }}>{dayLabel(x.days_left)}<span style={{ display: 'block', ...caption }}>{new Date(x.end_date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
        <span style={{ width: mobile ? 'auto' : 190, display: 'flex', flexDirection: 'column', gap: 3, alignItems: mobile ? 'flex-start' : 'flex-end', marginLeft: mobile ? 'auto' : 0 }}>
          {x.skip_reason ? <Badge size="sm" tone={x.skip_reason === 'duplicate' ? 'info' : 'neutral'}>{x.skip_reason === 'duplicate' ? 'Sent today' : x.skip_label}</Badge> : st ? <Badge size="sm" dot tone={st[0]}>Last: {st[1].toLowerCase()}</Badge> : <span style={caption}>Not messaged yet</span>}
          {x.last_message ? <span style={caption}>{when(x.last_message.at)}</span> : null}
        </span>
      </div>; })}
    </Boxed>}
    {confirm ? <Modal open onClose={() => setConfirm(null)} title={`Send to ${confirm.count} member${confirm.count > 1 ? 's' : ''}?`} description="Each person gets their own name, plan, date and a personal renewal link." width={500}
      footer={<><Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button><Button icon="send" loading={busy} onClick={send}>Send {confirm.count} message{confirm.count > 1 ? 's' : ''}</Button></>}>
      <div style={col(10)}>
        {confirm.preview ? <><span style={caption}>Preview{confirm.preview.member_name ? ` for ${confirm.preview.member_name}` : ''}</span><MessagePreview text={confirm.preview.text} button={confirm.preview.button_text} /></> : null}
        <span style={caption}>Members who opted out or already got this today are skipped automatically.</span>
      </div>
    </Modal> : null}
    {progress ? <SendProgress batchId={progress.batch_id} queued={progress.queued} skipped={progress.skipped} onClose={() => { setProgress(null); q.reload(true); }} /> : null}
  </div>;
}

// ---------------------------------------------------------------- automations
const DAYS_BEFORE = [14, 7, 5, 3, 2, 1, 0];
const DAYS_AFTER = [1, 3, 7, 15];
// gym_live (“Your gym is on DUMBBEL.fit”) is banned for every gym and no longer listed.
const AUTO_HINT = { expiry_reminder: 'Before the membership ends, with a personal renewal link', expired: 'After it has ended, with a renewal link', welcome: 'When a member gets their first membership', renewal_confirmed: 'When a renewal is recorded or a UPI payment is verified', payment_received: 'When a payment is recorded', payment_due: 'To members with a pending balance', payment_failed: 'When you reject a UPI payment', membership_cancelled: 'When a membership is cancelled', membership_frozen: 'When a membership is put on hold', membership_resumed: 'When a frozen membership starts again', away_nudge: 'Members who came before but haven’t checked in for 14 days. A few a day, once per absence. See the schedule below.' };

// ---------------------------------------------------------------- “haven't visited” schedule
const isoDay = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const dayName = (iso) => {
  const t = new Date(); const today = isoDay(t); const tm = new Date(t); tm.setDate(t.getDate() + 1);
  const nice = new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return iso === today ? `Today · ${nice}` : iso === isoDay(tm) ? `Tomorrow · ${nice}` : nice;
};
const hourText = (h) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'am' : 'pm'}`;
const AWAY_ST = { scheduled: ['neutral', 'Scheduled'], sending: ['info', 'Sending now'], sent_today: ['success', 'Sent today'] };

function AwaySchedule({ on }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const nav = useNavigate();
  const [all, setAll] = useState(false);
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/whatsapp/away-schedule`), [gymId, on]);
  const d = q.data;
  const groups = useMemo(() => {
    const m = new Map();
    for (const r of d?.rows || []) { if (!m.has(r.send_on)) m.set(r.send_on, []); m.get(r.send_on).push(r); }
    return [...m.entries()];
  }, [d]);
  const shown = all ? groups : groups.slice(0, 3);
  return <Panel title="“Haven’t visited” — who gets it and when" pad={0}>
    <div style={{ padding: '14px 20px', display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap', borderBottom: '1px solid var(--border-subtle)' }}>
      <span style={{ flex: '1 1 300px', ...caption }}>Sent 5 a day so your number isn’t flagged: the longest-away members first, at {d ? hourText(d.send_hour) : 'your send time'} each day. Each member gets it once per absence, and only again if they come back and then stop coming for 14 days. Members who never checked in, members on hold and plans ending within 7 days are skipped.</span>
    </div>
    {q.loading && !d ? <div style={{ padding: 20 }}><Loading /></div> : q.error ? <div style={{ padding: 20 }}><ErrorAlert error={q.error} onRetry={q.reload} /></div> : <div style={col(0)}>
      {!on ? <div style={{ padding: '12px 20px' }}><Alert tone="info">Switched off. Turn on “Haven’t visited in 14 days” above to start; this is who would get it.</Alert></div> : null}
      {d.paused_reason ? <div style={{ padding: '12px 20px' }}><Alert tone="warning">{d.paused_reason}</Alert></div> : null}
      {d.total || groups.length ? <div style={{ padding: '12px 20px', font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>
        <b>{d.total}</b> member{d.total === 1 ? '' : 's'} waiting · {d.per_day} a day · last batch {groups.length ? dayName(groups[groups.length - 1][0]).replace(/^Today · |^Tomorrow · /, '') : '—'}
      </div> : <div style={{ padding: '16px 20px', ...caption }}>Nobody to message right now. Everyone with an active plan came in during the last 14 days, or has already been messaged for this absence.</div>}
      {shown.map(([day, rows]) => <div key={day} style={{ borderTop: '1px solid var(--border-subtle)' }}>
        <div style={{ padding: '10px 20px', display: 'flex', justifyContent: 'space-between', gap: 8, background: 'var(--grey-50)', font: '600 13px/1.3 var(--font-sans)' }}>
          <span>{dayName(day)}{d ? ` · ${hourText(d.send_hour)}` : ''}</span><span style={{ color: 'var(--grey-600)', fontWeight: 500 }}>{rows.length} member{rows.length === 1 ? '' : 's'}</span>
        </div>
        {rows.map((r) => <button key={r.member_id} type="button" onClick={() => nav(`/admin/members/${r.member_id}`)} style={{ width: '100%', display: 'flex', gap: 12, alignItems: 'center', padding: '10px 20px', border: 0, borderTop: '1px solid var(--border-subtle)', background: 'none', textAlign: 'left', cursor: 'pointer', font: 'inherit' }}>
          <span style={{ flexShrink: 0, display: 'flex' }}><Avatar name={r.name} size={32} /></span>
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ font: '500 14px/1.3 var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
            <span style={caption}>Away {r.days_away} days · last came {new Date(`${r.last_visit}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
          </span>
          <span style={{ flexShrink: 0 }}><Badge size="sm" tone={AWAY_ST[r.status]?.[0]}>{AWAY_ST[r.status]?.[1] || r.status}</Badge></span>
        </button>)}
      </div>)}
      {groups.length > 3 ? <div style={{ padding: '10px 20px', borderTop: '1px solid var(--border-subtle)' }}><Button variant="ghost" size="sm" onClick={() => setAll(!all)}>{all ? 'Show fewer days' : `Show all ${groups.length} days`}</Button></div> : null}
    </div>}
  </Panel>;
}

function Automations({ data, reload, go }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const init = data.settings;
  const osInit = data.owner_summary || { daily: true, monthly: true };
  const [s, setS] = useState(() => ({ ...init, automations: { ...init.automations }, owner_daily_summary: osInit.daily, owner_monthly_summary: osInit.monthly }));
  const [consent, setConsent] = useState(data.consent_confirmed);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const tpl = Object.fromEntries(data.templates.map((t) => [t.key, t]));
  const ro = !data.can_manage;
  const dirty = JSON.stringify(s) !== JSON.stringify({ ...init, automations: { ...init.automations }, owner_daily_summary: osInit.daily, owner_monthly_summary: osInit.monthly }) || consent !== data.consent_confirmed;
  const flip = (list, n) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n]);
  const save = async () => {
    setBusy(true);
    try { await api.patch(`/v1/gyms/${gymId}/whatsapp/settings`, { send_hour: Number(s.send_hour), expiry_days_before: s.expiry_days_before, expired_days_after: s.expired_days_after, due_every_days: Number(s.due_every_days), automations: s.automations, consent_confirmed: consent, owner_daily_summary: s.owner_daily_summary, owner_monthly_summary: s.owner_monthly_summary }); notify({ title: 'Automation settings saved' }); reload(); } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  const sendTest = async () => {
    setTesting(true);
    try { const r = await api.post(`/v1/gyms/${gymId}/whatsapp/owner-summary/test`); notify({ title: 'Test summary queued', message: `Sending to ${r.to} on WhatsApp shortly` }); } catch (e) { notifyError(notify, e); } finally { setTesting(false); }
  };
  const chips = (list, all, key, fmt) => <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{all.map((n) => <FilterChip key={n} label={fmt(n)} active={list.includes(n)} onClick={() => !ro && setS({ ...s, [key]: flip(list, n) })} />)}</div>;
  return <div style={{ ...col(16), maxWidth: 820 }}>
    {!data.connected ? <Alert tone="info">Connect WhatsApp first. You can set these up now and they start once connected.</Alert> : null}
    <Panel title="Owner WhatsApp summaries" pad={0} action={!ro && data.connected && data.provider === 'web' ? <Button size="sm" variant="secondary" icon="send" loading={testing} onClick={sendTest}>Send test now</Button> : null}>
      <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <span style={caption}>
          {osInit.owner_phone
            ? <>Sent automatically with the <b>Dumbbel.fit</b> brand header to the gym owner (<b>{osInit.owner_phone}</b>).</>
            : 'Sent automatically with the Dumbbel.fit brand header to the gym owner’s mobile number.'}
        </span>
        <Badge size="sm" dot tone={data.connected ? 'success' : 'neutral'}>
          {data.connected ? 'Active' : 'Not connected'}
        </Badge>
      </div>
      <div style={{ padding: '4px 0' }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '14px 20px', flexWrap: 'wrap' }}>
          <span style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span style={{ font: '500 14px/1.3 var(--font-sans)' }}>Daily summary · 6:05 PM IST</span>
            <span style={caption}>Today’s collections, month-to-date revenue, check-ins, joins, renewals, dues & alerts</span>
          </span>
          <Switch checked={!!s.owner_daily_summary} disabled={ro} onChange={(v) => setS({ ...s, owner_daily_summary: v })} />
        </div>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '14px 20px', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
          <span style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span style={{ font: '500 14px/1.3 var(--font-sans)' }}>Monthly summary · 1st of month, 9:00 AM IST</span>
            <span style={caption}>Full previous month revenue vs prior month, payment split, growth, check-ins & gym score</span>
          </span>
          <Switch checked={!!s.owner_monthly_summary} disabled={ro} onChange={(v) => setS({ ...s, owner_monthly_summary: v })} />
        </div>
      </div>
    </Panel>
    <Panel title="Automatic messages" pad={0}>
      <div style={{ padding: '6px 0' }}>{Object.keys(AUTO_HINT).map((k, i) => { const t = tpl[k]; const st = TPL[t?.status] || TPL.draft; const on = !!s.automations[k]; return <div key={k} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '14px 20px', borderTop: i ? '1px solid var(--border-subtle)' : 'none', flexWrap: 'wrap' }}>
        <span style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', font: '500 14px/1.3 var(--font-sans)' }}>{t?.label || k}{t?.category === 'MARKETING' ? <Badge size="sm" tone="outline">Promotional</Badge> : null}</span>
          <span style={caption}>{AUTO_HINT[k]}</span>
          {on && t && data.provider !== 'web' && t.status !== 'approved' ? <span style={{ font: 'var(--type-caption)', color: 'var(--amber-700)' }}>Won’t send until its template is approved. <button type="button" onClick={() => go('templates')} style={{ border: 0, background: 'none', padding: 0, font: 'inherit', color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}>Open templates</button></span> : null}
        </span>
        <Badge size="sm" dot tone={st[0]}>{st[1]}</Badge>
        <Switch checked={on} disabled={ro} onChange={(v) => setS({ ...s, automations: { ...s.automations, [k]: v } })} />
      </div>; })}</div>
    </Panel>
    <AwaySchedule key={String(init.automations.away_nudge)} on={!!init.automations.away_nudge} />
    <Panel title="When to send"><div style={col(16)}>
      <div style={col(8)}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Remind before the membership ends</span>{chips(s.expiry_days_before, DAYS_BEFORE, 'expiry_days_before', (n) => (n === 0 ? 'On the day' : n === 1 ? '1 day before' : `${n} days before`))}</div>
      <div style={col(8)}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Follow up after it has ended</span>{chips(s.expired_days_after, DAYS_AFTER, 'expired_days_after', (n) => (n === 1 ? '1 day after' : `${n} days after`))}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,220px),1fr))', gap: 12 }}>
        <Select label="Time of day" value={String(s.send_hour)} disabled={ro} onChange={(v) => setS({ ...s, send_hour: Number(v) })} options={Array.from({ length: 16 }, (_, k) => k + 6).map((h) => ({ value: String(h), label: `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'am' : 'pm'}` }))} />
        <Select label="Pending-payment reminder" value={String(s.due_every_days)} disabled={ro} onChange={(v) => setS({ ...s, due_every_days: Number(v) })} options={[3, 7, 14, 30].map((n) => ({ value: String(n), label: `Every ${n} days` }))} />
      </div>
      <span style={caption}>A member never gets the same reminder twice, and members who renewed are left out.</span>
    </div></Panel>
    <Panel title="Consent"><div style={col(10)}>
      <Checkbox checked={consent} disabled={ro} onChange={setConsent} label={<span style={{ font: 'var(--type-body-s)' }}>My members agreed to receive updates from the gym on WhatsApp.</span>} />
      <span style={caption}>Needed for promotional messages and announcements. Members can reply STOP at any time; they’re then skipped automatically. You can also switch messages off for one member from their profile.</span>
    </div></Panel>
    {!ro ? <div><Button loading={busy} disabled={!dirty} onClick={save}>Save settings</Button></div> : <span style={caption}>Only the owner (or roles with settings access) can change these.</span>}
  </div>;
}

// ---------------------------------------------------------------- templates
function TemplateDrawer({ t, web, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const notify = useNotify();
  const [body, setBody] = useState(t.body);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const ref = useRef(null);
  const sample = { member_name: 'Meghana', gym_name: gym?.name || 'Your gym', membership_plan: 'Monthly', expiry_date: '30 Nov 2026', gym_phone: '+91 98765 43210', membership_amount: '₹1,500', amount: '₹1,500', payment_note: 'We received your payment of ₹1,500, thank you.', app_link: 'https://dumbbel.fit/member', announcement: 'The gym stays open till 11 pm this week' };
  const text = body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => sample[k] ?? m);
  const insert = (k) => { const el = ref.current?.querySelector('textarea'); const at = el ? el.selectionStart : body.length; setBody(body.slice(0, at) + `{{${k}}}` + body.slice(at)); };
  const save = async (submit) => {
    setBusy(submit ? 'submit' : 'save'); setErr(null);
    try {
      let r = body.trim() !== t.body ? await api.patch(`/v1/gyms/${gymId}/whatsapp/templates/${t.key}`, { body: body.trim() }) : t;
      if (submit && !web) r = await api.post(`/v1/gyms/${gymId}/whatsapp/templates/${t.key}/submit`);
      notify(submit && !web ? { title: 'Sent to WhatsApp for approval', message: 'Usually reviewed within a few minutes' } : { title: 'Message saved' });
      onDone(r);
    } catch (e) { setErr(e); } finally { setBusy(null); }
  };
  const changed = body.trim() !== t.body;
  return <Drawer title={t.label} subtitle={t.category === 'MARKETING' ? 'Promotional message' : 'Service message'} width={520} onClose={onClose}
    footer={web ? <><Button variant="secondary" onClick={onClose}>Close</Button><Button loading={busy === 'save'} disabled={!changed} onClick={() => save(false)}>Save</Button></> : <><Button variant="secondary" onClick={onClose}>Close</Button><Button variant="outline" loading={busy === 'save'} disabled={!changed} onClick={() => save(false)}>Save draft</Button><Button loading={busy === 'submit'} disabled={!changed && ['pending', 'approved'].includes(t.status)} onClick={() => save(true)}>{changed || !['pending', 'approved'].includes(t.status) ? 'Save & submit for approval' : 'Submitted'}</Button></>}>
    <div style={col(14)}>
      {err ? <Alert tone="danger">{err.message}</Alert> : null}
      {!web && t.status === 'approved' && changed ? <Alert tone="warning">Changing the wording needs a fresh approval. This message pauses until WhatsApp approves the new version.</Alert> : null}
      {t.status === 'rejected' ? <Alert tone="danger" title="WhatsApp rejected this version">{t.reject_reason || 'Reword it and submit again. Avoid ALL CAPS, offers that sound like ads, and vague text.'}</Alert> : null}
      <div ref={ref}><Textarea label="Message" rows={7} value={body} onChange={setBody} /></div>
      <div style={col(6)}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Insert a detail</span><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{VARS.filter(([k]) => k !== 'announcement' || t.key === 'announcement').map(([k, l]) => <FilterChip key={k} label={l} onClick={() => insert(k)} />)}</div></div>
      {t.button_text ? <span style={caption}>{web ? `Each member’s personal link is added at the end (“${t.button_text}: …”).` : `A “${t.button_text}” button with each member’s personal link is added automatically.`}</span> : null}
      <div style={col(6)}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Preview</span><MessagePreview text={text} button={t.button_text} /></div>
      <button type="button" onClick={() => setBody(t.default_body)} style={{ alignSelf: 'flex-start', border: 0, background: 'none', padding: 0, font: '500 13px/1 var(--font-sans)', textDecoration: 'underline', cursor: 'pointer', color: 'var(--grey-600)' }}>Use the standard wording</button>
    </div>
  </Drawer>;
}

function Templates({ data, reload }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(null);
  const drafts = data.templates.filter((t) => ['draft', 'rejected'].includes(t.status)).length;
  const pending = data.templates.some((t) => t.status === 'pending');
  const sync = async (quiet) => { if (!quiet) setBusy('sync'); try { await api.post(`/v1/gyms/${gymId}/whatsapp/templates/sync`); reload(); if (!quiet) notify({ title: 'Status updated' }); } catch (e) { if (!quiet) notifyError(notify, e); } finally { setBusy(null); } };
  useInterval(() => sync(true), 20000, data.connected && pending);
  const submitAll = async () => { setBusy('all'); try { const r = await api.post(`/v1/gyms/${gymId}/whatsapp/templates/submit-all`); const bad = Object.keys(r.errors || {}).length; notify(bad ? { tone: 'danger', title: `${bad} couldn’t be submitted`, message: Object.values(r.errors)[0] } : { title: 'Sent to WhatsApp for approval', message: 'Usually reviewed within a few minutes' }); reload(); } catch (e) { notifyError(notify, e); } finally { setBusy(null); } };
  return <div style={col(14)}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
      <span style={{ ...caption, maxWidth: 560 }}>{data.provider === 'web' ? 'These are the messages DUMBBEL.fit sends from your linked WhatsApp. Changes apply straight away.' : 'WhatsApp only lets a business start a conversation with a message format it has approved. Edit the wording, then submit it.'}</span>
      {data.connected && data.can_manage && data.provider !== 'web' ? <span style={{ display: 'flex', gap: 8 }}><Button variant="outline" icon="refresh-cw" loading={busy === 'sync'} onClick={() => sync(false)}>Refresh status</Button>{drafts ? <Button loading={busy === 'all'} onClick={submitAll}>Submit {drafts} for approval</Button> : null}</span> : null}
    </div>
    {!data.connected ? <Alert tone="info">Connect WhatsApp to start using these messages.</Alert> : null}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))', gap: 12 }}>
      {data.templates.map((t) => { const st = TPL[t.status] || TPL.draft; return <div key={t.key} style={{ background: '#fff', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-lg)', padding: 16, ...col(10) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}><span style={{ font: '600 15px/1.25 var(--font-sans)' }}>{t.label}</span><Badge size="sm" dot tone={st[0]}>{st[1]}</Badge></div>
        <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-700)', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{t.preview}</span>
        {t.status === 'rejected' && t.reject_reason ? <span style={{ font: 'var(--type-caption)', color: 'var(--red-600)' }}>{t.reject_reason}</span> : null}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 'auto' }}>
          {t.category === 'MARKETING' ? <Badge size="sm" tone="outline">Promotional</Badge> : <Badge size="sm" tone="outline">Service</Badge>}
          {t.button_text ? <Badge size="sm" tone="outline">Renewal link</Badge> : null}
          <span style={{ flex: 1 }} />
          {data.can_manage ? <Button size="sm" variant="secondary" onClick={() => setOpen(t)}>{t.status === 'approved' ? 'View / edit' : 'Edit'}</Button> : null}
        </div>
      </div>; })}
    </div>
    {open ? <TemplateDrawer t={open} web={data.provider === 'web'} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload(); }} /> : null}
  </div>;
}

// ---------------------------------------------------------------- history
function History({ data }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const mobile = useIsMobile();
  const [status, setStatus] = useState(null);
  const [event, setEvent] = useState('');
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 300);
  const [more, setMore] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState(null);
  const params = { status: status || undefined, event: event || undefined, q: dq || undefined, limit: 50 };
  const res = useApi(() => api.get(`/v1/gyms/${gymId}/whatsapp/messages`, params), [gymId, status, event, dq]);
  useEffect(() => { setMore([]); setCursor(null); }, [status, event, dq, res.data]);
  const d = res.data || {};
  const c = d.counts || {};
  const rows = [...items(d), ...more];
  const next = cursor ?? d.next_cursor;
  const loadMore = async () => { setLoadingMore(true); try { const r = await api.get(`/v1/gyms/${gymId}/whatsapp/messages`, { ...params, cursor: next }); setMore((m) => [...m, ...items(r)]); setCursor(r.next_cursor || ''); } catch (e) { notifyError(notify, e); } finally { setLoadingMore(false); } };
  const retry = async (m) => { try { await api.post(`/v1/gyms/${gymId}/whatsapp/messages/${m.id}/retry`); notify({ title: 'Trying again', message: m.member?.name }); setOpen(null); } catch (e) { notifyError(notify, e); } };
  const pending = rows.some((r) => ['queued', 'sending'].includes(r.status));
  useInterval(() => res.reload(true), 5000, pending);
  return <div style={col(14)}>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
      {[[null, 'All', c.all], ['pending', 'Pending', c.pending], ['sent', 'Sent', c.sent], ['delivered', 'Delivered', c.delivered], ['read', 'Read', c.read], ['failed', 'Failed', c.failed]].map(([k, l, n]) => <FilterChip key={l} label={l} count={n || undefined} active={status === k} onClick={() => setStatus(k)} />)}
      <span style={{ flex: 1 }} />
      <Select value={event} onChange={setEvent} placeholder="All message types" options={[{ value: '', label: 'All message types' }, ...(d.events || []).map((e) => ({ value: e.key, label: e.label }))]} style={{ minWidth: 200 }} />
      <SearchInput value={q} onChange={setQ} placeholder="Member or phone" style={{ width: mobile ? '100%' : 220 }} />
    </div>
    <ErrorAlert error={res.error} onRetry={res.reload} />
    {res.loading && !res.data ? <Boxed><Loading /></Boxed> : !rows.length ? <Boxed><EmptyState icon="message-circle" title="No messages here yet" description={data.connected ? 'Messages you send and automatic reminders appear here with their delivery status.' : 'Connect WhatsApp to start sending.'} /></Boxed> : <Boxed>
      {rows.map((m, i) => { const st = MSG[m.status] || MSG.queued; return <button key={m.id} type="button" onClick={() => setOpen(m)} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 16px', border: 0, borderTop: i ? '1px solid var(--border-subtle)' : 'none', background: '#fff', cursor: 'pointer', textAlign: 'left', flexWrap: mobile ? 'wrap' : 'nowrap' }}>
        <span style={{ flex: '0 0 200px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 14px/1.2 var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.member?.name || 'Member'}</span><span style={caption}>{m.phone.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2')}</span></span>
        <span style={{ flex: '1 1 240px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 13px/1.2 var(--font-sans)' }}>{m.event_label}{m.plan_name ? <span style={{ color: 'var(--grey-500)', fontWeight: 400 }}> · {m.plan_name}</span> : null}</span><span style={{ ...caption, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.status === 'failed' ? <span style={{ color: 'var(--red-600)' }}>{m.error}</span> : m.body}</span></span>
        <span style={{ ...caption, width: mobile ? 'auto' : 120, textAlign: mobile ? 'left' : 'right' }}>{when(m.sent_at || m.created_at)}</span>
        <span style={{ width: mobile ? 'auto' : 100, display: 'flex', justifyContent: 'flex-end', marginLeft: mobile ? 'auto' : 0 }}><Badge size="sm" dot tone={st[0]}>{st[1]}</Badge></span>
      </button>; })}
      {next ? <div style={{ padding: 12, borderTop: '1px solid var(--border-subtle)', display: 'grid', placeItems: 'center' }}><Button size="sm" variant="secondary" loading={loadingMore} onClick={loadMore}>Show more</Button></div> : null}
    </Boxed>}
    {open ? <Modal open onClose={() => setOpen(null)} title={open.member?.name || open.phone} description={`${open.event_label} · ${open.trigger === 'auto' ? 'sent automatically' : 'sent by staff'}`} width={500}
      footer={<>{open.status === 'failed' && data.can_send ? <Button variant="secondary" icon="rotate-cw" onClick={() => retry(open)}>Try again</Button> : null}<span style={{ flex: 1 }} /><Button onClick={() => setOpen(null)}>Close</Button></>}>
      <div style={col(12)}>
        <MessagePreview text={open.body} />
        {open.status === 'failed' ? <Alert tone="danger" title="Not delivered">{open.error}{open.error_code ? ` (code ${open.error_code})` : ''}</Alert> : null}
        <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', rowGap: 6, font: 'var(--type-body-s)' }}>
          {[['Status', (MSG[open.status] || MSG.queued)[1]], ['To', open.phone], ['Queued', when(open.created_at)], ['Sent', when(open.sent_at)], ['Delivered', when(open.delivered_at)], ['Read', when(open.read_at)], open.next_attempt_at && open.status === 'queued' && open.attempts ? ['Next try', when(open.next_attempt_at)] : null].filter(Boolean).flatMap(([k, v]) => [<span key={k} style={{ color: 'var(--grey-500)' }}>{k}</span>, <span key={k + 'v'}>{v}</span>])}
        </div>
      </div>
    </Modal> : null}
  </div>;
}

// ---------------------------------------------------------------- announcement
function Announce({ data, onClose }) {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const notify = useNotify();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const t = data.templates.find((x) => x.key === 'announcement');
  const preview = useMemo(() => (t ? t.body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => ({ member_name: 'Meghana', gym_name: gym?.name || 'Your gym', announcement: text.trim() || '…', gym_phone: gym?.phone || '+91 …' })[k] ?? m) : ''), [t, text, gym]);
  const why = !data.connected ? 'Connect WhatsApp first.' : data.provider !== 'web' && t?.status !== 'approved' ? 'The announcement template isn’t approved by WhatsApp yet.' : !data.consent_confirmed ? 'Confirm member consent under Automations first.' : null;
  const send = async () => { setBusy(true); try { setProgress(await api.post(`/v1/gyms/${gymId}/whatsapp/send`, { event: 'announcement', audience: 'active', announcement: text.trim() })); } catch (e) { notifyError(notify, e); } finally { setBusy(false); } };
  if (progress) return <SendProgress batchId={progress.batch_id} queued={progress.queued} skipped={progress.skipped} onClose={onClose} />;
  return <Modal open onClose={onClose} title="Send an announcement" description="Goes to every member with an active membership who hasn’t opted out." width={500}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon="send" loading={busy} disabled={!!why || text.trim().length < 5} onClick={send}>Send to active members</Button></>}>
    <div style={col(12)}>
      {why ? <Alert tone="warning">{why}</Alert> : null}
      <Textarea label="Announcement" rows={3} value={text} onChange={(v) => setText(v.replace(/\n/g, ' ').slice(0, 300))} placeholder="The gym is closed on Thursday for Diwali. Regular hours from Friday." />
      <span style={caption}>Keep it useful and occasional. WhatsApp lowers a number’s quality rating when members block or report messages.</span>
      {t ? <MessagePreview text={preview} /> : null}
    </div>
  </Modal>;
}

export default function WhatsApp() {
  const { api } = useAuth();
  const { gymId, can } = useDash();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || 'overview';
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/whatsapp`), [gymId]);
  const [announce, setAnnounce] = useState(false);
  const d = q.data && q.data.templates ? q.data : null;
  const go = (t, path) => (path ? nav(path) : setSp(t === 'overview' ? {} : { tab: t }, { replace: true }));
  if (!can('members.view')) return null;
  return <div data-screen-label="Dashboard / WhatsApp">
    <PageHeader title="WhatsApp" subtitle="Renewal reminders and updates from your gym’s own WhatsApp number" actions={d?.connected && d.can_send ? <Button variant="outline" icon="megaphone" onClick={() => setAnnounce(true)}>Announcement</Button> : null} />
    <Tabs value={tab} onChange={go} items={[{ id: 'overview', label: 'Overview' }, { id: 'reminders', label: 'Renewal reminders' }, { id: 'automations', label: 'Automations' }, { id: 'templates', label: 'Templates' }, { id: 'history', label: 'Message history' }]} style={{ marginBottom: 20 }} />
    <ErrorAlert error={q.error} onRetry={q.reload} />
    {!d ? (q.error ? null : <Loading />) : tab === 'reminders' ? <Reminders data={d} go={go} />
      : tab === 'automations' ? <Automations key={JSON.stringify(d.settings) + d.consent_confirmed} data={d} reload={() => q.reload(true)} go={go} />
        : tab === 'templates' ? <Templates data={d} reload={() => q.reload(true)} />
          : tab === 'history' ? <History data={d} />
            : <Overview data={d} reload={() => q.reload(true)} go={go} />}
    {announce && d ? <Announce data={d} onClose={() => setAnnounce(false)} /> : null}
  </div>;
}
