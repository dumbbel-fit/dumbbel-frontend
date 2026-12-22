// Drawers & modals — ported from the design (AddMemberDrawer, AssignDrawer, RecordPaymentModal, freeze modal), wired to the API.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items, uuid } from '../../lib/api';
import { useApi, useDebounced } from '../../lib/hooks';
import { addDays, fmtDate, phoneIn, todayISO, toPaise } from '../../lib/format';
import { useDash } from './AdminApp';
import { inr, notifyError, useNotify } from './kit';
import { member as normMember, membership as normMs, phone10, searchQ, staffName } from './model';
import PhotoPicker from '../../components/PhotoPicker';
import { ScanAnything } from './StaffWork';

const { Drawer, Modal, Input, PhoneInput, Select, DatePicker, Button, SegmentedControl, FileUpload, Alert, Textarea, Divider, SearchInput, Switch } = DS;

/** Personal training: on/off, the fee (info only, not a payment) and the trainer's name. */
function PtFields({ f, setF }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const on = !!f.pt;
  // pick from the gym's own staff (trainers first); "Someone else" lets you type a name
  const staff = useApi(() => (on ? api.get(`/v1/gyms/${gymId}/staff`) : Promise.resolve(null)), [gymId, on]);
  const people = items(staff.data).filter((x) => x.status !== 'deactivated')
    .sort((a, b) => (b.staff_role === 'trainer') - (a.staff_role === 'trainer'));
  const names = [...new Set(people.map(staffName).filter((n) => n && n !== 'Staff'))];
  const other = f.ptTrainer && !names.includes(f.ptTrainer);
  const [typing, setTyping] = useState(false);
  const pick = names.length ? [...names.map((n) => ({ value: n, label: n })), { value: '__other', label: 'Someone else…' }] : [];
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 'var(--box-r, 14px)', border: '1px solid var(--border-default)' }}>
    <Switch checked={on} onChange={(v) => setF((x) => ({ ...x, pt: typeof v === 'boolean' ? v : !x.pt }))} label="Personal training" description="Takes sessions with a personal trainer" />
    {on ? <div className="dbf-stack-m" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
      {pick.length && !typing && !other
        ? <Select label="Trainer" placeholder="Choose trainer" options={pick} value={f.ptTrainer || null} onChange={(v) => (v === '__other' ? (setTyping(true), setF((x) => ({ ...x, ptTrainer: '' }))) : setF((x) => ({ ...x, ptTrainer: v })))} />
        : <Input label="Trainer" placeholder="Trainer’s name" value={f.ptTrainer} onChange={(v) => setF((x) => ({ ...x, ptTrainer: v }))} />}
      <Input label="PT fee (₹)" placeholder="e.g. 3000" inputMode="numeric" value={f.ptFee} onChange={(v) => setF((x) => ({ ...x, ptFee: String(v).replace(/[^0-9.]/g, '') }))} hint="For your records; not added to collections" />
    </div> : null}
  </div>;
}
const ptBody = (f) => ({ pt_enabled: !!f.pt, pt_fee_paise: f.pt && f.ptFee ? toPaise(f.ptFee) : null, pt_trainer: f.pt ? (f.ptTrainer || '').trim() || null : null });
const lbl = { font: '500 13px/1.3 var(--font-sans)' };
const toIsoNoon = (d) => (d ? new Date(d + 'T12:00:00+05:30').toISOString() : null);
const rupeeIn = (v) => String(v).replace(/[^\d.]/g, '');

export default function Drawers({ modal, onClose, onDone }) {
  const [next, setNext] = useState(null); // one member, or a list (Add member → Custom) to assign a plan to together
  if (next) return Array.isArray(next) ? <AssignTogetherDrawer members={next} onClose={onDone} onDone={onDone} /> : <AssignDrawer member={next} onClose={onDone} onDone={onDone} />;
  if (modal.k === 'scan') return <ScanAnything onClose={onDone} />;
  if (modal.k === 'addMember') return <AddMemberDrawer onClose={onClose} onDone={onDone} onAssign={(m) => setNext(m)} />;
  if (modal.k === 'assign') return <AssignDrawer member={modal.m} onClose={onClose} onDone={onDone} />;
  if (modal.k === 'payment') return <RecordPaymentModal member={modal.m} onClose={onClose} onDone={onDone} />;
  return null;
}

/** Member chooser used when a drawer opens without a member. */
function MemberSelect({ value, onChange, label = 'Member' }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 250);
  const r = useApi(() => api.get(`/v1/gyms/${gymId}/members`, { q: searchQ(dq) || undefined, limit: 30 }), [gymId, dq]);
  const opts = items(r.data).map(normMember);
  const sel = value && !opts.find((o) => o.id === value.id) ? [value, ...opts] : opts;
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    <SearchInput value={q} onChange={setQ} placeholder="Search name, phone or member ID" />
    <Select label={label} value={value?.id} onChange={(id) => onChange(sel.find((o) => o.id === id))} placeholder={r.loading ? 'Loading…' : 'Choose a member'}
      options={sel.map((m) => ({ value: m.id, label: m.name, description: '+91 ' + m.phone + (m.mid ? ' · ' + m.mid : '') + (m.duePaise ? ' · ' + inr(m.duePaise) + ' due' : '') }))} />
  </div>;
}

// ---------------------------------------------------------------- Add member
// One drawer for both: switching Individual / Custom only swaps what's inside, so nothing slides in again or jumps.
// Both forms stay mounted (the hidden one keeps what was typed); only the visible one puts its buttons in the footer.
export function AddMemberDrawer({ onClose, onDone, onAssign }) {
  const { gymId, gym } = useDash();
  const [mode, setMode] = useState('individual');
  const [foot, setFoot] = useState(null);
  const body = useRef(null);
  const close = () => { try { sessionStorage.removeItem(`dumbbel.addMemberDraft.${gymId}`); } catch { /* */ } onClose(); };
  const pick = (m) => { setMode(m); body.current?.closest('.dbf-drawer-body')?.scrollTo({ top: 0 }); };
  const pane = (m) => ({ display: mode === m ? 'block' : 'none' });
  return <Drawer title={mode === 'custom' ? 'Add members' : 'Add member'} subtitle={[gym?.name, gym?.area].filter(Boolean).join(' · ')} onClose={close} width={520}
    footer={<div ref={setFoot} style={{ display: 'contents' }} />}>
    <div ref={body} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ModePick value={mode} onChange={pick} />
      <div style={pane('individual')} className={mode === 'individual' ? 'dbf-swap' : undefined}><AddOneMemberDrawer active={mode === 'individual'} foot={foot} onClose={close} onDone={onDone} onAssign={onAssign} /></div>
      <div style={pane('custom')} className={mode === 'custom' ? 'dbf-swap' : undefined}><AddPeopleDrawer active={mode === 'custom'} foot={foot} onClose={close} onDone={onDone} onAssign={onAssign} /></div>
    </div>
  </Drawer>;
}

const ModePick = ({ value, onChange }) => <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
  <SegmentedControl fullWidth value={value} onChange={onChange} options={[{ value: 'individual', label: 'Individual' }, { value: 'custom', label: 'Custom · several people' }]} />
  <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{value === 'custom' ? 'Add friends, a couple or a family together. Each person gets their own membership; you assign one plan to all of them and take one payment.' : 'One person with their full details.'}</span>
</div>;

function AddPeopleDrawer({ onClose, onDone, onAssign, active, foot }) {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const notify = useNotify();
  const idem = useRef(uuid());
  const blank = () => ({ name: '', phone: '', hit: null, photo: null });
  const [rows, setRows] = useState([blank(), blank()]);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const setRow = (i, v) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...v } : x)));
  const look = (i, phone) => {
    if (phone.length !== 10) return;
    api.get(`/v1/gyms/${gymId}/members`, { q: phone, limit: 1, status: 'all' }).then((d) => { const m = items(d)[0]; setRow(i, { hit: m && phone10(m.phone) === phone ? normMember(m) : null }); }).catch(() => {});
  };
  const filled = rows.filter((r) => r.name.trim() || r.phone || r.photo);
  const phones = filled.map((r) => r.phone);
  const twice = phones.some((ph, i) => ph.length === 10 && phones.indexOf(ph) !== i);
  const ok = filled.length >= 2 && filled.every((r) => r.name.trim().length >= 2 && r.phone.length === 10) && !twice;
  const [checked, setChecked] = useState(false); // after the first press, show what's missing on each person
  const rowProblem = (r) => {
    if (!filled.includes(r)) return filled.length < 2 ? { name: 'Enter a name', phone: 'Enter a 10-digit number' } : null;
    const out = {};
    if (r.name.trim().length < 2) out.name = 'Enter the full name';
    if (r.phone.length !== 10) out.phone = r.phone ? `Enter all 10 digits (${r.phone.length} now)` : 'Enter a 10-digit number';
    else if (phones.indexOf(r.phone) !== filled.indexOf(r)) out.phone = 'Same number as another person';
    return Object.keys(out).length ? out : null;
  };
  const tryPress = (assign) => {
    if (ok) { save(assign); return; }
    setChecked(true);
    const k = rows.findIndex((r) => rowProblem(r));
    setTimeout(() => document.getElementById(`dbf-person-${k >= 0 ? k : 0}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };
  const save = async (assign) => {
    setBusy(assign ? 'assign' : 'save'); setErr(null);
    try {
      const keys = []; // photos first; a photo that fails to upload never blocks adding the person
      let failed = 0;
      for (const x of filled) {
        let key = null;
        if (x.photo instanceof File || x.photo instanceof Blob) { try { key = await api.upload(x.photo, 'member_photo'); } catch { failed += 1; } }
        keys.push(key);
      }
      if (failed) notify({ tone: 'warning', title: `${failed} photo${failed > 1 ? 's' : ''} didn’t upload`, message: 'Those people are added without a photo. Add it later from their page.' });
      const r = await api.post(`/v1/gyms/${gymId}/members/bulk`, { people: filled.map((x, k) => ({ name: x.name.trim(), phone: phoneIn(x.phone), photo_key: keys[k] })) }, { idempotent: idem.current });
      idem.current = uuid();
      const list = (r.members || []).map((x) => ({ ...x.member, existing: x.existing }));
      const fresh = list.filter((x) => !x.existing).length;
      notify({ title: `${list.length} people ready`, message: `${fresh} new member${fresh === 1 ? '' : 's'} added${list.length - fresh ? ` · ${list.length - fresh} already a member` : ''}` });
      if (assign) onAssign(list); else onDone();
    } catch (e) {
      setErr(e);
      setTimeout(() => document.getElementById('dbf-people-err')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    } finally { setBusy(null); }
  };
  return <>
    {active && foot ? createPortal(<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="outline" loading={busy === 'save'} disabled={!!busy} onClick={() => tryPress(false)}>Save only</Button><Button loading={busy === 'assign'} disabled={!!busy} onClick={() => tryPress(true)}>Save & assign plan</Button></>, foot) : null}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {err ? <div id="dbf-people-err"><Alert tone="danger">{err.details?.fields ? Object.values(err.details.fields)[0] : err.message}</Alert></div> : null}
      {checked && !ok ? <Alert tone="warning">{filled.length < 2 ? 'Add at least 2 people (name and 10-digit mobile number each).' : 'Fix the details marked in red below.'}</Alert> : null}
      {rows.map((r, i) => { const bad = checked ? rowProblem(r) : null; return <div key={i} id={`dbf-person-${i}`} style={{ border: `1px solid ${bad ? 'var(--red-600, #DC2626)' : 'var(--border-default)'}`, borderRadius: 'var(--box-r, 14px)', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b style={{ font: '600 14px/1 var(--font-sans)' }}>Person {i + 1}</b>{rows.length > 2 ? <Button size="sm" variant="ghost" icon="x" onClick={() => setRows((x) => x.filter((_, k) => k !== i))}>Remove</Button> : null}</div>
        <PhotoPicker facing="environment" size={56} value={r.photo} onChange={(v) => setRow(i, { photo: v === 'remove' ? null : v })} name={r.name.trim() || undefined} label="Photo" hint="Optional · take a photo or upload one" />
        <div className="dbf-stack-m" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          <Input label="Full name" placeholder="Name" value={r.name} onChange={(v) => setRow(i, { name: v })} autoFocus={i === 0} error={bad?.name} />
          <PhoneInput label="Mobile number" value={r.phone} onChange={(v) => { setRow(i, { phone: v, hit: null }); look(i, v); }} size="md" error={bad?.phone || (r.phone.length === 10 && phones.indexOf(r.phone) !== filled.indexOf(r) && filled.includes(r) ? 'Already in this list' : undefined)} />
        </div>
        {r.hit ? <span style={{ font: 'var(--type-caption)', color: 'var(--blue-700, #1d4ed8)' }}>Already a member: {r.hit.name}. They’ll be included as they are, not added again.</span> : null}
      </div>; })}
      {rows.length < 20 ? <Button variant="outline" icon="user-plus" onClick={() => setRows((x) => [...x, blank()])}>Add another person</Button> : null}
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>More details (email, PT) can be added later from each member’s page.</span>
    </div>
  </>;
}

function AddOneMemberDrawer({ onClose, onDone, onAssign, active, foot }) {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const notify = useNotify();
  const nav = useNavigate();
  const idem = useRef(uuid());
  // Draft kept while typing: if the phone reloads the page (low memory), reopening Add member brings it back.
  const draftKey = `dumbbel.addMemberDraft.${gymId}`;
  const [f, setF] = useState(() => {
    const blank = { name: '', phone: '', email: '', dob: '', gender: '', emergency: '', notes: '', pt: false, ptFee: '', ptTrainer: '' };
    try { return { ...blank, ...(JSON.parse(sessionStorage.getItem(draftKey) || 'null') || {}) }; } catch { return blank; }
  });
  const [restored] = useState(() => { try { return !!sessionStorage.getItem(draftKey); } catch { return false; } });
  useEffect(() => { try { if (f.name || f.phone) sessionStorage.setItem(draftKey, JSON.stringify(f)); } catch { /* private mode */ } }, [f, draftKey]);
  const clearDraft = () => { try { sessionStorage.removeItem(draftKey); } catch { /* */ } };
  const [photo, setPhoto] = useState(null);
  const [dup, setDup] = useState(null);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  useEffect(() => {
    setDup(null);
    if (f.phone.length !== 10) return;
    api.get(`/v1/gyms/${gymId}/members`, { q: f.phone, limit: 1, status: 'all' }).then((d) => { const m = items(d)[0]; if (m && phone10(m.phone) === f.phone) setDup(normMember(m)); }).catch(() => {});
  }, [f.phone, api, gymId]);
  const save = async (assign) => {
    setBusy(assign ? 'assign' : 'save'); setErr(null);
    try {
      let photo_key = null;
      if (photo instanceof File) {
        try { photo_key = await api.upload(photo, 'member_photo'); } catch (e) { notify({ tone: 'warning', title: 'Photo didn’t upload', message: `${e.message} The member is saved without a photo — add it later from Edit.` }); }
      }
      const r = await api.post(`/v1/gyms/${gymId}/members`, { name: f.name.trim(), phone: phoneIn(f.phone), email: f.email || null, dob: f.dob || null, gender: f.gender || null, emergency_contact: f.emergency || null, notes: f.notes || null, ...ptBody(f), photo_key }, { idempotent: idem.current });
      idem.current = uuid();
      clearDraft();
      const m = r.member || r;
      notify({ title: 'Member added', message: f.name + (assign ? '' : ' · no membership yet') });
      if (assign) onAssign(m); else onDone();
    } catch (e) {
      if (e.code === 'MEMBER_EXISTS') setDup(normMember({ id: e.details?.member_id, name: e.details?.name || 'An existing member', phone: f.phone }));
      else setErr(e);
    } finally { setBusy(null); }
  };
  const nameErr = f.name !== '' && f.name.trim().length < 2 ? 'Enter the full name' : undefined;
  return <>
    {active && foot ? createPortal(<><Button variant="secondary" onClick={() => { clearDraft(); onClose(); }}>Cancel</Button><Button variant="outline" loading={busy === 'save'} disabled={!f.name.trim() || f.phone.length !== 10 || !!dup} onClick={() => save(false)}>Save only</Button><Button loading={busy === 'assign'} disabled={!f.name.trim() || f.phone.length !== 10 || !!dup} onClick={() => save(true)}>Save & assign plan</Button></>, foot) : null}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {restored && (f.name || f.phone) ? <Alert tone="info" title="We kept what you typed">The page reloaded before you saved. Check the details, add the photo again if you took one, and save.</Alert> : null}
      {err ? <Alert tone="danger">{err.message}</Alert> : null}
      <PhotoPicker facing="environment" value={photo} onChange={(v) => setPhoto(v === 'remove' ? null : v)} name={f.name.trim() || undefined} />
      <Input label="Full name" placeholder="Meghana Reddy" value={f.name} onChange={set('name')} error={nameErr} autoFocus />
      <PhoneInput label="Mobile number" value={f.phone} onChange={set('phone')} size="md" hint="Used for OTP, QR access and reminders" error={dup ? `${dup.name} already uses this number.` : undefined} />
      {dup ? <Alert tone="warning" title="Possible duplicate" action={dup.id ? <Button size="sm" variant="secondary" onClick={() => { onClose(); nav(`/admin/members/${dup.id}`); }}>Open</Button> : null}>A member with this mobile number exists. Open their profile instead of creating a new one.</Alert> : null}
      <Input label="Email" placeholder="Optional" type="email" value={f.email} onChange={set('email')} />
      <div className="dbf-stack-m" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}><DatePicker label="Date of birth" placeholder="Optional" value={f.dob} onChange={set('dob')} /><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={lbl}>Gender</span><SegmentedControl fullWidth options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} value={f.gender} onChange={set('gender')} /></div></div>
      <Input label="Emergency contact" placeholder="Name and number · optional" value={f.emergency} onChange={set('emergency')} />
      <PtFields f={f} setF={setF} />
      <Textarea label="Notes" placeholder="Injuries, goals, preferences — staff only" rows={3} value={f.notes} onChange={set('notes')} />
    </div>
  </>;
}

// ---------------------------------------------------------------- Edit member
export function EditMemberDrawer({ member: raw, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const orig = phone10(raw.phone);
  const [f, setF] = useState({ name: raw.name || '', phone: orig, email: raw.email || '', dob: raw.dob || '', gender: raw.gender || '', emergency: raw.emergency_contact || '', notes: raw.notes || '', pt: !!raw.pt?.enabled, ptFee: raw.pt?.fee_paise ? String(raw.pt.fee_paise / 100) : '', ptTrainer: raw.pt?.trainer || '' });
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const body = { name: f.name.trim(), email: f.email || null, dob: f.dob || null, gender: f.gender || null, emergency_contact: f.emergency || null, notes: f.notes || null, ...ptBody(f) };
      if (f.phone !== orig) body.phone = phoneIn(f.phone);
      if (photo === 'remove') body.photo_key = null;
      else if (photo instanceof File) body.photo_key = await api.upload(photo, 'member_photo');
      await api.patch(`/v1/gyms/${gymId}/members/${raw.id}`, body);
      notify({ title: 'Details saved', message: f.name });
      onDone();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return <Drawer title="Edit details" subtitle={raw.name} onClose={onClose} width={480} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!f.name.trim()} onClick={save}>Save changes</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {err ? <Alert tone="danger">{err.code === 'PHONE_LOCKED_AFTER_LOGIN' ? 'This member has already logged in to the app, so their number can’t be changed here. Contact support.' : err.message}</Alert> : null}
      <PhotoPicker facing="environment" value={photo} currentUrl={raw.photo_url} onChange={setPhoto} name={f.name.trim() || raw.name} hint="Tap to take a new photo or choose one" />
      <Input label="Full name" value={f.name} onChange={set('name')} />
      <PhoneInput label="Mobile number" value={f.phone} onChange={set('phone')} size="md" hint="Can only change if the member hasn’t logged in to the app" />
      <Input label="Email" type="email" value={f.email} onChange={set('email')} />
      <div className="dbf-stack-m" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}><DatePicker label="Date of birth" value={f.dob} onChange={set('dob')} /><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={lbl}>Gender</span><SegmentedControl fullWidth options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} value={f.gender} onChange={set('gender')} /></div></div>
      <Input label="Emergency contact" value={f.emergency} onChange={set('emergency')} />
      <PtFields f={f} setF={setF} />
      <Textarea label="Notes" rows={3} value={f.notes} onChange={set('notes')} />
    </div>
  </Drawer>;
}

// ---------------------------------------------------------------- Assign / renew
export function AssignDrawer({ member: initial, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId, can, gym } = useDash();
  const canPay = can('payments.record');
  const notify = useNotify();
  const idem = useRef(uuid());
  const [mem, setMem] = useState(initial ? normMember(initial) : null);
  const plansQ = useApi(() => api.get(`/v1/gyms/${gymId}/plans`), [gymId]);
  const plans = items(plansQ.data).filter((p) => p.active !== false);
  const [planId, setPlanId] = useState('');
  const latestEnd = initial?.latestEnd || mem?.endISO;
  const defStart = latestEnd && latestEnd >= todayISO() ? addDays(String(latestEnd).slice(0, 10), 1) : todayISO();
  const [start, setStart] = useState(initial?.upgrade ? todayISO() : defStart);
  const [disc, setDisc] = useState('0');
  const [method, setMethod] = useState('upi');
  const [paid, setPaid] = useState('');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [change, setChange] = useState(initial?.upgrade ? 'replace' : null); // null | 'after' | 'replace' — when the new plan overlaps
  const [carry, setCarry] = useState(null); // credit for unused days (₹ string); null = use the suggestion
  // the member's existing plans, to spot overlaps before saving
  const detailQ = useApi(() => (mem?.id ? api.get(`/v1/gyms/${gymId}/members/${mem.id}`) : Promise.resolve(null)), [gymId, mem?.id]);
  const existing = ((detailQ.data?.memberships || detailQ.data?.member?.memberships || initial?.memberships || []))
    .map((x) => (x && x.start && x.end ? x : normMs(x))).filter((x) => x && x.status !== 'cancelled' && x.state !== 'cancelled');
  useEffect(() => { if (!planId && plans[0]) setPlanId(plans[0].id); }, [plans, planId]);
  useEffect(() => { if (!initial?.upgrade) setStart(defStart); }, [defStart]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = plans.find((x) => x.id === planId);
  const price = p ? p.effective_price_paise ?? p.offer_price_paise ?? p.price_paise : 0;
  const firstMs = !latestEnd && !(initial?.memberships || []).length;
  const join = firstMs ? p?.joining_fee_paise || 0 : 0;
  const base = Math.max(0, price - toPaise(disc || 0));
  const gstRate = p?.gst_rate ?? 18;
  const gstExtra = p?.gst_mode === 'exclusive' ? Math.round(((base + join) * gstRate) / 100) : 0;
  const end = p ? addDays(start || todayISO(), (p.duration_days || 1) - 1) : null;
  const s0 = start || todayISO();
  const clashes = end ? existing.filter((x) => x.start && x.end && String(x.start).slice(0, 10) <= end && String(x.end).slice(0, 10) >= s0) : [];
  const replacing = clashes.length > 0 && change === 'replace';
  const moved = replacing ? clashes.filter((x) => String(x.start).slice(0, 10) >= s0) : []; // replaced entirely: payments move over
  const cut = replacing ? clashes.filter((x) => String(x.start).slice(0, 10) < s0) : []; // ends the day before the new one
  const paidOf = (x) => Math.max(0, (x.pricePaise || 0) - (x.duePaise || 0));
  const movedPaid = moved.reduce((a, x) => a + paidOf(x), 0);
  const cutPaid = cut.reduce((a, x) => a + paidOf(x), 0);
  const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000) + 1;
  const suggested = cut.reduce((a, x) => { const tot = days(x.start, x.end); const unused = Math.max(0, days(s0, x.end)); return a + Math.round(paidOf(x) * (tot ? unused / tot : 0) / 100) * 100; }, 0);
  const carryN = cut.length ? Math.min(cutPaid, carry === null ? suggested : toPaise(carry || 0)) : 0;
  const total = Math.max(0, base - carryN) + join + gstExtra;
  const dueNow = Math.max(0, total - movedPaid);
  const paidN = paid === '' ? dueNow : toPaise(paid);
  const latestClashEnd = clashes.map((x) => String(x.end).slice(0, 10)).sort().slice(-1)[0];
  const gst = p?.gst_mode === 'exclusive' ? gstExtra : gstRate ? Math.round((total * gstRate) / (100 + gstRate)) : null;
  const renew = !!latestEnd;

  const confirm = async () => {
    setBusy(true); setErr(null);
    try {
      const body = { plan_id: planId, start_date: start || null, discount_paise: toPaise(disc || 0), ...(replacing ? { replace: true, carry_paise: carryN } : {}) };
      if (canPay && method !== 'later' && paidN > 0) body.payment = { amount_paise: paidN, method, reference: method !== 'cash' ? ref || null : null, paid_at: null };
      const r = await api.post(`/v1/gyms/${gymId}/members/${mem.id}/memberships`, body, { idempotent: idem.current });
      idem.current = uuid();
      const ms = normMs(r.membership || r);
      notify({ title: 'Membership created', message: `${ms?.code ? ms.code + ' · ' : ''}QR active from ${fmtDate(start)}` });
      onDone();
    } catch (e) { if (e.code === 'OVERLAPPING_MEMBERSHIP') { setChange(null); detailQ.reload(true); } setErr(e); } finally { setBusy(false); }
  };
  const blocked = clashes.length > 0 && change !== 'replace';

  return <Drawer title={initial?.upgrade ? 'Upgrade / change plan' : renew ? 'Renew or change plan' : 'Assign membership'} subtitle="Creates a membership ID and QR access" onClose={onClose} width={500}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!mem || !p || blocked || (canPay && method !== 'later' && paidN > dueNow)} onClick={confirm}>{blocked ? 'Choose an option above' : canPay && method !== 'later' ? `Confirm · ${inr(paidN)}` : 'Confirm'}</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {err && err.code !== 'OVERLAPPING_MEMBERSHIP' ? <Alert tone="danger">{err.code === 'PAYMENT_NOT_ALLOWED' ? 'You can assign plans but not record payments. Choose “Pay later”.' : err.details?.fields ? Object.values(err.details.fields)[0] : err.message}</Alert> : null}
      {initial ? <Select label="Member" value={mem?.id} onChange={() => {}} disabled options={[{ value: mem?.id, label: mem?.name, description: '+91 ' + mem?.phone + (mem?.mid ? ' · ' + mem.mid : '') }]} /> : <MemberSelect value={mem} onChange={setMem} />}
      {plansQ.data && !plans.length ? <Alert tone="warning" title="No plans yet">Create a plan under Membership Plans first.</Alert> : null}
      <Select label="Plan" value={planId} onChange={setPlanId} options={plans.map((x) => ({ value: x.id, label: x.name, description: inr(x.effective_price_paise ?? x.price_paise) + ' · ' + x.duration_days + ' days' + (x.joining_fee_paise ? ' · ' + inr(x.joining_fee_paise) + ' joining' : '') }))} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}><DatePicker label="Start date" value={start} onChange={(v) => { setStart(v); setCarry(null); }} hint={renew && start === defStart ? 'Day after current plan ends' : start === todayISO() ? 'Starts today' : undefined} /><Input label="End date" value={end ? fmtDate(end) : '—'} readOnly /></div>
      {clashes.length ? <div style={{ border: `1px solid ${change ? 'var(--border-default)' : 'var(--amber-500, #f59e0b)'}`, background: change ? '#fff' : 'var(--amber-50, #fffbeb)', borderRadius: 'var(--box-r, 14px)', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <b style={{ font: '600 14px/1.35 var(--font-sans)' }}>These dates overlap {clashes.map((x) => `${x.plan} (${fmtDate(x.start)} – ${fmtDate(x.end)})`).join(', ')}. What do you want to do?</b>
        <SegmentedControl fullWidth value={change || ''} onChange={(v) => { setChange(v); setCarry(null); if (v === 'after' && latestClashEnd) setStart(addDays(latestClashEnd, 1)); }}
          options={[{ value: 'after', label: 'Start after it ends' }, { value: 'replace', label: 'Replace it (upgrade / change)' }]} />
        {change === 'replace' ? <div style={{ display: 'flex', flexDirection: 'column', gap: 8, font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>
          {moved.map((x) => <span key={x.id}>• {x.plan} is replaced by {p?.name}. {paidOf(x) ? <b>{inr(paidOf(x))} already paid for it counts towards {p?.name}.</b> : 'Nothing was paid for it.'}</span>)}
          {cut.map((x) => <span key={x.id}>• {x.plan} now ends {fmtDate(addDays(s0, -1))}. {p?.name} starts {fmtDate(s0)}.</span>)}
          {cut.length ? <Input label="Credit for unused days" icon="indian-rupee" value={carry === null ? String(suggested / 100) : carry} onChange={(v) => setCarry(rupeeIn(v))} inputMode="decimal"
            hint={`Suggested for the unused days of what was paid (${inr(cutPaid)} paid). Comes off the new plan. Set 0 for no credit.`} error={toPaise(carry || 0) > cutPaid ? `More than the ${inr(cutPaid)} paid` : undefined} /> : null}
        </div> : change === 'after' ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{p?.name} starts {fmtDate(s0)}, the day after the current plan ends.</span> : null}
      </div> : null}
      <Input label="Discount" icon="indian-rupee" value={disc} onChange={(v) => setDisc(rupeeIn(v))} inputMode="decimal" />
      <Divider />
      <span style={{ font: 'var(--type-h4)' }}>Payment</span>
      {canPay ? <>
        <SegmentedControl fullWidth value={method} onChange={setMethod} options={[{ value: 'upi', label: 'UPI' }, { value: 'cash', label: 'Cash' }, { value: 'card', label: 'Card' }, { value: 'bank', label: 'Bank' }, { value: 'later', label: 'Pay later' }]} />
        {method !== 'later' ? <Input label="Amount received" icon="indian-rupee" placeholder={(dueNow / 100).toLocaleString('en-IN')} value={paid} onChange={(v) => setPaid(rupeeIn(v))} inputMode="decimal" error={paidN > dueNow ? `More than the ${inr(dueNow)} to pay` : undefined} hint={paidN < dueNow ? 'Part payment · ' + inr(dueNow - paidN) + ' will show as due' : 'Full payment'} /> : null}
        {method !== 'later' && method !== 'cash' ? <Input label={method === 'upi' ? 'UPI reference (UTR)' : method === 'card' ? 'Last 4 digits / approval code' : 'NEFT / IMPS reference'} value={ref} onChange={setRef} hint="Helps avoid counting the same payment twice" /> : null}
      </> : <Alert tone="info">You can assign plans, but payments are recorded by staff with payments access.</Alert>}
      <div style={{ background: 'var(--grey-50)', borderRadius: 'var(--box-r, 14px)', padding: 16, display: 'flex', flexDirection: 'column', gap: 8, font: 'var(--type-body-s)' }}>
        {[['Plan price', inr(price)], ['Discount', '− ' + inr(toPaise(disc || 0))], carryN ? ['Credit for unused days', '− ' + inr(carryN)] : null, ['Joining fee', join ? inr(join) : firstMs ? '—' : 'Not charged on renewal'], gst ? [p?.gst_mode === 'exclusive' ? `GST ${gstRate}%` : `Incl. GST ${gstRate}%`, inr(gst)] : null, movedPaid ? ['Already paid (moved from the old plan)', '− ' + inr(movedPaid)] : null].filter(Boolean).map(([k, v]) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--grey-600)' }}><span>{k}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span></div>)}
        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--grey-200)', font: '600 15px/1 var(--font-sans)' }}><span>{movedPaid ? 'To pay now' : 'Total'}</span><span>{inr(movedPaid ? dueNow : total)}</span></div>
      </div>
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>The member keeps this price for the full term, even if you change plan pricing later.</span>
    </div>
  </Drawer>;
}

// ---------------------------------------------------------------- Assign one plan to several people
export function AssignTogetherDrawer({ members, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId, can } = useDash();
  const canPay = can('payments.record');
  const notify = useNotify();
  const idem = useRef(uuid());
  const plansQ = useApi(() => api.get(`/v1/gyms/${gymId}/plans`), [gymId]);
  const plans = items(plansQ.data).filter((p) => p.active !== false);
  const [planId, setPlanId] = useState('');
  const [start, setStart] = useState(todayISO());
  const [discMode, setDiscMode] = useState('total');
  const [disc, setDisc] = useState('');
  const [method, setMethod] = useState('upi');
  const [paid, setPaid] = useState('');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => { if (!planId && plans[0]) setPlanId(plans[0].id); }, [plans, planId]);
  const n = members.length;
  const p = plans.find((x) => x.id === planId);
  const price = p ? p.effective_price_paise ?? p.offer_price_paise ?? p.price_paise : 0;
  const d = toPaise(disc || 0);
  const discTotal = discMode === 'per_member' ? d * n : d;
  const newcomers = members.filter((m) => !m.existing).length; // joining fee: first membership only
  const join = (p?.joining_fee_paise || 0) * newcomers;
  const base = Math.max(0, price * n - discTotal);
  const gstRate = p?.gst_rate ?? 18;
  const gstExtra = p?.gst_mode === 'exclusive' ? Math.round(((base + join) * gstRate) / 100) : 0;
  const total = base + join + gstExtra;
  const paidN = paid === '' ? total : toPaise(paid);
  const end = p ? addDays(start || todayISO(), (p.duration_days || 1) - 1) : null;
  const tooMuchDisc = p && (discMode === 'per_member' ? d > price : Math.ceil(d / n) > price);
  const confirm = async () => {
    setBusy(true); setErr(null);
    try {
      const body = { plan_id: planId, start_date: start || null, member_ids: members.map((m) => m.id), discount: { mode: discMode, amount_paise: d } };
      if (canPay && method !== 'later' && paidN > 0) body.payment = { amount_paise: paidN, method, reference: method !== 'cash' ? ref || null : null, paid_at: null };
      const r = await api.post(`/v1/gyms/${gymId}/memberships/together`, body, { idempotent: idem.current });
      idem.current = uuid();
      notify({ title: `${p.name} assigned to ${n} people`, message: r.due_paise ? `${inr(r.due_paise)} still due` : 'Fully paid' });
      onDone();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const row = (k, v, strong) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', color: strong ? undefined : 'var(--grey-600)', ...(strong ? { paddingTop: 8, borderTop: '1px solid var(--grey-200)', font: '600 15px/1 var(--font-sans)' } : {}) }}><span>{k}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span></div>;
  return <Drawer title={`Assign a plan to ${n} people`} subtitle="Each person gets their own membership, QR and receipt" onClose={onClose} width={520}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!p || tooMuchDisc || (canPay && method !== 'later' && paidN > total)} onClick={confirm}>{canPay && method !== 'later' ? `Confirm · ${inr(paidN)}` : 'Confirm'}</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {err ? <Alert tone="danger">{err.code === 'PAYMENT_NOT_ALLOWED' ? 'You can assign plans but not record payments. Choose “Pay later”.' : err.details?.fields ? Object.values(err.details.fields)[0] : err.message}</Alert> : null}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{members.map((m) => <span key={m.id} style={{ padding: '6px 10px', borderRadius: 999, background: 'var(--grey-100)', font: '500 13px/1 var(--font-sans)' }}>{m.name}{m.existing ? ' · member' : ''}</span>)}</div>
      {plansQ.data && !plans.length ? <Alert tone="warning" title="No plans yet">Create a plan under Membership Plans first.</Alert> : null}
      <Select label="Plan" value={planId} onChange={setPlanId} options={plans.map((x) => ({ value: x.id, label: x.name, description: inr(x.effective_price_paise ?? x.price_paise) + ' per person · ' + x.duration_days + ' days' }))} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}><DatePicker label="Start date" value={start} onChange={setStart} hint="Anyone with a running plan starts after it ends" /><Input label="End date" value={end ? fmtDate(end) : '—'} readOnly /></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={lbl}>Discount</span>
        <SegmentedControl fullWidth value={discMode} onChange={setDiscMode} options={[{ value: 'total', label: 'Off the group total' }, { value: 'per_member', label: 'Per member' }]} />
        <Input icon="indian-rupee" value={disc} onChange={(v) => setDisc(rupeeIn(v))} inputMode="decimal" placeholder="0" error={tooMuchDisc ? 'More than one person’s plan price' : undefined}
          hint={d ? (discMode === 'total' ? `${inr(d)} off in total · ${inr(Math.round(d / n))} per person` : `${inr(d)} off each person · ${inr(d * n)} in total`) : undefined} />
      </div>
      <Divider />
      <span style={{ font: 'var(--type-h4)' }}>Payment for everyone</span>
      {canPay ? <>
        <SegmentedControl fullWidth value={method} onChange={setMethod} options={[{ value: 'upi', label: 'UPI' }, { value: 'cash', label: 'Cash' }, { value: 'card', label: 'Card' }, { value: 'bank', label: 'Bank' }, { value: 'later', label: 'Pay later' }]} />
        {method !== 'later' ? <Input label="Total received" icon="indian-rupee" placeholder={(total / 100).toLocaleString('en-IN')} value={paid} onChange={(v) => setPaid(rupeeIn(v))} inputMode="decimal" error={paidN > total ? 'More than the total' : undefined}
          hint={`Split equally · ${inr(Math.round(paidN / n))} per person${paidN < total ? ` · ${inr(total - paidN)} will show as due` : ''}`} /> : null}
        {method !== 'later' && method !== 'cash' ? <Input label={method === 'upi' ? 'UPI reference (UTR)' : method === 'card' ? 'Last 4 digits / approval code' : 'NEFT / IMPS reference'} value={ref} onChange={setRef} /> : null}
      </> : <Alert tone="info">You can assign plans, but payments are recorded by staff with payments access.</Alert>}
      <div style={{ background: 'var(--grey-50)', borderRadius: 'var(--box-r, 14px)', padding: 16, display: 'flex', flexDirection: 'column', gap: 8, font: 'var(--type-body-s)' }}>
        {[row(`Plan price × ${n}`, `${inr(price)} × ${n} = ${inr(price * n)}`), discTotal ? row('Discount', '− ' + inr(discTotal)) : null, join ? row(`Joining fee × ${newcomers} new`, inr(join)) : null,
          gstExtra ? row(`GST ${gstRate}%`, inr(gstExtra)) : null, row('Total', inr(total), true)].filter(Boolean)}
      </div>
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Each person gets their own membership, check-in QR, receipt for their share and WhatsApp welcome.</span>
    </div>
  </Drawer>;
}

// ---------------------------------------------------------------- Record payment
export function RecordPaymentModal({ member: initial, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const idem = useRef(uuid());
  const [mem, setMem] = useState(initial ? normMember(initial) : null);
  const detail = useApi(() => api.get(`/v1/gyms/${gymId}/members/${mem.id}`), [mem?.id], { skip: !mem || !!initial?.memberships });
  const memberships = useMemo(() => (initial?.memberships || items(detail.data?.memberships || detail.data?.member?.memberships)).map((x) => (x.plan ? x : normMs(x))), [initial, detail.data]);
  const dueMs = memberships.find((x) => x.id === initial?.defaultMs) || memberships.find((x) => x.duePaise > 0);
  const live = memberships.find((x) => ['active', 'expiring', 'frozen', 'upcoming'].includes(x.status));
  const [kind, setKind] = useState('due');
  const [msId, setMsId] = useState('');
  const [method, setMethod] = useState('upi');
  const [amt, setAmt] = useState('');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [flag, setFlag] = useState(null); // POSSIBLE_DUPLICATE | OVERPAYMENT
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => {
    if (kind === 'due' && dueMs) { setMsId(dueMs.id); setAmt(((dueMs.duePaise || 0) % 100 ? (dueMs.duePaise / 100).toFixed(2) : String(dueMs.duePaise / 100))); }
    else if (kind === 'full' && (live || dueMs)) { const x = live || dueMs; setMsId(x.id); { const v = x.pricePaise || x.duePaise || 0; setAmt(v % 100 ? (v / 100).toFixed(2) : String(v / 100)); } }
    else if (kind === 'part') { setMsId((dueMs || live)?.id || ''); setAmt(''); }
    else if (kind === 'advance') { setMsId(''); setAmt(''); }
  }, [kind, dueMs?.id, live?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dueMs && kind === 'due') setKind(live ? 'part' : 'advance'); }, [dueMs, live, kind]);

  const send = async (opts = {}) => {
    setBusy(true); setErr(null);
    try {
      await api.post(`/v1/gyms/${gymId}/payments`, { member_id: mem.id, membership_id: msId || null, amount_paise: toPaise(amt), method, reference: method !== 'cash' ? ref || null : null, paid_at: null, note: note || null, confirm_duplicate: !!opts.dup || flag === 'POSSIBLE_DUPLICATE', as_credit: !!opts.credit }, { idempotent: idem.current });
      idem.current = uuid();
      notify({ title: 'Payment recorded', message: `₹${Number(amt).toLocaleString('en-IN')} · ${method.toUpperCase()} · ${mem.name}` });
      onDone();
    } catch (e) {
      idem.current = uuid();
      if (e.code === 'POSSIBLE_DUPLICATE' || e.code === 'OVERPAYMENT') setFlag(e.code); else setErr(e);
    } finally { setBusy(false); }
  };
  const valid = mem && Number(amt) > 0 && !(method === 'upi' && ref.length > 0 && ref.length < 6);
  return <Modal title="Record payment" description="Manually recorded payments are tagged with your name." width={520} onClose={onClose}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button>
      {flag === 'POSSIBLE_DUPLICATE' ? <Button loading={busy} onClick={() => send({ dup: true })}>Yes, record again</Button>
        : flag === 'OVERPAYMENT' ? <Button loading={busy} onClick={() => send({ credit: true })}>Keep extra as credit</Button>
          : <Button loading={busy} disabled={!valid} onClick={() => send()}>Record {inr(Math.round(Number(amt || 0) * 100))}</Button>}</>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {err ? <Alert tone="danger">{err.message}</Alert> : null}
      {flag === 'POSSIBLE_DUPLICATE' ? <Alert tone="warning" title="Possible duplicate">The same amount was recorded for {mem?.name} in the last 10 minutes. Record it again?</Alert> : null}
      {flag === 'OVERPAYMENT' ? <Alert tone="warning" title="More than what’s due">The extra amount can be kept as credit for {mem?.name}’s next renewal.</Alert> : null}
      {initial ? <Select label="Member" value={mem?.id} disabled onChange={() => {}} options={[{ value: mem?.id, label: mem?.name, description: (mem?.plan || '') + (mem?.duePaise ? ' · ' + inr(mem.duePaise) + ' due' : '') }]} /> : <MemberSelect value={mem} onChange={(m) => { setMem(m); setFlag(null); }} />}
      {dueMs ? <Alert tone="warning" title={inr(dueMs.duePaise) + ' pending'}>From {dueMs.plan} plan, started {dueMs.startLabel}.</Alert> : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={lbl}>Type</span><SegmentedControl fullWidth value={kind} onChange={(v) => { setKind(v); setFlag(null); }} options={[{ value: 'due', label: 'Clear due' }, { value: 'full', label: 'Full' }, { value: 'part', label: 'Part' }, { value: 'advance', label: 'Advance' }]} /></div>
      {kind !== 'advance' && memberships.length > 1 ? <Select label="Apply to" value={msId} onChange={setMsId} options={memberships.map((x) => ({ value: x.id, label: x.plan, description: `${x.startLabel} → ${x.endLabel}${x.duePaise ? ' · ' + inr(x.duePaise) + ' due' : ''}` }))} /> : null}
      <Input label="Amount" icon="indian-rupee" value={amt} onChange={(v) => { setAmt(rupeeIn(v)); setFlag(null); }} inputMode="decimal" hint={kind === 'advance' ? 'Kept as credit — applied to the next renewal' : undefined} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={lbl}>Method</span><SegmentedControl fullWidth value={method} onChange={setMethod} options={[{ value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }, { value: 'card', label: 'Card' }, { value: 'bank', label: 'Bank transfer' }]} /></div>
      {method !== 'cash' ? <Input label={method === 'upi' ? 'UPI reference (UTR)' : method === 'card' ? 'Last 4 digits / approval code' : 'NEFT / IMPS reference'} placeholder={method === 'upi' ? '12-digit UTR' : ''} value={ref} onChange={setRef} hint="Helps avoid counting the same payment twice" error={err?.code === 'DUPLICATE_REFERENCE' ? 'This reference was already used for another payment.' : undefined} /> : null}
      <Textarea label="Notes" rows={2} placeholder="Optional" value={note} onChange={setNote} />
    </div>
  </Modal>;
}

// ---------------------------------------------------------------- Freeze
export function FreezeModal({ ms, onClose, onDone }) {
  const { api } = useAuth();
  const { gym } = useDash();
  const notify = useNotify();
  const max = gym?.settings?.max_freeze_days ?? gym?.max_freeze_days;
  const used = ms.frozen_days || ms.freeze_days_used || 0;
  const [from, setFrom] = useState(todayISO());
  const [to, setTo] = useState(addDays(todayISO(), Math.min(14, (max || 15) - used - 1)));
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('travel');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const days = open ? null : Math.max(1, Math.round((new Date(to) - new Date(from)) / 86400000) + 1);
  const freeze = async () => {
    setBusy(true); setErr(null);
    try {
      await api.post(`/v1/memberships/${ms.id}/freeze`, { from_date: from, days, reason, note: null });
      notify({ title: 'Membership frozen', message: open ? `From ${fmtDate(from)} · until you resume` : `${fmtDate(from)} – ${fmtDate(to)} · end date moves by ${days} days` });
      onDone();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return <Modal title="Freeze membership" description={max ? `${ms.plan} allows up to ${max} freeze days. ${used} used.` : `${ms.plan} · the end date moves forward by the frozen days.`} onClose={onClose}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon="snowflake" loading={busy} onClick={freeze}>{open ? 'Freeze' : `Freeze ${days} day${days === 1 ? '' : 's'}`}</Button></>}>
    {err ? <Alert tone="danger" style={{ marginBottom: 14 }}>{err.code === 'FREEZE_LIMIT' ? `That’s more than the ${max ?? ''} freeze days allowed.` : err.message}</Alert> : null}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}><DatePicker label="From" value={from} onChange={setFrom} />{open ? <Input label="To" value="Until resumed" readOnly /> : <DatePicker label="To" value={to} onChange={setTo} />}</div>
    <DS.Switch checked={open} onChange={setOpen} label="Open-ended" description="Freeze until you resume it" style={{ marginTop: 14 }} />
    <Select label="Reason" value={reason} onChange={setReason} options={[{ value: 'travel', label: 'Travel' }, { value: 'medical', label: 'Medical' }, { value: 'other', label: 'Other' }]} style={{ marginTop: 14 }} />
  </Modal>;
}

// ---------------------------------------------------------------- Void
export function VoidModal({ payment, onClose, onDone }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  return <Modal title={`Void ${inr(payment.amount_paise ?? payment.amount * 100)} payment?`} description="Voided payments stay visible in history but stop counting toward totals and dues." onClose={onClose}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={async () => { setBusy(true); try { await api.post(`/v1/payments/${payment.id}/void`, { reason }); notify({ title: 'Payment voided' }); onDone(); } catch (e) { notifyError(notify, e); } finally { setBusy(false); } }}>Void payment</Button></>}>
    <Textarea label="Reason" rows={3} value={reason} onChange={setReason} placeholder="Entered twice by mistake" />
  </Modal>;
}

export { MemberSelect };
