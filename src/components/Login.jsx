import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { sendOtp, useAuth, verifyOtp } from '../lib/auth';
import { phoneIn } from '../lib/format';
import { Alert, Button, Field, Input, PhoneInput } from './ui';
import Logo, { Mark } from './Logo';

export default function Login({ heading = 'Welcome back', sub = 'Log in with your phone number.', aside, footer, onLoggedIn }) {
  const { app, completeLogin } = useAuth();
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [cool, setCool] = useState(0);
  const handle = useRef(null);
  const rc = useRef(null);

  useEffect(() => {
    if (cool <= 0) return undefined;
    const t = setTimeout(() => setCool((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cool]);

  const send = async (e) => {
    e?.preventDefault();
    if (phone.length !== 10) { setErr({ message: 'Enter your 10-digit mobile number.' }); return; }
    setBusy(true); setErr(null);
    try {
      handle.current = await sendOtp(app, phoneIn(phone), rc.current);
      setStep('code'); setCode(''); setCool(30);
    } catch (e2) { setErr(e2); } finally { setBusy(false); }
  };

  const verify = async (e) => {
    e?.preventDefault();
    if (code.length < 4) return;
    setBusy(true); setErr(null);
    try {
      const res = await verifyOtp(handle.current, code);
      const s = completeLogin(res);
      onLoggedIn?.(s);
    } catch (e2) { setErr(e2); } finally { setBusy(false); }
  };

  return (
    <div className="auth-split">
      <div className="auth-panel">
        <Link to="/" className="auth-logo"><Logo size={20} /></Link>
        <div className="auth-form">
          <h1>{step === 'phone' ? heading : 'Enter the code'}</h1>
          <p className="muted">{step === 'phone' ? sub : <>We sent a 6-digit code to <b>+91 {phone}</b>. <button className="link" onClick={() => setStep('phone')}>Change</button></>}</p>
          {err && (
            <Alert tone="error">
              {err.message}
              {err.code === 'NOT_GYM_STAFF' && <> <Link to="/register">Register your gym →</Link></>}
            </Alert>
          )}
          {step === 'phone' ? (
            <form onSubmit={send} className="stack">
              <Field label="Mobile number"><PhoneInput value={phone} onChange={setPhone} autoFocus /></Field>
              <Button type="submit" size="lg" loading={busy} className="w-full">Send code</Button>
            </form>
          ) : (
            <form onSubmit={verify} className="stack">
              <Field label="Verification code">
                <Input className="input otp-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="••••••" />
              </Field>
              <Button type="submit" size="lg" loading={busy} disabled={code.length < 4} className="w-full">Verify & continue</Button>
              <div className="center muted small">
                {cool > 0 ? `Resend code in ${cool}s` : <button type="button" className="link" onClick={send}>Resend code</button>}
              </div>
            </form>
          )}
          <div ref={rc} />
          {footer && <div className="auth-foot">{footer}</div>}
        </div>
        <p className="muted small auth-legal">By continuing you agree to Dumbbel.fit's Terms & Privacy Policy.</p>
      </div>
      <div className="auth-aside">
        {aside || (
          <div className="auth-aside-inner">
            <div className="glow-tile"><Mark size={56} color="#fff" /></div>
            <h2>Run your gym,<br />not spreadsheets.</h2>
            <p>Members, renewals, QR check-ins and payments — in one calm place.</p>
          </div>
        )}
      </div>
    </div>
  );
}
