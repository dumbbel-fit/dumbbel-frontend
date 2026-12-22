// Owner "pulse" (API v1.4): live crowd at this branch + AI briefing (Groq).
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { useApi, useInterval } from '../../lib/hooks';
import { useDash } from './AdminApp';
import { Panel } from './kit';

const { Button, Badge, Icon, Spinner } = DS;
const TONE = { quiet: ['success', 'var(--green-600)', 1], moderate: ['warning', 'var(--amber-600)', 2], busy: ['warning', 'var(--ember-500)', 3], packed: ['danger', 'var(--red-600)', 4], closed: ['neutral', 'var(--grey-400)', 0], unknown: ['neutral', 'var(--grey-400)', 0] };

export function LiveCrowd() {
  const { api } = useAuth();
  const { gymId } = useDash();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/crowd`), [gymId]);
  useInterval(() => q.reload(true), 60000, !document.hidden);
  const d = q.data && q.data.level ? { ...q.data, now_count: q.data.now_count ?? 0 } : null;
  const [tone, color, bars] = TONE[d?.level] || TONE.unknown;
  const slots = (d?.today || []).filter((s) => s.typical !== null);
  const max = Math.max(1, ...slots.map((s) => s.typical), d?.now_count || 0);
  return <Panel title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: d?.is_open ? 'var(--green-600)' : 'var(--grey-400)' }} />Live crowd</span>}
    action={d ? <Badge size="sm" tone={tone} dot>{d.label}</Badge> : null}>
    {!d ? <div style={{ minHeight: 120, display: 'grid', placeItems: 'center' }}>{q.error || q.data ? <span style={{ color: 'var(--grey-500)', font: 'var(--type-body-s)' }}>Crowd info will appear after a few days of check-ins.</span> : <Spinner />}</div> : <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <div><div style={{ font: 'var(--type-metric)', letterSpacing: 'var(--tracking-metric)' }}>{d.now_count}{d.capacity ? <span style={{ font: '400 16px/1 var(--font-sans)', color: 'var(--grey-500)' }}> / {d.capacity}</span> : null}</div>
          <div style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>inside now{d.typical_now != null && !Number.isNaN(Number(d.typical_now)) ? ` · usually ~${Math.round(d.typical_now)} at this time` : ''}{d.trend && d.trend !== 'usual' ? ` · ${d.trend} than usual` : ''}</div></div>
        <span style={{ display: 'flex', gap: 4, alignItems: 'flex-end' }}>{[1, 2, 3, 4].map((i) => <span key={i} style={{ width: 10, height: 10 + i * 8, borderRadius: 3, background: i <= bars ? color : 'var(--grey-100)' }} />)}</span>
      </div>
      {slots.length ? <><div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 64 }}>{slots.map((s) => <span key={s.time} title={`${s.time} · usually ~${Math.round(s.typical)}`} style={{ flex: 1, height: `${Math.max(5, (s.typical / max) * 100)}%`, borderRadius: 3, background: s.is_now ? color : 'var(--grey-200)' }} />)}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', font: 'var(--type-caption)', color: 'var(--grey-500)', marginTop: -8 }}><span>{d.open_from}</span><span>Usual crowd for a {new Date().toLocaleDateString('en-IN', { weekday: 'long' })}</span><span>{d.open_until}</span></div></> : <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>{d.hint}</span>}
      {d.best_times?.length && d.is_open ? <div style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Quietest later today: <b>{d.best_times.map((b) => b.label).join(' · ')}</b> — good for PT sessions and cleaning.</div> : null}
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-400)' }}>Based on check-ins in the last {d.rule?.match(/last (\d+) min/)?.[1] || 75} min.{!d.capacity ? ' Add your capacity under Check-in QR → Rules for an exact count.' : ''}</span>
    </div>}
  </Panel>;
}

export function AiBriefing() {
  const { api } = useAuth();
  const { gymId } = useDash();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/ai/briefing`), [gymId]);
  const d = q.data && (q.data.headline || q.data.points?.length) ? q.data : null;
  const at = d?.generated_at ? new Date(d.generated_at) : null;
  return <Panel title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>Today’s brief</span>}
    action={<Button size="sm" variant="ghost" icon="refresh-cw" loading={q.loading && !!d} onClick={() => api.get(`/v1/gyms/${gymId}/ai/briefing`, { refresh: true }).then(() => q.reload(true)).catch(() => {})}>Refresh</Button>}>
    {!d ? <div style={{ minHeight: 120, display: 'grid', placeItems: 'center' }}>{q.error || q.data ? <span style={{ color: 'var(--grey-500)', font: 'var(--type-body-s)' }}>{q.error ? q.error.message : 'Your briefing appears once there’s some activity today.'}</span> : <Spinner />}</div> : <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>{(d.points || []).map((p, i) => <li key={i}>{p}</li>)}</ul>
      {d.actions?.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 12, borderRadius: 'var(--box-r, 14px)', background: 'var(--grey-50)' }}><span style={{ font: '600 13px/1 var(--font-sans)', color: 'var(--grey-700)' }}>Worth doing today</span>{d.actions.map((a, i) => <span key={i} style={{ display: 'flex', gap: 8, font: 'var(--type-body-s)' }}><Icon name="arrow-right" size={14} style={{ marginTop: 3 }} />{a}</span>)}</div> : null}
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-400)' }}>{d.kind === 'ai' ? 'Summarised from today’s numbers' : 'From today’s numbers'}{at && !Number.isNaN(at.getTime()) ? ' · ' + at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : ''}</span>
    </div>}
  </Panel>;
}
