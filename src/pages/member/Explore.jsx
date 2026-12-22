// DUMBBEL Explore — find gyms near you on a map (price pins, photos, hours), open a listing and book a visit.
// API: GET /v1/discover/gyms · GET /v1/discover/gyms/{id} · POST/GET /v1/me/visits · POST /v1/me/visits/{id}/cancel
import { useEffect, useMemo, useRef, useState } from 'react';
import { Route, Routes, useNavigate, useParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi, useDebounced } from '../../lib/hooks';
import { useIsMobile, useNotify } from '../admin/kit';

const { Button, Badge, Icon, IconButton, Spinner, Alert, EmptyState, Input, Textarea, FilterChip, SegmentedControl, BottomSheet, Modal } = DS;

const LOC_KEY = 'dumbbel.explore.loc';
const FALLBACK = { lat: 17.385, lng: 78.4867 }; // Hyderabad
const inr = (p) => '₹' + Math.round((Number(p) || 0) / 100).toLocaleString('en-IN');
const shortInr = (p) => { const r = Math.round((Number(p) || 0) / 100); return r >= 1000 ? `₹${(r / 1000).toFixed(r % 1000 >= 50 && r < 10000 ? 1 : 0).replace(/\.0$/, '')}k` : `₹${r}`; };
const per = (d) => (d >= 28 && d <= 31 ? 'month' : d === 1 ? 'day' : d === 7 ? 'week' : d >= 89 && d <= 92 ? '3 months' : d >= 180 && d <= 183 ? '6 months' : d >= 360 ? 'year' : `${d} days`);
const km = (d) => (d == null ? null : d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(d < 10 ? 1 : 0)} km`);
const card = { background: '#fff', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-lg)' };
const DAYK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const tLabel = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const VSTATUS = { requested: ['warning', 'Waiting for the gym'], confirmed: ['success', 'Confirmed'], cancelled: ['neutral', 'Cancelled'], visited: ['info', 'Visited'], no_show: ['neutral', 'Missed'], joined: ['success', 'Joined'] };
const GOALS = ['Weight loss', 'Muscle gain', 'General fitness', 'Strength', 'Cardio', 'Just looking'];
const RADIUS = 'var(--radius-lg)';

// OpenStreetMap standard tiles (free; attribution required by the OSM tile policy).
const osmTiles = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' });
// DUMBBEL logo pin: the black bolt tile with a pointer; the tip marks the gym's exact spot.
const GLYPH = '<g fill="#fff"><rect x="10" y="25" width="5" height="14" rx="2.5"/><rect x="18" y="18" width="6" height="28" rx="3"/><rect x="40" y="18" width="6" height="28" rx="3"/><rect x="49" y="25" width="5" height="14" rx="2.5"/><path d="M34.5 19 26 34h6l-2.5 11L38 30h-6l2.5-11z"/></g>';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const logoPin = ({ label, on }) => L.divIcon({
  className: 'dbx-mk-wrap', iconSize: [44, 54], iconAnchor: [22, 52],
  html: `<div class="dbx-mk${on ? ' on' : ''}"><svg viewBox="0 0 44 54" width="44" height="54" aria-hidden="true"><path d="M14 2h16a12 12 0 0 1 12 12v16a12 12 0 0 1-12 12h-3.2L22 51l-4.8-9H14A12 12 0 0 1 2 30V14A12 12 0 0 1 14 2z" fill="#0A0A0A" stroke="#fff" stroke-width="2.5"/><g transform="translate(4 4) scale(.5625)">${GLYPH}</g></svg>${label ? `<span class="dbx-mk-price">${esc(label)}</span>` : ''}</div>`,
});

/** Image that falls back to a branded placeholder when the file is missing (e.g. a 404 from storage). */
function GymImg({ src, alt = '', style, iconSize = 34 }) {
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); }, [src]);
  if (!src || bad) return <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg, var(--grey-100), var(--grey-200))', ...style }}><DS.LogoMark size={iconSize} style={{ opacity: 0.85 }} /></div>;
  return <img src={src} alt={alt} loading="lazy" onError={() => setBad(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...style }} />;
}

function Sheet({ title, description, onClose, children, footer }) {
  const mobile = useIsMobile();
  if (mobile) return <BottomSheet open onClose={onClose} title={title} description={description} footer={footer}>{children}</BottomSheet>;
  return <Modal open onClose={onClose} title={title} description={description} footer={footer} width={480}>{children}</Modal>;
}

function useGeo() {
  const [loc, setLoc] = useState(() => { try { return JSON.parse(sessionStorage.getItem(LOC_KEY) || 'null'); } catch { return null; } });
  const [state, setState] = useState(loc ? 'ok' : 'idle');
  const ask = () => {
    if (!navigator.geolocation) { setState('denied'); return; }
    setState('asking');
    navigator.geolocation.getCurrentPosition((p) => {
      const v = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) };
      setLoc(v); setState('ok'); try { sessionStorage.setItem(LOC_KEY, JSON.stringify(v)); } catch { /* */ }
    }, () => setState('denied'), { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  };
  useEffect(() => { if (!loc) ask(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { loc, state, ask };
}

// ---------------------------------------------------------------- map
function GymMap({ gyms, me, selected, onSelect, height }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const fitted = useRef('');
  useEffect(() => {
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([me?.lat || FALLBACK.lat, me?.lng || FALLBACK.lng], 13);
    osmTiles().addTo(m);
    L.control.zoom({ position: 'topright' }).addTo(m);
    m.attributionControl.setPrefix(false);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    m.on('click', () => onSelect(null));
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = map.current; if (!m) return;
    layer.current.clearLayers();
    if (me) L.marker([me.lat, me.lng], { interactive: false, icon: L.divIcon({ className: '', iconSize: [18, 18], html: '<span class="dbx-me"></span>' }) }).addTo(layer.current);
    const pts = [];
    gyms.filter((g) => g.lat != null).forEach((g) => {
      const on = g.id === selected;
      const label = g.price_from ? shortInr(g.price_from.per_month_paise) + '/mo' : g.name.split(' ')[0];
      const mk = L.marker([g.lat, g.lng], { title: g.name, riseOnHover: true, zIndexOffset: on ? 1000 : 0, icon: logoPin({ label, on }) });
      mk.on('click', (e) => { L.DomEvent.stopPropagation(e); onSelect(g.id); });
      mk.addTo(layer.current);
      pts.push([g.lat, g.lng]);
    });
    const key = gyms.map((g) => g.id).join(',') + (me ? `${me.lat},${me.lng}` : '');
    if (key !== fitted.current) {
      fitted.current = key;
      if (pts.length) m.fitBounds(L.latLngBounds(me ? [...pts, [me.lat, me.lng]] : pts).pad(0.15), { maxZoom: 15, animate: false });
      else if (me) m.setView([me.lat, me.lng], 13);
    }
  }, [gyms, me, selected]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const g = gyms.find((x) => x.id === selected);
    if (g?.lat != null && map.current && !map.current.getBounds().pad(-0.2).contains([g.lat, g.lng])) map.current.panTo([g.lat, g.lng]);
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={el} className="dbx-map" style={{ height, width: '100%', borderRadius: RADIUS, overflow: 'hidden', background: 'var(--grey-100)', zIndex: 0, border: '1px solid var(--border-default)' }} />;
}

// ---------------------------------------------------------------- cards
function Photos({ photos, height = 220, radius = 16, children, showCount }) {
  const [i, setI] = useState(0);
  const [bad, setBad] = useState([]);
  const ok = (photos || []).filter((p) => p && !bad.includes(p));
  const list = ok.length ? ok : [null];
  return <div style={{ position: 'relative', height, borderRadius: radius, overflow: 'hidden', background: 'var(--grey-100)' }}>
    <div onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} style={{ display: 'flex', height: '100%', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none' }} className="dbx-noscroll">
      {list.map((p, k) => <div key={p || k} style={{ flex: '0 0 100%', height: '100%', scrollSnapAlign: 'start' }}>{p ? <img src={p} alt="" loading="lazy" onError={() => setBad((b) => [...b, p])} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : <GymImg iconSize={Math.min(56, Math.round(height / 4))} />}</div>)}
    </div>
    {list.length > 1 ? <div style={{ position: 'absolute', bottom: 10, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 5, pointerEvents: 'none' }}>{list.slice(0, 6).map((_, k) => <span key={k} style={{ width: k === Math.min(i, 5) ? 16 : 6, height: 6, borderRadius: 3, background: k === Math.min(i, 5) ? '#fff' : 'rgba(255,255,255,.6)', boxShadow: '0 0 2px rgba(0,0,0,.3)', transition: 'width .2s' }} />)}</div> : null}
    {showCount && ok.length > 1 ? <span style={{ position: 'absolute', bottom: 12, right: 12, padding: '5px 9px', borderRadius: 99, background: 'rgba(0,0,0,.6)', color: '#fff', font: '500 12px/1 var(--font-sans)' }}>{Math.min(i, ok.length - 1) + 1} / {ok.length}</span> : null}
    {children}
  </div>;
}

const Price = ({ pf, big }) => (pf ? <span style={{ font: `${big ? 600 : 500} ${big ? 17 : 14}px/1.2 var(--font-sans)` }}>{pf.amount_paise < pf.list_price_paise ? <s style={{ color: 'var(--grey-400)', fontWeight: 400, marginRight: 6 }}>{inr(pf.list_price_paise)}</s> : null}<b>{inr(pf.amount_paise)}</b><span style={{ fontWeight: 400, color: 'var(--grey-600)' }}> / {per(pf.duration_days)}</span></span> : <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>Ask for prices</span>);

const OpenTag = ({ h }) => (h?.known ? <span style={{ color: h.open ? 'var(--green-700)' : 'var(--red-600)', fontWeight: 500 }}>{h.open ? `Open${h.closes_at ? ' · till ' + tLabel(h.closes_at) : ''}` : 'Closed now'}</span> : null);

function GymCard({ g, onOpen, compact, onClose }) {
  const place = [g.area?.trim(), g.city].filter(Boolean).join(', ') || 'Gym';
  const meta = <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}><OpenTag h={g.hours} />{g.facilities?.length ? <span>{g.hours?.known ? '· ' : ''}{g.facilities.slice(0, compact ? 2 : 3).join(' · ')}</span> : null}</span>;
  if (compact) return <div style={{ position: 'relative', display: 'flex', gap: 12, padding: 10, background: '#fff', border: '1px solid var(--border-default)', borderRadius: RADIUS, boxShadow: 'var(--shadow-modal)' }}>
    <button type="button" onClick={onOpen} aria-label={'Open ' + g.name} style={{ position: 'absolute', inset: 0, border: 'none', background: 'none', cursor: 'pointer', borderRadius: RADIUS }} />
    <div style={{ width: 96, height: 96, flex: 'none', borderRadius: 12, overflow: 'hidden' }}><GymImg src={g.cover_url || g.photos?.[0]} iconSize={30} /></div>
    <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, paddingRight: onClose ? 26 : 0, pointerEvents: 'none' }}>
      <b style={{ font: '600 15px/1.25 var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.name}</b>
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{place}{g.distance_km != null ? ` · ${km(g.distance_km)}` : ''}</span>
      {meta}
      <span style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><Price pf={g.price_from} /><span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, font: '600 13px/1 var(--font-sans)' }}>View<Icon name="chevron-right" size={15} /></span></span>
    </span>
    {onClose ? <button type="button" aria-label="Close preview" onClick={onClose} style={{ position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: '50%', border: 'none', background: 'var(--grey-100)', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Icon name="x" size={14} /></button> : null}
  </div>;
  return <button type="button" onClick={onOpen} className="dbx-card" style={{ display: 'flex', flexDirection: 'column', gap: 0, width: '100%', padding: 0, border: '1px solid var(--border-default)', borderRadius: RADIUS, background: '#fff', cursor: 'pointer', textAlign: 'left', overflow: 'hidden' }}>
    <Photos photos={g.photos?.length ? g.photos : g.cover_url ? [g.cover_url] : []} height={200} radius={0}>
      {g.visits_enabled ? <span style={{ position: 'absolute', top: 12, left: 12, padding: '6px 10px', borderRadius: 99, background: 'rgba(255,255,255,.95)', font: '600 12px/1 var(--font-sans)', boxShadow: '0 1px 3px rgba(0,0,0,.12)' }}>Free visit</span> : null}
      {g.distance_km != null ? <span style={{ position: 'absolute', top: 12, right: 12, padding: '6px 10px', borderRadius: 99, background: 'rgba(10,10,10,.75)', color: '#fff', font: '600 12px/1 var(--font-sans)' }}>{km(g.distance_km)}</span> : null}
    </Photos>
    <span style={{ display: 'flex', flexDirection: 'column', gap: 5, padding: '14px 16px 16px' }}>
      <b style={{ font: '600 16px/1.25 var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.name}</b>
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{place}</span>
      {meta}
      <span style={{ marginTop: 6, paddingTop: 10, borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><Price pf={g.price_from} /><span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, font: '600 13px/1 var(--font-sans)' }}>View gym<Icon name="chevron-right" size={15} /></span></span>
    </span>
  </button>;
}

// ---------------------------------------------------------------- explore home
function ExploreHome() {
  const { api } = useAuth();
  const nav = useNavigate();
  const mobile = useIsMobile();
  const { loc, state, ask } = useGeo();
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 350);
  const [radius, setRadius] = useState(10);
  const [view, setView] = useState('map');
  const [sort, setSort] = useState('distance');
  const [openNow, setOpenNow] = useState(false);
  const [maxPrice, setMaxPrice] = useState(null);
  const [sel, setSel] = useState(null);
  const [visits, setVisits] = useState(false);
  const useLoc = loc && !dq;
  const res = useApi(() => api.get('/v1/discover/gyms', { ...(useLoc ? { lat: loc.lat, lng: loc.lng, radius_km: radius } : {}), q: dq || undefined, sort: sort === 'price' ? 'price' : undefined, limit: 100 }), [useLoc ? loc.lat : null, useLoc ? loc.lng : null, radius, dq, sort]);
  const my = useApi(() => api.get('/v1/me/visits'), []);
  const all = items(res.data);
  const list = useMemo(() => all.filter((g) => (!openNow || g.hours?.open) && (!maxPrice || (g.price_from && g.price_from.per_month_paise <= maxPrice))), [all, openNow, maxPrice]);
  const selected = list.find((g) => g.id === sel);
  const upcoming = items(my.data).filter((v) => ['requested', 'confirmed'].includes(v.status));
  const noPin = list.filter((g) => g.lat == null || g.lng == null).length;
  const mapH = mobile ? 'max(340px, calc(100dvh - var(--bnav-h) - 380px))' : 600;
  const open = (g) => nav(`/member/explore/${g.id}`);

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <div style={{ minWidth: 0 }}><h1 style={{ margin: 0, font: '600 26px/1.15 var(--font-display)', letterSpacing: '-0.015em' }}>Explore gyms</h1><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{useLoc ? `Within ${radius} km of you` : dq ? `Results for “${dq}”` : 'All gyms on DUMBBEL.fit'}</span></div>
      <button type="button" onClick={() => setVisits(true)} style={{ position: 'relative', flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, height: 38, padding: '0 14px', borderRadius: 99, border: '1px solid ' + (upcoming.length ? 'var(--grey-950)' : 'var(--border-default)'), background: upcoming.length ? 'var(--grey-950)' : '#fff', color: upcoming.length ? '#fff' : 'var(--grey-900)', font: '500 13px/1 var(--font-sans)', cursor: 'pointer' }}><Icon name="calendar-check" size={15} />My visits{upcoming.length ? <span style={{ minWidth: 18, height: 18, padding: '0 5px', borderRadius: 99, background: '#fff', color: 'var(--grey-950)', display: 'grid', placeItems: 'center', font: '700 11px/1 var(--font-sans)' }}>{upcoming.length}</span> : null}</button>
    </div>
    <Input icon="search" value={q} onChange={setQ} placeholder="Search gym, area or city" size="lg" />
    {state === 'denied' && !dq ? <Alert tone="info" title="Turn on location to see gyms near you" action={<Button size="sm" variant="secondary" onClick={ask}>Try again</Button>}>Showing all gyms for now.</Alert> : null}
    <div className="dbx-noscroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '0 -16px', padding: '0 16px' }}>
      {useLoc ? [5, 10, 25].map((r) => <FilterChip key={r} label={`${r} km`} active={radius === r} onClick={() => setRadius(r)} />) : null}
      <FilterChip label="Open now" active={openNow} onClick={() => setOpenNow(!openNow)} />
      <FilterChip label="Under ₹1,500" active={maxPrice === 150000} onClick={() => setMaxPrice(maxPrice === 150000 ? null : 150000)} />
      <FilterChip label="Under ₹3,000" active={maxPrice === 300000} onClick={() => setMaxPrice(maxPrice === 300000 ? null : 300000)} />
      <FilterChip label={sort === 'price' ? 'Cheapest first' : 'Nearest first'} icon="arrow-up-down" active onClick={() => setSort(sort === 'price' ? 'distance' : 'price')} />
    </div>
    <SegmentedControl fullWidth value={view} onChange={setView} options={[{ value: 'map', label: 'Map' }, { value: 'list', label: `List${list.length ? ' · ' + list.length : ''}` }]} />
    {view === 'map' && noPin > 0 && !res.loading ? <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, background: 'var(--grey-50)', border: '1px solid var(--border-subtle)', font: 'var(--type-body-s)', color: 'var(--grey-700)' }}><Icon name="map-pin-off" size={16} color="var(--grey-500)" /><span style={{ flex: 1 }}>{noPin} gym{noPin > 1 ? 's haven’t' : ' hasn’t'} added a map location yet.</span><button type="button" onClick={() => setView('list')} style={{ border: 'none', background: 'none', padding: 0, font: '600 13px/1 var(--font-sans)', textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>See list</button></div> : null}
    {res.error ? <Alert tone="danger" title="Couldn’t load gyms" action={<Button size="sm" variant="secondary" onClick={() => res.reload()}>Retry</Button>}>{res.error.message}</Alert> : null}
    {view === 'map' ? <div style={{ position: 'relative' }}>
      <GymMap gyms={list} me={useLoc ? loc : null} selected={sel} onSelect={setSel} height={mapH} />
      {res.loading ? <span style={{ position: 'absolute', top: 12, left: 12, zIndex: 500, background: '#fff', borderRadius: 99, padding: '6px 10px', boxShadow: 'var(--shadow-pop)', display: 'flex', gap: 6, alignItems: 'center', font: 'var(--type-caption)' }}><Spinner size={12} />Finding gyms…</span> : null}
      {loc && !dq ? null : state !== 'ok' && !dq ? <button type="button" onClick={ask} style={{ position: 'absolute', top: 12, left: 12, zIndex: 500, border: 'none', background: '#fff', borderRadius: 99, padding: '8px 12px', boxShadow: 'var(--shadow-pop)', display: 'flex', gap: 6, alignItems: 'center', font: '500 13px/1 var(--font-sans)', cursor: 'pointer' }}><Icon name="locate-fixed" size={14} />Use my location</button> : null}
      <div style={{ position: 'absolute', left: 10, right: 10, bottom: 26, zIndex: 500 }}>
        {selected ? <GymCard g={selected} compact onOpen={() => open(selected)} onClose={() => setSel(null)} />
          : !res.loading && !list.length ? <div style={{ ...card, padding: 14, boxShadow: 'var(--shadow-pop)', font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>No gyms here yet. {useLoc && radius < 25 ? <button type="button" onClick={() => setRadius(25)} style={{ border: 'none', background: 'none', padding: 0, textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>Search 25 km</button> : 'Try another area.'}</div>
            : list.length ? <div style={{ ...card, padding: '10px 14px', boxShadow: 'var(--shadow-pop)', font: '500 13px/1.3 var(--font-sans)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span>{list.length - noPin} gym{list.length - noPin === 1 ? '' : 's'} on the map · tap a pin</span><button type="button" onClick={() => setView('list')} style={{ border: 'none', background: 'none', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>List</button></div> : null}
      </div>
    </div> : <div style={{ display: 'grid', gridTemplateColumns: mobile ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
      {res.loading && !res.data ? <div style={{ padding: 40, display: 'grid', placeItems: 'center' }}><Spinner /></div> : list.length ? list.map((g) => <GymCard key={g.id} g={g} onOpen={() => open(g)} />)
        : <div style={card}><EmptyState compact icon="map-pin-off" title="No gyms found" description={useLoc ? 'Try a bigger distance or search by area.' : 'Try another search.'} /></div>}
    </div>}
    {visits ? <MyVisits onClose={() => { setVisits(false); my.reload(true); }} /> : null}
  </div>;
}

// ---------------------------------------------------------------- my visits
function VisitCard({ v, onCancel, busy }) {
  const [tone, label] = VSTATUS[v.status] || ['neutral', v.status];
  const nav = useNavigate();
  const d = new Date(v.date + 'T00:00:00');
  return <div style={{ ...card, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <div style={{ width: 54, height: 54, borderRadius: 12, overflow: 'hidden', flex: 'none' }}><GymImg src={v.gym?.cover_url} iconSize={22} /></div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <b style={{ font: '600 15px/1.2 var(--font-sans)' }}>{v.gym?.name || 'Gym'}</b>
        <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · {tLabel(v.time)}</span>
      </div>
      <Badge size="sm" dot tone={tone}>{label}</Badge>
    </div>
    {v.gym_note ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-700)', background: 'var(--grey-50)', borderRadius: 10, padding: '8px 10px' }}>“{v.gym_note}” — {v.gym?.name}</span> : null}
    {['requested', 'confirmed'].includes(v.status) ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {v.gym?.maps_url ? <Button size="sm" variant="secondary" icon="navigation" onClick={() => window.open(v.gym.maps_url, '_blank')}>Directions</Button> : null}
      {v.gym?.phone ? <Button size="sm" variant="secondary" icon="phone" onClick={() => { window.location.href = `tel:${v.gym.phone}`; }}>Call</Button> : null}
      <Button size="sm" variant="ghost" onClick={() => nav(`/member/explore/${v.gym_id}`)}>View gym</Button>
      {onCancel ? <Button size="sm" variant="danger-ghost" loading={busy} onClick={() => onCancel(v)}>Cancel</Button> : null}
    </div> : null}
  </div>;
}

function MyVisits({ onClose }) {
  const { api } = useAuth();
  const notify = useNotify();
  const q = useApi(() => api.get('/v1/me/visits'), []);
  const [busy, setBusy] = useState(null);
  const cancel = async (v) => { setBusy(v.id); try { await api.post(`/v1/me/visits/${v.id}/cancel`); notify({ title: 'Visit cancelled' }); q.reload(true); } catch (e) { notify({ tone: 'danger', title: 'Couldn’t cancel', message: e.message }); } finally { setBusy(null); } };
  const list = items(q.data);
  return <Sheet title="My visits" description="Gyms you’ve booked a visit or free trial at" onClose={onClose}>
    {q.loading && !q.data ? <div style={{ padding: 30, display: 'grid', placeItems: 'center' }}><Spinner /></div> : list.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{list.map((v) => <VisitCard key={v.id} v={v} busy={busy === v.id} onCancel={cancel} />)}</div>
      : <EmptyState compact icon="calendar" title="No visits yet" description="Open a gym on the map and tap Book a visit." />}
  </Sheet>;
}

// ---------------------------------------------------------------- gym page
function slotsFor(gym, d) {
  const day = (gym.week_hours || []).find((x) => x.day === DAYK[d.getDay()]);
  if (day?.closed) return null;
  const ranges = day?.ranges?.length ? day.ranges : [['06:00', '22:00']];
  const now = new Date();
  const isToday = iso(d) === iso(now);
  const cutoff = now.getHours() * 60 + now.getMinutes() + 30;
  const out = [];
  ranges.forEach(([o, c]) => {
    const [oh, om] = o.split(':').map(Number); const [ch, cm] = c.split(':').map(Number);
    const end = (ch * 60 + cm > oh * 60 + om ? ch * 60 + cm : 24 * 60) - 30;
    for (let t = Math.ceil((oh * 60 + om) / 30) * 30; t <= end; t += 30) if (!isToday || t >= cutoff) out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  });
  return out;
}

function BookSheet({ gym, onClose, onDone }) {
  const { api, me } = useAuth();
  const days = useMemo(() => Array.from({ length: 14 }, (_, k) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + k); return d; }), []);
  const firstOpen = days.find((d) => slotsFor(gym, d)?.length) || days[0];
  const [day, setDay] = useState(firstOpen);
  const slots = slotsFor(gym, day);
  const [time, setTime] = useState(null);
  const [goal, setGoal] = useState(null);
  const [note, setNote] = useState('');
  const myName = me?.name || me?.user?.name || '';
  const [name, setName] = useState(myName);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => { setTime(null); }, [day]);
  const parts = (h) => ({ m: slots?.filter((t) => +t.slice(0, 2) < 12) || [], a: slots?.filter((t) => +t.slice(0, 2) >= 12 && +t.slice(0, 2) < 17) || [], e: slots?.filter((t) => +t.slice(0, 2) >= 17) || [] })[h];
  const submit = async () => {
    setBusy(true); setErr(null);
    try { const v = await api.post('/v1/me/visits', { gym_id: gym.id, date: iso(day), time, goal: goal || undefined, note: note.trim() || undefined, name: name.trim() || undefined }); onDone(v); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const chip = (on) => ({ flex: 'none', minWidth: 64, padding: '10px 12px', borderRadius: 14, border: `1.5px solid ${on ? 'var(--grey-900)' : 'var(--border-default)'}`, background: on ? 'var(--grey-900)' : '#fff', color: on ? '#fff' : 'inherit', cursor: 'pointer', font: '500 13px/1.2 var(--font-sans)', textAlign: 'center' });
  return <Sheet title="Book a visit" description={`${gym.name} · free, no payment now`} onClose={onClose}
    footer={<Button size="lg" shape="pill" fullWidth loading={busy} disabled={!time || (!myName && name.trim().length < 2)} onClick={submit}>{time ? `Request ${day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · ${tLabel(time)}` : 'Pick a time'}</Button>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {err ? <Alert tone="danger">{err.code === 'VISIT_EXISTS' ? 'You already have a visit booked here — see My visits.' : err.message}</Alert> : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Day</span>
        <div className="dbx-noscroll" style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>{days.map((d, k) => { const closed = slotsFor(gym, d) === null || !slotsFor(gym, d).length; const on = iso(d) === iso(day); return <button key={k} type="button" disabled={closed} onClick={() => setDay(d)} style={{ ...chip(on), opacity: closed ? 0.4 : 1, cursor: closed ? 'not-allowed' : 'pointer' }}><span style={{ display: 'block', font: 'var(--type-caption)', opacity: 0.8 }}>{k === 0 ? 'Today' : k === 1 ? 'Tmrw' : d.toLocaleDateString('en-IN', { weekday: 'short' })}</span><b style={{ font: '600 16px/1.3 var(--font-sans)' }}>{d.getDate()}</b><span style={{ display: 'block', font: 'var(--type-caption)', opacity: 0.8 }}>{closed ? 'Closed' : d.toLocaleDateString('en-IN', { month: 'short' })}</span></button>; })}</div>
      </div>
      {slots?.length ? [['m', 'Morning'], ['a', 'Afternoon'], ['e', 'Evening']].map(([k, l]) => parts(k).length ? <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '500 13px/1 var(--font-sans)' }}>{l}</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{parts(k).map((t) => <button key={t} type="button" onClick={() => setTime(t)} style={{ ...chip(time === t), minWidth: 76, padding: '9px 10px' }}>{tLabel(t)}</button>)}</div></div> : null)
        : <Alert tone="warning">No times left that day — pick another day.</Alert>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Your goal <span style={{ color: 'var(--grey-400)', fontWeight: 400 }}>· optional</span></span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{GOALS.map((x) => <FilterChip key={x} label={x} active={goal === x} onClick={() => setGoal(goal === x ? null : x)} />)}</div></div>
      {!myName ? <Input label="Your name" value={name} onChange={setName} placeholder="So the gym knows who’s coming" /> : null}
      <Textarea label="Note for the gym" rows={2} value={note} onChange={setNote} placeholder="E.g. I want to see the weights area and talk about personal training" />
      {gym.visit_note ? <Alert tone="info">{gym.visit_note}</Alert> : null}
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>The gym gets your name and number to confirm the visit. You’ll get a notification when they reply.</span>
    </div>
  </Sheet>;
}

function Booked({ v, gym, onClose }) {
  return <Sheet title="Request sent" onClose={onClose} footer={<Button size="lg" shape="pill" fullWidth onClick={onClose}>Done</Button>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', textAlign: 'center', padding: '8px 0' }}>
      <span style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--green-600)', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="calendar-check" size={30} /></span>
      <b style={{ font: '600 18px/1.3 var(--font-sans)' }}>{gym.name}</b>
      <span style={{ font: 'var(--type-body)', color: 'var(--grey-600)' }}>{new Date(v.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} at {tLabel(v.time)}</span>
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>The gym will confirm shortly. We’ll notify you — you can also see it under My visits.</span>
    </div>
  </Sheet>;
}

function MiniMap({ lat, lng }) {
  const el = useRef(null);
  useEffect(() => {
    const m = L.map(el.current, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, keyboard: false, attributionControl: true }).setView([lat, lng], 16);
    m.attributionControl.setPrefix(false);
    osmTiles().addTo(m);
    L.marker([lat, lng], { interactive: false, icon: logoPin({}) }).addTo(m);
    return () => m.remove();
  }, [lat, lng]);
  return <div ref={el} className="dbx-map" style={{ height: 200, borderRadius: RADIUS, overflow: 'hidden', background: 'var(--grey-100)', zIndex: 0, border: '1px solid var(--border-default)' }} />;
}

const CROWD_C = { quiet: 'var(--green-600)', moderate: 'var(--amber-600)', busy: 'var(--ember-500)', packed: 'var(--red-600)' };
const DAYNAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

function GymPage() {
  const { id } = useParams();
  const { api } = useAuth();
  const nav = useNavigate();
  const notify = useNotify();
  const mobile = useIsMobile();
  const loc = (() => { try { return JSON.parse(sessionStorage.getItem(LOC_KEY) || 'null'); } catch { return null; } })();
  const q = useApi(() => api.get(`/v1/discover/gyms/${id}`, loc || {}), [id]);
  const [book, setBook] = useState(false);
  const [booked, setBooked] = useState(null);
  const [busy, setBusy] = useState(false);
  const g = q.data;
  if (q.loading && !g) return <div style={{ padding: 80, display: 'grid', placeItems: 'center' }}><Spinner /></div>;
  if (q.error) return <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}><Button variant="ghost" icon="arrow-left" onClick={() => nav('/member/explore')}>Explore</Button><Alert tone="danger" title="Couldn’t open this gym">{q.error.message}</Alert></div>;
  const ov = g.me?.open_visit;
  const todayKey = DAYK[new Date().getDay()];
  const cancel = async () => { setBusy(true); try { await api.post(`/v1/me/visits/${ov.id}/cancel`); notify({ title: 'Visit cancelled' }); q.reload(true); } catch (e) { notify({ tone: 'danger', title: 'Couldn’t cancel', message: e.message }); } finally { setBusy(false); } };
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 110 }}>
    <Photos photos={g.photos?.length ? g.photos : g.cover_url ? [g.cover_url] : []} height={mobile ? 260 : 340} radius={RADIUS} showCount>
      <div style={{ position: 'absolute', top: 12, left: 12, right: 12, display: 'flex', justifyContent: 'space-between' }}>
        <button type="button" aria-label="Back" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/member/explore'))} style={{ width: 38, height: 38, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,.95)', display: 'grid', placeItems: 'center', cursor: 'pointer', boxShadow: 'var(--shadow-pop)' }}><Icon name="arrow-left" size={18} /></button>
        {navigator.share ? <button type="button" aria-label="Share" onClick={() => navigator.share({ title: g.name, text: `${g.name} on DUMBBEL.fit`, url: window.location.href }).catch(() => {})} style={{ width: 38, height: 38, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,.95)', display: 'grid', placeItems: 'center', cursor: 'pointer', boxShadow: 'var(--shadow-pop)' }}><Icon name="share-2" size={17} /></button> : null}
      </div>
    </Photos>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <h1 style={{ margin: 0, font: '600 26px/1.15 var(--font-display)', letterSpacing: '-0.015em' }}>{g.name}</h1>
      <span style={{ font: 'var(--type-body)', color: 'var(--grey-600)' }}>{[g.area?.trim(), g.city?.trim()].filter(Boolean).join(', ')}{g.distance_km != null ? ` · ${km(g.distance_km)} away` : ''}</span>
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)', display: 'flex', gap: 10, flexWrap: 'wrap' }}><OpenTag h={g.hours} />{g.hours?.known && g.hours.today ? <span>Today {g.hours.today.replace(/\d\d:\d\d/g, (t) => tLabel(t))}</span> : null}{g.members_band ? <span>· {g.members_band} members</span> : null}</span>
    </div>
    {g.me?.is_member ? <Alert tone="success" title="You’re a member here" action={<Button size="sm" variant="secondary" onClick={() => nav('/member')}>My pass</Button>}>Check in with the gym’s QR at the entrance.</Alert> : null}
    {ov ? <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '600 15px/1 var(--font-sans)' }}>Your visit</span><VisitCard v={{ ...ov, gym: { name: g.name, maps_url: g.maps_url, phone: g.phone, cover_url: g.cover_url } }} busy={busy} onCancel={cancel} /></div> : null}
    {g.crowd && g.crowd.level !== 'unknown' ? <div style={{ ...card, padding: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ width: 12, height: 12, borderRadius: '50%', background: CROWD_C[g.crowd.level] || 'var(--grey-400)', flex: 'none' }} />
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ font: '600 14px/1.2 var(--font-sans)' }}>{g.crowd.label} right now</b><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{g.crowd.hint}</span></span>
    </div> : null}
    {g.about ? <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><h2 style={{ margin: 0, font: 'var(--type-h3)' }}>About</h2><p style={{ margin: 0, font: 'var(--type-body)', color: 'var(--grey-700)', whiteSpace: 'pre-line' }}>{g.about}</p></section> : null}
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ margin: 0, font: 'var(--type-h3)' }}>Plans & prices</h2>
      {g.plans?.length ? g.plans.map((p) => { const off = p.offer_price_paise != null && p.offer_price_paise < p.price_paise; return <div key={p.id} style={{ ...card, padding: 14, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}><b style={{ font: '600 15px/1.2 var(--font-sans)' }}>{p.name}</b><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{p.duration_days} days{p.joining_fee_paise ? ` · ${inr(p.joining_fee_paise)} joining fee` : ''}{p.gst_mode === 'exclusive' && p.gst_rate ? ` · +${p.gst_rate}% GST` : ''}</span>{p.description ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{p.description}</span> : null}{p.facilities?.length ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{p.facilities.join(' · ')}</span> : null}</span>
        <span style={{ textAlign: 'right', flex: 'none' }}>{off ? <s style={{ display: 'block', font: 'var(--type-caption)', color: 'var(--grey-400)' }}>{inr(p.price_paise)}</s> : null}<b style={{ font: '600 17px/1.2 var(--font-sans)' }}>{inr(off ? p.offer_price_paise : p.price_paise)}</b>{off ? <span style={{ display: 'block', font: '600 11px/1.4 var(--font-sans)', color: 'var(--green-700)' }}>{Math.round((1 - p.offer_price_paise / p.price_paise) * 100)}% off</span> : null}</span>
      </div>; }) : <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>Prices on request — book a visit to ask.</span>}
    </section>
    {g.facilities?.length ? <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><h2 style={{ margin: 0, font: 'var(--type-h3)' }}>What this gym offers</h2><div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>{g.facilities.map((f) => <span key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, font: 'var(--type-body-s)' }}><Icon name="check" size={15} color="var(--green-700)" />{f}</span>)}</div></section> : null}
    {g.week_hours?.some((d) => d.ranges !== null) ? <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><h2 style={{ margin: 0, font: 'var(--type-h3)' }}>Opening hours</h2><div style={{ ...card, padding: '6px 14px' }}>{g.week_hours.map((d) => <div key={d.day} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', font: d.day === todayKey ? '600 14px/1.3 var(--font-sans)' : 'var(--type-body-s)', borderTop: d.day === 'mon' ? 'none' : '1px solid var(--border-subtle)' }}><span>{DAYNAME[d.day]}</span><span style={{ color: d.closed ? 'var(--red-600)' : 'inherit' }}>{d.closed ? 'Closed' : d.ranges ? d.ranges.map(([o, c]) => `${tLabel(o)} – ${tLabel(c)}`).join(', ') : '—'}</span></div>)}</div></section> : null}
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ margin: 0, font: 'var(--type-h3)' }}>Where it is</h2>
      {g.lat != null ? <MiniMap lat={g.lat} lng={g.lng} /> : null}
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{[g.address_line, g.area, g.city, g.pincode].map((x) => (x == null ? x : String(x).trim())).filter(Boolean).join(', ')}</span>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Button variant="secondary" icon="navigation" onClick={() => window.open(g.maps_url, '_blank')}>Directions</Button>{g.phone ? <Button variant="secondary" icon="phone" onClick={() => { window.location.href = `tel:${g.phone}`; }}>Call gym</Button> : null}</div>
    </section>
    {!g.me?.is_member && !ov ? <div className="dbx-bookbar" style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(var(--bnav-h) + var(--vv-bottom, 0px) + 12px)', zIndex: 39, padding: '0 12px' }}><div style={{ maxWidth: 496, margin: '0 auto', ...card, boxShadow: 'var(--shadow-modal)', padding: '10px 10px 10px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><Price pf={g.price_from} big /><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{g.visits_enabled ? 'Free visit · no payment now' : 'Call the gym to visit'}</span></span>
      {g.visits_enabled ? <Button shape="pill" onClick={() => setBook(true)}>Book a visit</Button> : g.phone ? <Button shape="pill" icon="phone" onClick={() => { window.location.href = `tel:${g.phone}`; }}>Call</Button> : null}
    </div></div> : null}
    {book ? <BookSheet gym={g} onClose={() => setBook(false)} onDone={(v) => { setBook(false); setBooked(v); q.reload(true); }} /> : null}
    {booked ? <Booked v={booked} gym={g} onClose={() => setBooked(null)} /> : null}
  </div>;
}

export default function Explore() {
  return <>
    <style>{`.dbx-noscroll::-webkit-scrollbar{display:none}
.dbx-mk-wrap{background:none;border:0}
.dbx-mk{position:relative;width:44px;height:54px;filter:drop-shadow(0 3px 6px rgba(0,0,0,.28));transform-origin:22px 52px;transition:transform .15s var(--ease-out);cursor:pointer}
.dbx-mk svg{display:block}
.dbx-mk:hover{transform:scale(1.06)}
.dbx-mk.on{transform:scale(1.22)}
.dbx-mk-price{position:absolute;top:56px;left:50%;transform:translateX(-50%);padding:4px 8px;border-radius:99px;background:#fff;color:#0A0A0A;font:700 12px/1 var(--font-sans);white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.22);letter-spacing:-.01em}
.dbx-mk.on .dbx-mk-price{background:#0A0A0A;color:#fff}
.dbx-me{display:block;width:18px;height:18px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,.22)}
.dbx-map .leaflet-tile-pane{filter:grayscale(.9) contrast(1.04) brightness(1.04)}
.dbx-map .leaflet-control-attribution{font:11px/1.4 var(--font-sans);background:rgba(255,255,255,.85);border-radius:8px 0 0 0;padding:2px 6px}
.dbx-map .leaflet-control-zoom{border:none;box-shadow:var(--shadow-pop);border-radius:12px;overflow:hidden}
.dbx-map .leaflet-control-zoom a{width:36px;height:36px;line-height:36px;color:#0A0A0A}
.dbx-bookbar{transition:transform .2s var(--ease-out),opacity .2s}
html.dbf-kb .dbx-bookbar{opacity:0;pointer-events:none}
.dbx-card{transition:box-shadow .15s var(--ease-out),transform .15s var(--ease-out)}
.dbx-card:hover{box-shadow:var(--shadow-pop)}
.dbx-card:active{transform:scale(.99)}
.leaflet-container{font-family:var(--font-sans)}`}</style>
    <Routes>
      <Route index element={<ExploreHome />} />
      <Route path=":id" element={<GymPage />} />
    </Routes>
  </>;
}
