// Gym dashboard shell — ported from the Claude Design "gym-dashboard" UI kit (Shell.jsx + index App), wired to the real API.
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { shortArea } from '../../lib/format';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { staffGyms, useAuth } from '../../lib/auth';
import { useApi, useDebounced, useInterval } from '../../lib/hooks';
import { FORBIDDEN, items } from '../../lib/api';
import { member as normMember, searchQ } from './model';
import { GymLogin } from '../site/Auth';
import { SiteLayout } from '../site/Home';
import { BottomNav, Loading, Locked, msOf, ToastHost, useIsMobile, useNotify, useStableViewport } from './kit';
import { AskHost, openAsk } from './Assistant';
import { VoiceButton, VoiceHost } from './Voice';
import { DashboardFestival } from '../../components/FestivalEffects';
import { roleLabel } from './model';

const { Sidebar, TopBar, BranchSwitcher, SearchInput, IconButton, Avatar, Menu, Icon, Alert, EmptyState, Button, TabBar } = DS;

// Phone: bottom tab bar for the screens staff use all day; everything else lives under More.
const MOBILE_TABS = [{ id: 'overview', label: 'Home', icon: 'layout-grid' }, { id: 'members', label: 'Members', icon: 'users' }, { id: 'checkins', label: 'Scan', icon: 'scan-line', primary: true }, { id: 'payments', label: 'Payments', icon: 'indian-rupee' }, { id: 'more', label: 'More', icon: 'menu' }];

const Overview = lazy(() => import('./Overview'));
const HelpDrawer = lazy(() => import('./Help').then((m) => ({ default: m.HelpDrawer })));
const MyAttendance = lazy(() => import('./StaffWork').then((m) => ({ default: m.MyAttendance })));
const MembersList = lazy(() => import('./Members').then((m) => ({ default: m.MembersList })));
const MemberDetail = lazy(() => import('./Members').then((m) => ({ default: m.MemberDetail })));
const Plans = lazy(() => import('./Plans'));
const Payments = lazy(() => import('./Payments'));
const Attendance = lazy(() => import('./Operations').then((m) => ({ default: m.Attendance })));
const CheckIns = lazy(() => import('./Operations').then((m) => ({ default: m.CheckIns })));
const ImportMembers = lazy(() => import('./Operations').then((m) => ({ default: m.ImportMembers })));
const Staff = lazy(() => import('./Operations').then((m) => ({ default: m.Staff })));
const GymProfile = lazy(() => import('./More').then((m) => ({ default: m.GymProfile })));
const Notifications = lazy(() => import('./More').then((m) => ({ default: m.Notifications })));
const Reports = lazy(() => import('./More').then((m) => ({ default: m.Reports })));
const Settings = lazy(() => import('./More').then((m) => ({ default: m.Settings })));
const Drawers = lazy(() => import('./Drawers'));
const UpiQueue = lazy(() => import('./Upi').then((m) => ({ default: m.UpiQueue })));
const Visits = lazy(() => import('./Visits'));
const WhatsAppPage = lazy(() => import('./WhatsApp'));
const GymCheckinQr = lazy(() => import('./CheckinQr').then((m) => ({ default: m.GymCheckinQr })));

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'layout-grid' },
  { id: 'my-attendance', label: 'My attendance', icon: 'clock', staffOnly: true },
  { id: 'members', label: 'Members', icon: 'users', need: 'members.view' },
  { id: 'visits', label: 'Visit requests', icon: 'calendar-plus', need: 'members.view' },
  { id: 'plans', label: 'Membership Plans', icon: 'layers' },
  { id: 'memberships', label: 'Memberships', icon: 'id-card' },
  { id: 'payments', label: 'Payments', icon: 'indian-rupee', need: 'payments.view' },
  { id: 'upi', label: 'UPI to verify', icon: 'smartphone-nfc', need: 'payments.view' },
  { id: 'checkin-qr', label: 'Check-in QR', icon: 'qr-code', need: 'checkins.manage' },
  { id: 'checkins', label: 'Check-in desk', icon: 'scan-line', need: 'checkins.manage' },
  { id: 'attendance', label: 'Attendance', icon: 'calendar-check' },
  { section: 'Gym' },
  { id: 'staff', label: 'Staff & Roles', icon: 'shield', need: 'staff.manage' },
  { id: 'profile', label: 'Gym Profile', icon: 'store' },
  { id: 'notifications', label: 'Notifications', icon: 'bell' },
  { id: 'whatsapp', label: 'WhatsApp', icon: 'message-circle', need: 'members.view' },
  { id: 'reports', label: 'Reports & Analytics', icon: 'chart-column', need: 'payments.view' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const DashCtx = createContext(null);
export const useDash = () => useContext(DashCtx);
const SEL = 'dumbbel.admin.gym';
const ALL_PERMS = ['members.view', 'members.edit', 'members.archive', 'memberships.manage', 'memberships.cancel', 'payments.view', 'payments.record', 'payments.void', 'checkins.manage', 'imports.manage', 'plans.manage', 'staff.manage', 'settings.manage', 'activity.view', 'reports.export'];

// Live search: members by name / phone / member ID as you type; Enter opens the full list.
function TopSearch({ autoFocus }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const dq = useDebounced(q.trim(), 250);
  const r = useApi(() => api.get(`/v1/gyms/${gymId}/members`, { q: searchQ(dq), status: 'all', limit: 6 }), [gymId, dq], { skip: dq.length < 2 });
  const res = dq.length >= 2 ? items(r.data).map(normMember) : [];
  const go = (path) => { setOpen(false); setQ(''); nav(path); };
  const all = () => go(`/admin/members?q=${encodeURIComponent(q.trim())}`);
  return <form id="dbf-topsearch" autoComplete="off" onSubmit={(e) => { e.preventDefault(); if (res[hi] && open) go(`/admin/members/${res[hi].id}`); else if (q.trim()) all(); }}
    onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
    onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); e.target.blur?.(); } if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, res.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); } }}
    style={{ width: '100%', maxWidth: 480, position: 'relative' }} ref={(el) => { if (autoFocus && el && !el.dataset.f) { el.dataset.f = '1'; setTimeout(() => el.querySelector('input')?.focus(), 30); } }}>
    <SearchInput value={q} onChange={(v) => { setQ(v); setOpen(true); setHi(0); }} placeholder="Search members, phone, member ID" shortcut="⌘K" style={{ width: '100%' }} />
    {open && q.trim().length >= 2 ? <div style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, background: '#fff', border: '1px solid var(--border-default)', borderRadius: 'var(--box-r, 14px)', boxShadow: 'var(--shadow-pop)', zIndex: 300, overflow: 'hidden' }}>
      {r.loading || dq !== q.trim() ? <div style={{ padding: 16, display: 'flex', justifyContent: 'center' }}><DS.Spinner size={16} label="Searching" /></div>
        : r.error ? <div style={{ padding: 16, font: 'var(--type-body-s)', color: 'var(--red-700)' }}>{r.error.message}</div>
          : res.length ? <div style={{ padding: '6px 0' }}>{res.map((m, i) => <button key={m.id} type="button" onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setHi(i)} onClick={() => go(`/admin/members/${m.id}`)}
            style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '8px 14px', border: 'none', background: i === hi ? 'var(--grey-50)' : 'transparent', cursor: 'pointer', textAlign: 'left' }}>
            <Avatar name={m.name} src={m.photo} size={30} />
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 14px/1.2 var(--font-sans)' }}>{m.name}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>+91 {m.phone}{m.mid ? ' · ' + m.mid : ''}{m.plan !== '—' ? ' · ' + m.plan : ''}</span></span>
            <DS.Badge size="sm" dot tone={msOf(m.status)[0]}>{msOf(m.status)[1]}</DS.Badge>
          </button>)}
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={all} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 14px', border: 'none', borderTop: '1px solid var(--border-subtle)', background: 'transparent', cursor: 'pointer', font: '500 13px/1 var(--font-sans)', color: 'var(--grey-600)' }}><Icon name="search" size={14} />See all results for “{q.trim()}”</button></div>
            : <div style={{ padding: 16, font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>No members match “{q.trim()}”. Try a 10-digit mobile number or member ID.</div>}
    </div> : null}
  </form>;
}

function Shell({ children }) {
  const { me, logout } = useAuth();
  const d = useDash();
  const [helpOpen, setHelpOpen] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const mobile = useIsMobile();
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1100);
  const [navOpen, setNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => { setNavOpen(false); setSearchOpen(false); }, [loc.pathname, loc.search]);
  useEffect(() => { if (mobile) window.scrollTo(0, 0); }, [loc.pathname, mobile]);
  DS.useDsScrollLock(mobile && navOpen);
  useStableViewport();
  const seg = loc.pathname.replace(/^\/admin\/?/, '').split('/')[0] || 'overview';
  const page = seg === 'import' ? 'members' : seg;
  const can = (n) => !n.need || d.can(n.need);
  const items = NAV.filter((n) => !n.staffOnly || d.role !== 'owner').map((n) => (n.section ? n : { ...n, locked: !can(n), badge: n.id === 'members' && d.memberCount ? d.memberCount : n.id === 'upi' && d.upiToVerify ? d.upiToVerify : n.id === 'visits' && d.visitRequests ? d.visitRequests : undefined }));
  const user = me?.name || me?.user?.name || 'You';
  const current = d.gyms.find((g) => g.id === d.gymId);
  const orgGyms = d.gyms.filter((g) => !current?.org_id || !g.org_id || g.org_id === current.org_id);
  const single = orgGyms.length === 1;
  const branches = orgGyms.map((g) => (single
    ? { id: g.id, name: shortArea(d.gym?.area, d.gym?.name) || d.gym?.city || 'Main branch', area: [d.gym?.city, roleLabel(g.role)].filter(Boolean).join(' · ') }
    : { id: g.id, name: g.name, area: [g.area, g.city].filter(Boolean).join(', ') || roleLabel(g.role) }));

  const [branchSheet, setBranchSheet] = useState(false);
  const pickBranch = (id) => { setBranchSheet(false); if (id !== d.gymId) { d.setGymId(id); d.notify({ tone: 'info', title: 'Switched to ' + (branches.find((b) => b.id === id)?.name || 'gym'), message: 'Members, payments and attendance now show this gym' }); } };
  const gymTitle = single ? d.gym?.name || current?.name || 'Your gym' : (d.gym?.name || current?.name || 'Your gym').split(' · ')[0];
  const curBranch = branches.find((b) => b.id === d.gymId) || branches[0] || {};
  // Mobile: the dropdown menu was clipped by the header, so branches open in a bottom sheet instead.
  const mobileSwitcher = <button type="button" onClick={() => setBranchSheet(true)} title={[gymTitle, curBranch.name].filter(Boolean).join(' · ')} style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', maxWidth: 260, height: 40, padding: '0 8px 0 10px', border: '1px solid var(--grey-200)', borderRadius: 'var(--ctl-r, 10px)', background: '#fff', cursor: 'pointer', textAlign: 'left' }}>
    <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '600 13px/1.1 var(--font-sans)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{gymTitle}</span><span style={{ font: '400 12px/1.1 var(--font-sans)', color: 'var(--text-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{curBranch.name}</span></span>
    <Icon name="chevrons-up-down" size={14} color="var(--grey-500)" style={{ flex: 'none' }} />
  </button>;
  const branchSheetEl = branchSheet ? <div style={{ position: 'fixed', inset: 0, zIndex: 400, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
    <div onClick={() => setBranchSheet(false)} style={{ position: 'absolute', inset: 0, background: 'var(--surface-overlay)' }} />
    <div role="dialog" aria-label="Switch branch" style={{ position: 'relative', background: '#fff', borderRadius: '20px 20px 0 0', padding: '10px 12px calc(16px + env(safe-area-inset-bottom))', maxHeight: '75dvh', overflowY: 'auto', animation: 'dbf-rise var(--dur-base) var(--ease-out)' }}>
      <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--grey-200)', margin: '0 auto 12px' }} />
      <div style={{ font: 'var(--type-overline)', color: 'var(--grey-500)', padding: '0 8px 8px' }}>{single ? 'Your gym' : `Branches · ${branches.length}`}</div>
      {branches.map((b) => <button key={b.id} type="button" onClick={() => pickBranch(b.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 8px', border: 'none', borderRadius: 'var(--box-r, 12px)', background: b.id === d.gymId ? 'var(--grey-100)' : 'transparent', cursor: 'pointer', textAlign: 'left' }}>
        <Icon name="map-pin" size={18} color="var(--grey-500)" />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 15px/1.2 var(--font-sans)' }}>{b.name}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{b.area}</span></span>
        {b.id === d.gymId ? <Icon name="check" size={18} /> : null}
      </button>)}
      {d.isOwner ? <button type="button" onClick={() => { setBranchSheet(false); nav('/admin/profile?tab=branches'); }} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 8px', border: 'none', borderTop: '1px solid var(--border-subtle)', marginTop: 6, background: 'transparent', cursor: 'pointer', font: '500 14px/1.2 var(--font-sans)' }}><Icon name="plus" size={18} />Add or manage branches</button> : null}
    </div>
  </div> : null;
  const switcher = <BranchSwitcher compact={mobile} gymName={single ? d.gym?.name || current?.name || 'Your gym' : (d.gym?.name || current?.name || 'Your gym').split(' · ')[0]} branches={branches} value={d.gymId} onChange={(id) => { if (id !== d.gymId) { d.setGymId(id); d.notify({ tone: 'info', title: 'Switched to ' + (branches.find((b) => b.id === id)?.name || 'gym'), message: 'Members, payments and attendance now show this gym' }); } }} />;
  const accountMenu = <Menu align="right" width={260} trigger={<button type="button" style={{ display: 'flex', alignItems: 'center', gap: 8, border: 'none', background: 'none', cursor: 'pointer', padding: mobile ? 2 : '4px 4px 4px 8px', borderRadius: 'var(--ctl-r, 10px)' }}><Avatar name={user} src={me?.photo_url || me?.user?.photo_url} size={30} />{mobile ? null : <Icon name="chevron-down" size={14} color="var(--grey-500)" />}</button>}
    items={[
      { header: <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}><span style={{ font: '600 14px/1.2 var(--font-sans)' }}>{user}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{roleLabel(d.role, d.staffRole)} · {d.gym?.name || current?.name}</span></div> },
      { divider: true },
      { label: 'Account settings', icon: 'settings', onClick: () => nav('/admin/settings') },
      { label: 'Gym profile', icon: 'store', onClick: () => nav('/admin/profile') },
      { label: 'Help · How do I…?', icon: 'circle-help', onClick: () => setHelpOpen(true) },
      { divider: true },
      { label: 'Sign out', icon: 'log-out', danger: true, onClick: async () => { await logout(); nav('/'); } },
    ]} />;
  const sidebar = (isCollapsed) => <Sidebar collapsed={isCollapsed} items={items} value={page} onChange={(id) => { nav(id === 'overview' ? '/admin' : `/admin/${id}`); }}
    header={<div style={{ display: 'flex', alignItems: 'center', justifyContent: isCollapsed ? 'center' : 'space-between', height: 28 }}>{!isCollapsed ? <DS.Wordmark size={17} /> : null}<IconButton icon={mobile ? 'x' : isCollapsed ? 'panel-left-open' : 'panel-left-close'} label={mobile ? 'Close menu' : 'Toggle sidebar'} size="sm" onClick={() => (mobile ? setNavOpen(false) : setCollapsed(!isCollapsed))} /></div>}
    footer={!isCollapsed ? <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 6px' }}><Icon name="smartphone" size={15} color="var(--grey-500)" /><span style={{ font: 'var(--type-caption)', color: 'var(--grey-600)' }}>Same account on <b style={{ fontWeight: 500, color: 'var(--grey-900)' }}>DUMBBEL.fit Admin</b> app</span></div> : null} />;

  useEffect(() => { document.body.classList.add('a-glass'); return () => document.body.classList.remove('a-glass'); }, []); // frosted dashboard (styles.css)
  useEffect(() => {
    const h = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.querySelector('#dbf-topsearch input')?.focus(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  if (mobile) {
    const tabValue = MOBILE_TABS.some((t) => t.id === page) ? page : 'more';
    return <div className="dbf-admin-m" style={{ minHeight: '100dvh', background: 'var(--admin-bg, var(--grey-25))' }}>
      {navOpen ? <div style={{ position: 'fixed', inset: 0, zIndex: 350, display: 'flex' }}>
        <div style={{ height: '100%', maxWidth: '86vw', overflowY: 'auto', background: '#fff', boxShadow: 'var(--shadow-modal)', animation: 'dbf-slide-in var(--dur-base) var(--ease-out)' }}>{sidebar(false)}</div>
        <div onClick={() => setNavOpen(false)} style={{ flex: 1, background: 'var(--surface-overlay)' }} />
      </div> : null}
      <header style={{ position: 'sticky', top: 0, zIndex: 40, background: 'var(--topbar-bg, rgba(255,255,255,.92))', backdropFilter: 'saturate(180%) blur(14px)', WebkitBackdropFilter: 'saturate(180%) blur(14px)', borderBottom: '1px solid var(--border-subtle)', paddingTop: 'env(safe-area-inset-top)' }}>
        <div style={{ height: 56, display: 'flex', alignItems: 'center', gap: 4, padding: '0 8px 0 12px' }}>
          <button type="button" onClick={() => nav('/admin')} aria-label="Overview" style={{ border: 'none', background: 'none', padding: 0, display: 'flex', cursor: 'pointer', flex: 'none' }}><DS.LogoMark size={30} /></button>
          <div style={{ flex: 1, minWidth: 0, marginLeft: 6 }}>{mobileSwitcher}</div>
          <IconButton icon={searchOpen ? 'x' : 'search'} label="Search" onClick={() => setSearchOpen(!searchOpen)} />
          {d.canPay ? <IconButton icon="sparkles" label="Ask DUMBBEL" onClick={() => openAsk()} /> : null}
          <IconButton icon="bell" label="Notifications" badge={!!d.attention} onClick={() => nav(d.visitRequests ? '/admin/visits' : '/admin/notifications')} />
          {accountMenu}
        </div>
        {searchOpen ? <div style={{ padding: '0 12px 12px' }}><TopSearch autoFocus /></div> : null}
      </header>
      <main style={{ padding: '18px 16px calc(var(--bnav-h) + 40px)' }}>
        {d.gym?.status === 'pending' ? <Alert tone="warning" title="Verification pending" style={{ marginBottom: 20 }} action={d.isOwner ? <Button size="sm" variant="secondary" onClick={() => nav('/admin/profile?tab=verification')}>Upload documents</Button> : null}>You can set up plans and import members. Member QR access goes live once we verify your documents.</Alert> : null}
        {d.gym?.status === 'suspended' || d.gym?.status === 'rejected' ? <Alert tone="danger" title={d.gym.status === 'suspended' ? 'Gym suspended' : 'Verification rejected'} style={{ marginBottom: 20 }}>{d.gym.status_reason || d.gym.reason || 'Contact DUMBBEL.fit support for help.'}</Alert> : null}
        {page === 'overview' && d.visitRequests ? <Alert tone="info" title={`${d.visitRequests} new visit request${d.visitRequests > 1 ? 's' : ''}`} style={{ marginBottom: 20 }} action={<Button size="sm" onClick={() => nav('/admin/visits')}>Review</Button>}>Confirm or suggest another time — they’re notified straight away.</Alert> : null}
        <Suspense fallback={<Loading />}>{items.find((n) => n.id === page)?.locked ? <Locked reason={`Your role doesn’t include “${NAV.find((n) => n.id === page)?.need}”. Ask the gym owner to update your permissions in Staff & Roles.`} /> : children}</Suspense>
      </main>
      {branchSheetEl}
      {helpOpen ? <Suspense fallback={null}><HelpDrawer page={page} onClose={() => setHelpOpen(false)} /></Suspense> : null}
      {d.canPay ? <><AskHost /><VoiceHost /></> : null}
      <DashboardFestival />
      <BottomNav items={MOBILE_TABS} value={tabValue} onChange={(id) => (id === 'more' ? setNavOpen(true) : id === 'checkins' ? d.openAction('scan') : nav(id === 'overview' ? '/admin' : `/admin/${id}`))} />
    </div>;
  }

  return <div style={{ display: 'flex', height: '100dvh', background: 'var(--admin-bg, var(--grey-25))' }}>
    {sidebar(collapsed)}
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <TopBar
        left={switcher}
        center={<TopSearch />}
        right={<>
          {d.canPay ? <VoiceButton style={{ width: 36, height: 36, borderRadius: 99 }} /> : null}
          {d.canPay ? <Button size="sm" variant="secondary" shape="pill" icon="sparkles" onClick={() => openAsk()}>Ask DUMBBEL</Button> : null}
          <IconButton icon="circle-help" label="Help" onClick={() => setHelpOpen(true)} />
          <IconButton icon="bell" label="Notifications" badge={!!d.attention} onClick={() => nav(d.visitRequests ? '/admin/visits' : '/admin/notifications')} />
          {accountMenu}
        </>} />
      <main style={{ flex: 1, overflowY: 'auto', padding: '28px clamp(20px,3vw,40px) 64px' }}>
        {d.gym?.status === 'pending' ? <Alert tone="warning" title="Verification pending" style={{ marginBottom: 20 }} action={d.isOwner ? <Button size="sm" variant="secondary" onClick={() => nav('/admin/profile?tab=verification')}>Upload documents</Button> : null}>You can set up plans and import members. Member QR access goes live once we verify your documents.</Alert> : null}
        {d.gym?.status === 'suspended' || d.gym?.status === 'rejected' ? <Alert tone="danger" title={d.gym.status === 'suspended' ? 'Gym suspended' : 'Verification rejected'} style={{ marginBottom: 20 }}>{d.gym.status_reason || d.gym.reason || 'Contact DUMBBEL.fit support for help.'}</Alert> : null}
        <div style={{ maxWidth: 1320, margin: '0 auto' }}>
          {page === 'overview' && d.visitRequests ? <Alert tone="info" title={`${d.visitRequests} new visit request${d.visitRequests > 1 ? 's' : ''}`} style={{ marginBottom: 20 }} action={<Button size="sm" onClick={() => nav('/admin/visits')}>Review</Button>}>Confirm or suggest another time — they’re notified straight away.</Alert> : null}
        <Suspense fallback={<Loading />}>{items.find((n) => n.id === page)?.locked ? <Locked reason={`Your role doesn’t include “${NAV.find((n) => n.id === page)?.need}”. Ask the gym owner to update your permissions in Staff & Roles.`} /> : children}</Suspense>
        </div>
      </main>
    </div>
    {helpOpen ? <Suspense fallback={null}><HelpDrawer page={page} onClose={() => setHelpOpen(false)} /></Suspense> : null}
    {d.canPay ? <><AskHost /><VoiceHost /></> : null}
    <DashboardFestival />
  </div>;
}

function Dashboard() {
  const { api, me, session, isAuthed, reloadMe } = useAuth();
  const nav = useNavigate();
  const gyms = useMemo(() => staffGyms(me, session).filter((g) => g.id), [me, session]);
  const [gymIdState, setGymIdState] = useState(() => { try { return localStorage.getItem(SEL) || ''; } catch { return ''; } });
  const gymId = gyms.find((g) => g.id === gymIdState) ? gymIdState : gyms[0]?.id;
  const meta = gyms.find((g) => g.id === gymId);
  const gymQ = useApi(() => api.get(`/v1/gyms/${gymId}`), [gymId], { skip: !gymId || !isAuthed });
  const gym = gymQ.data?.gym || gymQ.data;
  const countQ = useApi(() => api.get(`/v1/gyms/${gymId}/members`, { limit: 1 }), [gymId], { skip: !gymId });
  const [modal, setModal] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [notifyFn, setNotifyFn] = useState(() => () => {});

  const setGymId = (id) => { setGymIdState(id); try { localStorage.setItem(SEL, id); } catch { /* */ } nav('/admin'); };
  const role = meta?.role || gym?.me?.role || 'staff';
  const isOwner = role === 'owner';
  const perms = useMemo(() => {
    const list = (Array.isArray(gym?.me?.permissions) && gym.me.permissions) || meta?.permissions;
    if (list) return new Set(list);
    // Fallback for older sessions without permissions[]
    if (isOwner) return new Set(ALL_PERMS);
    const base = ['members.view', 'members.edit', 'memberships.manage', 'checkins.manage', 'imports.manage'];
    if (meta?.can_record_payments) base.push('payments.view', 'payments.record');
    return new Set(base);
  }, [gym, meta, isOwner]);
  const can = useCallback((p) => perms.has(p), [perms]);
  const canPay = can('payments.view');
  const sumQ = useApi(() => api.get(`/v1/gyms/${gymId}/summary`), [gymId, refresh], { skip: !gymId || !perms.has('payments.view') });
  const upiToVerify = sumQ.data?.numbers?.upi_to_verify || 0;
  const memberCount = countQ.data?.total ?? countQ.data?.counts?.all ?? null;
  // Visit requests from DUMBBEL Explore: badge + a toast when a new one arrives (checked every minute).
  const visitsQ = useApi(() => api.get(`/v1/gyms/${gymId}/visits`, { view: 'requests', limit: 1 }), [gymId, refresh], { skip: !gymId || !perms.has('members.view') });
  useInterval(() => visitsQ.reload(true), 60000, !!gymId && perms.has('members.view'));
  const visitRequests = visitsQ.data?.counts?.requests || 0;
  const lastVisits = useRef(null);
  useEffect(() => { lastVisits.current = null; }, [gymId]);
  useEffect(() => {
    if (!visitsQ.data) return;
    if (lastVisits.current !== null && visitRequests > lastVisits.current) notifyFn({ title: 'New visit request', message: 'Someone booked a visit from DUMBBEL Explore — open Visit requests to confirm.' });
    lastVisits.current = visitRequests;
  }, [visitsQ.data]); // eslint-disable-line react-hooks/exhaustive-deps
  // Keep this person's own access current: an owner can change a role at any time. Checked every 45 seconds while
  // the tab is open, whenever it comes back into view, and straight away if the server refuses something.
  const syncAccess = useCallback(async () => {
    if (document.visibilityState !== 'visible' || !isAuthed) return;
    reloadMe();
    if (!gymId) return;
    try { const g = await api.get(`/v1/gyms/${gymId}`); gymQ.setData((old) => (JSON.stringify(old) === JSON.stringify(g) ? old : g)); } catch { /* shown by the page itself */ }
  }, [api, gymId, isAuthed, reloadMe]); // eslint-disable-line react-hooks/exhaustive-deps
  useInterval(syncAccess, 45000, !!gymId);
  useEffect(() => {
    let last = 0;
    const run = () => { if (Date.now() - last > 3000) { last = Date.now(); syncAccess(); } };
    window.addEventListener(FORBIDDEN, run);
    document.addEventListener('visibilitychange', run);
    return () => { window.removeEventListener(FORBIDDEN, run); document.removeEventListener('visibilitychange', run); };
  }, [syncAccess]);
  const bump = useCallback(() => setRefresh((r) => r + 1), []);
  const openAction = useCallback((a, m) => {
    if (a === 'scan') setModal({ k: 'scan' }); // one scan in a popup: member QR → check-in, gym QR → my shift
    else if (a === 'staff') nav('/admin/staff?add=1');
    else setModal({ k: a, m });
  }, [nav]);

  const ctx = { gyms, gymId, setGymId, gym, meta, role, staffRole: meta?.staff_role || gym?.me?.staff_role, isOwner, can, canPay, upiToVerify, memberCount, visitRequests, reloadGym: gymQ.reload, refresh, bump, openAction, notify: notifyFn, attention: visitRequests > 0 };
  return <DashCtx.Provider value={ctx}>
    <NotifyBridge onReady={setNotifyFn} />
    <Shell>
      <Routes key={gymId}>
        <Route index element={<Overview />} />
        <Route path="members" element={<MembersList />} />
        <Route path="members/:memberId" element={<MemberDetail />} />
        <Route path="memberships" element={<MembersList mode="memberships" />} />
        <Route path="plans" element={<Plans />} />
        <Route path="payments" element={<Payments />} />
        <Route path="upi" element={<UpiQueue />} />
        <Route path="visits" element={<Visits />} />
        <Route path="whatsapp" element={<WhatsAppPage />} />
        <Route path="checkin-qr" element={<GymCheckinQr />} />
        <Route path="checkins" element={<CheckIns />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="my-attendance" element={<MyAttendance />} />
        <Route path="import" element={<ImportMembers />} />
        <Route path="import/:importId" element={<ImportMembers />} />
        <Route path="staff" element={<Staff />} />
        <Route path="profile" element={<GymProfile />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<EmptyState icon="layout-template" title="Page not found" action={<Button onClick={() => nav('/admin')}>Go to overview</Button>} />} />
      </Routes>
    </Shell>
    {modal ? <Suspense fallback={null}><Drawers modal={modal} onClose={() => setModal(null)} onDone={() => { setModal(null); bump(); }} /></Suspense> : null}
  </DashCtx.Provider>;
}

// Exposes the ToastHost's notify() to the dashboard context.
function NotifyBridge({ onReady }) {
  const notify = useNotify();
  useEffect(() => { onReady(() => notify); }, [notify, onReady]);
  return null;
}

export default function AdminApp() {
  const { isAuthed, me, meError, session, logout } = useAuth();
  const nav = useNavigate();
  if (!isAuthed) return <GymLogin />;
  if (!me && !meError) return <div style={{ height: '100vh', display: 'grid', placeItems: 'center' }}><DS.Spinner size={26} label="Loading your gym" /></div>;
  if (!staffGyms(me, session).length) {
    return <SiteLayout><div style={{ maxWidth: 440, margin: '80px auto', padding: '0 20px' }}>
      <EmptyState icon="user-search" title="No gym is linked to this number" description="Ask your gym owner to add this number in Staff & Roles, then log in again — or register your own gym."
        action={<Button shape="pill" onClick={() => nav('/register')}>Register a new gym</Button>} secondaryAction={<Button shape="pill" variant="ghost" onClick={logout}>Sign out</Button>} />
    </div></SiteLayout>;
  }
  return <ToastHost><Dashboard /></ToastHost>;
}
