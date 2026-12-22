// Festival atmosphere for gym dashboards, switched on globally from the Executive Console.
// The animation itself lives in lib/festivalFx.js (one canvas, interactive).
import { useEffect, useRef, useState } from 'react';
import DS from '../ds';
import { useAuth } from '../lib/auth';
import { startFestivalFx } from '../lib/festivalFx';

const { Icon } = DS;

export const FESTIVAL_META = {
  christmas: {
    desc: 'Falling snow that settles on cards. Move the cursor to stir it, brush the tops to knock it off.',
    label: 'Christmas',
    greeting: 'Merry Christmas',
    icon: 'snowflake',
    mode: 'fall',
    glyph: '❄',
    bar: 'linear-gradient(90deg, rgba(22,101,52,.38), rgba(148,178,206,.55), rgba(185,28,28,.34))',
    colors: ['rgba(128,164,198,.52)', 'rgba(156,188,218,.44)', 'rgba(104,142,178,.36)', 'rgba(180,204,226,.5)'],
    dotColor: '#2E6F5E',
    pillBg: 'rgba(255,255,255,.88)',
    pillBorder: 'rgba(148,178,206,.45)',
    pillFg: '#1D1D1F',
  },
  new_year: {
    desc: 'Twinkling gold starlight. Click for a tiny firework.',
    label: 'New Year',
    greeting: 'Happy New Year',
    icon: 'sparkles',
    mode: 'twinkle',
    glyph: '✦',
    bar: 'linear-gradient(90deg, rgba(180,142,60,.45), rgba(217,178,92,.55), rgba(29,29,31,.25))',
    colors: ['rgba(196,154,60,.52)', 'rgba(217,178,92,.46)', 'rgba(140,140,148,.35)'],
    dotColor: '#B8892A',
    pillBg: 'rgba(255,255,255,.9)',
    pillBorder: 'rgba(196,154,60,.38)',
    pillFg: '#1D1D1F',
  },
  diwali: {
    desc: 'Warm embers rising softly. Click for a spark burst.',
    label: 'Diwali',
    greeting: 'Happy Diwali',
    icon: 'flame',
    mode: 'rise',
    glyph: '✦',
    bar: 'linear-gradient(90deg, rgba(217,119,6,.45), rgba(245,158,11,.55), rgba(180,83,9,.38))',
    colors: ['rgba(234,148,20,.46)', 'rgba(245,176,56,.42)', 'rgba(217,119,6,.36)'],
    dotColor: '#D97706',
    pillBg: 'rgba(255,253,247,.92)',
    pillBorder: 'rgba(234,148,20,.36)',
    pillFg: '#1D1D1F',
  },
  holi: {
    desc: 'Soft pastel colour motes. Click for a colour puff.',
    label: 'Holi',
    greeting: 'Happy Holi',
    icon: 'sparkles',
    mode: 'fall',
    glyph: '•',
    bar: 'linear-gradient(90deg, rgba(236,72,153,.42), rgba(245,158,11,.42), rgba(34,197,94,.4), rgba(59,130,246,.42))',
    colors: ['rgba(236,72,153,.32)', 'rgba(245,158,11,.32)', 'rgba(16,185,129,.3)', 'rgba(59,130,246,.32)', 'rgba(168,85,247,.3)'],
    dotColor: '#DB2777',
    pillBg: 'rgba(255,255,255,.9)',
    pillBorder: 'rgba(236,72,153,.28)',
    pillFg: '#1D1D1F',
  },
  pongal: {
    desc: 'Warm harvest embers rising.',
    label: 'Pongal / Sankranti',
    greeting: 'Happy Pongal',
    icon: 'sun',
    mode: 'rise',
    glyph: '•',
    bar: 'linear-gradient(90deg, rgba(217,119,6,.42), rgba(234,179,8,.48), rgba(22,163,74,.35))',
    colors: ['rgba(217,119,6,.38)', 'rgba(234,179,8,.42)', 'rgba(34,139,84,.3)'],
    dotColor: '#CA8A04',
    pillBg: 'rgba(255,254,248,.9)',
    pillBorder: 'rgba(234,179,8,.38)',
    pillFg: '#1D1D1F',
  },
  ugadi: {
    desc: 'Marigold petals drifting down.',
    label: 'Ugadi / Gudi Padwa',
    greeting: 'Happy Ugadi',
    icon: 'flower-2',
    mode: 'fall',
    glyph: '•',
    bar: 'linear-gradient(90deg, rgba(234,148,20,.42), rgba(22,163,74,.38), rgba(245,158,11,.42))',
    colors: ['rgba(234,148,20,.4)', 'rgba(22,163,74,.3)', 'rgba(245,180,60,.42)'],
    dotColor: '#D97706',
    pillBg: 'rgba(255,254,249,.9)',
    pillBorder: 'rgba(234,148,20,.35)',
    pillFg: '#1D1D1F',
  },
  eid: {
    desc: 'Silver & gold starlight twinkle.',
    label: 'Eid',
    greeting: 'Eid Mubarak',
    icon: 'moon',
    mode: 'twinkle',
    glyph: '✦',
    bar: 'linear-gradient(90deg, rgba(16,120,90,.38), rgba(196,162,76,.48), rgba(16,120,90,.38))',
    colors: ['rgba(196,162,76,.48)', 'rgba(16,120,90,.34)', 'rgba(148,163,184,.42)'],
    dotColor: '#0F766E',
    pillBg: 'rgba(255,255,255,.9)',
    pillBorder: 'rgba(196,162,76,.38)',
    pillFg: '#1D1D1F',
  },
  onam: {
    desc: 'Floral petals drifting down.',
    label: 'Onam',
    greeting: 'Happy Onam',
    icon: 'flower-2',
    mode: 'fall',
    glyph: '•',
    bar: 'linear-gradient(90deg, rgba(202,158,52,.48), rgba(234,179,8,.42), rgba(22,163,74,.3))',
    colors: ['rgba(202,158,52,.44)', 'rgba(234,179,8,.38)', 'rgba(180,140,56,.34)'],
    dotColor: '#B8892A',
    pillBg: 'rgba(255,254,248,.92)',
    pillBorder: 'rgba(202,158,52,.38)',
    pillFg: '#1D1D1F',
  },
  navratri: {
    desc: 'Amber & crimson sparks rising.',
    label: 'Navratri / Dussehra',
    greeting: 'Happy Dussehra',
    icon: 'flame',
    mode: 'rise',
    glyph: '✦',
    bar: 'linear-gradient(90deg, rgba(194,65,12,.42), rgba(234,148,20,.48), rgba(190,24,93,.36))',
    colors: ['rgba(217,119,6,.4)', 'rgba(190,24,93,.3)', 'rgba(234,179,8,.4)'],
    dotColor: '#C2410C',
    pillBg: 'rgba(255,253,249,.9)',
    pillBorder: 'rgba(217,119,6,.35)',
    pillFg: '#1D1D1F',
  },
  republic_day: {
    desc: 'Saffron, white & green motes falling.',
    label: 'Republic Day',
    greeting: 'Happy Republic Day',
    icon: 'flag',
    mode: 'fall',
    glyph: '•',
    bar: 'linear-gradient(90deg, rgba(255,153,51,.58) 0%, rgba(255,153,51,.58) 33%, rgba(226,232,240,.85) 33%, rgba(226,232,240,.85) 66%, rgba(19,136,8,.52) 66%, rgba(19,136,8,.52) 100%)',
    colors: ['rgba(255,153,51,.38)', 'rgba(19,136,8,.34)', 'rgba(30,64,175,.32)'],
    dotColor: '#138808',
    pillBg: 'rgba(255,255,255,.92)',
    pillBorder: 'rgba(203,213,225,.7)',
    pillFg: '#1D1D1F',
  },
  independence_day: {
    desc: 'Saffron, white & green motes falling.',
    label: 'Independence Day',
    greeting: 'Happy Independence Day',
    icon: 'flag',
    mode: 'fall',
    glyph: '•',
    bar: 'linear-gradient(90deg, rgba(255,153,51,.58) 0%, rgba(255,153,51,.58) 33%, rgba(226,232,240,.85) 33%, rgba(226,232,240,.85) 66%, rgba(19,136,8,.52) 66%, rgba(19,136,8,.52) 100%)',
    colors: ['rgba(255,153,51,.38)', 'rgba(19,136,8,.34)', 'rgba(30,64,175,.32)'],
    dotColor: '#FF9933',
    pillBg: 'rgba(255,255,255,.92)',
    pillBorder: 'rgba(203,213,225,.7)',
    pillFg: '#1D1D1F',
  },
};

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function FxCanvas({ festival }) {
  const ref = useRef(null);
  useEffect(() => (ref.current ? startFestivalFx(ref.current, festival) : undefined), [festival]);
  return <canvas ref={ref} className="dbf-fest-canvas" aria-hidden="true" />;
}

export function FestivalOverlay({ festival, greeting, preview = false }) {
  const theme = FESTIVAL_META[festival];
  const [hidden, setHidden] = useState(false);
  const [fxOff, setFxOff] = useState(false);

  useEffect(() => {
    if (preview) { setHidden(false); setFxOff(false); return; }
    try {
      setHidden(sessionStorage.getItem(`dbf.fest.hide.${festival}`) === '1');
      setFxOff(localStorage.getItem(`dbf.fest.fxoff.${festival}`) === '1');
    } catch { /* */ }
  }, [festival, preview]);

  if (!theme) return null;
  const label = (greeting || '').trim() || theme.greeting;
  const dismiss = () => { setHidden(true); if (!preview) { try { sessionStorage.setItem(`dbf.fest.hide.${festival}`, '1'); } catch { /* */ } } };
  const toggleFx = () => {
    const next = !fxOff; setFxOff(next);
    if (!preview) { try { if (next) localStorage.setItem(`dbf.fest.fxoff.${festival}`, '1'); else localStorage.removeItem(`dbf.fest.fxoff.${festival}`); } catch { /* */ } }
  };

  return <>
    <div className="dbf-fest-bar" style={{ background: theme.bar }} aria-hidden="true" />
    {!fxOff && !reducedMotion() ? <FxCanvas festival={festival} /> : null}
    {!hidden ? (
      <div className="dbf-fest-pill" style={{ background: theme.pillBg, borderColor: theme.pillBorder, color: theme.pillFg }}>
        <Icon name={theme.icon} size={13} color={theme.dotColor} />
        <span>{label}</span>
        {preview ? <em className="dbf-fest-tag">Preview</em> : null}
        <button type="button" onClick={toggleFx} aria-label={fxOff ? 'Turn effect on' : 'Turn effect off'} title={fxOff ? 'Turn effect on' : 'Turn effect off'} className="dbf-fest-x">
          <Icon name={fxOff ? 'play' : 'pause'} size={11} />
        </button>
        <button type="button" onClick={dismiss} aria-label="Hide greeting" title="Hide greeting" className="dbf-fest-x">
          <Icon name="x" size={11} />
        </button>
      </div>
    ) : null}
  </>;
}

/** Mounted in the gym dashboard shell. Reads the active platform festival from the API. */
export function DashboardFestival() {
  const { api } = useAuth();
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    let alive = true;
    const load = () => { api.get('/v1/festival').then((d) => { if (alive) setCfg(d); }).catch(() => {}); };
    load();
    const id = setInterval(load, 5 * 60 * 1000);
    const onVis = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { alive = false; clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [api]);

  if (!cfg?.enabled || !cfg?.festival) return null;
  return <FestivalOverlay festival={cfg.festival} greeting={cfg.greeting} />;
}
