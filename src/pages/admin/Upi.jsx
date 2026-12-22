// UPI payments (API v1.1): verify queue, collect-at-desk QR, and UPI ID settings.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi, useInterval } from '../../lib/hooks';
import { ago, toPaise } from '../../lib/format';
import { useDash } from './AdminApp';
import { Boxed, ErrorAlert, inr, Loading, notifyError, PageHeader, Panel, useIsMobile, useNotify } from './kit';

const { Button, Badge, DataTable, Tabs, Modal, Input, Textarea, Alert, Avatar, EmptyState, Switch, IconButton, Menu, Spinner, Icon } = DS;
const ST = { pending: ['neutral', 'Waiting for payment'], claimed: ['warning', 'To verify'], verified: ['success', 'Verified'], rejected: ['danger', 'Rejected'], expired: ['neutral', 'Expired'], cancelled: ['neutral', 'Cancelled'] };
const memberName = (r) => r.member?.name || r.member_name || 'Member';

function useCountdown(iso) {
  const [now, setNow] = useState(Date.now());
  useInterval(() => setNow(Date.now()), 1000, !!iso);
  if (!iso) return null;
  const s = Math.max(0, Math.round((new Date(iso) - now) / 1000));
  return { s, label: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
}

// ---------------------------------------------------------------- Verify / reject
export function VerifyModal({ req, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const [utr, setUtr] = useState(req.utr || '');
  const [reason, setReason] = useState('');
  const [mode, setMode] = useState('verify');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const go = async () => {
    setBusy(true); setErr(null);
    try {
      if (mode === 'verify') { const r = await api.post(`/v1/gyms/${gymId}/upi-requests/${req.id}/verify`, { utr: utr || null }); notify({ title: 'Payment verified', message: `${inr(req.amount_paise)} · ${memberName(req)}${r.receipt_no ? ' · receipt ' + r.receipt_no : ''}` }); }
      else { await api.post(`/v1/gyms/${gymId}/upi-requests/${req.id}/reject`, { reason }); notify({ tone: 'info', title: 'Payment rejected', message: memberName(req) }); }
      onDone();
    } catch (e) { setErr(e.code === 'DUPLICATE_REFERENCE' ? { message: 'This UTR was already used for another payment.' } : e); } finally { setBusy(false); }
  };
  return <Modal title={mode === 'verify' ? 'Verify UPI payment' : 'Reject UPI payment'} description={`${memberName(req)} · ${inr(req.amount_paise)} to ${req.vpa}`} onClose={onClose}
    footer={<><Button variant="ghost" onClick={() => setMode(mode === 'verify' ? 'reject' : 'verify')}>{mode === 'verify' ? 'Reject instead' : 'Verify instead'}</Button><span style={{ flex: 1 }} /><Button variant="secondary" onClick={onClose}>Cancel</Button>
      {mode === 'verify' ? <Button icon="badge-check" loading={busy} onClick={go}>Verify & record</Button> : <Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={go}>Reject</Button>}</>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {err ? <Alert tone="danger">{err.message}</Alert> : null}
      {mode === 'verify' ? <>
        <Alert tone="warning" title="Check your bank first">Check that {inr(req.amount_paise)} from {memberName(req)}{req.utr ? <> with UTR <b style={{ fontFamily: 'var(--font-mono)' }}>{req.utr}</b></> : ''} reached your bank before verifying. A UTR or screenshot is not proof.</Alert>
        <Input label="UTR (optional)" value={utr} onChange={(v) => setUtr(v.replace(/\D/g, '').slice(0, 12))} inputMode="numeric" hint="12-digit UTR from your bank / UPI app — recommended, it blocks the same payment being recorded twice" />
        <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{req.purpose === 'renewal' ? `Verifying starts their new ${req.plan_name || ''} membership, records the payment and issues a receipt.` : 'Verifying records the payment against what’s due and issues a receipt. Anything extra becomes credit and is used automatically for the next renewal.'}</span>
      </> : <Textarea label="Reason" rows={3} value={reason} onChange={setReason} placeholder="No credit found for this UTR" />}
    </div>
  </Modal>;
}

export function UpiQueue() {
  const { api } = useAuth();
  const { gymId, can, bump } = useDash();
  const nav = useNavigate();
  const { gym } = useDash();
  const notify = useNotify();
  const [tab, setTab] = useState('to_check');
  const [sel, setSel] = useState(null);
  const [undo, setUndo] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/upi-requests`, tab === 'to_check' ? { to_check: true, limit: 100 } : { status: tab === 'all' ? undefined : tab, limit: 100 }), [gymId, tab]);
  useInterval(() => q.reload(true), 15000);
  const counts = q.data?.counts || {};
  const rows = items(q.data);
  const act = can('payments.record');
  const auto = q.data?.auto_confirm ?? true;
  const [autoLocal, setAutoLocal] = useState(null);
  const autoOn = autoLocal ?? auto;
  const setAuto = async (v) => { setAutoLocal(v); try { await api.patch(`/v1/gyms/${gymId}`, { settings: { upi_auto_confirm: v } }); notify({ title: v ? 'Member UTR confirms the payment' : 'You verify every UPI payment' }); q.reload(true); } catch (e) { setAutoLocal(null); notifyError(notify, e); } };
  const received = async (r) => { setBusyId(r.id); try { await api.post(`/v1/gyms/${gymId}/upi-requests/${r.id}/received`); notify({ title: 'Marked as received', message: `${inr(r.amount_paise)} · ${memberName(r)}` }); q.reload(true); bump(); } catch (e) { notifyError(notify, e); } finally { setBusyId(null); } };
  const mobile = useIsMobile();
  return <div data-screen-label="Dashboard / UPI">
    <PageHeader title="UPI payments" subtitle={autoOn ? 'Members pay your UPI ID directly (0% fees) and enter the UTR; that confirms it at once. Check your bank when you can and mark anything that never arrived.' : 'Members pay your UPI ID directly (0% fees). Verify each one against your bank before it’s recorded.'}
      actions={can('settings.manage') ? <Button variant="outline" icon="settings" onClick={() => nav('/admin/profile?tab=upi')}>UPI IDs</Button> : null} />
    {can('settings.manage') ? <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '12px 16px', marginBottom: 16, borderRadius: 'var(--box-r, 14px)', background: 'var(--card-bg, #fff)', border: '1px solid var(--glass-edge, var(--border-default))' }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}><b style={{ font: '600 14px/1.3 var(--font-sans)' }}>Confirm automatically when the member enters the UTR</b>
        <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{autoOn ? 'On: their plan renews straight away. Each one appears under “Check bank” until you mark it received.' : 'Off: payments wait in “To verify” until you check your bank.'}</span></span>
      <Switch checked={autoOn} onChange={setAuto} />
    </div> : null}
    <Tabs value={tab} onChange={setTab} items={[['to_check', 'Check bank'], ['claimed', 'To verify'], ['pending', 'Waiting'], ['verified', 'Verified'], ['rejected', 'Rejected'], ['expired', 'Expired'], ['all', 'All']].map(([id, label]) => ({ id, label, count: counts[id] }))} style={{ marginBottom: 16 }} />
    <ErrorAlert error={q.error} onRetry={q.reload} />
    {q.loading && !q.data ? <Boxed><Loading /></Boxed> : !rows.length ? <Boxed><EmptyState icon="smartphone-nfc" title={tab === 'to_check' ? 'Nothing to check' : tab === 'claimed' ? 'Nothing to verify' : 'No UPI requests here'} description="Members pay from the app (“Pay dues by UPI”), or you show a UPI QR at the desk from a member’s profile." /></Boxed> :
      <div style={{ overflowX: 'auto' }}><DataTable rows={rows} onRowClick={(r) => (['claimed', 'pending', 'expired'].includes(r.status) && act ? setSel(r) : r.member?.id && nav(`/admin/members/${r.member.id}`))} columns={[
        { key: 'm', label: 'Member', render: (r) => <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar name={memberName(r)} size={28} /><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontWeight: 500 }}>{memberName(r)}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{r.created_via === 'member' || r.created_via === 'app' ? 'From member app' : 'At the desk'}</span></span></span> },
        { key: 'for', label: 'For', render: (r) => (r.purpose === 'renewal' ? <Badge size="sm" tone="info">Renewal · {r.plan_name}</Badge> : <span style={{ color: 'var(--grey-500)', font: 'var(--type-body-s)' }}>Dues</span>) },
        { key: 'amt', label: 'Amount', align: 'right', render: (r) => <b>{inr(r.amount_paise)}</b> },
        { key: 'utr', label: 'UTR', render: (r) => (r.utr ? <span style={{ font: 'var(--type-mono)', fontSize: 12 }}>{r.utr}</span> : <span style={{ color: 'var(--grey-300)' }}>—</span>) },
                { key: 'when', label: 'When', muted: true, render: (r) => ago(r.claimed_at || r.decided_at || r.created_at) },
        { key: 'st', label: 'Status', render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><Badge size="sm" dot tone={r.to_check ? 'warning' : (ST[r.status] || ST.pending)[0]}>{r.to_check ? 'Check bank' : r.auto_confirmed && r.status === 'verified' ? 'Member confirmed' : (ST[r.status] || [0, r.status])[1]}</Badge>{r.reject_reason ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{r.reject_reason}</span> : r.receipt_no ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Receipt {r.receipt_no}</span> : null}</span> },
        { key: 'x', label: '', align: 'right', render: (r) => (act && r.to_check ? <span style={{ display: 'inline-flex', gap: 6 }} onClick={(e) => e.stopPropagation()}><Button size="sm" icon="check" loading={busyId === r.id} onClick={() => received(r)}>Received</Button><Button size="sm" variant="danger-ghost" onClick={() => setUndo(r)}>Not received</Button></span> : act && r.status === 'claimed' ? <Button size="sm" onClick={(e) => { e.stopPropagation(); setSel(r); }}>Verify</Button> : act && ['pending', 'expired'].includes(r.status) ? <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setSel(r); }}>Payment received</Button> : null) },
      ]} /></div>}
    {sel ? <VerifyModal req={sel} onClose={() => setSel(null)} onDone={() => { setSel(null); q.reload(true); bump(); }} /> : null}
    {undo ? <NotReceivedModal req={undo} onClose={() => setUndo(null)} onDone={() => { setUndo(null); q.reload(true); bump(); }} /> : null}
  </div>;
}

/** The money never reached the bank: void the payment and take back the renewal it made. */
function NotReceivedModal({ req, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const [reason, setReason] = useState('The money didn’t reach our bank account.');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await api.post(`/v1/gyms/${gymId}/upi-requests/${req.id}/not-received`, { reason }); notify({ tone: 'info', title: 'Payment undone', message: `${memberName(req)} · ${inr(req.amount_paise)}` }); onDone(); }
    catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  return <Modal title="Money not received?" description={`${memberName(req)} · ${inr(req.amount_paise)} · UTR ${req.utr}`} onClose={onClose}
    footer={<><Button variant="secondary" onClick={onClose}>Keep it</Button><Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={go}>Undo payment</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Alert tone="warning">Search your bank app for UTR <b style={{ fontFamily: 'var(--font-mono)' }}>{req.utr}</b> first. Undoing voids the payment{req.purpose === 'renewal' ? ` and cancels the ${req.plan_name || 'plan'} it renewed` : ''}, and tells the member.</Alert>
      <Textarea label="Reason (the member sees this)" rows={2} value={reason} onChange={setReason} />
    </div>
  </Modal>;
}

// ---------------------------------------------------------------- Collect at the desk
export function UpiCollectModal({ member, amountPaise, membershipId, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const plansQ = useApi(() => api.get(`/v1/gyms/${gymId}/plans`), [gymId]);
  const [planId, setPlanId] = useState('');
  const [amt, setAmt] = useState(amountPaise ? String(amountPaise / 100) : '');
  const [req, setReq] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [verify, setVerify] = useState(false);
  const cd = useCountdown(req?.status === 'pending' ? req.expires_at : null);
  const create = async () => {
    setBusy(true); setErr(null);
    try { setReq(await api.post(`/v1/gyms/${gymId}/upi-requests`, { member_id: member.id, membership_id: planId ? null : membershipId || null, plan_id: planId || null, amount_paise: amt ? toPaise(amt) : null, expires_in_min: 15 })); } catch (e) { setErr(e.code === 'UPI_NOT_CONFIGURED' || /upi/i.test(e.code || '') ? { message: e.message + ' Add a UPI ID under Gym Profile → UPI.' } : e); } finally { setBusy(false); }
  };
  useInterval(async () => { try { const r = await api.get(`/v1/gyms/${gymId}/upi-requests/${req.id}`); setReq(r); if (r.status === 'verified') notify({ title: 'Payment verified', message: `${inr(r.amount_paise)} · ${member.name}` }); } catch { /* */ } }, 5000, !!req && ['pending', 'claimed'].includes(req.status));
  const cancel = async () => { try { await api.post(`/v1/gyms/${gymId}/upi-requests/${req.id}/cancel`); } catch { /* */ } onClose(); };
  return <Modal title="Collect by UPI" description={`${member.name} scans this with any UPI app. Money goes straight to your UPI ID.`} width={440} onClose={onClose}
    footer={!req ? <><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon="qr-code" loading={busy} disabled={amt !== '' && !(Number(amt) > 0)} onClick={create}>Show QR</Button></>
      : req.status === 'verified' ? <Button onClick={onDone}>Done</Button>
        : <><Button variant="ghost" onClick={cancel}>Cancel request</Button><span style={{ flex: 1 }} /><Button variant="secondary" onClick={onClose}>Close</Button>{['claimed', 'pending', 'expired'].includes(req.status) ? <Button icon="badge-check" onClick={() => setVerify(true)}>{req.status === 'claimed' ? 'Verify' : 'Payment received'}</Button> : null}</>}>
    {err ? <Alert tone="danger" style={{ marginBottom: 14 }}>{err.message}</Alert> : null}
    {!req ? <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 6, font: '500 13px/1 var(--font-sans)' }}>Collecting for
        <select value={planId} onChange={(e) => { setPlanId(e.target.value); setAmt(''); }} style={{ height: 40, borderRadius: 'var(--ctl-r, 10px)', border: '1px solid var(--border-default)', padding: '0 10px', font: 'var(--type-body)' }}>
          <option value="">Dues / any amount</option>
          {items(plansQ.data).filter((p) => p.active !== false).map((p) => <option key={p.id} value={p.id}>Renew: {p.name} · {inr(p.effective_price_paise ?? p.price_paise)}</option>)}
        </select></label>
      <Input label="Amount" icon="indian-rupee" value={amt} onChange={(v) => setAmt(v.replace(/[^\d.]/g, ''))} inputMode="decimal" hint={planId ? 'Leave empty to charge the plan price (minus any credit). The new membership starts when you confirm the payment.' : 'Leave empty to collect the full amount due'} autoFocus />
    </div>
      : req.status === 'verified' ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '12px 0', textAlign: 'center' }}><span style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--green-600)', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="check" size={26} /></span><span style={{ font: 'var(--type-h2)' }}>{inr(req.amount_paise)} received</span><span style={{ color: 'var(--grey-500)' }}>Receipt {req.receipt_no}</span></div>
        : <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
          <span style={{ font: 'var(--type-metric)', letterSpacing: 'var(--tracking-metric)' }}>{inr(req.amount_paise)}</span>
          <div style={{ padding: 16, background: '#fff', border: '1px solid var(--border-default)', borderRadius: 'var(--box-r, 20px)', opacity: req.status === 'pending' ? 1 : 0.35 }}>{req.upi_uri ? <QRCodeSVG value={req.upi_uri} size={220} level="M" /> : <Spinner />}</div>
          <span style={{ font: '500 14px/1.3 var(--font-sans)' }}>{req.payee_name}<br /><span style={{ font: 'var(--type-mono)', fontSize: 12, color: 'var(--grey-500)' }}>{req.vpa}</span></span>
          {req.status === 'pending' ? <Badge tone={cd && cd.s < 60 ? 'warning' : 'neutral'} dot>{cd ? `Expires in ${cd.label}` : 'Waiting for payment'}</Badge> : null}
          {req.status === 'pending' ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>When the money shows in your bank / UPI app, tap <b>Payment received</b>.</span> : null}
          {req.status === 'claimed' ? <Alert tone="warning" title="Member says they’ve paid">UTR {req.utr}. Check your bank, then verify.</Alert> : null}
          {['expired', 'cancelled', 'rejected'].includes(req.status) ? <Alert tone="info">This request is {req.status}. Close and create a new one.</Alert> : null}
          <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Ref {req.ref} · the member can also enter their UTR in the app.</span>
        </div>}
    {verify ? <VerifyModal req={req} onClose={() => setVerify(false)} onDone={() => { setVerify(false); onDone(); }} /> : null}
  </Modal>;
}

// ---------------------------------------------------------------- UPI IDs (settings)
export function UpiAccounts() {
  const { api } = useAuth();
  const { gymId, can } = useDash();
  const notify = useNotify();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/upi-accounts`, { include_inactive: true }), [gymId]);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const edit = can('settings.manage');
  const run = async (fn, msg) => { try { await fn(); notify(msg); q.reload(true); } catch (e) { notifyError(notify, e); } };
  const save = async () => {
    setBusy(true);
    try { await api.post(`/v1/gyms/${gymId}/upi-accounts`, { vpa: f.vpa.trim(), payee_name: f.payee_name.trim(), label: f.label || null, account_type: f.account_type, is_default: !!f.is_default || !items(q.data).length }); notify({ title: 'UPI ID added', message: f.vpa }); setF(null); q.reload(true); } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  const rows = items(q.data);
  const vpaOk = /^[\w.\-]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/.test(f?.vpa || '');
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 760 }}>
    <Alert tone="info" title="Business vs personal UPI ID">Members get GPay / PhonePe / Paytm buttons with either. Some apps refuse one-tap payments to a <b>personal</b> UPI ID; then the member scans the QR instead. A <b>business</b> UPI ID (PhonePe Business, Paytm for Business, BharatPe…) always works with one tap.</Alert>
    <ErrorAlert error={q.error} onRetry={q.reload} />
    <Panel title="UPI IDs" pad={0} action={edit ? <Button size="sm" icon="plus" onClick={() => setF({ vpa: '', payee_name: '', label: '', is_default: false, account_type: 'personal' })}>Add UPI ID</Button> : null}>
      <div style={{ padding: '6px 0' }}>{q.loading && !q.data ? <Loading /> : rows.length ? rows.map((a, i) => <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px', borderTop: i ? '1px solid var(--border-subtle)' : 'none', opacity: a.active ? 1 : 0.5 }}>
        <Icon name="wallet" size={18} />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 14px/1.2 var(--font-sans)' }}>{a.payee_name}{a.label ? <span style={{ color: 'var(--grey-500)', fontWeight: 400 }}> · {a.label}</span> : null}</span><span style={{ font: 'var(--type-mono)', fontSize: 12, color: 'var(--grey-500)' }}>{a.vpa}</span></span>
        <Badge size="sm" tone={a.account_type === 'merchant' ? 'success' : 'neutral'}>{a.account_type === 'merchant' ? 'Business' : 'Personal'}</Badge>{a.is_default ? <Badge size="sm" tone="inverse">Default</Badge> : null}{!a.active ? <Badge size="sm">Inactive</Badge> : null}
        {edit ? <Menu align="right" trigger={<IconButton icon="ellipsis" size="sm" label="UPI actions" />} items={[
          { label: a.account_type === 'merchant' ? 'Mark as personal UPI ID' : 'Mark as business UPI ID', icon: 'briefcase', onClick: () => run(() => api.patch(`/v1/gyms/${gymId}/upi-accounts/${a.id}`, { account_type: a.account_type === 'merchant' ? 'personal' : 'merchant' }), { title: 'UPI ID type updated' }) },
          !a.is_default && a.active ? { label: 'Make default', icon: 'check', onClick: () => run(() => api.patch(`/v1/gyms/${gymId}/upi-accounts/${a.id}`, { is_default: true }), { title: 'Default UPI ID updated' }) } : null,
          { label: a.active ? 'Deactivate' : 'Activate', icon: a.active ? 'eye-off' : 'eye', onClick: () => run(() => api.patch(`/v1/gyms/${gymId}/upi-accounts/${a.id}`, { active: !a.active }), { title: a.active ? 'UPI ID deactivated' : 'UPI ID activated' }) },
          { divider: true },
          { label: 'Delete', icon: 'trash-2', danger: true, onClick: () => run(() => api.del(`/v1/gyms/${gymId}/upi-accounts/${a.id}`), { title: 'UPI ID deleted' }) },
        ].filter(Boolean)} /> : null}
      </div>) : <EmptyState compact icon="wallet" title="No UPI ID yet" description="Add one so members can pay dues by UPI and you can show a QR at the desk." />}</div>
    </Panel>
    {f ? <Modal title="Add UPI ID" onClose={() => setF(null)} footer={<><Button variant="secondary" onClick={() => setF(null)}>Cancel</Button><Button loading={busy} disabled={!vpaOk || !f.payee_name.trim()} onClick={save}>Add UPI ID</Button></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Input label="UPI ID (VPA)" value={f.vpa} onChange={(v) => setF({ ...f, vpa: v.trim() })} placeholder="ironrepublic@ybl" error={f.vpa && !vpaOk ? 'Looks like name@bank' : undefined} autoFocus />
        <Input label="Payee name" value={f.payee_name} onChange={(v) => setF({ ...f, payee_name: v })} placeholder="Iron Republic Fitness" hint="Shown in the member’s UPI app" />
        <Input label="Label" value={f.label} onChange={(v) => setF({ ...f, label: v })} placeholder="Optional · e.g. PhonePe Business" />
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, font: '500 13px/1 var(--font-sans)' }}>Type of UPI ID
          <select value={f.account_type} onChange={(e) => setF({ ...f, account_type: e.target.value })} style={{ height: 40, borderRadius: 'var(--ctl-r, 10px)', border: '1px solid var(--border-default)', padding: '0 10px', font: 'var(--type-body)' }}>
            <option value="personal">Personal (e.g. 98xxxxxx@ybl, name@okaxis)</option>
            <option value="merchant">Business / merchant (PhonePe Business, Paytm for Business, BharatPe…)</option>
          </select>
          <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', fontWeight: 400 }}>{f.account_type === 'merchant' ? 'One-tap GPay / PhonePe / Paytm always works.' : 'One-tap buttons are shown; if an app refuses, members scan the QR (UPI apps sometimes block one-tap links to personal IDs).'}</span>
        </label>
        <Switch checked={f.is_default} onChange={(v) => setF({ ...f, is_default: v })} label="Make this the default" />
      </div>
    </Modal> : null}
  </div>;
}

