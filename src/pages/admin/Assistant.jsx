// Gym score card (Overview) and "Ask DUMBBEL", the assistant that answers from the gym's own numbers and explains the
// dashboard. Open it from anywhere with openAsk('optional question').
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { useDash } from './AdminApp';
import { Panel } from './kit';
import { VoiceButton } from './Voice';

const { Button, Icon, ProgressRing, Spinner } = DS;

export const openAsk = (question) => window.dispatchEvent(new CustomEvent('dbf-ask', { detail: { question } }));

const tone = (s) => (s == null ? 'var(--grey-300)' : s >= 80 ? '#30A46C' : s >= 65 ? '#0071E3' : s >= 50 ? '#E5A000' : '#E5484D');

// One plain line under each part so an owner can see what the number means ("1 of 25 plans that ended got renewed").
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const fmtDay = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
function partLine(p) {
  const d = p.detail || {};
  switch (p.key) {
    case 'retention': return d.of ? `${d.kept} of ${plural(d.of, 'member', 'members')} with a plan a month ago still have one` : 'Needs members with a plan a month ago';
    case 'renewal': return d.of ? `${d.renewed} of ${plural(d.of, 'plan', 'plans')} that ended 2–6 weeks ago ${d.renewed === 1 ? 'was' : 'were'} renewed` : 'Needs plans that ended 2–6 weeks ago';
    case 'attendance':
      if (p.score == null && d.tracking_since) return `Check-ins recorded since ${fmtDay(d.tracking_since)}. Scored once there are 4 full weeks.`;
      return d.of ? `${d.regular} of ${plural(d.of, 'member', 'members')} came in at least 3 of the last 4 weeks` : 'Needs members on a plan for the last 4 weeks';
    case 'collection': return d.plans ? `${Math.round(d.rate_pct ?? 0)}% paid on ${plural(d.plans, 'plan', 'plans')} sold in the last 60 days` : 'Needs plans sold in the last 60 days';
    case 'acquisition': return d.active ? `${plural(d.new ?? 0, 'new member', 'new members')} in 30 days, against ${d.active} active` : 'Needs active members';
    default: return '';
  }
}

export function GymScoreCard() {
  const { api } = useAuth();
  const { gymId, refresh } = useDash();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/score`), [gymId, refresh]);
  const d = q.data;
  if (q.error) return null;
  if (!d) return <Panel title="Gym score"><div style={{ height: 180, display: 'grid', placeItems: 'center' }}><Spinner /></div></Panel>;
  const focus = d.parts.find((p) => p.key === d.focus);
  return <Panel title="Gym score" action={<Button size="sm" variant="ghost" icon="sparkles" onClick={() => openAsk('How can I improve my gym score?')}>Ask how to improve</Button>}>
    <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, minWidth: 140 }}>
        <ProgressRing value={(d.score ?? 0) / 100} size={120} stroke={10} label={d.score != null ? String(d.score) : '—'} sublabel="of 100" />
        <b style={{ font: '600 15px/1.2 var(--font-sans)', color: tone(d.score) }}>{d.grade}</b>
        {d.change != null ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{d.change >= 0 ? '▲' : '▼'} {Math.abs(d.change)} vs last month</span> : null}
      </div>
      <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {d.parts.map((p) => <div key={p.key} style={{ display: 'flex', flexDirection: 'column', gap: 5 }} title={p.tip}>
          <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, font: '500 13px/1.2 var(--font-sans)' }}>
            <span>{p.label}</span><span style={{ color: p.score == null ? 'var(--grey-400)' : 'var(--grey-900)' }}>{p.score == null ? 'Not enough data yet' : Math.round(p.score)}</span>
          </span>
          <span style={{ height: 6, borderRadius: 99, background: 'var(--grey-100)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${p.score ?? 0}%`, borderRadius: 99, background: tone(p.score), transition: 'width .6s cubic-bezier(.22,1,.36,1)' }} /></span>
          {partLine(p) ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{partLine(p)}</span> : null}
        </div>)}
      </div>
    </div>
    {focus ? <div style={{ marginTop: 16, padding: '12px 14px', borderRadius: 'var(--box-r, 12px)', background: 'var(--grey-50)', font: 'var(--type-body-s)', color: 'var(--grey-700)' }}>
      <b style={{ color: 'var(--grey-900)' }}>Work on: {focus.label.toLowerCase()}.</b> {focus.tip}
    </div> : null}
    <p style={{ margin: '12px 0 0', font: 'var(--type-caption)', color: 'var(--grey-500)' }}>From your own data: retention 25%, renewals 25%, attendance 20%, collection 15%, new members 15%.</p>
  </Panel>;
}

/** Answer formatting: paragraphs, "- " bullets, "1. " steps, **bold**, "📊 Why:" labels and markdown tables. */
const inline = (t) => String(t).split(/(\*\*[^*]+\*\*)/g).map((x, i) => (x.startsWith('**') && x.endsWith('**') ? <strong key={i} style={{ fontWeight: 600, color: 'var(--grey-950)' }}>{x.slice(2, -2)}</strong> : x));
const isNum = (c) => /^[\s₹+\-−]?[₹\d]/.test(String(c).trim());
const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
function MdTable({ rows }) {
  const [head, ...body] = rows;
  return <div className="dbf-ask-table">
    <table>
      <thead><tr>{head.map((h, i) => <th key={i} style={{ textAlign: i && body.some((r) => isNum(r[i] || '')) ? 'right' : 'left' }}>{inline(h)}</th>)}</tr></thead>
      <tbody>{body.map((r, k) => <tr key={k}>{head.map((_, i) => <td key={i} className={i && isNum(r[i] || '') ? 'tabular' : undefined} style={{ textAlign: i && isNum(r[i] || '') ? 'right' : 'left', fontWeight: i === 0 ? 550 : 400 }}>{inline(r[i] ?? '')}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}
export function Rich({ text }) {
  const blocks = [];
  for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    if (/^\|.*\|?$/.test(line) && line.includes('|', 1)) {
      if (/^\|?\s*:?-{2,}/.test(line.replace(/^\|\s*/, '|'))) continue; // separator row
      if (last?.t === 'table') last.rows.push(cells(line)); else blocks.push({ t: 'table', rows: [cells(line)] });
      continue;
    }
    const b = line.match(/^[-•*]\s+(.*)/); const nmb = line.match(/^(\d+)[.)]\s+(.*)/);
    if (!line) { blocks.push({ t: 'gap' }); continue; }
    if (b) { if (last?.t === 'ul') last.items.push(b[1]); else blocks.push({ t: 'ul', items: [b[1]] }); continue; }
    if (nmb) { if (last?.t === 'ol') last.items.push(nmb[2]); else blocks.push({ t: 'ol', items: [nmb[2]] }); continue; }
    if (/^#{1,6}\s/.test(line) || /^[^.!?]{2,44}:$/.test(line.replace(/\*\*/g, ''))) { blocks.push({ t: 'h', text: line.replace(/^#+\s*/, '').replace(/\*\*/g, '').replace(/:$/, '') }); continue; }
    blocks.push({ t: 'p', text: line });
  }
  return <div className="dbf-ask-rich">{blocks.filter((x, i, a) => x.t !== 'gap' || (i && a[i - 1].t !== 'gap')).map((x, i) =>
    x.t === 'gap' ? null
      : x.t === 'h' ? <div key={i} className="dbf-ask-h">{x.text}</div>
        : x.t === 'table' ? <MdTable key={i} rows={x.rows} />
          : x.t === 'ul' ? <ul key={i} className="dbf-ask-ul">{x.items.map((y, k) => <li key={k}><span className="dbf-ask-dot" /><span>{inline(y)}</span></li>)}</ul>
            : x.t === 'ol' ? <ol key={i} className="dbf-ask-ol">{x.items.map((y, k) => <li key={k}><span className="dbf-ask-num">{k + 1}</span><span>{inline(y)}</span></li>)}</ol>
              : <p key={i}>{inline(x.text)}</p>)}</div>;
}

/** A member list from the gym's records (who owes, who to call…): searchable, clickable rows with Call/WhatsApp + CSV copy. */
function ChatTable({ t, onMember }) {
  const [all, setAll] = useState(false);
  const [q, setQ] = useState('');
  const [copiedCsv, setCopiedCsv] = useState(false);
  const align = t.align || [];
  const meta = t.row_meta || [];
  const indexed = t.rows.map((r, idx) => ({ r, m: meta[idx] || null }));
  const filtered = q.trim()
    ? indexed.filter(({ r }) => r.some((c) => String(c ?? '').toLowerCase().includes(q.trim().toLowerCase())))
    : indexed;
  const shown = all || q.trim() ? filtered : filtered.slice(0, 8);
  const hasActions = meta.some((m) => m?.phone || m?.member_id);
  const total = t.rows.length + (t.more || 0);
  const digits = (ph) => String(ph || '').replace(/\D/g, '');
  const copyCsv = async () => {
    const esc = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = [t.columns.map(esc).join(','), ...t.rows.map((r) => r.map(esc).join(','))].join('\n');
    try { await navigator.clipboard.writeText(csv); setCopiedCsv(true); setTimeout(() => setCopiedCsv(false), 1600); } catch { /* */ }
  };
  return <div className="dbf-ask-table dbf-ask-ctable">
    <div className="dbf-ask-table-head">
      <div className="dbf-ask-table-title">
        <b>{t.title}</b>
        <span>{total} {total === 1 ? 'row' : 'rows'}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {t.rows.length > 6 ? <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter…" className="dbf-ask-tsearch" aria-label="Filter rows" /> : null}
        <button type="button" className="dbf-ask-mini" onClick={copyCsv} title="Copy table as CSV">
          <Icon name={copiedCsv ? 'check' : 'copy'} size={12} />{copiedCsv ? 'Copied' : 'CSV'}
        </button>
      </div>
    </div>
    <div style={{ overflowX: 'auto' }}>
      <table>
        <thead><tr>
          {t.columns.map((c, i) => <th key={i} style={{ textAlign: align[i] || 'left' }}>{c}</th>)}
          {hasActions ? <th style={{ width: 64 }} /> : null}
        </tr></thead>
        <tbody>{shown.map(({ r, m }, k) => {
          const clickable = !!(m?.member_id && onMember);
          const ph = digits(m?.phone);
          return <tr key={k} className={clickable ? 'is-click' : undefined} onClick={clickable ? () => onMember(m.member_id) : undefined}>
            {r.map((c, i) => <td key={i} className={align[i] === 'right' ? 'tabular' : undefined} style={{ textAlign: align[i] || 'left', fontWeight: (t.columns[i] === 'Member' ? 550 : align[i] === 'right' ? 600 : 400), whiteSpace: align[i] === 'right' ? 'nowrap' : 'normal', minWidth: t.columns[i] === 'Member' ? 120 : undefined, maxWidth: t.columns[i] === 'Plan' ? 160 : undefined, color: t.columns[i] === 'Plan' ? 'var(--grey-600)' : 'var(--grey-900)', fontSize: t.columns[i] === 'Plan' ? 12.5 : undefined }}>{c}</td>)}
            {hasActions ? <td style={{ textAlign: 'right', whiteSpace: 'nowrap', padding: '4px 10px 4px 4px' }} onClick={(e) => e.stopPropagation()}>
              <span className="dbf-ask-rowact">
                {ph ? <a href={`tel:+${ph.length === 10 ? '91' + ph : ph}`} title="Call" aria-label="Call"><Icon name="phone" size={12} /></a> : null}
                {ph ? <a href={`https://wa.me/${ph.length === 10 ? '91' + ph : ph}`} target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp"><Icon name="message-circle" size={12} /></a> : null}
              </span>
            </td> : null}
          </tr>;
        })}</tbody>
      </table>
    </div>
    {!q.trim() && (t.rows.length > 8 || t.more) ? <div className="dbf-ask-table-foot">
      {t.rows.length > 8 ? <button type="button" onClick={() => setAll((x) => !x)} className="dbf-ask-more">{all ? 'Show less' : `Show all ${t.rows.length}`}</button> : <span />}
      {t.more ? <span>+{t.more} more in Members</span> : null}
    </div> : null}
  </div>;
}

/** Overview card: ask straight from the dashboard (replaces the old AI brief). */
export function AskCard() {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const info = useApi(() => api.get(`/v1/gyms/${gymId}/assistant`), [gymId]);
  const [text, setText] = useState('');
  const quick = ['Give me today’s owner briefing', 'Who should I call today to renew?', 'Who owes dues?', 'Who paid today?'];
  return <Panel title={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="dbf-ask-mark" style={{ width: 22, height: 22, borderRadius: 6 }}><Icon name="sparkles" size={12} /></span>Ask DUMBBEL</span>}
    action={<button type="button" className="dbf-ask-mini" onClick={() => openAsk()}>Open chat <Icon name="arrow-up-right" size={12} /></button>}>
    <p style={{ margin: '0 0 12px', font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>Live briefings, member lists with one-tap Call/WhatsApp, revenue pace, or how-to — in English, Hindi, or Telugu.</p>
    <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { openAsk(text.trim()); setText(''); } }} className="dbf-ask-composer dbf-ask-composer-sm" style={{ marginBottom: 12 }}>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask anything, e.g. Will we beat last month’s revenue?" maxLength={600} />
      <VoiceButton size={15} style={{ width: 32, height: 32, borderRadius: 99, border: 'none', background: 'transparent', color: 'var(--grey-600)' }} />
      <button type="submit" className="dbf-ask-send" style={{ width: 32, height: 32 }} disabled={!text.trim()} aria-label="Ask"><Icon name="arrow-up" size={15} /></button>
    </form>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 6 }}>
      {quick.map((q) => <button key={q} type="button" onClick={() => openAsk(q)} className="dbf-ask-prompt"><span>{q}</span><Icon name="arrow-up-right" size={13} className="dbf-ask-arr" /></button>)}
    </div>
    {info.data && !info.data.ai ? <p style={{ margin: '10px 0 0', font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Quick answers from your records are on; full AI answers come back shortly.</p> : null}
  </Panel>;
}

/** Mounted once in the dashboard. Listens for openAsk() and shows the chat panel. */
export function AskHost() {
  const [open, setOpen] = useState(null);
  useEffect(() => { const h = (e) => setOpen({ q: e.detail?.question || '', n: Date.now() }); window.addEventListener('dbf-ask', h); return () => window.removeEventListener('dbf-ask', h); }, []);
  return open ? <AskPanel key={open.n} initial={open.q} onClose={() => setOpen(null)} /> : null;
}

const THINKING = ['Checking your gym’s live records…', 'Analyzing renewals, dues & check-ins…', 'Putting your answer together…', 'Almost ready…'];
const SOURCE = { local: 'Live records', numbers: 'Quick numbers' };

function AskPanel({ initial, onClose }) {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const nav = useNavigate();
  const mobile = typeof window !== 'undefined' && window.innerWidth < 760;
  const info = useApi(() => api.get(`/v1/gyms/${gymId}/assistant`), [gymId]);
  const KEY = `dbf.ask.${gymId}`;
  const [msgs, setMsgs] = useState(() => { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]').filter((m) => (m.text || '').trim()); } catch { return []; } });
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [topic, setTopic] = useState(0);
  const [copied, setCopied] = useState(null);
  const [wide, setWide] = useState(false);
  const end = useRef(null);
  const box = useRef(null);
  const sent = useRef(false);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-30))); } catch { /* */ } }, [msgs, KEY]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);
  useEffect(() => { if (!busy) return undefined; const t = setInterval(() => setTick((x) => x + 1), 2400); return () => clearInterval(t); }, [busy]);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  useEffect(() => { const el = box.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(140, el.scrollHeight) + 'px'; } }, [text]);
  const ask = async (q, { replaceLast = false } = {}) => {
    const question = (q || '').trim();
    if (!question || busy) return;
    const base = replaceLast ? msgs.slice(0, -1) : msgs;
    const history = base.filter((m) => !m.error && (m.text || '').trim()).slice(-8).map((m) => ({ role: m.role, content: m.text }));
    if (replaceLast) setMsgs(base);
    else setMsgs((m) => [...m, { role: 'user', text: question }]);
    setText(''); setBusy(true); setTick(0);
    try {
      const r = await api.post(`/v1/gyms/${gymId}/assistant`, { question, history });
      if (!(r.answer || '').trim()) setMsgs((m) => [...m, { role: 'assistant', text: 'I couldn’t put that answer together just now. Please try again.', error: true, retry: question }]);
      else setMsgs((m) => [...m, { role: 'assistant', text: r.answer, id: r.id, ms: r.ms, links: r.links || [], follow: r.follow_ups || [], source: r.source, tables: r.tables || [], q: question }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'assistant', text: e.status === 429 ? 'You’ve asked a lot in the last hour. Please try again in a little while.' : (e.message || 'Couldn’t answer right now. Please try again.'), error: true, retry: question }]);
    } finally { setBusy(false); setTimeout(() => box.current?.focus(), 50); }
  };
  useEffect(() => { if (initial && !sent.current) { sent.current = true; ask(initial); } }, [initial]); // eslint-disable-line react-hooks/exhaustive-deps
  const rate = async (i, helpful) => {
    const m = msgs[i];
    setMsgs((x) => x.map((y, k) => (k === i ? { ...y, rated: helpful } : y)));
    try { await api.post(`/v1/gyms/${gymId}/assistant/${m.id}/feedback`, { helpful }); } catch { /* */ }
  };
  const copy = async (i) => { try { await navigator.clipboard.writeText(msgs[i].text.replace(/\*\*/g, '')); setCopied(i); setTimeout(() => setCopied(null), 1500); } catch { /* */ } };
  const { openAction } = useDash();
  const go = (to) => { onClose(); if (to.startsWith('action:')) setTimeout(() => openAction(to.slice(7)), 60); else nav(to); };
  const openMember = (id) => { onClose(); nav(`/admin/members/${id}`); };
  const topics = info.data?.topics || [];
  const lastIdx = msgs.length - 1;
  const panelWidth = mobile ? '100%' : wide ? 'min(920px, calc(100vw - 48px))' : 560;

  return <div className="dbf-ask-overlay">
    {!mobile ? <div onClick={onClose} className="dbf-ask-backdrop" /> : null}
    <section role="dialog" aria-label="Ask DUMBBEL" className="dbf-ask-panel" style={{ width: panelWidth }}>
      <header className="dbf-ask-head">
        <span className="dbf-ask-mark"><Icon name="sparkles" size={14} /></span>
        <div className="dbf-ask-head-meta">
          <b>Ask DUMBBEL</b>
          <span>
            <i className="dbf-ask-live" style={{ background: info.data?.ai === false ? 'var(--grey-400)' : '#22C55E' }} />
            {info.data?.ai === false ? 'Quick records mode' : (gym?.name || 'Your gym')}
          </span>
        </div>
        <div className="dbf-ask-head-actions">
          {msgs.length ? <button type="button" className="dbf-ask-iconbtn" title="New chat" aria-label="New chat" onClick={() => { setMsgs([]); setTopic(0); }}><Icon name="rotate-ccw" size={15} /></button> : null}
          {!mobile ? <button type="button" className="dbf-ask-iconbtn" title={wide ? 'Compact view' : 'Expand view'} aria-label={wide ? 'Compact view' : 'Expand view'} onClick={() => setWide((w) => !w)}><Icon name={wide ? 'minimize-2' : 'maximize-2'} size={15} /></button> : null}
          <button type="button" className="dbf-ask-iconbtn" title="Close (Esc)" aria-label="Close" onClick={onClose}><Icon name="x" size={16} /></button>
        </div>
      </header>

      <div className="dbf-ask-scroll">
        <div className="dbf-ask-inner">
          {!msgs.length ? <div className="dbf-ask-empty">
            <div className="dbf-ask-hero">
              <span className="dbf-ask-mark dbf-ask-mark-lg"><Icon name="sparkles" size={18} /></span>
              <h2>Your gym co-pilot</h2>
              <p>Live numbers, actionable member lists, revenue pace, and WhatsApp message drafts for {gym?.name || 'your gym'} — in English, Hindi, or Telugu.</p>
            </div>
            <button type="button" className="dbf-ask-brief" onClick={() => ask('Give me today’s owner briefing')}>
              <span className="dbf-ask-brief-ico"><Icon name="zap" size={15} /></span>
              <span className="dbf-ask-brief-txt">
                <b>Today’s owner briefing</b>
                <span>Revenue pace, renewals at stake, dues & top 3 actions</span>
              </span>
              <Icon name="arrow-right" size={15} className="dbf-ask-arr" />
            </button>
            {topics.length ? <div className="dbf-ask-starters">
              <div className="dbf-ask-pills dbf-hscroll">
                {topics.map((t, i) => <button key={t.key} type="button" onClick={() => setTopic(i)} className={`dbf-ask-pill${i === topic ? ' is-on' : ''}`}><Icon name={t.icon} size={13} />{t.label}</button>)}
              </div>
              <div className="dbf-ask-grid" style={{ gridTemplateColumns: mobile ? '1fr' : '1fr 1fr' }}>
                {(topics[topic]?.questions || []).map((q) => <button key={q} type="button" onClick={() => ask(q)} className="dbf-ask-prompt"><span>{q}</span><Icon name="arrow-up-right" size={14} className="dbf-ask-arr" /></button>)}
              </div>
            </div> : <div style={{ display: 'grid', placeItems: 'center', padding: 24 }}><Spinner /></div>}
            <div className="dbf-ask-privacy">
              <Icon name="shield-check" size={14} />
              <span>Member names and phone numbers stay on your server — only aggregated gym totals ever reach AI.</span>
            </div>
          </div> : null}

          {msgs.map((m, i) => m.role === 'user'
            ? <div key={i} className="dbf-ask-user">{m.text}</div>
            : <div key={i} className="dbf-ask-bot">
              <span className="dbf-ask-mark dbf-ask-mark-sm"><Icon name="sparkles" size={12} /></span>
              <div className="dbf-ask-bot-body">
                {m.error
                  ? <div className="dbf-ask-err">
                    <span>{m.text}</span>
                    {m.retry ? <div><Button size="sm" variant="secondary" icon="refresh-cw" onClick={() => ask(m.retry)}>Try again</Button></div> : null}
                  </div>
                  : <Rich text={m.text} />}
                {m.tables?.length ? m.tables.map((t, k) => <ChatTable key={k} t={t} onMember={openMember} />) : null}
                {m.links?.length ? <div className="dbf-ask-links">{m.links.map((l) => <button key={l.to} type="button" onClick={() => go(l.to)} className="dbf-ask-link">{l.label}<Icon name="arrow-up-right" size={13} /></button>)}</div> : null}
                {!m.error ? <div className="dbf-ask-actions">
                  <button type="button" onClick={() => copy(i)} className="dbf-ask-mini" title="Copy answer"><Icon name={copied === i ? 'check' : 'copy'} size={12} />{copied === i ? 'Copied' : 'Copy'}</button>
                  {i === lastIdx && !busy && m.q ? <button type="button" onClick={() => ask(m.q, { replaceLast: true })} className="dbf-ask-mini" title="Regenerate"><Icon name="refresh-cw" size={12} /></button> : null}
                  {m.id ? (m.rated == null
                    ? <>
                      <button type="button" onClick={() => rate(i, true)} className="dbf-ask-mini" title="Helpful" aria-label="Helpful"><Icon name="thumbs-up" size={12} /></button>
                      <button type="button" onClick={() => rate(i, false)} className="dbf-ask-mini" title="Not helpful" aria-label="Not helpful"><Icon name="thumbs-down" size={12} /></button>
                    </>
                    : <span className="dbf-ask-rated">{m.rated ? 'Helpful' : 'Feedback saved'}</span>) : null}
                  {SOURCE[m.source] || m.ms ? <span className="dbf-ask-src">{SOURCE[m.source] || 'AI'}{m.ms ? ` · ${(m.ms / 1000).toFixed(1)}s` : ''}</span> : null}
                </div> : null}
                {i === lastIdx && !busy && m.follow?.length ? <div className="dbf-ask-follows">
                  {m.follow.map((f) => <button key={f} type="button" onClick={() => ask(f)} className="dbf-ask-follow"><span>{f}</span><Icon name="arrow-up-right" size={13} className="dbf-ask-arr" /></button>)}
                </div> : null}
              </div>
            </div>)}

          {busy ? <div className="dbf-ask-bot">
            <span className="dbf-ask-mark dbf-ask-mark-sm"><Icon name="sparkles" size={12} /></span>
            <div className="dbf-ask-thinking">
              <span className="dbf-dots"><i /><i /><i /></span>
              <span>{THINKING[Math.min(tick, THINKING.length - 1)]}</span>
            </div>
          </div> : null}
          <div ref={end} />
        </div>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="dbf-ask-foot">
        <div className="dbf-ask-composer">
          <textarea ref={box} rows={1} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); } }}
            placeholder={mobile ? 'Ask anything about your gym…' : 'Ask about revenue, renewals, members, or draft a WhatsApp message…'} />
          <VoiceButton size={16} style={{ width: 34, height: 34, borderRadius: 99, border: 'none', background: 'transparent', color: 'var(--grey-600)' }} />
          <button type="submit" className="dbf-ask-send" disabled={!text.trim() || busy} aria-label="Send"><Icon name="arrow-up" size={16} /></button>
        </div>
        {!mobile ? <span className="dbf-ask-hint">Enter to send · Shift + Enter for new line · Esc to close</span> : null}
      </form>
    </section>
  </div>;
}
