// Gym deletion requests (only owners can ask) and the archive of deleted gyms.
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { fmtDateTime, phoneStr } from '../../lib/format';
import { Header, Panel, inr, n, cap } from './kit';

const { Button, Badge, Tabs, Modal, Input, Textarea, Alert, EmptyState, Icon } = DS;
const TONE = { pending: 'warning', completed: 'success', rejected: 'danger', cancelled: 'neutral' };
const LABEL = { pending: 'Waiting', completed: 'Deleted', rejected: 'Turned down', cancelled: 'Withdrawn' };
const TABLE = {
  gyms: 'Gym profile', gym_whatsapp: 'WhatsApp link', wa_templates: 'WhatsApp templates', gym_upi_accounts: 'UPI IDs', gym_members: 'Members', memberships: 'Memberships', payments: 'Payments', checkins: 'Check-ins', plans: 'Plans',
  gym_staff: 'Staff', wa_messages: 'WhatsApp messages', audit_log: 'Activity log lines', invites: 'Invites',
  imports: 'Imports', import_rows: 'Import rows', member_notes: 'Notes', gym_visits: 'Visit requests',
  upi_payment_requests: 'UPI requests', gym_photos: 'Photos', gym_documents: 'Documents', explore_events: 'Explore views',
};
const kb = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function ApproveModal({ req, onClose, onDone }) {
  const { api } = useAuth();
  const d = useApi(() => api.get(`/v1/internal/gym-deletions/${req.id}`), [req.id]);
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const g = d.data?.gym || req.gym || {};
  const rows = Object.entries(d.data?.rows || {}).sort((a, b) => b[1] - a[1]);
  const ok = code.trim().toUpperCase() === String(req.code_prefix || '').toUpperCase();
  const go = async () => {
    setBusy(true); setErr(null);
    try { const r = await api.post(`/v1/internal/gym-deletions/${req.id}/approve`, { confirm_code: code.trim(), note: note.trim() || null }); onDone(r); } catch (e) { setErr(e); setBusy(false); }
  };
  return <Modal open onClose={busy ? undefined : onClose} width={560} title={`Delete ${req.gym_name}?`} description="Everything is copied to the archive first, then removed. The owner can register again afterwards."
    footer={<><Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button><Button variant="danger" icon="trash-2" loading={busy} disabled={!ok} onClick={go}>Archive and delete</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {err ? <Alert tone="danger">{err.message}</Alert> : null}
      {g.active_memberships ? <Alert tone="warning" title={`${g.active_memberships} member${g.active_memberships === 1 ? ' has' : 's have'} an active plan`}>Make sure the owner has settled with them. Call the owner before you continue.</Alert> : null}
      {g.whatsapp_linked ? <Alert tone="info">Their WhatsApp link is removed too.</Alert> : null}
      {d.loading && !d.data ? <div style={cap}>Counting rows…</div> : rows.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 8 }}>
        {rows.map(([t, c]) => <div key={t} style={{ border: '1px solid var(--border-subtle)', borderRadius: 10, padding: '8px 10px' }}><div style={{ font: '600 16px/1.2 var(--font-display)' }}>{n(c)}</div><div style={cap}>{TABLE[t] || t.replace(/_/g, ' ')}</div></div>)}
      </div> : null}
      <Input label={`Type the gym code to confirm: ${req.code_prefix}`} value={code} onChange={setCode} autoFocus />
      <Textarea label="Note (optional)" rows={2} value={note} onChange={setNote} placeholder="For example: confirmed with the owner by phone" />
    </div>
  </Modal>;
}

function RejectModal({ req, onClose, onDone }) {
  const { api } = useAuth();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const go = async () => {
    setBusy(true); setErr(null);
    try { await api.post(`/v1/internal/gym-deletions/${req.id}/reject`, { reason: reason.trim() }); onDone(); } catch (e) { setErr(e); setBusy(false); }
  };
  return <Modal open onClose={onClose} title={`Turn down the request from ${req.gym_name}?`} description="The gym stays as it is. The owner sees your reason and can ask again."
    footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={reason.trim().length < 3} onClick={go}>Turn down</Button></>}>
    {err ? <Alert tone="danger" style={{ marginBottom: 12 }}>{err.message}</Alert> : null}
    <Textarea label="Reason (shown to the owner)" rows={3} value={reason} onChange={setReason} />
  </Modal>;
}

function Requests({ status }) {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/gym-deletions', { status }), [status]);
  const [approve, setApprove] = useState(null);
  const [reject, setReject] = useState(null);
  const [done, setDone] = useState(null);
  const list = q.data?.items || [];
  return <>
    {done ? <Alert tone="success" title={`${done.archive.gym_name} was deleted`} style={{ marginBottom: 16 }}>{n(done.archive.counts?.rows)} rows archived ({kb(done.archive.data_bytes)}). {done.archive.counts?.accounts_removed ? `${done.archive.counts.accounts_removed} unused member accounts removed. ` : ''}The owner was notified.</Alert> : null}
    {q.error ? <Alert tone="danger" action={<Button size="sm" variant="secondary" onClick={q.reload}>Retry</Button>}>{q.error.message}</Alert> : null}
    {q.loading && !q.data ? <Panel><div style={cap}>Loading…</div></Panel> : !list.length
      ? <Panel><EmptyState compact icon="inbox" title={status === 'pending' ? 'No requests waiting' : 'Nothing here'} description={status === 'pending' ? 'Owners ask from Gym profile → Delete gym in their dashboard.' : undefined} /></Panel>
      : <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{list.map((r) => <Panel key={r.id}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ font: '600 17px/1.3 var(--font-display)' }}>{r.gym_name}</b><span style={cap}>{r.code_prefix}{r.city ? ` · ${r.city}` : ''}</span><Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge></div>
            <div style={{ ...cap, marginTop: 4 }}>Asked by {r.requested_by?.name || 'the owner'} · {phoneStr(r.requested_by?.phone)} · {fmtDateTime(r.created_at)}</div>
          </div>
          {r.status === 'pending' && r.gym?.exists ? <div style={{ display: 'flex', gap: 8 }}>
            <Button size="sm" variant="secondary" onClick={() => setReject(r)}>Turn down</Button>
            <Button size="sm" variant="danger" icon="trash-2" onClick={() => setApprove(r)}>Delete gym</Button>
          </div> : null}
        </div>
        <p style={{ margin: '12px 0 0', font: 'var(--type-body-s)' }}>“{r.reason}”</p>
        {r.status === 'pending' && r.gym?.exists ? <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 12, font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>
          <span><b>{n(r.gym.members)}</b> members</span><span><b>{n(r.gym.active_memberships)}</b> active plans</span>
          <span><b>{n(r.gym.payments)}</b> payments · {inr(r.gym.payments_paise)}</span><span><b>{n(r.gym.staff)}</b> staff</span>
          <span>Status: {r.gym.status}</span>{r.gym.whatsapp_linked ? <span>WhatsApp linked</span> : null}{r.gym.branch_of_group ? <span>Has other branches (they stay)</span> : null}
        </div> : null}
        {r.decision_note || (r.status !== 'pending' && r.decided_at) ? <div style={{ ...cap, marginTop: 10 }}>{LABEL[r.status]} {fmtDateTime(r.decided_at)}{r.decision_note ? ` · ${r.decision_note}` : ''}</div> : null}
      </Panel>)}</div>}
    {approve ? <ApproveModal req={approve} onClose={() => setApprove(null)} onDone={(res) => { setApprove(null); setDone(res); q.reload(true); }} /> : null}
    {reject ? <RejectModal req={reject} onClose={() => setReject(null)} onDone={() => { setReject(null); q.reload(true); }} /> : null}
  </>;
}

function Archives() {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/gym-archives'), []);
  const [busy, setBusy] = useState(null);
  const list = q.data?.items || [];
  const get = async (a) => { setBusy(a.id); try { await api.download(`/v1/internal/gym-archives/${a.id}/download`, {}, `${a.gym_name.replace(/[^A-Za-z0-9]+/g, '-')}-${a.code_prefix || 'archive'}.json`); } finally { setBusy(null); } };
  if (q.loading && !q.data) return <Panel><div style={cap}>Loading…</div></Panel>;
  if (!list.length) return <Panel><EmptyState compact icon="archive" title="No deleted gyms yet" /></Panel>;
  return <Panel style={{ padding: 0 }}><div style={{ overflowX: 'auto' }}><table className="table" style={{ minWidth: 640 }}>
    <thead><tr><th>Gym</th><th>Owner</th><th>Rows kept</th><th>Deleted</th><th /></tr></thead>
    <tbody>{list.map((a) => <tr key={a.id}>
      <td><b>{a.gym_name}</b><div className="muted small">{a.code_prefix}{a.city ? ` · ${a.city}` : ''}</div></td>
      <td>{a.owner?.name || '—'}<div className="muted small">{phoneStr(a.owner?.phone)}</div></td>
      <td>{n(a.counts?.rows)}<div className="muted small">{n(a.counts?.tables?.gym_members || 0)} members · {kb(a.data_bytes)}</div></td>
      <td className="nowrap">{fmtDateTime(a.deleted_at)}<div className="muted small">by {a.deleted_by_name || 'admin'}</div></td>
      <td><Button size="sm" variant="secondary" icon="download" loading={busy === a.id} onClick={() => get(a)}>Download</Button></td>
    </tr>)}</tbody>
  </table></div></Panel>;
}

export function Deletions() {
  const { api } = useAuth();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || 'pending';
  const c = useApi(() => api.get('/v1/internal/gym-deletions', { status: 'pending', limit: 1 }), [tab]);
  const counts = c.data?.counts || {};
  return <div>
    <Header title="Gym deletions" sub="Only a gym’s owner can ask. Deleting keeps a full copy in the archive, then removes the gym so it can register again fresh." />
    <Tabs value={tab} onChange={(v) => setSp({ tab: v }, { replace: true })} style={{ marginBottom: 16 }} items={[
      { id: 'pending', label: 'Waiting', count: counts.pending || undefined }, { id: 'completed', label: 'Deleted' },
      { id: 'rejected', label: 'Turned down' }, { id: 'cancelled', label: 'Withdrawn' }, { id: 'archive', label: 'Archive' }]} />
    {tab === 'archive' ? <Archives /> : <Requests key={tab} status={tab} />}
    <p style={{ ...cap, marginTop: 16, display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="shield-check" size={14} />Archives hold members’ names and phone numbers. Downloads are logged.</p>
  </div>;
}
