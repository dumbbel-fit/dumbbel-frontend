import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { phoneStr, todayISO } from '../lib/format';
import PhotoPicker from './PhotoPicker';
import { Alert, Avatar, Button, Card, Confirm, ErrorBox, Field, Input, Loading, PageHead, Select, useToast } from './ui';

export default function Account({ showGoal = false }) {
  const { api, me, reloadMe, logout } = useAuth();
  const toast = useToast();
  const u = me?.user || me || {};
  const [f, setF] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [del, setDel] = useState(false);
  const [delBusy, setDelBusy] = useState(false);
  const [delErr, setDelErr] = useState(null);
  if (!me) return <Loading />;
  const form = f || { name: u.name || '', email: u.email || '', dob: u.dob || '', gender: u.gender || '', weekly_goal: me.weekly_goal ?? u.weekly_goal ?? 3 };
  const set = (k) => (e) => setF({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const body = { name: form.name || null, email: form.email || null, dob: form.dob || null, gender: form.gender || null };
      if (showGoal) body.weekly_goal = Number(form.weekly_goal) || null;
      if (photo === 'remove') body.photo_key = null;
      else if (photo instanceof File) body.photo_key = await api.upload(photo, 'member_photo');
      await api.patch('/v1/me', body);
      await reloadMe(); setF(null); setPhoto(null); toast('Profile saved');
    } catch (e2) { setErr(e2); } finally { setBusy(false); }
  };
  const deleteAccount = async () => {
    setDelBusy(true); setDelErr(null);
    try { await api.del('/v1/me'); toast('Deletion requested — processed within 30 days'); setDel(false); logout(); } catch (e) { setDelErr(e); } finally { setDelBusy(false); }
  };

  return (
    <>
      <PageHead title="Your account" sub={phoneStr(u.phone)} actions={<Button variant="secondary" onClick={logout}>Log out</Button>} />
      <div className="grid g-main">
        <Card title="Profile">
          <form className="stack" onSubmit={save}>
            <ErrorBox error={err} />
            <PhotoPicker value={photo} currentUrl={u.photo_url} onChange={setPhoto} name={form.name || undefined} label="Your photo" hint="Tap to take a photo or choose one" />
            <div className="grid g2">
              <Field label="Name"><Input value={form.name} onChange={set('name')} /></Field>
              <Field label="Email"><Input type="email" value={form.email} onChange={set('email')} /></Field>
              <Field label="Date of birth"><Input type="date" max={todayISO()} value={form.dob || ''} onChange={set('dob')} /></Field>
              <Field label="Gender"><Select placeholder="—" value={form.gender || ''} onChange={set('gender')} options={['female', 'male', 'other']} /></Field>
              {showGoal && <Field label="Weekly goal" hint="Workouts per week"><Select value={String(form.weekly_goal)} onChange={set('weekly_goal')} options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: `${n} day${n > 1 ? 's' : ''} a week` }))} /></Field>}
            </div>
            <div><Button type="submit" loading={busy}>Save</Button></div>
          </form>
        </Card>
        <Card title="Danger zone">
          <div className="stack-sm">
            <p className="muted small">Request deletion of your Dumbbel.fit account and personal data. Requests are processed within 30 days. Gym staff must be removed from every gym first.</p>
            <div><Button variant="danger-ghost" onClick={() => setDel(true)}>Delete my account</Button></div>
          </div>
        </Card>
      </div>
      <Confirm open={del} onClose={() => setDel(false)} onConfirm={deleteAccount} loading={delBusy} danger title="Delete your account?" confirmLabel="Request deletion">
        <div className="stack-sm">
          {delErr && (delErr.code === 'STAFF_MUST_BE_REMOVED' ? <Alert tone="error">You're still staff at a gym. Ask the owner to remove you first (owners: contact support).</Alert> : <ErrorBox error={delErr} />)}
          <p className="muted">You'll be logged out. Your gym keeps its own membership and payment records.</p>
        </div>
      </Confirm>
    </>
  );
}
