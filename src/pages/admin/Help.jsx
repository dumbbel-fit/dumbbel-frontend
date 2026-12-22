// "How do I…?" — short answers for the page you're on, searchable, each with a button that does the thing,
// plus one-tap WhatsApp help with the gym and page already filled in, and the setup checklist for owners.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { useAuth, getConfig } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { useDash } from './AdminApp';

const { Drawer, Button, Icon, SearchInput, Badge, ProgressBar } = DS;

// page id → questions. `go` = [button label, where it goes] (a path, or an action like 'addMember').
const A = (q, steps, go) => ({ q, steps, go });
export const HELP = {
  overview: [
    A('Can I ask questions about my gym?', ['Tap Ask DUMBBEL at the top.', 'Ask things like “Why did my revenue drop?” or “How do I add a couple?”', 'Answers use your gym’s own numbers.']),
    A('What should I set up first?', ['Follow the “Get your gym ready” card on the Overview.', 'Each step ticks itself once it’s done.'], ['Open the setup guide', 'setup']),
    A('How do I add a member?', ['Tap Add member.', 'Choose Individual (one person) or Custom (several people together).', 'Save & assign plan to give them a plan and record what they paid.'], ['Add member', 'addMember']),
    A('How do I check a member in?', ['Members scan the gym’s QR poster with their phone, or', 'tap the middle Scan button and scan the member’s QR from their app.'], ['Scan now', 'scan']),
    A('What does “Came on expired plan” mean?', ['Someone tried to check in after their plan ended and was stopped.', 'Open the list to see who, call them, and renew them.']),
  ],
  members: [
    A('How do I add one member?', ['Tap Add member → Individual.', 'Enter name and mobile number (photo optional).', 'Save & assign plan, pick the plan and record the payment.'], ['Add member', 'addMember']),
    A('How do I add a couple, family or friends together?', ['Tap Add member → Custom · several people.', 'Add each person’s name, number and photo.', 'Save & assign plan: pick one plan, it is multiplied by the number of people.', 'Choose a discount off the total or per member, and take one payment.'], ['Add members', 'addMember']),
    A('How do I import my Excel sheet?', ['Tap Import and upload your sheet.', 'Columns are matched automatically; check them and fix any red rows.', 'Import. Nothing is saved until you confirm.'], ['Import', '/admin/import']),
    A('How do I renew a member?', ['Open the member.', 'Tap Renew / Assign plan, pick the plan and record the payment.', 'The new plan starts the day after the current one ends.']),
    A('How do I collect dues?', ['Open the member → Collect, or use Record payment.', 'Part payments are fine; the rest stays as due.'], ['Record payment', 'payment']),
    A('How do I find someone quickly?', ['Use the search at the top: name, mobile number or member ID.']),
  ],
  memberships: [
    A('What’s the difference between Members and Memberships?', ['Members are people.', 'Memberships are the plans they bought (Active, Expiring, Expired…).']),
    A('How do I freeze or cancel a plan?', ['Open the member → Memberships.', 'Use Freeze (pauses the days) or Cancel (owner only).']),
  ],
  plans: [
    A('How do I create a plan?', ['Tap Create plan.', 'Name it (e.g. Monthly), choose the duration and price.', 'Optional: offer price, joining fee, GST.'], ['Membership plans', '/admin/plans']),
    A('Does changing a price affect current members?', ['No. Existing members keep what they paid. New prices apply to new sales and renewals.']),
  ],
  payments: [
    A('How do I record a payment?', ['Tap Record payment, pick the member and the plan it’s for.', 'Choose cash, UPI, card or bank and the amount.', 'A receipt is created and sent on WhatsApp.'], ['Record payment', 'payment']),
    A('How do I undo a wrong payment?', ['Open the payment → Void payment and give a reason.', 'It stays in the list as voided and no longer counts in totals.']),
  ],
  upi: [
    A('How do members pay me by UPI?', ['Add your UPI ID under Settings / UPI.', 'In their app the member taps Renew or Pay dues; GPay / PhonePe / Paytm opens with the amount.', 'They pay, paste the 12-digit UTR, and it’s confirmed at once: plan renewed, receipt sent.']),
    A('What is “Check bank”?', ['Payments members confirmed with their UTR.', 'Look for each UTR in your bank app, then tap Received.', 'If it never arrived, tap Not received: the payment is voided, the renewal undone and the member told.']),
    A('Can I verify every UPI payment myself?', ['Yes. On UPI to verify, switch off “Confirm automatically when the member enters the UTR”.', 'Then each payment waits under To verify until you check your bank.']),
  ],
  'checkin-qr': [
    A('How do I set up QR check-in?', ['Download or print the poster and stick it at the entrance.', 'Members scan it with their phone camera to check in. No location needed.'], ['Check-in QR', '/admin/checkin-qr']),
    A('Someone copied our QR. What do I do?', ['Tap Reset QR. Old posters stop working; print the new one.']),
  ],
  checkins: [
    A('How do I check in a member at the desk?', ['Tap Scan and scan the member’s QR from their app, or', 'use Manual check-in and pick the member.'], ['Scan now', 'scan']),
    A('Why was someone refused?', ['Their plan expired, is frozen or not started yet, or they aren’t a member here.', 'Open them and renew if needed.']),
  ],
  attendance: [
    A('Where do I see who came today?', ['Attendance shows visits by day and hour.', 'The Overview shows today’s check-ins in order.']),
  ],
  staff: [
    A('How do I add staff?', ['Tap Add staff, enter their name and number and choose a role.', 'They sign in with their own number (OTP).'], ['Add staff', 'staff']),
    A('How does staff attendance work?', ['Staff scan the gym’s QR poster when they arrive and again when they leave.', 'Location isn’t needed unless the owner turns it on for staff.', 'A shift left open ends by itself after 8 hours.', 'See everyone under Staff & Roles → At work.'], ['At work', '/admin/staff?tab=work']),
    A('How do I limit what a staff member can do?', ['Open them, change their role or tick only the permissions they need.']),
  ],
  'my-attendance': [
    A('How do I start and end my shift?', ['Scan the gym’s QR poster at the entrance when you arrive.', 'Scan it again when you leave.', 'If you forget, the shift ends by itself after 8 hours.'], ['Scan now', 'scan']),
    A('I forgot to scan when leaving', ['Your shift ends by itself 8 hours after you scanned in, marked “Auto-ended”.', 'Tell the owner if you left earlier.']),
  ],
  whatsapp: [
    A('How do I link WhatsApp?', ['Open WhatsApp here, tap Link and scan the QR with the gym’s WhatsApp (Linked devices).', 'Messages then go from your own number.'], ['WhatsApp', '/admin/whatsapp']),
    A('Why didn’t a member get a message?', ['Open the member → WhatsApp card. It says exactly why (not linked, no plan, turned off…).']),
  ],
  reports: [A('How do I download my data?', ['Use Export on Members, Payments or Reports. It opens in Excel.'])],
  profile: [A('How do I change gym details or photos?', ['Gym Profile → edit details, photos and branches.'], ['Gym profile', '/admin/profile'])],
  settings: [A('Where are check-in and reminder settings?', ['Check-in rules are under Check-in QR → Rules & location.', 'Reminders are under WhatsApp → Automations.'])],
  visits: [A('What are visit requests?', ['People who found your gym on DUMBBEL.fit Explore and asked for a visit or trial.', 'Confirm, then mark visited / joined.'])],
};
const TITLES = { overview: 'Overview', members: 'Members', memberships: 'Memberships', plans: 'Plans', payments: 'Payments', upi: 'UPI', 'checkin-qr': 'Check-in QR', checkins: 'Check-in desk', attendance: 'Attendance', staff: 'Staff', 'my-attendance': 'My attendance', whatsapp: 'WhatsApp', reports: 'Reports', profile: 'Gym profile', settings: 'Settings', visits: 'Visit requests' };

export function useSupportPhone() {
  const [p, setP] = useState('+914048552210');
  useEffect(() => { getConfig().then((c) => c?.support_phone && setP(c.support_phone)); }, []);
  return p;
}

export function whatsappHelpLink(phone, gymName, page) {
  const n = String(phone).replace(/\D/g, '');
  const text = `Hi DUMBBEL.fit team, I need help.\nGym: ${gymName || '—'}\nPage: ${TITLES[page] || page}\n\nMy question: `;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

/** Owners: setup steps, ticked from the gym's own data. */
export function SetupChecklist({ compact = false, force = false }) {
  const { api } = useAuth();
  const { gymId, refresh, isOwner } = useDash();
  const nav = useNavigate();
  const q = useApi(() => (isOwner ? api.get(`/v1/gyms/${gymId}/setup`) : Promise.resolve(null)), [gymId, refresh, isOwner]);
  const d = q.data;
  if (!d || (!force && (d.complete || d.dismissed))) return null;
  const pct = Math.round((d.done / d.total) * 100);
  const next = d.steps.find((s) => !s.done && !s.optional) || d.steps.find((s) => !s.done);
  const hide = async () => { try { await api.post(`/v1/gyms/${gymId}/setup/dismiss`); } catch { /* */ } q.reload(true); };
  return <section style={{ background: '#fff', border: '1px solid var(--border-default)', borderRadius: 'var(--box-r, 20px)', padding: compact ? 16 : 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><b style={{ font: '600 17px/1.3 var(--font-sans)' }}>Get your gym ready</b><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{d.done} of {d.total} done{next ? ` · next: ${next.title.toLowerCase()}` : ''}</span></span>
      {!force ? <button type="button" onClick={hide} style={{ flex: 'none', whiteSpace: 'nowrap', border: 'none', background: 'none', color: 'var(--grey-500)', font: '500 13px/1 var(--font-sans)', cursor: 'pointer', padding: 4 }}>Hide</button> : null}
    </div>
    <ProgressBar value={pct} max={100} height={6} />
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {d.steps.map((s, i) => <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: i ? '1px solid var(--border-subtle)' : 'none', opacity: s.done ? 0.65 : 1 }}>
        <span style={{ width: 28, height: 28, flex: 'none', borderRadius: '50%', display: 'grid', placeItems: 'center', background: s.done ? 'var(--green-600, #1E8E52)' : '#fff', border: s.done ? 'none' : '1.5px solid var(--grey-300)', color: '#fff' }}>{s.done ? <Icon name="check" size={15} /> : <span style={{ font: '600 12px/1 var(--font-sans)', color: 'var(--grey-500)' }}>{i + 1}</span>}</span>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ font: '500 14px/1.3 var(--font-sans)', textDecoration: s.done ? 'line-through' : 'none' }}>{s.title}</b>{s.optional ? <Badge size="sm" tone="neutral">Optional</Badge> : null}</span>
          {!s.done && !compact ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{s.why}</span> : null}
        </span>
        {!s.done ? <Button size="sm" variant={s === next ? 'primary' : 'secondary'} onClick={() => nav(s.go)}>{s.action}</Button> : null}
      </div>)}
    </div>
  </section>;
}

/** The ? button: answers for this page, search across everything, WhatsApp us. */
export function HelpDrawer({ page, onClose }) {
  const { api } = useAuth();
  const { gym, gymId, openAction, isOwner } = useDash();
  const nav = useNavigate();
  const phone = useSupportPhone();
  const [qs, setQs] = useState('');
  const [open, setOpen] = useState(0);
  const [setup, setSetup] = useState(false);
  const list = useMemo(() => {
    const t = qs.trim().toLowerCase();
    if (!t) return (HELP[page] || HELP.overview).map((x) => ({ ...x, page }));
    return Object.entries(HELP).flatMap(([p, xs]) => xs.map((x) => ({ ...x, page: p })))
      .filter((x) => (x.q + ' ' + x.steps.join(' ')).toLowerCase().includes(t)).slice(0, 12);
  }, [qs, page]);
  const doGo = async (go) => {
    const [, target] = go;
    if (target === 'setup') { try { await api.post(`/v1/gyms/${gymId}/setup/show`); } catch { /* */ } setSetup(true); return; }
    onClose();
    if (target.startsWith('/')) nav(target); else openAction(target);
  };
  return <Drawer title="How do I…?" subtitle={qs ? 'Search results' : `Help for ${TITLES[page] || 'this page'}`} onClose={onClose} width={460}
    footer={<a href={whatsappHelpLink(phone, gym?.name, page)} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', width: '100%' }}><Button fullWidth icon="message-circle" style={{ background: '#1E8E52', borderColor: '#1E8E52' }}>Still stuck? WhatsApp us</Button></a>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SearchInput value={qs} onChange={(v) => { setQs(v); setOpen(0); }} placeholder="Search: add member, renew, staff, WhatsApp…" />
      {setup || (isOwner && !qs && page === 'overview') ? <SetupChecklist compact force /> : null}
      {!list.length ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)', padding: 8 }}>No answer for “{qs}”. WhatsApp us below and we’ll help.</span> : null}
      {list.map((x, i) => <div key={x.page + x.q} style={{ border: '1px solid var(--border-default)', borderRadius: 'var(--box-r, 14px)', overflow: 'hidden' }}>
        <button type="button" onClick={() => setOpen(open === i ? -1 : i)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '13px 14px', border: 'none', background: open === i ? 'var(--grey-50)' : '#fff', cursor: 'pointer', textAlign: 'left', font: '600 14px/1.35 var(--font-sans)' }}>
          <span style={{ flex: 1 }}>{x.q}{qs ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', fontWeight: 400 }}> · {TITLES[x.page]}</span> : null}</span>
          <Icon name="chevron-down" size={16} style={{ transform: open === i ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
        </button>
        {open === i ? <div style={{ padding: '4px 14px 14px', display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--grey-50)' }}>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6, font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>{x.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          {x.go ? <Button size="sm" style={{ alignSelf: 'flex-start' }} iconRight="arrow-right" onClick={() => doGo(x.go)}>{x.go[0]}</Button> : null}
        </div> : null}
      </div>)}
    </div>
  </Drawer>;
}
