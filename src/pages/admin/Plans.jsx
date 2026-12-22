// Membership plans — ported from the design's Plans.jsx (API v1.1 plan fields).
import { useState } from 'react';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { toPaise } from '../../lib/format';
import { useDash } from './AdminApp';
import { Boxed, ErrorAlert, inr, Loading, Muted, notifyError, PageHeader, useIsMobile, useNotify } from './kit';

const { Button, Badge, DataTable, SegmentedControl, Drawer, Input, Select, Switch, Menu, IconButton, Alert, EmptyState, Textarea, FilterChip } = DS;
const PRESET = { Daily: 1, Weekly: 7, Monthly: 30, Quarterly: 90, 'Half-yearly': 180, Yearly: 365 };
const typeOf = (d) => Object.keys(PRESET).find((k) => PRESET[k] === d) || 'Custom';

const FAC = ['Strength', 'Cardio', 'Group classes', 'Steam', 'Locker', 'Personal training', 'Parking', 'Shower', 'Zumba', 'Yoga'];
const rup = (p) => (p === null || p === undefined ? '' : String(p / 100));

function PlanDrawer({ plan, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const mobile = useIsMobile();
  const [f, setF] = useState(() => ({
    name: plan?.name || '', description: plan?.description || '', type: plan ? typeOf(plan.duration_days) : 'Monthly', days: String(plan?.duration_days || 30),
    price: rup(plan?.price_paise), offer: rup(plan?.offer_price_paise), join: rup(plan?.joining_fee_paise), gst: plan?.gst_mode || 'inclusive', gstRate: String(plan?.gst_rate ?? 18),
    fac: plan?.facilities || ['Strength', 'Cardio'], freezeAllowed: plan?.freeze_allowed ?? true, maxFreeze: plan?.max_freeze_days != null ? String(plan.max_freeze_days) : '',
    cancel: plan?.cancellation_policy || '', refund: plan?.refund_policy || '', order: plan?.sort_order ?? '', active: plan ? plan.active !== false : true,
  }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const money = (k) => (v) => set(k)(v.replace(/[^\d.]/g, ''));
  const dur = f.type === 'Custom' ? Number(f.days) : PRESET[f.type];
  const save = async () => {
    setBusy(true); setErr(null);
    const body = {
      name: f.name.trim(), description: f.description || null, duration_days: dur, price_paise: toPaise(f.price),
      offer_price_paise: f.offer === '' ? null : toPaise(f.offer), joining_fee_paise: f.join === '' ? 0 : toPaise(f.join),
      gst_mode: f.gst === 'none' ? 'inclusive' : f.gst, gst_rate: f.gst === 'none' ? 0 : Number(f.gstRate) || 0, facilities: f.fac,
      freeze_allowed: f.freezeAllowed, max_freeze_days: f.freezeAllowed && f.maxFreeze !== '' ? Number(f.maxFreeze) : null,
      cancellation_policy: f.cancel || null, refund_policy: f.refund || null, sort_order: f.order === '' ? null : Number(f.order),
    };
    try {
      if (plan?.id) await api.patch(`/v1/gyms/${gymId}/plans/${plan.id}`, { ...body, active: f.active });
      else { const r = await api.post(`/v1/gyms/${gymId}/plans`, body); const id = r.id || r.plan?.id; if (!f.active && id) await api.patch(`/v1/gyms/${gymId}/plans/${id}`, { active: false }); }
      notify({ title: plan?.id ? 'Plan updated' : 'Plan created', message: `${body.name} · ${inr(body.offer_price_paise ?? body.price_paise)} · ${dur} days` });
      onDone();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const valid = f.name.trim() && dur > 0 && f.price !== '' && !(f.offer !== '' && Number(f.offer) > Number(f.price));
  return <Drawer title={plan?.id ? 'Edit plan' : 'Create plan'} subtitle="Shown to members at renewal and in your gym profile" width={520} onClose={onClose}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!valid} onClick={save}>{plan?.id ? 'Save plan' : 'Create plan'}</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {err ? <Alert tone="danger">{err.message}</Alert> : null}
      <Input label="Plan name" value={f.name} onChange={set('name')} placeholder="Couple Quarterly" autoFocus />
      <Textarea label="Description" rows={2} value={f.description} onChange={set('description')} placeholder="Two members, one billing. Strength, cardio and group classes." />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
        <Select label="Duration" value={f.type} onChange={(v) => setF((s) => ({ ...s, type: v, days: PRESET[v] ? String(PRESET[v]) : s.days }))} options={[...Object.keys(PRESET), 'Custom']} />
        {f.type === 'Custom' ? <Input label="Days" value={f.days} onChange={(v) => set('days')(v.replace(/\D/g, ''))} inputMode="numeric" suffix="days" /> : <Input label="Validity" value={String(PRESET[f.type])} suffix="days" readOnly />}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
        <Input label="Price" icon="indian-rupee" value={f.price} onChange={money('price')} inputMode="decimal" />
        <Input label="Offer price" icon="indian-rupee" value={f.offer} onChange={money('offer')} inputMode="decimal" placeholder="Optional" error={f.offer !== '' && Number(f.offer) > Number(f.price) ? 'Above price' : undefined} />
        <Input label="Joining fee" icon="indian-rupee" value={f.join} onChange={money('join')} inputMode="decimal" placeholder="0" style={mobile ? { gridColumn: 'span 2' } : undefined} />
      </div>
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', marginTop: -8 }}>The joining fee applies only to a member’s first membership.</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: 12 }}>
        <Select label="Tax" value={f.gst} onChange={set('gst')} options={[{ value: 'inclusive', label: 'GST included in price' }, { value: 'exclusive', label: 'GST added at checkout' }, { value: 'none', label: 'No tax' }]} />
        {f.gst !== 'none' ? <Input label="GST rate" value={f.gstRate} onChange={(v) => set('gstRate')(v.replace(/\D/g, ''))} suffix="%" inputMode="numeric" /> : <span />}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Included facilities</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{FAC.map((x) => <FilterChip key={x} label={x} active={f.fac.includes(x)} onClick={() => set('fac')(f.fac.includes(x) ? f.fac.filter((y) => y !== x) : [...f.fac, x])} />)}</div></div>
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))', gap: 12, alignItems: 'end' }}>
        <Switch checked={f.freezeAllowed} onChange={set('freezeAllowed')} label="Freezing allowed" style={{ height: 40 }} />
        {f.freezeAllowed ? <Input label="Max freeze days" value={f.maxFreeze} onChange={(v) => set('maxFreeze')(v.replace(/\D/g, ''))} placeholder="Gym default" suffix="days" inputMode="numeric" /> : <span />}
      </div>
      <Select label="Cancellation" value={f.cancel} onChange={set('cancel')} placeholder="Not specified" options={[{ value: 'none', label: 'Non-cancellable' }, { value: '7d', label: 'Cancel within 7 days of start' }, { value: 'any', label: 'Cancel any time' }]} />
      <Select label="Refund" value={f.refund} onChange={set('refund')} placeholder="Not specified" options={[{ value: 'none', label: 'No refunds' }, { value: 'pro_rated', label: 'Pro-rated, minus joining fee' }, { value: 'full_7d', label: 'Full refund within 7 days' }]} />
      <Input label="Display order" value={String(f.order)} onChange={(v) => set('order')(v.replace(/\D/g, ''))} inputMode="numeric" hint="Lower shows first" />
      <Switch checked={f.active} onChange={set('active')} label="Active" description="Inactive plans stay on existing memberships but can’t be sold" />
      <Alert tone="info">Changing a plan’s price only affects new sales and renewals. Existing members keep what they paid.</Alert>
    </div>
  </Drawer>;
}

export default function Plans() {
  const { api } = useAuth();
  const { gymId, can, refresh } = useDash();
  const isOwner = can('plans.manage');
  const notify = useNotify();
  const mobile = useIsMobile();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/plans`, { include_inactive: true }), [gymId, refresh]);
  const [open, setOpen] = useState(null);
  const [view, setView] = useState(() => { try { return localStorage.getItem('dumbbel.plans.view') || 'grid'; } catch { return 'grid'; } });
  const pickView = (v) => { setView(v); try { localStorage.setItem('dumbbel.plans.view', v); } catch { /* */ } };
  const plans = items(q.data).slice().sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
  const activeN = plans.filter((p) => p.active !== false).length;
  const memCount = (p) => (p ? p.active_members ?? p.members_count ?? p.members : undefined);
  const popular = plans.filter((p) => p.active !== false).reduce((best, p) => ((memCount(p) || 0) > (memCount(best) || 0) ? p : best), null);
  const toggle = async (p) => { try { await api.patch(`/v1/gyms/${gymId}/plans/${p.id}`, { active: p.active === false }); notify({ title: p.active === false ? 'Plan activated' : 'Plan marked inactive', message: p.name }); q.reload(true); } catch (e) { notifyError(notify, e); } };

  return <div data-screen-label="Dashboard / Plans">
    <PageHeader title="Membership plans" subtitle={q.data ? `${plans.length} ${plans.length === 1 ? "plan" : "plans"} · ${activeN} active` : ' '} actions={<>{!mobile && plans.length ? <SegmentedControl size="sm" value={view} onChange={pickView} options={[{ value: 'grid', label: 'Grid' }, { value: 'table', label: 'Table' }]} /> : null}{isOwner ? <Button icon="plus" onClick={() => setOpen('new')}>Create plan</Button> : null}</>} />
    <ErrorAlert error={q.error} onRetry={q.reload} />
    {q.loading && !q.data ? <Boxed><Loading /></Boxed> : !plans.length ? <Boxed><EmptyState icon="layers" title="No plans yet" description="Create plans like Monthly, Quarterly or Yearly to assign to members." action={isOwner ? <Button icon="plus" onClick={() => setOpen('new')}>Create plan</Button> : null} /></Boxed> : <>
      {mobile || view === 'grid' ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,250px),1fr))', gap: 12 }}>
        {plans.map((p) => { const pop = popular && popular.id === p.id && (memCount(p) || 0) > 0; return <div key={p.id} onClick={isOwner ? () => setOpen(p) : undefined} style={{ cursor: isOwner ? 'pointer' : 'default', background: pop ? 'var(--grey-950)' : '#fff', color: pop ? '#fff' : 'inherit', border: '1px solid ' + (pop ? 'var(--grey-950)' : 'var(--border-default)'), borderRadius: 'var(--radius-lg)', padding: mobile ? 18 : 20, display: 'flex', flexDirection: 'column', gap: mobile ? 12 : 16, opacity: p.active === false ? 0.6 : 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><span style={{ font: '600 16px/1.2 var(--font-sans)', minWidth: 0 }}>{p.name}</span><span style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none' }}>{pop ? <Badge tone="inverse" style={{ background: '#fff', color: '#000' }}>Most chosen</Badge> : p.active === false ? <Badge size="sm" tone="neutral">Inactive</Badge> : null}{isOwner ? <span onClick={(e) => e.stopPropagation()}><Menu align="right" trigger={<IconButton icon="ellipsis" label="Plan actions" size="sm" variant={pop ? 'inverse' : undefined} />} items={[{ label: 'Edit plan', icon: 'pencil', onClick: () => setOpen(p) }, { label: 'Duplicate', icon: 'copy', onClick: () => setOpen({ ...p, id: undefined, name: p.name + ' (copy)', __dup: true }) }, { label: p.active !== false ? 'Mark inactive' : 'Activate', icon: p.active !== false ? 'eye-off' : 'eye', onClick: () => toggle(p) }]} /></span> : null}</span></div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><span style={{ font: 'var(--type-metric)', letterSpacing: 'var(--tracking-metric)' }}>{inr(p.effective_price_paise ?? p.offer_price_paise ?? p.price_paise)}</span>{p.offer_price_paise != null && p.offer_price_paise < p.price_paise ? <span style={{ font: 'var(--type-body-s)', textDecoration: 'line-through', opacity: 0.5 }}>{inr(p.price_paise)}</span> : null}</div>
          <span style={{ font: 'var(--type-body-s)', opacity: 0.64 }}>{p.duration_days} days · {p.joining_fee_paise ? inr(p.joining_fee_paise) + ' joining' : 'No joining fee'} · {p.gst_mode === 'exclusive' ? `+ ${p.gst_rate ?? 18}% GST` : 'incl. GST'}</span>
          {p.facilities?.length ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{p.facilities.map((x) => <span key={x} style={{ padding: '4px 8px', borderRadius: 'var(--badge-r, 99px)', background: pop ? 'rgba(255,255,255,.1)' : 'var(--grey-100)', font: '500 12px/1 var(--font-sans)' }}>{x}</span>)}</div> : null}
          <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: '1px solid ' + (pop ? 'rgba(255,255,255,.12)' : 'var(--border-subtle)'), font: 'var(--type-body-s)', display: 'flex', justifyContent: 'space-between' }}><span style={{ opacity: 0.64 }}>Active members</span><span style={{ fontWeight: 600 }}>{memCount(p) ?? '—'}</span></div>
        </div>; })}
      </div> : null}
      {mobile || view === 'grid' ? null : <DataTable rows={plans} onRowClick={isOwner ? (r) => setOpen(r) : undefined} columns={[
        { key: 'name', label: 'Plan', render: (r) => <span style={{ fontWeight: 500 }}>{r.name}</span> },
        { key: 'type', label: 'Type', muted: true, render: (r) => typeOf(r.duration_days) },
        { key: 'days', label: 'Validity', muted: true, render: (r) => (r.duration_days === 1 ? '1 day' : r.duration_days + ' days') },
        { key: 'price', label: 'Price', align: 'right', render: (r) => inr(r.price_paise) },
        { key: 'offer', label: 'Offer', align: 'right', render: (r) => (r.offer_price_paise != null ? inr(r.offer_price_paise) : <Muted />) },
        { key: 'join', label: 'Joining', align: 'right', render: (r) => (r.joining_fee_paise ? inr(r.joining_fee_paise) : <Muted />) },
        { key: 'members', label: 'Members', align: 'right', render: (r) => memCount(r) ?? <Muted /> },
        { key: 'active', label: 'Status', render: (r) => <Badge size="sm" dot tone={r.active !== false ? 'success' : 'neutral'}>{r.active !== false ? 'Active' : 'Inactive'}</Badge> },
        { key: 'x', label: '', render: (r) => (isOwner ? <span onClick={(e) => e.stopPropagation()}><Menu align="right" trigger={<IconButton icon="ellipsis" label="Plan actions" size="sm" />} items={[{ label: 'Edit plan', icon: 'pencil', onClick: () => setOpen(r) }, { label: 'Duplicate', icon: 'copy', onClick: () => setOpen({ ...r, id: undefined, name: r.name + ' (copy)', __dup: true }) }, { label: r.active !== false ? 'Mark inactive' : 'Activate', icon: r.active !== false ? 'eye-off' : 'eye', onClick: () => toggle(r) }]} /></span> : null) },
      ]} />}
    </>}
    {open ? <PlanDrawer plan={open === 'new' || open.__dup ? (open.__dup ? { ...open, id: undefined } : null) : open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); q.reload(true); }} /> : null}
  </div>;
}
