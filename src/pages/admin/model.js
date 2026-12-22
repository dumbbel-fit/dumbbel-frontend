// Normalises API objects into the shapes the design-system components expect.
import { fmtDate, fmtTime, ago, todayISO } from '../../lib/format';

const dayDiff = (iso) => {
  if (!iso) return null;
  const a = new Date(todayISO() + 'T00:00:00Z');
  const b = new Date(String(iso).slice(0, 10) + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
};
const digits = (p) => String(p?.number || p || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
export const phone10 = digits;
export const phoneFmt = (p) => { const d = digits(p); return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : d || '—'; };

export function membership(ms) {
  if (!ms) return null;
  const start = ms.start_date || ms.starts_on;
  const end = ms.end_date || ms.ends_on;
  const dl = ms.days_left ?? dayDiff(end);
  const total = ms.duration_days || ms.total_days || (start && end ? dayDiff(end) - dayDiff(start) + 1 : null);
  return {
    ...ms,
    id: ms.id || ms.membership_id,
    plan: ms.plan_name || ms.plan?.name || 'Membership',
    start, end, startLabel: fmtDate(start), endLabel: fmtDate(end),
    status: ms.status || (dl !== null && dl < 0 ? 'expired' : 'active'),
    daysLeft: dl, totalDays: total,
    pricePaise: ms.price_paise ?? ms.amount_paise,
    duePaise: ms.due_paise ?? ms.balance_paise ?? 0,
    code: ms.code || ms.membership_code || ms.number,
  };
}

export function member(m) {
  if (!m) return null;
  const cm = membership(m.current_membership || m.current || m.membership || (m.plan_name || m.end_date ? { plan_name: m.plan_name, end_date: m.end_date, start_date: m.start_date, status: m.membership_status } : null));
  const archived = m.status === 'archived';
  const status = archived ? 'archived' : (m.membership_status || cm?.status || (m.status && m.status !== 'active' ? m.status : null) || (cm ? 'active' : 'no_plan'));
  const last = m.last_visit_at || m.last_checkin_at || m.stats?.last_visit_at;
  return {
    ...m,
    name: m.name || m.member_name || 'Member',
    mid: m.code || m.member_code || '',
    phone: phoneFmt(m.phone),
    phoneRaw: digits(m.phone),
    plan: cm?.plan || m.plan_name || '—',
    status,
    expiry: cm?.endLabel || (m.end_date ? fmtDate(m.end_date) : '—'),
    endISO: cm?.end || m.end_date,
    daysLeft: cm?.daysLeft ?? dayDiff(m.end_date),
    lastVisit: last ? ago(last) : 'Never',
    lastVisitAt: last,
    app: !!(m.on_app || m.has_app || m.app_user || m.app_linked),
    duePaise: m.due_paise ?? m.current?.due_paise ?? 0,
    hasDues: m.has_dues ?? (m.due_paise > 0),
    pt: m.pt?.enabled ? m.pt : null,
    joined: m.joined_at || m.joined_on || m.created_at,
    photo: m.photo_url,
    current: cm,
  };
}

export function payment(p) {
  const mem = p.member || {};
  const voided = p.status === 'voided';
  return {
    ...p,
    memberName: mem.name || p.member_name || 'Member',
    memberId: p.member_id || mem.id,
    plan: p.plan_name || p.membership?.plan_name || p.membership?.name || '',
    amount: (p.amount_paise || 0) / 100,
    duePaise: p.due_paise || 0,
    method: p.method || 'cash',
    date: fmtDate(p.paid_at || p.created_at),
    dateTime: (p.paid_at || p.created_at),
    txn: p.reference || p.receipt_no || p.receipt_number || p.code || (p.id ? String(p.id).slice(0, 8).toUpperCase() : ''),
    // design statuses: paid | partial | refunded …  API: recorded | voided
    dsStatus: voided ? 'refunded' : (p.due_paise > 0 ? 'partial' : 'paid'),
    voided,
    source: p.source === 'app' ? 'app' : 'manual',
    raw_source: p.source,
    by: p.recorded_by?.name || p.recorded_by?.user?.name || p.staff_name || p.actor?.name || (p.source === 'import' ? 'Import' : ''),
  };
}

export function checkin(c) {
  const m = c.member || {};
  const at = c.created_at || c.checked_in_at || c.at;
  return {
    ...c,
    name: m.name || c.member_name || 'Member',
    memberId: c.member_id || m.id,
    plan: c.plan_name || m.plan_name || '',
    time: fmtTime(at),
    at,
    ok: (c.result || 'success') === 'success',
    result: c.result || 'success',
    by: c.method === 'manual' ? 'Manual' : c.staff_name || c.by?.name ? `QR · ${c.staff_name || c.by?.name}` : 'QR scan',
  };
}

// API scan result → DS ScanResult state
export const scanState = (r) => ({
  success: 'success', duplicate: 'duplicate', expired: 'expired', frozen: 'frozen', cancelled: 'suspended', not_started: 'suspended',
  suspended: 'suspended', not_member: 'notfound', invalid_token: 'invalid', gym_inactive: 'suspended',
}[r] || 'invalid');

export const hourLabel = (h) => { const n = Number(h); if (isNaN(n)) return String(h); return n === 0 ? '12a' : n < 12 ? `${n}a` : n === 12 ? '12p' : `${n - 12}p`; };
export function series(src, labelFn = (x) => x) {
  if (!src) return [];
  // by_hour is a plain array of 24 counts (index = hour); trim leading/trailing empty hours.
  if (Array.isArray(src) && src.every((x) => typeof x === 'number')) {
    const first = src.findIndex((v) => v > 0); const last = src.length - 1 - [...src].reverse().findIndex((v) => v > 0);
    if (first < 0) return [];
    const a = Math.max(0, first - 1); const b = Math.min(src.length - 1, last + 1);
    return src.slice(a, b + 1).map((v, i) => ({ label: labelFn(a + i), value: v }));
  }
  if (Array.isArray(src)) return src.map((x) => ({ label: labelFn(x.hour ?? x.date ?? x.day ?? x.label ?? x.key), value: Number(x.count ?? x.total ?? x.success ?? x.value ?? x.checkins ?? 0) }));
  return Object.entries(src).map(([k, v]) => ({ label: labelFn(k), value: Number(typeof v === 'object' ? v.count ?? v.total : v) || 0 }));
}
export const dayLabel = (d) => (String(d).length >= 10 ? new Date(String(d).slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }) : String(d));
export const dateLabel = (d) => (String(d).length >= 10 ? String(Number(String(d).slice(8, 10))) : String(d));

export const roleLabel = (r, staffRole) => (r === 'owner' ? 'Owner' : staffRole ? staffRole.charAt(0).toUpperCase() + staffRole.slice(1) : r ? r.charAt(0).toUpperCase() + r.slice(1) : 'Staff');
export const staffName = (s) => s?.user?.name || s?.name || 'Staff';
export const staffPhone = (s) => s?.user?.phone || s?.phone;

// Visit days for a calendar month: API returns `days` as day-of-month integers.
export function visitDays(d, month) {
  const out = new Set();
  const src = d?.days || d?.dates || d?.visits || [];
  (Array.isArray(src) ? src : []).forEach((x) => {
    if (typeof x === 'number') out.add(x);
    else if (typeof x === 'string' && x.slice(0, 7) === month) out.add(Number(x.slice(8, 10)));
    else if (x && typeof x === 'object') { const v = x.date || x.day; if (typeof v === 'number') out.add(v); else if (v && String(v).slice(0, 7) === month) out.add(Number(String(v).slice(8, 10))); }
  });
  return [...out];
}

// Search text → API `q`: phone-like input is reduced to digits (the API matches phone digits).
export const searchQ = (q) => {
  const t = String(q || '').trim();
  if (/^[+\d\s()-]+$/.test(t)) { const d = t.replace(/\D/g, ''); return d.length === 12 && d.startsWith('91') ? d.slice(2) : d; }
  return t;
};
