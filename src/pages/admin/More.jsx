import { shortArea } from '../../lib/format';
// Gym profile, notifications (WhatsApp reminders), reports and account settings — built with the same design-system components.
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { addDays, ago, fmtDate, fmtDateTime, phoneIn, todayISO } from '../../lib/format';
import { useDash } from './AdminApp';
import { Boxed, caption, ErrorAlert, inr, inrShort, Loading, notifyError, PageHeader, Panel, useNotify } from './kit';
import { dateLabel, member as normMember, phone10, series } from './model';
import { UpiAccounts } from './Upi';
import PhotoPicker from '../../components/PhotoPicker';
import { GymPhotos } from './GymPhotos';
import { CleanBarChart, CleanLineChart, MixBar } from '../../components/Charts';

const { Button, Input, Select, Textarea, Tabs, Switch, FileUpload, Alert, Badge, Avatar, MemberCard, EmptyState, StatCard, BarChart, LineChart, ProgressBar, SegmentedControl, PhoneInput, Icon, ConfirmDialog, DatePicker } = DS;
const grid2 = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))', gap: 12 };

// ================================================================ Gym profile
const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const DOCS = [['gst_certificate', 'GST certificate', 'GST registration certificate'], ['trade_licence', 'Trade licence', 'Municipal trade / shop & establishment licence'], ['owner_id', 'Owner ID', 'Aadhaar, PAN or passport of the owner']];

function ProfileForm() {
  const { api } = useAuth();
  const { gymId, gym, reloadGym, can } = useDash();
  const isOwner = can('settings.manage');
  const notify = useNotify();
  const g = gym || {};
  const [f, setF] = useState({ name: g.name || '', phone: phone10(g.phone), email: g.email || '', gstin: g.gstin || '', address_line: g.address_line || '', area: g.area || '', city: g.city || '', state: g.state || '', pincode: g.pincode || '', lat: g.lat ?? '', lng: g.lng ?? '' });
  const [logo, setLogo] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, phone: f.phone ? phoneIn(f.phone) : null, gstin: f.gstin ? f.gstin.toUpperCase() : null, lat: f.lat === '' ? null : Number(f.lat), lng: f.lng === '' ? null : Number(f.lng) };
      Object.keys(body).forEach((k) => body[k] === '' && (body[k] = null));
      if (logo) body.logo_key = await api.upload(logo, 'gym_logo');
      await api.patch(`/v1/gyms/${gymId}`, body);
      notify({ title: 'Gym profile saved' }); setLogo(null); reloadGym(true);
    } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  const ro = !isOwner;
  const [locBusy, setLocBusy] = useState(false);
  const hasLoc = f.lat !== '' && f.lng !== '' && !Number.isNaN(Number(f.lat)) && !Number.isNaN(Number(f.lng));
  const locDirty = String(f.lat) !== String(g.lat ?? '') || String(f.lng) !== String(g.lng ?? '');
  const useHere = () => {
    if (!navigator.geolocation) { notify({ tone: 'danger', title: 'Location isn’t available on this device' }); return; }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setLocBusy(false); setF((x) => ({ ...x, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })); notify({ title: 'Location captured', message: `Accurate to about ${Math.round(p.coords.accuracy)} m. Press Save profile.` }); },
      () => { setLocBusy(false); notify({ tone: 'danger', title: 'Couldn’t get your location', message: 'Allow location for this site in the browser and try again.' }); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };
  return <Panel><div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 620 }}>
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
      {isOwner ? <PhotoPicker square value={logo} currentUrl={g.logo_url} onChange={(v) => setLogo(v === 'remove' ? null : v)} name={g.name} label="Gym logo" hint="Shown on receipts, passes and your Explore listing" /> : <Avatar name={g.name} src={g.logo_url} size={64} square />}
    </div>
    <div style={grid2}>
      <Input label="Gym name" value={f.name} onChange={set('name')} readOnly={ro} />
      <PhoneInput label="Gym phone" value={f.phone} onChange={set('phone')} size="md" disabled={ro} />
      <Input label="Email" type="email" value={f.email} onChange={set('email')} readOnly={ro} />
      <Input label="GSTIN" value={f.gstin} onChange={(v) => set('gstin')(v.toUpperCase())} maxLength={15} hint="Printed on receipts" readOnly={ro} />
    </div>
    <Input label="Address" value={f.address_line} onChange={set('address_line')} readOnly={ro} />
    <div style={grid2}>
      <Input label="Area" value={f.area} onChange={set('area')} readOnly={ro} />
      <Input label="City" value={f.city} onChange={set('city')} readOnly={ro} />
      <Input label="State" value={f.state} onChange={set('state')} readOnly={ro} />
      <Input label="Pincode" value={f.pincode} onChange={(v) => set('pincode')(v.replace(/\D/g, ''))} maxLength={6} readOnly={ro} />
    </div>
    <div style={{ border: '1px solid ' + (hasLoc ? 'var(--border-default)' : 'var(--amber-600)'), background: hasLoc ? 'var(--grey-25)' : 'var(--amber-50)', borderRadius: 'var(--box-r, 14px)', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <span style={{ width: 40, height: 40, borderRadius: 'var(--box-r, 12px)', background: hasLoc ? 'var(--grey-900)' : 'var(--amber-600)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="map-pin" size={20} color="#fff" /></span>
        <span style={{ flex: '1 1 220px', display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span style={{ font: '600 15px/1.25 var(--font-sans)' }}>Gym location {hasLoc ? null : <span style={{ color: 'var(--amber-700)', fontWeight: 500 }}>· not set</span>}</span>
          <span style={caption}>{hasLoc ? `Pinned at ${Number(f.lat).toFixed(5)}, ${Number(f.lng).toFixed(5)}${locDirty ? ' — press Save profile to keep it' : ''}` : 'Needed for your pin on the Explore map and for check-in at the gym. Stand inside the gym and press the button.'}</span>
        </span>
        {isOwner ? <Button icon="locate-fixed" loading={locBusy} onClick={useHere}>{hasLoc ? 'Update to current location' : 'Use current location'}</Button> : null}
      </div>
      {hasLoc ? <a href={`https://www.google.com/maps?q=${f.lat},${f.lng}`} target="_blank" rel="noreferrer" style={{ font: '500 13px/1 var(--font-sans)', color: 'var(--grey-900)', alignSelf: 'flex-start' }}>Check the pin on Google Maps</a> : null}
      {isOwner ? <details><summary style={{ font: '500 13px/1.4 var(--font-sans)', color: 'var(--grey-600)', cursor: 'pointer' }}>Enter coordinates by hand</summary><div style={{ ...grid2, marginTop: 10 }}><Input label="Latitude" value={String(f.lat)} onChange={set('lat')} placeholder="17.461500" /><Input label="Longitude" value={String(f.lng)} onChange={set('lng')} placeholder="78.365700" /></div></details> : null}
    </div>
    {isOwner ? <div><Button loading={busy} onClick={save}>Save profile</Button></div> : <Alert tone="info">You need the “settings.manage” permission to edit the profile.</Alert>}
  </div></Panel>;
}

function Hours() {
  const { api } = useAuth();
  const { gymId, gym, reloadGym, can } = useDash();
  const isOwner = can('settings.manage');
  const notify = useNotify();
  const init = gym?.hours || {};
  // API shape: { mon: [["06:00","22:00"]], sun: [] } — an empty list means closed. Older objects are read too.
  const [h, setH] = useState(() => Object.fromEntries(DAYS.map(([k]) => {
    const v = init[k]; const o = Array.isArray(v) ? v[0] : v;
    const pair = Array.isArray(o) ? o : o ? [o.open, o.close] : null;
    return [k, { open: pair?.[0] || '06:00', close: pair?.[1] || '22:00', closed: k in init && (v === null || (Array.isArray(v) && !v.length) || o?.closed === true) }];
  })));
  const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); try { await api.patch(`/v1/gyms/${gymId}`, { hours: Object.fromEntries(DAYS.map(([k]) => [k, h[k].closed ? [] : [[h[k].open, h[k].close]]])) }); notify({ title: 'Opening hours saved' }); reloadGym(true); } catch (e) { notifyError(notify, e); } finally { setBusy(false); } };
  const time = (k, which) => <input type="time" disabled={!isOwner} value={h[k][which]} onChange={(e) => setH({ ...h, [k]: { ...h[k], [which]: e.target.value } })} style={{ height: 36, padding: '0 10px', border: '1px solid var(--border-default)', borderRadius: 'var(--ctl-r, 10px)', font: 'var(--type-body-s)', background: '#fff' }} />;
  return <Panel title="Opening hours" action={isOwner ? <Button size="sm" loading={busy} onClick={save}>Save hours</Button> : null} pad={0}>
    <div style={{ padding: '8px 0' }}>{DAYS.map(([k, l], i) => <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 20px', borderTop: i ? '1px solid var(--border-subtle)' : 'none', flexWrap: 'wrap' }}>
      <span style={{ width: 110, font: '500 14px/1.2 var(--font-sans)' }}>{l}</span>
      <Switch checked={!h[k].closed} disabled={!isOwner} onChange={(v) => setH({ ...h, [k]: { ...h[k], closed: !v } })} label={h[k].closed ? 'Closed' : 'Open'} />
      {!h[k].closed ? <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--grey-500)', font: 'var(--type-body-s)' }}>{time(k, 'open')} to {time(k, 'close')}</span> : null}
    </div>)}</div>
  </Panel>;
}

function Rules() {
  const { api } = useAuth();
  const { gymId, gym, reloadGym, can } = useDash();
  const isOwner = can('settings.manage');
  const notify = useNotify();
  const s = gym?.settings || {};
  const [f, setF] = useState({ cd: String(s.checkin_cooldown_min ?? 120), fz: String(s.max_freeze_days ?? 15), footer: s.receipt_footer || '', tz: gym?.timezone || 'Asia/Kolkata' });
  const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); try { await api.patch(`/v1/gyms/${gymId}`, { timezone: f.tz, settings: { checkin_cooldown_min: Number(f.cd), max_freeze_days: Number(f.fz), receipt_footer: f.footer || null } }); notify({ title: 'Settings saved' }); reloadGym(true); } catch (e) { notifyError(notify, e); } finally { setBusy(false); } };
  return <Panel><div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 760 }}>
    <div style={grid2}>
      <Select label="Check-in cooldown" value={f.cd} onChange={(v) => setF({ ...f, cd: v })} disabled={!isOwner} options={['30', '60', '120', '180', '240', '720'].map((v) => ({ value: v, label: Number(v) < 60 ? `${v} minutes` : `${Number(v) / 60} hour${v === '60' ? '' : 's'}` }))} hint="A second scan within this window shows “Already checked in”" />
      <Select label="Freeze policy" value={f.fz} onChange={(v) => setF({ ...f, fz: v })} disabled={!isOwner} options={[['0', 'No freezing'], ['7', 'Up to 7 days'], ['15', 'Up to 15 days'], ['30', 'Up to 30 days'], ['60', 'Up to 60 days']].map(([value, label]) => ({ value, label }))} hint="Total across all freezes on one membership" />
      <Select label="Timezone" value={f.tz} onChange={(v) => setF({ ...f, tz: v })} disabled={!isOwner} options={['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Colombo']} />
    </div>
    <Textarea label="Receipt footer" rows={3} value={f.footer} onChange={(v) => setF({ ...f, footer: v })} placeholder="Thank you for training with us. Fees once paid are non-refundable." disabled={!isOwner} />
    {isOwner ? <div><Button loading={busy} onClick={save}>Save settings</Button></div> : null}
  </div></Panel>;
}

function Verification() {
  const { api } = useAuth();
  const { gymId, reloadGym } = useDash();
  const notify = useNotify();
  const v = useApi(() => api.get(`/v1/gyms/${gymId}/verification`), [gymId]);
  const [up, setUp] = useState({});
  const docs = v.data?.documents || [];
  const docFor = (t) => (Array.isArray(docs) ? docs.filter((d) => d.type === t).slice(-1)[0] : docs[t]);
  const status = v.data?.status;
  const upload = async (type, file) => {
    if (!file) return;
    const isPdf = /pdf/.test(file.type || '') || /\.pdf$/i.test(file.name || ''); // photos are shrunk before upload
    if (isPdf ? file.size > 5 * 1024 * 1024 : file.size > 40 * 1024 * 1024) { setUp({ ...up, [type]: { error: isPdf ? 'PDFs must be 5 MB or smaller. Take a photo of the document instead.' : 'This photo is too large (max 40 MB).', name: file.name } }); return; }
    setUp({ ...up, [type]: { busy: true, name: file.name } });
    try { const key = await api.upload(file, 'gym_document'); await api.post(`/v1/gyms/${gymId}/documents`, { type, file_key: key }); setUp((u) => ({ ...u, [type]: null })); notify({ title: 'Document uploaded', message: file.name }); v.reload(true); reloadGym(true); } catch (e) { setUp((u) => ({ ...u, [type]: { error: e.message, name: file.name } })); }
  };
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 760 }}>
    <ErrorAlert error={v.error} onRetry={v.reload} />
    {status ? <Alert tone={status === 'active' || status === 'approved' ? 'success' : status === 'rejected' || status === 'suspended' ? 'danger' : 'warning'} title={status === 'active' || status === 'approved' ? 'Verified' : status === 'rejected' ? 'Verification rejected' : status === 'suspended' ? 'Suspended' : 'Verification pending'}>
      {status === 'pending' ? 'We check every gym before members can see it — usually within 24 hours.' : v.data?.rejection_reason || v.data?.reason || 'Your gym is live. Members log in to the app with their number to get their QR.'}
    </Alert> : null}
    <Panel title="Gym photos"><GymPhotos api={api} gymId={gymId} onChange={() => v.reload(true)} /></Panel>
    {v.loading && !v.data ? <Loading /> : DOCS.map(([type, label, hint]) => {
      const d = docFor(type); const u = up[type];
      return <Panel key={type} title={label} action={d ? <Badge size="sm" dot tone={d.status === 'rejected' ? 'danger' : d.status === 'approved' ? 'success' : 'neutral'}>{d.status ? d.status[0].toUpperCase() + d.status.slice(1) : 'Uploaded'}</Badge> : null}>
        {u?.busy ? <FileUpload state="uploading" fileName={u.name} progress={50} /> : u?.error ? <FileUpload state="error" fileName={u.name} error={u.error} onRemove={() => setUp({ ...up, [type]: null })} /> : d ? <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Icon name="file-check" size={18} /><span style={{ flex: 1, font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Uploaded {fmtDateTime(d.created_at || d.uploaded_at)}</span><label style={{ cursor: 'pointer' }}><input type="file" hidden accept="application/pdf,image/jpeg,image/png" onChange={(e) => upload(type, e.target.files?.[0])} /><span style={{ font: '500 13px/1 var(--font-sans)', textDecoration: 'underline' }}>Replace</span></label></div> : <FileUpload compact title="Upload document" hint={`${hint} · photo, or PDF up to 5 MB`} accept="application/pdf,image/jpeg,image/png" onFile={(file) => upload(type, file)} />}
      </Panel>;
    })}
  </div>;
}

const AMENITIES = ['AC', 'Parking', 'Lockers', 'Showers', 'Steam', 'Sauna', 'Personal training', 'Group classes', 'Cardio', 'Free weights', 'CrossFit', 'Zumba', 'Yoga', 'Women-only hours', 'Supplements', 'Wi-Fi'];

function ListingTab() {
  const { api } = useAuth();
  const { gymId, gym, reloadGym, can } = useDash();
  const notify = useNotify();
  const edit = can('settings.manage');
  const s = gym?.settings || {};
  const [f, setF] = useState(() => ({ listed: s.explore_listed !== false, visits: s.visits_enabled !== false, about: s.about || '', note: s.visit_note || '', amenities: Array.isArray(s.amenities) ? s.amenities : [] }));
  const [busy, setBusy] = useState(false);
  const photos = useApi(() => api.get(`/v1/gyms/${gymId}/photos`), [gymId]);
  const nPhotos = items(photos.data).filter((x) => !x.missing).length;
  const save = async () => {
    setBusy(true);
    try { await api.patch(`/v1/gyms/${gymId}`, { settings: { explore_listed: f.listed, visits_enabled: f.visits, about: f.about.trim() || null, visit_note: f.note.trim() || null, amenities: f.amenities } }); notify({ title: 'Listing saved', message: f.listed ? 'Shown in DUMBBEL Explore' : 'Hidden from Explore' }); reloadGym(true); } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  const checks = [
    [gym?.status === 'active', 'Gym approved', 'Only approved gyms appear in Explore.'],
    [gym?.lat != null && gym?.lng != null, 'Location set', 'Needed to show your pin on the map — set it in Check-in QR → Rules & location.'],
    [nPhotos >= 3, `Photos (${nPhotos || 0})`, 'Listings with good photos get far more visits.'],
    [!!f.about.trim(), 'Description', 'Tell people what makes your gym special.'],
  ];
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 760 }}>
    <Panel title="DUMBBEL Explore listing"><div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <span style={caption}>People near you find gyms on a map in the DUMBBEL app, see your photos and prices, and book a free visit. You get a notification and confirm it under Visit requests.</span>
      {checks.every(([ok]) => ok) ? <span style={{ display: 'flex', alignItems: 'center', gap: 8, font: '500 14px/1.2 var(--font-sans)', color: 'var(--green-700)' }}><Icon name="circle-check" size={16} color="var(--green-700)" />Your listing is complete</span> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,220px),1fr))', gap: 8 }}>{checks.filter(([ok]) => !ok).map(([ok, t, hint]) => <div key={t} style={{ display: 'flex', gap: 10, padding: 12, border: '1px solid var(--border-default)', borderRadius: 'var(--box-r, 12px)' }}><Icon name={ok ? 'circle-check' : 'circle-alert'} size={18} color={ok ? 'var(--green-700)' : 'var(--amber-700)'} /><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 14px/1.2 var(--font-sans)' }}>{t}</span>{!ok ? <span style={caption}>{hint}</span> : null}</span></div>)}</div>}
      <Switch checked={f.listed} disabled={!edit} onChange={(v) => setF({ ...f, listed: v })} label="Show my gym in DUMBBEL Explore" />
      <Switch checked={f.visits} disabled={!edit || !f.listed} onChange={(v) => setF({ ...f, visits: v })} label="Let people book a free visit / trial" />
      <Textarea label="About your gym" rows={4} value={f.about} disabled={!edit} onChange={(v) => setF({ ...f, about: v.slice(0, 1500) })} placeholder="8,000 sq ft floor, imported equipment, certified trainers, separate ladies’ section…" />
      <Input label="Note shown when booking" value={f.note} disabled={!edit} onChange={(v) => setF({ ...f, note: v.slice(0, 300) })} placeholder="Bring sports shoes and an ID. Ask for the trainer on duty." />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Amenities</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{AMENITIES.map((a) => <DS.FilterChip key={a} label={a} active={f.amenities.includes(a)} onClick={() => edit && setF({ ...f, amenities: f.amenities.includes(a) ? f.amenities.filter((x) => x !== a) : [...f.amenities, a] })} />)}</div><span style={caption}>Facilities from your plans are shown too.</span></div>
      {edit ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Button loading={busy} onClick={save}>Save listing</Button>{gym?.status === 'active' && f.listed ? <Button variant="outline" icon="external-link" onClick={() => window.open(`/member/explore/${gymId}`, '_blank')}>Preview in app</Button> : null}</div> : <span style={caption}>You need settings access to edit the listing.</span>}
    </div></Panel>
    <Panel title="Photos"><GymPhotos api={api} gymId={gymId} onChange={() => photos.reload(true)} /></Panel>
  </div>;
}

function PhotosTab() {
  const { api } = useAuth();
  const { gymId, reloadGym } = useDash();
  return <div style={{ maxWidth: 760 }}><Panel title="Gym photos"><GymPhotos api={api} gymId={gymId} onChange={() => reloadGym?.(true)} /></Panel></div>;
}

function Branches() {
  const { api } = useAuth();
  const { gymId, isOwner, setGymId, gyms } = useDash();
  const notify = useNotify();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/branches`), [gymId]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', area: '', city: '', address_line: '', pincode: '', code_prefix: '', copy_plans: true, copy_settings: true });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const create = async () => {
    setBusy(true);
    try { await api.post(`/v1/gyms/${gymId}/branches`, { ...f, code_prefix: f.code_prefix ? f.code_prefix.toUpperCase() : null, pincode: f.pincode || null }); notify({ title: 'Branch created', message: `${f.name} · pending approval` }); setOpen(false); q.reload(true); } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  const list = items(q.data);
  const accessible = new Set(gyms.map((g) => g.id));
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 760 }}>
    <ErrorAlert error={q.error} onRetry={q.reload} />
    <Panel title="Branches" pad={0} action={isOwner ? <Button size="sm" icon="plus" onClick={() => setOpen(true)}>Add branch</Button> : null}>
      <div style={{ padding: '6px 0' }}>{q.loading && !q.data ? <Loading /> : list.map((b, i) => { const has = b.has_access ?? b.me?.has_access ?? accessible.has(b.id); return <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px', borderTop: i ? '1px solid var(--border-subtle)' : 'none' }}>
        <Icon name="map-pin" size={18} color="var(--grey-500)" />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 14px/1.2 var(--font-sans)' }}>{b.name}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{[b.area, b.city].filter(Boolean).join(', ') || '—'}{b.counts?.members != null ? ` · ${b.counts.members} members` : ''}</span></span>
        <Badge size="sm" dot tone={b.status === 'active' ? 'success' : b.status === 'pending' ? 'warning' : 'danger'}>{b.status ? b.status[0].toUpperCase() + b.status.slice(1) : '—'}</Badge>
        {b.id === gymId ? <Badge size="sm" tone="inverse">Current</Badge> : has && accessible.has(b.id) ? <Button size="sm" variant="secondary" onClick={() => setGymId(b.id)}>Switch</Button> : <span style={{ font: 'var(--type-caption)', color: 'var(--grey-400)' }}>{has ? 'Sign in again to open' : 'No access'}</span>}
      </div>; })}</div>
    </Panel>
    <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Each branch has its own plans, members and check-ins. New branches start as pending until the DUMBBEL.fit team approves them.</span>
    {open ? <DS.Drawer title="Add branch" subtitle="Starts as pending until approved" onClose={() => setOpen(false)} width={480} footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} disabled={!f.name.trim()} onClick={create}>Create branch</Button></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Input label="Branch name" value={f.name} onChange={set('name')} placeholder="Iron Republic · Gachibowli" autoFocus />
        <div style={grid2}><Input label="Area" value={f.area} onChange={set('area')} /><Input label="City" value={f.city} onChange={set('city')} /></div>
        <Input label="Address" value={f.address_line} onChange={set('address_line')} />
        <div style={grid2}><Input label="Pincode" value={f.pincode} onChange={(v) => set('pincode')(v.replace(/\D/g, ''))} maxLength={6} /><Input label="Member code prefix" value={f.code_prefix} onChange={(v) => set('code_prefix')(v.replace(/[^a-z]/gi, ''))} maxLength={5} placeholder="IRG" /></div>
        <Switch checked={f.copy_plans} onChange={set('copy_plans')} label="Copy plans from this branch" />
        <Switch checked={f.copy_settings} onChange={set('copy_settings')} label="Copy settings (hours, rules, receipts)" />
      </div>
    </DS.Drawer> : null}
  </div>;
}

// ================================================================ Delete gym (owner asks, the DUMBBEL team deletes)
const normName = (x) => String(x || '').trim().replace(/\s+/g, ' ').toLowerCase();
function DeleteGym() {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const notify = useNotify();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/deletion-request`), [gymId]);
  const [reason, setReason] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  if (q.loading && !q.data) return <Boxed><Loading /></Boxed>;
  if (q.error) return <ErrorAlert error={q.error} onRetry={q.reload} />;
  const r = q.data?.request;
  const g = q.data?.gym || {};
  const pending = r?.status === 'pending';
  const nameOk = normName(name) === normName(gym?.name);
  const send = async () => {
    setBusy(true);
    try { await api.post(`/v1/gyms/${gymId}/deletion-request`, { reason: reason.trim(), confirm_name: name }); notify({ title: 'Request sent', message: 'The DUMBBEL.fit team will contact you before deleting.' }); setAsk(false); setReason(''); setName(''); q.reload(true); } catch (e) { setAsk(false); notifyError(notify, e); } finally { setBusy(false); }
  };
  const withdraw = async () => {
    setBusy(true);
    try { await api.del(`/v1/gyms/${gymId}/deletion-request`); notify({ title: 'Request withdrawn', message: 'Your gym stays as it is.' }); q.reload(true); } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  const line = (n, one, many) => `${Number(n || 0).toLocaleString('en-IN')} ${n === 1 ? one : many}`;
  const goes = [
    line(g.members, 'member', 'members') + (g.active_memberships ? ` (${line(g.active_memberships, 'with an active plan', 'with active plans')})` : ''),
    `${line(g.payments, 'payment', 'payments')} · ${inr(g.payments_paise || 0)} recorded`,
    'All check-ins, plans, memberships, receipts, notes and imports',
    `${line(g.staff, 'staff login', 'staff logins')} for this gym`,
    'Gym photos, logo, documents and the check-in QR',
    ...(g.whatsapp_linked ? ['The WhatsApp link (your number is unlinked)'] : []),
  ];
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, alignItems: 'start' }}>
    <Panel title={pending ? 'Deletion requested' : 'Delete this gym'}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {pending ? <>
          <Alert tone="warning" title={`Sent ${fmtDateTime(r.created_at)}`}>The DUMBBEL.fit team will call you to confirm before anything is deleted. Your gym keeps working normally until then.</Alert>
          <div style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Your reason: “{r.reason}”</div>
          <div><Button variant="outline" loading={busy} onClick={withdraw}>Withdraw request</Button></div>
        </> : <>
          {r?.status === 'rejected' ? <Alert tone="info" title="Your last request was not carried out">{r.decision_note || 'Contact DUMBBEL.fit support for details.'}</Alert> : null}
          <p style={{ margin: 0, font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Only the owner can ask. The DUMBBEL.fit team checks with you and then deletes the gym. A copy is kept by DUMBBEL.fit in case of disputes; nothing stays in your dashboard. You can register a gym again afterwards and start fresh.</p>
          <Textarea label="Why are you leaving?" rows={3} value={reason} onChange={setReason} placeholder="For example: closing the gym, moving to another software" />
          <Input label={`Type the gym name to confirm: ${gym?.name || ''}`} value={name} onChange={setName} error={name && !nameOk ? 'The name doesn’t match yet' : undefined} />
          <div><Button variant="danger" icon="trash-2" disabled={!nameOk || reason.trim().length < 3} onClick={() => setAsk(true)}>Request deletion</Button></div>
        </>}
      </div>
    </Panel>
    <Panel title="What gets deleted">
      <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, font: 'var(--type-body-s)' }}>{goes.map((x) => <li key={x}>{x}</li>)}</ul>
      <p style={{ margin: '14px 0 0', font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Members who use the DUMBBEL.fit app keep their own account and can join another gym. Download any reports you need first.</p>
    </Panel>
    {ask ? <ConfirmDialog tone="danger" title={`Ask to delete ${gym?.name}?`} message="The DUMBBEL.fit team will confirm with you before deleting. You can withdraw until then." confirmLabel="Send request" loading={busy} onCancel={() => setAsk(false)} onConfirm={send} /> : null}
  </div>;
}

export function GymProfile() {
  const { gym, isOwner, can } = useDash();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || 'profile';
  return <div data-screen-label="Dashboard / Gym profile">
    <PageHeader title="Gym profile" subtitle={[gym?.name, [shortArea(gym?.area, gym?.name), gym?.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ')} />
    <Tabs value={tab} onChange={(v) => setSp({ tab: v }, { replace: true })} items={[{ id: 'profile', label: 'Profile' }, { id: 'hours', label: 'Opening hours' }, { id: 'rules', label: 'Rules & receipts' }, ...(can('payments.view') ? [{ id: 'upi', label: 'UPI' }] : []), { id: 'branches', label: 'Branches' }, { id: 'listing', label: 'Listing' }, ...(isOwner || can('settings.manage') ? [{ id: 'photos', label: 'Photos' }] : []), ...(isOwner ? [{ id: 'verification', label: 'Verification' }, { id: 'delete', label: 'Delete gym' }] : [])]} style={{ marginBottom: 20 }} />
    {tab === 'profile' ? <ProfileForm key={gym?.updated_at || gym?.id} /> : null}
    {tab === 'hours' ? <Hours key={gym?.updated_at || gym?.id} /> : null}
    {tab === 'rules' ? <Rules key={gym?.updated_at || gym?.id} /> : null}
    {tab === 'upi' ? <UpiAccounts /> : null}
    {tab === 'branches' ? <Branches /> : null}
    {tab === 'listing' ? <ListingTab key={gym?.updated_at || gym?.id} /> : null}
    {tab === 'photos' ? <PhotosTab /> : null}
    {tab === 'verification' && isOwner ? <Verification /> : null}
    {tab === 'delete' && isOwner ? <DeleteGym /> : null}
  </div>;
}

// ================================================================ Notifications (WhatsApp reminders)
export function Notifications() {
  const { api } = useAuth();
  const { gymId, canPay } = useDash();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const type = sp.get('type') || 'expiring';
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/reminders`, { type }), [gymId, type]);
  const [sent, setSent] = useState({});
  const list = items(q.data).length ? items(q.data) : q.data?.reminders || q.data?.links || [];
  const T = { expiring: ['Expiring soon', 'Members whose plan ends in the next few days.'], dues: ['Dues pending', 'Members with an unpaid balance.'], away: ['Away 14+ days', 'Active plan, no visit in 14 days.'] };
  return <div data-screen-label="Dashboard / Notifications">
    <PageHeader title="Notifications" subtitle="One-tap WhatsApp reminders with ready-made messages. You send them from your own WhatsApp." />
    <Tabs value={type} onChange={(v) => { setSp({ type: v }, { replace: true }); setSent({}); }} items={Object.keys(T).filter((k) => k !== 'dues' || canPay).map((id) => ({ id, label: T[id][0], count: id === type ? list.length || undefined : undefined }))} style={{ marginBottom: 20 }} />
    <ErrorAlert error={q.error} onRetry={q.reload} />
    <Panel pad={0} title={T[type][1]}>
      <div style={{ padding: '8px 0' }}>{q.loading && !q.data ? <Loading /> : list.length ? list.map((r, i) => {
        const m = normMember({ ...(r.member || r), id: r.member_id || r.member?.id || r.id });
        const link = r.whatsapp_url || r.url || r.link || r.wa_link;
        const k = m.id || i;
        const detail = type === 'expiring' ? `ends ${fmtDate(r.end_date || m.endISO)}` : type === 'dues' ? `${inr(r.due_paise ?? m.duePaise)} due` : `last seen ${r.last_visit_at || m.lastVisitAt ? ago(r.last_visit_at || m.lastVisitAt) : 'never'}`;
        return <MemberCard key={k} name={m.name} photo={m.photo} plan={m.plan !== '—' ? m.plan : undefined} lastVisit={detail} onClick={() => m.id && nav(`/admin/members/${m.id}`)}
          trailing={link ? <Button size="sm" variant={sent[k] ? 'secondary' : 'primary'} icon={sent[k] ? 'check' : 'message-circle'} onClick={(e) => { e.stopPropagation(); window.open(link, '_blank'); setSent((s) => ({ ...s, [k]: true })); }}>{sent[k] ? 'Opened' : 'WhatsApp'}</Button> : null} />;
      }) : <EmptyState compact icon="bell-off" title="Nobody to remind" description="No members match this reminder right now." />}</div>
    </Panel>
  </div>;
}

// ================================================================ Reports & analytics
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function Reports() {
  const { api } = useAuth();
  const { gymId } = useDash();
  const nav = useNavigate();
  const [span, setSpan] = useState('6M');
  const t = todayISO();
  const data = useApi(async () => {
    const [Y, M, D] = t.split('-').map(Number);
    const months = Array.from({ length: 12 }, (_, k) => { const d = new Date(Date.UTC(Y, M - 12 + k, 1)); const y = d.getUTCFullYear(); const m = d.getUTCMonth(); return { label: MON[m], from: `${y}-${String(m + 1).padStart(2, '0')}-01`, to: k === 11 ? t : new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10) }; });
    const lmFirst = new Date(Date.UTC(Y, M - 2, 1));
    const lmLast = new Date(Date.UTC(Y, M - 1, 0)).getUTCDate();
    const lmFrom = lmFirst.toISOString().slice(0, 10);
    const lmTo = new Date(Date.UTC(lmFirst.getUTCFullYear(), lmFirst.getUTCMonth(), Math.min(D, lmLast))).toISOString().slice(0, 10);
    const [st, members, stats, lmSame] = await Promise.all([
      api.get(`/v1/gyms/${gymId}/payments/stats`, { range: '12m', group: 'month' }),
      api.get(`/v1/gyms/${gymId}/members`, { limit: 1 }).catch(() => ({})),
      api.get(`/v1/gyms/${gymId}/checkins/stats`, { range: 'month' }).catch(() => ({})),
      api.get(`/v1/gyms/${gymId}/payments`, { from: lmFrom, to: lmTo, status: 'recorded', limit: 1 }).catch(() => null),
    ]);
    const pt = (k) => (st.series || []).find((x) => String(x.start || x.period).slice(0, 7) === k);
    const keys = months.map((m) => m.from.slice(0, 7));
    const rev = keys.map((k) => pt(k)?.collected_paise || 0);
    const cur = pt(keys[11]) || {};
    const methods = ['upi', 'cash', 'card', 'bank'].map((m) => cur.by_method?.[m] || 0);
    const src = ['manual', 'app', 'import'].map((x) => cur.by_source?.[x] || 0);
    const lmSamePaise = typeof lmSame?.totals?.total_paise === 'number' ? lmSame.totals.total_paise : undefined;
    return { months: months.map((m) => m.label), rev, methods, counts: members?.counts || {}, stats, src, lmSamePaise };
  }, [gymId]);
  const d = data.data;
  if (data.loading && !d) return <><PageHeader title="Reports & analytics" /><Boxed><Loading /></Boxed></>;
  const c = d?.counts || {};
  const n = span === '12M' ? 12 : 6;
  const revSlice = (d?.rev || []).slice(-n);
  const monSlice = (d?.months || []).slice(-n);
  const monthTotal = d?.rev?.[11] || 0;
  const periodTotal = revSlice.reduce((a, b) => a + b, 0);
  const nzMonths = revSlice.filter((v) => v > 0);
  const avgMonth = nzMonths.length ? Math.round(periodTotal / nzMonths.length) : 0;
  const bestMonth = Math.max(0, ...revSlice);
  const bestIdx = bestMonth > 0 ? revSlice.indexOf(bestMonth) : -1;
  const lm = d?.lmSamePaise;
  const delta = lm ? Math.round(((monthTotal - lm) / lm) * 100) : null;
  const fmtAxisInr = (v) => (v >= 1e5 ? '₹' + (v / 1e5).toFixed(1).replace(/\.0$/, '') + 'L' : v >= 1e3 ? '₹' + (v / 1e3).toFixed(0) + 'k' : '₹' + Math.round(v));
  const fmtFullInr = (v) => '₹' + Math.round(v).toLocaleString('en-IN');

  const methodItems = [
    { key: 'upi', label: 'UPI', value: d?.methods?.[0] || 0, color: '#111112' },
    { key: 'cash', label: 'Cash', value: d?.methods?.[1] || 0, color: '#6E6E73' },
    { key: 'card', label: 'Card', value: d?.methods?.[2] || 0, color: '#AEAEB2' },
    { key: 'bank', label: 'Bank transfer', value: d?.methods?.[3] || 0, color: '#D2D2D7' },
  ];
  const statusItems = [
    ['active', 'Active', '#1E8E52'],
    ['expiring', 'Expiring (7d)', '#D97706'],
    ['expired', 'Expired', '#D3271B'],
    ['frozen', 'Frozen', '#1F64D6'],
    ['no_plan', 'No plan', '#AEAEB2'],
  ].filter(([k]) => c[k] !== undefined).map(([key, label, color]) => ({ key, label, value: c[key] || 0, color }));

  const days = series(d?.stats?.by_day, dateLabel);
  const totalCheckins = d?.stats?.total ?? d?.stats?.totals?.total ?? 0;
  const activeDays = days.filter((x) => x.value > 0).length;
  const avgCheckins = activeDays ? Math.round(totalCheckins / activeDays) : 0;

  return <div data-screen-label="Dashboard / Reports">
    <PageHeader title="Reports & analytics" subtitle={`Last ${n} months · ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}`} />
    <ErrorAlert error={data.error} onRetry={data.reload} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,180px),1fr))', gap: 12, marginBottom: 16 }}>
      <StatCard label="Collected this month" value={inr(monthTotal)} delta={delta !== null ? `${delta >= 0 ? '+' : ''}${delta}%` : undefined} trend={delta === null ? 'flat' : delta >= 0 ? 'up' : 'down'} hint={lm ? `vs ${inr(lm)} same days last month` : 'this month so far'} variant="inverse" />
      <StatCard label={`${n}-month revenue`} value={inrShort(periodTotal)} hint={avgMonth ? `avg ${inrShort(avgMonth)} / month` : undefined} trend="flat" />
      <StatCard label="Members" value={(c.all ?? 0).toLocaleString('en-IN')} hint={c.active !== undefined ? `${c.active} active${c.not_on_app ? ` · ${c.not_on_app} not on app` : ''}` : undefined} trend="flat" onClick={() => nav('/admin/members')} />
      <StatCard label="Check-ins this month" value={totalCheckins.toLocaleString('en-IN')} hint={d?.stats?.unique_members !== undefined ? `${d.stats.unique_members} unique · ${avgCheckins}/day avg` : undefined} trend="flat" onClick={() => nav('/admin/attendance')} />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, marginBottom: 16 }}>
      <Panel title="Revenue by month" action={<SegmentedControl size="sm" options={['6M', '12M']} value={span} onChange={setSpan} />}>
        <div className="dbf-ch-kpis">
          <div className="dbf-ch-kpi"><span>Period total</span><b>{inr(periodTotal)}</b></div>
          <div className="dbf-ch-kpi"><span>Monthly avg</span><b>{inr(avgMonth)}</b></div>
          {bestIdx >= 0 ? <div className="dbf-ch-kpi"><span>Best ({monSlice[bestIdx]})</span><b>{inr(bestMonth)}</b></div> : null}
        </div>
        <CleanBarChart height={210} data={monSlice.map((l, i) => ({ label: l, value: Math.round((revSlice[i] || 0) / 100) }))} highlightIndex={monSlice.length - 1} highlightTag="This month" showAvg format={fmtFullInr} axisFormat={fmtAxisInr} />
      </Panel>
      <Panel title="Collections by method · this month">
        <MixBar items={methodItems} format={(v) => inr(v)} />
        <div style={{ display: 'flex', gap: 20, marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-subtle)', font: 'var(--type-body-s)', flexWrap: 'wrap' }}>
          {[['Recorded by gym', 0], ['Via DUMBBEL.fit', 1], ['Imported', 2]].map(([l, i]) => (
            <div key={l} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ color: 'var(--grey-500)', fontSize: 12 }}>{l}</span>
              <span className="tabular" style={{ font: '600 16px/1 var(--font-display)' }}>{inr(d?.src?.[i] || 0)}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16 }}>
      <Panel title="Daily check-ins · this month">
        <div className="dbf-ch-kpis">
          <div className="dbf-ch-kpi"><span>Total check-ins</span><b>{totalCheckins.toLocaleString('en-IN')}</b></div>
          <div className="dbf-ch-kpi"><span>Unique members</span><b>{(d?.stats?.unique_members ?? 0).toLocaleString('en-IN')}</b></div>
          {avgCheckins ? <div className="dbf-ch-kpi"><span>Daily avg</span><b>{avgCheckins}</b></div> : null}
        </div>
        {days.length ? <CleanLineChart height={195} labels={days.map((x) => x.label)} data={days.map((x) => x.value)} showAvg format={(v) => `${v} ${v === 1 ? 'check-in' : 'check-ins'}`} axisFormat={(v) => String(Math.round(v))} />
          : <EmptyState compact icon="scan-line" title="No check-ins yet" />}
      </Panel>
      <Panel title="Members by status" action={<span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Click any row to filter</span>}>
        {statusItems.length ? <MixBar items={statusItems} format={(v) => v.toLocaleString('en-IN')} onSelect={(k) => nav(`/admin/members?status=${k}`)} />
          : <EmptyState compact icon="users" title="No members yet" />}
      </Panel>
    </div>
  </div>;
}

// ================================================================ Account settings
export function Settings() {
  const { api, me, reloadMe, logout } = useAuth();
  const notify = useNotify();
  const nav = useNavigate();
  const u = me?.user || me || {};
  const owns = (me?.staff_of || []).find((x) => x.role === 'owner');
  const [f, setF] = useState({ name: u.name || '', email: u.email || '', dob: u.dob || '', gender: u.gender || '' });
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => { setBusy(true); try { const body = { name: f.name || null, email: f.email || null, dob: f.dob || null, gender: f.gender || null }; if (photo === 'remove') body.photo_key = null; else if (photo instanceof File) body.photo_key = await api.upload(photo, 'member_photo'); await api.patch('/v1/me', body); await reloadMe(); setPhoto(null); notify({ title: 'Account saved' }); } catch (e) { notifyError(notify, e); } finally { setBusy(false); } };
  return <div data-screen-label="Dashboard / Settings">
    <PageHeader title="Settings" subtitle={`Signed in as +91 ${String(u.phone || '').replace(/^\+91/, '').replace(/(\d{5})(\d{5})/, '$1 $2')}`} actions={<Button variant="outline" icon="log-out" onClick={async () => { await logout(); nav('/'); }}>Sign out</Button>} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, alignItems: 'start' }}>
      <Panel title="Your account"><div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <PhotoPicker value={photo} currentUrl={u.photo_url} onChange={setPhoto} name={f.name || undefined} label="Your photo" hint="Tap to take a photo or choose one" />
        <Input label="Full name" value={f.name} onChange={set('name')} />
        <Input label="Email" type="email" value={f.email} onChange={set('email')} />
        <div className="dbf-stack-m" style={grid2}><DatePicker label="Date of birth" value={f.dob} onChange={set('dob')} /><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ font: '500 13px/1.3 var(--font-sans)' }}>Gender</span><SegmentedControl fullWidth value={f.gender} onChange={set('gender')} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} /></div></div>
        <div><Button loading={busy} onClick={save}>Save</Button></div>
      </div></Panel>
      <Panel title="Delete account"><div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {owns ? <>
          <p style={{ margin: 0, font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>You own {owns.gym_name}. To leave DUMBBEL.fit, ask us to delete the gym first. Your own account can be deleted after that.</p>
          <div><Button variant="outline" icon="trash-2" onClick={() => nav(`/admin/profile?tab=delete`)}>Go to Delete gym</Button></div>
        </> : <>
          <p style={{ margin: 0, font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Request deletion of your DUMBBEL.fit account. Requests are processed within 30 days. Staff must be removed from every gym first.</p>
          <div><Button variant="outline" icon="trash-2" onClick={() => setDel(true)}>Request deletion</Button></div>
        </>}
      </div></Panel>
    </div>
    {del ? <ConfirmDialog tone="danger" title="Delete your account?" message="You’ll be signed out. Your gym keeps its own membership and payment records." confirmLabel="Request deletion" onCancel={() => setDel(false)} onConfirm={async () => { try { await api.del('/v1/me'); notify({ title: 'Deletion requested', message: 'Processed within 30 days' }); await logout(); nav('/'); } catch (e) { setDel(false); notifyError(notify, e); } }} /> : null}
  </div>;
}
