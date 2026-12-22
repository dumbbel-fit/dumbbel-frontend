// Clean, minimalistic, interactive charts for the gym dashboard (smooth curves, Y-axis scale, average line, edge-safe tooltips).
import { useId, useMemo, useRef, useState } from 'react';

function niceMax(v) {
  if (!v || v <= 0) return 4;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const nice = f <= 1.2 ? 1.2 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10;
  return nice * exp;
}

// Monotone cubic spline (Fritsch-Carlson) — smooth curves that never overshoot below 0 or create fake bumps.
function smoothPath(pts, maxY) {
  const n = pts.length;
  if (!n) return '';
  if (n === 1) return `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  const d = [];
  const m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0] || 1;
    d.push((pts[i + 1][1] - pts[i][1]) / dx);
  }
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let p = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const dx = (x1 - x0) / 3;
    const cy0 = Math.min(maxY, Math.max(0, y0 + m[i] * dx));
    const cy1 = Math.min(maxY, Math.max(0, y1 - m[i + 1] * dx));
    p += ` C${(x0 + dx).toFixed(1)} ${cy0.toFixed(1)}, ${(x1 - dx).toFixed(1)} ${cy1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return p;
}

export function CleanLineChart({
  data = [],
  labels = [],
  height = 200,
  format = (v) => String(v),
  axisFormat,
  color = '#111112',
  showAvg = false,
  unit = '',
}) {
  const uid = useId().replace(/:/g, '');
  const wrapRef = useRef(null);
  const [hv, setHv] = useState(null);

  const W = 600, H = height;
  const maxVal = useMemo(() => niceMax(Math.max(0, ...data)), [data]);
  const avgVal = useMemo(() => {
    const nz = data.filter((v) => v > 0);
    return nz.length >= 2 ? nz.reduce((a, b) => a + b, 0) / nz.length : 0;
  }, [data]);
  const n = Math.max(data.length, 1);
  const xAt = (i) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
  const yAt = (v) => H - (Math.max(0, v) / maxVal) * (H - 12) - 4;
  const pts = useMemo(() => data.map((v, i) => [xAt(i), yAt(v)]), [data, maxVal, H]);
  const lineD = useMemo(() => smoothPath(pts, H), [pts, H]);
  const areaD = pts.length > 1 ? `${lineD} L${pts[pts.length - 1][0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z` : '';
  const fmtAxis = axisFormat || format;

  const pickIdx = (clientX) => {
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r || !r.width) return;
    const pct = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    setHv(Math.round(pct * (n - 1)));
  };

  // Thin out x-axis labels if there are many points (e.g. 30 days)
  const step = n > 16 ? Math.ceil(n / 6) : n > 10 ? 2 : 1;
  const hvPct = hv != null && n > 1 ? (hv / (n - 1)) * 100 : 50;
  const tipShift = hvPct < 16 ? '0%' : hvPct > 84 ? '-100%' : '-50%';

  return <div className="dbf-ch-wrap">
    <div className="dbf-ch-body">
      <div className="dbf-ch-yaxis" style={{ height }}>
        <span>{fmtAxis(maxVal)}</span>
        <span>{fmtAxis(maxVal / 2)}</span>
        <span>{fmtAxis(0)}</span>
      </div>
      <div ref={wrapRef} className="dbf-ch-plot" style={{ height }}
        onMouseMove={(e) => pickIdx(e.clientX)}
        onMouseLeave={() => setHv(null)}
        onTouchStart={(e) => e.touches[0] && pickIdx(e.touches[0].clientX)}
        onTouchMove={(e) => e.touches[0] && pickIdx(e.touches[0].clientX)}
        onTouchEnd={() => setHv(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={H} style={{ display: 'block', overflow: 'visible' }}>
          <defs>
            <linearGradient id={`g-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.14" />
              <stop offset="100%" stopColor={color} stopOpacity="0.0" />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((t) => {
            const yy = yAt(maxVal * t);
            return <line key={t} x1="0" x2={W} y1={yy} y2={yy} stroke={t === 0 ? 'var(--grey-200)' : 'var(--grey-100)'}
              strokeDasharray={t === 0 ? undefined : '3 3'} strokeWidth="1" vectorEffect="non-scaling-stroke" />;
          })}
          {showAvg && avgVal > 0 ? <line x1="0" x2={W} y1={yAt(avgVal)} y2={yAt(avgVal)}
            stroke="var(--grey-400)" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" /> : null}
          {areaD ? <path d={areaD} fill={`url(#g-${uid})`} /> : null}
          {lineD ? <path d={lineD} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /> : null}
          {hv != null ? <line x1={xAt(hv)} x2={xAt(hv)} y1="0" y2={H} stroke="var(--grey-300)" strokeWidth="1" vectorEffect="non-scaling-stroke" /> : null}
        </svg>

        {showAvg && avgVal > 0 && hv == null ? (
          <span className="dbf-ch-avg" style={{ top: Math.max(2, yAt(avgVal) - 18) }}>Avg {fmtAxis(avgVal)}</span>
        ) : null}

        {hv != null && data[hv] !== undefined ? <>
          <span className="dbf-ch-dot" style={{ left: `${hvPct}%`, top: yAt(data[hv]), borderColor: color }} />
          <div className="dbf-ch-tip" style={{ left: `${hvPct}%`, top: Math.max(4, yAt(data[hv]) - 46), transform: `translateX(${tipShift})` }}>
            <span className="dbf-ch-tip-l">{labels[hv] || ''}</span>
            <b className="tabular">{format(data[hv])}{unit}</b>
          </div>
        </> : null}
      </div>
    </div>

    {labels.length ? <div className="dbf-ch-xaxis" style={{ paddingLeft: 44 }}>
      {labels.map((l, i) => {
        const show = i === 0 || i === n - 1 || i % step === 0;
        return <span key={i} className={hv === i ? 'is-on' : undefined} style={{ flex: 1, textAlign: i === 0 ? 'left' : i === n - 1 ? 'right' : 'center' }}>
          {show ? l : ''}
        </span>;
      })}
    </div> : null}
  </div>;
}

export function CleanBarChart({
  data = [],
  height = 180,
  highlightIndex,
  highlightTag,
  format = (v) => String(v),
  axisFormat,
  color = '#111112',
  showAvg = false,
}) {
  const [hv, setHv] = useState(null);
  const vals = data.map((d) => d.value || 0);
  const maxVal = useMemo(() => niceMax(Math.max(0, ...vals)), [vals]);
  const avgVal = useMemo(() => {
    const nz = vals.filter((v) => v > 0);
    return nz.length >= 2 ? nz.reduce((a, b) => a + b, 0) / nz.length : 0;
  }, [vals]);
  const hi = highlightIndex;
  const n = data.length;
  const fmtAxis = axisFormat || format;
  const step = n > 18 ? Math.ceil(n / 6) : n > 12 ? 2 : 1;

  return <div className="dbf-ch-wrap">
    <div className="dbf-ch-body">
      <div className="dbf-ch-yaxis" style={{ height }}>
        <span>{fmtAxis(maxVal)}</span>
        <span>{fmtAxis(maxVal / 2)}</span>
        <span>0</span>
      </div>
      <div className="dbf-ch-bars" style={{ height }} onMouseLeave={() => setHv(null)}>
        {[0, 0.5, 1].map((t) => (
          <span key={t} className="dbf-ch-grid" style={{ bottom: `${t * 100}%`, borderStyle: t === 0 ? 'solid' : 'dashed', borderColor: t === 0 ? 'var(--grey-200)' : 'var(--grey-100)' }} />
        ))}
        {showAvg && avgVal > 0 ? (
          <span className="dbf-ch-grid dbf-ch-grid-avg" style={{ bottom: `${(avgVal / maxVal) * 100}%` }}>
            {hv == null ? <em className="dbf-ch-avg-in">Avg {fmtAxis(avgVal)}</em> : null}
          </span>
        ) : null}
        {data.map((d, i) => {
          const v = d.value || 0;
          const pct = Math.max(0, Math.min(100, (v / maxVal) * 100));
          const isHi = hv === i || (hv == null && i === hi);
          const isEdgeL = n > 3 && i === 0;
          const isEdgeR = n > 3 && i === n - 1;
          const shift = isEdgeL ? '0%' : isEdgeR ? '-100%' : '-50%';
          const leftPos = isEdgeL ? '0%' : isEdgeR ? '100%' : '50%';
          return <div key={i} className="dbf-ch-col" onMouseEnter={() => setHv(i)} onTouchStart={() => setHv(i)}>
            {hv === i ? <div className="dbf-ch-tip" style={{ left: leftPos, bottom: `calc(${Math.min(82, pct)}% + 10px)`, transform: `translateX(${shift})` }}>
              <span className="dbf-ch-tip-l">{d.fullLabel || d.label}{i === hi && highlightTag ? ` · ${highlightTag}` : ''}</span>
              <b className="tabular">{format(v)}</b>
            </div> : null}
            <div className={`dbf-ch-bar${isHi ? ' is-hi' : ''}${v === 0 ? ' is-zero' : ''}`}
              style={{ height: v > 0 ? `${Math.max(3, pct)}%` : '2px', background: isHi && v > 0 ? color : undefined }} />
          </div>;
        })}
      </div>
    </div>

    <div className="dbf-ch-xaxis" style={{ paddingLeft: 44 }}>
      {data.map((d, i) => {
        const show = n <= 12 || i === 0 || i === n - 1 || i % step === 0;
        const on = hv === i || (hv == null && i === hi);
        return <span key={i} className={on ? 'is-on' : undefined} style={{ flex: 1, textAlign: 'center' }}>
          {show ? d.label : ''}
        </span>;
      })}
    </div>
  </div>;
}

/** Minimal segmented proportion bar + clean legend rows (for payment methods, member status, etc.). */
export function MixBar({ items = [], format = (v) => String(v), onSelect }) {
  const total = items.reduce((a, x) => a + (x.value || 0), 0);
  const nonZero = items.filter((x) => (x.value || 0) > 0);
  return <div className="dbf-mix">
    <div className="dbf-mix-track">
      {total > 0 ? nonZero.map((x) => (
        <span key={x.key || x.label} className="dbf-mix-seg"
          style={{ width: `${Math.max(2, (x.value / total) * 100)}%`, background: x.color || '#111112' }}
          title={`${x.label}: ${format(x.value)} (${Math.round((x.value / total) * 100)}%)`} />
      )) : <span className="dbf-mix-empty" />}
    </div>
    <div className="dbf-mix-list">
      {items.map((x) => {
        const pct = total > 0 ? Math.round(((x.value || 0) / total) * 100) : 0;
        const Tag = onSelect && x.key ? 'button' : 'div';
        return <Tag key={x.key || x.label} type={Tag === 'button' ? 'button' : undefined}
          className={`dbf-mix-row${Tag === 'button' ? ' is-click' : ''}`}
          onClick={Tag === 'button' ? () => onSelect(x.key) : undefined}>
          <span className="dbf-mix-dot" style={{ background: x.color || '#111112' }} />
          <span className="dbf-mix-lbl">{x.label}</span>
          <span className="dbf-mix-pct tabular">{pct}%</span>
          <b className="dbf-mix-val tabular">{format(x.value || 0)}</b>
        </Tag>;
      })}
    </div>
  </div>;
}
