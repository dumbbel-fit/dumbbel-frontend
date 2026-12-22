// Personal renewal page opened from a WhatsApp reminder: https://dumbbel.fit/renew/<token>
// No login: the unguessable link is the key. Pick a plan → pay by UPI → enter the UTR → the gym verifies → renewed.
// The membership is only created after the gym confirms the payment on the backend.
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import DS from '../../ds';
import { publicClient } from '../../lib/api';
import { useApi, useInterval } from '../../lib/hooks';
import { ToastHost, useIsMobile } from '../admin/kit';
import { PayOptions } from '../member/MemberApp';

const { Button, Badge, Icon, Spinner, Alert, Input, Wordmark, Avatar } = DS;
const inr = (p) => '₹' + Math.round((Number(p) || 0) / 100).toLocaleString('en-IN');
const d = (s) => new Date(s + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const ph = (p) => { const x = String(p || '').replace(/\D/g, '').slice(-10); return x.length === 10 ? `+91 ${x.slice(0, 5)} ${x.slice(5)}` : p; };
const card = { background: '#fff', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-lg)', padding: 18 };

function Shell({ children, gym }) {
  return <div style={{ minHeight: '100dvh', background: 'var(--grey-25)' }}>
    <header style={{ background: '#fff', borderBottom: '1px solid var(--border-subtle)' }}><div style={{ maxWidth: 560, margin: '0 auto', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
      {gym ? <><Avatar name={gym.name} src={gym.logo_url} size={36} square /><span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}><b style={{ font: '600 15px/1.2 var(--font-sans)' }}>{gym.name}</b><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{[gym.area, gym.city].filter(Boolean).join(', ')}</span></span></> : <Wordmark size={16} />}
    </div></header>
    <main style={{ maxWidth: 560, margin: '0 auto', padding: '20px 16px 48px', display: 'flex', flexDirection: 'column', gap: 16 }}>{children}</main>
    <footer style={{ maxWidth: 560, margin: '0 auto', padding: '0 16px 32px', font: 'var(--type-caption)', color: 'var(--grey-400)', display: 'flex', alignItems: 'center', gap: 6 }}>Secure renewal by <Wordmark size={12} /></footer>
  </div>;
}

function Page() {
  const { token } = useParams();
  const mobile = useIsMobile();
  const q = useApi(() => publicClient.get(`/v1/renew/${encodeURIComponent(token)}`), [token]);
  const [plan, setPlan] = useState(null);
  const [req, setReq] = useState(null);
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const [stopped, setStopped] = useState(false);
  const v = q.data;
  useEffect(() => { if (v?.request && !req) setReq(v.request); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const waiting = req?.status === 'claimed';
  useInterval(() => q.reload(true).then((x) => { if (x?.request) setReq(x.request); }), 8000, waiting && !v?.renewed);
  if (q.loading && !v) return <Shell><div style={{ padding: 80, display: 'grid', placeItems: 'center' }}><Spinner /></div></Shell>;
  if (q.error) return <Shell><div style={{ ...card, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', padding: 32 }}><Icon name="link-2-off" size={30} color="var(--grey-400)" /><b style={{ font: '600 18px/1.3 var(--font-sans)' }}>{q.error.code === 'LINK_EXPIRED' ? 'This link has expired' : 'This link isn’t valid'}</b><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{q.error.message}</span></div></Shell>;
  const start = async (p) => {
    setPlan(p); setErr(null); setBusy('start');
    try { const r = await publicClient.post(`/v1/renew/${encodeURIComponent(token)}/start`, { plan_id: p.id }); if (r.mode === 'credit') q.reload(true); else setReq(r.request); } catch (e) { setErr(e); } finally { setBusy(null); }
  };
  const claim = async () => {
    setErr(null); setBusy('claim');
    try { const r = await publicClient.post(`/v1/renew/${encodeURIComponent(token)}/claim`, { utr: utr.replace(/\D/g, '') }); setReq(r.request); } catch (e) { setErr(e); } finally { setBusy(null); }
  };
  const stop = async () => { try { await publicClient.post(`/v1/renew/${encodeURIComponent(token)}/stop`); setStopped(true); } catch (e) { setErr(e); } };
  const cur = v.current;
  if (v.renewed) return <Shell gym={v.gym}><div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', textAlign: 'center', padding: 28 }}>
    <span style={{ width: 60, height: 60, borderRadius: '50%', background: 'var(--green-600)', display: 'grid', placeItems: 'center' }}><Icon name="check" size={30} color="#fff" /></span>
    <b style={{ font: '600 22px/1.25 var(--font-display)' }}>You’re renewed, {v.member.first_name}</b>
    <span style={{ font: 'var(--type-body)', color: 'var(--grey-600)' }}>{v.renewed.plan_name} · {d(v.renewed.start_date)} – {d(v.renewed.end_date)}</span>
    <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>Your receipt is in the DUMBBEL app. See you at the gym.</span>
  </div></Shell>;
  return <Shell gym={v.gym}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <h1 style={{ margin: 0, font: '600 26px/1.15 var(--font-display)', letterSpacing: '-0.015em' }}>Hi {v.member.first_name}, renew your membership</h1>
      {cur ? <span style={{ font: 'var(--type-body)', color: cur.days_left < 0 ? 'var(--red-600)' : 'var(--grey-600)' }}>Your {cur.plan_name} {cur.days_left < 0 ? `ended on ${d(cur.end_date)}` : cur.days_left === 0 ? 'ends today' : `ends on ${d(cur.end_date)}`}.</span> : null}
    </div>
    {err ? <Alert tone="danger">{err.message}</Alert> : null}
    {waiting ? <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Spinner size={16} /><b style={{ font: '600 16px/1.3 var(--font-sans)' }}>Payment submitted — the gym is checking it</b></span>
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{inr(req.amount_paise)}{req.plan_name ? ` for ${req.plan_name}` : ''} · UTR {req.utr}. This page updates on its own once {v.gym.name} confirms it, usually within a few hours.</span>
    </div> : req && ['pending', 'expired', 'rejected'].includes(req.status) ? <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}><b style={{ font: '600 17px/1.3 var(--font-sans)' }}>Pay {inr(req.amount_paise)}</b>{req.plan_name ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{req.plan_name}</span> : null}</div>
      {req.status === 'rejected' ? <Alert tone="danger" title="The gym couldn’t find your last payment">{req.reject_reason || 'Check the UTR and try again, or call the gym.'}</Alert> : null}
      <PayOptions req={req} links={req.app_links} mobile={mobile} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
        <b style={{ font: '600 14px/1.3 var(--font-sans)' }}>Paid? Enter the 12-digit UTR</b>
        <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Find it in your UPI app under the payment details (also called UPI Ref No. or Transaction ID).</span>
        <Input value={utr} onChange={(x) => setUtr(x.replace(/\D/g, '').slice(0, 12))} inputMode="numeric" placeholder="123456789012" size="lg" />
        <Button size="lg" shape="pill" fullWidth loading={busy === 'claim'} disabled={utr.length !== 12} onClick={claim}>I’ve paid</Button>
        <button type="button" onClick={() => { setReq(null); setPlan(null); }} style={{ alignSelf: 'center', border: 0, background: 'none', font: '500 13px/1 var(--font-sans)', color: 'var(--grey-600)', textDecoration: 'underline', cursor: 'pointer', padding: 6 }}>Choose a different plan</button>
      </div>
    </div> : <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span style={{ font: '600 15px/1.3 var(--font-sans)' }}>Choose a plan</span>
      {!v.plans.length ? <Alert tone="info">No plans are available online right now. Please call the gym{v.gym.phone ? ` on ${ph(v.gym.phone)}` : ''}.</Alert> : v.plans.map((p) => { const off = p.price_paise < p.list_price_paise; return <button key={p.id} type="button" disabled={busy === 'start' || (!v.upi_enabled && p.to_pay_paise > 0)} onClick={() => start(p)} style={{ ...card, display: 'flex', gap: 12, alignItems: 'center', cursor: 'pointer', textAlign: 'left', borderColor: plan?.id === p.id ? 'var(--grey-900)' : 'var(--border-default)' }}>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}><b style={{ font: '600 16px/1.25 var(--font-sans)' }}>{p.name}</b><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{d(p.start_date)} – {d(p.end_date)}{p.price?.joining_fee_paise ? ` · includes ${inr(p.price.joining_fee_paise)} joining fee` : ''}{p.price?.gst_paise && p.price?.gst_mode === 'exclusive' ? ' · incl. GST' : ''}</span></span>
        <span style={{ textAlign: 'right', flex: 'none' }}>{off ? <s style={{ display: 'block', font: 'var(--type-caption)', color: 'var(--grey-400)' }}>{inr(p.list_price_paise)}</s> : null}<b style={{ font: '600 18px/1.2 var(--font-sans)' }}>{inr(p.to_pay_paise)}</b>{v.credit_paise && p.to_pay_paise < p.price_paise ? <span style={{ display: 'block', font: 'var(--type-caption)', color: 'var(--green-700)' }}>after {inr(Math.min(v.credit_paise, p.price_paise))} credit</span> : null}</span>
        {busy === 'start' && plan?.id === p.id ? <Spinner size={16} /> : <Icon name="chevron-right" size={18} color="var(--grey-400)" />}
      </button>; })}
      {!v.upi_enabled ? <Alert tone="info">Online payment isn’t set up at this gym yet. Pay at the front desk{v.gym.phone ? ` or call ${ph(v.gym.phone)}` : ''}.</Alert> : null}
    </div>}
    <div style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', display: 'flex', flexDirection: 'column', gap: 6 }}>
      {v.gym.phone ? <span>Questions? Call {v.gym.name} on <a href={`tel:${v.gym.phone}`} style={{ color: 'var(--grey-800)' }}>{ph(v.gym.phone)}</a>.</span> : null}
      {stopped ? <span>You won’t get WhatsApp messages from {v.gym.name} any more.</span> : <button type="button" onClick={stop} style={{ alignSelf: 'flex-start', border: 0, background: 'none', padding: 0, font: 'inherit', color: 'var(--grey-500)', textDecoration: 'underline', cursor: 'pointer' }}>Stop WhatsApp messages from this gym</button>}
    </div>
    <Badge tone="outline" style={{ alignSelf: 'flex-start' }}>This link is personal to you · don’t forward it</Badge>
  </Shell>;
}

export default function Renew() { return <ToastHost><Page /></ToastHost>; }
