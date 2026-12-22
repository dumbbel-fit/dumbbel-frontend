// DUMBBEL.fit executive console — decision screens.
// Today (who to contact), Forecast, Retention, Adoption, Benchmarks, Impact, Demand map.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { ago, fmtDate, fmtTime, phoneStr } from '../../lib/format';
import { useNotify, notifyError, downloadCsv } from '../admin/kit';
import { Header, Panel, inr, n, pct, panel, cap, grid } from './kit';

const { StatCard, LineChart, SegmentedControl, Badge, Button, Icon, Spinner, Alert, SearchInput, EmptyState, Drawer, Select, Textarea, Switch, FilterChip } = DS;

// ---------- small shared pieces ----------
const where = (r) => [r.area, r.city].filter(Boolean).join(', ') || '—';
const num = { fontVariantNumeric: 'tabular-nums' };
const th = { ...cap, textAlign: 'left', fontWeight: 500, padding: '10px 12px', whiteSpace: 'nowrap', borderBottom: '1px solid var(--border-default)', background: '#fff' };
const td = { padding: '12px', whiteSpace: 'nowrap', borderBottom: '1px solid var(--border-subtle)', font: 'var(--type-body-s)', verticalAlign: 'middle' };
const right = { textAlign: 'right', ...num };

function State({ q, children }) {
  if (q.error && !q.data) return <Alert tone="danger" action={<Button size="sm" variant="secondary" onClick={() => q.reload()}>Try again</Button>}>{q.error.message}</Alert>;
  if (!q.data) return <div style={{ padding: 80, display: 'grid', placeItems: 'center' }}><Spinner /></div>;
  return <div style={{ opacity: q.loading ? 0.6 : 1, transition: 'opacity .15s' }}>{children(q.data)}</div>;
}

function Updated({ q, path, params }) {
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!q.data) return null;
  const go = async () => { setBusy(true); try { q.setData(await api.get(path, { ...params, refresh: true })); } catch { /* keep what we have */ } finally { setBusy(false); } };
  return <p style={{ ...cap, margin: '16px 0 0', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
    Updated {ago(q.data.generated_at)}
    <button type="button" onClick={go} disabled={busy} style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', color: 'var(--grey-900)', font: 'inherit', textDecoration: 'underline' }}>{busy ? 'Refreshing…' : 'Refresh now'}</button>
  </p>;
}

// Table with click-to-sort headers. cols: {key, label, align, sort: (row) => value, render}
function SortTable({ cols, rows, initial, onRow, rowKey = 'gym_id', selected, minWidth = 640 }) {
  const [sort, setSort] = useState(initial || { key: null, dir: -1 });
  const sorted = useMemo(() => {
    const c = cols.find((x) => x.key === sort.key);
    if (!c?.sort) return rows;
    return [...rows].sort((a, b) => {
      const x = c.sort(a); const y = c.sort(b);
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
    });
  }, [rows, cols, sort]);
  return <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', minWidth, borderCollapse: 'collapse' }}>
    <thead><tr>{cols.map((c) => <th key={c.key} style={{ ...th, textAlign: c.align || 'left' }} aria-sort={sort.key === c.key ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
      {c.sort ? <button type="button" onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? -s.dir : (c.first || -1) }))}
        style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', font: 'inherit', color: sort.key === c.key ? 'var(--grey-900)' : 'inherit', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        {c.label}<Icon name={sort.key === c.key ? 'arrow-up' : 'chevrons-up-down'} size={12} style={sort.key === c.key && sort.dir < 0 ? { transform: 'rotate(180deg)' } : undefined} /></button> : c.label}</th>)}</tr></thead>
    <tbody>{sorted.map((r) => <tr key={r[rowKey]} onClick={onRow ? () => onRow(r) : undefined} tabIndex={onRow ? 0 : undefined}
      onKeyDown={onRow ? (e) => { if (e.key === 'Enter') onRow(r); } : undefined}
      style={{ cursor: onRow ? 'pointer' : 'default', background: selected === r[rowKey] ? 'var(--grey-50)' : undefined }}>
      {cols.map((c) => <td key={c.key} style={{ ...td, ...(c.align === 'right' ? right : null) }}>{c.render ? c.render(r) : r[c.key]}</td>)}</tr>)}</tbody>
  </table></div>;
}

const GymCell = ({ r }) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 140 }}><b style={{ fontWeight: 500 }}>{r.name}</b><span style={cap}>{where(r)}</span></span>;

function Tile({ label, value, hint, tone, onClick }) {
  const color = { danger: 'var(--red-600)', good: 'var(--green-700)' }[tone] || 'var(--grey-900)';
  const C = onClick ? 'button' : 'div';
  return <C type={onClick ? 'button' : undefined} onClick={onClick} style={{ ...panel, padding: 16, textAlign: 'left', cursor: onClick ? 'pointer' : 'default', font: 'inherit', display: 'flex', flexDirection: 'column', gap: 6 }}>
    <span style={cap}>{label}</span>
    <span style={{ font: '600 26px/1.1 var(--font-sans)', letterSpacing: '-0.02em', color, ...num }}>{value}</span>
    {hint ? <span style={cap}>{hint}</span> : null}
  </C>;
}

// =====================================================================================================
// Today — who to contact
// =====================================================================================================
const LEVEL = { urgent: ['danger', 'Urgent'], soon: ['warning', 'This week'], nice: ['neutral', 'When free'] };
const first = (name) => (name || '').trim().split(/\s+/)[0] || 'there';
const MESSAGES = {
  pending_approval: (g) => `Hi ${first(g.owner_name)}, this is the DUMBBEL.fit team. We're reviewing ${g.name} today. Is this a good time for a quick call?`,
  visits_waiting: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. A few people booked a visit to ${g.name} on Explore and are waiting for a reply. You can confirm them under Visits in the app. Need a hand?`,
  whatsapp_broken: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. The WhatsApp number linked to ${g.name} got disconnected, so renewal reminders have stopped. It takes a minute to relink under WhatsApp in the app. Shall we do it together?`,
  gone_quiet: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. We noticed there have been no check-ins at ${g.name} this week. Is everything okay? Happy to help if something isn't working.`,
  no_members: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. ${g.name} is approved. Would you like help adding your members? We can import your Excel sheet for you.`,
  checkins_drop: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. Check-ins at ${g.name} are lower than last fortnight. Are members still scanning the QR at the desk?`,
  payments_stopped: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. Members are checking in at ${g.name} but no payments have been recorded lately. Recording them keeps your dues and reports right. Can we help?`,
  upi_backlog: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. Some members of ${g.name} paid by UPI and are waiting for you to confirm it under Payments.`,
  renewals_no_whatsapp: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. Several memberships at ${g.name} end this week. Link your WhatsApp in the app and reminders go out on their own. Want us to set it up with you?`,
  checkin_unused: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. Your members are added at ${g.name}. Print the check-in QR from the app and attendance tracks itself. Shall we walk you through it?`,
  owner_inactive: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. It's been a while since you opened the app for ${g.name}. Anything we can make easier for you?`,
  no_plans: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. ${g.name} has no plans set up yet, so memberships can't be sold. It takes two minutes. Want help?`,
  lapsed_winnable: (g) => `Hi ${first(g.owner_name)}, DUMBBEL.fit team here. A few members of ${g.name} lapsed in the last two weeks. A reminder from the app now usually brings some back.`,
};
const waLink = (g, key) => `https://wa.me/${String(g.owner_phone || '').replace(/\D/g, '')}?text=${encodeURIComponent((MESSAGES[key] || MESSAGES.owner_inactive)(g))}`;

function FollowDrawer({ gym, onClose }) {
  const { api } = useAuth();
  const notify = useNotify();
  const nav = useNavigate();
  const hist = useApi(() => api.get('/v1/internal/insights/followups', { gym_id: gym.gym_id }), [gym.gym_id]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(null);
  const send = async (body, done) => {
    setBusy(body.action + (body.reason || ''));
    try { await api.post('/v1/internal/insights/followups', { gym_id: gym.gym_id, ...body }); notify(done); hist.reload(true); if (body.action === 'note' || body.note) setNote(''); if (body.action === 'snoozed' && !body.reason) onClose(); }
    catch (e) { notifyError(notify, e); } finally { setBusy(null); }
  };
  const top = gym.reasons[0]?.key;
  return <Drawer open onClose={onClose} title={gym.name} subtitle={`${where(gym)} · ${n(gym.members)} members`} width={480}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {gym.owner_phone ? <><Button icon="phone" onClick={() => { window.location.href = `tel:${gym.owner_phone}`; }}>Call {first(gym.owner_name)}</Button>
          <Button variant="secondary" icon="message-circle" onClick={() => window.open(waLink(gym, top), '_blank', 'noopener')}>WhatsApp</Button></> : <span style={cap}>No owner phone on file.</span>}
        <Button variant="ghost" icon="chart-column" onClick={() => nav(gym.status === 'pending' ? `/console/approvals/${gym.gym_id}` : `/console/gyms/${gym.gym_id}/analytics`)}>{gym.status === 'pending' ? 'Review' : 'Open gym'}</Button>
      </div>
      {gym.owner_phone ? <span style={cap}>{gym.owner_name || 'Owner'} · {phoneStr(gym.owner_phone)}</span> : null}

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h4 style={{ margin: 0, font: 'var(--type-h4)' }}>Why this gym</h4>
        {gym.reasons.map((r) => <div key={r.key} style={{ border: '1px solid var(--border-default)', borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}><b style={{ fontWeight: 600 }}>{r.title}</b>{r.impact_paise ? <span style={{ ...cap, ...num, whiteSpace: 'nowrap' }}>{inr(r.impact_paise)}</span> : null}</span>
          <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>{r.detail}</span>
          <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
            <Button size="sm" variant="ghost" icon="message-circle" disabled={!gym.owner_phone} onClick={() => window.open(waLink(gym, r.key), '_blank', 'noopener')}>Message about this</Button>
            <Button size="sm" variant="ghost" icon="eye-off" loading={busy === `snoozed${r.key}`} onClick={() => send({ action: 'snoozed', reason: r.key, snooze_days: 7 }, 'Hidden for 7 days')}>Hide 7 days</Button>
          </span>
        </div>)}
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h4 style={{ margin: 0, font: 'var(--type-h4)' }}>Log what you did</h4>
        <Textarea rows={2} value={note} onChange={(e) => setNote(e?.target ? e.target.value : e)} placeholder="Optional note, e.g. owner will add members on Monday" />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" variant="secondary" icon="phone" loading={busy === `called${top}`} onClick={() => send({ action: 'called', reason: top, note }, 'Call logged')}>I called</Button>
          <Button size="sm" variant="secondary" icon="message-circle" loading={busy === `messaged${top}`} onClick={() => send({ action: 'messaged', reason: top, note }, 'Message logged')}>I messaged</Button>
          <Button size="sm" variant="ghost" disabled={!note.trim()} loading={busy === 'note'} onClick={() => send({ action: 'note', note }, 'Note saved')}>Save note only</Button>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={cap}>Hide this gym for</span>
          {[3, 7, 30].map((d) => <Button key={d} size="sm" variant="ghost" onClick={() => send({ action: 'snoozed', snooze_days: d, note }, `Hidden for ${d} days`)}>{d} days</Button>)}
        </div>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h4 style={{ margin: 0, font: 'var(--type-h4)' }}>History</h4>
        {!hist.data ? <Spinner /> : !items(hist.data).length ? <span style={cap}>Nobody has contacted this gym from the console yet.</span> :
          items(hist.data).map((x) => <div key={x.id} style={{ display: 'flex', gap: 10, font: 'var(--type-body-s)', padding: '8px 0', borderTop: '1px solid var(--border-subtle)' }}>
            <Icon name={{ called: 'phone', messaged: 'message-circle', snoozed: 'eye-off', note: 'file-text' }[x.action]} size={15} style={{ marginTop: 3, flex: 'none' }} />
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span><b style={{ fontWeight: 500 }}>{{ called: 'Called', messaged: 'Messaged', snoozed: `Hidden until ${fmtDate(x.snooze_until)}`, note: 'Note' }[x.action]}</b>{x.reason_title ? ` · ${x.reason_title}` : ''}</span>
              {x.note ? <span style={{ color: 'var(--grey-700)' }}>{x.note}</span> : null}
              <span style={cap}>{x.by || 'Team'} · {ago(x.at)}</span>
            </span></div>)}
      </section>
    </div>
  </Drawer>;
}

export function Today() {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/insights/actions'), []);
  const [reason, setReason] = useState('');
  const [level, setLevel] = useState('');
  const [text, setText] = useState('');
  const [open, setOpen] = useState(null);
  return <div data-screen-label="Console / Today">
    <Header title="Today" sub="Gyms worth a call or a message, most important first" />
    <State q={q}>{(d) => {
      const list = d.items.filter((r) => (!reason || r.reasons.some((x) => x.key === reason)) && (!level || r.level === level)
        && (!text.trim() || `${r.name} ${r.area || ''} ${r.city || ''} ${r.owner_name || ''}`.toLowerCase().includes(text.trim().toLowerCase())));
      const current = open ? d.items.find((r) => r.gym_id === open) : null;
      return <>
        <div style={{ ...grid('150px'), marginBottom: 16 }}>
          <Tile label="Gyms to contact" value={n(d.summary.gyms)} hint={d.snoozed ? `${n(d.snoozed)} alert${d.snoozed > 1 ? 's' : ''} hidden for now` : 'Nothing hidden'} />
          <Tile label="Urgent" value={n(d.summary.urgent)} tone={d.summary.urgent ? 'danger' : undefined} hint="Losing members or leads right now" onClick={() => setLevel(level === 'urgent' ? '' : 'urgent')} />
          <Tile label="Money involved" value={inr(d.summary.money_at_stake_paise)} hint="Renewals, unverified UPI and recent lapses" />
        </div>
        {!d.items.length ? <section style={panel}><EmptyState icon="circle-check" title="Nobody needs a call today" description="Every gym is active, set up and answering its leads." /></section> : <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
            <SearchInput value={text} onChange={(e) => setText(e?.target ? e.target.value : e)} placeholder="Search gym, area or owner" style={{ flex: '1 1 220px', maxWidth: 320 }} />
            <SegmentedControl size="sm" value={level} onChange={setLevel} options={[{ value: '', label: 'All' }, { value: 'urgent', label: 'Urgent' }, { value: 'soon', label: 'This week' }]} />
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
            <FilterChip label="Every reason" active={!reason} onClick={() => setReason('')} />
            {d.reasons.map((r) => <FilterChip key={r.key} label={r.title} count={r.gyms} active={reason === r.key} onClick={() => setReason(reason === r.key ? '' : r.key)} />)}
          </div>
          {!list.length ? <section style={panel}><EmptyState icon="search" title="No gyms match" compact /></section> :
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{list.map((r, i) => <article key={r.gym_id} style={{ ...panel, padding: 16, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, flex: '1 1 300px' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ ...cap, ...num, minWidth: 18 }}>{i + 1}</span>
                  <b style={{ font: '600 16px/1.3 var(--font-sans)' }}>{r.name}</b>
                  <Badge size="sm" tone={LEVEL[r.level][0]}>{LEVEL[r.level][1]}</Badge>
                  {r.status === 'pending' ? <Badge size="sm" tone="neutral">Pending</Badge> : null}
                </div>
                <span style={cap}>{where(r)} · {n(r.members)} members{r.gmv_30d_paise ? ` · ${inr(r.gmv_30d_paise)} in 30 days` : ''}</span>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {r.reasons.map((x) => <li key={x.key} style={{ display: 'flex', gap: 8, font: 'var(--type-body-s)' }}>
                    <span aria-hidden style={{ width: 6, height: 6, borderRadius: 3, marginTop: 7, flex: 'none', background: x.severity === 3 ? 'var(--red-600)' : x.severity === 2 ? 'var(--ember-500)' : 'var(--grey-300)' }} />
                    <span><b style={{ fontWeight: 500 }}>{x.title}.</b> <span style={{ color: 'var(--grey-700)' }}>{x.detail}</span></span></li>)}
                </ul>
                {r.last_contact ? <span style={{ ...cap, display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="history" size={13} />{{ called: 'Called', messaged: 'Messaged', snoozed: 'Hidden', note: 'Note' }[r.last_contact.action]} {ago(r.last_contact.at)}{r.last_contact.by ? ` by ${r.last_contact.by}` : ''}{r.last_contact.note ? ` — “${r.last_contact.note}”` : ''}</span> : null}
              </div>
              <div style={{ display: 'flex', gap: 6, flex: 'none' }}>
                {r.owner_phone ? <Button size="sm" variant="secondary" icon="message-circle" aria-label={`WhatsApp ${r.name}`} onClick={() => window.open(waLink(r, r.reasons[0].key), '_blank', 'noopener')}>WhatsApp</Button> : null}
                <Button size="sm" onClick={() => setOpen(r.gym_id)}>Open</Button>
              </div>
            </article>)}</div>}
        </>}
        <Updated q={q} path="/v1/internal/insights/actions" />
        {current ? <FollowDrawer gym={current} onClose={() => setOpen(null)} /> : null}
      </>;
    }}</State>
  </div>;
}

// =====================================================================================================
// Forecast
// =====================================================================================================
function Slider({ label, value, onChange, max, suffix, hint }) {
  return <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <span style={{ display: 'flex', justifyContent: 'space-between', font: 'var(--type-body-s)' }}><span>{label}</span><b style={num}>{value ? `+${value}${suffix}` : 'No change'}</b></span>
    <input type="range" min={0} max={max} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--ember-500)' }} />
    {hint ? <span style={cap}>{hint}</span> : null}
  </label>;
}

function ForecastGym({ gym, horizon, onClose }) {
  const { api } = useAuth();
  const q = useApi(() => api.get(`/v1/internal/insights/forecast/${gym.gym_id}`, { horizon }), [gym.gym_id, horizon]);
  const [tab, setTab] = useState('due');
  const list = q.data?.[tab] || [];
  return <Drawer open onClose={onClose} title={gym.name} subtitle={`Renews ${gym.rate_pct}% of ended memberships${gym.rate_basis === 'gym' ? ` (last ${gym.rate_sample})` : gym.rate_basis === 'platform' ? ' (platform rate, too little history)' : ' (assumed, no history yet)'}`} width={520}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SegmentedControl size="sm" value={tab} onChange={setTab} options={[{ value: 'due', label: `Due (${q.data?.due.length ?? gym.due})` }, { value: 'lapsed', label: `Lapsed, 90 days (${q.data?.lapsed.length ?? gym.lapsed_recent + gym.lapsed_old})` }]} />
      {!q.data ? <Spinner /> : !list.length ? <EmptyState compact icon="circle-check" title={tab === 'due' ? 'Nothing due in this period' : 'No lapsed members'} /> :
        list.map((m, i) => <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 8, padding: '10px 0', borderTop: i ? '1px solid var(--border-subtle)' : 'none' }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <b style={{ fontWeight: 500 }}>{m.name}</b>
            <span style={cap}>{m.plan} · {m.days >= 0 ? (m.days === 0 ? 'ends today' : `ends in ${m.days} day${m.days > 1 ? 's' : ''}`) : `ended ${-m.days} day${m.days < -1 ? 's' : ''} ago`}</span>
            <span style={cap}>{m.last_checkin_at ? `Last visit ${ago(m.last_checkin_at)}` : 'Never checked in'} · {m.wa_opted_out ? 'WhatsApp off' : m.reminded_at ? `Reminded ${ago(m.reminded_at)}` : 'Not reminded'}</span>
          </span>
          <b style={{ ...num, fontWeight: 600 }}>{inr(m.value_paise)}</b>
        </div>)}
      <span style={cap}>Names only. To contact these members, the gym sends reminders from its own WhatsApp page.</span>
    </div>
  </Drawer>;
}

export function Forecast() {
  const { api } = useAuth();
  const [horizon, setHorizon] = useState(30);
  const [up, setUp] = useState(0);
  const [win, setWin] = useState(0);
  const [open, setOpen] = useState(null);
  const q = useApi(() => api.get('/v1/internal/insights/forecast', { horizon }), [horizon]);
  return <State q={q}>{(d) => {
    const t = d.totals;
    const lift = (r) => Math.round(r.due_paise * Math.min(100, r.rate_pct + up) / 100);
    const expected = d.items.reduce((a, r) => a + lift(r), 0);
    const wonBack = Math.round(t.lapsed_recent_paise * win / 100);
    const extra = expected - t.expected_paise + wonBack;
    const share = t.expected_paise ? expected / t.expected_paise : 1;
    const maxWeek = Math.max(1, ...d.weeks.map((w) => w.due_paise));
    return <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <span style={{ color: 'var(--grey-500)' }}>{fmtDate(d.from)} – {fmtDate(d.to)}</span>
        <SegmentedControl size="sm" value={horizon} onChange={(v) => { setHorizon(v); setOpen(null); }} options={[{ value: 30, label: '30 days' }, { value: 60, label: '60 days' }, { value: 90, label: '90 days' }]} />
      </div>
      <div style={{ ...grid('150px'), marginBottom: 16 }}>
        <Tile label="Due to renew" value={inr(t.due_paise)} hint={`${n(t.due)} memberships · ${n(t.already_renewed)} already renewed`} />
        <Tile label="Expected to renew" value={inr(expected)} tone="good" hint={up ? `${inr(t.expected_paise)} at today's rates` : 'At each gym’s past renewal rate'} />
        <Tile label="Likely to be lost" value={inr(t.due_paise - expected)} tone="danger" hint="Due minus expected" />
        <Tile label={`Forecast, next ${horizon} days`} value={inr(expected + wonBack + t.new_sales_paise)} hint={`Incl. ${inr(t.new_sales_paise)} new sales · last ${horizon} days: ${inr(t.actual_prev_paise)}`} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, marginBottom: 16 }}>
        <Panel title="Week by week">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{d.weeks.map((w) => <div key={w.index} style={{ display: 'grid', gridTemplateColumns: '92px 1fr auto', gap: 10, alignItems: 'center' }}>
            <span style={cap}>{fmtDate(w.from).split(' ').slice(0, 2).join(' ')}</span>
            <span title={`${inr(w.due_paise)} due, ${inr(Math.round(w.expected_paise * share))} expected`} style={{ position: 'relative', height: 22, borderRadius: 6, background: 'var(--grey-50)' }}>
              <span style={{ position: 'absolute', inset: 0, width: `${(w.due_paise / maxWeek) * 100}%`, background: 'var(--grey-200)', borderRadius: 6 }} />
              <span style={{ position: 'absolute', inset: 0, width: `${(Math.min(w.due_paise, w.expected_paise * share) / maxWeek) * 100}%`, background: 'var(--grey-900)', borderRadius: 6, transition: 'width .2s' }} />
            </span>
            <span style={{ ...num, font: 'var(--type-body-s)', minWidth: 110, textAlign: 'right' }}><b>{inr(Math.round(w.expected_paise * share))}</b><span style={cap}> of {inr(w.due_paise)}</span></span>
          </div>)}</div>
          <p style={{ ...cap, margin: '14px 0 0', display: 'flex', gap: 14, flexWrap: 'wrap' }}><span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: 'var(--grey-900)', marginRight: 6 }} />Expected</span><span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: 'var(--grey-200)', marginRight: 6 }} />Due</span></p>
        </Panel>
        <Panel title="What if we did better?">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <Slider label="Renewal rate at every gym" value={up} onChange={setUp} max={30} suffix=" pts" hint="For example, by getting more gyms onto WhatsApp reminders." />
            <Slider label="Win back recent lapses" value={win} onChange={setWin} max={50} suffix="%" hint={`${n(t.lapsed_recent)} members lapsed in the last 14 days, worth ${inr(t.lapsed_recent_paise)}.`} />
            <div style={{ background: extra ? 'var(--grey-900)' : 'var(--grey-50)', color: extra ? '#fff' : 'var(--grey-700)', borderRadius: 14, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, transition: 'background .2s' }}>
              <span style={{ font: 'var(--type-body-s)' }}>{extra ? `Extra for gyms in ${horizon} days` : 'Move a slider to see the effect'}</span>
              <b style={{ font: '600 22px/1 var(--font-sans)', ...num }}>{extra ? `+${inr(extra)}` : ''}</b>
            </div>
          </div>
        </Panel>
      </div>
      <div style={{ ...grid('220px'), marginBottom: 16 }}>
        <Tile label="Lapsed in the last 14 days" value={inr(t.lapsed_recent_paise)} hint={`${n(t.lapsed_recent)} members · still winnable`} />
        <Tile label="Lapsed 15–90 days ago" value={inr(t.lapsed_old_paise)} tone="danger" hint={`${n(t.lapsed_old)} members · mostly gone`} />
        <Tile label="Platform renewal rate" value={d.platform_rate.rate_pct === null ? '—' : `${d.platform_rate.rate_pct}%`} hint={d.platform_rate.ended ? `${n(d.platform_rate.renewed)} of ${n(d.platform_rate.ended)} ended memberships` : 'No ended memberships yet'} />
      </div>
      <section style={{ ...panel, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px 8px', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <h3 style={{ font: 'var(--type-h4)', margin: 0 }}>By gym</h3>
          <Button size="sm" variant="ghost" icon="download" onClick={() => downloadCsv(`dumbbel-forecast-${horizon}d.csv`, [['Gym', 'City', 'Renewal rate %', 'Rate from', 'Due', 'Due ₹', 'Expected ₹', 'Lapsed 14d', 'Lapsed 14d ₹', 'WhatsApp'], ...d.items.map((r) => [r.name, r.city || '', r.rate_pct, r.rate_basis, r.due, r.due_paise / 100, lift(r) / 100, r.lapsed_recent, r.lapsed_recent_paise / 100, r.whatsapp ? 'on' : 'off'])])}>Export</Button>
        </div>
        {!d.items.length ? <EmptyState compact icon="calendar" title="Nothing due and nothing lapsed" /> : <SortTable rows={d.items} selected={open?.gym_id} onRow={setOpen} initial={{ key: 'due', dir: -1 }} cols={[
          { key: 'name', label: 'Gym', sort: (r) => r.name.toLowerCase(), first: 1, render: (r) => <GymCell r={r} /> },
          { key: 'rate', label: 'Renews', align: 'right', sort: (r) => r.rate_pct, render: (r) => <span>{r.rate_pct}%{r.rate_basis !== 'gym' ? <span style={cap} title={r.rate_basis === 'platform' ? 'Platform rate: this gym has too little history' : 'Assumed: no history yet'}> *</span> : null}</span> },
          { key: 'due', label: 'Due', align: 'right', sort: (r) => r.due_paise, render: (r) => <span>{inr(r.due_paise)}<span style={cap}> · {n(r.due)}</span></span> },
          { key: 'exp', label: 'Expected', align: 'right', sort: (r) => lift(r), render: (r) => <b style={{ fontWeight: 600 }}>{inr(lift(r))}</b> },
          { key: 'risk', label: 'At risk', align: 'right', sort: (r) => r.due_paise - lift(r), render: (r) => <span style={{ color: r.due_paise - lift(r) ? 'var(--red-600)' : 'inherit' }}>{inr(r.due_paise - lift(r))}</span> },
          { key: 'lapsed', label: 'Lapsed, 14 days', align: 'right', sort: (r) => r.lapsed_recent_paise, render: (r) => (r.lapsed_recent ? <span>{inr(r.lapsed_recent_paise)}<span style={cap}> · {n(r.lapsed_recent)}</span></span> : '—') },
          { key: 'wa', label: 'Reminders', sort: (r) => (r.whatsapp ? 1 : 0), render: (r) => <Badge size="sm" dot tone={r.whatsapp ? 'success' : 'neutral'}>{r.whatsapp ? 'WhatsApp on' : 'Off'}</Badge> },
        ]} />}
      </section>
      <p style={{ ...cap, margin: '12px 0 0' }}>* Rate borrowed from the platform because the gym has too little history. {d.method.note}</p>
      <Updated q={q} path="/v1/internal/insights/forecast" params={{ horizon }} />
      {open ? <ForecastGym gym={open} horizon={horizon} onClose={() => setOpen(null)} /> : null}
    </>;
  }}</State>;
}

// =====================================================================================================
// Retention cohorts
// =====================================================================================================
const monthName = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
const heat = (p) => (p === null || p === undefined ? 'transparent' : `rgba(10,10,10,${0.06 + (p / 100) * 0.82})`);

export function Retention() {
  const { api } = useAuth();
  const [kind, setKind] = useState('members');
  const [metric, setMetric] = useState('paying');
  const [months, setMonths] = useState(6);
  const [gym, setGym] = useState('');
  const [imported, setImported] = useState(false);
  const [show, setShow] = useState('pct');
  const [pick, setPick] = useState(null);
  const gyms = useApi(() => api.get('/v1/internal/analytics/gyms', { range: '30d', sort: 'name', status: 'active', limit: 100 }), []);
  const m = kind === 'members' ? metric : (metric === 'checkins' ? 'checkins' : 'active');
  const q = useApi(() => api.get('/v1/internal/insights/cohorts', { kind, metric: m, months, gym_id: kind === 'members' && gym ? gym : undefined, include_imported: imported || undefined }), [kind, m, months, gym, imported]);
  const what = kind === 'members' ? (m === 'paying' ? 'still have a membership' : 'still check in') : (m === 'checkins' ? 'still have check-ins' : 'are still active');
  return <>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
      <SegmentedControl size="sm" value={kind} onChange={(v) => { setKind(v); setMetric(v === 'members' ? 'paying' : 'active'); setPick(null); }} options={[{ value: 'members', label: 'Members' }, { value: 'gyms', label: 'Gyms' }]} />
      <SegmentedControl size="sm" value={m} onChange={(v) => { setMetric(v); setPick(null); }} options={kind === 'members' ? [{ value: 'paying', label: 'Still paying' }, { value: 'visiting', label: 'Still visiting' }] : [{ value: 'active', label: 'Any activity' }, { value: 'checkins', label: 'Check-ins' }]} />
      <SegmentedControl size="sm" value={months} onChange={(v) => { setMonths(v); setPick(null); }} options={[{ value: 6, label: '6 months' }, { value: 12, label: '12 months' }]} />
      <SegmentedControl size="sm" value={show} onChange={setShow} options={[{ value: 'pct', label: '%' }, { value: 'n', label: 'Count' }]} />
      {kind === 'members' ? <Select size="sm" value={gym} onChange={(v) => { setGym(v?.target ? v.target.value : v); setPick(null); }} options={[{ value: '', label: 'All gyms' }, ...items(gyms.data).map((g) => ({ value: g.id, label: g.name }))]} style={{ minWidth: 180 }} /> : null}
      {kind === 'members' ? <label style={{ display: 'flex', gap: 8, alignItems: 'center', font: 'var(--type-body-s)' }}><Switch checked={imported} onChange={() => setImported(!imported)} />Include imported members</label> : null}
    </div>
    <State q={q}>{(d) => {
      const avg = d.average.filter((a) => a.pct !== null);
      const mark = [3, 2, 1].map((k) => avg.find((a) => a.k === k)).find(Boolean);
      const cols = Math.max(...d.cohorts.map((c) => c.cells.length));
      return !d.total ? <section style={panel}><EmptyState icon="users" title={kind === 'members' ? 'No members joined in this period' : 'No gyms went live in this period'} description={kind === 'members' && !imported ? 'Imported members are left out. Switch them on to include them.' : undefined} /></section> : <>
        <div style={{ ...grid('220px'), marginBottom: 16 }}>
          <Tile label={mark ? `After ${mark.k} month${mark.k > 1 ? 's' : ''}` : 'Too early to say'} value={mark ? `${mark.pct}%` : '—'} hint={mark ? `of ${kind} ${what} (average of ${mark.cohorts} finished month${mark.cohorts > 1 ? 's' : ''})` : 'Needs at least one full month of history'} />
          <Tile label={kind === 'members' ? 'Members in view' : 'Gyms in view'} value={n(d.total)} hint={`Joined in the last ${months} months`} />
          {pick ? <Tile label={`${monthName(pick.cohort)} · month ${pick.k}`} value={`${n(pick.n)} of ${n(pick.size)}`} hint={`${pick.pct ?? 0}% ${what}${pick.partial ? ' · month still running' : ''}`} /> : <Tile label="Tip" value="Tap a cell" hint="to see the exact numbers behind it" />}
        </div>
        <section style={{ ...panel, padding: 0, overflow: 'hidden', marginBottom: 16 }}>
          <div style={{ overflowX: 'auto' }}><table style={{ borderCollapse: 'separate', borderSpacing: 3, padding: 14, minWidth: 420 }}>
            <thead><tr><th style={{ ...cap, textAlign: 'left', padding: '4px 10px 8px 4px', fontWeight: 500 }}>Joined</th><th style={{ ...cap, textAlign: 'right', padding: '4px 10px 8px', fontWeight: 500 }}>Size</th>
              {Array.from({ length: cols }, (_, k) => <th key={k} style={{ ...cap, padding: '4px 0 8px', fontWeight: 500, minWidth: 52 }}>{k === 0 ? 'Month 0' : `+${k}`}</th>)}</tr></thead>
            <tbody>
              {d.cohorts.map((c) => <tr key={c.cohort}>
                <th style={{ font: 'var(--type-body-s)', fontWeight: 500, textAlign: 'left', padding: '0 10px 0 4px', whiteSpace: 'nowrap' }}>{monthName(c.cohort)}</th>
                <td style={{ ...right, font: 'var(--type-body-s)', padding: '0 10px', color: 'var(--grey-500)' }}>{n(c.size)}</td>
                {c.cells.map((x) => { const on = pick && pick.cohort === c.cohort && pick.k === x.k; return <td key={x.k} style={{ padding: 0 }}>
                  {c.size ? <button type="button" onClick={() => setPick({ ...x, cohort: c.cohort, size: c.size })} title={`${x.n} of ${c.size}`}
                    style={{ width: '100%', minWidth: 52, height: 36, border: 0, borderRadius: 6, cursor: 'pointer', background: heat(x.pct), color: (x.pct ?? 0) > 45 ? '#fff' : 'var(--grey-900)', font: '500 12px/1 var(--font-sans)', ...num, outline: on ? '2px solid var(--ember-500)' : 'none', outlineOffset: 1, opacity: x.partial ? 0.55 : 1 }}>
                    {show === 'pct' ? `${x.pct ?? 0}%` : n(x.n)}</button> : <span style={{ display: 'block', height: 36, borderRadius: 6, background: 'var(--grey-50)' }} />}</td>; })}
              </tr>)}
              <tr><th style={{ ...cap, textAlign: 'left', padding: '8px 10px 0 4px', fontWeight: 500 }}>Average</th><td />
                {Array.from({ length: cols }, (_, k) => { const a = d.average[k]; return <td key={k} style={{ textAlign: 'center', font: '600 12px/1 var(--font-sans)', paddingTop: 8, ...num }}>{a && a.pct !== null ? `${a.pct}%` : ''}</td>; })}</tr>
            </tbody>
          </table></div>
          <p style={{ ...cap, margin: 0, padding: '0 20px 16px' }}>Each row is the {kind} who joined that month; each column is how many {what} that many months later. Faded cells are the month still in progress and are left out of the average.</p>
        </section>
        {avg.length > 1 ? <Panel title="Average retention curve"><LineChart height={200} labels={avg.map((a) => (a.k === 0 ? 'Month 0' : `+${a.k}`))} series={[{ name: '% retained', data: avg.map((a) => a.pct) }]} /></Panel> : null}
      </>;
    }}</State>
    <Updated q={q} path="/v1/internal/insights/cohorts" params={{ kind, metric: m, months, gym_id: kind === 'members' && gym ? gym : undefined, include_imported: imported || undefined }} />
  </>;
}

// =====================================================================================================
// Feature adoption
// =====================================================================================================
function Dot({ level }) {
  const s = { width: 14, height: 14, borderRadius: 7, display: 'inline-block', boxSizing: 'border-box' };
  if (level === 2) return <span role="img" aria-label="In use" title="In use" style={{ ...s, background: 'var(--grey-900)' }} />;
  if (level === 1) return <span role="img" aria-label="Set up, not used lately" title="Set up, not used lately" style={{ ...s, border: '2px solid var(--grey-900)', background: 'linear-gradient(90deg,var(--grey-900) 50%,transparent 50%)' }} />;
  return <span role="img" aria-label="Not using" title="Not using" style={{ ...s, border: '1.5px solid var(--grey-300)' }} />;
}

export function Adoption() {
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get('/v1/internal/insights/adoption'), []);
  const [feat, setFeat] = useState('');
  const [text, setText] = useState('');
  return <State q={q}>{(d) => {
    const f = d.features.find((x) => x.key === feat);
    const list = d.items.filter((r) => (!feat || r.features[feat] < 2) && (!text.trim() || `${r.name} ${r.city || ''} ${r.area || ''}`.toLowerCase().includes(text.trim().toLowerCase())));
    return !d.gyms ? <section style={panel}><EmptyState icon="dumbbell" title="No live gyms yet" /></section> : <>
      <div style={{ ...grid('150px', 10), marginBottom: 16 }}>
        {d.features.map((x) => <button key={x.key} type="button" onClick={() => setFeat(feat === x.key ? '' : x.key)} title={x.hint}
          style={{ ...panel, padding: 12, borderRadius: 16, textAlign: 'left', cursor: 'pointer', font: 'inherit', display: 'flex', flexDirection: 'column', gap: 8, borderColor: feat === x.key ? 'var(--grey-900)' : 'var(--border-default)', boxShadow: feat === x.key ? '0 0 0 1px var(--grey-900)' : 'none' }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', gap: 6, font: 'var(--type-body-s)' }}><span>{x.label}</span><b style={num}>{x.active_pct ?? 0}%</b></span>
          <span style={{ display: 'flex', height: 6, borderRadius: 3, overflow: 'hidden', background: 'var(--grey-100)' }}>
            <span style={{ width: `${(x.active / d.gyms) * 100}%`, background: 'var(--grey-900)' }} /><span style={{ width: `${(x.setup / d.gyms) * 100}%`, background: 'var(--grey-400)' }} /></span>
          <span style={cap}>{n(x.active)} using · {n(x.none + x.setup)} not</span>
        </button>)}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <SearchInput value={text} onChange={(e) => setText(e?.target ? e.target.value : e)} placeholder="Search gym or city" style={{ flex: '1 1 220px', maxWidth: 320 }} />
        {f ? <FilterChip label={`Not using ${f.label}`} active onRemove={() => setFeat('')} onClick={() => setFeat('')} /> : <span style={cap}>Tap a feature above to list the gyms that aren’t using it.</span>}
        <span style={{ flex: 1 }} />
        <Button size="sm" variant="ghost" icon="download" onClick={() => downloadCsv(`dumbbel-adoption${feat ? `-not-${feat}` : ''}.csv`, [['Gym', 'City', 'Owner', 'Owner phone', 'Members', 'Score %', ...d.features.map((x) => x.label)], ...list.map((r) => [r.name, r.city || '', r.owner_name || '', r.owner_phone || '', r.members, r.score, ...d.features.map((x) => ['no', 'set up', 'in use'][r.features[x.key]])])])}>Export{feat ? ' this list' : ''}</Button>
      </div>
      {f ? <Alert tone="info" title={`${n(list.length)} gym${list.length === 1 ? '' : 's'} not using ${f.label}`} style={{ marginBottom: 12 }}>{f.hint}. Export the list to call them, or open a gym to see the detail.</Alert> : null}
      <section style={{ ...panel, padding: 0, overflow: 'hidden' }}>
        {!list.length ? <EmptyState compact icon="circle-check" title={f ? `Every gym uses ${f.label}` : 'No gyms match'} /> : <SortTable rows={list} minWidth={980} initial={{ key: 'score', dir: 1 }} onRow={(r) => nav(`/console/gyms/${r.gym_id}/analytics`)} cols={[
          { key: 'name', label: 'Gym', sort: (r) => r.name.toLowerCase(), first: 1, render: (r) => <GymCell r={r} /> },
          { key: 'score', label: 'Score', align: 'right', sort: (r) => r.score, first: 1, render: (r) => <b style={{ fontWeight: 600, color: r.score < 35 ? 'var(--red-600)' : 'inherit' }}>{r.score}%</b> },
          { key: 'members', label: 'Size', align: 'right', sort: (r) => r.members, render: (r) => n(r.members) },
          ...d.features.map((x) => ({ key: `f_${x.key}`, label: x.label, align: 'center', sort: (r) => r.features[x.key], first: 1, render: (r) => <span style={{ display: 'grid', placeItems: 'center' }}><Dot level={r.features[x.key]} /></span> })),
        ]} />}
      </section>
      <p style={{ ...cap, margin: '12px 0 0', display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Dot level={2} />In use (last 30 days)</span>
        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Dot level={1} />Set up, not used lately</span>
        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Dot level={0} />Not using</span>
        <span>Average score {d.avg_score}% across {n(d.gyms)} live gyms.</span></p>
      <Updated q={q} path="/v1/internal/insights/adoption" />
    </>;
  }}</State>;
}

// =====================================================================================================
// Benchmarks
// =====================================================================================================
const fmtMetric = (m, v) => (v === null || v === undefined ? '—' : m.unit === 'inr' ? inr(v) : m.unit === 'pct' ? `${v}%` : n(v));

function Scatter({ rows, mx, my, medX, medY, picked, onPick }) {
  const W = 560; const H = 300; const pad = { l: 44, r: 14, t: 12, b: 34 };
  const pts = rows.filter((r) => r[mx.key] !== null && r[my.key] !== null);
  const [hover, setHover] = useState(null);
  if (pts.length < 2) return <EmptyState compact icon="chart-column" title="Not enough gyms with both numbers yet" />;
  const ext = (k) => { const v = pts.map((r) => r[k]); const lo = Math.min(...v); const hi = Math.max(...v); const s = (hi - lo) || Math.abs(hi) || 1; return [lo - s * 0.08, hi + s * 0.08]; };
  const [x0, x1] = ext(mx.key); const [y0, y1] = ext(my.key);
  const X = (v) => pad.l + ((v - x0) / (x1 - x0)) * (W - pad.l - pad.r);
  const Y = (v) => H - pad.b - ((v - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  const tip = hover || rows.find((r) => r.gym_id === picked);
  const showTip = tip && tip[mx.key] !== null && tip[my.key] !== null;
  return <div style={{ position: 'relative' }}>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${my.label} against ${mx.label}, one dot per gym`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke="var(--grey-200)" /><line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} stroke="var(--grey-200)" />
      {medX !== null ? <line x1={X(medX)} y1={pad.t} x2={X(medX)} y2={H - pad.b} stroke="var(--grey-300)" strokeDasharray="4 4" /> : null}
      {medY !== null ? <line x1={pad.l} y1={Y(medY)} x2={W - pad.r} y2={Y(medY)} stroke="var(--grey-300)" strokeDasharray="4 4" /> : null}
      <text x={(W + pad.l) / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--grey-500)">{mx.label}</text>
      <text x={12} y={(H - pad.b) / 2} textAnchor="middle" fontSize="11" fill="var(--grey-500)" transform={`rotate(-90 12 ${(H - pad.b) / 2})`}>{my.label}</text>
      {[x0, x1].map((v, i) => <text key={i} x={i ? W - pad.r : pad.l} y={H - pad.b + 14} textAnchor={i ? 'end' : 'start'} fontSize="10" fill="var(--grey-400)">{fmtMetric(mx, Math.round(Math.max(0, v)))}</text>)}
      {pts.map((r) => { const on = r.gym_id === picked; return <circle key={r.gym_id} cx={X(r[mx.key])} cy={Y(r[my.key])} r={on ? 8 : Math.max(4.5, Math.min(11, 4 + Math.sqrt(r.active_members || 0) / 2))}
        fill={on ? 'var(--ember-500)' : 'rgba(10,10,10,.55)'} stroke="#fff" strokeWidth="1.5" style={{ cursor: 'pointer' }} tabIndex={0}
        onMouseEnter={() => setHover(r)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(r)} onBlur={() => setHover(null)}
        onClick={() => onPick(r.gym_id)} onKeyDown={(e) => { if (e.key === 'Enter') onPick(r.gym_id); }}><title>{r.name}</title></circle>; })}
    </svg>
    {showTip ? <div style={{ position: 'absolute', left: `${(X(tip[mx.key]) / W) * 100}%`, top: `${(Y(tip[my.key]) / H) * 100}%`, transform: `translate(${X(tip[mx.key]) > W * 0.6 ? 'calc(-100% - 12px)' : '12px'}, -50%)`, pointerEvents: 'none', background: 'var(--grey-900)', color: '#fff', borderRadius: 10, padding: '8px 10px', font: 'var(--type-caption)', whiteSpace: 'nowrap', zIndex: 2 }}>
      <b style={{ display: 'block', fontWeight: 600 }}>{tip.name}</b>{mx.label}: {fmtMetric(mx, tip[mx.key])}<br />{my.label}: {fmtMetric(my, tip[my.key])}</div> : null}
    <span style={cap}>Dashed lines are the platform median. Bigger dots have more active members.</span>
  </div>;
}

export function Benchmarks() {
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get('/v1/internal/insights/benchmarks'), []);
  const [xk, setXk] = useState('price_month_paise');
  const [yk, setYk] = useState('renewal_rate_pct');
  const [city, setCity] = useState('');
  const [picked, setPicked] = useState(null);
  return <State q={q}>{(d) => {
    const M = Object.fromEntries(d.metrics.map((m) => [m.key, m]));
    const rows = d.items.filter((r) => !city || r.city === city);
    const opts = d.metrics.map((m) => ({ value: m.key, label: m.label }));
    const sel = d.items.find((r) => r.gym_id === picked);
    const cityMed = sel ? d.cities.find((c) => c.city === sel.city && c.gyms >= 3) : null;
    const ranked = rows.filter((r) => r[yk] !== null).sort((a, b) => b[yk] - a[yk]);
    const top = Math.max(1, ...ranked.map((r) => r[yk]));
    const val = (e) => (e?.target ? e.target.value : e);
    return !d.items.length ? <section style={panel}><EmptyState icon="dumbbell" title="No live gyms yet" /></section> : <>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
        <Select size="sm" value={yk} onChange={(v) => setYk(val(v))} options={opts} style={{ minWidth: 230 }} />
        <span style={cap}>against</span>
        <Select size="sm" value={xk} onChange={(v) => setXk(val(v))} options={opts} style={{ minWidth: 230 }} />
        <Select size="sm" value={city} onChange={(v) => setCity(val(v))} options={[{ value: '', label: 'All cities' }, ...d.cities.map((c) => ({ value: c.city, label: `${c.city} (${c.gyms})` }))]} style={{ minWidth: 160 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, marginBottom: 16 }}>
        <Panel title={`${M[yk].label} vs ${M[xk].label.toLowerCase()}`}><Scatter rows={rows} mx={M[xk]} my={M[yk]} medX={d.platform[xk]} medY={d.platform[yk]} picked={picked} onPick={setPicked} /></Panel>
        <Panel title={sel ? sel.name : 'Pick a gym'} action={sel ? <Button size="sm" variant="ghost" onClick={() => nav(`/console/gyms/${sel.gym_id}/analytics`)}>Open gym</Button> : null}>
          {!sel ? <EmptyState compact icon="pointer" title="Tap a dot or a row" description="to see how that gym compares with the platform and its city." /> : <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <span style={cap}>{where(sel)} · {n(sel.active_members)} active members</span>
            {d.metrics.filter((m) => m.key !== 'active_members').map((m) => { const v = sel[m.key]; const med = d.platform[m.key]; const p = sel.percentile[m.key];
              const better = v !== null && med !== null && m.better ? (v >= med ? 'good' : 'bad') : null;
              return <div key={m.key} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, font: 'var(--type-body-s)' }}><span>{m.label}</span>
                  <span style={num}><b style={{ color: better === 'bad' ? 'var(--red-600)' : better === 'good' ? 'var(--green-700)' : 'inherit' }}>{fmtMetric(m, v)}</b><span style={cap}> vs {fmtMetric(m, med)}{cityMed ? ` · ${sel.city} ${fmtMetric(m, cityMed[m.key])}` : ''}</span></span></span>
                <span style={{ position: 'relative', height: 6, borderRadius: 3, background: 'var(--grey-100)' }}>{p !== null ? <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${p}%`, borderRadius: 3, background: 'var(--grey-900)' }} /> : null}<span style={{ position: 'absolute', left: '50%', top: -3, bottom: -3, width: 1.5, background: 'var(--ember-500)' }} /></span>
                <span style={cap}>{v === null ? (m.key === 'renewal_rate_pct' ? `Too little history (${sel.renewal_sample} ended memberships)` : 'No data yet') : `At or above ${p}% of gyms`}</span>
              </div>; })}
          </div>}
        </Panel>
      </div>
      <section style={{ ...panel, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px 8px', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <h3 style={{ font: 'var(--type-h4)', margin: 0 }}>Ranked by {M[yk].label.toLowerCase()}</h3>
          <span style={cap}>Platform median {fmtMetric(M[yk], d.platform[yk])} {rows.length - ranked.length ? ` · ${n(rows.length - ranked.length)} without data` : ''}</span>
        </div>
        {!ranked.length ? <EmptyState compact icon="chart-column" title="No gym has this number yet" /> : <div style={{ padding: '4px 20px 16px', display: 'flex', flexDirection: 'column' }}>{ranked.map((r, i) => <button key={r.gym_id} type="button" onClick={() => setPicked(r.gym_id)}
          style={{ display: 'grid', gridTemplateColumns: '22px minmax(110px,1.1fr) minmax(60px,2fr) auto', gap: 10, alignItems: 'center', padding: '8px 6px', border: 0, borderTop: i ? '1px solid var(--border-subtle)' : 'none', background: picked === r.gym_id ? 'var(--grey-50)' : 'none', cursor: 'pointer', font: 'var(--type-body-s)', textAlign: 'left' }}>
          <span style={{ ...cap, ...num }}>{i + 1}</span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><b style={{ fontWeight: 500 }}>{r.name}</b><span style={cap}> {r.city || ''}</span></span>
          <span style={{ position: 'relative', height: 8, borderRadius: 4, background: 'var(--grey-100)' }}><span style={{ position: 'absolute', inset: 0, width: `${(r[yk] / top) * 100}%`, borderRadius: 4, background: picked === r.gym_id ? 'var(--ember-500)' : 'var(--grey-900)' }} />
            {d.platform[yk] !== null ? <span style={{ position: 'absolute', left: `${Math.min(100, (d.platform[yk] / top) * 100)}%`, top: -3, bottom: -3, width: 1.5, background: 'var(--grey-500)' }} /> : null}</span>
          <b style={{ ...num, minWidth: 64, textAlign: 'right' }}>{fmtMetric(M[yk], r[yk])}</b>
        </button>)}</div>}
      </section>
      <Updated q={q} path="/v1/internal/insights/benchmarks" />
    </>;
  }}</State>;
}

// =====================================================================================================
// Impact
// =====================================================================================================
function Steps({ steps }) {
  const top = Math.max(1, ...steps.map((s) => s.value));
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{steps.map((s, i) => <div key={s.label} style={{ display: 'grid', gridTemplateColumns: 'minmax(96px,150px) 1fr auto', gap: 10, alignItems: 'center', font: 'var(--type-body-s)' }}>
    <span>{s.label}</span>
    <span style={{ height: 18, borderRadius: 5, background: 'var(--grey-50)' }}><span style={{ display: 'block', height: '100%', width: `${Math.max(s.value ? 1.5 : 0, (s.value / top) * 100)}%`, borderRadius: 5, background: i === steps.length - 1 ? 'var(--ember-500)' : 'var(--grey-900)' }} /></span>
    <span style={{ ...num, minWidth: 76, textAlign: 'right' }}><b>{n(s.value)}</b>{i > 0 && steps[i - 1].value && s.value <= steps[i - 1].value ? <span style={cap}> {Math.round((s.value / steps[i - 1].value) * 100)}%</span> : null}</span>
  </div>)}</div>;
}
const EVENT = { gym_live: 'Gym is on DUMBBEL.fit', expiry_reminder: 'Expiring soon', expired: 'Expired', welcome: 'Welcome', renewal_confirmed: 'Renewal confirmed', payment_received: 'Payment received', payment_due: 'Payment due', payment_failed: 'Payment failed', membership_cancelled: 'Membership cancelled', membership_frozen: 'Membership on hold', membership_resumed: 'Membership resumed', away_nudge: 'Missing you', announcement: 'Announcement' };

// Raw rows behind “Renewed after a WhatsApp reminder”: one membership per row, with the message before it.
const MSG_TONE = { 'Expiring soon': 'warning', 'Plan ended': 'danger', "Haven't visited": 'neutral' };
const STATUS_LABEL = { sent: 'Sent', delivered: 'Delivered', read: 'Read' };
const dt = (s) => (s ? `${fmtDate(s)}, ${fmtTime(s)}` : '—');
function RenewalRows({ rng, gym, setGym, gyms }) {
  const { api } = useAuth();
  const nav = useNavigate();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('all');
  const [all, setAll] = useState(false);
  const q = useApi(() => api.get('/v1/internal/insights/impact/renewals', { range: rng, ...(gym ? { gym_id: gym } : {}) }), [rng, gym]);
  const d = q.data;
  const list = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (d?.rows || []).filter((r) => (msg === 'all' || r.event === msg)
      && (!t || [r.member, r.member_code, r.gym, r.city, r.plan].some((x) => String(x || '').toLowerCase().includes(t))));
  }, [d, text, msg]);
  const shown = all ? list : list.slice(0, 50);
  const csv = () => downloadCsv(`dumbbel-renewals-after-whatsapp-${rng}${gym ? '-one-gym' : ''}.csv`, [
    ['Renewed on', 'Gym', 'City', 'Member', 'Member ID', 'Phone', 'Kind', 'Plan', 'Starts', 'Ends', 'Plan value ₹', 'Paid so far ₹', 'How they renewed',
      'Message', 'Message sent', 'Sent by', 'Message status', 'Days after message', 'Previous plan ended'],
    ...list.map((r) => [dt(r.renewed_at), r.gym, r.city, r.member, r.member_code, r.phone, r.kind, r.plan, r.start_date, r.end_date,
      r.value_paise / 100, r.paid_paise / 100, r.how, r.message, dt(r.message_at), r.sent_by, STATUS_LABEL[r.message_status] || r.message_status,
      r.days_after, r.previous_plan_ended || ''])]);
  return <section style={{ ...panel, padding: 0, overflow: 'hidden', marginTop: 16 }}>
    <div style={{ padding: '16px 20px 10px', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <span style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h3 style={{ font: 'var(--type-h4)', margin: 0 }}>Renewals after WhatsApp — every row</h3>
        {d ? <span style={cap}><b style={num}>{n(d.count)}</b> memberships · <b style={num}>{inr(d.value_paise)}</b> plan value · {inr(d.paid_paise)} paid so far · {n(d.via_link)} through the renewal link</span> : null}
      </span>
      <Button size="sm" variant="ghost" icon="download" disabled={!list.length} onClick={csv}>Export {list.length === (d?.rows || []).length ? '' : 'this list'}</Button>
    </div>
    <div style={{ padding: '0 20px 12px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <SearchInput value={text} onChange={(e) => setText(e?.target ? e.target.value : e)} placeholder="Search member, gym or plan" style={{ flex: '1 1 220px', maxWidth: 320 }} />
      {[['all', 'All messages'], ['expiry_reminder', 'Expiring soon'], ['expired', 'Plan ended'], ['away_nudge', "Haven't visited"]].map(([k, l]) => <FilterChip key={k} label={l} active={msg === k} onClick={() => setMsg(k)} />)}
      {gyms.length ? <div style={{ width: 220 }}><Select value={gym || ''} onChange={(v) => setGym(v || null)} options={[{ value: '', label: 'All gyms' }, ...gyms.map((g) => ({ value: g.gym_id, label: g.name }))]} /></div> : null}
    </div>
    <State q={q}>{() => !list.length ? <div style={{ padding: '8px 20px 24px' }}><EmptyState compact icon="message-circle" title={d.count ? 'No rows match' : 'No renewals after a reminder in this period'} description={d.count ? 'Clear the search or filters.' : 'They show here once members renew within 14 days of a WhatsApp reminder.'} /></div> : <>
      <SortTable rows={shown} rowKey="membership_id" minWidth={1180} initial={{ key: 'when', dir: -1 }} onRow={(r) => nav(`/console/gyms/${r.gym_id}/analytics`)} cols={[
        { key: 'when', label: 'Renewed on', sort: (r) => r.renewed_at, render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span>{fmtDate(r.renewed_at)}</span><span style={cap}>{fmtTime(r.renewed_at)}</span></span> },
        { key: 'member', label: 'Member', sort: (r) => r.member.toLowerCase(), first: 1, render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 500 }}>{r.member}</b><span style={cap}>{r.member_code}{r.phone ? ` · ${r.phone}` : ''}</span></span> },
        { key: 'gym', label: 'Gym', sort: (r) => r.gym.toLowerCase(), first: 1, render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span>{r.gym}</span><span style={cap}>{r.city || '—'}</span></span> },
        { key: 'msg', label: 'Message before it', sort: (r) => r.message, first: 1, render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}><Badge size="sm" tone={MSG_TONE[r.message] || 'neutral'}>{r.message}</Badge><span style={cap}>{dt(r.message_at)} · {STATUS_LABEL[r.message_status] || r.message_status} · {r.sent_by === 'Automatic' ? 'auto' : 'by staff'}</span></span> },
        { key: 'gap', label: 'Renewed after', align: 'right', sort: (r) => r.hours_after, first: 1, render: (r) => (r.hours_after < 24 ? `${Math.max(1, Math.round(r.hours_after))} h` : `${Math.round(r.days_after)} d`) },
        { key: 'how', label: 'How', sort: (r) => r.how, render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span>{r.how}</span><span style={cap}>{r.kind}</span></span> },
        { key: 'plan', label: 'Plan', sort: (r) => r.plan, render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span>{r.plan}</span><span style={cap}>{fmtDate(r.start_date)} – {fmtDate(r.end_date)}</span></span> },
        { key: 'value', label: 'Value', align: 'right', sort: (r) => r.value_paise, render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-end' }}><b style={{ fontWeight: 600 }}>{inr(r.value_paise)}</b><span style={{ ...cap, color: r.paid_paise < r.value_paise ? 'var(--amber-700)' : undefined }}>{r.paid_paise >= r.value_paise ? 'paid' : `${inr(r.paid_paise)} paid`}</span></span> }]} />
      {list.length > 50 ? <div style={{ padding: '10px 20px', borderTop: '1px solid var(--border-subtle)' }}><Button size="sm" variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show first 50' : `Show all ${n(list.length)}`}</Button></div> : null}
    </>}</State>
    <p style={{ ...cap, margin: 0, padding: '10px 20px 16px' }}>{d?.rule}</p>
  </section>;
}

export function Impact() {
  const { api } = useAuth();
  const nav = useNavigate();
  const [rng, setRng] = useState('30d');
  const [gym, setGym] = useState(null);
  const rowsRef = useRef(null);
  const q = useApi(() => api.get('/v1/internal/insights/impact', { range: rng }), [rng]);
  const toRows = (g) => { setGym(g); setTimeout(() => rowsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };
  return <>
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}><SegmentedControl size="sm" value={rng} onChange={setRng} options={[{ value: '7d', label: '7D' }, { value: '30d', label: '30D' }, { value: '90d', label: '90D' }, { value: '365d', label: '1Y' }]} /></div>
    <State q={q}>{(d) => {
      const W = d.whatsapp; const E = d.explore;
      return <>
        <div style={{ ...grid('210px'), marginBottom: 16 }}>
          <StatCard label="Earned for gyms" value={inr(d.total_paise)} hint="Renewals after reminders + members from Explore" icon="indian-rupee" variant="inverse" trend="flat" />
          <Tile label="Renewed after a WhatsApp reminder" value={inr(W.after_reminder_paise)} hint={`${n(W.after_reminder)} memberships · ${n(W.link_renewals)} through the renewal link · see every row ↓`} onClick={() => toRows(null)} />
          <Tile label="Joined through Explore" value={inr(E.earned_paise)} hint={`${n(E.joined)} of ${n(E.booked)} visits became members`} />
          <Tile label="Gyms on WhatsApp" value={`${n(W.gyms_connected)} of ${n(W.gyms_total)}`} hint={`${n(W.by_provider.web)} by QR · ${n(W.by_provider.cloud)} official API`} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, marginBottom: 16 }}>
          <Panel title="WhatsApp reminders">
            {!W.sent && !W.failed ? <EmptyState compact icon="message-circle" title="No messages in this period" description="Numbers appear once gyms link WhatsApp and reminders go out." /> : <>
              <Steps steps={[{ label: 'Sent', value: W.sent }, { label: 'Delivered', value: W.delivered }, { label: 'Read', value: W.read }, { label: 'Opened renewal link', value: W.link_opens }, { label: 'Renewed via link', value: W.link_renewals }]} />
              <p style={{ ...cap, margin: '12px 0 14px' }}>{n(W.failed)} failed · {pct(W.delivery_pct)} delivered · {pct(W.read_pct)} read</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{W.by_event.map((e) => <span key={e.event} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, font: 'var(--type-body-s)' }}><span>{EVENT[e.event] || e.event}</span><span style={num}><b>{n(e.sent)}</b><span style={cap}> sent · {n(e.read)} read{e.failed ? ` · ${n(e.failed)} failed` : ''}</span></span></span>)}</div>
            </>}
          </Panel>
          <Panel title="Explore">
            {!E.searches && !E.views && !E.booked ? <EmptyState compact icon="map" title="No Explore activity in this period" /> : <>
              <Steps steps={[{ label: 'Searches', value: E.searches }, { label: 'Gym pages opened', value: E.views }, { label: 'Visits booked', value: E.booked }, { label: 'Showed up', value: E.visited }, { label: 'Joined', value: E.joined }]} />
              <p style={{ ...cap, margin: '12px 0 0' }}>{n(E.gyms_listed)} gyms listed · {n(E.waiting)} visits waiting for a reply · {n(E.lost)} cancelled or no-show · gyms reply in {E.avg_response_min === null ? '—' : E.avg_response_min >= 120 ? `${Math.round(E.avg_response_min / 60)} h` : `${E.avg_response_min} min`} on average</p>
            </>}
          </Panel>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16 }}>
          <section style={{ ...panel, padding: 0, overflow: 'hidden' }}>
            <h3 style={{ font: 'var(--type-h4)', margin: 0, padding: '16px 20px 8px' }}>WhatsApp by gym</h3>
            {!W.gyms.length ? <EmptyState compact icon="message-circle" title="No gym has sent a message yet" /> : <SortTable rows={W.gyms} minWidth={460} initial={{ key: 'earned', dir: -1 }} onRow={(r) => (r.after_reminder ? toRows(r.gym_id) : nav(`/console/gyms/${r.gym_id}/analytics`))} cols={[
              { key: 'name', label: 'Gym', sort: (r) => r.name.toLowerCase(), first: 1, render: (r) => <GymCell r={r} /> },
              { key: 'sent', label: 'Sent', align: 'right', sort: (r) => r.sent, render: (r) => n(r.sent) },
              { key: 'read', label: 'Read', align: 'right', sort: (r) => (r.sent ? r.read / r.sent : 0), render: (r) => (r.sent ? `${Math.round((r.read / r.sent) * 100)}%` : '—') },
              { key: 'ren', label: 'Renewals', align: 'right', sort: (r) => r.after_reminder, render: (r) => n(r.after_reminder) },
              { key: 'earned', label: 'Earned', align: 'right', sort: (r) => r.after_reminder_paise, render: (r) => <b style={{ fontWeight: 600 }}>{inr(r.after_reminder_paise)}</b> }]} />}
          </section>
          <section style={{ ...panel, padding: 0, overflow: 'hidden' }}>
            <h3 style={{ font: 'var(--type-h4)', margin: 0, padding: '16px 20px 8px' }}>Explore by gym</h3>
            {!E.gyms.length ? <EmptyState compact icon="map" title="No views or visits yet" /> : <SortTable rows={E.gyms} minWidth={460} initial={{ key: 'earned', dir: -1 }} onRow={(r) => nav(`/console/gyms/${r.gym_id}/analytics`)} cols={[
              { key: 'name', label: 'Gym', sort: (r) => r.name.toLowerCase(), first: 1, render: (r) => <GymCell r={r} /> },
              { key: 'views', label: 'Views', align: 'right', sort: (r) => r.views, render: (r) => n(r.views) },
              { key: 'booked', label: 'Visits', align: 'right', sort: (r) => r.booked, render: (r) => <span>{n(r.booked)}{r.waiting ? <span style={{ ...cap, color: 'var(--red-600)' }}> · {r.waiting} waiting</span> : null}</span> },
              { key: 'joined', label: 'Joined', align: 'right', sort: (r) => r.joined, render: (r) => n(r.joined) },
              { key: 'earned', label: 'Earned', align: 'right', sort: (r) => r.earned_paise, render: (r) => <b style={{ fontWeight: 600 }}>{inr(r.earned_paise)}</b> }]} />}
          </section>
        </div>
        <div ref={rowsRef} style={{ scrollMarginTop: 16 }}><RenewalRows rng={rng} gym={gym} setGym={setGym} gyms={W.gyms.filter((g) => g.after_reminder)} /></div>
        <p style={{ ...cap, margin: '12px 0 0' }}>{d.method}</p>
      </>;
    }}</State>
    <Updated q={q} path="/v1/internal/insights/impact" params={{ range: rng }} />
  </>;
}

// =====================================================================================================
// Demand map
// =====================================================================================================
const GAP = { none: ['#DC2626', 'No gym within 3 km'], thin: ['#F97316', 'Few gyms for the demand'], served: ['#525252', 'Served'] };

function DemandMap({ cells, gyms, picked, onPick }) {
  const el = useRef(null); const map = useRef(null); const layer = useRef(null); const fitted = useRef(false);
  useEffect(() => {
    const m = L.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([20.6, 78.9], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(m);
    layer.current = L.layerGroup().addTo(m); map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize()); ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); };
  }, []);
  useEffect(() => {
    const g = layer.current; if (!g) return;
    g.clearLayers();
    const top = Math.max(1, ...cells.map((c) => c.searches));
    gyms.forEach((x) => L.circleMarker([x.lat, x.lng], { radius: 4, color: '#fff', weight: 1.5, fillColor: x.listed ? '#0A0A0A' : '#A3A3A3', fillOpacity: 1 }).bindTooltip(`${x.name}${x.listed ? '' : ' (not listed)'}`).addTo(g));
    cells.forEach((c) => { const on = picked && picked.lat === c.lat && picked.lng === c.lng;
      L.circleMarker([c.lat, c.lng], { radius: 8 + Math.sqrt(c.searches / top) * 20, color: on ? '#0A0A0A' : GAP[c.gap][0], weight: on ? 3 : 1.5, fillColor: GAP[c.gap][0], fillOpacity: 0.32 })
        .bindTooltip(`${c.searches} search${c.searches > 1 ? 'es' : ''} · ${GAP[c.gap][1]}`).on('click', () => onPick(c)).addTo(g); });
    if (!fitted.current) { const pts = [...cells.map((c) => [c.lat, c.lng]), ...gyms.map((x) => [x.lat, x.lng])]; if (pts.length) { map.current.fitBounds(L.latLngBounds(pts).pad(0.2), { maxZoom: 13 }); fitted.current = true; } }
  }, [cells, gyms, picked, onPick]);
  useEffect(() => { if (picked && map.current) map.current.flyTo([picked.lat, picked.lng], Math.max(map.current.getZoom(), 12), { duration: 0.5 }); }, [picked]);
  return <div ref={el} className="dbx-map" role="application" aria-label="Map of Explore searches and listed gyms" style={{ height: 'min(62vh, 520px)', minHeight: 320, borderRadius: 16, overflow: 'hidden', zIndex: 0 }} />;
}
const areaName = (c) => (c.nearest ? `${c.nearest_km} km from ${c.nearest.name}${c.nearest.area ? `, ${c.nearest.area}` : c.nearest.city ? `, ${c.nearest.city}` : ''}` : `${c.lat}, ${c.lng}`);

export function Demand() {
  const { api } = useAuth();
  const [rng, setRng] = useState('30d');
  const [picked, setPicked] = useState(null);
  const [only, setOnly] = useState('');
  const q = useApi(() => api.get('/v1/internal/insights/demand', { range: rng }), [rng]);
  return <>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
      <SegmentedControl size="sm" value={only} onChange={setOnly} options={[{ value: '', label: 'All areas' }, { value: 'none', label: 'No gym nearby' }, { value: 'thin', label: 'Under-served' }]} />
      <SegmentedControl size="sm" value={rng} onChange={(v) => { setRng(v); setPicked(null); }} options={[{ value: '7d', label: '7D' }, { value: '30d', label: '30D' }, { value: '90d', label: '90D' }, { value: '365d', label: '1Y' }]} />
    </div>
    <State q={q}>{(d) => {
      const cells = d.cells.filter((c) => !only || c.gap === only);
      const T = d.totals;
      return <>
        <div style={{ ...grid('150px'), marginBottom: 16 }}>
          <Tile label="Searches with location" value={n(T.searches)} hint={`Across ${n(T.areas)} areas`} />
          <Tile label="From areas with no gym" value={T.unserved_pct === null ? '—' : `${T.unserved_pct}%`} tone={T.unserved_searches ? 'danger' : undefined} hint={`${n(T.unserved_searches)} searches in ${n(T.unserved_areas)} areas`} />
          <Tile label="Gyms listed on Explore" value={n(T.listed_gyms)} hint="With a map location" />
        </div>
        {!d.collecting_since ? <Alert tone="info" title="Collecting from now" style={{ marginBottom: 16 }}>Explore searches are recorded from this release onward. The map fills in as members open Explore with their location on.</Alert>
          : !T.searches ? <Alert tone="info" style={{ marginBottom: 16 }}>No searches with a location in this period. Collecting since {fmtDate(d.collecting_since)}.</Alert> : null}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,400px),1fr))', gap: 16, marginBottom: 16 }}>
          <section style={{ ...panel, padding: 10 }}>
            <DemandMap cells={cells} gyms={d.gyms} picked={picked} onPick={setPicked} />
            <p style={{ ...cap, margin: '10px 6px 4px', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              {Object.entries(GAP).map(([k, [c, l]]) => <span key={k} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><i style={{ width: 10, height: 10, borderRadius: 5, background: c, opacity: 0.6, display: 'inline-block' }} />{l}</span>)}
              <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><i style={{ width: 8, height: 8, borderRadius: 4, background: '#0A0A0A', display: 'inline-block' }} />Listed gym</span></p>
          </section>
          <Panel title={only === 'none' ? 'Areas to sign up next' : 'Areas by demand'} style={{ display: 'flex', flexDirection: 'column' }}>
            {!cells.length ? <EmptyState compact icon="map-pin" title={only ? 'No areas like that in this period' : 'No searches yet'} /> : <div style={{ display: 'flex', flexDirection: 'column', maxHeight: 520, overflowY: 'auto', margin: '0 -8px' }}>
              {cells.slice(0, 40).map((c, i) => { const on = picked && picked.lat === c.lat && picked.lng === c.lng; return <button key={`${c.lat},${c.lng}`} type="button" onClick={() => setPicked(c)}
                style={{ display: 'grid', gridTemplateColumns: '10px minmax(0,1fr) auto', gap: 10, alignItems: 'center', padding: '10px 8px', border: 0, borderTop: i ? '1px solid var(--border-subtle)' : 'none', borderRadius: on ? 10 : 0, background: on ? 'var(--grey-50)' : 'none', cursor: 'pointer', textAlign: 'left', font: 'var(--type-body-s)' }}>
                <i style={{ width: 10, height: 10, borderRadius: 5, background: GAP[c.gap][0], opacity: 0.7 }} />
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}><b style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{areaName(c)}</b>
                  <span style={cap}>{GAP[c.gap][1]}{c.gyms_3km ? ` · ${c.gyms_3km} gym${c.gyms_3km > 1 ? 's' : ''} within 3 km` : ''}{c.empty ? ` · ${c.empty} found nothing` : ''}</span></span>
                <b style={num}>{n(c.searches)}</b>
              </button>; })}
            </div>}
            {picked ? <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-default)', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ ...cap, flex: 1, minWidth: 160 }}>{n(picked.searches)} searches{picked.people ? ` by ${n(picked.people)} signed-in member${picked.people > 1 ? 's' : ''}` : ''} · last {ago(picked.last_at)}</span>
              <Button size="sm" variant="secondary" icon="external-link" onClick={() => window.open(`https://www.google.com/maps/search/gym/@${picked.lat},${picked.lng},15z`, '_blank', 'noopener')}>Find gyms here</Button>
            </div> : null}
          </Panel>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))', gap: 16 }}>
          <Panel title="What people type">
            {!d.terms.length ? <span style={cap}>No typed searches in this period.</span> : d.terms.map((t, i) => <div key={t.term} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: i ? '1px solid var(--border-subtle)' : 'none', font: 'var(--type-body-s)' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.term}</span>
              <span style={{ ...num, whiteSpace: 'nowrap' }}><b>{n(t.searches)}</b>{t.empty ? <span style={{ ...cap, color: 'var(--red-600)' }}> · {n(t.empty)} found nothing</span> : null}</span></div>)}
          </Panel>
          <Panel title="Most opened gym pages">
            {!d.top_viewed.length ? <span style={cap}>No gym pages opened in this period.</span> : d.top_viewed.map((g, i) => <div key={g.gym_id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: i ? '1px solid var(--border-subtle)' : 'none', font: 'var(--type-body-s)' }}>
              <span><b style={{ fontWeight: 500 }}>{g.name}</b><span style={cap}> {where(g)}</span></span><b style={num}>{n(g.views)}</b></div>)}
          </Panel>
        </div>
        <div ref={rowsRef} style={{ scrollMarginTop: 16 }}><RenewalRows rng={rng} gym={gym} setGym={setGym} gyms={W.gyms.filter((g) => g.after_reminder)} /></div>
        <p style={{ ...cap, margin: '12px 0 0' }}>{d.method}</p>
      </>;
    }}</State>
    <Updated q={q} path="/v1/internal/insights/demand" params={{ range: rng }} />
  </>;
}

// =====================================================================================================
// Capacity — how much load the setup can take
// =====================================================================================================
const STATUS = { ok: ['success', 'Fine'], watch: ['warning', 'Watch'], limit: ['danger', 'At the limit'] };
const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
const ms = (v) => (v === null || v === undefined ? '—' : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);

function Range({ label, value, onChange, min, max, step = 1, show, hint }) {
  return <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, font: 'var(--type-body-s)' }}><span>{label}</span><b style={num}>{show}</b></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--ember-500)' }} />
    {hint ? <span style={cap}>{hint}</span> : null}
  </label>;
}

function Bars({ rows, color = 'var(--grey-900)' }) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{rows.map((r) => <div key={r.label} style={{ display: 'grid', gridTemplateColumns: 'minmax(90px,150px) 1fr auto', gap: 10, alignItems: 'center', font: 'var(--type-body-s)' }}>
    <span>{r.label}</span>
    <span style={{ height: 16, borderRadius: 5, background: 'var(--grey-50)' }}><span style={{ display: 'block', height: '100%', width: `${Math.max(r.value ? 1.5 : 0, (r.value / top) * 100)}%`, borderRadius: 5, background: color }} /></span>
    <span style={{ ...num, minWidth: 70, textAlign: 'right' }}>{r.text}</span>
  </div>)}</div>;
}

function Columns({ points, height = 120 }) {
  const top = Math.max(1, ...points.map((p) => p.value));
  return <div>
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height }}>{points.map((p, i) => <span key={i} title={p.title} style={{ flex: 1, minWidth: 0, height: `${Math.max(p.value ? 3 : 1, (p.value / top) * 100)}%`, borderRadius: '4px 4px 0 0', background: p.value === top && top > 1 ? 'var(--ember-500)' : p.value ? 'var(--grey-900)' : 'var(--grey-100)' }} />)}</div>
    <div style={{ display: 'flex', gap: 3, marginTop: 6 }}>{points.map((p, i) => <span key={i} style={{ ...cap, flex: 1, minWidth: 0, textAlign: 'center', fontSize: 10, overflow: 'visible', whiteSpace: 'nowrap' }}>{p.tick || ''}</span>)}</div>
  </div>;
}

export function Capacity() {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/insights/capacity'), []);
  const [edit, setEdit] = useState({});
  return <State q={q}>{(d) => {
    const s = d.setup; const t = d.traffic; const p = d.people;
    const perVisit = edit.perVisit ?? d.assumptions.requests_per_visit;
    const share = edit.share ?? Math.max(1, Math.round(d.assumptions.peak_hour_share_pct));
    const servers = edit.servers ?? s.instances;
    const avg = edit.avg ?? Math.max(20, Math.round(d.ceiling.avg_ms));
    const slots = Math.min(s.threads, s.db_pool, s.concurrency) * servers;
    const ceiling = Math.round((slots / (avg / 1000)) * 60);
    const safe = Math.round(ceiling * (d.ceiling.headroom_pct / 100));
    const members = Math.floor((safe * 60) / perVisit / (share / 100));
    const gymsFit = p.members_per_gym ? Math.floor(members / p.members_per_gym) : null;
    const times = p.active_members ? members / p.active_members : null;
    const used = safe ? Math.round((t.peak_per_min / safe) * 100) : 0;
    const changed = Object.keys(edit).length > 0;
    return <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {d.ceiling.basis === 'assumed' ? <Alert tone="warning">The server has handled only {n(t.sampled)} requests since it last restarted, so the response time below is an assumed {ms(d.ceiling.avg_ms)}. The estimate becomes a measured one after about 50 requests.</Alert> : null}
      <div style={grid('150px')}>
        <Tile label="Active members it can serve" value={n(members)} hint={times ? `${times >= 10 ? Math.round(times) : times.toFixed(1)}× the ${n(p.active_members)} you have now` : 'No active members yet'} tone={times !== null && times < 2 ? 'danger' : 'good'} />
        <Tile label="Safe load" value={`${n(safe)} / min`} hint={`Ceiling ${n(ceiling)} a minute, ${100 - d.ceiling.headroom_pct}% kept free`} />
        <Tile label="Busiest minute so far" value={`${n(t.peak_per_min)} / min`} hint={t.peak_per_min ? `${used}% of the safe load · ${ago(t.peak_minute_at)}` : 'No traffic recorded yet'} tone={used >= 70 ? 'danger' : undefined} />
        <Tile label="Response time" value={ms(t.p50_ms)} hint={t.p95_ms ? `1 in 20 slower than ${ms(t.p95_ms)}` : 'Typical request'} tone={t.p95_ms > 1500 ? 'danger' : undefined} />
      </div>

      <div style={grid('340px', 16)}>
        <Panel title="Work it out" action={changed ? <Button size="sm" variant="ghost" onClick={() => setEdit({})}>Reset</Button> : null}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <Range label="Members who come in the busiest hour" value={share} min={1} max={60} show={`${share}%`} onChange={(v) => setEdit((e) => ({ ...e, share: v }))}
              hint={p.peak_hour ? `Measured: ${n(p.peak_hour.checkins)} check-ins at ${hourLabel(p.peak_hour.hour)} on ${fmtDate(p.peak_hour.date)}, ${d.assumptions.peak_hour_share_pct}% of active members` : 'No check-ins yet, so this starts as a guess'} />
            <Range label="Requests per visit (member app + front desk)" value={perVisit} min={5} max={60} show={perVisit} onChange={(v) => setEdit((e) => ({ ...e, perVisit: v }))} hint="A guess. Opening the app, a check-in and a few screens is about 15." />
            <Range label="Average response time" value={avg} min={20} max={2000} step={10} show={ms(avg)} onChange={(v) => setEdit((e) => ({ ...e, avg: v }))} hint={d.ceiling.basis === 'measured' ? `Measured over the last 24 hours: ${ms(d.ceiling.avg_ms)}` : 'Assumed until there is enough traffic'} />
            <Range label="API servers" value={servers} min={1} max={10} show={servers} onChange={(v) => setEdit((e) => ({ ...e, servers: v }))} hint={servers > 1 && s.cache !== 'redis' ? 'More than one server needs Redis first (see below).' : `Deployed with ${s.instances}.`} />
          </div>
        </Panel>
        <Panel title="What that gives">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Bars rows={[{ label: 'You have now', value: p.active_members, text: n(p.active_members) }, { label: 'It can serve', value: members, text: n(members) }]} />
            <p style={{ margin: 0, font: 'var(--type-body-s)' }}>
              {n(slots)} requests can run at once (held back by {d.ceiling.bound_by}). At {ms(avg)} each that is {n(ceiling)} a minute, and {n(safe)} is the safe share.
              {gymsFit !== null ? ` With about ${n(p.members_per_gym)} active members per gym, that is roughly ${n(gymsFit)} gyms.` : ''}
            </p>
            <p style={{ ...cap, margin: 0 }}>This is arithmetic on measured numbers, not a load test. Treat it as the right order of magnitude.</p>
          </div>
        </Panel>
      </div>

      <Panel title="Where the limits are">
        <div style={{ display: 'flex', flexDirection: 'column' }}>{d.layers.map((l, i) => <div key={l.key} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,220px),1fr))', gap: '6px 16px', padding: '14px 0', borderTop: i ? '1px solid var(--border-subtle)' : 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}><b style={{ fontWeight: 500 }}>{l.name}</b><Badge tone={STATUS[l.status][0]}>{STATUS[l.status][1]}</Badge></div>
          <div style={{ font: 'var(--type-body-s)' }}><div>{l.limit}</div><div style={cap}>{l.now}</div></div>
          <div style={{ ...cap, gridColumn: 'span 1' }}>{l.note}</div>
        </div>)}</div>
      </Panel>

      <Panel title="What to do, and when">
        <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>{d.next_steps.map((x) => <li key={x.do}><b style={{ fontWeight: 500 }}>{x.when}:</b> {x.do} <span style={cap}>{x.why}</span></li>)}</ol>
      </Panel>

      <div style={grid('340px', 16)}>
        <Panel title="Requests, last 24 hours">
          {t.requests_24h ? <>
            <Columns points={t.hours.map((x, i) => ({ value: x.requests, title: `${fmtTime(x.t)}: ${n(x.requests)} requests, busiest minute ${n(x.peak_per_min)}`, tick: i % 6 === 5 ? fmtTime(x.t) : '' }))} />
            <p style={{ ...cap, margin: '12px 0 0' }}>{n(t.requests_24h)} requests · {n(t.errors_24h)} failed · {n(t.slow_24h)} took over a second. Counting started {ago(t.since)}, when the server last restarted.</p>
          </> : <EmptyState icon="chart-column" title="No traffic recorded yet" description="Counting starts when the server starts." />}
        </Panel>
        <Panel title="Database">
          <Bars rows={d.database.tables.slice(0, 7).map((x) => ({ label: x.name, value: x.mb, text: `${x.mb} MB` }))} />
          <p style={{ ...cap, margin: '12px 0 0' }}>{n(d.database.size_mb)} MB in total{d.database.limit_mb ? ` of ${n(d.database.limit_mb)} MB` : ''}; {n(d.database.files_mb)} MB is {n(d.database.files)} uploaded files.{d.database.connections_now !== null ? ` ${n(d.database.connections_now)} connections open of ${n(s.db_max_connections)} allowed.` : ''}</p>
        </Panel>
      </div>

      {t.routes.length ? <Panel title="Where the server spends its time">
        <SortTable rowKey="route" minWidth={560} initial={{ key: 'share', dir: -1 }} rows={t.routes} cols={[
          { key: 'route', label: 'Endpoint', render: (r) => <code style={{ font: '12px/1.4 var(--font-mono, monospace)' }}>{r.route}</code> },
          { key: 'share', label: 'Share of time', align: 'right', sort: (r) => r.time_share_pct, render: (r) => pct(r.time_share_pct) },
          { key: 'requests', label: 'Requests', align: 'right', sort: (r) => r.requests, render: (r) => n(r.requests) },
          { key: 'avg', label: 'Average', align: 'right', sort: (r) => r.avg_ms, render: (r) => ms(r.avg_ms) },
          { key: 'max', label: 'Slowest', align: 'right', sort: (r) => r.max_ms, render: (r) => ms(r.max_ms) },
          { key: 'errors', label: 'Failed', align: 'right', sort: (r) => r.errors, render: (r) => n(r.errors) },
        ]} />
      </Panel> : null}
      <p style={{ ...cap, margin: 0, display: 'flex', gap: 8, flexWrap: 'wrap' }}>Updated {ago(d.generated_at)}
        <button type="button" onClick={() => q.reload()} style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', color: 'var(--grey-900)', font: 'inherit', textDecoration: 'underline' }}>Refresh now</button></p>
    </div>;
  }}</State>;
}

// =====================================================================================================
// Revenue ideas — who the users are, and what DUMBBEL.fit could charge for
// =====================================================================================================
const EFFORT = { low: ['success', 'Quick to build'], medium: ['warning', 'Some building'], high: ['danger', 'Big build'] };
const IDEAS_KEY = 'dumbbel.console.revenue-ideas';
const loadIdeas = () => { try { return JSON.parse(localStorage.getItem(IDEAS_KEY)) || {}; } catch { return {}; } };
const rowDefault = (r) => (r.kind === 'money' ? r.rate_pct : r.price_paise / 100);
const ideaMonthly = (idea, st = {}) => {
  if (st.on === false) return 0;
  const take = st.take ?? idea.take_pct;
  const sum = idea.rows.reduce((a, r, i) => { const v = Number(st.prices?.[i] ?? rowDefault(r)) || 0; return a + (r.kind === 'money' ? (r.base * v) / 100 : r.base * v * 100); }, 0);
  return Math.round((sum * take) / 100);
};

function IdeaCard({ idea, st, top, open, onToggle, onChange }) {
  const value = ideaMonthly(idea, st);
  const off = st.on === false;
  const setPrice = (i, v) => onChange({ ...st, prices: { ...(st.prices || {}), [i]: v } });
  return <section style={{ ...panel, padding: 16, opacity: off ? 0.55 : 1 }}>
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <button type="button" onClick={onToggle} aria-expanded={open} style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', font: 'inherit', textAlign: 'left', flex: '1 1 240px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <b style={{ fontWeight: 500, font: 'var(--type-body)' }}>{idea.title}</b>
        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}><Badge tone={EFFORT[idea.effort][0]}>{EFFORT[idea.effort][1]}</Badge><span style={cap}>Paid by: {idea.who_pays}</span></span>
      </button>
      <div style={{ textAlign: 'right' }}><div style={{ font: '600 20px/1.1 var(--font-sans)', ...num }}>{inr(value)}</div><div style={cap}>a month</div></div>
    </div>
    <div style={{ height: 6, borderRadius: 3, background: 'var(--grey-50)', margin: '12px 0 0' }}><span style={{ display: 'block', height: '100%', borderRadius: 3, width: `${top ? Math.max(value ? 1.5 : 0, (value / top) * 100) : 0}%`, background: 'var(--ember-500)' }} /></div>
    {open ? <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 14 }}>
      <p style={{ margin: 0, font: 'var(--type-body-s)' }}>{idea.why}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{idea.rows.map((r, i) => <label key={r.label} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'center', font: 'var(--type-body-s)' }}>
        <span>{r.label} <b style={num}>{r.kind === 'money' ? inr(r.base) : `${n(r.base)} ${r.unit}`}</b></span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>{r.kind === 'money' ? null : '₹'}
          <input type="number" min={0} step={r.kind === 'money' ? 0.5 : 1} inputMode="decimal" value={st.prices?.[i] ?? rowDefault(r)} onChange={(e) => setPrice(i, e.target.value)} aria-label={`${r.label}: ${r.kind === 'money' ? 'fee percent' : 'price in rupees'}`}
            style={{ width: 84, padding: '6px 8px', border: '1px solid var(--border-default)', borderRadius: 8, font: 'inherit', textAlign: 'right', ...num }} />
          <span style={cap}>{r.kind === 'money' ? '% fee' : r.unit === 'visits' ? 'each' : '/ month'}</span></span>
      </label>)}</div>
      <Range label={idea.take_label} value={st.take ?? idea.take_pct} min={0} max={100} show={`${st.take ?? idea.take_pct}%`} onChange={(v) => onChange({ ...st, take: v })} />
      <p style={{ ...cap, margin: 0 }}><b style={{ fontWeight: 500, color: 'var(--grey-900)' }}>To build:</b> {idea.needs}</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Switch checked={!off} onChange={() => onChange({ ...st, on: off })} /><span style={{ font: 'var(--type-body-s)' }}>Count this in the total</span></div>
    </div> : null}
  </section>;
}

export function Revenue() {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/insights/revenue'), []);
  const [st, setSt] = useState(loadIdeas);
  const [open, setOpen] = useState(null);
  const save = (next) => { setSt(next); try { localStorage.setItem(IDEAS_KEY, JSON.stringify(next)); } catch { /* private window: keep it for this visit only */ } };
  return <State q={q}>{(d) => {
    const ranked = d.ideas.map((i) => ({ idea: i, value: ideaMonthly(i, st[i.key]) })).sort((a, b) => b.value - a.value);
    const total = ranked.reduce((a, r) => a + r.value, 0);
    const top = Math.max(0, ...ranked.map((r) => r.value));
    const quick = ranked.filter((r) => r.idea.effort === 'low').reduce((a, r) => a + r.value, 0);
    const u = d.usage; const t = d.today;
    const peak = d.hours.reduce((a, b) => (b.checkins > a.checkins ? b : a), d.hours[0]);
    const known = d.gender.female + d.gender.male + d.gender.other;
    return <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={grid('150px')}>
        <Tile label="DUMBBEL.fit earns today" value={inr(t.platform_income_paise)} hint="No billing exists yet" />
        <Tile label="Gyms collected, 30 days" value={inr(t.collected_30d_paise)} hint={`${n(t.gyms)} live gyms · ${n(t.active_members)} active members`} />
        <Tile label="All ideas, as set below" value={`${inr(total)} / mo`} hint={t.collected_30d_paise ? `${((total / t.collected_30d_paise) * 100).toFixed(1)}% of what gyms collect` : 'Change prices and take-up below'} tone="good" />
        <Tile label="Quick-to-build ideas only" value={`${inr(quick)} / mo`} hint="Uses features that already exist" />
      </div>
      <Alert tone="info">The counts and rupee amounts come from your data. The prices and the share who would pay are starting guesses: open an idea and change them. Your changes are kept on this device.</Alert>

      <Panel title="Ways to earn, largest first" action={<div style={{ display: 'flex', gap: 6 }}>
        {Object.keys(st).length ? <Button size="sm" variant="ghost" onClick={() => save({})}>Reset</Button> : null}
        <Button size="sm" variant="ghost" icon="download" onClick={() => downloadCsv('dumbbel-revenue-ideas.csv', [['Idea', 'Paid by', 'Effort', 'Take-up %', 'Per month ₹', 'Counted', 'Basis'], ...ranked.map(({ idea, value }) => [idea.title, idea.who_pays, idea.effort, st[idea.key]?.take ?? idea.take_pct, value / 100, st[idea.key]?.on === false ? 'no' : 'yes', idea.why])])}>Export</Button>
      </div>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{ranked.map(({ idea }) => <IdeaCard key={idea.key} idea={idea} st={st[idea.key] || {}} top={top} open={open === idea.key}
          onToggle={() => setOpen(open === idea.key ? null : idea.key)} onChange={(v) => save({ ...st, [idea.key]: v })} />)}</div>
      </Panel>

      <div style={grid('340px', 16)}>
        <Panel title="Gyms by size">
          <Bars rows={d.bands.map((b) => ({ label: b.label, value: b.gyms, text: `${n(b.gyms)} gyms` }))} />
          <div style={{ marginTop: 14 }}><Bars color="var(--ember-500)" rows={d.bands.filter((b) => b.key !== '0').map((b) => ({ label: b.label, value: b.collected_paise, text: inr(b.collected_paise) }))} /></div>
          <p style={{ ...cap, margin: '12px 0 0' }}>Black: number of gyms. Orange: money those gyms collected in 30 days. Larger gyms can carry a higher price.</p>
        </Panel>
        <Panel title="What members buy (last 90 days)">
          {d.terms_sold ? <><Bars rows={d.terms.map((x) => ({ label: x.label, value: x.sold, text: `${pct(x.share_pct)}${x.per_month_paise ? ` · ${inr(x.per_month_paise)}/mo` : ''}` }))} />
            <p style={{ ...cap, margin: '12px 0 0' }}>{n(d.terms_sold)} memberships sold. The rupee figure is the average price per month of membership.</p></> : <EmptyState icon="file-text" title="No memberships sold in 90 days" />}
        </Panel>
        <Panel title="How members pay (last 90 days)">
          {d.methods.length ? <><Bars rows={d.methods.map((x) => ({ label: { cash: 'Cash', upi: 'UPI', card: 'Card', bank: 'Bank transfer' }[x.method] || x.method, value: x.value_paise, text: `${pct(x.share_pct)} · ${inr(x.value_paise)}` }))} />
            <p style={{ ...cap, margin: '12px 0 0' }}>Only money that is not cash can ever carry an online fee.</p></> : <EmptyState icon="file-text" title="No payments recorded in 90 days" />}
        </Panel>
        <Panel title="When members train (last 30 days)">
          {peak.checkins ? <><Columns points={d.hours.map((x) => ({ value: x.checkins, title: `${hourLabel(x.hour)}: ${n(x.checkins)} check-ins`, tick: x.hour % 6 === 0 ? hourLabel(x.hour) : '' }))} />
            <p style={{ ...cap, margin: '12px 0 0' }}>Busiest at {hourLabel(peak.hour)}. Offers and reminders sent an hour before the peak are seen by the most members.</p></> : <EmptyState icon="chart-column" title="No check-ins in 30 days" />}
        </Panel>
        <Panel title="Who the members are">
          <Bars rows={Object.entries(d.ages).map(([k, v]) => ({ label: k, value: v, text: n(v) }))} />
          <p style={{ ...cap, margin: '12px 0 0' }}>{known ? `Of ${n(known)} members who gave a gender: ${n(d.gender.female)} women, ${n(d.gender.male)} men${d.gender.other ? `, ${n(d.gender.other)} other` : ''}.` : 'Almost no members have given their gender yet.'} {n(d.gender.unknown)} did not say.</p>
        </Panel>
        <Panel title="How they use DUMBBEL.fit (30 days)">
          <Bars rows={[
            { label: 'Active members', value: t.active_members, text: n(t.active_members) },
            { label: 'Linked the app', value: u.claimed, text: n(u.claimed) },
            { label: 'Used the app', value: u.app_users_30d, text: n(u.app_users_30d) },
            { label: 'Logged food', value: u.food_users_30d, text: n(u.food_users_30d) },
            { label: 'Booked a visit', value: u.visits, text: n(u.visits) },
          ]} />
          <p style={{ ...cap, margin: '12px 0 0' }}>{n(u.wa_gyms)} gyms sent {n(u.wa_sent)} WhatsApp messages; {inr(u.wa_earned_paise)} was renewed after a reminder and {inr(u.explore_earned_paise)} came from Explore.</p>
        </Panel>
      </div>

      {d.top_gyms.length ? <Panel title="Gyms that collect the most (30 days)">
        <SortTable minWidth={420} initial={{ key: 'collected', dir: -1 }} rows={d.top_gyms} cols={[
          { key: 'gym', label: 'Gym', render: (r) => <GymCell r={r} /> },
          { key: 'members', label: 'Active members', align: 'right', sort: (r) => r.active_members, render: (r) => n(r.active_members) },
          { key: 'collected', label: 'Collected', align: 'right', sort: (r) => r.collected_paise, render: (r) => inr(r.collected_paise) },
        ]} />
        <p style={{ ...cap, margin: '12px 0 0' }}>These owners get the most from the product. Ask them first what they would pay for.</p>
      </Panel> : null}
      <Updated q={q} path="/v1/internal/insights/revenue" />
    </div>;
  }}</State>;
}


// =====================================================================================================
// Gym scores (0–100 from five parts) and what owners ask Ask DUMBBEL
// =====================================================================================================
const PARTS = [['retention', 'Retention'], ['renewal', 'Renewals'], ['attendance', 'Attendance'], ['collection', 'Collection'], ['acquisition', 'New members']];
const scoreTone = (s) => (s == null ? 'var(--grey-400)' : s >= 80 ? 'var(--green-700, #1E7A4C)' : s >= 65 ? '#0071E3' : s >= 50 ? 'var(--amber-700, #A35200)' : 'var(--red-600)');

export function Scores() {
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get('/v1/internal/insights/scores'), []);
  return <State q={q}>{(d) => !d.gyms.length ? <section style={panel}><EmptyState icon="dumbbell" title="No live gyms yet" /></section> : <>
    <div style={{ ...grid, marginBottom: 16 }}>
      <StatCard label="Average score" value={d.average != null ? String(d.average) : '—'} hint="across live gyms with enough data" trend="flat" />
      <StatCard label="Needs attention" value={n(d.gyms.filter((g) => g.score != null && g.score < 50).length)} hint="score under 50" trend="flat" />
      <StatCard label="Not enough data" value={n(d.gyms.filter((g) => g.score == null).length)} hint="new or quiet gyms" trend="flat" />
    </div>
    <section style={{ ...panel, padding: 0, overflow: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr><th style={th}>Gym</th><th style={{ ...th, textAlign: 'right' }}>Score</th>{PARTS.map(([k, l]) => <th key={k} style={{ ...th, textAlign: 'right' }}>{l}</th>)}<th style={th}>Work on</th></tr></thead>
        <tbody>{d.gyms.map((g) => <tr key={g.gym_id} onClick={() => nav(`/console/gyms/${g.gym_id}/analytics`)} style={{ cursor: 'pointer' }}>
          <td style={td}><b style={{ fontWeight: 500 }}>{g.name}</b><span style={cap}> {where(g)}</span></td>
          <td style={{ ...td, ...right }}><b style={{ color: scoreTone(g.score) }}>{g.score ?? '—'}</b>{g.change != null ? <span style={cap}> {g.change >= 0 ? '+' : ''}{g.change}</span> : null}<div style={cap}>{g.grade}</div></td>
          {PARTS.map(([k]) => <td key={k} style={{ ...td, ...right, color: scoreTone(g.parts[k]) }}>{g.parts[k] == null ? '—' : Math.round(g.parts[k])}</td>)}
          <td style={td}>{g.focus ? PARTS.find((p) => p[0] === g.focus)?.[1] : '—'}</td>
        </tr>)}</tbody>
      </table>
    </section>
    <p style={{ ...cap, marginTop: 10 }}>Retention 25%, renewals 25%, attendance 20%, collection 15%, new members 15%. “—” means not enough data yet; the score uses the parts that exist.</p>
    <Updated q={q} path="/v1/internal/insights/scores" />
  </>}</State>;
}

export function Questions() {
  const { api } = useAuth();
  const [days, setDays] = useState('30');
  const q = useApi(() => api.get('/v1/internal/insights/assistant-questions', { days: Number(days) }), [days]);
  return <State q={q}>{(d) => <>
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
      <SegmentedControl size="sm" value={days} onChange={setDays} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />
      <span style={cap}>{n(d.count)} questions{d.how_to_share_pct != null ? ` · ${d.how_to_share_pct}% are “how do I…” (shows what’s hard to find)` : ''}{d.helpful_pct != null ? ` · ${d.helpful_pct}% rated helpful` : ''}</span>
    </div>
    {!d.items.length ? <section style={panel}><EmptyState icon="sparkles" title="No questions yet" description="When gym owners use Ask DUMBBEL, their questions show here." /></section>
      : <section style={{ ...panel, display: 'flex', flexDirection: 'column', gap: 0, padding: 0 }}>{d.items.map((x, i) => <details key={x.id} style={{ padding: '12px 18px', borderTop: i ? '1px solid var(--border-subtle)' : 'none' }}>
        <summary style={{ cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap', font: 'var(--type-body-s)' }}>
          <b style={{ fontWeight: 500 }}>{x.question}</b>
          <span style={cap}>{x.gym} · {ago(x.at)}{x.topic === 'how_to' ? ' · how-to' : ''}</span>
          {x.helpful === true ? <Badge size="sm" tone="success">Helpful</Badge> : x.helpful === false ? <Badge size="sm" tone="danger">Not helpful</Badge> : null}
        </summary>
        <p style={{ margin: '10px 0 0', whiteSpace: 'pre-wrap', font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>{x.answer}</p>
      </details>)}</section>}
    <Updated q={q} path="/v1/internal/insights/assistant-questions" params={{ days: Number(days) }} />
  </>}</State>;
}

// =====================================================================================================
// Shell: tabs + overview strip
// =====================================================================================================
const TABS = [
  ['forecast', 'Forecast', 'Money due to renew, what we expect, and what already slipped', Forecast],
  ['retention', 'Retention', 'How long members and gyms stay, by the month they joined', Retention],
  ['adoption', 'Adoption', 'Which gym uses which part of DUMBBEL.fit', Adoption],
  ['scores', 'Gym scores', 'Every gym scored 0–100 on retention, renewals, attendance, collection and new members', Scores],
  ['benchmarks', 'Benchmarks', 'Every gym against the platform and its city', Benchmarks],
  ['questions', 'Owner questions', 'What gyms ask Ask DUMBBEL, and whether the answer helped', Questions],
  ['impact', 'Impact', 'What WhatsApp reminders and Explore earned gyms', Impact],
  ['demand', 'Demand map', 'Where people look for a gym, and where we have none', Demand],
  ['revenue', 'Revenue ideas', 'Who your gyms and members are, and what DUMBBEL.fit could charge for', Revenue],
  ['capacity', 'Capacity', 'How many members and gyms the current setup can carry', Capacity],
];

export function Insights() {
  const { tab = 'forecast' } = useParams();
  const nav = useNavigate();
  const cur = TABS.find((t) => t[0] === tab) || TABS[0];
  const Body = cur[3];
  return <div data-screen-label={`Console / Insights / ${cur[1]}`}>
    <Header title={cur[1]} sub={cur[2]} />
    <nav aria-label="Insights" style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '-4px 0 20px', paddingBottom: 4, scrollbarWidth: 'none' }}>
      {TABS.map(([k, label]) => <button key={k} type="button" onClick={() => nav(`/console/insights/${k}`)} aria-current={k === cur[0] ? 'page' : undefined}
        style={{ flex: 'none', padding: '8px 14px', borderRadius: 999, cursor: 'pointer', font: '500 14px/1.2 var(--font-sans)', border: '1px solid', borderColor: k === cur[0] ? 'var(--grey-900)' : 'var(--border-default)', background: k === cur[0] ? 'var(--grey-900)' : '#fff', color: k === cur[0] ? '#fff' : 'var(--grey-700)' }}>{label}</button>)}
    </nav>
    <Body key={cur[0]} />
  </div>;
}

export function HeadlineStrip() {
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get('/v1/internal/insights/headline'), []);
  const d = q.data;
  if (!d) return null;
  return <div style={{ ...grid('230px'), marginBottom: 16 }}>
    <Tile label="Gyms to contact today" value={n(d.to_call)} tone={d.urgent ? 'danger' : undefined} hint={d.top.length ? `${d.top[0].name}: ${d.top[0].why}${d.to_call > 1 ? ` · +${d.to_call - 1} more` : ''}` : 'Nobody needs a call'} onClick={() => nav('/console/today')} />
    <Tile label="Renewals expected, next 30 days" value={inr(d.expected_paise)} hint={`of ${inr(d.due_paise)} due · ${inr(d.at_risk_paise)} likely lost`} onClick={() => nav('/console/insights/forecast')} />
    <Tile label="Lapsed in 14 days, still winnable" value={inr(d.winnable_paise)} hint={`${n(d.winnable)} members across all gyms`} onClick={() => nav('/console/insights/forecast')} />
  </div>;
}
