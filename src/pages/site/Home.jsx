// Website home, laid out like a store page: big title, a row of round tiles, rows of large cards that scroll
// sideways, then answers and a small footer. Same facts as before; only the layout changed.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { getConfig } from '../../lib/auth';

const { Button, Icon, Wordmark, SiteHeader } = DS;

const LINKS = [{ id: 'why', label: 'Why DUMBBEL' }, { id: 'features', label: 'For gyms' }, { id: 'members', label: 'For members' }, { id: 'how', label: 'Getting started' }, { id: 'faq', label: 'Questions' }, { id: 'contact', label: 'Contact' }];
const ANCHORS = ['why', 'features', 'how', 'members', 'contact', 'faq'];
const ROUTES = { home: '/', login: '/admin', register: '/register', help: '/help', member: '/member', terms: '/terms', privacy: '/privacy' };

export function useSiteGo() {
  const nav = useNavigate();
  const loc = useLocation();
  return (id) => {
    if (ANCHORS.includes(id)) {
      const scroll = () => { const el = document.getElementById(id); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'smooth' }); };
      if (loc.pathname !== '/') { nav('/'); setTimeout(scroll, 60); } else scroll();
      return;
    }
    nav(ROUTES[id] || '/');
    window.scrollTo(0, 0);
  };
}

export function SiteLayout({ children, active }) {
  const go = useSiteGo();
  return <>
    <SiteHeader links={LINKS} active={active} onNavigate={go} style={{ background: 'rgba(245,245,247,.8)' }}
      actions={<><Button size="sm" variant="ghost" shape="pill" onClick={() => go('login')}>Gym login</Button><Button size="sm" shape="pill" onClick={() => go('register')}>Register gym</Button></>} />
    {children}
  </>;
}

// ---------- look ----------
const BG = '#F5F5F7';
const INK = '#1D1D1F';
const GREY = '#6E6E73';
const BLUE = '#0066CC';
const ORANGE = '#B64400';
const wrap = { maxWidth: 1040, margin: '0 auto', padding: '0 20px' };
const LEFT = 'max(20px, calc((100% - 1000px) / 2))'; // rows start where the page text starts

const CSS = `
.hm-row { display: flex; gap: 20px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-left: ${LEFT};
  padding: 8px ${LEFT} 36px; scrollbar-width: none; }
.hm-row::-webkit-scrollbar { display: none; }
.hm-row > * { scroll-snap-align: start; flex: none; }
.hm-card { border-radius: 18px; box-shadow: 2px 4px 12px rgba(0,0,0,.08); transition: transform .3s cubic-bezier(0,0,.5,1), box-shadow .3s cubic-bezier(0,0,.5,1); }
.hm-card:hover { transform: scale(1.01); box-shadow: 2px 4px 16px rgba(0,0,0,.16); }
.hm-tile { display: flex; flex-direction: column; align-items: center; gap: 12px; width: 120px; padding: 0; border: 0; background: none; cursor: pointer; color: ${INK}; font: 500 14px/1.3 var(--font-sans); }
.hm-tile:hover .hm-tile-ic { transform: translateY(-2px); }
.hm-tile-ic { width: 88px; height: 88px; border-radius: 22px; background: #fff; display: grid; place-items: center; transition: transform .2s; }
.hm-link { color: ${BLUE}; text-decoration: none; font: 400 17px/1.4 var(--font-sans); background: none; border: 0; padding: 0; cursor: pointer; }
.hm-link:hover { text-decoration: underline; }
.hm-arrow { width: 36px; height: 36px; border-radius: 50%; border: 0; background: rgba(210,210,215,.64); color: rgba(0,0,0,.56); display: grid; place-items: center; cursor: pointer; }
.hm-arrow:disabled { opacity: .4; cursor: default; }
.hm-faq summary::-webkit-details-marker { display: none; }
.hm-faq[open] .hm-sign { transform: rotate(45deg); }
.hm-sign { display: inline-block; font-size: 22px; line-height: 1; transition: transform .2s; }
@media (max-width: 734px) { .hm-hero { flex-direction: column; align-items: flex-start !important; } .hm-hero-right { text-align: left !important; } .hm-hero-links { align-items: flex-start !important; } }
`;

const Head = ({ id, strong, rest }) => <h2 id={id} style={{ ...wrap, margin: '0 auto', paddingTop: 'clamp(48px,6vw,72px)', paddingBottom: 12, font: '600 clamp(24px,2.6vw,28px)/1.15 var(--font-display)', letterSpacing: '-0.005em', color: INK }}>
  {strong} <span style={{ color: GREY }}>{rest}</span>
</h2>;

/** A row of cards that scrolls sideways, with ‹ › buttons under it on the right. */
function Row({ children }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const check = () => { const el = ref.current; if (el) setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 48 }); };
  useEffect(() => { check(); window.addEventListener('resize', check); return () => window.removeEventListener('resize', check); }, []);
  const by = (d) => ref.current?.scrollBy({ left: d * Math.min(ref.current.clientWidth * 0.8, 840), behavior: 'smooth' });
  return <div>
    <div ref={ref} className="hm-row" onScroll={check}>{children}</div>
    {edge.start && edge.end ? null : <div style={{ ...wrap, display: 'flex', justifyContent: 'flex-end', gap: 14, marginTop: -16 }}>
      <button type="button" className="hm-arrow" aria-label="Back" disabled={edge.start} onClick={() => by(-1)}><Icon name="chevron-left" size={18} /></button>
      <button type="button" className="hm-arrow" aria-label="More" disabled={edge.end} onClick={() => by(1)}><Icon name="chevron-right" size={18} /></button>
    </div>}
  </div>;
}

/** Large card: small orange word, title, one line, and a picture at the bottom. */
function Card({ tag, title, text, dark, children, w = 400 }) {
  return <article className="hm-card" style={{ width: `min(${w}px, calc(100vw - 56px))`, height: 500, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: dark ? '#000' : '#fff', color: dark ? '#F5F5F7' : INK }}>
    <div style={{ padding: '30px 30px 0' }}>
      {tag ? <div style={{ font: '600 12px/1.3 var(--font-sans)', letterSpacing: '.02em', textTransform: 'uppercase', color: dark ? '#FF791B' : ORANGE }}>{tag}</div> : null}
      <h3 style={{ margin: '6px 0 0', font: '600 28px/1.14 var(--font-display)', letterSpacing: '.004em' }}>{title}</h3>
      <p style={{ margin: '10px 0 0', font: '400 17px/1.47 var(--font-sans)', color: dark ? '#A1A1A6' : GREY }}>{text}</p>
    </div>
    <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: '24px 30px 0' }}>{children}</div>
  </article>;
}

// ---------- small pictures made of plain boxes (no stock photos) ----------
const sheet = (dark) => ({ width: '100%', borderRadius: '14px 14px 0 0', padding: 16, background: dark ? '#1C1C1E' : BG, display: 'flex', flexDirection: 'column', gap: 10 });
const line = (dark) => ({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', borderRadius: 10, background: dark ? '#2C2C2E' : '#fff', font: '500 14px/1.2 var(--font-sans)' });
const pill = (bg, fg) => ({ padding: '3px 8px', borderRadius: 99, background: bg, color: fg, font: '600 11px/1.2 var(--font-sans)' });
const sub = (dark) => ({ display: 'block', marginTop: 3, font: '400 12px/1.2 var(--font-sans)', color: dark ? '#A1A1A6' : GREY });

const PicMembers = () => <div style={sheet(true)}>
  {[['Ravi Kumar', 'Monthly', '18 days left', '#30D158'], ['Sneha Reddy', 'Quarterly', '64 days left', '#30D158'], ['Arjun', 'Monthly', 'Ends today', '#FF9F0A'], ['Kiran', 'Yearly', 'Expired', '#FF453A']].map(([n, p, d, c]) =>
    <div key={n} style={line(true)}><span>{n}<span style={sub(true)}>{p}</span></span><span style={pill(c + '33', c)}>{d}</span></div>)}
</div>;
const PicPayments = () => <div style={sheet(false)}>
  <div style={{ ...line(false), flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}><span style={{ font: '400 12px/1.2 var(--font-sans)', color: GREY }}>Collected today</span><span style={{ font: '600 30px/1.1 var(--font-display)' }}>₹18,500</span></div>
  {[['UPI', '₹1,500', 'Ravi Kumar'], ['Cash', '₹4,000', 'Sneha Reddy'], ['Card', '₹2,000', 'Arjun']].map(([m, a, n]) => <div key={n} style={line(false)}><span>{n}<span style={sub(false)}>{m}</span></span><b>{a}</b></div>)}
</div>;
const PicQr = () => <div style={{ ...sheet(true), alignItems: 'center', paddingBottom: 28 }}>
  <div style={{ width: 168, height: 168, borderRadius: 18, background: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="qr-code" size={128} color="#000" /></div>
  <span style={{ ...pill('#30D15833', '#30D158'), font: '600 13px/1.2 var(--font-sans)', padding: '6px 12px' }}>✓ Ravi checked in · 6:42 am</span>
</div>;
const bubble = (me) => ({ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '88%', padding: '10px 12px', borderRadius: me ? '14px 4px 14px 14px' : '4px 14px 14px 14px', background: me ? '#D9FDD3' : '#fff', font: '400 14px/1.45 var(--font-sans)' });
const PicWhatsApp = () => <div style={{ ...sheet(false), background: '#E9EDEF' }}>
  <div style={bubble(false)}>Hi Ravi, your Monthly plan ends in 3 days. Renew here: <span style={{ color: BLUE }}>dumbbel.fit/r/…</span></div>
  <div style={bubble(true)}>Paid ✅</div>
  <div style={bubble(false)}>Thanks! Payment of ₹1,500 received.</div>
</div>;
const PicStaff = () => <div style={sheet(true)}>
  {[['Suresh', 'Front desk', 'On shift since 6:00 am'], ['Priya', 'Trainer', '7:00 am – 1:00 pm'], ['Mahesh', 'Manager', 'Not in today']].map(([n, r, t]) => <div key={n} style={line(true)}><span>{n}<span style={sub(true)}>{r}</span></span><span style={{ font: '400 12px/1.2 var(--font-sans)', color: '#A1A1A6' }}>{t}</span></div>)}
</div>;
const PicReports = () => <div style={{ ...sheet(false), flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 210, padding: '20px 20px 0' }}>
  {[38, 52, 44, 70, 62, 84, 96].map((h, i) => <div key={i} style={{ flex: 1, height: `${h}%`, borderRadius: '8px 8px 0 0', background: i === 6 ? INK : '#D2D2D7' }} />)}
</div>;
const PicPass = () => <div style={{ ...sheet(false), alignItems: 'center', paddingBottom: 26 }}>
  <span style={{ font: '600 15px/1.2 var(--font-sans)' }}>Ravi Kumar</span>
  <span style={{ font: '400 13px/1.2 var(--font-sans)', color: GREY }}>Monthly · 18 days left</span>
  <div style={{ width: 128, height: 128, borderRadius: 16, background: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="qr-code" size={100} color={INK} /></div>
</div>;
const PicStreak = () => <div style={{ ...sheet(true), alignItems: 'center', paddingBottom: 30 }}>
  <span style={{ font: '600 56px/1 var(--font-display)' }}>12</span>
  <span style={{ font: '400 14px/1.2 var(--font-sans)', color: '#A1A1A6' }}>day streak</span>
  <div style={{ display: 'flex', gap: 6 }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} style={{ width: 28, height: 28, borderRadius: 99, display: 'grid', placeItems: 'center', font: '600 12px/1 var(--font-sans)', background: i < 6 ? '#FF791B' : '#2C2C2E', color: '#fff' }}>{d}</span>)}</div>
</div>;
const PicRenew = () => <div style={sheet(false)}>
  <div style={line(false)}><span>Monthly<span style={sub(false)}>30 days</span></span><b>₹1,500</b></div>
  <div style={{ ...line(false), outline: `2px solid ${BLUE}` }}><span>Quarterly<span style={sub(false)}>90 days</span></span><b>₹3,999</b></div>
  <div style={{ padding: 12, borderRadius: 99, background: BLUE, color: '#fff', textAlign: 'center', font: '500 15px/1.2 var(--font-sans)' }}>Renew and pay with UPI</div>
</div>;

// ---------- sections ----------
function Hero({ go }) {
  return <section style={{ ...wrap, paddingTop: 'clamp(40px,7vw,80px)' }}>
    <div className="hm-hero" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24 }}>
      <h1 style={{ margin: 0, font: '600 clamp(48px,8vw,80px)/1.05 var(--font-display)', letterSpacing: '-0.015em', color: INK }}>Your gym.</h1>
      <div className="hm-hero-right" style={{ textAlign: 'right', maxWidth: 380 }}>
        <p style={{ margin: 0, font: '600 clamp(21px,2.2vw,28px)/1.18 var(--font-display)', color: INK }}>The simple way to run members, payments and check-ins.</p>
        <div className="hm-hero-links" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16, alignItems: 'flex-end' }}>
          <button type="button" className="hm-link" onClick={() => go('register')}>Register your gym ›</button>
          <button type="button" className="hm-link" onClick={() => go('login')}>Gym login ›</button>
          <button type="button" className="hm-link" onClick={() => go('member')}>Member app ›</button>
        </div>
      </div>
    </div>
  </section>;
}

const TILES = [['users', 'Members', 'features'], ['indian-rupee', 'Payments', 'features'], ['qr-code', 'QR check-in', 'features'], ['message-circle', 'Reminders', 'features'], ['id-card', 'Staff', 'features'], ['chart-column', 'Reports', 'features'], ['smartphone', 'Member app', 'members'], ['circle-help', 'Help', 'help']];

function Tiles({ go }) {
  return <div className="hm-row" style={{ gap: 16, paddingTop: 'clamp(32px,5vw,56px)', paddingBottom: 8 }}>
    {TILES.map(([ic, t, id]) => <button key={t} type="button" className="hm-tile" onClick={() => go(id)}><span className="hm-tile-ic"><Icon name={ic} size={40} /></span>{t}</button>)}
  </div>;
}

// ---------- why DUMBBEL: premium for the gym and for its members ----------
function Why() {
  const prem = (tag, title, text, points, dark) => <article className="hm-card" style={{ flex: '1 1 320px', padding: 30, background: dark ? '#000' : '#fff', color: dark ? '#F5F5F7' : INK }}>
    <div style={{ font: '600 12px/1.3 var(--font-sans)', letterSpacing: '.02em', textTransform: 'uppercase', color: dark ? '#FF791B' : ORANGE }}>{tag}</div>
    <h3 style={{ margin: '6px 0 0', font: '600 28px/1.14 var(--font-display)' }}>{title}</h3>
    <p style={{ margin: '10px 0 0', font: '400 17px/1.47 var(--font-sans)', color: dark ? '#A1A1A6' : GREY }}>{text}</p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10, marginTop: 22 }}>
      {points.map(([ic, t]) => <div key={t} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderRadius: 14, background: dark ? '#1C1C1E' : BG }}>
        <Icon name={ic} size={22} color={dark ? '#2997FF' : BLUE} /><span style={{ font: '500 15px/1.3 var(--font-sans)' }}>{t}</span>
      </div>)}
    </div>
  </article>;
  return <section>
    <Head id="why" strong="Why DUMBBEL." rest="A premium experience for your gym and everyone in it." />
    <div style={{ ...wrap, display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 8 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, paddingBottom: 16 }}>
        {prem('For the gym', 'Run like a premium gym.', 'The things members notice: a proper check-in at the door, receipts for every payment and messages that arrive on time.',
          [['qr-code', 'Your own QR at the entrance'], ['receipt-indian-rupee', 'A receipt for every payment'], ['message-circle', 'WhatsApp from your gym’s number'], ['chart-column', 'Collections and renewals at a glance']], false)}
        {prem('For your members', 'An app that feels premium.', 'Every member gets your gym in their pocket. It keeps them coming back.',
          [['scan-line', 'Check in with their phone'], ['calendar-check', 'Plan and days left, always clear'], ['flame', 'Streaks and badges for showing up'], ['refresh-cw', 'Renew and pay from home']], true)}
      </div>
    </div>
  </section>;
}

function ForGyms() {
  return <section>
    <Head id="features" strong="For gyms." rest="Everything the front desk needs." />
    <Row>
      <Card dark tag="Members and plans" title="Every member, every plan." text="Add members one by one or import your Excel sheet. Monthly, quarterly or yearly plans, with joining fees and discounts."><PicMembers /></Card>
      <Card tag="Payments" title="Who paid. Who owes." text="Record cash, UPI or card. See today’s collection, pending dues, and download receipts."><PicPayments /></Card>
      <Card dark tag="QR check-in" title="One poster at the door." text="Members scan it with their phone. Expired plans are stopped at the entrance."><PicQr /></Card>
      <Card tag="Renewal reminders" title="Reminders on WhatsApp." text="Sent before a plan ends, with a link to renew and pay."><PicWhatsApp /></Card>
      <Card dark tag="Staff" title="Your team, their own logins." text="Choose what each person can see. Staff mark attendance with the same QR."><PicStaff /></Card>
      <Card tag="Reports" title="Know your numbers." text="Collections, renewals, new members and attendance, by day and by month."><PicReports /></Card>
    </Row>
  </section>;
}

function ForMembers({ go }) {
  return <section>
    <Head id="members" strong="For members." rest="Your pass, your streak, your plan." />
    <Row>
      <Card w={340} tag="Pass" title="Check in with your phone." text="Sign in with the number your gym has. Scan the QR at the entrance."><PicPass /></Card>
      <Card w={340} dark tag="Visits" title="Keep the streak going." text="See your visits and days left on your plan."><PicStreak /></Card>
      <Card w={340} tag="Renew" title="Renew from home." text="Pick a plan and pay online. No queue at the desk."><PicRenew /></Card>
      <article className="hm-card" style={{ width: 'min(340px, calc(100vw - 56px))', height: 500, padding: 30, background: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14 }}>
        <h3 style={{ margin: 0, font: '600 28px/1.14 var(--font-display)', color: INK }}>Already a member?</h3>
        <p style={{ margin: 0, font: '400 17px/1.47 var(--font-sans)', color: GREY }}>Open the member app and sign in with your phone number.</p>
        <button type="button" className="hm-link" style={{ alignSelf: 'flex-start' }} onClick={() => go('member')}>Open the member app ›</button>
      </article>
    </Row>
  </section>;
}

const STEPS = [
  ['Register your gym', 'Your name, phone number and gym details. It takes about five minutes.'],
  ['Add plans and members', 'Create your plans, then add members or upload the list you already have.'],
  ['Put up the QR', 'Print the poster from the dashboard and stick it at the entrance. Members can start checking in the same day.'],
];

function How({ go }) {
  return <section>
    <Head id="how" strong="Getting started." rest="Three steps. Free to set up." />
    <Row>
      {STEPS.map(([t, d], i) => <article key={t} className="hm-card" style={{ width: 'min(360px, calc(100vw - 56px))', minHeight: 260, padding: 30, background: '#fff', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ font: '600 48px/1 var(--font-display)', color: '#D2D2D7' }}>{i + 1}</span>
        <h3 style={{ margin: '10px 0 0', font: '600 24px/1.17 var(--font-display)', color: INK }}>{t}</h3>
        <p style={{ margin: 0, font: '400 17px/1.47 var(--font-sans)', color: GREY }}>{d}</p>
        {i === 0 ? <button type="button" className="hm-link" style={{ alignSelf: 'flex-start', marginTop: 'auto' }} onClick={() => go('register')}>Register your gym ›</button> : null}
      </article>)}
    </Row>
  </section>;
}

const FAQ = [
  ['How much does it cost to start?', 'Setting up your gym is free. Register, add your members and start checking people in.'],
  ['Can I bring my existing members?', 'Yes. Upload your Excel or Google Sheet. We match the columns (name, phone, plan, dates, amount) and show you what will be imported before anything is saved.'],
  ['Do I need a scanner or any machine?', 'No. Print your gym’s QR and stick it at the entrance. Members scan it with their phone. Staff can also check people in by name.'],
  ['What happens when a plan expires?', 'Their check-in is refused and you see who tried, so the desk can renew them on the spot.'],
  ['Can staff use it without seeing everything?', 'Yes. Give each person a role (manager, receptionist, trainer) and choose what they can do, like taking payments.'],
];

function Faq() {
  return <section style={{ paddingBottom: 'clamp(48px,7vw,80px)' }}>
    <Head id="faq" strong="Questions." rest="The ones gym owners ask first." />
    <div style={{ ...wrap, marginTop: 8 }}>
      <div style={{ borderRadius: 18, background: '#fff', padding: '4px 28px' }}>
        {FAQ.map(([q, a], i) => <details key={q} className="hm-faq" style={{ borderTop: i ? '1px solid #E8E8ED' : 0 }}>
          <summary style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '20px 0', cursor: 'pointer', listStyle: 'none', font: '600 17px/1.4 var(--font-sans)', color: INK }}>{q}<span className="hm-sign" aria-hidden style={{ flex: 'none', color: GREY }}>+</span></summary>
          <p style={{ margin: '0 0 20px', maxWidth: 720, font: '400 17px/1.47 var(--font-sans)', color: GREY }}>{a}</p>
        </details>)}
      </div>
    </div>
  </section>;
}

export function Footer({ go }) {
  const [phone, setPhone] = useState('+914048552210');
  useEffect(() => { getConfig().then((c) => c?.support_phone && setPhone(c.support_phone)); }, []);
  const pretty = phone.replace(/^\+91(\d{2})(\d{4})(\d{4})$/, '+91 $1 $2 $3');
  const link = (label, id, href) => <a key={label} href={href || ROUTES[id] || '#'} onClick={(e) => { if (!href) { e.preventDefault(); go(id); } }} style={{ font: '400 12px/1.4 var(--font-sans)', color: '#424245', textDecoration: 'none' }}>{label}</a>;
  return <footer id="contact" style={{ background: BG, padding: '0 0 24px' }}>
    <div style={{ ...wrap, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ borderTop: '1px solid #D2D2D7', paddingTop: 18, display: 'flex', flexWrap: 'wrap', gap: '12px 32px', alignItems: 'center', justifyContent: 'space-between' }}>
        <Wordmark size={15} />
        <nav style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 20px' }}>
          {link('Gym login', 'login')}{link('Member login', 'member')}{link('Register', 'register')}{link('Help', 'help')}
          {link('hello@dumbbel.fit', null, 'mailto:hello@dumbbel.fit')}{link(pretty, null, `tel:${phone}`)}
        </nav>
      </div>
      <div style={{ borderTop: '1px solid #D2D2D7', paddingTop: 14, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', font: '400 12px/1.4 var(--font-sans)', color: GREY }}>
        <span>Copyright © {new Date().getFullYear()} DUMBBEL.fit. Made in Hyderabad.</span>
        <span style={{ display: 'flex', gap: 16 }}>{link('Privacy', 'privacy')}{link('Terms', 'terms')}</span>
      </div>
    </div>
  </footer>;
}

export default function Home() {
  const go = useSiteGo();
  return <SiteLayout>
    <style>{CSS}</style>
    <div style={{ background: '#fff', borderBottom: '1px solid #E8E8ED', padding: '14px 20px', textAlign: 'center', font: '400 14px/1.4 var(--font-sans)', color: INK }}>
      Free to set up. Bring your Excel list of members and we’ll import it. <button type="button" className="hm-link" style={{ fontSize: 14 }} onClick={() => go('register')}>Register your gym ›</button>
    </div>
    <main style={{ background: BG, overflowX: 'hidden' }}>
      <Hero go={go} /><Tiles go={go} /><Why /><ForGyms /><ForMembers go={go} /><How go={go} /><Faq />
    </main>
    <Footer go={go} />
  </SiteLayout>;
}
