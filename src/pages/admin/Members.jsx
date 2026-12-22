// Members list + member detail — ported from the design's Members.jsx, wired to the real API.
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items, uuid } from '../../lib/api';
import { useApi, useDebounced } from '../../lib/hooks';
import { fmtDate, monthISO, todayISO } from '../../lib/format';
import { useDash } from './AdminApp';
import { Boxed, downloadCsv, ErrorAlert, inr, Loading, msOf, Muted, notifyError, PageHeader, Panel, useIsMobile, useNotify } from './kit';
import { member as normMember, membership as normMs, payment as normPayment, searchQ, visitDays } from './model';
import { EditMemberDrawer, FreezeModal, VoidModal } from './Drawers';
import { UpiCollectModal } from './Upi';

const { DataTable, Tabs, SearchInput, FilterChip, Button, Badge, Avatar, Icon, Menu, IconButton, EmptyState, MemberCard, MembershipCard, PaymentCard, AttendanceCalendar, StatCard, ConfirmDialog, Textarea, Alert, BarChart, Input, BottomSheet, Checkbox, Modal } = DS;

const SORTS = [['name', 'Name'], ['expiry', 'Expiry date'], ['last_visit', 'Last visit'], ['joined', 'Newest first']];
/** Sticky toolbar on phones: sits under the app header while the list scrolls. */
export const stickyBar = { position: 'sticky', top: 'calc(56px + env(safe-area-inset-top))', zIndex: 20, margin: '0 -16px 12px', padding: '8px 16px 10px', background: 'rgba(250,250,250,.94)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderBottom: '1px solid var(--border-subtle)' };
const sheetLabel = { font: 'var(--type-overline)', letterSpacing: 'var(--tracking-overline)', textTransform: 'uppercase', color: 'var(--grey-500)' };

const TABS_MEMBERS = [['all', 'All'], ['active', 'Active'], ['expiring', 'Expiring'], ['expired', 'Expired'], ['frozen', 'Frozen'], ['suspended', 'Suspended']];
const TABS_MS = [['active', 'Active'], ['expiring', 'Expiring'], ['upcoming', 'Upcoming'], ['frozen', 'Frozen'], ['suspended', 'Suspended'], ['expired', 'Expired'], ['cancelled', 'Cancelled'], ['no_plan', 'No plan']];
const CHIPS = [['dues', 'Dues', true], ['away', 'Away 14+ days'], ['not_on_app', 'Not on app'], ['pt', 'Personal training'], ['new_month', 'New this month'], ['renewed_month', 'Renewed this month'], ['archived', 'Archived']];

export function MembersList({ mode }) {
  const { api } = useAuth();
  const { gymId, canPay, can, openAction, refresh, gym } = useDash();
  const notify = useNotify();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const mobile = useIsMobile();
  const tabs = mode === 'memberships' ? TABS_MS : TABS_MEMBERS;
  const [tab, setTab] = useState(sp.get('status') && !CHIPS.some(([c]) => c === sp.get('status')) ? sp.get('status') : tabs[0][0]);
  const [chip, setChip] = useState(CHIPS.some(([c]) => c === sp.get('status')) ? sp.get('status') : null);
  const [q, setQ] = useState(sp.get('q') || '');
  const dq = useDebounced(q, 300);
  const [sort, setSort] = useState('name');
  const [plan, setPlan] = useState(null);
  const [sel, setSel] = useState([]);
  const [cursors, setCursors] = useState([null]);
  const [filters, setFilters] = useState(false);
  const page = cursors.length - 1;
  useEffect(() => { setQ(sp.get('q') || ''); }, [sp]);
  // Links that open this page with a filter (Ask DUMBBEL, Overview cards) can arrive while the page is already open:
  // follow the address, not only the first visit.
  const spStatus = sp.get('status');
  const locKey = useLocation().key;
  useEffect(() => {
    if (!spStatus) return;
    if (CHIPS.some(([c]) => c === spStatus)) setChip(spStatus);
    else if (tabs.some(([t]) => t === spStatus)) { setTab(spStatus); setChip(null); }
  }, [spStatus, locKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setCursors([null]); setSel([]); }, [tab, chip, dq, sort, gymId]);
  const status = chip || tab;
  const list = useApi(() => api.get(`/v1/gyms/${gymId}/members`, { q: searchQ(dq) || undefined, status, sort, limit: 50, cursor: cursors[page] || undefined }), [gymId, status, dq, sort, cursors, refresh]);
  const plans = useApi(() => api.get(`/v1/gyms/${gymId}/plans`), [gymId]);
  const counts = list.data?.counts || list.data?.tab_counts || {};
  const total = (dq || chip ? list.data?.filtered_total : undefined) ?? list.data?.total ?? counts[status];
  let rows = items(list.data).map(normMember);
  if (plan) rows = rows.filter((r) => r.plan === plan);
  const canEdit = true;
  const changeTab = (v) => { setTab(v); setChip(null); setSp({}, { replace: true }); };

  const exportRows = (rs) => downloadCsv(`members-${todayISO()}.csv`, [['Name', 'Member ID', 'Mobile', 'Plan', 'Status', 'Valid till', 'Last visit', ...(canPay ? ['Due (₹)'] : [])], ...rs.map((r) => [r.name, r.mid, '+91 ' + r.phone, r.plan, msOf(r.status)[1], r.expiry, r.lastVisit, ...(canPay ? [(r.duePaise || 0) / 100] : [])])]);
  const title = mode === 'memberships' ? 'Memberships' : 'Members';

  return <div data-screen-label={'Dashboard / ' + title}>
    <PageHeader title={title} subtitle={total !== undefined ? `${Number(total).toLocaleString('en-IN')} ${mode === 'memberships' ? 'memberships' : 'members'}${tab === 'all' && !chip ? ' across all plans' : ''}` : ' '}
      actions={canEdit ? <><Button variant="outline" icon="upload" onClick={() => nav('/admin/import')}>Import</Button><Button icon="user-plus" onClick={() => openAction('addMember')}>Add member</Button></> : null} />
    {mobile ? <div style={stickyBar}>
      <Tabs items={tabs.map(([id, label]) => ({ id, label, count: counts[id] }))} value={chip ? null : tab} onChange={changeTab} style={{ marginBottom: 10 }} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <SearchInput value={q} onChange={setQ} placeholder="Name, phone or ID" style={{ flex: 1, minWidth: 0 }} />
        <button type="button" onClick={() => setFilters(true)} aria-label="Filters and sort" style={{ position: 'relative', flex: 'none', width: 44, height: 40, borderRadius: 'var(--ctl-r, 10px)', border: '1px solid ' + (plan || chip || sort !== 'name' ? 'var(--grey-900)' : 'var(--border-default)'), background: plan || chip || sort !== 'name' ? 'var(--grey-900)' : '#fff', color: plan || chip || sort !== 'name' ? '#fff' : 'var(--grey-900)', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Icon name="sliders-horizontal" size={18} /></button>
      </div>
      {plan || chip || sort !== 'name' ? <div className="dbf-hscroll" style={{ marginTop: 8 }}>
        {chip ? <FilterChip active label={CHIPS.find(([v]) => v === chip)?.[1]} onClick={() => setChip(null)} onRemove={() => setChip(null)} /> : null}
        {plan ? <FilterChip active label={plan} onClick={() => setPlan(null)} onRemove={() => setPlan(null)} /> : null}
        {sort !== 'name' ? <FilterChip label={'Sort: ' + SORTS.find(([v]) => v === sort)[1]} onClick={() => setSort('name')} /> : null}
        <button type="button" onClick={() => { setChip(null); setPlan(null); setSort('name'); }} style={{ border: 'none', background: 'none', color: 'var(--grey-600)', font: '500 13px/1 var(--font-sans)', textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer', padding: '0 4px' }}>Clear</button>
      </div> : null}
    </div> : <Tabs items={tabs.map(([id, label]) => ({ id, label, count: counts[id] }))} value={chip ? null : tab} onChange={changeTab} style={{ marginBottom: 16 }} />}
    {mobile && filters ? <BottomSheet open title="Filter & sort" onClose={() => setFilters(false)} footer={<><Button variant="secondary" onClick={() => { setChip(null); setPlan(null); setSort('name'); }}>Reset</Button><Button style={{ flex: 1 }} onClick={() => setFilters(false)}>Show {total !== undefined ? Number(total).toLocaleString('en-IN') + ' ' : ''}results</Button></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span style={sheetLabel}>Sort by</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{SORTS.map(([v, l]) => <FilterChip key={v} label={l} active={sort === v} onClick={() => setSort(v)} />)}</div></div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span style={sheetLabel}>Show only</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{CHIPS.filter(([, , pay]) => !pay || canPay).map(([v, l]) => <FilterChip key={v} label={l} active={chip === v} count={counts[v]} onClick={() => setChip(chip === v ? null : v)} />)}</div></div>
        {items(plans.data).length ? <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span style={sheetLabel}>Plan</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}><FilterChip label="All plans" active={!plan} onClick={() => setPlan(null)} />{items(plans.data).map((p) => <FilterChip key={p.id} label={p.name} active={plan === p.name} onClick={() => setPlan(p.name)} />)}</div></div> : null}
        {can('reports.export') ? <Button variant="outline" icon="download" onClick={() => api.download(`/v1/gyms/${gymId}/members/export.csv`, { q: searchQ(dq) || undefined, status, sort }, `members-${status}-${todayISO()}.csv`).catch((e) => notifyError(notify, e))}>Export this list (CSV)</Button> : null}
      </div>
    </BottomSheet> : null}
    {mobile ? null : <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
      <SearchInput value={q} onChange={setQ} placeholder="Name, phone or member ID" style={{ width: mobile ? '100%' : 300, maxWidth: '100%' }} />
      <Menu trigger={<FilterChip label={plan || 'Plan'} active={!!plan} dropdown />} items={[{ label: 'All plans', active: !plan, onClick: () => setPlan(null) }, ...items(plans.data).map((p) => ({ label: p.name, active: plan === p.name, onClick: () => setPlan(p.name) }))]} />
      <Menu trigger={<FilterChip label={{ name: 'Sort: Name', expiry: 'Sort: Expiry', last_visit: 'Sort: Last visit', joined: 'Sort: Newest' }[sort]} dropdown />} items={[['name', 'Name'], ['expiry', 'Expiry date'], ['last_visit', 'Last visit'], ['joined', 'Newest first']].map(([v, l]) => ({ label: l, active: sort === v, onClick: () => setSort(v) }))} />
      {CHIPS.filter(([, , pay]) => !pay || canPay).map(([v, l]) => <FilterChip key={v} label={l} active={chip === v} count={counts[v]} onClick={() => setChip(chip === v ? null : v)} />)}
      <span style={{ flex: 1 }}></span>
      {sel.length ? <span style={{ display: 'flex', gap: 8, alignItems: 'center', font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{sel.length} selected<Button size="sm" variant="secondary" icon="download" onClick={() => exportRows(rows.filter((r) => sel.includes(r.id)))}>Export</Button></span> : can('reports.export') ? <Button size="sm" variant="ghost" icon="download" onClick={() => api.download(`/v1/gyms/${gymId}/members/export.csv`, { q: searchQ(dq) || undefined, status, sort }, `members-${status}-${todayISO()}.csv`).catch((e) => notifyError(notify, e))}>Export</Button> : null}
    </div>}
    <ErrorAlert error={list.error} onRetry={list.reload} />
    {list.loading && !list.data ? <Boxed><Loading /></Boxed> : rows.length === 0 ? <Boxed><EmptyState icon={dq ? 'search-x' : 'users'} title={dq ? 'No members match “' + dq + '”' : 'No members here yet'} description={dq ? 'Search by full or partial name, 10-digit mobile number or member ID.' : 'Add members one at a time, or import your existing list from a spreadsheet.'} action={dq ? <Button variant="secondary" onClick={() => setQ('')}>Clear search</Button> : <Button icon="user-plus" onClick={() => openAction('addMember')}>Add member</Button>} secondaryAction={dq ? null : <Button variant="ghost" icon="upload" onClick={() => nav('/admin/import')}>Import</Button>} /></Boxed> :
      mobile ? <Boxed><div style={{ padding: '4px 0', opacity: list.loading ? 0.55 : 1, transition: 'opacity var(--dur-fast) var(--ease-out)' }}>{rows.map((r) => <MemberCard key={r.id} name={r.name} photo={r.photo} memberId={r.mid} plan={(r.plan !== '—' ? r.plan : 'No plan') + (r.pt ? ' · PT' : '')} status={['active', 'expiring', 'expired', 'frozen', 'suspended'].includes(r.status) ? r.status : 'inactive'} expiry={r.expiry !== '—' ? r.expiry : undefined} lastVisit={r.lastVisit} appLinked={r.app} onClick={() => nav(`/admin/members/${r.id}`)} trailing={canPay && r.duePaise ? <span style={{ color: 'var(--amber-700)', font: '600 13px/1 var(--font-sans)' }}>{inr(r.duePaise)}</span> : null} />)}</div></Boxed> :
      <DataTable selectable={canEdit} selected={sel} onSelect={setSel} onRowClick={(r) => nav(`/admin/members/${r.id}`)} rows={rows} loading={list.loading} columns={[
        { key: 'name', label: 'Member', render: (r) => <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Avatar name={r.name} src={r.photo} size={32} /><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontWeight: 500 }}>{r.name}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', fontFamily: 'var(--font-mono)' }}>{r.mid}</span></span></span> },
        { key: 'phone', label: 'Mobile', muted: true, render: (r) => '+91 ' + r.phone },
        { key: 'plan', label: 'Plan', render: (r) => <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>{r.plan}{r.pt ? <Badge size="sm" tone="info">PT{r.pt.trainer ? ' · ' + r.pt.trainer : ''}</Badge> : null}</span> },
        { key: 'status', label: 'Status', render: (r) => <Badge size="sm" dot tone={msOf(r.status)[0]}>{msOf(r.status)[1]}</Badge> },
        { key: 'expiry', label: 'Valid till', muted: true },
        { key: 'lastVisit', label: 'Last visit', muted: true },
        { key: 'app', label: 'App', render: (r) => (r.app ? <Icon name="smartphone" size={15} title="Linked to member app" /> : <Muted />) },
        ...(canPay ? [{ key: 'due', label: 'Due', align: 'right', render: (r) => (r.duePaise ? <span style={{ color: 'var(--amber-700)', fontWeight: 500 }}>{inr(r.duePaise)}</span> : <Muted />) }] : []),
      ]} />}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>
      <span>Showing {page * 50 + (rows.length ? 1 : 0)}–{page * 50 + rows.length}{total !== undefined ? ` of ${Number(total).toLocaleString('en-IN')}` : ''}</span>
      <span style={{ display: 'flex', gap: 6 }}><Button size="sm" variant="outline" icon="chevron-left" disabled={page === 0} onClick={() => setCursors(cursors.slice(0, -1))}></Button><Button size="sm" variant="outline" icon="chevron-right" disabled={!list.data?.next_cursor} onClick={() => setCursors([...cursors, list.data.next_cursor])}></Button></span>
    </div>
  </div>;
}

export function MemberDetail() {
  const { memberId: id } = useParams();
  const { api } = useAuth();
  const { gymId, canPay, can, openAction, refresh, gym, isOwner } = useDash();
  const canRecord = can('payments.record');
  const canCancel = can('memberships.cancel');
  const canArchive = can('members.archive');
  const canManage = can('memberships.manage');
  const canVoid = can('payments.void');
  const notify = useNotify();
  const nav = useNavigate();
  const [tab, setTab] = useState('overview');
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [month, setMonth] = useState(monthISO());
  const [note, setNote] = useState(null);
  const mobile = useIsMobile();
  const d = useApi(() => api.get(`/v1/gyms/${gymId}/members/${id}`), [gymId, id, refresh]);
  const cal = useApi(() => api.get(`/v1/gyms/${gymId}/members/${id}/checkins`, { month }), [gymId, id, month, refresh]);
  const [notesKey, setNotesKey] = useState(0);
  const notesQ = useApi(() => api.get(`/v1/gyms/${gymId}/members/${id}/notes`), [gymId, id, notesKey], { skip: tab !== 'notes' });

  const data = d.data || {};
  const raw = data.member || data;
  const m = useMemo(() => (d.data ? normMember(raw) : null), [d.data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (d.loading && !d.data) return <Loading />;
  if (d.error) return <><PageHeader back={{ label: 'Members', onClick: () => nav('/admin/members') }} title="Member" /><ErrorAlert error={d.error} onRetry={d.reload} /></>;
  const memberships = items(data.memberships || raw.memberships).map(normMs);
  const pays = items(data.payments || raw.payments).map(normPayment);
  const stats = data.stats || raw.stats || {};
  const notesList = notesQ.data ? items(notesQ.data) : data.notes_history || [];
  const current = memberships.find((x) => ['active', 'expiring', 'frozen', 'suspended'].includes(x.status)) || memberships.find((x) => x.status === 'upcoming') || m.current;
  const status = m.status === 'archived' ? 'archived' : current?.status || m.status;
  const latestEnd = memberships.filter((x) => x.status !== 'cancelled').map((x) => x.end).sort().slice(-1)[0];
  const due = data.due_paise ?? raw.due_paise ?? memberships.reduce((a, x) => a + (x.duePaise || 0), 0);
  // recorded (not voided) money per membership: cancelling can take it out of collections
  const paidOn = (msId) => pays.filter((p) => !p.voided && (p.membership?.id || p.membership_id) === msId).reduce((a, p) => a + (p.amount_paise || 0), 0);
  const visits = visitDays(cal.data, month);
  const [Y, M] = month.split('-').map(Number);
  const todayN = month === monthISO() ? Number(todayISO().slice(8, 10)) : undefined;
  const monthName = new Date(Date.UTC(Y, M - 1, 1)).toLocaleDateString('en-IN', { month: 'long', timeZone: 'UTC' });
  const reload = () => { d.reload(true); cal.reload(true); setNotesKey((k) => k + 1); };
  const act = async (fn, msg) => { setBusy(true); try { await fn(); notify(msg); setModal(null); reload(); } catch (e) { notifyError(notify, e); } finally { setBusy(false); } };
  const wa = m.phoneRaw ? `https://wa.me/91${m.phoneRaw}` : null;
  const weeks = (() => { const w = [0, 0, 0, 0, 0, 0]; const first = (new Date(Y, M - 1, 1).getDay() + 6) % 7; visits.forEach((dd) => { w[Math.floor((dd + first - 1) / 7)]++; }); return w.slice(0, Math.ceil((new Date(Y, M, 0).getDate() + first) / 7)).map((v, i) => ({ label: 'W' + (i + 1), value: v })); })();
  const shiftMonth = (k) => { const x = new Date(Date.UTC(Y, M - 1 + k, 1)); setMonth(x.toISOString().slice(0, 7)); };
  const monthNav = <span style={{ display: 'flex', gap: 4 }}><IconButton icon="chevron-left" size="sm" label="Previous month" onClick={() => shiftMonth(-1)} /><IconButton icon="chevron-right" size="sm" label="Next month" disabled={month >= monthISO()} onClick={() => shiftMonth(1)} /></span>;
  const msCard = (x, extra) => <MembershipCard key={x.id} gymName={extra?.gymName} plan={x.group?.length ? `${x.plan} · together with ${x.group.map((g) => g.name).join(', ')}` : x.plan} startDate={x.startLabel} endDate={x.endLabel} status={x.status === 'no_plan' ? 'cancelled' : x.status} daysLeft={['active', 'expiring', 'frozen'].includes(x.status) ? x.daysLeft : undefined} totalDays={x.totalDays} price={canPay && x.pricePaise !== undefined ? inr(x.pricePaise) + (x.joining_fee_paise ? ` + ${inr(x.joining_fee_paise)} joining` : '') : undefined} membershipId={x.code}
    actions={<span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {canRecord && x.duePaise > 0 ? <Button size="sm" variant="secondary" icon="indian-rupee" onClick={() => openAction('payment', { ...raw, memberships, defaultMs: x.id })}>Collect {inr(x.duePaise)}</Button> : null}
      {canManage && ['active', 'expiring'].includes(x.status) ? <Button size="sm" variant="ghost" icon="snowflake" onClick={() => setModal({ k: 'freeze', ms: x })}>Freeze</Button> : null}
      {canManage && ['active', 'expiring'].includes(x.status) ? <Button size="sm" variant="ghost" icon="pause" onClick={() => setModal({ k: 'suspend', ms: x })}>Suspend</Button> : null}
      {canManage && x.status === 'frozen' ? <Button size="sm" variant="secondary" icon="play" onClick={() => setModal({ k: 'resume', ms: x })}>Unfreeze</Button> : null}
      {canManage && x.status === 'suspended' ? <Button size="sm" variant="secondary" icon="play" onClick={() => setModal({ k: 'unsuspend', ms: x })}>Resume access</Button> : null}
      {canCancel && ['active', 'expiring', 'frozen', 'upcoming'].includes(x.status) ? <Button size="sm" variant="ghost" icon="x" onClick={() => setModal({ k: 'cancel', ms: x })}>Cancel</Button> : null}
      {canVoid && x.status === 'cancelled' && paidOn(x.id) > 0 ? <Button size="sm" variant="ghost" icon="circle-x" onClick={() => setModal({ k: 'unpay', ms: x })}>Remove {inr(paidOn(x.id))} from collections</Button> : null}
    </span>} />;

  return <div data-screen-label="Dashboard / Member detail">
    <PageHeader back={{ label: 'Members', onClick: () => nav('/admin/members') }} title="" />
    <div style={{ display: 'flex', gap: mobile ? 14 : 20, alignItems: mobile ? 'flex-start' : 'center', flexWrap: 'wrap', marginTop: mobile ? -14 : -28, marginBottom: mobile ? 18 : 24 }}>
      <Avatar name={m.name} src={m.photo} size={mobile ? 56 : 72} />
      <div style={{ flex: 1, minWidth: mobile ? 0 : 240, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: mobile ? 6 : 10, flexWrap: 'wrap' }}><h1 style={{ margin: 0, font: mobile ? '600 24px/1.15 var(--font-display)' : 'var(--type-h1)', letterSpacing: mobile ? '-0.03em' : 'var(--tracking-h1)', width: mobile ? '100%' : undefined, overflowWrap: 'anywhere' }}>{m.name}</h1><Badge dot tone={msOf(status)[0]}>{msOf(status)[1]}</Badge>{raw.wa_opted_out ? <Badge tone="outline" title={raw.wa_opt_source === 'member' ? 'The member replied STOP' : 'Switched off by staff'}>No WhatsApp</Badge> : null}{m.app ? <Badge tone="outline">On DUMBBEL.fit app</Badge> : <Badge tone="outline">Not on app yet</Badge>}</div>
        <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>{m.mid ? <span style={{ fontFamily: 'var(--font-mono)' }}>{m.mid}</span> : null}<span>+91 {m.phone}</span>{m.email ? <span>{m.email}</span> : <span style={{ color: 'var(--amber-700)' }}>Email missing</span>}{gym?.area ? <span>{gym.area}</span> : null}</span>
      </div>
      <div style={mobile ? { width: '100%', display: 'grid', gridTemplateColumns: canRecord ? 'minmax(0,1fr) minmax(0,1fr) 44px' : 'minmax(0,1fr) 44px', gap: 8 } : { display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {canRecord ? <Button variant="outline" icon="indian-rupee" onClick={() => openAction('payment', { ...raw, memberships })}>{mobile ? 'Payment' : 'Record payment'}</Button> : null}
        {current?.status === 'frozen' ? <Button icon="play" onClick={() => setModal({ k: 'resume', ms: current })}>Unfreeze</Button> : current?.status === 'suspended' ? <Button icon="play" onClick={() => setModal({ k: 'unsuspend', ms: current })}>Resume access</Button> : <Button icon="refresh-cw" disabled={status === 'archived'} onClick={() => openAction('assign', { ...raw, latestEnd })}>{current ? 'Renew' : 'Assign plan'}</Button>}
        <Menu align="right" trigger={<IconButton icon="ellipsis" label="More actions" variant="outline" />} items={[
          { label: 'Edit details', icon: 'pencil', onClick: () => setModal({ k: 'edit' }) },
          { label: 'Upgrade / downgrade plan', icon: 'arrow-up-down', onClick: () => openAction('assign', { ...raw, latestEnd, upgrade: true }) },
          canRecord ? { label: 'Collect by UPI (QR)', icon: 'qr-code', onClick: () => setModal({ k: 'upi' }) } : null,
          canManage && current && ['active', 'expiring'].includes(current.status) ? { label: 'Suspend access', icon: 'pause', onClick: () => setModal({ k: 'suspend', ms: current }) } : null,
          { label: 'Freeze membership', icon: 'snowflake', onClick: () => current && ['active', 'expiring'].includes(current.status) ? setModal({ k: 'freeze', ms: current }) : notify({ tone: 'info', title: 'Nothing to freeze', message: 'Only active memberships can be frozen.' }) },
          { label: 'Manual check-in', icon: 'user-check', onClick: () => act(() => api.post(`/v1/gyms/${gymId}/checkins/manual`, { member_id: m.id, note: null }, { idempotent: uuid() }).then((r) => { if ((r.result || 'success') !== 'success') throw new Error(r.message || 'Check-in denied: ' + r.result); }), { title: 'Checked in', message: m.name + ' · manual' }) },
          wa ? { label: 'Message on WhatsApp', icon: 'message-circle', onClick: () => window.open(wa, '_blank') } : null,
          can('members.edit') ? { label: raw.wa_opted_out ? 'Resume WhatsApp reminders' : 'Stop WhatsApp reminders', icon: raw.wa_opted_out ? 'bell-ring' : 'bell-off', onClick: () => act(() => api.post(`/v1/gyms/${gymId}/members/${raw.id}/whatsapp-opt`, { opted_out: !raw.wa_opted_out }), { title: raw.wa_opted_out ? 'WhatsApp reminders resumed' : 'WhatsApp reminders stopped', message: m.name }) } : null,
          { divider: true },
          canCancel && current && ['active', 'expiring', 'frozen', 'upcoming'].includes(current.status) ? { label: 'Cancel membership', icon: 'ban', danger: true, onClick: () => setModal({ k: 'cancel', ms: current }) } : null,
          canArchive ? { label: status === 'archived' ? 'Restore member' : 'Deactivate', icon: status === 'archived' ? 'user-check' : 'user-x', danger: status !== 'archived', onClick: () => setModal({ k: 'archive' }) } : null,
          isOwner ? { label: 'Delete permanently', icon: 'trash-2', danger: true, onClick: () => setModal({ k: 'delete' }) } : null,
        ].filter(Boolean)} />
      </div>
    </div>
    {raw.claim_disputed_at ? <Alert tone="warning" title={`${m.name.split(' ')[0]} tapped “This isn’t mine” in the app`} style={{ marginBottom: 20 }} action={can('members.edit') ? <Button size="sm" variant="secondary" loading={busy} onClick={() => act(() => api.post(`/v1/gyms/${gymId}/members/${m.id}/clear-dispute`), { title: 'Flag cleared', message: `${m.name} can check in again` })}>It’s theirs — clear</Button> : null}>So QR check-in shows “Not a member” for them. If +91 {m.phone} really is their number, clear this. They can also tap “Yes, this is me” when they scan.</Alert> : null}
    {!m.app ? <Alert tone="info" title={m.source === 'import' ? 'Imported member' : 'Not on the app yet'} style={{ marginBottom: 20 }}>When {m.name.split(' ')[0]} installs DUMBBEL.fit and verifies +91 {m.phone} with OTP, this membership links to their account automatically. Accounts are never matched by name.</Alert> : null}
    <Tabs value={tab} onChange={setTab} items={[{ id: 'overview', label: 'Overview' }, { id: 'memberships', label: 'Memberships', count: memberships.length }, ...(canPay ? [{ id: 'payments', label: 'Payments', count: pays.length }] : []), { id: 'attendance', label: 'Attendance' }, { id: 'notes', label: 'Notes' }]} style={{ marginBottom: 20 }} />
    {tab === 'overview' ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {current ? msCard(current, { gymName: 'Current membership' }) : <Boxed><EmptyState compact icon="id-card" title="No active membership" description="Assign a plan to give QR access." action={<Button size="sm" onClick={() => openAction('assign', { ...raw, latestEnd })}>Assign plan</Button>} /></Boxed>}
        {canPay && (data.credit_paise || 0) > 0 ? <Alert tone="success" title={inr(data.credit_paise) + ' credit'}>Advance / extra paid. It’s used automatically for {data.member?.name || 'this member'}’s next renewal or dues.</Alert> : null}
        {canPay && due > 0 ? <Alert tone="warning" title={inr(due) + ' pending'} action={<Button size="sm" variant="secondary" onClick={() => openAction('payment', { ...raw, memberships })}>Collect</Button>}>Outstanding on {current?.plan || 'this member'}.</Alert> : null}
        <Panel title="Contact & profile"><div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14, font: 'var(--type-body-s)' }}>{[['Mobile', '+91 ' + m.phone], ['Email', m.email || '—'], ['Date of birth', m.dob ? fmtDate(m.dob) : '—'], ['Gender', m.gender ? m.gender[0].toUpperCase() + m.gender.slice(1) : '—'], ['Emergency contact', m.emergency_contact || 'Not added'], ['Joined', m.joined ? fmtDate(m.joined) : '—'], ['Personal training', raw.pt?.enabled ? ['Yes', raw.pt.trainer, raw.pt.fee_paise ? inr(raw.pt.fee_paise) + ' fee' : null].filter(Boolean).join(' · ') : 'No']].map(([k, v]) => <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}><span style={{ color: 'var(--grey-500)' }}>{k}</span><span style={{ fontWeight: 500, wordBreak: 'break-word' }}>{v}</span></div>)}</div></Panel>
        <MemberWhatsApp memberId={id} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
          <StatCard size="sm" label="Total visits" value={stats.total_visits ?? stats.visits_total ?? stats.visits ?? '—'} />
          <StatCard size="sm" label="Last visit" value={m.lastVisit} />
          <StatCard size="sm" label="Avg. per week" value={stats.avg_per_week ?? stats.visits_per_week ?? '—'} />
          <StatCard size="sm" label="This month" value={visits.length} />
        </div>
        <Panel title={monthName} action={monthNav}><AttendanceCalendar year={Y} month={M - 1} visits={visits} today={todayN} accent={false} compact /></Panel>
      </div>
    </div> : null}
    {tab === 'memberships' ? (memberships.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', gap: 12 }}>{memberships.map((x) => msCard(x))}</div> : <Boxed><EmptyState icon="id-card" title="No memberships yet" action={<Button onClick={() => openAction('assign', { ...raw, latestEnd })}>Assign plan</Button>} /></Boxed>) : null}
    {tab === 'payments' ? <Panel pad={0}><div style={{ padding: '8px 0' }}>{pays.length ? pays.map((p) => <Menu key={p.id} width={220} trigger={<div><PaymentCard member={p.plan || 'Membership payment'} amount={p.amount} method={p.method} date={p.date} txnId={p.txn} status={p.dsStatus} source={p.source} recordedBy={p.by} onClick={() => {}} /></div>} items={[{ label: 'Download receipt', icon: 'file-text', onClick: () => api.download(`/v1/payments/${p.id}/receipt`, { format: 'pdf' }).catch((e) => notifyError(notify, e)) }, ...(can('payments.void') && !p.voided ? [{ divider: true }, { label: 'Void payment', icon: 'circle-x', danger: true, onClick: () => setModal({ k: 'void', p }) }] : [])]} />) : <EmptyState compact icon="indian-rupee" title="No payments yet" action={<Button size="sm" onClick={() => openAction('payment', { ...raw, memberships })}>Record payment</Button>} />}</div></Panel> : null}
    {tab === 'attendance' ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))', gap: 16 }}><Panel title={`${monthName} ${Y}`} action={monthNav}><AttendanceCalendar year={Y} month={M - 1} visits={visits} today={todayN} accent={false} /></Panel><Panel title="Visits per week"><BarChart height={200} data={weeks} format={(v) => v + ' visits'} /></Panel></div> : null}
    {tab === 'notes' ? <Panel><div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 640 }}>
      <Textarea label="Add a note" placeholder="Visible to staff only" rows={3} value={note ?? ''} onChange={setNote} />
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button size="sm" loading={busy} disabled={!note?.trim()} onClick={() => act(() => api.post(`/v1/gyms/${gymId}/members/${m.id}/notes`, { body: note.trim() }), { title: 'Note saved' }).then(() => setNote(null))}>Save note</Button></div>
      {notesList.length ? notesList.map((x) => <div key={x.id} style={{ padding: 14, background: 'var(--grey-50)', borderRadius: 'var(--box-r, 12px)', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, font: 'var(--type-caption)', color: 'var(--grey-500)' }}><span>{x.author?.name || 'Staff'} · {fmtDate(x.created_at)}</span>{can('members.edit') ? <button type="button" onClick={() => act(() => api.del(`/v1/gyms/${gymId}/members/${m.id}/notes/${x.id}`), { title: 'Note deleted' })} style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--grey-500)', font: 'inherit' }}>Delete</button> : null}</span>
        <span style={{ font: 'var(--type-body)', whiteSpace: 'pre-wrap' }}>{x.body}</span>
      </div>) : m.notes ? <div style={{ padding: 14, background: 'var(--grey-50)', borderRadius: 'var(--box-r, 12px)', font: 'var(--type-body)', whiteSpace: 'pre-wrap' }}>{m.notes}</div> : <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>No notes yet.</span>}
    </div></Panel> : null}

    {modal?.k === 'edit' ? <EditMemberDrawer member={raw} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} /> : null}
    {modal?.k === 'freeze' ? <FreezeModal ms={modal.ms} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} /> : null}
    {modal?.k === 'void' ? <VoidModal payment={modal.p} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} /> : null}
    {modal?.k === 'resume' ? <ConfirmDialog title="Resume membership?" message="The freeze ends today. Unused frozen days are added back to the end date." confirmLabel="Resume" loading={busy} onCancel={() => setModal(null)} onConfirm={() => act(() => api.post(`/v1/memberships/${modal.ms.id}/unfreeze`), { title: 'Membership resumed', message: m.name })} /> : null}
    {modal?.k === 'suspend' ? <ReasonDialog title={`Suspend ${m.name.split(' ')[0]}’s access?`} description="QR access stops immediately. Days are not paused — use Freeze for that." confirmLabel="Suspend" placeholder="Pending dues" onClose={() => setModal(null)} onConfirm={(reason) => act(() => api.post(`/v1/memberships/${modal.ms.id}/suspend`, { reason }), { title: 'Access suspended', message: m.name })} /> : null}
    {modal?.k === 'unsuspend' ? <ConfirmDialog title="Resume access?" message={`QR check-ins work again for ${m.name}.${modal.ms.suspend_reason ? ' Suspended for: ' + modal.ms.suspend_reason + '.' : ''}`} confirmLabel="Resume access" loading={busy} onCancel={() => setModal(null)} onConfirm={() => act(() => api.post(`/v1/memberships/${modal.ms.id}/resume`), { title: 'Access resumed', message: m.name })} /> : null}
    {modal?.k === 'upi' ? <UpiCollectModal member={m} amountPaise={due > 0 ? due : undefined} membershipId={memberships.find((x) => x.duePaise > 0)?.id} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} /> : null}
    {modal?.k === 'cancel' ? <CancelDialog ms={modal.ms} name={m.name} paidPaise={canPay ? paidOn(modal.ms.id) : 0} canVoid={canVoid} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} /> : null}
    {modal?.k === 'unpay' ? <ConfirmDialog tone="danger" title={`Remove ${inr(paidOn(modal.ms.id))} from collections?`} message={`The payments for ${m.name.split(' ')[0]}’s cancelled ${modal.ms.plan} are marked as voided, so they no longer count in today’s or this month’s collections. They stay visible under Payments. Nothing is deleted.`} confirmLabel="Remove from collections" loading={busy} onCancel={() => setModal(null)} onConfirm={() => act(() => api.post(`/v1/memberships/${modal.ms.id}/remove-payments`), { title: 'Removed from collections', message: `${inr(paidOn(modal.ms.id))} · ${m.name}` })} /> : null}
    {modal?.k === 'delete' ? <DeleteMemberDialog m={m} memberships={memberships.length} payments={pays.length} paid={pays.filter((p) => !p.voided).reduce((a, p) => a + (p.amount_paise || 0), 0)} canPay={canPay}
      onClose={() => setModal(null)} onConfirm={async (typed) => { setBusy(true); try { await api.del(`/v1/gyms/${gymId}/members/${m.id}`, { params: { confirm: typed } }); notify({ title: 'Member deleted', message: `${m.name} was removed permanently` }); nav('/admin/members', { replace: true }); } catch (e) { notifyError(notify, e); } finally { setBusy(false); } }} busy={busy} /> : null}
    {modal?.k === 'archive' ? <ConfirmDialog tone={status === 'archived' ? 'default' : 'danger'} title={status === 'archived' ? `Restore ${m.name}?` : `Deactivate ${m.name}?`} message={status === 'archived' ? 'They’ll appear in member lists again.' : 'The member is archived and loses QR access. Payment history is kept.'} confirmLabel={status === 'archived' ? 'Restore' : 'Deactivate'} loading={busy} onCancel={() => setModal(null)} onConfirm={() => act(() => api.patch(`/v1/gyms/${gymId}/members/${m.id}`, { status: status === 'archived' ? 'active' : 'archived' }), { title: status === 'archived' ? 'Member restored' : 'Member deactivated', message: m.name })} /> : null}
  </div>;
}

function DeleteMemberDialog({ m, memberships, payments, paid, canPay, busy, onClose, onConfirm }) {
  const [typed, setTyped] = useState('');
  const same = typed.trim().replace(/\s+/g, ' ').toLowerCase() === m.name.trim().replace(/\s+/g, ' ').toLowerCase();
  return <Modal open onClose={onClose} title={`Delete ${m.name} permanently?`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" icon="trash-2" loading={busy} disabled={!same} onClick={() => onConfirm(typed.trim())}>Delete permanently</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Alert tone="danger" title="This can’t be undone">Everything about this member in this gym is erased:
        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
          <li>{memberships} membership{memberships === 1 ? '' : 's'} and all check-ins</li>
          <li>{payments} payment{payments === 1 ? '' : 's'}{canPay && paid ? ` (${inr(paid)}). This money also drops out of your revenue reports` : ''}</li>
          <li>Notes, UPI requests and WhatsApp history</li>
        </ul>
      </Alert>
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Only want them gone from lists and QR? Use <b>Deactivate</b> instead. It keeps the history and can be undone.</span>
      <Input label={`Type ${m.name} to confirm`} value={typed} onChange={setTyped} placeholder={m.name} autoFocus />
    </div>
  </Modal>;
}

function ReasonDialog({ title, description, confirmLabel, placeholder, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  return <DS.Modal title={title} description={description} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={async () => { setBusy(true); await onConfirm(reason.trim()); setBusy(false); }}>{confirmLabel}</Button></>}>
    <Textarea label="Reason" rows={3} value={reason} onChange={setReason} placeholder={placeholder} />
  </DS.Modal>;
}

function CancelDialog({ ms, name, paidPaise = 0, canVoid = false, onClose, onDone }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState('');
  const [remove, setRemove] = useState(true);
  const [busy, setBusy] = useState(false);
  const voids = canVoid && paidPaise > 0 && remove;
  const go = async () => {
    setBusy(true);
    try {
      const r = await api.post(`/v1/memberships/${ms.id}/cancel`, { reason, refund_note: refund || null, remove_payments: canVoid ? voids : undefined });
      notify({ title: 'Membership cancelled', message: r?.voided_paise ? `${name} · ${inr(r.voided_paise)} removed from collections` : name });
      onDone();
    } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  return <DS.Modal title={`Cancel ${name.split(' ')[0]}’s membership?`} description="QR access stops immediately. Refunds are handled outside the app — note them here for your records." onClose={onClose}
    footer={<><Button variant="secondary" onClick={onClose}>Keep membership</Button><Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={go}>Cancel membership</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Textarea label="Reason" rows={3} value={reason} onChange={setReason} placeholder="Moving to another city" />
      <Input label="Refund note" value={refund} onChange={setRefund} placeholder="Optional · e.g. ₹1,500 refunded by UPI" />
      {canVoid && paidPaise > 0 ? <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 12, borderRadius: 'var(--box-r, 12px)', background: 'var(--grey-50)' }}>
        <Checkbox checked={remove} onChange={setRemove} label={`Remove the ${inr(paidPaise)} paid from collections`} />
        <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{remove ? 'Today’s and this month’s totals go down by this amount. The payments stay visible under Payments as voided.' : 'Keep it counted as collected (for example, no refund was given).'}</span>
      </div> : null}
    </div>
  </DS.Modal>;
}


// ---------------- WhatsApp for one member: did the welcome go out, and if not, why
const WA_STATE = { sent: ['success', 'Welcome sent'], sending: ['info', 'Welcome sending'], not_needed: ['neutral', 'No welcome needed'], not_sent: ['danger', 'Welcome not sent'] };
const MSG_TONE = { read: 'success', delivered: 'success', sent: 'info', queued: 'info', sending: 'info', failed: 'danger', cancelled: 'neutral' };
const MSG_LABEL = { read: 'Read', delivered: 'Delivered', sent: 'Sent', queued: 'Waiting', sending: 'Sending', failed: 'Failed', cancelled: 'Not sent' };
function MemberWhatsApp({ memberId }) {
  const { api } = useAuth();
  const { gymId, can, refresh } = useDash();
  const notify = useNotify();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/members/${memberId}/whatsapp`), [gymId, memberId, refresh]);
  const d = q.data;
  if (q.error && !d) return null;
  const w = d?.welcome;
  const send = async () => {
    setBusy(true);
    try {
      const r = await api.post(`/v1/gyms/${gymId}/whatsapp/send`, { event: 'welcome', member_ids: [memberId] });
      if (r.queued) notify({ title: 'Welcome message sent', message: 'It goes out in a few seconds' });
      else notify({ tone: 'warning', title: 'Not sent', message: r.skipped?.[0]?.label || 'They aren’t eligible right now' });
      setTimeout(() => q.reload(true), 4000);
    } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  return <Panel title="WhatsApp" pad={0} action={<Button size="sm" variant="ghost" onClick={() => nav('/admin/whatsapp')}>Settings</Button>}>
    {!d ? <Loading /> : <div style={{ display: 'flex', flexDirection: 'column' }}>
      {w ? <div style={{ padding: '0 20px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><Badge size="sm" tone={(WA_STATE[w.state] || WA_STATE.not_sent)[0]}>{(WA_STATE[w.state] || WA_STATE.not_sent)[1]}</Badge>{!d.connection.connected ? <Badge size="sm" tone="warning">WhatsApp {d.connection.status === 'not_set_up' ? 'not set up' : 'not connected'}</Badge> : null}</span>
        <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>{w.reason}</span>
        {w.can_send_now && can('members.edit') ? <Button size="sm" icon="send" loading={busy} onClick={send} style={{ alignSelf: 'flex-start' }}>Send welcome now</Button> : null}
        {!d.connection.connected && w.state === 'not_sent' ? <Button size="sm" variant="secondary" onClick={() => nav('/admin/whatsapp')} style={{ alignSelf: 'flex-start' }}>Link WhatsApp again</Button> : null}
      </div> : null}
      {d.messages.length ? d.messages.slice(0, 8).map((m) => <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 20px', borderTop: '1px solid var(--border-subtle)' }}>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 13px/1.3 var(--font-sans)' }}>{m.event_label}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{fmtDate(m.created_at, { short: true })}{m.trigger === 'manual' ? ' · sent by staff' : ''}{m.error && m.status !== 'read' && m.status !== 'delivered' ? ' · ' + m.error : ''}</span></span>
        <Badge size="sm" tone={MSG_TONE[m.status] || 'neutral'}>{MSG_LABEL[m.status] || m.status}</Badge>
      </div>) : <div style={{ padding: '10px 20px 16px', borderTop: '1px solid var(--border-subtle)', font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>No WhatsApp messages to this member yet.</div>}
      {d.not_sent_log.length ? <div style={{ padding: '10px 20px 14px', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 4 }}>{d.not_sent_log.slice(0, 3).map((x, i) => <span key={i} style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{fmtDate(x.at, { short: true })}: {x.summary}</span>)}</div> : null}
    </div>}
  </Panel>;
}
