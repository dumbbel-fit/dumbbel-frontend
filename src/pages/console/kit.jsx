// Shared bits for the console pages.
import DS from '../../ds';

const { SegmentedControl } = DS;

export const inr = (p) => { const v = (Number(p) || 0) / 100; return v >= 1e7 ? `₹${(v / 1e7).toFixed(2)} Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(2)} L` : `₹${Math.round(v).toLocaleString('en-IN')}`; };
export const n = (v) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('en-IN'));
export const pct = (v) => (v === null || v === undefined ? '—' : `${v}%`);
export const panel = { background: '#fff', border: '1px solid var(--border-default)', borderRadius: 20, padding: 20 };
export const h = { font: 'var(--type-h4)', margin: 0 };
export const cap = { font: 'var(--type-caption)', color: 'var(--grey-500)' };
export const grid = (min, gap = 12) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit,minmax(min(100%,${min}),1fr))`, gap });
export const RANGES = [{ value: '7d', label: '7D' }, { value: '30d', label: '30D' }, { value: '90d', label: '90D' }, { value: '365d', label: '1Y' }];

export function Header({ title, sub, rng, setRng, actions }) {
  return <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
    <div><h1 style={{ margin: 0, font: 'var(--type-h1)', fontSize: 'clamp(24px,3vw,32px)', letterSpacing: 'var(--tracking-h1)' }}>{title}</h1>{sub ? <p style={{ margin: '6px 0 0', color: 'var(--grey-500)' }}>{sub}</p> : null}</div>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>{actions}{setRng ? <SegmentedControl size="sm" value={rng} onChange={setRng} options={RANGES} /> : null}</div>
  </div>;
}

export function Panel({ title, action, children, style }) {
  return <section style={{ ...panel, ...style }}>{title ? <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}><h3 style={h}>{title}</h3>{action}</div> : null}{children}</section>;
}
