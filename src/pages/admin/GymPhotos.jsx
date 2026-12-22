// Gym photos (API: /gyms/{id}/photos). At least 3 are required before the DUMBBEL team can approve a gym.
// Used in registration (Verify step) and Gym profile → Photos.
import { useEffect, useRef, useState } from 'react';
import DS from '../../ds';
import { CameraProblem, canUseCamera, isTouch, Webcam } from '../../components/PhotoPicker';

const { Icon, Spinner, Alert, ProgressBar } = DS;
export const MIN_PHOTOS = 3;
const MAX_MB = 40; // before compression: phone camera shots are large; api.upload shrinks them to well under the 10 MB limit

export function GymPhotos({ api, gymId, onChange, locked = false }) {
  const [photos, setPhotos] = useState(null);
  const [uploading, setUploading] = useState([]); // [{name, error?}]
  const [err, setErr] = useState(null);
  const input = useRef(null);
  const camIn = useRef(null);
  const [cam, setCam] = useState(false);
  const [camErr, setCamErr] = useState(null);
  const takePhoto = () => {
    setCamErr(null);
    if (canUseCamera()) setCam(true); // in-page camera keeps the tab alive
    else if (isTouch()) setCamErr({ name: 'Unsupported' });
    else camIn.current?.click();
  };
  const load = async () => {
    try { const r = await api.get(`/v1/gyms/${gymId}/photos`); setPhotos(r.items || []); onChange?.((r.items || []).filter((x) => !x.missing).length); } catch (e) { setErr(e); }
  };
  useEffect(() => { if (gymId) load(); }, [gymId]); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = async (files) => {
    setErr(null);
    const list = Array.from(files || []).slice(0, Math.max(0, 12 - (photos?.length || 0)));
    for (const file of list) {
      const key = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; // camera shots all share one name
      if (!/^image\//.test(file.type || '')) { setUploading((u) => [...u, { key, name: file.name, error: 'Choose a photo' }]); continue; }
      if (file.size > MAX_MB * 1024 * 1024) { setUploading((u) => [...u, { key, name: file.name, error: `Max ${MAX_MB} MB` }]); continue; }
      setUploading((u) => [...u, { key, name: file.name }]);
      try {
        const fileKey = await api.upload(file, 'gym_photo');
        await api.post(`/v1/gyms/${gymId}/photos`, { file_key: fileKey });
        setUploading((u) => u.filter((x) => x.key !== key));
        await load();
      } catch (e) { setUploading((u) => u.map((x) => (x.key === key ? { ...x, error: e.message } : x))); }
    }
    if (input.current) input.current.value = '';
    if (camIn.current) camIn.current.value = '';
  };
  const remove = async (p) => {
    setErr(null);
    try { await api.del(`/v1/gyms/${gymId}/photos/${p.id}`); await load(); } catch (e) { setErr(e); }
  };

  const lost = (photos || []).filter((p) => p.missing).length;
  const n = (photos?.length || 0) - lost; // only photos that actually load count towards the 3 needed
  const busy = uploading.some((u) => !u.error);
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 14px/1.3 var(--font-sans)' }}>Gym photos <span style={{ color: 'var(--red-600)' }}>*</span></span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>At least {MIN_PHOTOS} — entrance, workout floor, equipment. Clear, well-lit, no people’s faces.</span></span>
      <span style={{ font: '600 14px/1 var(--font-display)', color: n >= MIN_PHOTOS ? 'var(--green-700)' : 'var(--amber-700)', whiteSpace: 'nowrap' }}>{n} / {MIN_PHOTOS}{n >= MIN_PHOTOS ? ' ✓' : ''}</span>
    </div>
    <ProgressBar value={Math.min(n, MIN_PHOTOS)} max={MIN_PHOTOS} height={4} />
    {photos === null ? <Spinner /> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(104px,1fr))', gap: 8 }}>
      {photos.map((p) => <div key={p.id} style={{ position: 'relative', aspectRatio: '1/1', borderRadius: 'var(--box-r, 14px)', overflow: 'hidden', background: 'var(--grey-100)' }}>
        {p.missing ? <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8, textAlign: 'center', font: 'var(--type-caption)', color: 'var(--amber-700)' }}><Icon name="image-off" size={20} />File lost — remove and upload again</div>
          : <img src={p.url} alt="Gym" onError={(e) => { e.currentTarget.style.opacity = '0.25'; }} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
        {!locked ? <button type="button" aria-label="Remove photo" onClick={() => remove(p)} style={{ position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,.6)', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Icon name="x" size={14} /></button> : null}
      </div>)}
      {uploading.map((u) => <div key={u.key} title={u.error || u.name} style={{ aspectRatio: '1/1', borderRadius: 'var(--box-r, 14px)', border: '1px dashed ' + (u.error ? 'var(--red-600)' : 'var(--grey-300)'), display: 'grid', placeItems: 'center', padding: 8, textAlign: 'center', font: 'var(--type-caption)', color: u.error ? 'var(--red-600)' : 'var(--grey-500)' }}>{u.error ? <span>{u.error}<br /><button type="button" onClick={() => setUploading((x) => x.filter((y) => y.key !== u.key))} style={{ border: 'none', background: 'none', color: 'inherit', textDecoration: 'underline', cursor: 'pointer', padding: 0, font: 'inherit' }}>dismiss</button></span> : <Spinner />}</div>)}
      {!locked && n < 12 ? <button type="button" onClick={takePhoto} disabled={busy} style={{ aspectRatio: '1/1', borderRadius: 'var(--box-r, 14px)', border: '1.5px dashed var(--grey-300)', background: 'var(--grey-50)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer', color: 'var(--grey-600)', font: '500 12px/1.2 var(--font-sans)' }}><Icon name="camera" size={22} />Take photo</button> : null}
      {!locked && n < 12 ? <button type="button" onClick={() => input.current?.click()} disabled={busy} style={{ aspectRatio: '1/1', borderRadius: 'var(--box-r, 14px)', border: '1.5px dashed var(--grey-300)', background: 'var(--grey-50)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer', color: 'var(--grey-600)', font: '500 12px/1.2 var(--font-sans)' }}><Icon name="image-plus" size={22} />{n ? 'From gallery' : 'Choose from gallery'}</button> : null}
    </div>}
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => addFiles(e.target.files)} />
    <input ref={camIn} type="file" accept="image/*" capture="environment" hidden onChange={(e) => addFiles(e.target.files)} />
    {cam ? <Webcam initialFacing="environment" square={false} maxSide={1600} onClose={() => setCam(false)} onFail={(e) => { setCam(false); setCamErr(e || { name: 'Error' }); }} onShot={(f) => { setCam(false); addFiles([f]); }} /> : null}
    {camErr ? <CameraProblem error={camErr} onClose={() => setCamErr(null)} onRetry={() => { setCamErr(null); setCam(true); }}
      onGallery={() => { setCamErr(null); input.current?.click(); }} onNativeCamera={() => { setCamErr(null); camIn.current?.click(); }} /> : null}
    {lost ? <Alert tone="warning" title={`${lost} photo${lost > 1 ? 's' : ''} need${lost > 1 ? '' : 's'} uploading again`}>{lost > 1 ? 'These were' : 'This was'} lost in a server update before photos were saved permanently. Remove {lost > 1 ? 'them' : 'it'} (×) and add new ones. New photos are kept safely.</Alert> : null}
    {err ? <Alert tone="danger">{err.message}</Alert> : null}
    {n < MIN_PHOTOS && photos !== null ? <span style={{ font: 'var(--type-caption)', color: 'var(--amber-700)' }}>Add {MIN_PHOTOS - n} more photo{MIN_PHOTOS - n === 1 ? '' : 's'} — we can’t approve your gym without them.</span> : null}
  </div>;
}

export default GymPhotos;
