// PingMe inside DUMBBEL — private 1-to-1 gym messaging with Friend Request → Accept,
// PingMe's iMessage-inspired UI, real-time WebSocket, sounds, and browser/in-app notifications.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DS from '../../ds';
import { API_BASE, loadSession, uuid } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useNotify } from '../admin/kit';
import './pingme.css';

const { Icon, Spinner, Modal, Button, Select, Textarea } = DS;

const initials = (name) => {
  const parts = String(name || '?').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
};

const shortTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const dayLabel = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
};

const minsLeft = (sec) => {
  const m = Math.max(1, Math.ceil((Number(sec) || 0) / 60));
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const r = m % 60;
    return r ? `${h}h ${r}m left` : `${h}h left`;
  }
  return `${m}m left`;
};

const LOCK_LABELS = {
  not_friends: 'Friend request must be accepted to chat',
  hidden: 'Turn on PingMe visibility to reply',
  blocked: 'Messaging unavailable (blocked)',
  gym_disabled: 'PingMe is turned off at this gym',
  peer_unavailable: 'This member is no longer available on PingMe',
};

const playSound = (file) => {
  try {
    const a = new Audio(`/pingme/${file}`);
    a.volume = 0.55;
    a.play().catch(() => {});
  } catch { /* ignore */ }
};

const ensureSw = async () => {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
    const existing = await navigator.serviceWorker.getRegistration('/pingme-sw.js');
    return existing || await navigator.serviceWorker.register('/pingme-sw.js');
  } catch { return null; }
};

const showBrowserNotif = async (title, body, onClick, tag = 'pingme') => {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    const reg = await ensureSw();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, {
        body,
        icon: '/pingme/icon.svg',
        badge: '/pingme/icon.svg',
        tag,
        renotify: true,
        vibrate: [120, 60, 120],
        data: { url: '/member/pingme' },
      });
      return;
    }
    const n = new Notification(title, { body, icon: '/pingme/icon.svg', badge: '/pingme/icon.svg', tag });
    n.onclick = () => { window.focus(); onClick?.(); n.close(); };
  } catch { /* ignore */ }
};

function wsUrlForMember() {
  const s = loadSession('member');
  if (!s?.access_token) return null;
  const base = API_BASE.replace(/^http/i, (m) => (m.toLowerCase() === 'https' ? 'wss' : 'ws'));
  return `${base}/v1/me/pingme/ws?token=${encodeURIComponent(s.access_token)}`;
}

// ================================================================ Global live hook (runs in MemberApp Shell)
export function usePingMeLive({ enabled, onOpenPingMe }) {
  const { api } = useAuth();
  const [badgeCount, setBadgeCount] = useState(0);
  const [banner, setBanner] = useState(null);
  const [wsEvent, setWsEvent] = useState(null);
  const wsRef = useRef(null);
  const bannerTimer = useRef(null);
  const openRef = useRef(onOpenPingMe);
  openRef.current = onOpenPingMe;

  const refreshBadge = useCallback(async () => {
    if (!enabled) return;
    try {
      const st = await api.get('/v1/me/pingme/status');
      setBadgeCount((st?.unread_count || 0) + (st?.pending_requests_count || 0));
    } catch { /* ignore */ }
  }, [api, enabled]);

  const popBanner = useCallback((title, body) => {
    setBanner({ title, body, id: Date.now() });
    clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(null), 5000);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    refreshBadge();
    const poll = setInterval(refreshBadge, 25000);
    let closed = false;
    let retryTimer = null;
    let pingTimer = null;

    const connect = () => {
      const url = wsUrlForMember();
      if (!url || closed) return;
      try {
        const ws = new WebSocket(url);
        wsRef.current = ws;
        ws.onopen = () => {
          pingTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' }));
          }, 25000);
        };
        ws.onmessage = (ev) => {
          try {
            const data = JSON.parse(ev.data);
            setWsEvent({ ...data, _ts: Date.now() });
            if (data.type === 'message.new' && data.message && !data.message.is_mine) {
              playSound('message.mp3');
              refreshBadge();
              const onPingMe = window.location.pathname.includes('/member/pingme');
              if (!onPingMe) popBanner('New PingMe message', data.message.body || 'Tap to view');
              showBrowserNotif('PingMe · New message', data.message.body || 'Open DUMBBEL to reply', () => openRef.current?.());
            } else if (data.type === 'friend.request') {
              playSound('ping.wav');
              refreshBadge();
              const msg = `${data.name || 'Someone'} sent you a friend request`;
              popBanner('PingMe · Friend request', msg);
              showBrowserNotif('PingMe · Friend request', msg, () => openRef.current?.());
            } else if (data.type === 'friend.accepted') {
              playSound('ping.wav');
              refreshBadge();
              const msg = `${data.name || 'Your gym mate'} accepted your friend request!`;
              popBanner('PingMe · Connected', msg);
              showBrowserNotif('PingMe · Connected', msg, () => openRef.current?.());
            } else if (data.type === 'thread.read' || data.type === 'message.deleted') {
              refreshBadge();
            }
          } catch { /* ignore */ }
        };
        ws.onclose = () => {
          clearInterval(pingTimer);
          if (!closed) retryTimer = setTimeout(connect, 3500);
        };
      } catch { /* ignore */ }
    };
    connect();
    return () => {
      closed = true;
      clearInterval(poll);
      clearTimeout(retryTimer);
      clearInterval(pingTimer);
      clearTimeout(bannerTimer.current);
      try { wsRef.current?.close(); } catch { /* ignore */ }
    };
  }, [enabled, refreshBadge, popBanner]);

  return { badgeCount, banner, clearBanner: () => setBanner(null), wsRef, wsEvent, refreshBadge };
}

export function PingMeFloatingBanner({ banner, onOpen, onDismiss }) {
  if (!banner) return null;
  return (
    <button
      type="button"
      className="pm-toast-banner"
      onClick={() => { onDismiss?.(); onOpen?.(); }}
    >
      <img src="/pingme/icon.svg" alt="PingMe" />
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <b style={{ fontSize: 13.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{banner.title}</b>
        <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.78)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{banner.body}</span>
      </span>
      <Icon name="chevron-right" size={16} color="rgba(255,255,255,0.65)" />
    </button>
  );
}

function PmAvatar({ name, src, size = 46, online = false }) {
  return (
    <span className="pm-av-wrap" style={{ width: size, height: size }}>
      <span className="pm-av" style={{ fontSize: Math.round(size * 0.36) }}>
        {src ? <img src={src} alt={name || ''} /> : initials(name)}
      </span>
      {online ? <span className="pm-online-badge" /> : null}
    </span>
  );
}

/** Check-in celebration card: shown right after scanning the gym QR. */
export function PingMeCheckinPromo({ info, onOpen }) {
  if (!info || info.available === false) return null;
  const n = Number(info.people_here || 0);
  return (
    <button type="button" className="pm-checkin-card" onClick={onOpen}>
      <img src="/pingme/icon.svg" alt="PingMe" />
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontWeight: 700, fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
          PingMe · Gym chat
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#30d158' }} />
        </span>
        <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.72)' }}>
          {n > 0
            ? `${n} ${n === 1 ? 'member is' : 'members are'} at the gym now · Open PingMe`
            : 'Connect & chat privately with your gym members'}
        </span>
      </span>
      <Icon name="chevron-right" size={18} color="rgba(255,255,255,0.75)" />
    </button>
  );
}

// ================================================================ Full-screen 1-to-1 Conversation
function ConversationView({ thread: initialThread, wsRef, wsEvent, onBack, onThreadUpdated }) {
  const { api } = useAuth();
  const notify = useNotify();
  const notifyRef = useRef(notify); notifyRef.current = notify;
  const onThreadUpdatedRef = useRef(onThreadUpdated); onThreadUpdatedRef.current = onThreadUpdated;

  const [thread, setThread] = useState(initialThread);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [peerReadAt, setPeerReadAt] = useState(null);
  const [selectedMsg, setSelectedMsg] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('harassment');
  const [reportNote, setReportNote] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const listRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);
  const threadId = initialThread.id;

  const scrollBottom = useCallback((smooth = false) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  const loadMessages = useCallback(async (quiet = false) => {
    if (!quiet) { setLoading(true); setLoadErr(null); }
    try {
      const r = await api.get(`/v1/me/pingme/threads/${threadId}/messages`, { limit: 80 });
      if (r?.thread) {
        setThread(r.thread);
        onThreadUpdatedRef.current?.(r.thread);
      }
      setMessages(r?.messages || []);
      setLoadErr(null);
      api.post(`/v1/me/pingme/threads/${threadId}/read`).catch(() => {});
    } catch (e) {
      if (!quiet) setLoadErr(e.message || 'Couldn’t load messages');
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [api, threadId]);

  useEffect(() => {
    let alive = true;
    loadMessages(false).then(() => {
      if (alive) setTimeout(() => scrollBottom(false), 30);
    });
    const t = setInterval(() => loadMessages(true), 8000);
    return () => { alive = false; clearInterval(t); };
  }, [loadMessages, scrollBottom]);

  useEffect(() => {
    if (!wsEvent || wsEvent.thread_id !== threadId) return;
    if (wsEvent.type === 'message.new' && wsEvent.message) {
      const incoming = wsEvent.message;
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id || (incoming.client_id && m.client_id === incoming.client_id))) {
          return prev.map((m) => ((incoming.client_id && m.client_id === incoming.client_id) ? incoming : m));
        }
        return [...prev, incoming];
      });
      setPeerTyping(false);
      setTimeout(() => scrollBottom(true), 20);
      if (!incoming.is_mine) {
        api.post(`/v1/me/pingme/threads/${threadId}/read`).catch(() => {});
      }
    } else if (wsEvent.type === 'message.deleted') {
      setMessages((prev) => prev.map((m) => (m.id === wsEvent.message_id ? { ...m, deleted: true, body: null } : m)));
    } else if (wsEvent.type === 'typing') {
      setPeerTyping(Boolean(wsEvent.is_typing));
      clearTimeout(typingTimer.current);
      if (wsEvent.is_typing) typingTimer.current = setTimeout(() => setPeerTyping(false), 3200);
    } else if (wsEvent.type === 'thread.read') {
      setPeerReadAt(wsEvent.read_at || new Date().toISOString());
    }
  }, [wsEvent, threadId, api, scrollBottom]);

  const sendTyping = () => {
    const now = Date.now();
    if (now - lastTypingSent.current < 1800) return;
    lastTypingSent.current = now;
    try {
      if (wsRef?.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'typing', thread_id: threadId, is_typing: true }));
      }
    } catch { /* ignore */ }
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending || !thread.can_send) return;
    const cid = uuid();
    const optimistic = {
      id: `opt-${cid}`,
      thread_id: threadId,
      sender_member_id: thread.my_member_id,
      is_mine: true,
      body,
      deleted: false,
      client_id: cid,
      created_at: new Date().toISOString(),
      _pending: true,
    };
    setSending(true);
    setText('');
    setMessages((prev) => [...prev, optimistic]);
    playSound('sent.wav');
    setTimeout(() => scrollBottom(true), 15);

    try {
      const r = await api.post(`/v1/me/pingme/threads/${threadId}/messages`, { body, client_id: cid });
      if (r?.thread) {
        setThread(r.thread);
        onThreadUpdatedRef.current?.(r.thread);
      }
      if (r?.message) {
        setMessages((prev) => prev.map((m) => (m.client_id === cid ? r.message : m)));
      }
    } catch (e) {
      setMessages((prev) => prev.filter((m) => m.client_id !== cid));
      setText(body);
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t send', message: e.message });
      loadMessages(true);
    } finally {
      setSending(false);
    }
  };

  const unsend = async (msgId) => {
    setSelectedMsg(null);
    try {
      await api.del(`/v1/me/pingme/messages/${msgId}`);
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, deleted: true, body: null } : m)));
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t delete message', message: e.message });
    }
  };

  const unfriendPeer = async () => {
    setMenuOpen(false);
    if (!thread.peer?.member_id) return;
    try {
      await api.del(`/v1/me/pingme/friends/${thread.peer.member_id}`);
      notifyRef.current?.({ title: `Removed ${thread.peer.name} from friends` });
      onBack(true);
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t unfriend', message: e.message });
    }
  };

  const blockPeer = async () => {
    setMenuOpen(false);
    if (!thread.peer?.member_id) return;
    try {
      await api.post('/v1/me/pingme/blocks', { member_id: thread.peer.member_id });
      notifyRef.current?.({ title: `${thread.peer.name} blocked` });
      onBack(true);
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t block', message: e.message });
    }
  };

  const submitReport = async () => {
    if (!thread.peer?.member_id) return;
    setReportBusy(true);
    try {
      await api.post('/v1/me/pingme/reports', {
        member_id: thread.peer.member_id,
        thread_id: threadId,
        reason: reportReason,
        note: reportNote.trim() || null,
        block: true,
      });
      setReportOpen(false);
      notifyRef.current?.({ title: 'Report sent', message: `${thread.peer.name} has also been blocked.` });
      onBack(true);
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t submit report', message: e.message });
    } finally {
      setReportBusy(false);
    }
  };

  const peer = thread.peer || {};
  const lockMsg = LOCK_LABELS[thread.lock_reason] || 'Chat is currently read-only';
  const lastMineIdx = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].is_mine && !messages[i].deleted) return i;
    }
    return -1;
  }, [messages]);

  return (
    <div className="pm-root pm-conv">
      <div className="pm-cv-head">
        <button type="button" className="pm-icon-btn" onClick={() => onBack(true)} aria-label="Back">
          <Icon name="chevron-left" size={24} />
        </button>
        <div className="pm-cv-who">
          <PmAvatar name={peer.name} src={peer.photo_url} size={38} online={peer.is_inside || peer.is_online} />
          <div style={{ minWidth: 0 }}>
            <div className="pm-cv-nm">{peer.name || 'Member'}</div>
            <div className={`pm-cv-st ${peer.is_inside || peer.is_online ? 'on' : ''}`}>
              {peerTyping
                ? 'typing…'
                : peer.is_inside
                  ? `At ${thread.gym?.name || 'gym'} now`
                  : peer.is_online
                    ? 'Online on PingMe'
                    : `${thread.gym?.name || 'Gym'} · Private PingMe chat`}
            </div>
          </div>
        </div>
        <button type="button" className="pm-icon-btn" onClick={() => setMenuOpen(true)} aria-label="More">
          <Icon name="more-vertical" size={20} />
        </button>
      </div>

      <div className="pm-msgs" ref={listRef}>
        {loading ? (
          <div style={{ margin: 'auto' }}><Spinner size={22} /></div>
        ) : loadErr ? (
          <div style={{ margin: 'auto', textAlign: 'center', padding: 24, display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
            <span style={{ color: 'var(--pm-red)', fontSize: 14 }}>{loadErr}</span>
            <button type="button" className="pm-chip-btn" onClick={() => loadMessages(false)}>Retry</button>
          </div>
        ) : !messages.length ? (
          <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--pm-text2)', padding: 24 }}>
            <img src="/pingme/hand.svg" alt="" style={{ width: 50, height: 50, margin: '0 auto 10px', opacity: 0.78 }} />
            <div style={{ fontWeight: 600, fontSize: 16, color: 'var(--pm-text)' }}>Say hi to {peer.name}</div>
            <div style={{ fontSize: 13.5, marginTop: 4, maxWidth: 260 }}>
              You’re connected on PingMe at {thread.gym?.name}. Mobile numbers stay private.
            </div>
          </div>
        ) : (
          messages.map((m, i) => {
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const showDay = !prev || dayLabel(prev.created_at) !== dayLabel(m.created_at);
            const samePrev = !showDay && prev && prev.is_mine === m.is_mine && (new Date(m.created_at) - new Date(prev.created_at)) < 180000;
            const sameNext = next && dayLabel(next.created_at) === dayLabel(m.created_at) && next.is_mine === m.is_mine && (new Date(next.created_at) - new Date(m.created_at)) < 180000;
            const showMeta = !sameNext || selectedMsg === m.id;
            return (
              <div key={m.id} style={{ display: 'flex', flexDirection: 'column' }}>
                {showDay ? <div className="pm-day-sep">{dayLabel(m.created_at)}</div> : null}
                <div
                  className={`pm-m ${m.is_mine ? 'me' : ''} ${samePrev ? 'cont' : ''} ${m._pending ? 'pending' : ''}`}
                  onClick={() => m.is_mine && !m.deleted && !m._pending && setSelectedMsg(selectedMsg === m.id ? null : m.id)}
                >
                  <div className={`pm-bubble ${m.deleted ? 'deleted' : ''}`}>
                    {m.deleted ? 'Message deleted' : m.body}
                  </div>
                  {showMeta ? (
                    <div className="pm-m-meta">
                      <span>{shortTime(m.created_at)}</span>
                      {selectedMsg === m.id && m.is_mine && !m.deleted && !m._pending ? (
                        <button type="button" className="pm-unsend" onClick={(e) => { e.stopPropagation(); unsend(m.id); }}>
                          Unsend
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                {i === lastMineIdx ? (
                  <div className="pm-status-row">
                    {m._pending ? 'Sending…' : (peerReadAt && new Date(peerReadAt) >= new Date(m.created_at) ? 'Read' : 'Delivered')}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
        {peerTyping ? <div className="pm-typing"><i /><i /><i /></div> : null}
      </div>

      {thread.can_send ? (
        <div className="pm-composer">
          <textarea
            className="pm-input"
            rows={1}
            placeholder="PingMe message…"
            value={text}
            onChange={(e) => { setText(e.target.value); sendTyping(); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <button
            type="button"
            className="pm-send"
            disabled={!text.trim() || sending}
            onClick={send}
            aria-label="Send"
          >
            <Icon name="arrow-up" size={18} color="#fff" />
          </button>
        </div>
      ) : (
        <div className="pm-lock-bar">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <Icon name="lock" size={15} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{lockMsg}</span>
          </span>
        </div>
      )}

      {menuOpen ? (
        <Modal open onClose={() => setMenuOpen(false)} title={peer.name || 'Chat options'} width={360}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {thread.is_friend ? (
              <Button variant="secondary" fullWidth onClick={unfriendPeer}>
                Remove friend
              </Button>
            ) : null}
            <Button variant="secondary" fullWidth onClick={() => { setMenuOpen(false); setReportOpen(true); }}>
              Report & block member
            </Button>
            <Button variant="danger" fullWidth onClick={blockPeer}>
              Block {peer.name}
            </Button>
          </div>
        </Modal>
      ) : null}

      {reportOpen ? (
        <Modal open onClose={() => setReportOpen(false)} title={`Report ${peer.name || 'member'}`} width={400}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Select
              label="Reason"
              value={reportReason}
              onChange={setReportReason}
              options={[
                { value: 'harassment', label: 'Harassment or unwanted messages' },
                { value: 'spam', label: 'Spam or promotion' },
                { value: 'inappropriate', label: 'Inappropriate content' },
                { value: 'fake_profile', label: 'Fake profile' },
                { value: 'other', label: 'Other' },
              ]}
            />
            <Textarea label="Details (optional)" value={reportNote} onChange={setReportNote} placeholder="Tell us what happened…" />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={() => setReportOpen(false)}>Cancel</Button>
              <Button variant="danger" loading={reportBusy} onClick={submitReport}>Report & block</Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

// ================================================================ Main PingMe Tab
export default function PingMe({ live, onBackToDumbbel }) {
  const { api } = useAuth();
  const notify = useNotify();
  const notifyRef = useRef(notify); notifyRef.current = notify;

  const [subTab, setSubTab] = useState('chats');
  const [status, setStatus] = useState(null);
  const [people, setPeople] = useState([]);
  const [threads, setThreads] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeThread, setActiveThread] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [visBusy, setVisBusy] = useState(false);
  const [notifPerm, setNotifPerm] = useState(() => (typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'));
  const [bannerDismissed, setBannerDismissed] = useState(false);
  useEffect(() => { if (notifPerm === 'granted') ensureSw(); }, [notifPerm]);

  const loadAll = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const [st, th, req] = await Promise.all([
        api.get('/v1/me/pingme/status'),
        api.get('/v1/me/pingme/threads'),
        api.get('/v1/me/pingme/friends/requests'),
      ]);
      setStatus(st);
      setThreads(th?.threads || []);
      setRequests(req || { incoming: [], outgoing: [] });
      if (st?.gym?.enabled && st?.visible) {
        try {
          const ppl = await api.get('/v1/me/pingme/people', { gym_id: st.gym.id });
          setPeople(ppl?.members || []);
        } catch {
          setPeople([]);
        }
      } else {
        setPeople([]);
      }
    } catch (e) {
      if (!quiet) notifyRef.current?.({ tone: 'danger', title: 'Couldn’t load PingMe', message: e.message });
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    loadAll(false);
    const t = setInterval(() => loadAll(true), 20000);
    return () => clearInterval(t);
  }, [loadAll]);

  // React to global WebSocket events from MemberApp Shell
  const wsEvent = live?.wsEvent;
  useEffect(() => {
    if (!wsEvent) return;
    if (['message.new', 'message.deleted', 'thread.read', 'friend.request', 'friend.accepted'].includes(wsEvent.type)) {
      loadAll(true);
    }
  }, [wsEvent, loadAll]);

  const enableAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const p = await Notification.requestPermission();
      setNotifPerm(p);
      if (p === 'granted') {
        await ensureSw();
        playSound('ping.wav');
        notifyRef.current?.({ title: 'PingMe notifications enabled', message: 'You’ll get instant alerts for new messages & friend requests.' });
      }
    } catch { /* ignore */ }
  };

  const toggleVisible = async () => {
    if (!status || visBusy) return;
    setVisBusy(true);
    try {
      const next = !status.visible;
      await api.patch('/v1/me/pingme/settings', { visible: next });
      await loadAll(true);
      notifyRef.current?.({ title: next ? 'You’re visible on PingMe' : 'You’re now hidden on PingMe' });
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t update visibility', message: e.message });
    } finally {
      setVisBusy(false);
    }
  };

  const sendFriendReq = async (memberId) => {
    setBusyId(memberId);
    try {
      const r = await api.post('/v1/me/pingme/friends/request', { member_id: memberId, gym_id: status?.gym?.id });
      playSound('sent.wav');
      if (r.status === 'friends' && r.thread) {
        notifyRef.current?.({ title: 'You’re now friends!', message: 'You can start chatting right away.' });
        setActiveThread(r.thread);
      } else {
        notifyRef.current?.({ title: 'Friend request sent' });
      }
      loadAll(true);
      live?.refreshBadge?.();
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t send request', message: e.message });
    } finally {
      setBusyId(null);
    }
  };

  const acceptReq = async (requestId) => {
    setBusyId(requestId);
    try {
      const r = await api.post(`/v1/me/pingme/friends/requests/${requestId}/accept`);
      playSound('ping.wav');
      notifyRef.current?.({ title: 'Friend request accepted', message: '1-to-1 chat unlocked!' });
      if (r.thread) setActiveThread(r.thread);
      loadAll(true);
      live?.refreshBadge?.();
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t accept', message: e.message });
    } finally {
      setBusyId(null);
    }
  };

  const declineReq = async (requestId) => {
    setBusyId(requestId);
    try {
      await api.post(`/v1/me/pingme/friends/requests/${requestId}/decline`);
      loadAll(true);
      live?.refreshBadge?.();
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t decline', message: e.message });
    } finally {
      setBusyId(null);
    }
  };

  const cancelReq = async (requestId) => {
    setBusyId(requestId);
    try {
      await api.del(`/v1/me/pingme/friends/requests/${requestId}`);
      notifyRef.current?.({ title: 'Request cancelled' });
      loadAll(true);
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t cancel', message: e.message });
    } finally {
      setBusyId(null);
    }
  };

  const openChatWith = async (memberId) => {
    setBusyId(memberId);
    try {
      const r = await api.post('/v1/me/pingme/threads', { member_id: memberId, gym_id: status?.gym?.id });
      setActiveThread(r.thread);
      loadAll(true);
    } catch (e) {
      notifyRef.current?.({ tone: 'danger', title: 'Couldn’t open chat', message: e.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleThreadUpdated = useCallback((updated) => {
    setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }, []);

  const q = search.trim().toLowerCase();
  const filteredThreads = useMemo(() => {
    if (!q) return threads;
    return threads.filter((t) =>
      String(t.peer?.name || '').toLowerCase().includes(q)
      || String(t.last_message_preview || '').toLowerCase().includes(q)
    );
  }, [threads, q]);

  const filteredPeople = useMemo(() => {
    if (!q) return people;
    return people.filter((m) => String(m.name || '').toLowerCase().includes(q));
  }, [people, q]);

  if (loading && !status) {
    return (
      <div className="pm-root pm-card" style={{ padding: 50, display: 'grid', placeItems: 'center' }}>
        <Spinner size={24} />
      </div>
    );
  }

  const gym = status?.gym;
  const inside = status?.inside;
  const visible = Boolean(status?.visible);
  const incomingCount = requests.incoming?.length || 0;
  const unreadCount = status?.unread_count || 0;

  return (
    <div className="pm-root pm-fullscreen">
      {/* Exact Meet-me / PingMe top header */}
      <div className="pm-sb-head">
        <img src="/pingme/logo-h.svg" alt="PingMe" className="pm-logo-h" />
        <button
          type="button"
          className={`pm-vis-pill ${visible ? 'on' : ''}`}
          onClick={toggleVisible}
          disabled={visBusy}
        >
          <span className={`pm-dot ${visible ? 'on' : ''}`} />
          {visible ? 'Visible' : 'Hidden'}
        </button>
      </div>

      {/* Large iMessage / PingMe title */}
      <div className="pm-sb-title-row">
        <h1 className="pm-sb-title">{subTab === 'chats' ? 'Messages' : subTab === 'people' ? 'Gym people' : 'Requests'}</h1>
        {gym ? <span className="pm-sb-sub">{inside ? `${inside.gym_name} · ${minsLeft(inside.remaining_sec)}` : gym.name}</span> : null}
      </div>

      {/* Exact Meet-me Notification Permission Banner */}
      {notifPerm !== 'granted' && notifPerm !== 'unsupported' && !bannerDismissed ? (
        <div className={`pm-sb-banner ${notifPerm === 'denied' ? 'warn' : ''}`}>
          <Icon name="bell" size={20} color={notifPerm === 'denied' ? '#b91c1c' : '#111111'} />
          <div
            style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
            onClick={() => {
              if (notifPerm === 'denied') {
                notifyRef.current?.({ title: 'Enable notifications in settings', message: 'Allow notifications for dumbbel.fit in your browser or phone settings.' });
              } else {
                enableAlerts();
              }
            }}
          >
            <b>{notifPerm === 'denied' ? 'Notifications are off' : 'Turn on notifications'}</b>
            <span>{notifPerm === 'denied' ? 'Tap to see how to allow message alerts.' : 'So new messages & friend requests alert you instantly.'}</span>
          </div>
          <button type="button" onClick={() => setBannerDismissed(true)} aria-label="Dismiss" style={{ border: 0, background: 'none', padding: 4, color: '#8E8E93', cursor: 'pointer' }}>
            <Icon name="x" size={16} />
          </button>
        </div>
      ) : null}

      {!visible ? (
        <div className="pm-gate" style={{ flex: 1, justifyContent: 'center' }}>
          <img src="/pingme/icon.svg" alt="PingMe" className="pm-gate-icon" />
          <h2>You’re hidden on PingMe</h2>
          <p>Turn visibility back on to connect with members at your gym and chat 1-to-1.</p>
          <button type="button" className="pm-btn" onClick={toggleVisible} disabled={visBusy}>
            Turn visibility on
          </button>
        </div>
      ) : !gym ? (
        <div className="pm-gate" style={{ flex: 1, justifyContent: 'center' }}>
          <img src="/pingme/icon.svg" alt="PingMe" className="pm-gate-icon" />
          <h2>Join a gym to use PingMe</h2>
          <p>Once your gym membership is active on DUMBBEL, you can connect and chat privately with gym members here.</p>
        </div>
      ) : (
        <>
          {subTab !== 'requests' ? (
            <div className="pm-search" style={{ margin: '0 16px 8px', flexShrink: 0 }}>
              <span className="pm-search-ic"><Icon name="search" size={15} /></span>
              <input
                type="search"
                placeholder={subTab === 'chats' ? 'Search' : `Search members at ${gym.name}`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          ) : null}

          <div className="pm-tabs" style={{ flexShrink: 0 }}>
            <button type="button" className={`pm-tab ${subTab === 'chats' ? 'active' : ''}`} onClick={() => setSubTab('chats')}>
              Chats
              {unreadCount > 0 ? <span className="pm-tab-badge">{unreadCount}</span> : null}
            </button>
            <button type="button" className={`pm-tab ${subTab === 'people' ? 'active' : ''}`} onClick={() => setSubTab('people')}>
              Gym people
            </button>
            <button type="button" className={`pm-tab ${subTab === 'requests' ? 'active' : ''}`} onClick={() => setSubTab('requests')}>
              Requests
              {incomingCount > 0 ? <span className="pm-tab-badge">{incomingCount}</span> : null}
            </button>
          </div>

          <div className="pm-sb-list">
            {/* CHATS TAB */}
            {subTab === 'chats' ? (
              filteredThreads.length ? (
                <div>
                  {filteredThreads.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      className="pm-chat-item"
                      onClick={() => setActiveThread(th)}
                    >
                      <span className={`pm-ub-dot ${th.unread_count > 0 ? '' : 'none'}`} />
                      <span className="pm-chat-av">
                        <PmAvatar name={th.peer?.name} src={th.peer?.photo_url} size={50} online={th.peer?.is_inside || th.peer?.is_online} />
                      </span>
                      <span className="pm-chat-body">
                        <span className="pm-chat-top">
                          <span className="pm-chat-name">{th.peer?.name || 'Member'}</span>
                          <span className="pm-chat-time">{shortTime(th.last_message_at || th.created_at)}</span>
                        </span>
                        <span className="pm-chat-prev">
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {th.last_message_preview || 'Tap to start chatting'}
                          </span>
                          {!th.can_send ? <span className="pm-lock-tag">Read-only</span> : null}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="pm-gate" style={{ paddingTop: 42 }}>
                  <img src="/pingme/icon.svg" alt="PingMe" className="pm-gate-icon" style={{ width: 68, height: 68, borderRadius: 18 }} />
                  <h2 style={{ fontSize: 19 }}>No messages yet</h2>
                  <p>Send a friend request to someone in your gym. Once they accept, you can chat 1-to-1 privately here.</p>
                  <button type="button" className="pm-btn" onClick={() => setSubTab('people')}>
                    Browse gym people
                  </button>
                </div>
              )
            ) : null}

            {/* GYM PEOPLE TAB */}
            {subTab === 'people' ? (
              filteredPeople.length ? (
                <div>
                  {filteredPeople.map((m) => (
                    <div key={m.member_id} className="pm-row">
                      <PmAvatar name={m.name} src={m.photo_url} size={46} online={m.is_inside || m.is_online} />
                      <div className="pm-row-info">
                        <span className="pm-row-nm">{m.name}</span>
                        <span className={`pm-row-sub ${m.is_inside ? 'on' : ''}`}>
                          {m.is_inside ? 'At gym now' : m.friend_status === 'friends' ? 'Friends on PingMe' : gym.name}
                        </span>
                      </div>
                      {m.friend_status === 'friends' ? (
                        <button type="button" className="pm-chip-btn" disabled={busyId === m.member_id} onClick={() => openChatWith(m.member_id)}>
                          Message
                        </button>
                      ) : m.friend_status === 'outgoing_pending' ? (
                        <button type="button" className="pm-chip-btn secondary" disabled={busyId === m.request_id} onClick={() => cancelReq(m.request_id)}>
                          Requested
                        </button>
                      ) : m.friend_status === 'incoming_pending' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="pm-chip-btn" disabled={busyId === m.request_id} onClick={() => acceptReq(m.request_id)}>
                            Accept
                          </button>
                          <button type="button" className="pm-chip-btn secondary" disabled={busyId === m.request_id} onClick={() => declineReq(m.request_id)}>
                            Decline
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="pm-chip-btn" disabled={busyId === m.member_id} onClick={() => sendFriendReq(m.member_id)}>
                          Add friend
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: '36px 16px', textAlign: 'center', fontSize: 14, color: 'var(--pm-text2)' }}>
                  {q ? 'No matching members found.' : 'No other PingMe-visible members in your gym yet.'}
                </div>
              )
            ) : null}

            {/* REQUESTS TAB */}
            {subTab === 'requests' ? (
              <div>
                <div className="pm-sec-label">Incoming ({requests.incoming?.length || 0})</div>
                {requests.incoming?.length ? (
                  requests.incoming.map((r) => (
                    <div key={r.request_id} className="pm-row">
                      <PmAvatar name={r.member.name} src={r.member.photo_url} size={46} online={r.member.is_inside} />
                      <div className="pm-row-info">
                        <span className="pm-row-nm">{r.member.name}</span>
                        <span className={`pm-row-sub ${r.member.is_inside ? 'on' : ''}`}>
                          {r.member.is_inside ? 'At gym now' : r.gym.name}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="pm-chip-btn" disabled={busyId === r.request_id} onClick={() => acceptReq(r.request_id)}>
                          Accept
                        </button>
                        <button type="button" className="pm-chip-btn secondary" disabled={busyId === r.request_id} onClick={() => declineReq(r.request_id)}>
                          Decline
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ padding: '8px 16px 14px', fontSize: 13.5, color: 'var(--pm-text2)' }}>
                    No incoming friend requests.
                  </div>
                )}

                <div className="pm-sec-label">Sent ({requests.outgoing?.length || 0})</div>
                {requests.outgoing?.length ? (
                  requests.outgoing.map((r) => (
                    <div key={r.request_id} className="pm-row">
                      <PmAvatar name={r.member.name} src={r.member.photo_url} size={46} online={r.member.is_inside} />
                      <div className="pm-row-info">
                        <span className="pm-row-nm">{r.member.name}</span>
                        <span className="pm-row-sub">Waiting for acceptance</span>
                      </div>
                      <button type="button" className="pm-chip-btn secondary" disabled={busyId === r.request_id} onClick={() => cancelReq(r.request_id)}>
                        Cancel
                      </button>
                    </div>
                  ))
                ) : (
                  <div style={{ padding: '8px 16px 18px', fontSize: 13.5, color: 'var(--pm-text2)' }}>
                    No pending sent requests.
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </>
      )}

      {/* Simple floating DUMBBEL return symbol (hidden when inside a chat conversation) */}
      {!activeThread && onBackToDumbbel ? (
        <button
          type="button"
          className="pm-dumbbel-fab"
          onClick={onBackToDumbbel}
          aria-label="Back to DUMBBEL"
          title="Back to DUMBBEL"
        >
          <Icon name="dumbbell" size={22} color="#FFFFFF" />
        </button>
      ) : null}

      {activeThread ? (
        <ConversationView
          key={activeThread.id}
          thread={activeThread}
          wsRef={live?.wsRef}
          wsEvent={wsEvent}
          onThreadUpdated={handleThreadUpdated}
          onBack={(refresh) => {
            setActiveThread(null);
            if (refresh) {
              loadAll(true);
              live?.refreshBadge?.();
            }
          }}
        />
      ) : null}
    </div>
  );
}
