// Visit requests from DUMBBEL Explore: people who found the gym on the map and booked a visit / free trial.
// Confirm or decline · reschedule · mark visited / no-show · add as member.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { useDash } from './AdminApp';
import { Boxed, caption, ErrorAlert, Loading, notifyError, PageHeader, useNotify } from './kit';

const { Button, Badge, Tabs, EmptyState, Avatar, Modal, Input, Textarea, Alert } = DS;
const ST = { requested: ['warning', 'New request'], confirmed: ['success', 'Confirmed'], cancelled: ['neutral', 'Cancelled'], visited: ['info', 'Visited'], no_show: ['neutral', 'No-show'], joined: ['success', 'Joined'] };
const tLabel = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const dLabel = (d, today) => (d === today ? 'Today' : new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }));
const phone10 = (p) => String(p || '').replace(/\D/g, '').slice(-10);

function ReplyModal({ visit, mode, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const [date, setDate] = useState(visit.date);
  const [time, setTime] = useState(visit.time);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const decline = mode === 'decline';
  const save = async () => {
    setBusy(true);
    try {
      const body = decline ? { status: 'cancelled', gym_note: note || null } : { ...(date !== visit.date ? { date } : {}), ...(time !== visit.time ? { time } : {}), ...(visit.status === 'requested' ? { status: 'confirmed' } : {}), ...(note ? { gym_note: note } : {}) };
      await api.patch(`/v1/gyms/${gymId}/visits/${visit.id}`, body);
      notify({ title: decline ? 'Visit declined' : 'Visit updated', message: `${visit.name || 'Visitor'} gets a notification` });
      onDone();
    } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  return <Modal open onClose={onClose} title={decline ? `Decline ${visit.name || 'this visit'}?` : 'Change visit time'} description={decline ? 'They’ll get a notification. Add a short reason if you like.' : 'They’ll be told the new time.'} width={440}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={decline ? 'danger' : 'primary'} loading={busy} onClick={save}>{decline ? 'Decline visit' : 'Save & notify'}</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {!decline ? <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}><Input label="Date" type="date" value={date} onChange={setDate} /><Input label="Time" type="time" value={time} onChange={setTime} step={900} /></div> : null}
      <Textarea label={decline ? 'Reason (optional)' : 'Message (optional)'} rows={2} value={note} onChange={setNote} placeholder={decline ? 'E.g. We’re closed for renovation that day' : 'E.g. Ask for Ravi at the front desk'} />
    </div>
  </Modal>;
}

function VisitRow({ v, today, onAct, busy }) {
  const nav = useNavigate();
  const [tone, label] = ST[v.status] || ['neutral', v.status];
  const ph = phone10(v.phone);
  const wa = ph ? `https://wa.me/91${ph}?text=${encodeURIComponent(`Hi ${v.name || ''}, this is about your visit on ${dLabel(v.date, today)} at ${tLabel(v.time)}.`)}` : null;
  const open = ['requested', 'confirmed'].includes(v.status);
  return <div style={{ display: 'flex', gap: 14, padding: '16px 20px', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap', alignItems: 'flex-start' }}>
    <Avatar name={v.name || 'Visitor'} size={40} />
    <div style={{ flex: '1 1 240px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><b style={{ font: '600 15px/1.2 var(--font-sans)' }}>{v.name || 'Visitor'}</b><Badge size="sm" dot tone={tone}>{label}</Badge>{v.existing_member_id ? <Badge size="sm" tone="outline">Already a member</Badge> : null}</span>
      <span style={{ font: '500 14px/1.3 var(--font-sans)' }}>{dLabel(v.date, today)} · {tLabel(v.time)}</span>
      <span style={caption}>{ph ? `+91 ${ph.slice(0, 5)} ${ph.slice(5)}` : ''}{v.goal ? ` · Goal: ${v.goal}` : ''} · booked {new Date(v.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
      {v.note ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-700)', background: 'var(--grey-50)', borderRadius: 'var(--ctl-r, 10px)', padding: '6px 10px', alignSelf: 'flex-start' }}>“{v.note}”</span> : null}
      {v.gym_note ? <span style={caption}>Your message: {v.gym_note}</span> : null}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end', flex: '1 1 260px' }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', width: '100%' }}>
        {v.status === 'requested' ? <><Button size="sm" variant="danger-ghost" onClick={() => onAct(v, 'decline')}>Decline</Button><Button size="sm" variant="secondary" onClick={() => onAct(v, 'reschedule')}>Suggest another time</Button><Button size="sm" icon="check" loading={busy === 'confirmed'} onClick={() => onAct(v, 'confirmed')}>Confirm</Button></> : null}
        {v.status === 'confirmed' ? <><Button size="sm" variant="ghost" onClick={() => onAct(v, 'reschedule')}>Change time</Button><Button size="sm" variant="secondary" loading={busy === 'no_show'} onClick={() => onAct(v, 'no_show')}>Didn’t come</Button><Button size="sm" icon="check" loading={busy === 'visited'} onClick={() => onAct(v, 'visited')}>Visited</Button></> : null}
        {(v.status === 'visited' || (open && v.past)) && !v.existing_member_id ? <Button size="sm" icon="user-plus" loading={busy === 'convert'} onClick={() => onAct(v, 'convert')}>Add as member</Button> : null}
        {v.existing_member_id || v.member_id ? <Button size="sm" variant="outline" onClick={() => nav(`/admin/members/${v.member_id || v.existing_member_id}`)}>Open member</Button> : null}
      </div>
      {ph ? <div style={{ display: 'flex', gap: 14, font: '500 13px/1 var(--font-sans)' }}>
        <a href={`tel:+91${ph}`} style={{ color: 'var(--grey-700)', display: 'inline-flex', gap: 6, alignItems: 'center', textDecoration: 'none' }}><DS.Icon name="phone" size={14} />Call</a>
        {wa ? <a href={wa} target="_blank" rel="noreferrer" style={{ color: 'var(--grey-700)', display: 'inline-flex', gap: 6, alignItems: 'center', textDecoration: 'none' }}><DS.Icon name="message-circle" size={14} />WhatsApp</a> : null}
      </div> : null}
    </div>
  </div>;
}

export default function Visits() {
  const { api } = useAuth();
  const { gymId, can, gym, bump } = useDash();
  const notify = useNotify();
  const nav = useNavigate();
  const [view, setView] = useState('requests');
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/visits`, { view }), [gymId, view]);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState({});
  const list = items(q.data);
  const counts = q.data?.counts || {};
  const listed = gym?.settings?.explore_listed !== false;
  const enabled = gym?.settings?.visits_enabled !== false;
  const act = async (v, a) => {
    if (a === 'decline' || a === 'reschedule') { setModal({ v, mode: a }); return; }
    if (!can('members.edit')) { notify({ tone: 'danger', title: 'You can view visits but not update them', message: 'Ask the owner for “members.edit”.' }); return; }
    setBusy({ [v.id]: a });
    try {
      if (a === 'convert') {
        const r = await api.post(`/v1/gyms/${gymId}/visits/${v.id}/convert`);
        notify({ title: `${v.name || 'Visitor'} added as a member`, message: 'Assign a plan to start their membership' });
        nav(`/admin/members/${r.member_id}`);
        return;
      }
      await api.patch(`/v1/gyms/${gymId}/visits/${v.id}`, { status: a });
      notify({ title: { confirmed: 'Visit confirmed', visited: 'Marked as visited', no_show: 'Marked as no-show' }[a], message: a === 'confirmed' ? `${v.name || 'Visitor'} gets a notification` : undefined });
      q.reload(true); bump?.();
    } catch (e) { notifyError(notify, e); } finally { setBusy({}); }
  };
  return <div data-screen-label="Dashboard / Visits">
    <PageHeader title="Visit requests" subtitle="Bookings from people who found you on Explore" actions={<Button variant="outline" icon="settings" onClick={() => nav('/admin/profile?tab=listing')}>Listing settings</Button>} />
    {!listed || !enabled ? <Alert tone="warning" title={!listed ? 'Your gym is hidden from Explore' : 'Visit bookings are turned off'} style={{ marginBottom: 16 }} action={<Button size="sm" variant="secondary" onClick={() => nav('/admin/profile?tab=listing')}>Change</Button>}>{!listed ? 'People near you can’t find your gym on the map.' : 'People can see your gym but can’t book a visit.'}</Alert> : null}
    <Tabs value={view} onChange={setView} items={[{ id: 'requests', label: 'New requests', count: counts.requests || undefined }, { id: 'upcoming', label: 'Upcoming', count: counts.upcoming || undefined }, { id: 'past', label: 'Past' }]} style={{ marginBottom: 16 }} />
    <ErrorAlert error={q.error} onRetry={q.reload} />
    {q.loading && !q.data ? <Boxed><Loading /></Boxed> : list.length ? <div style={{ background: '#fff', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginTop: -1 }}>
      <div style={{ marginTop: -1 }}>{list.map((v) => <VisitRow key={v.id} v={v} today={q.data?.today} busy={busy[v.id]} onAct={act} />)}</div>
    </div> : <Boxed><EmptyState icon="calendar-plus" title={view === 'requests' ? 'No new requests' : view === 'upcoming' ? 'No upcoming visits' : 'No past visits yet'} description={view === 'requests' ? 'When someone books a visit from the DUMBBEL app you’ll get a notification and see it here.' : undefined} /></Boxed>}
    {modal ? <ReplyModal visit={modal.v} mode={modal.mode} onClose={() => setModal(null)} onDone={() => { setModal(null); q.reload(true); bump?.(); }} /> : null}
  </div>;
}
