// Executive console: enable, disable, or switch minimalistic festival effects across all gym dashboards.
import { useEffect, useState } from 'react';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { fmtDateTime } from '../../lib/format';
import { Button, Card, ErrorBox, Field, Input, Loading, PageHead, useToast } from '../../components/ui';
import { FESTIVAL_META, FestivalOverlay } from '../../components/FestivalEffects';

const { Icon } = DS;

export function ConsoleFestival() {
  const { api } = useAuth();
  const toast = useToast();
  const q = useApi(() => api.get('/v1/internal/festival'), []);
  const [enabled, setEnabled] = useState(false);
  const [festival, setFestival] = useState('christmas');
  const [greeting, setGreeting] = useState('');
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!q.data) return;
    setEnabled(!!q.data.enabled);
    setFestival(q.data.festival || 'christmas');
    setGreeting(q.data.greeting || '');
  }, [q.data]);

  const festivals = q.data?.festivals || Object.entries(FESTIVAL_META).map(([key, m]) => ({
    key, label: m.label, default_greeting: m.greeting, description: '',
  }));
  const curMeta = FESTIVAL_META[festival] || FESTIVAL_META.christmas;
  const dirty = q.data && (
    enabled !== !!q.data.enabled
    || festival !== (q.data.festival || 'christmas')
    || (greeting || '').trim() !== (q.data.greeting || '').trim()
  );

  const save = async (nextEnabled = enabled, nextFest = festival, nextGreet = greeting) => {
    setBusy(true); setErr(null);
    try {
      await api.put('/v1/internal/festival', {
        enabled: !!nextEnabled,
        festival: nextFest,
        greeting: (nextGreet || '').trim() || null,
      });
      toast(nextEnabled ? `${FESTIVAL_META[nextFest]?.label || 'Festival'} effect enabled on gym dashboards` : 'Festival effect disabled');
      q.reload(true);
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };

  if (q.loading && !q.data) return <Loading />;

  return <>
    <PageHead
      title="Festival effects"
      sub="Turn subtle, minimalistic seasonal effects on or off across every gym dashboard."
      actions={<>
        <Button variant="secondary" onClick={() => setPreview((p) => !p)}>
          <Icon name={preview ? 'eye-off' : 'eye'} size={15} />
          {preview ? 'Stop preview' : 'Preview here'}
        </Button>
        <Button loading={busy} disabled={!dirty} onClick={() => save()}>Save changes</Button>
      </>}
    />
    <ErrorBox error={q.error || err} onRetry={q.error ? q.reload : undefined} />

    <Card className="mb">
      <div className="row-between" style={{ gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <b style={{ fontSize: 15 }}>Show festival effect on gym dashboards</b>
            <span className={`badge ${enabled ? 'badge-green' : 'badge-gray'}`}>{enabled ? 'Enabled' : 'Off'}</span>
          </div>
          <span className="muted small">
            {enabled
              ? `All gym dashboards will show the minimal ${curMeta.label} atmosphere.`
              : 'No festival effect is shown on gym dashboards right now.'}
            {q.data?.updated_at ? ` · Last updated ${fmtDateTime(q.data.updated_at)}` : ''}
          </span>
        </div>
        <label className="toggle" style={{ flex: 'none' }}>
          <input type="checkbox" checked={enabled} disabled={busy} onChange={(e) => {
            const v = e.target.checked;
            setEnabled(v);
            save(v, festival, greeting);
          }} />
          <span className="toggle-track"><span className="toggle-thumb" /></span>
        </label>
      </div>
    </Card>

    <Card title="Choose festival" className="mb">
      <div className="dbf-fest-grid">
        {festivals.map((f) => {
          const m = FESTIVAL_META[f.key] || FESTIVAL_META.christmas;
          const active = festival === f.key;
          return <button key={f.key} type="button" onClick={() => setFestival(f.key)} className={`dbf-fest-card${active ? ' is-on' : ''}`}>
            <span className="dbf-fest-swatch" style={{ background: m.bar }} />
            <div className="dbf-fest-card-top">
              <span className="dbf-fest-card-ico" style={{ color: m.dotColor }}><Icon name={m.icon} size={15} /></span>
              <b>{f.label}</b>
              {active ? <Icon name="check" size={14} style={{ marginLeft: 'auto' }} /> : null}
            </div>
            <span className="dbf-fest-card-desc">{m.desc || f.description || m.greeting}</span>
          </button>;
        })}
      </div>
    </Card>

    <Card title="Greeting pill (optional)">
      <div className="stack" style={{ maxWidth: 460 }}>
        <Field label="Custom greeting text" hint={`Leave blank to use the default: “${curMeta.greeting}”. Shown as a tiny dismissible badge in the corner.`}>
          <Input value={greeting} maxLength={80} placeholder={curMeta.greeting} onChange={(e) => setGreeting(e.target.value)} />
        </Field>
        <div className="row">
          <Button loading={busy} onClick={() => save()}>Save & apply</Button>
          {greeting ? <Button variant="ghost" onClick={() => setGreeting('')}>Reset to default</Button> : null}
        </div>
      </div>
    </Card>

    {preview ? <FestivalOverlay festival={festival} greeting={greeting} preview /> : null}
  </>;
}
