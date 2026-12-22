export const rupees = (paise, { decimals } = {}) => {
  if (paise === null || paise === undefined || paise === '') return '—';
  const n = Number(paise) / 100;
  const d = decimals ?? (n % 1 === 0 ? 0 : 2);
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
};
export const toPaise = (r) => Math.round(Number(String(r).replace(/[^\d.]/g, '') || 0) * 100);

const TZ = 'Asia/Kolkata';
export const fmtDate = (v, opts = {}) => {
  if (!v) return '—';
  const d = new Date(v.length === 10 ? v + 'T00:00:00+05:30' : v);
  if (isNaN(d)) return v;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: opts.short ? undefined : 'numeric', timeZone: TZ });
};
export const fmtTime = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d)) return v;
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
};
export const fmtDateTime = (v) => (v ? `${fmtDate(v, { short: true })}, ${fmtTime(v)}` : '—');
export const ago = (v) => {
  if (!v) return '—';
  const s = (Date.now() - new Date(v).getTime()) / 1000;
  if (isNaN(s)) return v;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return fmtDate(v);
};
export const todayISO = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
export const monthISO = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: TZ }).slice(0, 7);
export const addDays = (iso, n) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const phoneStr = (p) => {
  if (!p) return '—';
  if (typeof p === 'string') return p.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
  return `+91 ${p.number}`;
};
export const phoneIn = (num) => ({ country: 'IN', number: String(num).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '') });

export const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
export const title = (s = '') => String(s).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const plural = (n, w) => `${n ?? 0} ${w}${n === 1 ? '' : 's'}`;

/** An area that starts with the gym's own name ("Lions Fitness Gym Bachupally MBV Plaza" for "Lions Fitness Gym")
 *  without the repeat → "Bachupally MBV Plaza". */
export const shortArea = (area, name) => {
  const a = String(area || '').trim();
  const n = String(name || '').trim();
  if (n && a.toLowerCase().startsWith(n.toLowerCase())) return a.slice(n.length).replace(/^[\s,·-]+/, '') || a;
  return a;
};
