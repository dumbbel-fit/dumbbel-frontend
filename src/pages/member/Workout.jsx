// Member workout plan: a few questions → a weekly plan with warm-up, exercises (sets × reps, rest), cardio and
// cool-down; tick sets, mark the workout done, open any exercise for steps, coaching cues, swap and media.
// Exercise media (GIFs) shows only when the server has licensed media switched on; otherwise a clean placeholder.
import { useEffect, useMemo, useState } from 'react';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { useIsMobile, useNotify } from '../admin/kit';

const { Button, Icon, Alert, Spinner, Modal, BottomSheet, Input, SegmentedControl } = DS;

const BLUE = '#131313';
const card = { background: '#FFFFFF', borderRadius: 16, border: '1px solid #E2E4EA' };
const cap = { font: '600 12px/1.3 var(--font-sans)', letterSpacing: '.02em', textTransform: 'uppercase', color: '#8E8E93' };
const secs = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min` : `${s} s`);

function Sheet({ title, onClose, children, footer }) {
  const mobile = useIsMobile();
  return mobile ? <BottomSheet open onClose={onClose} title={title} footer={footer}>{children}</BottomSheet> : <Modal open onClose={onClose} title={title} footer={footer} width={560}>{children}</Modal>;
}

const Chip = ({ on, onClick, children, sub }) => <button type="button" onClick={onClick} style={{
  display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, textAlign: 'left', padding: '12px 14px', borderRadius: 14, cursor: 'pointer',
  border: on ? `2px solid ${BLUE}` : '1px solid rgba(60,60,67,.18)', background: on ? 'rgba(0,122,255,.06)' : '#fff', font: '600 15px/1.25 var(--font-sans)', color: 'var(--grey-900)' }}>
  {children}{sub ? <span style={{ font: '400 12.5px/1.35 var(--font-sans)', color: '#8E8E93' }}>{sub}</span> : null}</button>;

const GOAL_HINT = { lose_fat: 'Burn fat, keep muscle', build_strength: 'Lift heavier', gain_muscle: 'Build size and shape', stay_fit: 'Feel good, stay healthy', improve_stamina: 'Last longer, breathe easier' };

// ------------------------------------------------------------------------------------------------ setup
function Setup({ data, onSaved, onCancel }) {
  const { api } = useAuth();
  const p = data.profile || {};
  const o = data.options;
  const [f, setF] = useState({ height_cm: p.height_cm ?? '', weight_kg: p.weight_kg ?? '', age: p.age ?? '', gender: data.gender || '', goal: p.goal || '', experience: p.experience || '',
    days_per_week: p.days_per_week || 3, session_min: p.session_min || 45, place: p.place || '', conditions: p.conditions || [] });
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const num = (v) => String(v).replace(/[^\d.]/g, '');
  const bmi = f.height_cm && f.weight_kg ? (Number(f.weight_kg) / ((Number(f.height_cm) / 100) ** 2)).toFixed(1) : null;
  const steps = [
    { t: 'About you', ok: Number(f.height_cm) >= 120 && Number(f.height_cm) <= 230 && Number(f.weight_kg) >= 30 && Number(f.weight_kg) <= 250 && Number(f.age) >= 13 && Number(f.age) <= 90 },
    { t: 'Your goal', ok: !!f.goal }, { t: 'Your experience', ok: !!f.experience }, { t: 'Your week', ok: !!f.days_per_week && !!f.session_min },
    { t: 'Where you train', ok: !!f.place }, { t: 'Health', ok: true }];
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api.put('/v1/me/workout/profile', { height_cm: Number(f.height_cm), weight_kg: Number(f.weight_kg), age: Number(f.age), goal: f.goal, experience: f.experience,
        days_per_week: Number(f.days_per_week), session_min: Number(f.session_min), place: f.place, conditions: f.conditions, gender: f.gender || null });
      onSaved(r);
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const toggleCond = (v) => set('conditions', f.conditions.includes(v) ? f.conditions.filter((x) => x !== v) : [...f.conditions, v]);
  const s = steps[step];
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      {step > 0 ? <button type="button" onClick={() => setStep(step - 1)} aria-label="Back" style={{ border: 'none', background: 'none', padding: 4, cursor: 'pointer', color: BLUE, display: 'flex' }}><Icon name="chevron-left" size={22} /></button> : null}
      <span style={{ flex: 1, height: 4, borderRadius: 99, background: 'rgba(120,120,128,.16)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${((step + 1) / steps.length) * 100}%`, background: BLUE, transition: 'width .3s' }} /></span>
      <span style={{ font: '500 13px/1 var(--font-sans)', color: '#8E8E93' }}>{step + 1} / {steps.length}</span>
    </div>
    <h2 style={{ margin: 0, font: '700 28px/1.15 var(--font-display)' }}>{s.t}</h2>
    {step === 0 ? <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10 }}>
        <Input label="Height (cm)" value={String(f.height_cm)} onChange={(v) => set('height_cm', num(v))} inputMode="decimal" placeholder="170" />
        <Input label="Weight (kg)" value={String(f.weight_kg)} onChange={(v) => set('weight_kg', num(v))} inputMode="decimal" placeholder="70" />
      </div>
      <Input label="Age" value={String(f.age)} onChange={(v) => set('age', num(v).replace('.', ''))} inputMode="numeric" placeholder="28" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ font: '500 13px/1.3 var(--font-sans)' }}>Gender (optional)</span>
        <SegmentedControl fullWidth value={f.gender} onChange={(v) => set('gender', v)} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} /></div>
      {bmi ? <span style={{ font: 'var(--type-body-s)', color: '#8E8E93' }}>BMI {bmi}. We use it to keep cardio easy on your joints if needed.</span> : null}
    </div> : null}
    {step === 1 ? <div style={{ display: 'grid', gap: 8 }}>{o.goals.map((g) => <Chip key={g.value} on={f.goal === g.value} onClick={() => set('goal', g.value)} sub={GOAL_HINT[g.value]}>{g.label}</Chip>)}</div> : null}
    {step === 2 ? <div style={{ display: 'grid', gap: 8 }}>{o.levels.map((g) => <Chip key={g.value} on={f.experience === g.value} onClick={() => set('experience', g.value)} sub={g.hint}>{g.label}</Chip>)}</div> : null}
    {step === 3 ? <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '500 14px/1.3 var(--font-sans)' }}>Days a week</span>
        <SegmentedControl fullWidth value={String(f.days_per_week)} onChange={(v) => set('days_per_week', Number(v))} options={o.days_per_week.map((d) => ({ value: String(d), label: String(d) }))} /></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '500 14px/1.3 var(--font-sans)' }}>Time per workout</span>
        <SegmentedControl fullWidth value={String(f.session_min)} onChange={(v) => set('session_min', Number(v))} options={o.session_min.map((d) => ({ value: String(d), label: `${d}m` }))} /></div>
    </div> : null}
    {step === 4 ? <div style={{ display: 'grid', gap: 8 }}>{o.places.map((g) => <Chip key={g.value} on={f.place === g.value} onClick={() => set('place', g.value)}
      sub={{ gym: 'Machines, barbells, dumbbells, cables', home: 'A pair of dumbbells and a bench or chair', bodyweight: 'Nothing but your body (a sturdy table helps)' }[g.value]}>{g.label}</Chip>)}</div> : null}
    {step === 5 ? <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span style={{ font: 'var(--type-body-s)', color: '#6E6E73' }}>Tick anything that applies. We pick safer exercises and add notes. Leave empty if none.</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 8 }}>{o.conditions.map((g) => <Chip key={g.value} on={f.conditions.includes(g.value)} onClick={() => toggleCond(g.value)}>{g.label}</Chip>)}</div>
      {f.conditions.includes('pregnant') ? <Alert tone="warning">During pregnancy please follow a plan from your doctor or a prenatal trainer. We won’t make one automatically.</Alert> : null}
      {f.conditions.some((c) => ['heart', 'high_bp'].includes(c)) ? <Alert tone="info">Please get your doctor’s OK before starting. Your plan will keep effort moderate.</Alert> : null}
    </div> : null}
    {err ? <Alert tone="danger">{err.message}</Alert> : null}
    <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
      {onCancel ? <Button variant="secondary" onClick={onCancel}>Cancel</Button> : null}
      <span style={{ flex: 1 }} />
      {step < steps.length - 1 ? <Button shape="pill" disabled={!s.ok} onClick={() => setStep(step + 1)} iconRight="chevron-right">Next</Button>
        : <Button shape="pill" loading={busy} icon="sparkles" onClick={save}>Create my plan</Button>}
    </div>
  </div>;
}

// ------------------------------------------------------------------------------------------------ media
export function ExerciseMedia({ e, size = 64, big = false, attribution }) {
  const [broken, setBroken] = useState(null);
  if (e?.gif_url && broken !== e.gif_url) {
    return <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center', flex: 'none' }}>
      <img src={big ? e.gif_url : (e.thumb_url || e.gif_url)} alt={e.name} loading="lazy" decoding="async" width={big ? undefined : size} height={big ? undefined : size} onError={() => setBroken(e.gif_url)}
        style={{ width: big ? '100%' : size, maxWidth: big ? 380 : undefined, height: big ? 'auto' : size, aspectRatio: '1 / 1', objectFit: 'contain', borderRadius: big ? 18 : 12, background: '#fff', border: '1px solid rgba(60,60,67,.12)' }} />
      {big && attribution ? <span style={{ font: '400 11px/1.3 var(--font-sans)', color: '#8E8E93', textAlign: 'center' }}>Exercise media {attribution}</span> : null}
    </div>;
  }
  const label = e?.target ? e.target : (e?.body_part || '');
  return <div aria-hidden style={{ width: big ? '100%' : size, aspectRatio: '1 / 1', maxHeight: big ? 220 : undefined, borderRadius: big ? 18 : 12, flex: 'none',
    background: 'linear-gradient(160deg, #EEF4FF, #E8E8ED)', display: 'grid', placeItems: 'center', color: '#5B6B8C' }}>
    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: big ? 8 : 2 }}>
      <Icon name={e?.mode === 'cardio' || e?.pattern?.startsWith('cardio') ? 'activity' : e?.pattern?.startsWith('stretch') ? 'footprints' : 'dumbbell'} size={big ? 44 : Math.round(size * 0.38)} />
      {big || size >= 64 ? <span style={{ font: `600 ${big ? 13 : 10}px/1.1 var(--font-sans)`, textTransform: 'capitalize', textAlign: 'center', padding: '0 4px' }}>{label}</span> : null}
    </span>
  </div>;
}

// ------------------------------------------------------------------------------------------------ exercise detail
function ExerciseSheet({ e, day, attribution, onClose, onChanged }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [lang, setLang] = useState('en');
  const [alts, setAlts] = useState(null);
  const [busy, setBusy] = useState(null);
  const full = useApi(() => (e.id ? api.get(`/v1/exercises/${e.id}`) : Promise.resolve(null)), [e.id]);
  const x = { ...(full.data || {}), ...e };
  const steps = lang === 'hi' && x.steps_hi?.length ? x.steps_hi : x.steps || [];
  const loadAlts = async () => { setBusy('alts'); try { setAlts((await api.get('/v1/me/workout/alternatives', { day, slot: e.slot })).items); } catch (err) { notify({ tone: 'danger', title: 'Couldn’t load', message: err.message }); } finally { setBusy(null); } };
  const swap = async (a) => { setBusy(a.id); try { const r = await api.post('/v1/me/workout/swap', { day, slot: e.slot, exercise_id: a.id }); notify({ title: 'Exercise swapped', message: a.name }); onChanged(r); onClose(); } catch (err) { notify({ tone: 'danger', title: 'Couldn’t swap', message: err.message }); } finally { setBusy(null); } };
  const d = e.dose;
  return <Sheet title={x.name} onClose={onClose}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ExerciseMedia e={x} big attribution={attribution} />
      {d ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
        {[['Sets', d.sets], [d.seconds ? 'Hold' : 'Reps', d.seconds ? `${d.seconds} s` : d.reps], ['Rest', secs(d.rest_sec)]].map(([k, v]) =>
          <div key={k} style={{ background: '#F2F2F7', borderRadius: 14, padding: '10px 12px' }}><div style={{ font: 'var(--type-caption)', color: '#8E8E93' }}>{k}</div><div style={{ font: '700 20px/1.2 var(--font-display)' }}>{v}</div></div>)}
      </div> : null}
      {d?.effort ? <span style={{ font: 'var(--type-body-s)', color: '#3C3C43' }}><b>Effort:</b> {d.effort}</span> : null}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {[x.target, ...(x.secondary || [])].filter(Boolean).slice(0, 5).map((m, i) => <span key={m + i} style={{ padding: '4px 10px', borderRadius: 99, background: i ? '#F2F2F7' : 'rgba(0,122,255,.1)', color: i ? '#3C3C43' : BLUE, font: '600 12px/1.3 var(--font-sans)', textTransform: 'capitalize' }}>{m}</span>)}
        {x.equipment ? <span style={{ padding: '4px 10px', borderRadius: 99, background: '#F2F2F7', font: '500 12px/1.3 var(--font-sans)', textTransform: 'capitalize' }}>{x.equipment}</span> : null}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={cap}>How to do it</span>
        {x.steps_hi?.length ? <SegmentedControl size="sm" value={lang} onChange={setLang} options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'हिन्दी' }]} /> : null}
      </div>
      {full.loading && !steps.length ? <Spinner /> : <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, font: '400 15px/1.5 var(--font-sans)' }}>{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
      {x.cues?.length ? <div style={{ background: '#F2F2F7', borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={cap}>Coach tips</span>
        {x.cues.map((c) => <span key={c} style={{ display: 'flex', gap: 8, font: '400 14px/1.45 var(--font-sans)' }}><Icon name="check" size={16} color="#DFBE63" />{c}</span>)}
      </div> : null}
      {e.slot && day != null ? (alts ? <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={cap}>Swap for</span>
        {alts.length ? alts.map((a) => <button key={a.id} type="button" onClick={() => swap(a)} disabled={!!busy} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, border: '1px solid rgba(60,60,67,.14)', background: '#fff', cursor: 'pointer', textAlign: 'left' }}>
          <ExerciseMedia e={a} size={48} /><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', font: '600 15px/1.25 var(--font-sans)' }}>{a.name}</b><span style={{ font: 'var(--type-caption)', color: '#8E8E93', textTransform: 'capitalize' }}>{a.equipment} · {a.target}</span></span>
          {busy === a.id ? <Spinner size={16} /> : <Icon name="chevron-right" size={18} color="#C7C7CC" />}</button>) : <span style={{ font: 'var(--type-body-s)', color: '#8E8E93' }}>No other exercise fits your equipment and health answers.</span>}
      </div> : <Button variant="secondary" shape="pill" icon="repeat" loading={busy === 'alts'} onClick={loadAlts}>Swap this exercise</Button>) : null}
    </div>
  </Sheet>;
}

// ------------------------------------------------------------------------------------------------ one workout
function SetTicks({ n, done, onSet }) {
  return <span style={{ display: 'flex', gap: 6 }}>{Array.from({ length: n }).map((_, i) => <button key={i} type="button" aria-label={`Set ${i + 1}`} onClick={(ev) => { ev.stopPropagation(); onSet(done > i ? i : i + 1); }}
    style={{ width: 28, height: 28, borderRadius: 99, border: done > i ? 'none' : '1.5px solid #C7C7CC', background: done > i ? '#DFBE63' : '#fff', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer', font: '600 12px/1 var(--font-sans)' }}>
    {done > i ? <Icon name="check" size={14} /> : <span style={{ color: '#8E8E93' }}>{i + 1}</span>}</button>)}</span>;
}

function DayView({ d, plan, attribution, onOpen, onChanged }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
  if (d.rest) {
    return <div style={{ ...card, padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span style={{ width: 48, height: 48, borderRadius: 14, background: '#F2F2F7', display: 'grid', placeItems: 'center' }}><Icon name="moon" size={22} /></span>
      <b style={{ font: '700 22px/1.2 var(--font-display)' }}>{d.title}</b>
      {d.tips.map((t) => <span key={t} style={{ display: 'flex', gap: 8, font: '400 15px/1.45 var(--font-sans)', color: '#3C3C43' }}><Icon name="check" size={16} color="#DFBE63" />{t}</span>)}
    </div>;
  }
  const setSets = async (e, n) => { try { onChanged(await api.post('/v1/me/workout/sets', { day: d.index, slot: e.slot, sets_done: n })); } catch (err) { notify({ tone: 'danger', title: 'Couldn’t save', message: err.message }); } };
  const done = async (v) => { setBusy(true); try { onChanged(await api.post(`/v1/me/workout/days/${d.index}/done`, { done: v })); if (v) notify({ title: 'Workout done 💪', message: 'Nice work. Rest well.' }); } catch (err) { notify({ tone: 'danger', title: 'Couldn’t save', message: err.message }); } finally { setBusy(false); } };
  const row = { display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', cursor: 'pointer', textAlign: 'left', border: 'none', background: 'none', width: '100%' };
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <div style={{ ...card, padding: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={cap}>{d.weekday}{d.is_today ? ' · Today' : ''}</span>
      <b style={{ font: '700 24px/1.2 var(--font-display)' }}>{d.title}</b>
      <span style={{ font: 'var(--type-body-s)', color: '#6E6E73' }}>About {d.minutes} min · {d.exercises.length} exercises · {d.focus.map((f) => f.charAt(0).toUpperCase() + f.slice(1)).join(', ')}</span>
      {d.done ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#DFBE63', font: '600 14px/1.3 var(--font-sans)' }}><Icon name="circle-check" size={18} />Done</span> : null}
    </div>
    <div style={{ ...card, overflow: 'hidden' }}>
      <div style={{ padding: '14px 14px 4px' }}><span style={cap}>1 · Warm-up · 8 min</span></div>
      {d.warmup.map((w, i) => <button key={i} type="button" disabled={!w.id} onClick={() => w.id && onOpen(w)} style={{ ...row, padding: '8px 14px', cursor: w.id ? 'pointer' : 'default', font: '400 15px/1.4 var(--font-sans)', color: 'inherit' }}>
        <ExerciseMedia e={{ ...w, mode: w.minutes ? 'cardio' : undefined }} size={52} />
        <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 600 }}>{w.name}</b>{w.minutes ? ` · ${w.minutes} min` : w.reps ? ` · ${/^\d+$/.test(String(w.reps)) ? `${w.reps} reps` : w.reps}` : ''}{w.note ? <span style={{ display: 'block', font: 'var(--type-caption)', color: '#8E8E93' }}>{w.note}{w.of ? ` (${w.of})` : ''}</span> : null}</span>
        {w.id ? <Icon name="chevron-right" size={16} color="#C7C7CC" /> : null}</button>)}
      <div style={{ height: 8 }} />
    </div>
    <div style={{ ...card, overflow: 'hidden' }}>
      <div style={{ padding: '14px 14px 4px' }}><span style={cap}>2 · Workout</span></div>
      {d.exercises.map((e, i) => <div key={e.slot} style={{ borderTop: i ? '.5px solid rgba(60,60,67,.18)' : 'none' }}>
        <button type="button" style={row} onClick={() => onOpen(e)}>
          <ExerciseMedia e={e} size={64} />
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <b style={{ font: '600 16px/1.25 var(--font-sans)' }}>{e.name}</b>
            <span style={{ font: '500 14px/1.3 var(--font-sans)', color: BLUE }}>{e.dose.sets} × {e.dose.seconds ? `${e.dose.seconds} s` : e.dose.reps} · rest {secs(e.dose.rest_sec)}</span>
            <span style={{ font: 'var(--type-caption)', color: '#8E8E93', textTransform: 'capitalize' }}>{e.target} · {e.equipment}</span>
          </span>
          <Icon name="chevron-right" size={18} color="#C7C7CC" />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px 12px 90px' }}><SetTicks n={e.dose.sets} done={e.sets_done || 0} onSet={(n) => setSets(e, n)} />
          {e.sets_done >= e.dose.sets ? <span style={{ font: '600 12px/1 var(--font-sans)', color: '#DFBE63' }}>Done</span> : null}</div>
      </div>)}
    </div>
    {d.finisher ? <button type="button" onClick={() => d.finisher.id && onOpen(d.finisher)} style={{ ...card, ...row, padding: 14, cursor: d.finisher.id ? 'pointer' : 'default' }}>
      <ExerciseMedia e={d.finisher} size={56} />
      <span style={{ flex: 1 }}><span style={cap}>3 · Cardio</span><b style={{ display: 'block', font: '600 16px/1.3 var(--font-sans)', marginTop: 2 }}>{d.finisher.name}</b>
        <span style={{ font: '500 14px/1.3 var(--font-sans)', color: BLUE }}>{d.finisher.minutes ? `${d.finisher.minutes} min` : `${d.finisher.rounds} rounds · ${d.finisher.work_sec} s on / ${d.finisher.rest_sec} s off`}</span>
        <span style={{ display: 'block', font: 'var(--type-caption)', color: '#8E8E93' }}>{d.finisher.note}</span></span>
    </button> : null}
    <div style={{ ...card, overflow: 'hidden' }}>
      <div style={{ padding: '14px 14px 4px' }}><span style={cap}>{d.finisher ? 4 : 3} · Cool-down stretches</span></div>
      {d.cooldown.map((c) => <button key={c.id} type="button" style={{ ...row, padding: '8px 14px' }} onClick={() => onOpen(c)}><ExerciseMedia e={c} size={44} />
        <span style={{ flex: 1 }}><b style={{ font: '600 15px/1.3 var(--font-sans)' }}>{c.name}</b><span style={{ display: 'block', font: 'var(--type-caption)', color: '#8E8E93' }}>{c.note}</span></span><Icon name="chevron-right" size={16} color="#C7C7CC" /></button>)}
      <div style={{ height: 8 }} />
    </div>
    {d.done ? <Button variant="secondary" shape="pill" loading={busy} onClick={() => done(false)}>Mark as not done</Button>
      : <button type="button" className="m-tap" disabled={busy} onClick={() => done(true)} style={{ width: '100%', height: 48, borderRadius: 12, border: 0, background: 'linear-gradient(135deg, #EBD07A 0%, #D4AF37 100%)', color: '#131313', font: '800 14px/1 var(--font-sans)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 8px 20px rgba(212,175,55,.28)' }}><Icon name="check" size={16} color="#131313" />{busy ? 'Saving…' : 'Mark as complete'}</button>}
    {plan.week_note ? <span style={{ font: 'var(--type-caption)', color: '#8E8E93', textAlign: 'center' }}>{plan.week_note}</span> : null}
  </div>;
}

// ------------------------------------------------------------------------------------------------ page
export default function Workout() {
  const { api } = useAuth();
  const notify = useNotify();
  const q = useApi(() => api.get('/v1/me/workout'), []);
  const [data, setData] = useState(null);
  const [edit, setEdit] = useState(false);
  const [sel, setSel] = useState(null);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (q.data) setData(q.data); }, [q.data]);
  const plan = data?.plan;
  const todayIdx = useMemo(() => plan?.days?.find((d) => d.is_today)?.index ?? 0, [plan]);
  const dayIdx = sel ?? todayIdx;
  const day = plan?.days?.find((d) => d.index === dayIdx);
  const fresh = async () => { setBusy(true); try { setData(await api.post('/v1/me/workout/new')); notify({ title: 'New plan ready', message: 'Fresh exercises, same goals.' }); } catch (e) { notify({ tone: 'danger', title: 'Couldn’t make a new plan', message: e.message }); } finally { setBusy(false); } };

  if (q.loading && !data) return <div style={{ display: 'grid', placeItems: 'center', padding: 60 }}><Spinner /></div>;
  if (q.error && !data) return <Alert tone="danger" title="Couldn’t load your plan">{q.error.message}</Alert>;
  if (!data) return null;
  if (!plan || edit) {
    return <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {!plan ? <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={cap}>Workout plan</span><h1 style={{ margin: 0, font: '700 34px/1.12 var(--font-display)' }}>Your plan, built for you</h1>
        <span style={{ font: 'var(--type-body)', color: '#6E6E73' }}>Answer 6 quick questions. We build a weekly plan for your body, goal and time, with clear steps for every exercise.</span></div> : null}
      <div style={{ ...card, padding: 18 }}><Setup data={data} onSaved={(r) => { setData(r); setEdit(false); setSel(null); }} onCancel={plan ? () => setEdit(false) : null} /></div>
    </div>;
  }
  if (plan.blocked) {
    return <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h1 style={{ margin: 0, font: '700 34px/1.12 var(--font-display)' }}>Workout</h1>
      <Alert tone="warning" title="We didn’t make a plan">{plan.reason}</Alert>
      <Button variant="secondary" shape="pill" icon="pencil" onClick={() => setEdit(true)}>Change my answers</Button>
    </div>;
  }
  const s = plan.summary;
  const totalPlanned = Math.max(1, plan.progress.planned || 1);
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingBottom: 16 }}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span className="m-eyebrow">Training plan</span>
      <h1 style={{ margin: 0, font: '800 30px/1.08 var(--font-display)', letterSpacing: '-0.04em', color: '#131313' }}>Workout</h1>
      <p style={{ margin: 0, font: '500 14px/1.4 var(--font-sans)', color: '#555862' }}>Pick a day to see your session and log your progress.</p>
    </div>

    {/* Dark Monochrome Hero with grayscale gym-hero.webp (exact reference) */}
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 18, background: '#101010', color: '#FFFFFF', padding: '20px 18px' }}>
      <img src="/gym-hero.webp" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '68% 43%', filter: 'grayscale(1)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, #101010 0%, rgba(16,16,16,.92) 22%, rgba(16,16,16,.72) 52%, rgba(16,16,16,.20) 88%)', pointerEvents: 'none' }} />
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <div style={{ font: '700 11.5px/1 var(--font-sans)', letterSpacing: '0.10em', textTransform: 'uppercase', color: '#D4D6DC' }}>
              Week {plan.week_in_block} of 4 · Block {plan.block}
            </div>
            <h2 style={{ margin: '6px 0 0', font: '800 28px/1.1 var(--font-display)', letterSpacing: '-0.04em', color: '#FFFFFF' }}>
              {s.goal || 'Workout plan'}
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={() => setEdit(true)} aria-label="Edit plan" style={{ width: 34, height: 34, borderRadius: '50%', border: '1px solid rgba(255,255,255,.22)', background: 'rgba(16,16,16,.65)', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Icon name="pencil" size={14} color="#fff" /></button>
            <button type="button" onClick={fresh} disabled={busy} aria-label="New exercises" style={{ width: 34, height: 34, borderRadius: '50%', border: '1px solid rgba(255,255,255,.22)', background: 'rgba(16,16,16,.65)', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Icon name="refresh-cw" size={14} color="#fff" /></button>
          </div>
        </div>

        <div style={{ font: '500 13px/1.2 var(--font-sans)', color: '#E2E4EA' }}>
          {plan.progress.done} of {plan.progress.planned} weekly workouts done
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${totalPlanned}, minmax(0, 1fr))`, gap: 5, maxWidth: 260 }}>
          {Array.from({ length: totalPlanned }).map((_, i) => (
            <span key={i} style={{ height: 5, borderRadius: 3, background: i < plan.progress.done ? '#DFBE63' : 'rgba(255,255,255,.22)' }} />
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
          {[s.level, `${s.days} days / week`, s.place].filter(Boolean).map((t) => (
            <span key={t} style={{ padding: '5px 11px', borderRadius: 99, border: '1px solid rgba(255,255,255,.28)', background: 'rgba(24,24,26,.78)', color: '#FFFFFF', font: '500 12px/1.1 var(--font-sans)' }}>{t}</span>
          ))}
        </div>
      </div>
    </div>

    {/* 7 crisp day tiles (exact reference) */}
    <div className="dbf-noscroll" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: 5 }}>
      {plan.days.map((d) => {
        const on = d.index === dayIdx;
        return <button key={d.index} type="button" className="m-tap" onClick={() => setSel(d.index)} style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 58, borderRadius: 10, cursor: 'pointer',
          border: on ? '1px solid #131313' : '1px solid #E2E4EA',
          background: on ? '#131313' : '#FFFFFF', color: on ? '#FFFFFF' : '#131313',
        }}>
          <span style={{ font: '700 12px/1 var(--font-sans)' }}>{d.weekday.slice(0, 3)}</span>
          {d.done ? <Icon name="check" size={14} color={on ? '#FFFFFF' : '#131313'} /> : d.rest ? <Icon name="moon" size={14} color={on ? '#D4D6DC' : '#555862'} /> : <Icon name="dumbbell" size={14} color={on ? '#FFFFFF' : '#131313'} />}
        </button>;
      })}
    </div>
    {plan.safety?.length ? <Alert tone="info" title="Made safer for you">{plan.safety.map((t) => <div key={t} style={{ marginTop: 4 }}>{t}</div>)}</Alert> : null}
    {day ? <DayView d={day} plan={plan} attribution={data.media?.attribution} onOpen={(e) => setOpen(e)} onChanged={setData} /> : null}
    <span style={{ font: 'var(--type-caption)', color: '#8E8E93', textAlign: 'center', padding: '0 12px' }}>{plan.disclaimer}</span>
    {open ? <ExerciseSheet e={open} day={open.slot ? dayIdx : null} attribution={data.media?.attribution} onClose={() => setOpen(null)} onChanged={setData} /> : null}
  </div>;
}

/** Small card for Home: today's workout or "set up your plan". */
/** The big, eye-catching workout banner: on Home and on the check-in success screen. It follows the member's plan:
 * no plan yet → "Build the body you want / Create my plan"; plan → today's workout; done / rest day → encouragement. */
export function WorkoutPromo({ onOpen, compact = false }) {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/me/workout'), []);
  if (!q.data) return null;
  const plan = q.data.plan && !q.data.plan.blocked ? q.data.plan : null;
  const today = plan ? plan.days.find((d) => d.is_today) : null;
  const c = !plan ? { tag: 'Free for members', title: 'Build the body you want', sub: '6 quick questions. A weekly plan made for your goal, every move shown.', cta: 'Create my workout plan' }
    : today?.rest ? { tag: 'Rest day', title: 'Recover today, come back stronger', sub: 'An easy walk and a stretch. Muscle grows while you rest.', cta: 'See my week' }
      : today?.done ? { tag: 'Done for today', title: 'Workout done. Beast mode.', sub: `${plan.progress.done}/${plan.progress.planned} workouts this week. Keep it going.`, cta: 'See my week' }
        : today ? { tag: 'Today’s workout', title: today.title, sub: `${today.exercises.length} exercises · about ${today.minutes} min. Your plan is ready.`, cta: 'Start workout' }
          : { tag: 'Your workout plan', title: 'Keep building your body', sub: `${plan.progress.done}/${plan.progress.planned} workouts done this week.`, cta: 'Open my plan' };
  const disc = compact ? 104 : 124;
  return <button type="button" className="dbf-wp" onClick={onOpen} style={{ position: 'relative', overflow: 'hidden', width: '100%', padding: compact ? 16 : 18, border: 'none', borderRadius: 24, cursor: 'pointer', textAlign: 'left', color: '#fff', display: 'flex', flexDirection: 'column', gap: compact ? 12 : 14,
    background: 'radial-gradient(120% 140% at 100% 0%, #FF8A3D 0%, #F2541B 38%, #B8260B 72%, #5A1206 100%)', boxShadow: '0 14px 34px rgba(242,84,27,.35), inset 0 1px 0 rgba(255,255,255,.25)' }}>
    <span aria-hidden style={{ position: 'absolute', right: -50, top: -60, width: 230, height: 230, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,214,140,.8), rgba(255,214,140,0) 70%)', animation: 'dbf-wp-glow 4s ease-in-out infinite' }} />
    <span aria-hidden style={{ position: 'absolute', left: -60, bottom: -90, width: 220, height: 220, borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,0,0,.35), rgba(0,0,0,0) 70%)' }} />
    <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 99, background: 'rgba(0,0,0,.24)', font: '700 11px/1 var(--font-sans)', letterSpacing: '.06em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}><Icon name={today?.rest ? 'moon' : 'flame'} size={12} />{c.tag}</span>
        <b style={{ font: `800 ${compact ? 21 : 25}px/1.08 var(--font-display)`, letterSpacing: '-0.025em', textShadow: '0 2px 12px rgba(0,0,0,.18)', textWrap: 'balance' }}>{c.title}</b>
        <span style={{ font: `500 ${compact ? 13 : 14}px/1.4 var(--font-sans)`, color: 'rgba(255,255,255,.9)', textWrap: 'pretty' }}>{c.sub}</span>
      </span>
      <span aria-hidden style={{ width: disc, height: disc, flex: 'none', borderRadius: '50%', overflow: 'hidden', background: '#fff', boxShadow: '0 0 0 6px rgba(255,255,255,.18), 0 0 0 14px rgba(255,255,255,.08), 0 12px 28px rgba(0,0,0,.28)', animation: 'dbf-wp-float 3.6s ease-in-out infinite' }}>
        <img src="/exercise-media/0294.webp" alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.25) translateY(6%)' }} />
      </span>
    </span>
    <span className="dbf-wp-cta" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: compact ? '12px 16px' : '14px 18px', borderRadius: 99, background: '#fff', color: '#B8260B', font: '700 15px/1 var(--font-sans)', boxShadow: '0 6px 16px rgba(0,0,0,.2)' }}><Icon name="dumbbell" size={17} />{c.cta}<Icon name="arrow-right" size={17} /></span>
  </button>;
}

export function WorkoutHomeCard({ onOpen }) {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/me/workout'), []);
  const plan = q.data?.plan;
  if (!q.data) return null;
  const today = plan && !plan.blocked ? plan.days.find((d) => d.is_today) : null;
  return <button type="button" onClick={onOpen} style={{ ...card, display: 'flex', alignItems: 'center', gap: 14, padding: 16, border: 'none', cursor: 'pointer', textAlign: 'left', width: '100%' }}>
    <span style={{ width: 52, height: 52, flex: 'none', borderRadius: 16, background: 'rgba(0,122,255,.1)', color: BLUE, display: 'grid', placeItems: 'center' }}><Icon name={today?.rest ? 'moon' : 'dumbbell'} size={24} /></span>
    <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <span style={cap}>{plan && !plan.blocked ? 'Today’s workout' : 'Workout plan'}</span>
      <b style={{ font: '600 17px/1.25 var(--font-sans)' }}>{!plan || plan.blocked ? 'Get a plan made for you' : today?.rest ? 'Rest day' : today ? today.title : 'Your week'}</b>
      <span style={{ font: 'var(--type-caption)', color: '#8E8E93' }}>{!plan ? '6 quick questions · weekly plan with steps' : plan.blocked ? 'Open for details' : today?.rest ? 'Easy walk and stretching' : today ? `${today.exercises.length} exercises · ~${today.minutes} min${today.done ? ' · done' : ''}` : `${plan.progress.done}/${plan.progress.planned} workouts done`}</span>
    </span>
    <Icon name="chevron-right" size={18} color="#C7C7CC" />
  </button>;
}
