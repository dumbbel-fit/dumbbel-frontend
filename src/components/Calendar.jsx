import { todayISO } from '../lib/format';

export function visitedDates(d, month) {
  const set = new Set();
  if (!d) return set;
  if (Array.isArray(d.days) && d.days.every((x) => typeof x === 'number') && month) { d.days.forEach((n) => set.add(`${month}-${String(n).padStart(2, '0')}`)); return set; }
  const src = d.days || d.dates || d.visits || d.checkins || d.items || d.calendar || [];
  if (Array.isArray(src)) {
    src.forEach((x) => {
      if (typeof x === 'string') set.add(x.slice(0, 10));
      else if (x && (x.count === undefined || x.count > 0) && x.visited !== false) {
        const v = x.date || x.day || x.business_date || x.created_at || x.checked_in_at;
        if (v) set.add(String(v).slice(0, 10));
      }
    });
  } else if (typeof src === 'object') {
    Object.entries(src).forEach(([k, v]) => { if (v) set.add(k.slice(0, 10)); });
  }
  return set;
}

export function shiftMonth(m, n) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export default function MonthCalendar({ month, data }) {
  const on = visitedDates(data, month);
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const today = todayISO();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(<div key={`b${i}`} className="cal-d blank" />);
  for (let d = 1; d <= days; d++) {
    const iso = `${month}-${String(d).padStart(2, '0')}`;
    cells.push(<div key={iso} className={`cal-d ${on.has(iso) ? 'on' : ''} ${iso === today ? 'today' : ''}`} title={iso}>{d}</div>);
  }
  return (
    <div className="cal">
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i} className="cal-h">{d}</div>)}
      {cells}
    </div>
  );
}

export function MonthNav({ month, setMonth }) {
  const label = new Date(month + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const cur = todayISO().slice(0, 7);
  return (
    <div className="row" style={{ gap: 4 }}>
      <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">‹</button>
      <b style={{ minWidth: 120, textAlign: 'center' }}>{label}</b>
      <button className="icon-btn" disabled={month >= cur} onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">›</button>
    </div>
  );
}
