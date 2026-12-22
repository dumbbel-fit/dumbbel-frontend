// DUMBBEL.fit executive console (platform admins): KPIs, growth, revenue, funnel, gym performance & health,
// gym deep-dive, cities, attention queue, users, platform activity, system status, AI summary.
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi, useDebounced, useInterval } from '../../lib/hooks';
import { HeadlineStrip } from './Insights';
import { GymHealthCard, HealthSummary, ValueDelivered } from './Health';
import { Header, Panel, inr, n, pct, panel, cap, grid } from './kit';
import { fmtDate, fmtDateTime } from '../../lib/format';
import { notifyError, useNotify } from '../admin/kit';

const { StatCard, LineChart, BarChart, DataTable, SegmentedControl, Badge, Button, Icon, Spinner, Alert, SearchInput, EmptyState, ProgressBar, Avatar, ConfirmDialog, Modal, Tabs, Input, Select, Switch, Drawer } = DS;

// ---------- helpers ----------
const Section = ({ title, sub }) => <div style={{ margin: '20px 0 10px' }}><h2 style={{ margin: 0, font: 'var(--type-h3)', fontSize: 18 }}>{title}</h2>{sub ? <p style={{ ...cap, margin: '2px 0 0' }}>{sub}</p> : null}</div>;
const dlt = (v) => (v === null || v === undefined ? undefined : `${v > 0 ? '+' : ''}${v}%`);
const trend = (v) => (v === null || v === undefined || v === 0 ? 'flat' : v > 0 ? 'up' : 'down');
const healthTone = (s) => (s >= 80 ? 'success' : s >= 60 ? 'warning' : 'danger');



function Bars({ data }) { // label/value list with inline bars
  const max = Math.max(1, ...data.map((d) => d.value));
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{data.map((d) => <div key={d.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
    <span style={{ display: 'flex', justifyContent: 'space-between', font: 'var(--type-body-s)' }}><span>{d.label}</span><b>{d.display ?? n(d.value)}</b></span>
    <span style={{ height: 6, borderRadius: 4, background: 'var(--grey-100)' }}><span style={{ display: 'block', height: '100%', width: `${(d.value / max) * 100}%`, borderRadius: 4, background: d.color || 'var(--grey-900)' }} /></span></div>)}</div>;
}

function Funnel({ steps }) {
  const top = Math.max(1, steps[0]?.value || 1);
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{steps.map((s, i) => <div key={s.label} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'center' }}>
    <span style={{ position: 'relative', height: 34, borderRadius: 10, background: 'var(--grey-50)', overflow: 'hidden' }}><span style={{ position: 'absolute', inset: 0, width: `${Math.max(2, (s.value / top) * 100)}%`, background: i < 3 ? 'var(--grey-900)' : 'var(--ember-500)', opacity: 0.9 - i * 0.07, borderRadius: 10 }} /><span style={{ position: 'relative', padding: '0 12px', lineHeight: '34px', font: '500 13px/34px var(--font-sans)', color: '#fff', mixBlendMode: 'difference' }}>{s.label}</span></span>
    <b style={{ minWidth: 70, textAlign: 'right' }}>{n(s.value)}{i > 0 && steps[i - 1].value ? <span style={{ ...cap, marginLeft: 6 }}>{Math.round((s.value / steps[i - 1].value) * 100)}%</span> : null}</b></div>)}</div>;
}

function AiSummary({ rng }) {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/ai/summary', { range: rng }), [rng]);
  const d = q.data;
  const list = (title, arr, icon, color) => (arr?.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ font: '600 12px/1 var(--font-sans)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-overline)', color: 'var(--grey-500)' }}>{title}</span>{arr.map((x, i) => <span key={i} style={{ display: 'flex', gap: 8, font: 'var(--type-body-s)' }}><Icon name={icon} size={14} color={color} style={{ marginTop: 3, flex: 'none' }} />{x}</span>)}</div> : null);
  return <Panel title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="sparkles" size={16} color="var(--ember-500)" />AI executive summary</span>}
    action={<Button size="sm" variant="ghost" icon="refresh-cw" onClick={() => api.get('/v1/internal/ai/summary', { range: rng, refresh: true }).then(() => q.reload(true)).catch(() => {})}>Refresh</Button>}>
    {!d ? <div style={{ minHeight: 120, display: 'grid', placeItems: 'center' }}>{q.error ? <span style={cap}>{q.error.message}</span> : <Spinner />}</div> : <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ font: '600 18px/1.35 var(--font-display)', letterSpacing: '-0.01em' }}>{d.headline}</div>
      <div style={grid('220px', 16)}>{list('Wins', d.wins, 'trending-up', 'var(--green-600)')}{list('Risks', d.risks, 'triangle-alert', 'var(--red-600)')}{list('Do next', d.actions, 'arrow-right', 'var(--grey-900)')}</div>
      <span style={cap}>{d.kind === 'ai' ? 'Written by AI from live platform metrics' : 'AI unavailable — rule-based summary'} · {fmtDateTime(d.generated_at)}</span>
    </div>}
  </Panel>;
}

// ---------- Overview tile → the gyms behind the number ----------
const RL = { '7d': 'last 7 days', '30d': 'last 30 days', '90d': 'last 90 days', '365d': 'last year' };
const TILES = {
  gmv: { title: 'GMV (collected)', sub: (r) => `Money collected per gym, ${RL[r]} (imported history and voided payments left out)`, key: (g) => g.gmv, cols: [['Collected', (g) => inr(g.gmv)], ['Payments', (g) => n(g.payments)], ['Today', (g) => inr(g.collected_today)]], total: (t) => inr(t.gmv) },
  checkins: { title: 'Check-ins', sub: (r) => `Successful check-ins per gym, ${RL[r]}`, key: (g) => g.checkins, cols: [['Check-ins', (g) => n(g.checkins)], ['Today', (g) => n(g.checkins_today)], ['Per active member / week', (g) => g.visits_per_active_week]], total: (t) => n(t.checkins) },
  active: { title: 'Active members', sub: () => 'Members with a plan running today, per gym', key: (g) => g.active_members, cols: [['Active plan', (g) => n(g.active_members)], ['Members', (g) => n(g.members)], ['On app', (g) => `${n(g.on_app)} (${pct(g.app_adoption_pct)})`]], total: (t) => n(t.active_members) },
  dues: { title: 'Dues outstanding', sub: () => 'Money members still owe, per gym', key: (g) => g.dues_paise, cols: [['Dues', (g) => inr(g.dues_paise)], ['Members', (g) => n(g.members)]], total: (t) => inr(t.dues_paise) },
  app: { title: 'App users', sub: () => 'Members who opened the app in the last 30 days, per gym', key: (g) => g.mau, cols: [['Active on app (30d)', (g) => n(g.mau)], ['Ever logged in', (g) => n(g.on_app)], ['Members', (g) => n(g.members)]] },
  renewal: { title: 'Renewal rate', sub: (r) => `Plans that ended in the ${RL[r]} and whether they were renewed, per gym`, key: (g) => g.ended, cols: [['Renewal rate', (g) => pct(g.renewal_rate_pct)], ['Renewed / ended', (g) => `${n(g.renewed)} / ${n(g.ended)}`], ['Expiring in 7 days', (g) => n(g.expiring_7d)]] },
  sold: { title: 'Memberships sold', sub: (r) => `Memberships created at the desk, ${RL[r]} (imports left out)`, key: (g) => g.sold, cols: [['Sold', (g) => n(g.sold)], ['Collected', (g) => inr(g.gmv)]], total: (t) => n(t.sold) },
  expired: { title: 'Came in on an expired plan', sub: (r) => `People whose check-in was refused because their plan had run out (or was frozen / cancelled), ${RL[r]}`, key: (g) => g.plan_denied, cols: [['People', (g) => n(g.plan_denied)], ['Today', (g) => n(g.plan_denied_today)], ['Expiring in 7 days', (g) => n(g.expiring_7d)]], total: (t) => n(t.plan_denied) },
};

function TileBreakdown({ tile, rng, onClose }) {
  const { api } = useAuth();
  const nav = useNavigate();
  const T = TILES[tile];
  const q = useApi(() => api.get('/v1/internal/analytics/gyms', { range: rng, sort: 'name', limit: 100 }), [rng]);
  const list = items(q.data).slice().sort((a, b) => (T.key(b) || 0) - (T.key(a) || 0));
  return createPortal(<Modal open onClose={onClose} title={T.title} description={T.sub(rng)} width={760}>
    {!q.data ? (q.error ? <Alert tone="danger">{q.error.message}</Alert> : <div style={{ padding: 40, display: 'grid', placeItems: 'center' }}><Spinner /></div>)
      : <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {T.total ? <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', background: 'var(--grey-50)', borderRadius: 12, padding: '10px 14px' }}><span style={cap}>All {n(list.length)} live gyms</span><b style={{ font: '600 18px/1.2 var(--font-display)' }}>{T.total(q.data.totals || {})}</b></div> : null}
        <div style={{ maxHeight: '60vh', overflow: 'auto' }}>
          <DataTable dense rows={list} onRowClick={(g) => { onClose(); nav(`/console/gyms/${g.id}/analytics`); }} columns={[
            { key: 'name', label: 'Gym', render: (g) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 500 }}>{g.name}</b><span style={cap}>{[g.area, g.city].filter(Boolean).join(', ') || '—'}</span></span> },
            ...T.cols.map(([l, f], i) => ({ key: 'c' + i, label: l, align: 'right', render: (g) => (i === 0 ? <b style={{ fontWeight: 600 }}>{f(g)}</b> : f(g)) })),
          ]} />
        </div>
        <p style={{ ...cap, margin: 0 }}>Test gyms are left out. Click a gym for its full details.</p>
      </div>}
  </Modal>, document.body);
}

// ---------- Overview ----------
// ---------- How often gyms use DUMBBEL (engagement — the investor question) ----------
const FREQ_COLORS = { daily: '#047857', most_days: '#10B981', weekly: '#6EE7B7', rarely: '#FCD34D', not_using: '#E5E7EB' };
function GymUsage() {
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get('/v1/internal/usage'), []);
  const u = q.data;
  const ch = (a, b) => (b ? Math.round(((a - b) / b) * 1000) / 10 : null);
  if (!u) return <><Section title="How often gyms use DUMBBEL" sub="Loading…" /><div style={{ ...panel, height: 120, display: 'grid', placeItems: 'center', marginBottom: 8 }}>{q.error ? <Alert tone="danger">{q.error.message}</Alert> : <Spinner />}</div></>;
  const w7 = ch(u.active_7d, u.active_7d_prev), m30 = ch(u.active_30d, u.active_30d_prev);
  const judged = u.frequency.reduce((a, f) => a + f.gyms, 0);
  const lastFull = u.weeks.filter((w) => !w.partial).slice(-1)[0];
  return <>
    <Section title="How often gyms use DUMBBEL" sub="A gym counts as active on a day when its staff did something in DUMBBEL (added a member, took a payment, renewed, checked someone in…) or its members checked in. Live gyms only." />
    <div style={{ ...grid('210px'), marginBottom: 12 }}>
      <StatCard label="Active today" value={`${n(u.active_today)}`} hint={`of ${n(u.live_gyms)} live gyms · ${n(Math.round(u.avg_daily_active_7d))} a day on average this week`} trend="flat" icon="zap" variant="inverse" />
      <StatCard label="Active this week" value={`${pct(u.pct_7d)}`} delta={w7 != null ? dlt(w7) : undefined} trend={w7 == null ? 'flat' : w7 >= 0 ? 'up' : 'down'} hint={`${n(u.active_7d)} of ${n(u.live_gyms)} gyms used it in the last 7 days · ${n(u.team_active_7d)} with their own staff`} icon="calendar-check" />
      <StatCard label="Active this month" value={`${pct(u.pct_30d)}`} delta={m30 != null ? dlt(m30) : undefined} trend={m30 == null ? 'flat' : m30 >= 0 ? 'up' : 'down'} hint={`${n(u.active_30d)} gyms in the last 30 days`} icon="activity" />
      <StatCard label="Days a week" value={`${u.avg_days_per_week}`} hint={`An average gym uses DUMBBEL ${u.avg_days_per_week} days a week · stickiness ${pct(u.stickiness_pct)} (daily ÷ monthly active)`} trend="flat" icon="repeat" />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, marginBottom: 8, alignItems: 'start' }}>
      <Panel title="How often each gym uses it" action={<span style={cap}>last 4 weeks · {n(judged)} gyms</span>}>
        <div style={{ display: 'flex', height: 16, borderRadius: 99, overflow: 'hidden', background: 'var(--grey-100)', margin: '4px 0 14px' }}>
          {u.frequency.map((f) => f.gyms ? <span key={f.key} title={`${f.label}: ${f.gyms}`} style={{ width: `${f.pct}%`, background: FREQ_COLORS[f.key] }} /> : null)}
        </div>
        {u.frequency.map((f) => <div key={f.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderTop: '1px solid var(--border-subtle)' }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: FREQ_COLORS[f.key], flex: 'none' }} />
          <span style={{ flex: 1 }}>{f.label}</span>
          <b style={{ fontWeight: 600 }}>{n(f.gyms)}</b><span style={{ ...cap, width: 52, textAlign: 'right' }}>{pct(f.pct)}</span>
        </div>)}
        <p style={{ ...cap, margin: '10px 0 0' }}>Gyms live for less than a week aren’t counted here yet. On an active day a gym does about {n(Math.round(u.actions_per_active_day))} things in DUMBBEL (check-ins and staff actions).</p>
      </Panel>
      <Panel title="Gyms active each week" action={<span style={cap}>{lastFull ? `last full week: ${n(lastFull.active)} of ${n(lastFull.live)}` : ''}</span>}>
        <BarChart height={170} data={u.weeks.map((w) => ({ label: w.label, value: w.pct }))} format={(v) => `${v}%`} showValues />
        <p style={{ ...cap, margin: '8px 0 0' }}>Share of live gyms that used DUMBBEL at least once that week (Monday–Sunday). The last bar is this week so far. An active gym used it on {lastFull ? lastFull.avg_days : '—'} days on average last week.</p>
      </Panel>
      <Panel title="What gyms use" action={<span style={cap}>last 30 days · share of live gyms</span>}>
        {u.features.slice().sort((a, b) => b.pct - a.pct).map((f) => <div key={f.key} style={{ display: 'flex', flexDirection: 'column', gap: 5, padding: '7px 0' }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span>{f.label}</span><span style={cap}>{n(f.gyms)} · {pct(f.pct)}</span></span>
          <ProgressBar value={f.pct} max={100} height={6} />
        </div>)}
      </Panel>
      <Panel title="Do gyms keep using it?" action={<span style={cap}>after going live</span>}>
        <div style={{ ...grid('120px', 10) }}>{u.retention.map((r) => <div key={r.week} style={{ background: 'var(--grey-50)', borderRadius: 14, padding: 12 }}>
          <div style={cap}>{r.label}</div>
          <div style={{ font: '600 22px/1.2 var(--font-display)' }}>{r.pct == null ? '—' : pct(r.pct)}</div>
          <div style={cap}>{r.eligible ? `${n(r.retained)} of ${n(r.eligible)} gyms` : 'not enough gyms yet'}</div>
        </div>)}</div>
        <p style={{ ...cap, margin: '10px 0 0' }}>Of the gyms that went live long enough ago, the share still using DUMBBEL in that week after going live.</p>
        {u.quiet_count ? <div style={{ marginTop: 14 }}>
          <b style={{ fontWeight: 600 }}>{n(u.quiet_count)} gym{u.quiet_count > 1 ? 's' : ''} went quiet this week</b>
          <p style={{ ...cap, margin: '2px 0 6px' }}>Used DUMBBEL in the 3 weeks before, but not in the last 7 days. Worth a call.</p>
          {u.quiet.map((g) => <button key={g.id} type="button" onClick={() => nav(`/console/gyms/${g.id}/analytics`)} style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 10, padding: '7px 0', border: 'none', borderTop: '1px solid var(--border-subtle)', background: 'none', cursor: 'pointer', textAlign: 'left', font: 'inherit' }}>
            <Avatar name={g.name} size={26} square /><span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.name}<span style={cap}> · {g.city || ''}</span></span><span style={cap}>last used {g.last_active ? fmtDate(g.last_active) : '—'}</span>
          </button>)}
        </div> : null}
      </Panel>
    </div>
  </>;
}

// ---------- Usage, row by row: every gym, its 28-day strip, and one gym day by day ----------
const BAND_TONE = { daily: ['#047857', '#ECFDF5'], most_days: ['#059669', '#F0FDF4'], weekly: ['#B45309', '#FFFBEB'], rarely: ['#C2410C', '#FFF7ED'], not_using: ['#B91C1C', '#FEF2F2'], new: ['#4B5563', '#F3F4F6'] };
const stripColor = (v) => (v == null ? 'transparent' : v === 2 ? '#047857' : v === 1 ? '#86EFAC' : '#E5E7EB');
function Strip({ days, size = 9 }) {
  return <span style={{ display: 'inline-grid', gridTemplateColumns: `repeat(${days.length}, ${size}px)`, gap: 2 }} title="Last 28 days, oldest first. Dark: staff used DUMBBEL · light: only member check-ins · grey: nothing">
    {days.map((v, i) => <i key={i} style={{ width: size, height: size, borderRadius: 2, background: stripColor(v), border: v == null ? '1px dashed #E5E7EB' : 'none' }} />)}
  </span>;
}
function GymUsageTable() {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/usage/gyms'), []);
  const [band, setBand] = useState('all');
  const [qs, setQs] = useState('');
  const [sort, setSort] = useState({ k: null, dir: -1 });
  const [open, setOpen] = useState(null);
  const d = q.data;
  if (!d) return <div style={{ ...panel, marginBottom: 8, height: 120, display: 'grid', placeItems: 'center' }}>{q.error ? <Alert tone="danger">{q.error.message}</Alert> : <Spinner />}</div>;
  const ql = qs.trim().toLowerCase();
  let list = d.gyms.filter((g) => (band === 'all' || g.band === band) && (!ql || `${g.name} ${g.city || ''} ${g.area || ''}`.toLowerCase().includes(ql)));
  if (sort.k) list = [...list].sort((a, b) => ((a[sort.k] ?? -1) > (b[sort.k] ?? -1) ? 1 : -1) * sort.dir);
  const th = (k, label, right) => <th onClick={() => setSort((s) => ({ k, dir: s.k === k ? -s.dir : -1 }))} style={{ textAlign: right ? 'right' : 'left', padding: '10px 12px', font: '600 12px/1.2 var(--font-sans)', color: 'var(--grey-600)', cursor: 'pointer', whiteSpace: 'nowrap', borderBottom: '1px solid var(--border-subtle)' }}>{label}{sort.k === k ? (sort.dir > 0 ? ' ↑' : ' ↓') : ''}</th>;
  const td = { padding: '10px 12px', borderBottom: '1px solid var(--border-subtle)', font: 'var(--type-body-s)', whiteSpace: 'nowrap' };
  return <div style={{ ...panel, marginBottom: 8, padding: 0, overflow: 'hidden' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '14px 16px' }}>
      <b style={{ font: '600 16px/1.2 var(--font-sans)', marginRight: 'auto' }}>Every gym, row by row <span style={cap}>· {n(d.count)} live gyms</span></b>
      <div style={{ width: 220 }}><SearchInput value={qs} onChange={setQs} placeholder="Find a gym" size="sm" /></div>
    </div>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '0 16px 12px' }} className="dbf-hscroll">
      {[{ key: 'all', label: 'All', gyms: d.count }, ...d.bands].map((b) => <button key={b.key} type="button" onClick={() => setBand(b.key)} style={{ flex: 'none', padding: '6px 12px', borderRadius: 99, border: band === b.key ? '1px solid var(--grey-900)' : '1px solid var(--border-default)', background: band === b.key ? 'var(--grey-900)' : '#fff', color: band === b.key ? '#fff' : 'var(--grey-700)', font: '600 12.5px/1 var(--font-sans)', cursor: 'pointer' }}>{b.label} · {n(b.gyms)}</button>)}
    </div>
    <div className="table-wrap" style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 1080 }}>
        <thead style={{ background: 'var(--grey-50)' }}><tr>
          {th('name', 'Gym')}{th('days_per_week', 'Days / week', true)}<th style={{ ...td, font: '600 12px/1.2 var(--font-sans)', color: 'var(--grey-600)' }}>Last 28 days</th>
          {th('active_days_this_week', 'This wk vs last', true)}{th('last_active', 'Last active')}{th('staff_actions_30d', 'Staff actions 30d', true)}
          {th('checkins_30d', 'Check-ins 30d', true)}{th('payments_30d', 'Payments 30d', true)}{th('members', 'Members · on app', true)}{th('days_live', 'Live for', true)}
        </tr></thead>
        <tbody>{list.map((g) => { const [fg, bg] = BAND_TONE[g.band] || BAND_TONE.new; const dw = g.active_days_this_week - g.active_days_last_week; return <tr key={g.id} onClick={() => setOpen(g)} style={{ cursor: 'pointer' }} onMouseEnter={(e) => { e.currentTarget.style.background = '#FAFAFA'; }} onMouseLeave={(e) => { e.currentTarget.style.background = ''; }}>
          <td style={td}><span style={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 220 }}><b style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.name}</b><span style={cap}>{[g.area, g.city].filter(Boolean).join(', ') || '—'}</span></span></td>
          <td style={{ ...td, textAlign: 'right' }}><span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}><b>{g.days_per_week == null ? '—' : g.days_per_week}</b><span style={{ padding: '2px 8px', borderRadius: 99, background: bg, color: fg, font: '600 11px/1.3 var(--font-sans)' }}>{g.band_label}</span></span></td>
          <td style={td}><Strip days={g.strip} /></td>
          <td style={{ ...td, textAlign: 'right' }}>{g.active_days_this_week} vs {g.active_days_last_week} <span style={{ color: dw > 0 ? '#047857' : dw < 0 ? '#B91C1C' : 'var(--grey-400)' }}>{dw > 0 ? '▲' : dw < 0 ? '▼' : '•'}</span></td>
          <td style={td}>{g.last_active ? fmtDate(g.last_active) : 'never'}</td>
          <td style={{ ...td, textAlign: 'right' }}>{n(g.staff_actions_30d)}<span style={cap}> · {g.staff_people_30d} {g.staff_people_30d === 1 ? 'person' : 'people'}</span></td>
          <td style={{ ...td, textAlign: 'right' }}>{n(g.checkins_30d)}</td>
          <td style={{ ...td, textAlign: 'right' }}>{n(g.payments_30d)}<span style={cap}> · {inr(g.collected_30d_paise)}</span></td>
          <td style={{ ...td, textAlign: 'right' }}>{n(g.members)}<span style={cap}> · {n(g.app_users)}</span></td>
          <td style={{ ...td, textAlign: 'right' }}>{n(g.days_live)} days</td>
        </tr>; })}</tbody>
      </table>
      {!list.length ? <div style={{ padding: 24 }}><EmptyState compact icon="search-x" title="No gyms match" /></div> : null}
    </div>
    <p style={{ ...cap, margin: 0, padding: '10px 16px 14px' }}>{d.strip_legend} Click a gym to see it day by day.</p>
    {open ? <GymUsageDrawer gym={open} onClose={() => setOpen(null)} /> : null}
  </div>;
}
function GymUsageDrawer({ gym, onClose }) {
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get(`/v1/internal/usage/gyms/${gym.id}`, { days: 60 }), [gym.id]);
  const d = q.data;
  const td = { padding: '8px 10px', borderBottom: '1px solid var(--border-subtle)', font: '13px/1.35 var(--font-sans)', whiteSpace: 'nowrap', verticalAlign: 'top' };
  return createPortal(<Drawer title={gym.name} subtitle={`${[gym.area, gym.city].filter(Boolean).join(', ') || ''} · ${gym.band_label} · live for ${gym.days_live} days`} onClose={onClose} width={860}
    footer={<Button variant="secondary" onClick={() => { onClose(); nav(`/console/gyms/${gym.id}/analytics`); }}>Open full gym page</Button>}>
    {!d ? <div style={{ height: 200, display: 'grid', placeItems: 'center' }}>{q.error ? <Alert tone="danger">{q.error.message}</Alert> : <Spinner />}</div> : <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ ...grid('150px', 10) }}>
        <div style={{ background: 'var(--grey-50)', borderRadius: 12, padding: 12 }}><div style={cap}>Active days, last 30</div><b style={{ font: '700 22px/1.2 var(--font-display)' }}>{d.active_days_30}</b></div>
        <div style={{ background: 'var(--grey-50)', borderRadius: 12, padding: 12 }}><div style={cap}>Days a week</div><b style={{ font: '700 22px/1.2 var(--font-display)' }}>{gym.days_per_week ?? '—'}</b></div>
        <div style={{ background: 'var(--grey-50)', borderRadius: 12, padding: 12 }}><div style={cap}>Staff actions, 30 days</div><b style={{ font: '700 22px/1.2 var(--font-display)' }}>{n(gym.staff_actions_30d)}</b></div>
        <div style={{ background: 'var(--grey-50)', borderRadius: 12, padding: 12 }}><div style={cap}>Check-ins, 30 days</div><b style={{ font: '700 22px/1.2 var(--font-display)' }}>{n(gym.checkins_30d)}</b></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', gap: 12 }}>
        <div style={{ border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 12 }}><b style={{ display: 'block', marginBottom: 8 }}>What the team did (30 days)</b>
          {d.top_actions_30d.length ? d.top_actions_30d.map((a) => <div key={a.action} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', font: 'var(--type-body-s)' }}><span>{a.label}</span><b>{n(a.n)}</b></div>) : <span style={cap}>No staff actions yet.</span>}</div>
        <div style={{ border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 12 }}><b style={{ display: 'block', marginBottom: 8 }}>Who on the team uses it</b>
          {d.staff.map((st, i) => <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', font: 'var(--type-body-s)' }}><Avatar name={st.name} size={24} /><span style={{ flex: 1, minWidth: 0 }}>{st.name}<span style={cap}> · {st.role}{st.status === 'invited' ? ' · not logged in yet' : ''}</span></span><span style={cap}>{n(st.actions_30d)} actions · {st.last_action ? fmtDate(st.last_action) : 'never'}</span></div>)}</div>
      </div>
      <div className="table-wrap" style={{ overflowX: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 12 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
          <thead style={{ background: 'var(--grey-50)' }}><tr>{['Day', 'Used?', 'Check-ins', 'Staff actions', 'Payments', 'Plans sold', 'New members', 'What they did'].map((h) => <th key={h} style={{ ...td, font: '600 12px/1.2 var(--font-sans)', color: 'var(--grey-600)', textAlign: 'left' }}>{h}</th>)}</tr></thead>
          <tbody>{d.days.filter((x) => !x.before_live).map((x) => <tr key={x.date} style={{ background: x.active ? undefined : '#FFFBFA' }}>
            <td style={td}><b style={{ fontWeight: 600 }}>{fmtDate(x.date)}</b> <span style={cap}>{x.weekday}</span></td>
            <td style={td}>{x.active ? <span style={{ color: '#047857', fontWeight: 600 }}>{x.staff_actions ? 'Staff + members' : 'Members only'}</span> : <span style={{ color: '#B91C1C' }}>No activity</span>}</td>
            <td style={td}>{x.checkins ? `${n(x.checkins)} · ${n(x.members_in)} ${x.members_in === 1 ? 'person' : 'people'}` : '—'}</td>
            <td style={td}>{x.staff_actions ? `${n(x.staff_actions)} · ${x.staff_people} ${x.staff_people === 1 ? 'person' : 'people'}` : '—'}</td>
            <td style={td}>{x.payments ? `${n(x.payments)} · ${inr(x.collected_paise)}` : '—'}</td>
            <td style={td}>{x.plans_sold || '—'}</td>
            <td style={td}>{x.members_added || '—'}</td>
            <td style={{ ...td, whiteSpace: 'normal', minWidth: 220 }}>{x.top_actions.map((a) => `${a.label} (${a.n})`).join(' · ') || '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>}
  </Drawer>, document.body);
}

// ---------- Workout plans (member app) ----------
function WorkoutStats() {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/workouts'), []);
  const w = q.data;
  if (!w) return <div style={{ ...panel, height: 120, display: 'grid', placeItems: 'center', marginBottom: 8 }}>{q.error ? <Alert tone="danger">{q.error.message}</Alert> : <Spinner />}</div>;
  const mix = (title, rows) => <Panel title={title}>{rows.length ? rows.map((r) => <div key={r.key} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '6px 0' }}>
    <span style={{ display: 'flex', justifyContent: 'space-between' }}><span>{r.label}</span><span style={cap}>{n(r.members)} · {pct(r.pct)}</span></span><ProgressBar value={r.pct} max={100} height={6} /></div>) : <span style={cap}>No plans yet.</span>}</Panel>;
  const lastFull = w.weeks.filter((x) => !x.partial).slice(-1)[0];
  return <>
    <div style={{ ...grid('210px'), marginBottom: 12 }}>
      <StatCard label="Members with a workout plan" value={n(w.members_with_plan)} hint={`${pct(w.adoption_pct_of_app_users)} of ${n(w.app_users)} app users · ${pct(w.adoption_pct_of_members)} of all members`} trend="flat" icon="dumbbell" variant="inverse" />
      <StatCard label="New plans, last 30 days" value={n(w.new_plans_30d)} hint="Members who made their first plan" trend="flat" icon="sparkles" />
      <StatCard label="Workouts done, last 30 days" value={n(w.workouts_done_30d)} hint={`${n(w.members_who_worked_out_30d)} members · ${w.avg_workouts_per_active_member_30d} each on average`} trend="flat" icon="flame" />
      <StatCard label="This week" value={`${pct(w.this_week.completion_pct)}`} hint={`${n(w.this_week.workouts_done)} of ${n(w.this_week.workouts_planned)} planned workouts done · ${n(w.this_week.members_who_worked_out)} members`} trend="flat" icon="calendar-check" />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, marginBottom: 12, alignItems: 'start' }}>
      <Panel title="Workouts done each week" action={<span style={cap}>{lastFull ? `last full week: ${n(lastFull.workouts_done)} by ${n(lastFull.members_who_worked_out)} members` : ''}</span>}>
        <BarChart height={160} data={w.weeks.map((x) => ({ label: x.label, value: x.workouts_done }))} format={(v) => `${v}`} showValues />
        <p style={{ ...cap, margin: '8px 0 0' }}>Completion = workouts done ÷ workouts planned that week. Last bar is this week so far.</p>
      </Panel>
      <Panel title="Workouts done each day" action={<span style={cap}>last 30 days</span>}>
        <BarChart height={160} data={w.daily.map((x, i) => ({ label: i % 5 === 0 || i === w.daily.length - 1 ? String(new Date(x.date + 'T00:00:00').getDate()) : '', value: x.workouts_done }))} format={(v) => `${v} workouts`} />
      </Panel>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))', gap: 16, marginBottom: 12, alignItems: 'start' }}>
      {mix('Goals members pick', w.goals)}{mix('Experience', w.levels)}{mix('Days a week', w.days_per_week)}{mix('Where they train', w.places)}
    </div>
    <div style={{ ...panel, padding: 0, overflow: 'hidden', marginBottom: 8 }}>
      <b style={{ display: 'block', padding: '14px 16px', font: '600 16px/1.2 var(--font-sans)' }}>By gym</b>
      <div className="table-wrap"><table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
        <thead style={{ background: 'var(--grey-50)' }}><tr>{['Gym', 'Members', 'On app', 'With a plan', '% of app users', 'Workouts done 30d', 'Worked out this week'].map((h, i) => <th key={h} style={{ padding: '10px 12px', textAlign: i ? 'right' : 'left', font: '600 12px/1.2 var(--font-sans)', color: 'var(--grey-600)', borderBottom: '1px solid var(--border-subtle)' }}>{h}</th>)}</tr></thead>
        <tbody>{w.gyms.map((g) => <tr key={g.gym_id}>{[<span key="n"><b style={{ fontWeight: 600 }}>{g.name}</b><span style={cap}> · {g.city || ''}</span></span>, n(g.members), n(g.app_users), n(g.members_with_plan), pct(g.adoption_pct_of_app_users), n(g.workouts_done_30d), n(g.worked_out_this_week)].map((v, i) => <td key={i} style={{ padding: '9px 12px', textAlign: i ? 'right' : 'left', borderBottom: '1px solid var(--border-subtle)', font: 'var(--type-body-s)' }}>{v}</td>)}</tr>)}</tbody>
      </table></div>
    </div>
    <p style={{ ...cap, margin: '0 0 8px' }}>{w.definition}{w.blocked_for_health ? ` ${w.blocked_for_health} member${w.blocked_for_health > 1 ? 's were' : ' was'} asked to check with a doctor first (health answers).` : ''}</p>
  </>;
}

export function ExecOverview() {
  const { api } = useAuth();
  const nav = useNavigate();
  const [rng, setRng] = useState('30d');
  const [metric, setMetric] = useState('gmv');
  const [tile, setTile] = useState(null);
  const q = useApi(() => api.get('/v1/internal/overview', { range: rng }), [rng]);
  const att = useApi(() => api.get('/v1/internal/attention'), []);
  useInterval(() => q.reload(true), 120000, !document.hidden);
  const d = q.data;
  if (!d) return <><Header title="Executive overview" sub="DUMBBEL.fit across every gym" rng={rng} setRng={setRng} />{q.error ? <Alert tone="danger">{q.error.message}</Alert> : <div style={{ padding: 80, display: 'grid', placeItems: 'center' }}><Spinner /></div>}</>;
  const s = d.series;
  const step = s.length > 60 ? 7 : 1;
  const labels = s.filter((_, i) => i % step === 0).map((x) => fmtDate(x.date).split(' ').slice(0, 2).join(' '));
  const agg = (k) => { const out = []; for (let i = 0; i < s.length; i += step) out.push(s.slice(i, i + step).reduce((a, x) => a + x[k], 0)); return out; };
  const series = { gmv: [{ name: 'GMV (₹)', data: agg('gmv_paise').map((v) => Math.round(v / 100)) }], checkins: [{ name: 'Check-ins', data: agg('checkins') }], members: [{ name: 'New members', data: agg('new_members') }], gyms: [{ name: 'New gyms', data: agg('new_gyms') }] }[metric];
  const a = att.data;
  const M = d.money; const C = d.checkins; const Mem = d.members; const U = d.users; const G = d.gyms; const Ms = d.memberships;
  return <div data-screen-label="Console / Overview">
    <Header title="Executive overview" sub={`DUMBBEL.fit across every live gym · ${fmtDate(d.from)} – ${fmtDate(d.to)}`} rng={rng} setRng={setRng} />
    {d.test_gyms_excluded ? <p style={{ ...cap, margin: '-12px 0 16px', display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="flask-conical" size={13} />{d.test_gyms_excluded} test gym{d.test_gyms_excluded > 1 ? 's are' : ' is'} left out of these numbers · <button type="button" onClick={() => nav('/console/gyms?test=test')} style={{ border: 0, background: 'none', padding: 0, font: 'inherit', color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}>see test gyms</button></p> : null}
    {a && (a.pending_approvals.length || a.upi_backlog.length) ? <div style={{ ...grid('220px', 10), marginBottom: 16 }}>
      {a.pending_approvals.length ? <Alert tone="warning" title={`${a.pending_approvals.length} gym${a.pending_approvals.length > 1 ? 's' : ''} waiting for approval`} action={<Button size="sm" variant="secondary" onClick={() => nav('/console/approvals')}>Review</Button>}>Oldest registered {fmtDate(a.pending_approvals[0].created_at)}.</Alert> : null}
      {a.upi_backlog.length ? <Alert tone="info" title={`${a.upi_backlog.reduce((x, r) => x + r.n, 0)} UPI payments unverified`}>Top: {a.upi_backlog[0].name} ({a.upi_backlog[0].n}).</Alert> : null}
    </div> : null}
    <GymUsage />
    <GymUsageTable />
    <Section title="Workout plans in the member app" sub="How many members make a plan, how often they finish their workouts, what they choose, and which gyms use it most." />
    <WorkoutStats />
    <Section title="How gyms are doing" sub="Which gyms are getting worse and where they are heading, and what DUMBBEL brought in for them." />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,480px),1fr))', gap: 16, marginBottom: 8, alignItems: 'start' }}>
      <HealthSummary />
      <ValueDelivered rng={rng} />
    </div>
    <Section title="Needs attention" sub="Calls to make today, renewals coming up and money that is slipping away." />
    <HeadlineStrip />
    <Section title="Money" sub="What gyms collected through DUMBBEL and what members still owe. Imported history is left out." />
    <div style={{ ...grid('210px'), marginBottom: 8 }}>
      <StatCard label="Money collected" value={inr(M.gmv_paise)} delta={dlt(M.change_pct)} trend={trend(M.change_pct)} hint={`${n(M.payments)} payments · avg ${inr(M.avg_ticket_paise)}`} icon="indian-rupee" variant="inverse" onClick={() => setTile('gmv')} />
      <StatCard label="Still owed by members" value={inr(M.dues_outstanding_paise)} trend="flat" hint="Across all gyms, all members" icon="wallet" onClick={() => setTile('dues')} />
      <StatCard label="Renewal rate" value={pct(Ms.renewal_rate_pct)} hint={`${n(Ms.renewed)} of ${n(Ms.ended)} ended renewed · ${n(Ms.expiring_7d)} expiring in 7d`} trend="flat" icon="refresh-cw" onClick={() => setTile('renewal')} />
      <StatCard label="Memberships sold" value={n(Ms.sold)} delta={Ms.sold_prev ? dlt(Math.round(((Ms.sold - Ms.sold_prev) / Ms.sold_prev) * 1000) / 10) : undefined} trend={Ms.sold >= Ms.sold_prev ? 'up' : 'down'} hint={`${n(Mem.imported)} members imported`} icon="layers" onClick={() => setTile('sold')} />
    </div>
    <Section title="People & visits" sub="How many gyms and members are live, and how often members walk in." />
    <div style={{ ...grid('210px'), marginBottom: 8 }}>
      <StatCard label="Live gyms" value={n(G.by_status.active || 0)} delta={G.new ? `+${G.new} new` : undefined} trend={G.new ? 'up' : 'flat'} hint={`${n(G.total)} registered · ${n(G.businesses)} businesses · ${n(G.cities)} cities`} icon="dumbbell" onClick={() => nav('/console/gyms')} />
      <StatCard label="Active members" value={n(Mem.active)} delta={Mem.new ? `+${n(Mem.new)} new` : undefined} trend={Mem.new ? 'up' : 'flat'} hint={`${n(Mem.total)} total · ${pct(Mem.app_adoption_pct)} on app`} icon="users" onClick={() => setTile('active')} />
      <StatCard label="Check-ins" value={n(C.total)} delta={dlt(C.change_pct)} trend={trend(C.change_pct)} hint={`${n(C.today)} today · ${C.per_day}/day`} icon="scan-line" onClick={() => setTile('checkins')} />
      <StatCard label="App users" value={n(U.mau)} hint={`MAU · ${n(U.dau)} DAU · ${n(U.staff)} active staff`} trend="flat" icon="smartphone" onClick={() => setTile('app')} />
      <StatCard label="Came in on an expired plan" value={n(C.plan_denied_members)} hint={`${n(C.plan_denied_attempts)} refused check-ins · ${n(C.plan_denied_today)} people today`} trend="flat" icon="user-x" onClick={() => setTile('expired')} />
    </div>
    <Section title="Trend" sub="Pick a number to see how it moved day by day." />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,520px),1fr))', gap: 16, marginBottom: 16 }}>
      <Panel title="Growth" action={<SegmentedControl size="sm" value={metric} onChange={setMetric} options={[{ value: 'gmv', label: 'GMV' }, { value: 'checkins', label: 'Check-ins' }, { value: 'members', label: 'Members' }, { value: 'gyms', label: 'Gyms' }]} />}>
        <LineChart height={240} labels={labels} series={series} />
      </Panel>
      <AiSummary rng={rng} />
    </div>
    <details className="exec-more" style={{ marginBottom: 16 }}>
      <summary style={{ cursor: 'pointer', font: 'var(--type-h4)', padding: '10px 0', listStyle: 'none', display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="chevron-down" size={18} />More detail — payment methods, check-in methods, busiest hours, funnel, UPI, engagement</summary>
    <div style={{ ...grid('300px', 16), marginBottom: 16 }}>
      <Panel title="Revenue by method"><Bars data={Object.entries(M.by_method).map(([k, v]) => ({ label: k.toUpperCase(), value: v, display: inr(v) }))} /><p style={{ ...cap, margin: '12px 0 0' }}>Excludes {inr(M.imported_history_paise)} of imported history · {n(M.voided)} voided in period</p></Panel>
      <Panel title="Check-ins by method"><Bars data={[['self', 'Member scanned gym QR'], ['qr', 'Staff scanned member QR'], ['manual', 'Manual at desk']].map(([k, l]) => ({ label: l, value: C.by_method[k] || 0, color: k === 'self' ? 'var(--ember-500)' : undefined }))} /><p style={{ ...cap, margin: '12px 0 0' }}>{pct(C.self_share_pct)} self check-in · {n(C.denied)} denied attempts · {n(C.unique_members)} unique members</p></Panel>
      <Panel title="Busiest hours (IST)"><BarChart height={150} data={d.by_hour.map((v, i) => ({ label: i % 3 === 0 ? `${(i % 12) || 12}${i < 12 ? 'a' : 'p'}` : '', value: v }))} highlightIndex={d.by_hour.indexOf(Math.max(...d.by_hour))} /></Panel>
    </div>
    <div style={{ ...grid('300px', 16), marginBottom: 16 }}>
      <Panel title="Funnel"><Funnel steps={[{ label: 'Gyms registered', value: d.funnel.gyms_registered }, { label: 'Uploaded documents', value: d.funnel.gyms_with_documents }, { label: 'Approved', value: d.funnel.gyms_approved }, { label: 'Added members', value: d.funnel.gyms_with_members }, { label: 'Active (check-ins)', value: d.funnel.gyms_with_checkins_period }]} />
        <div style={{ height: 14 }} /><Funnel steps={[{ label: 'Members', value: d.funnel.members_total }, { label: 'On the app', value: d.funnel.members_on_app }, { label: 'Checked in (period)', value: d.funnel.members_checked_in_period }]} /></Panel>
      <Panel title="UPI payments">
        <div style={grid('120px', 10)}>{[['Verified', d.upi.by_status.verified], ['Rejected', d.upi.by_status.rejected], ['Waiting now', d.upi.waiting_now], ['Median verify', d.upi.median_verify_min !== null ? `${d.upi.median_verify_min} min` : '—']].map(([k, v]) => <div key={k} style={{ background: 'var(--grey-50)', borderRadius: 14, padding: 12 }}><div style={cap}>{k}</div><div style={{ font: '600 20px/1.2 var(--font-display)' }}>{v ?? 0}</div></div>)}</div>
        <p style={{ ...cap, margin: '12px 0 0' }}>{inr(d.upi.verified_paise)} verified via app UPI · {n(d.upi.gyms_with_upi)} gyms accept UPI · {n(d.upi.business_upi_ids)} business UPI IDs</p></Panel>
      <Panel title="Member engagement">
        <Bars data={[{ label: 'Badges earned', value: d.engagement.badges_earned }, { label: 'Food logs (period)', value: d.engagement.food_logs }, { label: 'Members logging food', value: d.engagement.food_loggers }, { label: 'Fitness profiles', value: d.engagement.fitness_profiles }]} />
        <p style={{ ...cap, margin: '12px 0 0' }}>{pct(d.engagement.on_leaderboard_pct)} of app users visible on leaderboards · {n(U.new)} new app users in period</p></Panel>
    </div>
    </details>
    <Section title="Gyms" sub="Click a gym to see everything about it — summary and every record." />
    <TopGyms rng={rng} />
    {tile ? <TileBreakdown tile={tile} rng={rng} onClose={() => setTile(null)} /> : null}
    <p style={{ ...cap, marginTop: 16 }}>Click any number to see it gym by gym · updated {fmtDateTime(d.generated_at)} · refreshes every 2 minutes · GMV excludes imported history and voided payments.</p>
  </div>;
}

function TopGyms({ rng }) {
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get('/v1/internal/analytics/gyms', { range: rng, sort: 'gmv', limit: 8 }), [rng]);
  return <Panel title="Top gyms" action={<Button size="sm" variant="ghost" onClick={() => nav('/console/gyms')}>All gyms</Button>}>
    {!q.data ? <Spinner /> : <GymTable rows={items(q.data)} onOpen={(r) => nav(`/console/gyms/${r.id}/analytics`)} compact />}
  </Panel>;
}

function GymTable({ rows, onOpen, compact }) {
  return <DataTable rows={rows} onRowClick={onOpen} columns={[
    { key: 'name', label: 'Gym', render: (r) => <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar name={r.name} size={30} square /><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 500 }}>{r.name}</b><span style={cap}>{[r.area, r.city].filter(Boolean).join(', ') || '—'}{r.code_prefix ? ` · ${r.code_prefix}` : ''}</span></span></span> },
    { key: 'status', label: 'Status', render: (r) => <Badge size="sm" dot tone={{ active: 'success', pending: 'warning', suspended: 'danger', rejected: 'neutral' }[r.status]}>{r.status}</Badge> },
    { key: 'members', label: 'Members', align: 'right', render: (r) => <span>{n(r.members)}<span style={cap}> · {n(r.active_members)} active</span></span> },
    ...(compact ? [] : [{ key: 'adopt', label: 'On app', align: 'right', render: (r) => pct(r.app_adoption_pct) }]),
    { key: 'checkins', label: 'Check-ins', align: 'right', render: (r) => <span>{n(r.checkins)}{r.checkins_change_pct !== null ? <span style={{ ...cap, color: r.checkins_change_pct >= 0 ? 'var(--green-700)' : 'var(--red-600)' }}> {dlt(r.checkins_change_pct)}</span> : null}</span> },
    { key: 'gmv', label: 'GMV', align: 'right', render: (r) => <span><b style={{ fontWeight: 600 }}>{inr(r.gmv)}</b>{r.gmv_change_pct !== null ? <span style={{ ...cap, color: r.gmv_change_pct >= 0 ? 'var(--green-700)' : 'var(--red-600)' }}> {dlt(r.gmv_change_pct)}</span> : null}</span> },
    { key: 'health', label: 'Health', render: (r) => <span title={(r.flags || []).join(' · ')} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Badge size="sm" tone={healthTone(r.health)}>{r.health}</Badge>{!compact && r.flags?.[0] ? <span style={{ ...cap, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.flags[0]}</span> : null}</span> },
    ...(compact ? [] : [{ key: 'last', label: 'Last check-in', muted: true, render: (r) => (r.last_checkin_at ? fmtDate(r.last_checkin_at) : '—') }]),
  ]} />;
}

// ---------- Test gym flag ----------
// Marking a gym as "test" only hides it from platform numbers. Nothing about the gym changes and it keeps working.
export function TestGymToggle({ gym, onDone, size = 'sm', variant = 'outline' }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const mark = !gym.is_test;
  const go = async () => {
    setBusy(true);
    try {
      await api.post(`/v1/internal/gyms/${gym.id}/test`, { is_test: mark });
      notify({ title: mark ? 'Marked as a test gym' : 'Counted as a live gym again', message: gym.name });
      setAsk(false); onDone?.();
    } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  return <>
    <Button size={size} variant={variant} icon={mark ? 'flask-conical' : 'badge-check'} onClick={(e) => { e?.stopPropagation?.(); setAsk(true); }}>{mark ? 'Mark as test gym' : 'Not a test gym'}</Button>
    {ask ? createPortal(<div onClick={(e) => e.stopPropagation()} style={{ whiteSpace: 'normal', textAlign: 'left' }}><ConfirmDialog title={mark ? `Mark ${gym.name} as a test gym?` : `Count ${gym.name} as a live gym again?`}
      message={mark ? 'It is left out of every number in this console (overview, insights, gym totals). Its members, payments and everything else stay exactly as they are, and the gym keeps working. Nothing is deleted. You can undo this any time.' : 'Its members, check-ins and money are counted in the console’s numbers again.'}
      confirmLabel={mark ? 'Mark as test gym' : 'Count as live'} loading={busy} onCancel={() => setAsk(false)} onConfirm={go} /></div>, document.body) : null}
  </>;
}

// ---------- Staff from the console ----------
// Same as the owner's Staff → Add. The person logs in to the Admin app with this number and is linked automatically.
const STAFF_ROLES = [
  ['manager', 'Manager', 'Everything except staff and gym settings'],
  ['receptionist', 'Receptionist', 'Members, plans, payments, check-ins'],
  ['trainer', 'Trainer', 'Sees members and check-ins'],
  ['staff', 'Staff', 'Check-ins only'],
];
function AddStaffModal({ gym, onClose, onDone }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [f, setF] = useState({ name: '', phone: '', role: 'receptionist', pay: true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const digits = f.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  const ok = f.name.trim() && /^[6-9]\d{9}$/.test(digits);
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      await api.post(`/v1/internal/gyms/${gym.id}/staff`, { name: f.name.trim(), phone: `+91${digits}`, staff_role: f.role, can_record_payments: f.role === 'manager' || f.pay });
      notify({ title: 'Staff added', message: `${f.name.trim()} can now log in to the Admin app with +91 ${digits}` });
      onDone();
    } catch (e) { setErr(e.code === 'ALREADY_STAFF' ? e.message || 'This person is already staff at this gym.' : e.message); } finally { setBusy(false); }
  };
  return createPortal(<Modal open onClose={onClose} title={`Add staff to ${gym.name}`} width={480}
    footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!ok} onClick={save}>Add staff</Button></div>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Input label="Name" value={f.name} onChange={(v) => setF((x) => ({ ...x, name: v }))} placeholder="Full name" autoFocus />
      <Input label="Mobile number" value={f.phone} onChange={(v) => setF((x) => ({ ...x, phone: v }))} inputMode="tel" placeholder="98765 43210" hint="They log in to the Admin app with this number. No SMS is sent." />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ font: '500 13px/1.3 var(--font-sans)' }}>Role</span>
        {STAFF_ROLES.map(([k, l, d]) => <button key={k} type="button" onClick={() => setF((x) => ({ ...x, role: k }))} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, border: f.role === k ? '2px solid var(--grey-900)' : '1px solid var(--border-default)', background: '#fff', cursor: 'pointer', textAlign: 'left' }}>
          <span style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid var(--grey-900)', display: 'grid', placeItems: 'center', flex: 'none' }}>{f.role === k ? <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--grey-900)' }} /> : null}</span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 600 }}>{l}</b><span style={cap}>{d}</span></span>
        </button>)}
      </div>
      {f.role !== 'manager' ? <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, cursor: 'pointer' }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 500 }}>Can take payments</b><span style={cap}>Record cash / UPI payments and renewals</span></span>
        <Switch checked={f.pay} onChange={(v) => setF((x) => ({ ...x, pay: typeof v === 'boolean' ? v : !x.pay }))} />
      </label> : null}
      {err ? <Alert tone="danger">{err}</Alert> : null}
    </div>
  </Modal>, document.body);
}

function StaffPanel({ gym, staff, onChanged, onSeeAll }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [adding, setAdding] = useState(false);
  const [rm, setRm] = useState(null);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/v1/internal/gyms/${gym.id}/staff/${rm.id}`); notify({ title: 'Staff removed', message: `${rm.name || rm.phone} is signed out of the Admin app` }); setRm(null); onChanged(); }
    catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  const label = (x) => (x.role === 'owner' ? 'Owner' : (STAFF_ROLES.find(([k]) => k === x.staff_role) || [0, x.staff_role || 'Staff'])[1]);
  return <Panel title="Staff" action={<span style={{ display: 'flex', gap: 6 }}><Button size="sm" icon="user-plus" onClick={() => setAdding(true)}>Add staff</Button><Button size="sm" variant="ghost" onClick={onSeeAll}>See all</Button></span>}>
    {staff.map((x, i) => <div key={x.id || i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: i ? '1px solid var(--border-subtle)' : 'none', opacity: x.status === 'deactivated' ? 0.5 : 1 }}>
      <Avatar name={x.name || '—'} size={28} />
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}><b style={{ fontWeight: 500 }}>{x.name || x.phone}</b><span style={cap}>{label(x)} · {x.status === 'invited' ? 'not logged in yet' : x.status === 'deactivated' ? 'removed' : 'active'} · {x.phone}</span></span>
      <span style={cap}>{x.last_login_at ? fmtDate(x.last_login_at) : 'never'}</span>
      {x.role !== 'owner' && x.status !== 'deactivated' && x.id ? <Button size="sm" variant="ghost" onClick={() => setRm(x)}>Remove</Button> : null}
    </div>)}
    {adding ? <AddStaffModal gym={gym} onClose={() => setAdding(false)} onDone={() => { setAdding(false); onChanged(); }} /> : null}
    {rm ? createPortal(<ConfirmDialog tone="danger" title={`Remove ${rm.name || rm.phone} from ${gym.name}?`} message="They lose access to this gym in the Admin app and are signed out. You can add them again any time." confirmLabel="Remove" loading={busy} onCancel={() => setRm(null)} onConfirm={remove} />, document.body) : null}
  </Panel>;
}

// ---------- Demo data (test gyms only) ----------
// Fills a test gym with realistic members, plans, payments and check-ins so every screen can be tried.
// Demo phone numbers start with +91 5 (never a real person) and WhatsApp is off for them. Remove wipes only demo rows.
function DemoDataCard({ gym, onDone }) {
  const { api } = useAuth();
  const notify = useNotify();
  const q = useApi(() => api.get(`/v1/internal/gyms/${gym.id}/demo-data`), [gym.id]);
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);
  const d = q.data;
  const has = (d?.members || 0) > 0;
  const go = async () => {
    setBusy(true);
    try {
      const r = ask === 'add' ? await api.post(`/v1/internal/gyms/${gym.id}/demo-data`, { members: 80 }) : await api.del(`/v1/internal/gyms/${gym.id}/demo-data`);
      notify(ask === 'add' ? { title: 'Demo data added', message: `${n(r.members)} members · ${n(r.payments)} payments · ${n(r.checkins)} check-ins` } : { title: 'Demo data removed', message: `${n(r.removed_members)} demo members and everything linked to them` });
      setAsk(null); q.reload(true); onDone?.();
    } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  return <div style={{ ...panel, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
    <span style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--amber-50, #FFFBEB)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="flask-conical" size={18} /></span>
    <span style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <b style={{ font: '600 15px/1.3 var(--font-sans)' }}>Demo data</b>
      <span style={cap}>{!d ? 'Checking…' : has ? `${n(d.members)} demo members · ${n(d.memberships)} memberships · ${n(d.payments)} payments · ${n(d.checkins)} check-ins` : 'Fill this test gym with realistic members, plans, payments, dues, freezes and 10 weeks of check-ins to try every screen. Phone numbers start with +91 5 and WhatsApp is off for them, so nothing is sent.'}</span>
    </span>
    {d ? has ? <Button size="sm" variant="outline" icon="trash-2" onClick={() => setAsk('remove')}>Remove demo data</Button> : <Button size="sm" icon="sparkles" onClick={() => setAsk('add')}>Add demo data</Button> : null}
    {ask ? createPortal(<ConfirmDialog tone={ask === 'remove' ? 'danger' : undefined}
      title={ask === 'add' ? `Add demo data to ${gym.name}?` : `Remove demo data from ${gym.name}?`}
      message={ask === 'add' ? 'Adds 80 demo members with memberships, payments with receipts, dues, freezes, notes, personal training and check-ins. Takes up to a minute. Real members are not touched. You can remove it all later.' : 'Deletes every demo member (+91 5 numbers) and their memberships, payments, check-ins, notes and app data. Real members and their data stay exactly as they are.'}
      confirmLabel={ask === 'add' ? 'Add demo data' : 'Remove demo data'} loading={busy} onCancel={() => setAsk(null)} onConfirm={go} />, document.body) : null}
  </div>;
}

const TestBadge = () => <Badge size="sm" tone="warning">Test</Badge>;
const waTone = { connected: 'success', error: 'danger', disconnected: 'neutral', not_set_up: 'neutral' };
const waLabel = { connected: 'Connected', error: 'Needs relink', disconnected: 'Off', not_set_up: 'Not set up' };
const Two = ({ a, b }) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'inherit' }}><span>{a}</span>{b ? <span style={cap}>{b}</span> : null}</span>;

// ---------- All gyms ----------
export function ExecGyms() {
  const { api } = useAuth();
  const nav = useNavigate();
  const sp = new URLSearchParams(window.location.search);
  const [rng, setRng] = useState('30d');
  const [sort, setSort] = useState(sp.get('sort') || 'members');
  const [status, setStatus] = useState('');
  const [test, setTest] = useState(sp.get('test') || 'live');
  const [qs, setQs] = useState('');
  const dq = useDebounced(qs, 300);
  const [cursor, setCursor] = useState(null);
  const q = useApi(() => api.get('/v1/internal/analytics/gyms', { range: rng, sort, status: status || undefined, test, q: dq || undefined, limit: 100, cursor: cursor || undefined }), [rng, sort, status, test, dq, cursor]);
  const t = q.data?.totals;
  const tc = q.data?.test_counts || {};
  const rows = items(q.data);
  const days = { '7d': 7, '30d': 30, '90d': 90, '365d': 365 }[rng];
  return <div data-screen-label="Console / Gyms">
    <Header title="Gyms" sub="Every gym with its people and money. Test gyms are kept apart and never counted in the numbers." rng={rng} setRng={(v) => { setRng(v); setCursor(null); }} actions={<Button variant="outline" size="sm" icon="download" onClick={() => api.download('/v1/internal/analytics/gyms.csv', { range: rng }, `dumbbel-gyms-${rng}.csv`)}>Export CSV</Button>} />
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
      <SegmentedControl value={test} onChange={(v) => { setTest(v); setCursor(null); }} options={[{ value: 'live', label: `Live gyms${tc.live !== undefined ? ` (${tc.live})` : ''}` }, { value: 'test', label: `Test gyms${tc.test !== undefined ? ` (${tc.test})` : ''}` }, { value: 'all', label: 'All' }]} />
    </div>
    {test === 'test' ? <Alert tone="info" title="Test gyms" style={{ marginBottom: 16 }}>These gyms are left out of every number in the console. Nothing about them is changed or deleted, and they keep working. Use “Not a test gym” to count one again.</Alert> : null}
    {t ? <>
      <h3 style={{ ...cap, textTransform: 'uppercase', letterSpacing: 'var(--tracking-overline)', margin: '0 0 8px' }}>{test === 'live' ? 'Total across live gyms' : test === 'test' ? 'Total across test gyms' : 'Total across all gyms'}{dq || status ? ' (filtered)' : ''}</h3>
      <div style={{ ...grid('170px'), marginBottom: 16 }}>
        <StatCard size="sm" label="Gyms" value={n(t.gyms)} hint={`${n(t.live_gyms)} approved · ${n(t.pending_gyms)} pending`} trend="flat" icon="building-2" />
        <StatCard size="sm" label="Members" value={n(t.members)} hint={`${n(t.active_members)} with an active plan`} trend="flat" icon="users" />
        <StatCard size="sm" label="People on the app" value={n(t.people_on_app)} hint={`of ${n(t.people)} people (each counted once)`} trend="flat" icon="smartphone" />
        <StatCard size="sm" label="Staff" value={n(t.staff)} hint="owners, managers, trainers…" trend="flat" icon="shield" />
        <StatCard size="sm" label="Collected today" value={inr(t.collected_today)} trend="flat" icon="indian-rupee" variant="inverse" />
        <StatCard size="sm" label="Collected this month" value={inr(t.collected_month)} trend="flat" icon="calendar" />
        <StatCard size="sm" label="Collected all time" value={inr(t.collected_all)} trend="flat" icon="wallet" />
        <StatCard size="sm" label="Pending dues" value={inr(t.dues_paise)} trend="flat" icon="clock" />
        <StatCard size="sm" label="Check-ins today" value={n(t.checkins_today)} hint={`${n(t.checkins)} in the last ${days} days`} trend="flat" icon="scan-line" />
        <StatCard size="sm" label="WhatsApp connected" value={`${n(t.whatsapp_connected)} / ${n(t.gyms)}`} trend="flat" icon="message-circle" />
      </div>
    </> : null}
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
      <SearchInput value={qs} onChange={(v) => { setQs(v); setCursor(null); }} placeholder="Gym, city, code or owner phone" style={{ width: 300, maxWidth: '100%' }} />
      <SegmentedControl size="sm" value={status} onChange={(v) => { setStatus(v); setCursor(null); }} options={[{ value: '', label: 'Any status' }, { value: 'active', label: 'Approved' }, { value: 'pending', label: 'Pending' }, { value: 'suspended', label: 'Suspended' }, { value: 'rejected', label: 'Rejected' }]} />
      <SegmentedControl size="sm" value={sort} onChange={(v) => { setSort(v); setCursor(null); }} options={[{ value: 'members', label: 'Members' }, { value: 'gmv', label: 'Revenue' }, { value: 'checkins', label: 'Check-ins' }, { value: 'health', label: 'Health ↑' }, { value: 'newest', label: 'Newest' }, { value: 'name', label: 'A–Z' }]} />
    </div>
    {q.error ? <Alert tone="danger">{q.error.message}</Alert> : !q.data ? <Spinner /> : !rows.length ? <EmptyState icon="dumbbell" title={test === 'test' ? 'No test gyms' : 'No gyms match'} description={test === 'test' ? 'Mark a gym as a test gym from its row in Live gyms or from its page.' : undefined} /> :
      <section style={{ ...panel, padding: 0, overflowX: 'auto' }}><DataTable rows={rows} onRowClick={(r) => nav(`/console/gyms/${r.id}/analytics`)} columns={[
        { key: 'name', label: 'Gym', render: (r) => <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 200 }}><Avatar name={r.name} size={30} square /><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 500, display: 'flex', gap: 6, alignItems: 'center' }}>{r.name}{r.is_test ? <TestBadge /> : null}</b><span style={cap}>{[r.area, r.city].filter(Boolean).join(', ') || '—'}{r.code_prefix ? ` · ${r.code_prefix}` : ''}</span></span></span> },
        { key: 'owner', label: 'Owner', render: (r) => <Two a={r.owner_name || '—'} b={r.owner_phone} /> },
        { key: 'status', label: 'Status', render: (r) => <Badge size="sm" dot tone={{ active: 'success', pending: 'warning', suspended: 'danger', rejected: 'neutral' }[r.status]}>{r.status === 'active' ? 'approved' : r.status}</Badge> },
        { key: 'members', label: 'Members', align: 'right', render: (r) => <Two a={<b style={{ fontWeight: 600 }}>{n(r.members)}</b>} b={`${n(r.active_members)} active · ${n(r.on_app)} on app`} /> },
        { key: 'staff', label: 'Staff', align: 'right', render: (r) => n(r.staff) },
        { key: 'checkins', label: 'Check-ins', align: 'right', render: (r) => <Two a={`${n(r.checkins_today)} today`} b={`${n(r.checkins)} in ${days}d`} /> },
        { key: 'today', label: 'Today', align: 'right', render: (r) => inr(r.collected_today) },
        { key: 'month', label: 'This month', align: 'right', render: (r) => <b style={{ fontWeight: 600 }}>{inr(r.collected_month)}</b> },
        { key: 'all', label: 'All time', align: 'right', render: (r) => <Two a={inr(r.collected_all)} b={r.imported_all ? `${inr(r.imported_all)} imported` : undefined} /> },
        { key: 'dues', label: 'Dues', align: 'right', render: (r) => (r.dues_paise ? <span style={{ color: 'var(--amber-700)', fontWeight: 500 }}>{inr(r.dues_paise)}</span> : '—') },
        { key: 'wa', label: 'WhatsApp', render: (r) => <Badge size="sm" dot tone={waTone[r.whatsapp] || 'neutral'}>{waLabel[r.whatsapp] || r.whatsapp}</Badge> },
        { key: 'health', label: 'Health', render: (r) => <span title={(r.flags || []).join(' · ')}><Badge size="sm" tone={healthTone(r.health)}>{r.health}</Badge></span> },
        { key: 'x', label: '', align: 'right', render: (r) => <span onClick={(e) => e.stopPropagation()}><TestGymToggle gym={r} variant="ghost" onDone={() => q.reload(true)} /></span> },
      ]} /></section>}
    {q.data?.next_cursor ? <div style={{ marginTop: 12 }}><Button variant="secondary" onClick={() => setCursor(q.data.next_cursor)}>Next page</Button></div> : null}
    <p style={{ ...cap, marginTop: 12 }}>Members = active member records (archived left out). People are counted once even if they belong to several gyms. Money is everything recorded and not voided, including imported history (shown under All time). Dues = plan price minus what was paid, on memberships that aren’t cancelled.</p>
  </div>;
}

// ---------- Gym deep-dive: summary + every record the gym has ----------
const rupees = (p) => (p === null || p === undefined ? '—' : `₹${(Number(p) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
const COL_LABEL = {
  code: 'Code', name: 'Name', phone: 'Phone', status: 'Status', plan: 'Plan', start_date: 'Starts', end_date: 'Ends', plan_state: 'Plan state',
  price_paise: 'Price', due_paise: 'Due', paid_all_paise: 'Paid (all time)', paid_paise: 'Paid', visits: 'Visits', last_checkin_at: 'Last visit',
  pt: 'PT', trainer: 'Trainer', pt_fee_paise: 'PT fee', on_app: 'On app', source: 'Added by', joined_on: 'Joined', state: 'State',
  discount_paise: 'Discount', cancel_reason: 'Cancel reason', created_at: 'Created', paid_at: 'Paid on', receipt_no: 'Receipt',
  amount_paise: 'Amount', method: 'Method', reference: 'Reference / UTR', recorded_by: 'Recorded by', void_reason: 'Void reason', note: 'Note',
  at: 'Time', result: 'Result', plan_end_date: 'Plan ended', staff: 'Staff', created_via: 'Started by', purpose: 'For', vpa: 'UPI ID', utr: 'UTR',
  claimed_at: 'Member paid', decided_at: 'Verified / rejected', reject_reason: 'Reject reason', event: 'Message', attempts: 'Tries', sent_at: 'Sent',
  delivered_at: 'Delivered', error: 'Error', trigger: 'Trigger', body: 'Text', duration_days: 'Days', offer_price_paise: 'Offer price',
  joining_fee_paise: 'Joining fee', active: 'Active', sold: 'Sold', role: 'Role', staff_role: 'Job', can_record_payments: 'Can take payments',
  joined_at: 'Joined', last_login_at: 'Last login', actor: 'By', action: 'Action', entity_type: 'On', summary: 'What happened',
};
const TONE = { success: 'success', active: 'success', recorded: 'success', verified: 'success', sent: 'success', delivered: 'success', read: 'success',
  expired: 'danger', rejected: 'danger', failed: 'danger', voided: 'danger', cancelled: 'neutral', archived: 'neutral', deactivated: 'neutral',
  pending: 'warning', claimed: 'warning', queued: 'warning', frozen: 'warning', invited: 'warning', duplicate: 'neutral' };
const BADGE_COLS = new Set(['status', 'plan_state', 'state', 'result']);
function cell(k, v) {
  if (v === null || v === undefined || v === '') return <span style={cap}>—</span>;
  if (k.endsWith('_paise')) return <span style={{ whiteSpace: 'nowrap', ...(k === 'due_paise' && v > 0 ? { color: 'var(--amber-700)', fontWeight: 600 } : {}) }}>{rupees(v)}</span>;
  if (BADGE_COLS.has(k)) return <Badge size="sm" dot tone={TONE[v] || 'neutral'}>{String(v).replace(/_/g, ' ')}</Badge>;
  if (typeof v === 'boolean' || ['pt', 'on_app', 'active', 'can_record_payments'].includes(k)) return v ? 'Yes' : <span style={cap}>No</span>;
  if (/_at$|^at$/.test(k)) return <span style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(v)}</span>;
  if (/date$|_on$/.test(k) || k === 'start_date' || k === 'end_date') return <span style={{ whiteSpace: 'nowrap' }}>{fmtDate(v)}</span>;
  if (k === 'phone') return <a href={`tel:${v}`} onClick={(e) => e.stopPropagation()} style={{ color: 'inherit', whiteSpace: 'nowrap' }}>{v}</a>;
  if (k === 'body' || k === 'summary' || k === 'error') return <span title={v} style={{ display: 'inline-block', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'bottom' }}>{v}</span>;
  return String(v).replace(/_/g, ' ');
}

const RAW_TABS = [
  { id: 'summary', label: 'Summary', icon: 'layout-dashboard' },
  { id: 'members', label: 'Members', hint: 'Every member with their latest plan, what they paid, what is due and how often they came.' },
  { id: 'memberships', label: 'Plans sold', hint: 'Every membership ever started at this gym, newest first, including cancelled ones.' },
  { id: 'payments', label: 'Payments', hint: 'Every payment recorded, newest first. Voided ones are shown and marked.' },
  { id: 'checkins', label: 'Check-ins', hint: 'Every check-in attempt, including the ones that were refused (expired plan, frozen, not a member…).' },
  { id: 'upi', label: 'UPI requests', hint: 'Payment requests sent through DUMBBEL: verified ones turned into a payment.' },
  { id: 'whatsapp', label: 'WhatsApp', hint: 'Every WhatsApp message the gym sent or tried to send, with its status.' },
  { id: 'plans', label: 'Price list', hint: 'The plans this gym sells and how many of each were sold.' },
  { id: 'staff', label: 'Staff', hint: 'Owner and staff with their role and last login.' },
  { id: 'activity', label: 'Activity log', hint: 'Every change anyone made at this gym, newest first.' },
];

function RawRecords({ gymId, kind, hint }) {
  const { api } = useAuth();
  const [qs, setQs] = useState('');
  const dq = useDebounced(qs, 300);
  const [pages, setPages] = useState(1);
  const q = useApi(() => api.get(`/v1/internal/gyms/${gymId}/raw/${kind}`, { q: dq || undefined, limit: 100 * pages }), [gymId, kind, dq, pages]);
  const d = q.data;
  const cols = d?.columns || [];
  return <Panel title={null}>
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <SearchInput value={qs} onChange={(v) => { setQs(v); setPages(1); }} placeholder="Search name, phone…" style={{ width: 260, maxWidth: '100%' }} />
        <span style={cap}>{d ? `${n(d.total)} record${d.total === 1 ? '' : 's'}${dq ? ' match' : ''}` : 'Loading…'}</span>
      </div>
      <Button size="sm" variant="outline" icon="download" onClick={() => api.download(`/v1/internal/gyms/${gymId}/raw-csv/${kind}`, { q: dq || undefined }, `gym-${kind}.csv`)}>Download CSV</Button>
    </div>
    {hint ? <p style={{ ...cap, margin: '0 0 12px' }}>{hint}</p> : null}
    {q.error ? <Alert tone="danger">{q.error.message}</Alert> : !d ? <div style={{ padding: 40, display: 'grid', placeItems: 'center' }}><Spinner /></div> : !d.items.length ? <EmptyState icon="inbox" title={dq ? 'Nothing matches' : 'Nothing here yet'} /> :
      <div style={{ overflowX: 'auto', margin: '0 -20px', padding: '0 20px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', font: 'var(--type-body-s)', minWidth: Math.max(640, cols.length * 110) }}>
          <thead><tr>{cols.map((c) => <th key={c} style={{ textAlign: c.endsWith('_paise') || c === 'visits' || c === 'sold' ? 'right' : 'left', ...cap, fontWeight: 500, padding: '8px 10px', borderBottom: '1px solid var(--border-default)', whiteSpace: 'nowrap', position: 'sticky', top: 0, background: '#fff' }}>{COL_LABEL[c] || c}</th>)}</tr></thead>
          <tbody>{d.items.map((r, i) => <tr key={r.id || i} style={{ background: i % 2 ? 'var(--grey-50)' : undefined }}>
            {cols.map((c) => <td key={c} style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-subtle)', textAlign: c.endsWith('_paise') || c === 'visits' || c === 'sold' ? 'right' : 'left', verticalAlign: 'top' }}>{cell(c, r[c])}</td>)}
          </tr>)}</tbody>
        </table>
      </div>}
    {d?.next_offset ? <div style={{ marginTop: 12, display: 'flex', gap: 10, alignItems: 'center' }}><Button variant="secondary" size="sm" loading={q.loading} onClick={() => setPages((p) => p + 1)}>Show 100 more</Button><span style={cap}>Showing {n(d.items.length)} of {n(d.total)}</span></div> : null}
  </Panel>;
}

function Plain({ g, dues }) { // one paragraph a non-technical person can read
  const parts = [
    <><b>{n(g.members)}</b> members, <b>{n(g.active_members)}</b> on an active plan and <b>{n(g.on_app)}</b> using the app.</>,
    <><b>{inr(g.collected_month)}</b> collected this month ({inr(g.collected_today)} today); <b style={{ color: dues ? 'var(--amber-700)' : undefined }}>{inr(dues)}</b> still due from members.</>,
    <><b>{n(g.checkins_today)}</b> check-ins today, {n(g.checkins)} in this period.</>,
    <>WhatsApp is <b>{(waLabel[g.whatsapp] || g.whatsapp || '').toLowerCase()}</b>; {n(g.staff)} staff, {n(g.plans)} plans, {n(g.upi_ids)} UPI IDs.</>,
  ];
  return <section style={{ ...panel, marginBottom: 16, display: 'grid', gap: 8 }}>
    <h3 style={{ ...cap, textTransform: 'uppercase', letterSpacing: 'var(--tracking-overline)', margin: 0 }}>In short</h3>
    {parts.map((p, i) => <p key={i} style={{ margin: 0, font: 'var(--type-body)' }}>{p}</p>)}
  </section>;
}


// ---------- Console: Gym Check-in QR & Add Member ----------
function CheckinQrModal({ gym, onClose }) {
  const { api } = useAuth();
  const notify = useNotify();
  const q = useApi(() => api.get(`/v1/internal/gyms/${gym.id}/checkin-qr`), [gym.id]);
  const [askRotate, setAskRotate] = useState(false);
  const [busy, setBusy] = useState(false);
  const url = q.data?.qr?.url || q.data?.display?.url || '';
  const canvasId = `console-gym-qr-${gym.id}`;

  const copyLink = async () => {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); notify({ title: 'QR link copied', message: url }); }
    catch { notify({ title: 'QR link', message: url }); }
  };

  const downloadPng = () => {
    const c = document.getElementById(canvasId);
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `${(gym.code_prefix || gym.name || 'gym').replace(/\W+/g, '-')}-checkin-qr.png`;
    document.body.appendChild(a); a.click(); a.remove();
  };

  const rotate = async () => {
    setBusy(true);
    try {
      await api.post(`/v1/internal/gyms/${gym.id}/checkin-qr/rotate`);
      notify({ title: 'Check-in QR reset', message: 'Old printed copies stopped working. Use the new QR.' });
      setAskRotate(false);
      q.reload(true);
    } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };

  return createPortal(<Modal open onClose={onClose} title={`Check-in QR · ${gym.name}`} width={440}
    footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', width: '100%' }}>
      <Button variant="ghost" size="sm" onClick={() => setAskRotate(true)} disabled={!url}>Reset QR</Button>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button variant="outline" size="sm" icon="copy" onClick={copyLink} disabled={!url}>Copy link</Button>
        <Button size="sm" icon="download" onClick={downloadPng} disabled={!url}>Download PNG</Button>
      </div>
    </div>}>
    {q.loading && !q.data ? <div style={{ display: 'grid', placeItems: 'center', padding: 40 }}><Spinner /></div>
      : q.error ? <Alert tone="danger">{q.error.message}</Alert>
        : <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
          <div style={{ background: '#fff', padding: 18, borderRadius: 20, border: '1px solid var(--border-default)' }}>
            <QRCodeCanvas id={canvasId} value={url} size={236} level="M" includeMargin />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: '100%' }}>
            <b style={{ font: '600 15px/1.3 var(--font-sans)' }}>{gym.name}</b>
            <span style={{ ...cap, wordBreak: 'break-all', fontFamily: 'var(--font-mono)', fontSize: 11 }}>{url}</span>
          </div>
          <span style={cap}>Members scan this QR from the DUMBBEL member app to check in.</span>
        </div>}
    {askRotate ? <ConfirmDialog tone="danger" title="Reset this gym’s check-in QR?" message="Every previously printed or saved copy of this QR will stop working immediately." confirmLabel="Reset QR" loading={busy} onCancel={() => setAskRotate(false)} onConfirm={rotate} /> : null}
  </Modal>, document.body);
}

function AddMemberModal({ gym, onClose, onDone }) {
  const { api } = useAuth();
  const notify = useNotify();
  const plansQ = useApi(() => api.get(`/v1/internal/gyms/${gym.id}/plans`), [gym.id]);
  const plans = items(plansQ.data);
  const [f, setF] = useState({ name: '', phone: '', gender: '', plan: 'custom30', notes: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const digits = f.phone.replace(/\D/g, '').replace(/^91(?=[6-9]\d{9}$)/, '').replace(/^0(?=[6-9]\d{9}$)/, '');
  const ok = f.name.trim() && /^[6-9]\d{9}$/.test(digits);

  const planOpts = [
    ...plans.map((pl) => ({ value: `plan:${pl.id}`, label: `${pl.name} (${pl.duration_days}d · ${inr(pl.effective_price_paise ?? pl.price_paise)})` })),
    { value: 'custom30', label: '30-day active pass (₹0 · ready to check in)' },
    { value: 'none', label: 'No plan yet' },
  ];

  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const payload = { name: f.name.trim(), phone: `+91${digits}`, notes: f.notes.trim() || null };
      if (f.gender) payload.gender = f.gender;
      if (f.plan.startsWith('plan:')) payload.plan_id = f.plan.slice(5);
      else if (f.plan === 'custom30') payload.custom_days = 30;
      const r = await api.post(`/v1/internal/gyms/${gym.id}/members`, payload);
      notify({ title: 'Member added', message: `${r.member?.name || f.name.trim()} (${r.member?.member_code || '+91 ' + digits}) added to ${gym.name}` });
      onDone();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return createPortal(<Modal open onClose={onClose} title={`Add member to ${gym.name}`} width={480}
    footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!ok} onClick={save}>Add member</Button></div>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Input label="Full name" value={f.name} onChange={(v) => setF((x) => ({ ...x, name: v }))} placeholder="Member name" autoFocus />
      <Input label="Mobile number" value={f.phone} onChange={(v) => setF((x) => ({ ...x, phone: v }))} inputMode="tel" placeholder="98765 43210" hint="They can log in to the DUMBBEL Member app with this number immediately." />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ font: '500 13px/1.3 var(--font-sans)' }}>Gender (optional)</span>
        <SegmentedControl fullWidth value={f.gender} onChange={(v) => setF((x) => ({ ...x, gender: v }))} options={[{ value: '', label: 'Skip' }, { value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' }]} />
      </div>
      <Select label="Membership plan" value={f.plan} onChange={(v) => setF((x) => ({ ...x, plan: v }))} options={planOpts} />
      <Input label="Note (optional)" value={f.notes} onChange={(v) => setF((x) => ({ ...x, notes: v }))} placeholder="Added from console" />
      {err ? <Alert tone="danger">{err}</Alert> : null}
    </div>
  </Modal>, document.body);
}

export function ExecGym() {
  const { id } = useParams();
  const { api } = useAuth();
  const nav = useNavigate();
  const [rng, setRng] = useState('30d');
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).get('tab') || 'summary');
  const [qrOpen, setQrOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const q = useApi(() => api.get(`/v1/internal/analytics/gyms/${id}`, { range: rng }), [id, rng]);
  const d = q.data;
  const pick = (t) => { setTab(t); const u = new URL(window.location.href); u.searchParams.set('tab', t); window.history.replaceState(null, '', u); };
  if (!d) return <><Header title="Gym" rng={rng} setRng={setRng} />{q.error ? <Alert tone="danger">{q.error.message}</Alert> : <Spinner />}</>;
  const g = d.gym;
  const s = d.series;
  const t = RAW_TABS.find((x) => x.id === tab) || RAW_TABS[0];
  return <div data-screen-label="Console / Gym">
    <Header title={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><Avatar name={g.name} size={36} square />{g.name}{g.is_test ? <TestBadge /> : null}</span>}
      sub={<span>{[g.area, g.city].filter(Boolean).join(', ') || '—'} · code {g.code_prefix} · owner {g.owner_name || '—'} {g.owner_phone ? <a href={`tel:${g.owner_phone}`} style={{ color: 'inherit' }}>{g.owner_phone}</a> : null} · registered {fmtDate(g.created_at)}</span>}
      rng={tab === 'summary' ? rng : undefined} setRng={tab === 'summary' ? setRng : undefined}
      actions={<><Badge dot tone={{ active: 'success', pending: 'warning', suspended: 'danger', rejected: 'neutral' }[g.status]}>{g.status === 'active' ? 'approved' : g.status}</Badge><Button size="sm" icon="qr-code" variant="outline" onClick={() => setQrOpen(true)}>Check-in QR</Button><Button size="sm" icon="user-plus" onClick={() => setAddMemberOpen(true)}>Add member</Button><TestGymToggle gym={g} onDone={() => q.reload(true)} /><Button size="sm" variant="outline" onClick={() => nav(`/console/approvals/${g.id}`)}>Approval & documents</Button></>} />
    {g.is_test ? <Alert tone="info" title="Test gym" style={{ marginBottom: 16 }}>Left out of every platform number in the console. Its own data below is complete and unchanged.</Alert> : null}
    {g.is_test ? <DemoDataCard gym={g} onDone={() => q.reload(true)} /> : null}
    {g.status === 'active' ? <GymHealthCard gymId={g.id} /> : g.flags?.length ? <Alert tone="warning" title="What to look at" style={{ marginBottom: 16 }}>{g.flags.join(' · ')}</Alert> : null}
    <Plain g={g} dues={d.dues_outstanding_paise} />
    <div style={{ overflowX: 'auto', marginBottom: 16 }}><Tabs value={tab} onChange={pick} items={RAW_TABS.map((x) => ({ id: x.id, label: x.label }))} /></div>
    {tab !== 'summary' ? <RawRecords key={tab} gymId={g.id} kind={tab} hint={t.hint} /> : <>
      <div style={{ ...grid('190px'), marginBottom: 16 }}>
        <StatCard label="Members" value={n(g.members)} hint={`${n(g.active_members)} active plan · ${n(g.on_app)} on app (${pct(g.app_adoption_pct)})`} trend="flat" icon="users" onClick={() => pick('members')} />
        <StatCard label="Collected this month" value={inr(g.collected_month)} hint={`${inr(g.collected_today)} today`} trend="flat" icon="indian-rupee" variant="inverse" onClick={() => pick('payments')} />
        <StatCard label="Collected all time" value={inr(g.collected_all)} hint={g.imported_all ? `${inr(g.imported_all)} of it imported` : undefined} trend="flat" icon="wallet" onClick={() => pick('payments')} />
        <StatCard label="Pending dues" value={inr(d.dues_outstanding_paise)} hint="Open Members to see who owes" trend="flat" icon="clock" onClick={() => pick('members')} />
        <StatCard label={`Revenue (${rng})`} value={inr(g.gmv)} delta={dlt(g.gmv_change_pct)} trend={trend(g.gmv_change_pct)} hint="excl. imported" icon="trending-up" onClick={() => pick('payments')} />
        <StatCard label="Check-ins" value={n(g.checkins)} delta={dlt(g.checkins_change_pct)} trend={trend(g.checkins_change_pct)} hint={`${n(g.checkins_today)} today · ${g.visits_per_active_week} / active member / week`} icon="scan-line" onClick={() => pick('checkins')} />
        <StatCard label="Staff · UPI IDs · Plans" value={`${g.staff} · ${g.upi_ids} · ${g.plans}`} trend="flat" icon="shield" onClick={() => pick('staff')} />
        <StatCard label="WhatsApp" value={waLabel[g.whatsapp] || g.whatsapp} trend="flat" icon="message-circle" onClick={() => pick('whatsapp')} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,480px),1fr))', gap: 16, marginBottom: 16 }}>
        <Panel title="Daily check-ins & revenue"><LineChart height={220} labels={s.map((x) => fmtDate(x.date).split(' ').slice(0, 2).join(' '))} series={[{ name: 'Check-ins', data: s.map((x) => x.checkins) }, { name: 'Revenue (₹ hundreds)', data: s.map((x) => Math.round(x.gmv_paise / 10000)) }]} /></Panel>
        <Panel title="Busiest hours (IST)"><BarChart height={200} data={d.by_hour.map((v, i) => ({ label: i % 3 === 0 ? `${(i % 12) || 12}${i < 12 ? 'a' : 'p'}` : '', value: v }))} highlightIndex={d.by_hour.indexOf(Math.max(...d.by_hour))} /></Panel>
      </div>
      <div style={{ ...grid('300px', 16), marginBottom: 16 }}>
        <Panel title="Plans sold (period)" action={<Button size="sm" variant="ghost" onClick={() => pick('memberships')}>See all</Button>}>{d.plans.length ? <Bars data={d.plans.map((p) => ({ label: `${p.name} · ${p.sold}`, value: p.value, display: inr(p.value) }))} /> : <span style={cap}>No plans sold in this period.</span>}</Panel>
        <Panel title="Membership status (now)"><Bars data={Object.entries(d.membership_status).map(([k, v]) => ({ label: k, value: v }))} /></Panel>
        <StaffPanel gym={g} staff={d.staff} onChanged={() => q.reload(true)} onSeeAll={() => pick('staff')} />
      </div>
      <Panel title="Recent activity" action={<Button size="sm" variant="ghost" onClick={() => pick('activity')}>Full log</Button>}>{d.recent_activity.length ? d.recent_activity.map((a, i) => <div key={i} style={{ display: 'flex', flexWrap: 'wrap', columnGap: 12, rowGap: 2, padding: '8px 0', borderTop: i ? '1px solid var(--border-subtle)' : 'none', font: 'var(--type-body-s)' }}><span style={{ ...cap, minWidth: 130 }}>{fmtDateTime(a.at)}</span><span style={{ flex: '1 1 220px', minWidth: 0, overflowWrap: 'anywhere' }}>{a.summary}</span><span style={{ ...cap, overflowWrap: 'anywhere' }}>{a.action}</span></div>) : <span style={cap}>No activity yet.</span>}</Panel>
    </>}
    {qrOpen ? <CheckinQrModal gym={g} onClose={() => setQrOpen(false)} /> : null}
    {addMemberOpen ? <AddMemberModal gym={g} onClose={() => setAddMemberOpen(false)} onDone={() => { setAddMemberOpen(false); q.reload(true); }} /> : null}
  </div>;
}

// ---------- Cities ----------
export function ExecCities() {
  const { api } = useAuth();
  const [rng, setRng] = useState('30d');
  const q = useApi(() => api.get('/v1/internal/analytics/cities', { range: rng }), [rng]);
  return <div><Header title="Cities" sub="Where DUMBBEL.fit is growing" rng={rng} setRng={setRng} />
    {!q.data ? <Spinner /> : <section style={{ ...panel, padding: 0, overflow: 'hidden' }}><DataTable rows={items(q.data)} rowKey="city" columns={[{ key: 'city', label: 'City', render: (r) => <b style={{ fontWeight: 500 }}>{r.city}</b> }, { key: 'gyms', label: 'Gyms', align: 'right', render: (r) => `${r.gyms} (${r.active_gyms} live)` }, { key: 'members', label: 'Members', align: 'right', render: (r) => n(r.members) }, { key: 'adopt', label: 'On app', align: 'right', render: (r) => pct(r.app_adoption_pct) }, { key: 'checkins', label: 'Check-ins', align: 'right', render: (r) => n(r.checkins) }, { key: 'gmv', label: 'GMV', align: 'right', render: (r) => <b style={{ fontWeight: 600 }}>{inr(r.gmv)}</b> }]} /></section>}
  </div>;
}

// ---------- Users ----------
export function ExecUsers() {
  const { api } = useAuth();
  const nav = useNavigate();
  const [qs, setQs] = useState('');
  const dq = useDebounced(qs, 350);
  const q = useApi(() => api.get('/v1/internal/users', { q: dq }), [dq], { skip: dq.trim().length < 3 });
  return <div><Header title="Users" sub="Find anyone by name, phone or email — see every gym they staff or train at." />
    <SearchInput value={qs} onChange={setQs} placeholder="Name, phone or email (3+ characters)" style={{ width: 420, maxWidth: '100%', marginBottom: 16 }} />
    {dq.trim().length < 3 ? <EmptyState icon="search" title="Search for a user" description="Useful for support calls: “I can’t see my membership”, “my staff login doesn’t work”." /> : !q.data ? <Spinner /> : !items(q.data).length ? <EmptyState icon="user-x" title="No users found" /> :
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{items(q.data).map((u) => <section key={u.id} style={panel}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><Avatar name={u.name || u.phone} size={40} /><span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><b>{u.name || 'No name'}{u.is_platform_admin ? <Badge size="sm" tone="inverse" style={{ marginLeft: 8 }}>Team</Badge> : null}</b><span style={cap}>{u.phone}{u.email ? ` · ${u.email}` : ''} · {u.first_login_at ? `on app since ${fmtDate(u.first_login_at)}` : 'never logged in'}{u.last_login_at ? ` · last seen ${fmtDate(u.last_login_at)}` : ''}</span></span>{u.deletion_requested_at ? <Badge tone="danger">Deletion requested</Badge> : null}</div>
        {u.staff_of.length ? <div style={{ marginTop: 12, display: 'flex', gap: 6, flexWrap: 'wrap' }}><span style={cap}>Staff at:</span>{u.staff_of.map((s) => <button key={s.gym_id} type="button" onClick={() => nav(`/console/gyms/${s.gym_id}/analytics`)} style={{ border: '1px solid var(--border-default)', borderRadius: 99, padding: '3px 10px', background: '#fff', cursor: 'pointer', font: 'var(--type-caption)' }}>{s.gym}{s.is_test ? ' (test)' : ''} · {s.role === 'owner' ? 'Owner' : s.staff_role || 'staff'} · {s.status}</button>)}</div> : null}
        {u.memberships.length ? <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}><span style={cap}>Member at:</span>{u.memberships.map((m) => <button key={m.member_id} type="button" onClick={() => nav(`/console/gyms/${m.gym_id}/analytics`)} style={{ border: '1px solid var(--border-default)', borderRadius: 99, padding: '3px 10px', background: '#fff', cursor: 'pointer', font: 'var(--type-caption)' }}>{m.gym}{m.is_test ? ' (test)' : ''} · {m.member_code}{m.last_checkin_at ? ` · last visit ${fmtDate(m.last_checkin_at)}` : ''}</button>)}</div> : null}
      </section>)}</div>}
  </div>;
}

// ---------- Activity ----------
export function ExecActivity() {
  const { api } = useAuth();
  const [action, setAction] = useState('');
  const [cursor, setCursor] = useState(null);
  const q = useApi(() => api.get('/v1/internal/activity', { action: action || undefined, limit: 100, cursor: cursor || undefined }), [action, cursor]);
  return <div><Header title="Activity" sub="Every audited action across all gyms" actions={<SegmentedControl size="sm" value={action} onChange={(v) => { setAction(v); setCursor(null); }} options={[{ value: '', label: 'All' }, { value: 'payment', label: 'Payments' }, { value: 'membership', label: 'Memberships' }, { value: 'gym', label: 'Gyms' }, { value: 'upi', label: 'UPI' }, { value: 'staff', label: 'Staff' }, { value: 'import', label: 'Imports' }]} />} />
    {!q.data ? <Spinner /> : <section style={{ ...panel, padding: 0, overflow: 'hidden' }}><DataTable rows={items(q.data)} columns={[{ key: 'at', label: 'When', muted: true, render: (r) => fmtDateTime(r.at) }, { key: 'gym', label: 'Gym', render: (r) => r.gym || 'Platform' }, { key: 'actor', label: 'By', render: (r) => r.actor || '—' }, { key: 'summary', label: 'What happened' }, { key: 'action', label: 'Action', muted: true }]} /></section>}
    {q.data?.next_cursor ? <div style={{ marginTop: 12 }}><Button variant="secondary" onClick={() => setCursor(q.data.next_cursor)}>Older</Button></div> : null}
  </div>;
}

// ---------- System ----------
export function ExecSystem() {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/system'), []);
  const d = q.data;
  const ok = (v) => <Badge size="sm" dot tone={v === true ? 'success' : v === false ? 'danger' : 'neutral'}>{v === true ? 'Configured' : v === false ? 'Not set' : String(v)}</Badge>;
  return <div><Header title="System" sub="Integrations, queues and data volumes" actions={<Button size="sm" variant="ghost" icon="refresh-cw" onClick={() => q.reload()}>Refresh</Button>} />
    {!d ? <Spinner /> : <div style={grid('320px', 16)}>
      <Panel title="Integrations">{Object.entries(d.integrations).map(([k, v]) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '8px 0', borderTop: '1px solid var(--border-subtle)', font: 'var(--type-body-s)' }}><span>{k.replace(/_/g, ' ')}</span>{typeof v === 'boolean' ? ok(v) : <span style={{ color: String(v).includes('ephemeral') ? 'var(--red-600)' : 'var(--grey-700)', textAlign: 'right' }}>{String(v)}</span>}</div>)}</Panel>
      <Panel title="Queues">{Object.entries(d.queues).map(([k, v]) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid var(--border-subtle)', font: 'var(--type-body-s)' }}><span>{k.replace(/_/g, ' ')}</span><b>{n(v)}</b></div>)}<p style={{ ...cap, margin: '10px 0 0' }}>Environment: {d.environment} · database {d.database.ok ? 'OK' : 'DOWN'} · checked {fmtDateTime(d.checked_at)}</p></Panel>
      <Panel title="Data volumes"><Bars data={Object.entries(d.database.tables).map(([k, v]) => ({ label: k.replace(/_/g, ' '), value: v }))} /></Panel>
    </div>}
  </div>;
}

// ---------- UPI payments made through DUMBBEL.fit (our QR / payment requests), every gym ----------
const UPI_ST = {
  verified: ['success', 'Paid & verified', 'Money reached the gym and they confirmed it; a receipt was made.'],
  claimed: ['warning', 'Paid, gym to verify', 'The member says they paid; the gym hasn’t confirmed it in their bank yet.'],
  pending: ['neutral', 'Not paid yet', 'Request sent; the member hasn’t paid.'],
  rejected: ['danger', 'Rejected', 'The gym didn’t find the money and rejected it.'],
  expired: ['neutral', 'Expired', 'Never paid before the request ran out.'],
  cancelled: ['neutral', 'Cancelled', 'Cancelled by the gym or the member.'],
};
export function ExecUpi() {
  const { api } = useAuth();
  const nav = useNavigate();
  const [rng, setRng] = useState('30d');
  const [status, setStatus] = useState('verified');
  const [qs, setQs] = useState('');
  const dq = useDebounced(qs, 300);
  const [pages, setPages] = useState(1);
  const q = useApi(() => api.get('/v1/internal/upi-payments', { range: rng, status, q: dq || undefined, limit: 100 * pages }), [rng, status, dq, pages]);
  const d = q.data;
  const T = d?.totals || {};
  const tile = (k) => { const [, label, help] = UPI_ST[k]; const t = T[k] || { count: 0, paise: 0 }; return <button key={k} type="button" onClick={() => { setStatus(k); setPages(1); }} title={help}
    style={{ textAlign: 'left', border: `1px solid ${status === k ? 'var(--grey-900)' : 'var(--border-default)'}`, background: k === 'verified' ? 'var(--grey-900)' : '#fff', color: k === 'verified' ? '#fff' : 'inherit', borderRadius: 16, padding: 14, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 4 }}>
    <span style={{ font: 'var(--type-caption)', opacity: 0.75 }}>{label}</span><span style={{ font: '600 22px/1.2 var(--font-display)' }}>{n(t.count)}</span><span style={{ font: 'var(--type-caption)', opacity: 0.75 }}>{inr(t.paise)}</span></button>; };
  return <div data-screen-label="Console / UPI payments">
    <Header title="UPI payments" sub="Every payment members made through DUMBBEL.fit’s UPI QR / payment request, in every gym. Test gyms are left out." rng={rng === 'all' ? '365d' : rng} setRng={(v) => { setRng(v); setPages(1); }}
      actions={<Button size="sm" variant={rng === 'all' ? 'secondary' : 'ghost'} onClick={() => { setRng(rng === 'all' ? '30d' : 'all'); setPages(1); }}>{rng === 'all' ? 'Showing all time' : 'All time'}</Button>} />
    {q.error ? <Alert tone="danger">{q.error.message}</Alert> : null}
    {d ? <>
      <div style={{ ...grid('150px', 10), marginBottom: 16 }}>{['verified', 'claimed', 'pending', 'rejected', 'expired', 'cancelled'].map(tile)}</div>
      <p style={{ ...cap, margin: '-6px 0 16px' }}>{UPI_ST[status]?.[2] || ''} {n(d.requests)} requests in this period · {inr(T.verified?.paise)} actually received through DUMBBEL.fit.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Panel title={<span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>{status === 'all' ? 'All requests' : UPI_ST[status][1]}<span style={cap}>{n(d.total)}</span></span>}
          action={<span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><SearchInput value={qs} onChange={(v) => { setQs(v); setPages(1); }} placeholder="Member, phone, gym, UTR" style={{ width: 220 }} /><Button size="sm" variant={status === 'all' ? 'secondary' : 'ghost'} onClick={() => setStatus('all')}>All</Button></span>}>
          {!d.items.length ? <EmptyState icon="qr-code" title="No payments here" description={status === 'verified' ? 'No member has paid through the DUMBBEL.fit UPI QR in this period.' : undefined} /> :
            <div style={{ overflowX: 'auto' }}><DataTable dense rows={d.items} onRowClick={(r) => nav(`/console/gyms/${r.gym_id}/analytics?tab=upi`)} columns={[
              { key: 'm', label: 'Member', render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 130 }}><b style={{ fontWeight: 500 }}>{r.member_name}</b><span style={cap}>{r.phone}</span></span> },
              { key: 'g', label: 'Gym', render: (r) => <span style={{ minWidth: 110, display: 'inline-block' }}>{r.gym_name}</span> },
              { key: 'a', label: 'Amount', align: 'right', render: (r) => <b style={{ fontWeight: 600 }}>{inr(r.amount_paise)}</b> },
              { key: 's', label: 'Status', render: (r) => <Badge size="sm" dot tone={UPI_ST[r.status]?.[0]}>{UPI_ST[r.status]?.[1] || r.status}</Badge> },
              { key: 'c', label: 'Asked', muted: true, render: (r) => <span style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(r.created_at)}</span> },
              { key: 'p', label: 'Paid / verified', render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2, whiteSpace: 'nowrap' }}><span>{r.claimed_at ? fmtDateTime(r.claimed_at) : '—'}</span>{r.decided_at ? <span style={cap}>{r.status === 'verified' ? 'verified' : r.status} {fmtDateTime(r.decided_at)}{r.decided_by ? ` by ${r.decided_by}` : ''}</span> : null}</span> },
              { key: 'u', label: 'UTR / receipt', render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span className="mono">{r.utr || '—'}</span>{r.receipt_no ? <span style={cap}>{r.receipt_no}</span> : r.reject_reason ? <span style={cap}>{r.reject_reason}</span> : null}</span> },
            ]} /></div>}
          {d.next_offset ? <div style={{ marginTop: 12 }}><Button size="sm" variant="secondary" onClick={() => setPages((p) => p + 1)}>Show 100 more</Button></div> : null}
        </Panel>
        <Panel title="By gym">
          {!d.by_gym.length ? <span style={cap}>No UPI requests in this period.</span> : d.by_gym.map((g, i) => <button key={g.gym_id} type="button" onClick={() => nav(`/console/gyms/${g.gym_id}/analytics?tab=upi`)} style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 10, alignItems: 'center', padding: '10px 0', border: 0, borderTop: i ? '1px solid var(--border-subtle)' : 0, background: 'none', cursor: 'pointer', font: 'inherit' }}>
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 500 }}>{g.name}</b><span style={cap}>{n(g.requests)} requests · {n(g.verified)} paid{g.waiting ? ` · ${n(g.waiting)} waiting for the gym` : ''}</span></span>
            <b style={{ fontWeight: 600 }}>{inr(g.verified_paise)}</b></button>)}
        </Panel>
      </div>
    </> : <div style={{ padding: 60, display: 'grid', placeItems: 'center' }}><Spinner /></div>}
  </div>;
}
