import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi, useDebounced, useInterval, usePaged } from '../../lib/hooks';
import { fmtDate, fmtDateTime, phoneIn, phoneStr, title } from '../../lib/format';
import Login from '../../components/Login';
import Logo from '../../components/Logo';
import { ExecActivity, ExecCities, ExecGym, ExecGyms, ExecOverview, ExecSystem, ExecUpi, ExecUsers, TestGymToggle } from './Exec';
import { Insights, Today } from './Insights';
import { Deletions } from './Deletions';
import { GymHealth } from './Health';
import { ConsoleFestival } from './Festival';
import DS from '../../ds';
import { ToastHost } from '../admin/kit';
import { Alert, Avatar, Badge, Button, Card, Empty, ErrorBox, Field, Input, KV, Loading, Modal, PageHead, PhoneInput, Tabs, Textarea, useToast } from '../../components/ui';

const { Icon } = DS;
const NAV = [
  ['Business', [['/console', 'Overview', 'layout-dashboard'], ['/console/health', 'Gym health', 'heart-pulse'], ['/console/today', 'Today', 'phone-call'], ['/console/insights', 'Insights', 'chart-line'], ['/console/upi', 'UPI payments', 'qr-code']]],
  ['Gyms', [['/console/gyms', 'Gyms', 'building-2'], ['/console/approvals', 'Approvals', 'badge-check'], ['/console/deletions', 'Deletions', 'trash-2'], ['/console/cities', 'Cities', 'map']]],
  ['People', [['/console/users', 'Users', 'users'], ['/console/change-phone', 'Change phone', 'smartphone'], ['/console/admins', 'Admins', 'shield-check']]],
  ['Platform', [['/console/activity', 'Activity', 'activity'], ['/console/festival', 'Festival effects', 'sparkles'], ['/console/system', 'System', 'server']]],
];

const STATUSES = [{ value: 'pending', label: 'Pending review' }, { value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }, { value: 'rejected', label: 'Rejected' }, { value: '', label: 'All' }];

function GymList() {
  const { api } = useAuth();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const status = sp.get('status') ?? 'pending';
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const list = usePaged((cursor) => api.get('/v1/internal/gyms', { status: status || undefined, q: dq || undefined, limit: 50, cursor }), [status, dq]);
  return (
    <>
      <PageHead title="Gyms" sub="Review registrations and manage gym status." />
      <Card pad={false}>
        <div style={{ padding: '4px 16px 0' }}><Tabs tabs={STATUSES} value={status} onChange={(v) => setSp({ status: v })} counts={list.meta?.counts || {}} /></div>
        <div className="toolbar"><div className="search"><Input placeholder="Search name, city, owner phone" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
        <ErrorBox error={list.error} onRetry={list.reload} />
        {list.loading && !list.rows.length ? <Loading /> : !list.rows.length ? <Empty icon="✓" title="Nothing here" /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Gym</th><th>Owner</th><th>Location</th><th>Docs</th><th>Status</th><th>Registered</th></tr></thead>
            <tbody>{list.rows.map((g) => (
              <tr key={g.id} className="clickable" onClick={() => nav(`/console/approvals/${g.id}`)}>
                <td><div className="cell-person"><Avatar name={g.name} src={g.logo_url} size={32} /><div><b>{g.name}{g.is_test ? <span className="muted small"> · test</span> : null}</b><small>{g.code_prefix || ''}</small></div></div></td>
                <td>{g.owner_name || g.owner?.name || '—'}<div className="muted small">{phoneStr(g.owner_phone || g.owner?.phone || g.phone)}</div></td>
                <td className="muted">{[g.area, g.city].filter(Boolean).join(', ') || '—'}</td>
                <td>{g.documents_count ?? g.docs_count ?? (Array.isArray(g.documents) ? g.documents.length : '—')}</td>
                <td><Badge status={g.status} /></td>
                <td className="muted nowrap">{fmtDate(g.created_at)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {list.hasMore && <div className="more-row"><Button variant="secondary" onClick={list.more}>Load more</Button></div>}
      </Card>
    </>
  );
}

function ActionModal({ action, gym, onClose, onDone }) {
  const { api } = useAuth();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const needs = action === 'reject' || action === 'suspend';
  const go = async () => {
    setBusy(true); setErr(null);
    try { await api.post(`/v1/internal/gyms/${gym.id}/${action}`, reason ? { reason } : {}); toast(`Gym ${action === 'reinstate' ? 'reinstated' : `${action}${action.endsWith('e') ? 'd' : 'ed'}`} — owner notified by SMS`); onDone(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`${title(action)} ${gym.name}?`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant={needs ? 'danger' : 'primary'} loading={busy} disabled={needs && !reason.trim()} onClick={go}>{title(action)}</Button></>}>
      <div className="stack">
        <ErrorBox error={err} />
        <p className="muted">The owner will receive an SMS.</p>
        <Field label={needs ? 'Reason *' : 'Note (optional)'} hint={needs ? 'Shown to the owner' : undefined}><Textarea value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function GymDetail() {
  const { id } = useParams();
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get(`/v1/internal/gyms/${id}`), [id]);
  const [action, setAction] = useState(null);
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} onRetry={q.reload} />;
  const g = q.data?.gym || q.data;
  const docs = items(q.data?.documents || g.documents);
  const owner = q.data?.owner || g.owner || {};
  const st = g.status;
  const photos = items(q.data?.photos || g.photos);
  const photosReq = q.data?.photos_required || g.photos_required || 3;
  return (
    <>
      <PageHead back={<Link to="/console/approvals" className="back">← Approvals</Link>} title={g.name} sub={<span className="row" style={{ gap: 8 }}><Badge status={st} />{g.is_test ? <span className="muted">Test gym ·</span> : null} Registered {fmtDateTime(g.created_at)}</span>}
        actions={<>
          <Button variant="secondary" onClick={() => nav(`/console/gyms/${g.id}/analytics`)}>People & money</Button>
          <TestGymToggle gym={g} variant="secondary" size="md" onDone={() => q.reload(true)} />
          {st === 'pending' && <><Button variant="danger-ghost" onClick={() => setAction('reject')}>Reject</Button><Button disabled={photos.length < photosReq} title={photos.length < photosReq ? `Needs ${photosReq} photos` : undefined} onClick={() => setAction('approve')}>Approve</Button></>}
          {st === 'active' && <Button variant="danger-ghost" onClick={() => setAction('suspend')}>Suspend</Button>}
          {(st === 'suspended' || st === 'rejected') && <Button onClick={() => setAction('reinstate')}>Reinstate</Button>}
        </>} />
      {(g.status_reason || g.reason) && <Alert tone="warn">Reason on file: {g.status_reason || g.reason}</Alert>}
      <div className="grid g-main mt">
        <Card title="Details">
          <KV rows={[
            ['Owner', owner.name || g.owner_name], ['Owner phone', phoneStr(owner.phone || g.owner_phone)], ['Owner user ID', <span className="mono">{owner.id || g.owner_id || g.owner_user_id || '—'}</span>],
            ['Gym phone', phoneStr(g.phone)], ['Email', g.email], ['GSTIN', g.gstin], ['Address', [g.address_line, g.area, g.city, g.state, g.pincode].filter(Boolean).join(', ')],
            ['Code prefix', g.code_prefix], ['Members', g.counts?.members ?? g.members_count ?? g.stats?.members], ['Staff', g.counts?.staff], ['Test gym', g.is_test ? 'Yes — left out of console numbers' : 'No'], ['Gym ID', <span className="mono">{g.id}</span>],
          ]} />
        </Card>
        <Card title={`Documents (${docs.length})`}>
          {!docs.length ? <Empty icon="▤" title="No documents uploaded" /> : (
            <div className="list">{docs.map((d, i) => (
              <div className="list-item" key={d.id || i}>
                <span className="feed-dot" style={{ background: '#f0f0ee' }}>▤</span>
                <div className="grow"><b>{title(d.type)}</b><div className="muted small">{fmtDateTime(d.created_at)}{d.status ? ` · ${title(d.status)}` : ''}</div></div>
                {(d.url || d.signed_url) && <a className="btn btn-secondary btn-sm" href={d.url || d.signed_url} target="_blank" rel="noreferrer">Open</a>}
              </div>
            ))}<p className="muted small mt">Links expire after 5 minutes — <button className="link" onClick={() => q.reload()}>refresh</button> if one has expired.</p></div>
          )}
        </Card>
      </div>
      <Card title={`Gym photos (${photos.length} / ${photosReq})`} className="mt">
        {photos.length < photosReq && <Alert tone="warn">At least {photosReq} photos are required before this gym can be approved.</Alert>}
        {!photos.length ? <Empty icon="▣" title="No photos uploaded" /> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 10 }}>{photos.map((p) => (
            <a key={p.id} href={p.url} target="_blank" rel="noreferrer" style={{ display: 'block', aspectRatio: '4/3', borderRadius: 10, overflow: 'hidden', background: '#f0f0ee' }}><img src={p.url} alt="Gym" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /></a>
          ))}</div>
        )}
      </Card>
      {action && <ActionModal action={action} gym={g} onClose={() => setAction(null)} onDone={() => { setAction(null); q.reload(true); }} />}
    </>
  );
}

function Admins() {
  const { api, me } = useAuth();
  const toast = useToast();
  const q = useApi(() => api.get('/v1/internal/admins'), []);
  const [f, setF] = useState({ name: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [rm, setRm] = useState(null);
  const add = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.post('/v1/internal/admins', { phone: phoneIn(f.phone), name: f.name || null }); toast('Admin added'); setF({ name: '', phone: '' }); q.reload(true); } catch (e2) { toast(e2.message, 'error'); } finally { setBusy(false); }
  };
  const myId = me?.user?.id || me?.id;
  return <>
    <PageHead title="Platform admins" sub="People who can open this console. They sign in with OTP on their own number." />
    <div className="grid g-main">
      <Card title="Admins" pad={false}>
        <ErrorBox error={q.error} onRetry={q.reload} />
        {q.loading && !q.data ? <Loading /> : <div className="table-wrap"><table className="table">
          <thead><tr><th>Name</th><th>Phone</th><th>User ID</th><th /></tr></thead>
          <tbody>{items(q.data).map((u) => <tr key={u.id}><td><div className="cell-person"><Avatar name={u.name || '?'} size={30} /><b>{u.name || '—'}</b></div></td><td>{phoneStr(u.phone)}</td><td className="mono">{u.id}</td>
            <td>{u.id !== myId ? <Button size="sm" variant="danger-ghost" onClick={() => setRm(u)}>Remove</Button> : <span className="muted small">You</span>}</td></tr>)}</tbody>
        </table></div>}
      </Card>
      <Card title="Add admin">
        <form className="stack" onSubmit={add}>
          <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Mobile number *"><PhoneInput value={f.phone} onChange={(v) => setF({ ...f, phone: v })} /></Field>
          <Button type="submit" loading={busy} disabled={f.phone.length !== 10}>Add admin</Button>
        </form>
      </Card>
    </div>
    <Modal open={!!rm} onClose={() => setRm(null)} title={`Remove ${rm?.name || 'admin'}?`} footer={<><Button variant="ghost" onClick={() => setRm(null)}>Cancel</Button><Button variant="danger" onClick={async () => { try { await api.del(`/v1/internal/admins/${rm.id}`); toast('Admin removed'); setRm(null); q.reload(true); } catch (e) { toast(e.message, 'error'); } }}>Remove</Button></>}>
      <p className="muted">They lose access to the internal console immediately.</p>
    </Modal>
  </>;
}

function ChangePhone() {
  const { api } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ user_id: '', phone: '', ticket_ref: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { await api.post(`/v1/internal/users/${f.user_id.trim()}/change-phone`, { new_phone: phoneIn(f.phone), ticket_ref: f.ticket_ref }); toast('Phone changed — all sessions revoked'); setF({ user_id: '', phone: '', ticket_ref: '' }); } catch (e2) { setErr(e2); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHead title="Change user phone" sub="Support-only. The user's sessions are revoked immediately." />
      <Card>
        <form className="stack" onSubmit={submit} style={{ maxWidth: 520 }}>
          <ErrorBox error={err} />
          <Field label="User ID *"><Input required className="input mono" value={f.user_id} onChange={(e) => setF({ ...f, user_id: e.target.value })} /></Field>
          <Field label="New phone *"><PhoneInput required value={f.phone} onChange={(v) => setF({ ...f, phone: v })} /></Field>
          <Field label="Support ticket reference *"><Input required value={f.ticket_ref} onChange={(e) => setF({ ...f, ticket_ref: e.target.value })} placeholder="SUP-1234" /></Field>
          <div><Button type="submit" variant="danger" loading={busy} disabled={f.phone.length !== 10}>Change phone</Button></div>
        </form>
      </Card>
    </>
  );
}

export default function ConsoleApp() {
  const { isAuthed, me, logout, api } = useAuth();
  const [navOpen, setNavOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setNavOpen(false); }, [loc.pathname]);
  const admin = isAuthed && me && (me.user || me).is_platform_admin !== false;
  const del = useApi(() => (admin ? api.get('/v1/internal/gym-deletions', { status: 'pending', limit: 1 }) : Promise.resolve(null)), [admin, loc.pathname]);
  useInterval(() => del.reload(true), 60000, !!admin);
  const waiting = del.data?.counts?.pending || 0;
  if (!isAuthed) return <Login heading="Internal console" sub="Dumbbel.fit team only." />;
  if (me && (me.user || me).is_platform_admin === false) {
    return <div className="full-center"><Empty icon="★" title="Not a platform admin" action={<Button variant="ghost" onClick={logout}>Sign out</Button>}>This number doesn’t have access to the internal console. Ask an existing admin to add you.</Empty></div>;
  }
  return (
    <ToastHost><div className={`shell${navOpen ? ' nav-open' : ''}`} onClick={navOpen ? (e) => { if (e.target === e.currentTarget) setNavOpen(false); } : undefined}>
      <aside className="sidebar">
        <Link to="/console" style={{ textDecoration: 'none' }}><Logo size={18} inverse /></Link>
        <div className="gym-switch"><small>DUMBBEL.fit</small><b>Executive console</b></div>
        <nav className="nav">
          {NAV.map(([group, links]) => <div key={group} className="nav-group">
            <div className="nav-label">{group}</div>
            {links.map(([to, label, icon]) => <NavLink key={to} to={to} end={to === '/console'}>
              <Icon name={icon} size={17} className="ico" /><span className="grow">{label}</span>
              {to === '/console/deletions' && waiting ? <span className="nav-count" title={`${waiting} waiting`}>{waiting}</span> : null}
            </NavLink>)}
          </div>)}
        </nav>
        <div className="sidebar-foot">
          <Avatar name={me?.name || 'Team'} size={32} />
          <div className="grow"><b className="truncate">{me?.name || me?.user?.name || 'Team member'}</b><small>{me?.phone || ''}</small></div>
          <button className="icon-btn" onClick={logout} title="Log out" aria-label="Log out"><Icon name="log-out" size={17} /></button>
        </div>
      </aside>
      <div className="main">
        <div className="topbar"><button type="button" className="icon-btn" aria-label="Open menu" aria-expanded={navOpen} onClick={() => setNavOpen(true)}><Icon name="menu" size={20} /></button><Logo size={16} /><Button size="sm" variant="ghost" onClick={logout}>Log out</Button></div>
        <div className="content">
          <Routes>
            <Route index element={<ExecOverview />} />
            <Route path="today" element={<Today />} />
            <Route path="health" element={<GymHealth />} />
            <Route path="upi" element={<ExecUpi />} />
            <Route path="insights" element={<Navigate to="/console/insights/forecast" replace />} />
            <Route path="insights/:tab" element={<Insights />} />
            <Route path="gyms" element={<ExecGyms />} />
            <Route path="gyms/:id/analytics" element={<ExecGym />} />
            <Route path="gyms/:id" element={<GymDetail />} />
            <Route path="approvals" element={<GymList />} />
            <Route path="approvals/:id" element={<GymDetail />} />
            <Route path="cities" element={<ExecCities />} />
            <Route path="users" element={<ExecUsers />} />
            <Route path="activity" element={<ExecActivity />} />
            <Route path="festival" element={<ConsoleFestival />} />
            <Route path="system" element={<ExecSystem />} />
            <Route path="change-phone" element={<ChangePhone />} />
            <Route path="admins" element={<Admins />} />
            <Route path="deletions" element={<Deletions />} />
          </Routes>
        </div>
      </div>
    </div></ToastHost>
  );
}
