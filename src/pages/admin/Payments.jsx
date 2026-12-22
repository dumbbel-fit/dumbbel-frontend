// Payments — ported from the design's Payments (Plans.jsx), wired to GET/POST /payments, void and receipts.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi, useDebounced } from '../../lib/hooks';
import { addDays, fmtDate, todayISO } from '../../lib/format';
import { useDash } from './AdminApp';
import { VoidModal } from './Drawers';
import { Boxed, downloadCsv, ErrorAlert, inr, Loading, notifyError, PageHeader, useIsMobile, useNotify } from './kit';
import { payment as normPayment } from './model';

const { StatCard, DataTable, SegmentedControl, SearchInput, FilterChip, Button, Badge, Icon, Avatar, Menu, EmptyState, IconButton, PaymentCard } = DS;
const ST = { paid: ['success', 'Paid'], partial: ['warning', 'Part paid'], refunded: ['neutral', 'Voided'] };
const MM = { upi: 'UPI', cash: 'Cash', card: 'Card', bank: 'Bank transfer', online: 'Online' };
const totalOf = (d) => Number(d?.totals?.collected_paise ?? d?.totals?.total_paise ?? d?.totals?.amount_paise ?? 0);
const countOf = (d) => d?.totals?.count ?? d?.summary?.count;

export default function Payments() {
  const { api } = useAuth();
  const { gymId, can, openAction, refresh, gym } = useDash();
  const isOwner = can('payments.void');
  const canRecord = can('payments.record');
  const canExport = can('reports.export');
  const notify = useNotify();
  const nav = useNavigate();
  const t = todayISO();
  const [src, setSrc] = useState('all');
  const [range, setRange] = useState(() => { const r = new URLSearchParams(window.location.search).get('range'); return ['today', '7d', 'month', '30d', 'all'].includes(r) ? r : 'month'; });
  const [method, setMethod] = useState(null);
  const [status, setStatus] = useState(null);
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 200);
  const [cursors, setCursors] = useState([null]);
  const [voiding, setVoiding] = useState(null);
  const [sheet, setSheet] = useState(null);
  const mobile = useIsMobile();
  const R = { today: ['Today', t, t], '7d': ['Last 7 days', addDays(t, -6), t], month: [new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }), t.slice(0, 8) + '01', t], '30d': ['Last 30 days', addDays(t, -29), t], all: ['All time', undefined, undefined] };
  const [label, from, to] = R[range];
  const page = cursors.length - 1;
  const params = { from, to, method: method || undefined, status: status || undefined, source: src === 'all' ? undefined : src, q: dq.trim() || undefined };
  const list = useApi(() => api.get(`/v1/gyms/${gymId}/payments`, { ...params, limit: 50, cursor: cursors[page] || undefined }), [gymId, from, to, method, status, src, dq, cursors, refresh]);
  const kpi = useApi(async () => {
    const base = { from, to, limit: 1 };
    const [all, app, sum] = await Promise.all([
      api.get(`/v1/gyms/${gymId}/payments`, base), api.get(`/v1/gyms/${gymId}/payments`, { ...base, source: 'app' }),
      api.get(`/v1/gyms/${gymId}/summary`).catch(() => ({})),
    ]);
    return { all: totalOf(all), allN: countOf(all), app: totalOf(app), voided: Number(all?.totals?.voided_paise || 0), voidedN: all?.totals?.voided_count ?? 0, dues: sum?.dues_paise ?? sum?.numbers?.dues_paise ?? sum?.dues_total_paise, duesN: sum?.dues_count ?? sum?.numbers?.dues_count };
  }, [gymId, from, to, refresh]);
  const k = kpi.data || {};
  let rows = items(list.data).map(normPayment);
  const receipt = (id) => api.download(`/v1/payments/${id}/receipt`, { format: 'pdf' }).catch((e) => notifyError(notify, e));
  const exportCsv = () => api.download(`/v1/gyms/${gymId}/payments/export.csv`, params, `payments-${from || 'all'}-${to || t}.csv`).catch((e) => notifyError(notify, e));
  const reset = () => setCursors([null]);
  useEffect(() => { setCursors([null]); }, [dq]);

  return <div data-screen-label="Dashboard / Payments">
    <PageHeader title="Payments" subtitle={`${label}${gym?.area ? ' · ' + gym.area : ''}`} actions={<>{canExport ? <Button variant="outline" icon="download" onClick={exportCsv}>Export</Button> : null}{canRecord ? <Button icon="plus" onClick={() => openAction('payment')}>Record payment</Button> : null}</>} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,160px),1fr))', gap: 12, marginBottom: 24 }}>
      <StatCard label="Collected" value={kpi.data ? inr(k.all) : '—'} hint={k.allN !== undefined ? `${k.allN} payments` : label} trend="flat" />
      <StatCard label="Pending dues" value={k.dues !== undefined ? inr(k.dues) : '—'} hint={k.duesN !== undefined ? `${k.duesN} members` : 'across all members'} trend="flat" />
      <StatCard label="Via DUMBBEL.fit" value={kpi.data ? inr(k.app) : '—'} hint={k.all ? `${Math.round((k.app / k.all) * 100)}% of collections` : 'paid in the member app'} trend="flat" />
      <StatCard label="Voided" value={kpi.data ? inr(k.voided) : '—'} hint={k.voidedN !== undefined ? `${k.voidedN} payments` : undefined} trend="flat" />
    </div>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
      <SegmentedControl value={src} onChange={(v) => { setSrc(v); reset(); }} options={[{ value: 'all', label: 'All' }, { value: 'manual', label: 'Recorded by gym' }, { value: 'app', label: 'Via DUMBBEL.fit' }, { value: 'import', label: 'Imported' }]} />
      <SearchInput value={q} onChange={setQ} placeholder="Member, phone, UTR or receipt no." style={{ width: mobile ? '100%' : 260, maxWidth: '100%' }} />
      <Menu trigger={<FilterChip label={method ? MM[method] : 'Method'} active={!!method} dropdown />} items={[{ label: 'Any method', active: !method, onClick: () => { setMethod(null); reset(); } }, ...Object.keys(MM).filter((x) => x !== 'online').map((x) => ({ label: MM[x], active: method === x, onClick: () => { setMethod(x); reset(); } }))]} />
      <Menu trigger={<FilterChip label={status ? (status === 'voided' ? 'Voided' : 'Recorded') : 'Status'} active={!!status} dropdown />} items={[{ label: 'Any status', active: !status, onClick: () => { setStatus(null); reset(); } }, { label: 'Recorded', active: status === 'recorded', onClick: () => { setStatus('recorded'); reset(); } }, { label: 'Voided', active: status === 'voided', onClick: () => { setStatus('voided'); reset(); } }]} />
      <Menu trigger={<FilterChip label={from ? (from === to ? fmtDate(from, { short: true }) : `${fmtDate(from, { short: true })} – ${fmtDate(to, { short: true })}`) : 'All time'} icon="calendar" active dropdown />} items={Object.entries(R).map(([key, [l]]) => ({ label: l, active: range === key, onClick: () => { setRange(key); reset(); } }))} />
    </div>
    <ErrorAlert error={list.error} onRetry={list.reload} />
    {list.loading && !list.data ? <Boxed><Loading /></Boxed> : !rows.length ? <Boxed><EmptyState icon="indian-rupee" title="No payments in this view" description="Try another date range or filter, or record a payment collected at the desk." action={<Button icon="plus" onClick={() => openAction('payment')}>Record payment</Button>} /></Boxed> :
      mobile ? <Boxed><div style={{ padding: '6px 0' }}>{rows.map((r) => <PaymentCard key={r.id} member={r.memberName} plan={r.plan} amount={r.amount} method={r.method} date={r.date} txnId={r.txn} status={r.dsStatus} source={r.source} recordedBy={r.by} onClick={() => setSheet(r)} />)}</div></Boxed> :
      <DataTable rows={rows} loading={list.loading} onRowClick={(r) => r.memberId && nav(`/admin/members/${r.memberId}`)} columns={[
        { key: 'member', label: 'Member', render: (r) => <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar name={r.memberName} size={28} /><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontWeight: 500 }}>{r.memberName}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{r.plan}</span></span></span> },
        { key: 'amount', label: 'Amount', align: 'right', render: (r) => <span style={{ fontWeight: 600, textDecoration: r.voided ? 'line-through' : undefined }}>{inr(r.amount_paise)}{r.duePaise ? <span style={{ display: 'block', font: 'var(--type-caption)', color: 'var(--amber-700)' }}>{inr(r.duePaise)} due</span> : null}</span> },
        { key: 'method', label: 'Method', muted: true, render: (r) => MM[r.method] || r.method },
        { key: 'date', label: 'Date', muted: true },
        { key: 'txn', label: 'Transaction ID', render: (r) => <span style={{ font: 'var(--type-mono)', fontSize: 12, color: 'var(--grey-600)' }}>{r.txn}</span> },
        { key: 'source', label: 'Source', render: (r) => (r.source === 'app' ? <Badge size="sm" tone="inverse">DUMBBEL.fit</Badge> : <Badge size="sm" tone="outline">{r.raw_source === 'import' || r.by === 'Import' ? 'Imported' : 'Gym' + (r.by ? ' · ' + r.by.split(' ')[0] : '')}</Badge>) },
        { key: 'status', label: 'Status', render: (r) => <Badge size="sm" dot tone={ST[r.dsStatus][0]}>{ST[r.dsStatus][1]}</Badge> },
        { key: 'r', label: '', align: 'right', render: (r) => <span onClick={(e) => e.stopPropagation()} style={{ display: 'inline-flex', gap: 2 }}>{!r.voided ? <Button size="sm" variant="ghost" icon="file-text" onClick={() => receipt(r.id)}>Receipt</Button> : null}{isOwner && !r.voided ? <Menu align="right" trigger={<IconButton icon="ellipsis" size="sm" label="Payment actions" />} items={[{ label: 'Void payment', icon: 'circle-x', danger: true, onClick: () => setVoiding(r) }]} /> : null}</span> },
      ]} />}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 14, font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="info" size={13} />Payments made in the member app are reconciled automatically. If staff also record one, we flag it as a possible duplicate before it’s counted.</span>
      <span style={{ display: 'flex', gap: 6 }}><Button size="sm" variant="outline" icon="chevron-left" disabled={page === 0} onClick={() => setCursors(cursors.slice(0, -1))}></Button><Button size="sm" variant="outline" icon="chevron-right" disabled={!list.data?.next_cursor} onClick={() => setCursors([...cursors, list.data.next_cursor])}></Button></span>
    </div>
    {sheet ? <DS.Modal title={`${inr(sheet.amount_paise)} · ${sheet.memberName}`} description={`${MM[sheet.method] || sheet.method} · ${sheet.date}${sheet.txn ? ' · ' + sheet.txn : ''}`} onClose={() => setSheet(null)} footer={<>{isOwner && !sheet.voided ? <Button variant="ghost" icon="circle-x" onClick={() => { setVoiding(sheet); setSheet(null); }}>Void</Button> : null}<span style={{ flex: 1 }} />{sheet.memberId ? <Button variant="secondary" onClick={() => nav(`/admin/members/${sheet.memberId}`)}>Member</Button> : null}{!sheet.voided ? <Button icon="file-text" onClick={() => receipt(sheet.id)}>Receipt</Button> : null}</>}><span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><Badge dot tone={ST[sheet.dsStatus][0]}>{ST[sheet.dsStatus][1]}</Badge>{sheet.duePaise ? <span style={{ font: '600 14px/1.2 var(--font-sans)', color: 'var(--amber-700)' }}>{inr(sheet.duePaise)} still due{sheet.plan ? ` on ${sheet.plan}` : ''}</span> : null}{sheet.voided && sheet.void_reason ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{sheet.void_reason}</span> : null}</span></DS.Modal> : null}
    {voiding ? <VoidModal payment={voiding} onClose={() => setVoiding(null)} onDone={() => { setVoiding(null); list.reload(true); kpi.reload(true); }} /> : null}
  </div>;
}
