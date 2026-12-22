import DS from '../../ds';
import { Footer, SiteLayout, useSiteGo } from './Home';

const h1 = { margin: '0 0 8px', font: '600 clamp(30px,4vw,40px)/1.1 var(--font-display)', letterSpacing: '-0.015em' };
const h2 = { margin: '32px 0 8px', font: 'var(--type-h3)', letterSpacing: 'var(--tracking-h3)' };
const p = { margin: '0 0 10px', font: 'var(--type-body)', color: 'var(--grey-700)' };

export default function Legal({ kind }) {
  const go = useSiteGo();
  const terms = kind === 'terms';
  return <SiteLayout>
    <article style={{ maxWidth: 'var(--container-text)', margin: '0 auto', padding: 'clamp(48px,8vw,96px) var(--gutter) 0' }}>
      <h1 style={h1}>{terms ? 'Terms of Use' : 'Privacy Policy'}</h1>
      <p style={{ ...p, color: 'var(--grey-500)' }}>Last updated {new Date().getFullYear()}</p>
      {terms ? <>
        <h2 style={h2}>Using DUMBBEL.fit</h2><p style={p}>DUMBBEL.fit provides software for gyms to manage members, memberships, check-ins and payments, and an app for members of those gyms. By using the service you agree to these terms.</p>
        <h2 style={h2}>Gym accounts</h2><p style={p}>Gym owners are responsible for the accuracy of member and payment records they create and for the staff they add. Gyms must complete verification before members can check in with the app QR.</p>
        <h2 style={h2}>Payments and refunds</h2><p style={p}>Payments recorded in DUMBBEL.fit are records of transactions between a gym and its members. Refunds are handled by the gym directly.</p>
        <h2 style={h2}>Closing your account</h2><p style={p}>You can request account deletion from your settings. Requests are processed within 30 days.</p>
      </> : <>
        <h2 style={h2}>What we collect</h2><p style={p}>Your mobile number for sign-in, profile details you choose to add, gym membership and visit records, and payment records created by your gym.</p>
        <h2 style={h2}>How we use it</h2><p style={p}>To let you sign in, show your memberships and visits, let your gym run check-ins and renewals, and send service messages such as OTPs and membership reminders.</p>
        <h2 style={h2}>Sharing</h2><p style={p}>Your gym sees the membership, visit and payment records related to that gym. QR codes contain short-lived tokens, never your phone number or name. We do not sell personal data.</p>
        <h2 style={h2}>Your choices</h2><p style={p}>You can update your profile, mark a membership as “not mine”, or request account deletion at any time.</p>
      </>}
      <DS.Button variant="link" onClick={() => go('home')} style={{ marginTop: 24 }}>Back to home</DS.Button>
    </article>
    <Footer go={go} />
  </SiteLayout>;
}
