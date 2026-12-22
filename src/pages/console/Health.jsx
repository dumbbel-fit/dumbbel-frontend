// Gym health (early warning) and "What DUMBBEL did for gyms" for the executive console.
// Numbers come from /v1/internal/gym-health and /v1/internal/value; the method lives in the backend's
// app/services/early_warning.py and is explained on the page in plain words.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { fmtDate, fmtDateTime } from '../../lib/format';
import { Header, Panel, inr, n, cap, grid, panel } from './kit';

const { StatCard, LineChart, SegmentedControl, Badge, Button, Icon, Spinner, Alert, EmptyState, DataTable } = DS;

export const LEVEL = {
  critical: { label: 'Act now', tone: 'danger', color: 'var(--red-600)' },
  at_risk: { label: 'At risk', tone: 'warning', color: 'var(--amber-700)' },
  watch: { label: 'Keep an eye', tone: 'info', color: 'var(--grey-700)' },
  healthy: { label: 'Healthy', tone: 'success', color: 'var(--green-600)' },
};
const CONF = { low: 'Rough view: not much history yet', medium: 'Fair view: a few weeks of history', high: 'Solid view: 8+ weeks of history' };
const needsAction = (g) => g.level === 'critical' || g.level === 'at_risk';
const plural = (k, one, many) => `${n(k)} ${k === 1 ? one : many || one + 's'}`;

function Loading({ q, height = 120 }) {
  return <div style={{ minHeight: height, display: 'grid', placeItems: 'center' }}>{q.error ? <Alert tone="danger">{q.error.message}</Alert> : <Spinner />}</div>;
}

function ForecastLine({ f }) {
  if (!f.active_now && !f.plans_ending) return <span style={cap}>No active members yet, so there is nothing to forecast.</span>;
  const ch = f.change_pct;
  return <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>
    <b>Next 4 weeks:</b> {plural(f.plans_ending, 'plan')} end{f.plans_ending === 1 ? 's' : ''}, about {Math.round(f.expected_renewals)} likely to renew
    {f.expected_joins >= 0.5 ? ` and about ${Math.round(f.expected_joins)} new joins expected` : ''}. Active members {n(f.active_now)} → about <b style={{ color: ch <= -10 ? 'var(--red-600)' : ch >= 5 ? 'var(--green-600)' : undefined }}>{n(f.projected_active)}</b>.
    {f.renewal_at_risk_paise > 0 ? <> {inr(f.renewal_at_risk_paise)} of {inr(f.renewal_due_paise)} in renewals may not come back.</> : null}
  </span>;
}

function WeeklyChart({ weekly }) {
  const labels = weekly.checkins.map((_, i, a) => (i === a.length - 1 ? 'This wk' : i % 3 === 0 ? `${a.length - 1 - i}w ago` : ''));
  return <LineChart height={90} labels={labels} series={[{ name: 'Check-ins per week', data: weekly.checkins }]} format={(v) => `${v} check-ins`} />;
}

/** One gym: what is getting worse, what to do, and where it is heading. */
export function GymHealthBlock({ g, onOpen, compact }) {
  const L = LEVEL[g.level] || LEVEL.healthy;
  const sig = compact ? g.signals.slice(0, 2) : g.signals;
  return <section style={{ ...panel, padding: 18, display: 'flex', flexDirection: 'column', gap: 12, borderColor: g.level === 'critical' ? 'var(--red-200, #F3C7C7)' : undefined }}>
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <b style={{ font: '600 16px/1.3 var(--font-sans)' }}>{g.name}</b>
        <span style={cap}>{[g.area, g.city].filter(Boolean).join(', ') || '—'}{g.owner_name ? ` · ${g.owner_name}` : ''}{g.owner_phone ? <> · <a href={`tel:${g.owner_phone}`} style={{ color: 'inherit' }}>{g.owner_phone}</a></> : null}</span>
      </div>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span title="Health out of 100 (100 = nothing worrying)" style={{ font: '600 22px/1 var(--font-display)', color: L.color }}>{g.health}</span>
        <Badge tone={L.tone} dot>{L.label}</Badge>
        {onOpen ? <Button size="sm" variant="ghost" onClick={onOpen}>Open</Button> : null}
      </span>
    </div>
    {sig.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{sig.map((s) => <div key={s.key} style={{ display: 'flex', gap: 10 }}>
      <Icon name={s.severity === 3 ? 'triangle-alert' : 'trending-down'} size={16} color={s.severity === 3 ? 'var(--red-600)' : s.severity === 2 ? 'var(--amber-700)' : 'var(--grey-500)'} style={{ flex: 'none', marginTop: 2 }} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <b style={{ font: '600 14px/1.35 var(--font-sans)' }}>{s.title}</b>
        <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>{s.detail}</span>
        {!compact ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-900)' }}><b style={{ fontWeight: 600 }}>What to do:</b> {s.action}</span> : null}
      </span>
    </div>)}{compact && g.signals.length > 2 ? <span style={cap}>+{g.signals.length - 2} more</span> : null}</div>
      : <span style={{ display: 'flex', gap: 8, alignItems: 'center', font: 'var(--type-body-s)', color: 'var(--green-700, #1E7A47)' }}><Icon name="circle-check" size={16} />Nothing getting worse.</span>}
    <ForecastLine f={g.forecast} />
    {!compact ? <WeeklyChart weekly={g.weekly} /> : null}
    <span style={cap}>{CONF[g.confidence]}{g.notes?.length ? ` · ${g.notes.join(' ')}` : ''}</span>
  </section>;
}

/** Overview strip: how many gyms are in trouble and the top few. */
export function HealthSummary() {
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get('/v1/internal/gym-health'), []);
  const d = q.data;
  if (!d) return <Panel title="Gym health"><Loading q={q} /></Panel>;
  const s = d.summary;
  const top = d.gyms.filter(needsAction).slice(0, 3);
  const ch = s.active_now ? Math.round(((s.projected_active - s.active_now) / s.active_now) * 1000) / 10 : null;
  return <Panel title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="heart-pulse" size={17} color="var(--red-600)" />Gym health</span>}
    action={<Button size="sm" variant="ghost" onClick={() => nav('/console/health')}>All gyms</Button>}>
    <div style={{ ...grid('130px', 10), marginBottom: 14 }}>
      {['critical', 'at_risk', 'watch', 'healthy'].map((k) => <button key={k} type="button" onClick={() => nav(`/console/health?level=${k}`)} style={{ textAlign: 'left', border: '1px solid var(--border-default)', background: '#fff', borderRadius: 14, padding: 12, cursor: 'pointer' }}>
        <div style={{ ...cap, color: LEVEL[k].color }}>{LEVEL[k].label}</div>
        <div style={{ font: '600 24px/1.2 var(--font-display)' }}>{n(s.by_level[k] || 0)}</div>
      </button>)}
    </div>
    <p style={{ margin: '0 0 12px', font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>
      Across {plural(s.gyms, 'live gym')}, active members are on track to go from <b>{n(s.active_now)}</b> to about <b style={{ color: ch <= -5 ? 'var(--red-600)' : undefined }}>{n(s.projected_active)}</b> in 4 weeks{ch !== null ? ` (${ch > 0 ? '+' : ''}${ch}%)` : ''}.
      {s.renewal_due_paise ? <> Of {inr(s.renewal_due_paise)} in renewals due, about <b>{inr(s.renewal_expected_paise)}</b> is likely to come in.</> : null}
    </p>
    {top.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{top.map((g) => <GymHealthBlock key={g.gym_id} g={g} compact onOpen={() => nav(`/console/gyms/${g.gym_id}/analytics`)} />)}</div>
      : <EmptyState compact icon="circle-check" title="No gym needs action right now" description="Gyms show up here as soon as something starts getting worse." />}
  </Panel>;
}

/** What DUMBBEL earned or saved for gyms in the period, in money and members. */
export function ValueDelivered({ rng }) {
  const { api } = useAuth();
  const nav = useNavigate();
  const q = useApi(() => api.get('/v1/internal/value', { range: rng }), [rng]);
  const d = q.data;
  if (!d) return <Panel title="What DUMBBEL did for gyms"><Loading q={q} /></Panel>;
  const t = d.totals;
  const tile = (icon, label, value, hint) => <div style={{ background: 'var(--grey-50)', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, ...cap }}><Icon name={icon} size={14} />{label}</span>
    <b style={{ font: '600 20px/1.2 var(--font-display)' }}>{value}</b><span style={cap}>{hint}</span>
  </div>;
  return <Panel title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="sparkles" size={16} color="var(--ember-500)" />What DUMBBEL did for gyms</span>}>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
      <span style={{ font: 'var(--type-metric)', letterSpacing: 'var(--tracking-metric)' }}>{inr(t.helped_paise)}</span>
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>brought in for {plural(t.gyms_helped, 'gym')} by reminders, the check-in door, dues follow-up and Explore, {fmtDate(d.from)} – {fmtDate(d.to)}</span>
    </div>
    <div style={{ ...grid('180px', 10), marginBottom: 14 }}>
      {tile('message-circle', 'Renewed after a WhatsApp reminder', inr(t.reminder_paise), `${plural(t.reminder_renewals, 'membership')} · ${n(t.reminders_sent)} messages sent`)}
      {tile('door-open', 'Renewed after the door refused an expired plan', inr(t.door_paise), `${plural(t.door_renewals, 'membership')} within 7 days`)}
      {tile('hand-coins', 'Dues followed up and collected', inr(t.dues_later_paise), `${plural(t.dues_later_payments, 'payment')} made after the plan started`)}
      {tile('compass', 'Joined from Explore', inr(t.explore_paise), `${plural(t.explore_joins, 'new member')}`)}
      {tile('qr-code', 'Paid through the DUMBBEL UPI QR', inr(t.upi_paise), `${plural(t.upi_payments, 'payment')} verified`)}
      {tile('clock', 'Desk time saved', `${t.desk_hours_saved} h`, `${plural(t.self_checkins, 'self check-in')}, estimate`)}
    </div>
    <p style={{ ...cap, margin: '0 0 10px' }}>{inr(t.recorded_paise)} in {plural(t.payments, 'payment')} was recorded in DUMBBEL in total. Each membership is counted once.</p>
    {d.gyms.length ? <DataTable dense rows={d.gyms.slice(0, 8)} onRowClick={(g) => nav(`/console/gyms/${g.gym_id}/analytics`)} columns={[
      { key: 'name', label: 'Gym', render: (g) => <span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontWeight: 500 }}>{g.name}</b><span style={cap}>{g.city || '—'}</span></span> },
      { key: 'helped_paise', label: 'Brought in', align: 'right', render: (g) => <b style={{ fontWeight: 600 }}>{inr(g.helped_paise)}</b> },
      { key: 'reminder_paise', label: 'Reminders', align: 'right', render: (g) => inr(g.reminder_paise) },
      { key: 'door_paise', label: 'Door', align: 'right', render: (g) => inr(g.door_paise) },
      { key: 'dues_later_paise', label: 'Dues', align: 'right', render: (g) => inr(g.dues_later_paise) },
      { key: 'recorded_paise', label: 'All recorded', align: 'right', render: (g) => inr(g.recorded_paise) },
    ]} /> : null}
    <details style={{ marginTop: 12 }}><summary style={{ ...cap, cursor: 'pointer' }}>How each number is counted</summary>
      <ul style={{ margin: '8px 0 0', paddingLeft: 18, display: 'grid', gap: 4 }}>{Object.values(d.method).map((m, i) => <li key={i} style={cap}>{m}</li>)}</ul></details>
  </Panel>;
}

/** Gym page: the assessment for one gym. Renders nothing for gyms that aren't approved yet. */
export function GymHealthCard({ gymId }) {
  const { api } = useAuth();
  const q = useApi(() => api.get(`/v1/internal/gym-health/${gymId}`), [gymId]);
  const a = q.data?.assessment;
  if (q.error || (q.data && !a)) return null;
  if (!a) return <div style={{ marginBottom: 16 }}><Loading q={q} height={80} /></div>;
  return <div style={{ marginBottom: 16 }}><GymHealthBlock g={a} /></div>;
}

function Accuracy() {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/internal/gym-health/accuracy'), []);
  const d = q.data;
  return <Panel title="Accuracy check">{!d ? <Loading q={q} /> : !d.checks ? <span style={cap}>Not enough history yet. This fills in once gyms have been live for 8+ weeks.</span> : <>
    <div style={{ ...grid('180px', 10), marginBottom: 12 }}>
      <StatCard size="sm" label="Flagged gyms that got worse" value={d.flagged_got_worse_pct === null ? '—' : `${d.flagged_got_worse_pct}%`} hint={`of ${plural(d.flagged, 'flag')} raised`} trend="flat" />
      <StatCard size="sm" label="Calm gyms that got worse" value={d.calm_got_worse_pct === null ? '—' : `${d.calm_got_worse_pct}%`} hint={`of ${plural(d.calm, 'check')} with no flag`} trend="flat" />
      <StatCard size="sm" label="Problems spotted early" value={d.caught_pct === null ? '—' : `${d.caught_pct}%`} hint="of gyms that got worse were flagged" trend="flat" />
      <StatCard size="sm" label="Forecast error" value={d.forecast_error_pct === null ? '—' : `${d.forecast_error_pct}%`} hint="active members, 4 weeks ahead" trend="flat" />
    </div>
    <p style={{ ...cap, margin: 0 }}>{d.method} Based on {plural(d.checks, 'check')}; with few gyms these numbers move a lot.</p>
  </>}</Panel>;
}

export function GymHealth() {
  const { api } = useAuth();
  const nav = useNavigate();
  const [level, setLevel] = useState(() => new URLSearchParams(window.location.search).get('level') || 'action');
  const q = useApi(() => api.get('/v1/internal/gym-health'), []);
  const d = q.data;
  const refresh = () => api.get('/v1/internal/gym-health', { refresh: true }).then(() => q.reload(true)).catch(() => {});
  const head = <Header title="Gym health" sub="Early warning for every live gym: what is getting worse, where it is heading, and what to do."
    actions={<Button size="sm" variant="ghost" icon="refresh-cw" onClick={refresh}>Refresh</Button>} />;
  if (!d) return <div>{head}<Loading q={q} height={240} /></div>;
  const s = d.summary;
  const list = d.gyms.filter((g) => (level === 'action' ? needsAction(g) : level === 'all' ? true : g.level === level));
  const m = d.model;
  return <div data-screen-label="Console / Gym health">
    {head}
    <div style={{ ...grid('170px'), marginBottom: 16 }}>
      {['critical', 'at_risk', 'watch', 'healthy'].map((k) => <StatCard key={k} label={LEVEL[k].label} value={n(s.by_level[k] || 0)} hint={k === 'critical' ? 'several bad signs at once' : k === 'at_risk' ? 'one serious sign' : k === 'watch' ? 'a small sign' : 'nothing worrying'} trend="flat" onClick={() => setLevel(k)} />)}
      <StatCard label="Renewals likely in 4 weeks" value={inr(s.renewal_expected_paise)} hint={`of ${inr(s.renewal_due_paise)} due · ${inr(s.renewal_at_risk_paise)} at risk`} trend="flat" icon="refresh-cw" variant="inverse" />
    </div>
    {s.top_signals.length ? <p style={{ margin: '0 0 16px', font: 'var(--type-body-s)', color: 'var(--grey-700)' }}><b>Most common right now:</b> {s.top_signals.map((x) => `${x.title.toLowerCase()} (${x.gyms})`).join(' · ')}.</p> : null}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
      <b style={{ font: 'var(--type-h4)' }}>{plural(list.length, 'gym')}</b>
      <SegmentedControl size="sm" value={level} onChange={setLevel} options={[{ value: 'action', label: 'Needs action' }, { value: 'watch', label: 'Keep an eye' }, { value: 'healthy', label: 'Healthy' }, { value: 'all', label: 'All' }]} />
    </div>
    {list.length ? <div style={{ ...grid('420px', 14), marginBottom: 20, alignItems: 'start' }}>{list.map((g) => <GymHealthBlock key={g.gym_id} g={g} onOpen={() => nav(`/console/gyms/${g.gym_id}/analytics`)} />)}</div>
      : <EmptyState icon="circle-check" title={level === 'action' ? 'No gym needs action right now' : 'No gyms here'} description="Gyms move here as soon as something starts getting worse." />}
    <div style={{ ...grid('420px', 16), marginBottom: 16, alignItems: 'start' }}>
      <Accuracy />
      <Panel title="How it decides">
        <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>
          <li><b>Against its own normal.</b> Each gym is compared with its own usual weeks, so small and big gyms are judged fairly.</li>
          <li><b>Real change, not noise.</b> A fall only counts when it is bigger than the normal week-to-week wobble for a gym that size.</li>
          <li><b>Only what was tracked.</b> Weeks before a gym started using check-in or payments are left out, so new gyms don’t get false alarms.</li>
          <li><b>Renewal chance per member.</b> Members who still come in are more likely to renew. {m.basis === 'learned'
            ? <>From your data: members who came in twice or more in their last 2 weeks renewed {m.groups.engaged?.rate_pct}% of the time, quieter ones {m.groups.quiet?.rate_pct}%.</>
            : <>Until there is enough history, active members count {m.lift.engaged}× and quiet ones {m.lift.quiet}× the gym’s usual renewal rate.</>}</li>
          <li><b>Forecast.</b> Active members in 4 weeks = active now − plans ending + likely renewals + usual new joins.</li>
          <li><b>Health</b> is 100 minus the risk. One serious sign puts a gym at risk; several together make it “act now”.</li>
        </ul>
        <p style={{ ...cap, margin: '10px 0 0' }}>Platform renewal rate used as the starting point: {Math.round(m.platform_rate * 100)}% (from {n(m.platform_plans)} ended plans). Imported history is left out of money and joins. Updated {fmtDateTime(d.generated_at)}.</p>
      </Panel>
    </div>
  </div>;
}
