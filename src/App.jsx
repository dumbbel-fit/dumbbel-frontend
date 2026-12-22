import { lazy, Suspense, useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import { Loading, ToastProvider } from './components/ui';
import Logo from './components/Logo';
import './ds';
import Home from './pages/site/Home';

const Register = lazy(() => import('./pages/site/Auth').then((m) => ({ default: m.Register })));
const Pending = lazy(() => import('./pages/site/Auth').then((m) => ({ default: m.Pending })));
const Help = lazy(() => import('./pages/site/Auth').then((m) => ({ default: m.Help })));
const Legal = lazy(() => import('./pages/site/Legal'));
const AdminApp = lazy(() => import('./pages/admin/AdminApp'));
const MemberApp = lazy(() => import('./pages/member/MemberApp'));
const ConsoleApp = lazy(() => import('./pages/console/ConsoleApp'));
const Renew = lazy(() => import('./pages/site/Renew'));
const SelfCheckinPage = lazy(() => import('./pages/member/SelfCheckin').then((m) => ({ default: m.SelfCheckinPage })));

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <div className="notfound">
      <Logo size={22} />
      <h1>404</h1>
      <p className="muted">This page skipped leg day. It doesn't exist.</p>
      <Link className="btn btn-primary" to="/">Back home</Link>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ScrollTop />
      <Suspense fallback={<div className="full-center"><Loading /></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/terms" element={<Legal kind="terms" />} />
          <Route path="/privacy" element={<Legal kind="privacy" />} />
          <Route path="/help" element={<Help />} />
          <Route path="/register" element={<AuthProvider app="web"><Register /></AuthProvider>} />
          <Route path="/register/pending" element={<AuthProvider app="web"><Pending /></AuthProvider>} />
          <Route path="/admin/*" element={<AuthProvider app="admin"><AdminApp /></AuthProvider>} />
          <Route path="/member/*" element={<AuthProvider app="member"><MemberApp /></AuthProvider>} />
          <Route path="/renew/:token" element={<Renew />} />
          <Route path="/checkin" element={<AuthProvider app="member"><SelfCheckinPage /></AuthProvider>} />
          <Route path="/console/*" element={<AuthProvider app="console"><ConsoleApp /></AuthProvider>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ToastProvider>
  );
}
