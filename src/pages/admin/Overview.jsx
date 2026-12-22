import { shortArea } from '../../lib/format';
// Overview — ported from the design's Overview.jsx; every number comes from the API.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { addDays, todayISO } from '../../lib/format';
import { useDash } from './AdminApp';
import { ShiftCard, StaffToday } from './StaffWork';
import { SetupChecklist } from './Help';
import { GymScoreCard, AskCard } from './Assistant';
import { CleanBarChart, CleanLineChart } from '../../components/Charts';
import { ErrorAlert, inr, inrShort, num, PageHeader, Panel, useIsMobile } from './kit';
import { LiveCrowd } from './Pulse';
import { ArrivalLog, TurnedAway } from './Operations';
import { dayLabel, hourLabel, member as normMember, payment as normPayment, series } from './model';

const { StatCard, LineChart, BarChart, PaymentCard, MemberCard, Button, Badge, SegmentedControl, EmptyState, Icon } = DS;
const pick = (o, ...keys) => { for (const k of keys) { const v = k.split('.').reduce((a, p) => a?.[p], o); if (v !== undefined && v !== null) return v; } return undefined; };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthRanges(n, yearsBack = 0) {
  const t = todayISO();
  const [Y, M] = t.split('-').map(Number);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(Y - yearsBack, M - 1 - i, 1));
    const y = d.getUTCFullYear(); const m = d.getUTCMonth();
    const from = `${y}-${String(m + 1).padStart(2, '0')}-01`;
    const last = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
    out.push({ label: MON[m], from, to: yearsBack === 0 && i === 0 ? t : last });
  }
  return out;
}

function lastMonthSameDays(t) {
  const [Y, M, D] = t.split('-').map(Number);
  const first = new Date(Date.UTC(Y, M - 2, 1));
  const lastDay = new Date(Date.UTC(Y, M - 1, 0)).getUTCDate();
  const iso = (d) => d.toISOString().slice(0, 10);
  return { from: iso(first), to: iso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(D, lastDay)))) };
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Urgent banner: WhatsApp was linked and has dropped, so welcomes, receipts and reminders have stopped going out.
function WhatsAppDown() {
  const { api } = useAuth();
  const { gymId, refresh, can } = useDash();
  const nav = useNavigate();
  const q = useApi(() => (can('members.view') ? api.get(`/v1/gyms/${gymId}/whatsapp/alert`).catch(() => null) : Promise.resolve(null)), [gymId, refresh]);
  const d = q.data;
  if (!d?.down) return null;
  const w = d.waiting || 0;
  return <button type="button" onClick={() => nav('/admin/whatsapp')} style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', textAlign: 'left', cursor: 'pointer', padding: '14px 16px', borderRadius: 'var(--box-r, 16px)', border: '1px solid var(--red-600, #dc2626)', background: 'var(--red-50, #fef2f2)', color: 'var(--grey-900)' }}>
    <span style={{ width: 40, height: 40, flex: 'none', borderRadius: 99, display: 'grid', placeItems: 'center', background: 'var(--red-600, #dc2626)', color: '#fff' }}><Icon name="message-circle" size={20} /></span>
    <span style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1, minWidth: 0 }}>
      <b style={{ font: '600 15px/1.3 var(--font-sans)', color: 'var(--red-700, #b91c1c)' }}>Urgent: WhatsApp is disconnected</b>
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>Welcome messages, receipts and renewal reminders are not going to members. {w ? `${plural(w, 'message is', 'messages are')} waiting and will go out once you link again. ` : ''}{d.can_manage ? 'Tap to link WhatsApp now.' : 'Ask the owner to link WhatsApp again.'}</span>
    </span>
    {d.can_manage ? <span style={{ flex: 'none', padding: '8px 14px', borderRadius: 'var(--ctl-r, 10px)', background: 'var(--red-600, #dc2626)', color: '#fff', font: '600 13px/1 var(--font-sans)' }}>Connect</span> : null}
  </button>;
}

export default function Overview() {
  const { api, me } = useAuth();
  const { gymId, gym, canPay, can, openAction, refresh, role } = useDash();
  const nav = useNavigate();
  const mobile = useIsMobile();
  const go = (p, id) => nav(p === 'member' ? `/admin/members/${id}` : `/admin/${p}`);
  const list = (status) => () => nav(`/admin/members?status=${status}`);
  const [range, setRange] = useState('12M');
  const [attTab, setAttTab] = useState('7D');
  const t = todayISO();

  const sum = useApi(() => api.get(`/v1/gyms/${gymId}/summary`), [gymId, refresh]);
  const counts = useApi(() => api.get(`/v1/gyms/${gymId}/members`, { limit: 1 }), [gymId, refresh]);
  const today = useApi(() => api.get(`/v1/gyms/${gymId}/checkins/stats`, { range: 'today' }), [gymId, refresh]);
  // Rolling last 7 days, so the chart isn't a single bar on Mondays. An API without the 7d range falls back to Mon→today.
  const week = useApi(() => api.get(`/v1/gyms/${gymId}/checkins/stats`, { range: '7d' })
    .catch(() => api.get(`/v1/gyms/${gymId}/checkins/stats`, { range: 'week' })), [gymId, refresh]);
  const month = useApi(() => api.get(`/v1/gyms/${gymId}/checkins/stats`, { range: 'month' }), [gymId, refresh]);
  // Newest first from the API. The list's default order is by name, which only ever showed members starting with A or B.
  const recentMembers = useApi(() => api.get(`/v1/gyms/${gymId}/members`, { sort: 'joined', limit: 5 }), [gymId, refresh]);
  // v1.1: revenue from /payments/stats (24 months → this year + same month last year), recent from one page.
  const money = useApi(async () => {
    if (!canPay) return null;
    const [st, recent, todayList, lastMonth] = await Promise.all([
      api.get(`/v1/gyms/${gymId}/payments/stats`, { range: '24m', group: 'month' }),
      api.get(`/v1/gyms/${gymId}/payments`, { status: 'recorded', limit: 5 }).then(items),
      // Today's tile is built from the same list the Payments page shows for "Today", so the two always agree.
      api.get(`/v1/gyms/${gymId}/payments`, { from: t, to: t, status: 'recorded', limit: 100 }),
      // The same days of last month (1st → today's date), so "this month so far" is compared fairly.
      api.get(`/v1/gyms/${gymId}/payments`, { ...lastMonthSameDays(t), status: 'recorded', limit: 1 }).catch(() => null),
    ]);
    const tl = items(todayList).filter((p) => p.status !== 'voided');
    const today = { paise: todayList?.totals?.total_paise ?? tl.reduce((a, p) => a + (p.amount_paise || 0), 0), count: todayList?.totals?.count ?? tl.length, imported: tl.filter((p) => p.source === 'import').length };
    const pts = (st.series || []).map((x) => ({ key: String(x.start || x.period).slice(0, 7), v: x.collected_paise || 0 }));
    const cur = monthRanges(12);
    const val = (k) => pts.find((x) => x.key === k)?.v || 0;
    const keys = cur.map((r) => r.from.slice(0, 7));
    const lyKey = `${Number(t.slice(0, 4)) - 1}-${t.slice(5, 7)}`;
    const lm = lastMonth?.totals?.total_paise;
    return { labels: cur.map((r) => r.label), cur: keys.map(val), lyMonth: val(lyKey), recent, today, lastMonthPaise: typeof lm === 'number' ? lm : undefined };
  }, [gymId, canPay, refresh]);

  const s = sum.data || {};
  const n = s.numbers || s.stats || s.counts || s;
  const c = counts.data?.counts || {};
  const total = pick(n, 'total_members') ?? c.all ?? counts.data?.total;
  const active = pick(n, 'active_members', 'members.active') ?? c.active;
  const attVisits = pick(n, 'visits_today') ?? today.data?.total ?? today.data?.totals?.total;
  const attUnique = pick(n, 'checkins_today', 'today_checkins') ?? today.data?.unique_members;
  const att = attVisits ?? attUnique;
  const peak = today.data?.peak_hour ?? today.data?.peak?.hour;
  const m = money.data;
  const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
  const todayPaise = m?.today ? m.today.paise : pick(n, 'today_collected_paise');
  const monthPaise = pick(n, 'collected_month_paise') ?? (m ? m.cur[11] : undefined);
  const expiringList = items(s.expiring || s.expiring_list || s.expiring_soon || []).map(normMember);
  const regs = items(recentMembers.data).map(normMember).slice(0, 5);

  const first = (me?.name || me?.user?.name || '').split(' ')[0];
  const hour = Number(new Date().toLocaleString('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }));
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dateLine = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).replace(/,/g, '');
  const place = shortArea(gym?.area, gym?.name) || gym?.city || gym?.name || '';

  const actions = [['user-plus', 'Add member', 'addMember'], ['id-card', 'Create membership', 'assign'], can('payments.record') ? ['indian-rupee', 'Record payment', 'payment'] : null, can('checkins.manage') ? ['scan-line', 'Scan QR', 'scan'] : null, can('staff.manage') ? ['shield-plus', 'Add staff', 'staff'] : null].filter(Boolean);
  const nn = range === '3M' ? 3 : range === '6M' ? 6 : 12;
  const weekSeries = series(week.data?.by_day, dayLabel);
  const hourSeries = series(today.data?.by_hour, hourLabel);
  const monthSeries = series(month.data?.by_day, (d) => (String(d).length >= 10 ? String(Number(String(d).slice(8, 10))) : d));
  const hiHour = peak !== undefined && peak !== null ? hourSeries.findIndex((x) => x.label === hourLabel(peak)) : undefined;
  const todayIdx = weekSeries.length ? weekSeries.length - 1 : undefined;

  // Numbers the tiles share, each with a plain one-line meaning.
  const newMonth = pick(n, 'new_members_month', 'new_this_month');
  const duesPaise = pick(n, 'dues_paise') ?? 0;
  const duesCount = pick(n, 'dues_count') ?? c.dues;
  const expiring7 = pick(n, 'expiring_7d', 'expiring_count') ?? c.expiring;
  const expired = pick(n, 'expired_count') ?? c.expired;
  const renewals = pick(n, 'renewals_month', 'renewals_this_month', 'renewals');
  const tried7 = pick(n, 'expired_tried_7d') ?? 0;
  const deniedToday = pick(n, 'plan_denied_today');
  const insideNow = pick(n, 'inside_now');
  const lmPaise = m?.lastMonthPaise;
  const lmName = MON[(Number(t.slice(5, 7)) + 10) % 12];
  const mDelta = monthPaise !== undefined && lmPaise ? pct(monthPaise, lmPaise) : null;
  const toTurnedAway = () => document.getElementById('turned-away')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const ptActive = pick(n, 'pt_active_members') ?? 0;
  const ptTotal = pick(n, 'pt_members') ?? ptActive;
  const ptHint = ptActive && pick(n, 'pt_fees_paise')
    ? `active${ptTotal > ptActive ? ` of ${ptTotal}` : ''} · ${inr(n.pt_fees_paise)} in fees`
    : ptTotal > ptActive ? `active of ${ptTotal} total` : 'active members with a trainer';
  const attParts = [];
  if (attUnique && attVisits && attVisits > attUnique) attParts.push(`${attUnique} unique`);
  if (insideNow) attParts.push(`${insideNow} in gym now`);
  const attHint = attParts.length ? attParts.join(' · ') : peak !== undefined && peak !== null ? `Busiest ${hourLabel(peak)}–${hourLabel(Number(peak) + 1)}` : 'No check-ins yet';
  const activeCard = <StatCard label="Active members" value={num(active)} hint={total ? `of ${num(total)} total · ${Math.min(100, Math.round(((active || 0) / total) * 100))}%` : undefined} trend="flat" icon="user-check" onClick={list('active')} />;
  const top = canPay ? [
    <StatCard key="today" label="Collected today" value={todayPaise !== undefined ? inr(todayPaise) : '—'} trend="flat" hint={m?.today ? (m.today.count ? `${plural(m.today.count, 'payment', 'payments')}${m.today.imported ? ` · ${m.today.imported} imported` : ''}` : 'No payments yet today') : undefined} icon="indian-rupee" variant="inverse" onClick={() => nav('/admin/payments?range=today')} />,
    <StatCard key="month" label={`Collected in ${MON[Number(t.slice(5, 7)) - 1]}`} value={monthPaise !== undefined ? inr(monthPaise) : '—'} delta={mDelta !== null ? `${mDelta >= 0 ? '+' : ''}${mDelta}%` : undefined} trend={mDelta === null ? 'flat' : mDelta >= 0 ? 'up' : 'down'} hint={lmPaise ? `vs ${inr(lmPaise)} same days in ${lmName}` : 'this month so far'} icon="wallet" onClick={() => nav('/admin/payments?range=month')} />,
    <StatCard key="dues" label="Dues to collect" value={inr(duesPaise)} trend="flat" hint={duesCount ? `from ${plural(duesCount, 'member', 'members')}` : 'Nobody owes anything'} icon="hand-coins" onClick={list('dues')} />,
    <span key="active" style={{ display: 'contents' }}>{activeCard}</span>,
  ] : [
    <span key="active" style={{ display: 'contents' }}>{activeCard}</span>,
    <StatCard key="att" label="Check-ins today" value={num(att ?? 0)} hint={attHint} trend="flat" icon="scan-line" onClick={() => go('attendance')} />,
    <StatCard key="exp7" label="Plans ending in 7 days" value={num(expiring7)} hint="renew them before they lapse" trend="flat" icon="calendar-clock" onClick={list('expiring')} />,
    <StatCard key="expired" label="Expired, not renewed" value={num(expired)} hint="win them back" trend="flat" icon="calendar-x" onClick={list('expired')} />,
  ];
  const small = (canPay ? [
    ['Check-ins today', num(att ?? 0), attHint, () => go('attendance')],
    ['Plans ending in 7 days', num(expiring7), 'renew before they lapse', list('expiring')],
    ['Renewed this month', num(renewals), 'members who renewed', list('renewed_month')],
    ['New this month', num(newMonth), 'joined', list('new_month')],
    ['Came on expired plan', num(tried7), `last 7 days${deniedToday ? ` · ${deniedToday} today` : ''}`, toTurnedAway],
    ['Expired, not renewed', num(expired), 'all time · win them back', list('expired')],
    ['Personal training', num(ptActive), ptHint, list('pt')],
  ] : [
    ['New this month', num(newMonth), 'joined', list('new_month')],
    ['Renewed this month', num(renewals), 'members who renewed', list('renewed_month')],
    ['Came on expired plan', num(tried7), 'last 7 days', toTurnedAway],
    ['Frozen', num(pick(n, 'frozen_count') ?? c.frozen), 'plans on hold', list('frozen')],
    ['Personal training', num(ptActive), ptTotal > ptActive ? `active of ${ptTotal} total` : 'active members with a trainer', list('pt')],
  ]);
  // Renewals to chase: plans about to end first (still time to renew), then the ones that just ended.
  const endingSoon = expiringList.filter((x) => x.daysLeft === null || x.daysLeft === undefined || x.daysLeft >= 0).sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
  const endedRecently = expiringList.filter((x) => x.daysLeft !== null && x.daysLeft !== undefined && x.daysLeft < 0).sort((a, b) => b.daysLeft - a.daysLeft);
  const chaseRow = (x) => <MemberCard key={x.id || x.member_id} name={x.name} photo={x.photo} plan={x.plan} expiry={x.expiry} status={['active', 'expiring', 'expired', 'frozen'].includes(x.status) ? x.status : 'expiring'}
    trailing={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      {canPay && x.duePaise > 0 ? <Badge size="sm" tone="danger">{inr(x.duePaise)} due</Badge> : null}
      {x.daysLeft !== null && x.daysLeft !== undefined ? <Badge size="sm" tone={x.daysLeft < 0 ? 'danger' : x.daysLeft <= 2 ? 'warning' : 'neutral'}>{x.daysLeft < 0 ? `ended ${Math.abs(x.daysLeft)}d ago` : x.daysLeft === 0 ? 'ends today' : x.daysLeft === 1 ? 'ends tomorrow' : `${x.daysLeft}d left`}</Badge> : null}
      {x.phoneRaw ? <a href={`tel:${x.phoneRaw}`} onClick={(e) => e.stopPropagation()} aria-label={`Call ${x.name}`} title={`Call ${x.phone}`} style={{ width: 30, height: 30, display: 'grid', placeItems: 'center', borderRadius: 99, border: '1px solid var(--border-default)', color: 'var(--grey-700)' }}><Icon name="phone" size={14} /></a> : null}
    </span>}
    onClick={() => go('member', x.member_id || x.id)} />;
  const groupTitle = (txt) => <div style={{ padding: '10px 20px 4px', font: '600 12px/1.2 var(--font-sans)', color: 'var(--grey-500)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{txt}</div>;
  // 30 day labels don't fit; show 1, 5, 10, … and the last day.
  const monthAxis = monthSeries.map((x, i) => ({ ...x, label: i === 0 || i === monthSeries.length - 1 || Number(x.label) % 5 === 0 ? x.label : '' }));

  const fmtAxisInr = (v) => (v >= 1e5 ? '₹' + (v / 1e5).toFixed(1).replace(/\.0$/, '') + 'L' : v >= 1e3 ? '₹' + (v / 1e3).toFixed(0) + 'k' : '₹' + Math.round(v));
  const fmtFullInr = (v) => '₹' + Math.round(v).toLocaleString('en-IN');
  const revSlice = m ? m.cur.slice(-nn).map((v) => v / 100) : [];
  const revLabels = m ? m.labels.slice(-nn) : [];
  const revPeriodTotal = revSlice.reduce((a, b) => a + b, 0);
  const attData = attTab === 'TODAY' ? hourSeries : attTab === 'MONTH' ? monthSeries : weekSeries;
  const attHi = attTab === 'TODAY' ? (hiHour >= 0 ? hiHour : undefined) : attTab === '7D' ? todayIdx : (monthSeries.length ? monthSeries.length - 1 : undefined);
  const attTag = attTab === 'TODAY' ? 'Peak' : 'Today';
  const attSum = attData.reduce((a, x) => a + (x.value || 0), 0);
  const attAvg = attData.length ? Math.round(attSum / Math.max(1, attData.filter((x) => x.value > 0).length)) : 0;

  return <div data-screen-label="Dashboard / Overview" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <PageHeader title={greet + (first ? ', ' + first : '')} subtitle={dateLine + (place ? ' · ' + place : '')} />
    <WhatsAppDown />
    {role && role !== 'owner' ? <ShiftCard /> : null}
    <SetupChecklist />
    {mobile ? <div className="dbf-noscroll" style={{ display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'minmax(112px, 1fr)', gap: 8, marginTop: -4, overflowX: 'auto', margin: '-4px -16px 0', padding: '0 16px', scrollbarWidth: 'none' }}>
      {actions.map(([ic, l, a], i) => <button key={a} type="button" onClick={() => openAction(a)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, minHeight: 88, padding: 12, borderRadius: 'var(--box-r, 16px)', border: '1px solid ' + (i === 0 ? 'var(--grey-950)' : 'var(--border-default)'), background: i === 0 ? 'var(--grey-950)' : '#fff', color: i === 0 ? '#fff' : 'var(--grey-900)', textAlign: 'left', cursor: 'pointer' }}><span style={{ width: 32, height: 32, borderRadius: 'var(--ctl-r, 10px)', display: 'grid', placeItems: 'center', background: i === 0 ? 'rgba(255,255,255,.12)' : 'var(--grey-100)' }}><Icon name={ic} size={16} /></span><span style={{ font: '500 13px/1.2 var(--font-sans)' }}>{l}</span></button>)}
    </div> : null}
    <div style={{ display: mobile ? 'none' : 'flex', gap: 8, flexWrap: 'wrap' }}>
      {actions.map(([ic, l, a], i) => <Button key={a} variant={i === 0 ? 'primary' : 'outline'} icon={ic} onClick={() => openAction(a)}>{l}</Button>)}
    </div>
    <ErrorAlert error={sum.error || money.error} onRetry={() => { sum.reload(); money.reload(); }} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,200px),1fr))', gap: 12 }}>{top}</div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,150px),1fr))', gap: 12 }}>
      {small.map(([l, v, h, on]) => <StatCard key={l} size="sm" label={l} value={v} hint={h} onClick={on} />)}
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, alignItems: 'start' }}>
      <Panel title="Renewals to chase" pad={0} action={<Button size="sm" variant="ghost" onClick={() => nav('/admin/members?status=expiring')}>View all</Button>}>
        <div style={{ padding: '4px 0 8px' }}>{expiringList.length ? <>
          {endingSoon.length ? <>{groupTitle(`Ending soon · ${endingSoon.length}`)}{endingSoon.slice(0, 5).map(chaseRow)}</> : null}
          {endedRecently.length ? <>{groupTitle(`Ended, not renewed yet · ${endedRecently.length}`)}{endedRecently.slice(0, endingSoon.length ? 3 : 6).map(chaseRow)}</> : null}
        </> : <EmptyState compact icon="calendar-check" title="Nothing to chase" description="Plans ending in the next 7 days, or ended in the last 10, show up here." />}</div>
      </Panel>
      <AskCard />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, alignItems: 'start' }}>
      {canPay ? <Panel title="Revenue" action={<SegmentedControl size="sm" options={['3M', '6M', '12M']} value={range} onChange={setRange} />}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ font: 'var(--type-metric)', letterSpacing: 'var(--tracking-metric)' }}>{monthPaise !== undefined ? inr(monthPaise) : '—'}</span>
            <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>{MON[Number(t.slice(5, 7)) - 1]} so far{mDelta !== null ? <> · <span style={{ color: mDelta >= 0 ? 'var(--green-600)' : 'var(--red-600)', fontWeight: 550 }}>{mDelta >= 0 ? '+' : ''}{mDelta}% vs {lmName}</span></> : null}</span>
          </div>
          {m ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }} className="tabular">{range} total: <b style={{ color: 'var(--grey-900)' }}>{fmtFullInr(revPeriodTotal)}</b></span> : null}
        </div>
        {m ? <CleanLineChart height={200} labels={revLabels} data={revSlice} showAvg format={fmtFullInr} axisFormat={fmtAxisInr} /> : <div style={{ height: 200 }} />}
      </Panel> : null}
      <Panel title="Attendance" action={<SegmentedControl size="sm" options={[{ value: '7D', label: '7 days' }, { value: 'MONTH', label: 'Month' }, { value: 'TODAY', label: 'Today' }]} value={attTab} onChange={setAttTab} />}>
        <div className="dbf-ch-kpis">
          <div className="dbf-ch-kpi"><span>{attTab === 'TODAY' ? 'Check-ins today' : attTab === '7D' ? 'Last 7 days' : 'This month'}</span><b>{num(attSum)}</b></div>
          {attTab === 'TODAY' && peak !== undefined && peak !== null
            ? <div className="dbf-ch-kpi"><span>Peak hour</span><b>{hourLabel(peak)}–{hourLabel(Number(peak) + 1)}</b></div>
            : attAvg ? <div className="dbf-ch-kpi"><span>Avg / active day</span><b>{num(attAvg)}</b></div> : null}
          {insideNow ? <div className="dbf-ch-kpi"><span>In gym now</span><b>{num(insideNow)}</b></div> : null}
        </div>
        {attData.length ? <CleanBarChart height={192} data={attData} highlightIndex={attHi} highlightTag={attTag} showAvg={attTab !== 'TODAY'} format={(v) => `${v} ${v === 1 ? 'check-in' : 'check-ins'}`} axisFormat={(v) => String(Math.round(v))} />
          : <EmptyState compact icon="scan-line" title="No check-ins yet" />}
      </Panel>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, alignItems: 'start' }}>
      <LiveCrowd />
      {canPay ? <GymScoreCard /> : null}
    </div>
    <div id="turned-away" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, alignItems: 'start', scrollMarginTop: 80 }}>
      <TurnedAway range="week" limit={6} />
      <ArrivalLog maxHeight={420} />
      {can('staff.manage') ? <StaffToday /> : null}
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16 }}>
      {canPay ? <Panel title="Recent payments" pad={0} action={<Button size="sm" variant="ghost" onClick={() => go('payments')}>All payments</Button>}>
        <div style={{ padding: '8px 0' }}>{m?.recent?.length ? m.recent.map(normPayment).map((p) => <PaymentCard key={p.id} member={p.memberName} amount={p.amount} method={p.method} date={p.date} txnId={p.txn} status={p.dsStatus} source={p.source} recordedBy={p.by} onClick={() => p.memberId && go('member', p.memberId)} />) : <EmptyState compact icon="indian-rupee" title="No payments yet" />}</div>
      </Panel> : null}
      <Panel title="Newest members" pad={0} action={<Button size="sm" variant="ghost" onClick={() => go('members')}>All members</Button>}>
        <div style={{ padding: '8px 0' }}>{regs.length ? regs.map((x) => <MemberCard key={x.id} name={x.name} photo={x.photo} plan={x.plan} expiry={x.expiry} status={['active', 'expiring', 'expired', 'frozen', 'suspended'].includes(x.status) ? x.status : 'inactive'} lastVisit={x.joined ? 'joined ' + new Date(x.joined).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : undefined} onClick={() => go('member', x.id)} />) : <EmptyState compact icon="user-plus" title="No members yet" action={<Button size="sm" onClick={() => openAction('addMember')}>Add member</Button>} />}</div>
      </Panel>
    </div>
  </div>;
}
