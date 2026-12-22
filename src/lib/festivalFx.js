// Canvas festival engine: depth-layered particles, snow that settles on cards, and pointer interaction.
// One requestAnimationFrame loop, sprites pre-rendered once, no DOM nodes per particle.

const KIND = {
  christmas: 'snow', new_year: 'sparkle', eid: 'sparkle', diwali: 'ember', navratri: 'ember', pongal: 'ember',
  holi: 'powder', ugadi: 'petal', onam: 'petal', republic_day: 'tricolor', independence_day: 'tricolor',
};
const PAL = {
  snow: [['rgba(255,255,255,1)', 'rgba(92,124,166,.78)'], ['rgba(250,252,255,1)', 'rgba(110,140,180,.66)']],
  ember: [['rgba(255,228,150,1)', 'rgba(245,140,30,.5)'], ['rgba(255,204,112,1)', 'rgba(224,96,20,.45)']],
  gold: [['rgba(255,242,196,1)', 'rgba(196,150,52,.52)'], ['rgba(255,255,255,1)', 'rgba(146,156,178,.5)']],
  eid: [['rgba(255,244,204,1)', 'rgba(196,160,70,.52)'], ['rgba(224,255,246,1)', 'rgba(15,118,110,.42)']],
  powder: [['rgba(244,114,182,.95)', 'rgba(236,72,153,.3)'], ['rgba(251,191,36,.95)', 'rgba(245,158,11,.3)'], ['rgba(52,211,153,.95)', 'rgba(16,185,129,.28)'], ['rgba(96,165,250,.95)', 'rgba(59,130,246,.3)'], ['rgba(192,132,252,.95)', 'rgba(168,85,247,.28)']],
  tricolor: [['rgba(255,172,92,1)', 'rgba(255,153,51,.42)'], ['rgba(255,255,255,1)', 'rgba(148,163,184,.5)'], ['rgba(64,172,64,1)', 'rgba(19,136,8,.4)']],
};
const PAL_OF = { christmas: 'snow', new_year: 'gold', eid: 'eid', diwali: 'ember', navratri: 'ember', pongal: 'ember', holi: 'powder', republic_day: 'tricolor', independence_day: 'tricolor' };
const PETALS = ['rgba(245,158,11,.88)', 'rgba(251,191,36,.88)', 'rgba(249,115,22,.82)', 'rgba(253,224,130,.92)'];

// Elements snow settles on. Inside an open dialog only that dialog's elements count, so caps never float over a modal.
const CAP_SEL = '[data-snow], .card, .dbf-ask-composer';
const STEP = 3;      // px per height column
const MAXH = 9;      // tallest a snow cap gets
const R = 110;       // pointer push radius

function sprite(core, halo, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, core); grd.addColorStop(0.3, core); grd.addColorStop(0.48, halo); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  return c;
}

function mkCap(n) {
  const h = new Float32Array(n), max = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    const e = Math.min(j, n - 1 - j) * STEP;
    const taper = e < 16 ? Math.sin((e / 16) * Math.PI / 2) : 1;
    const noise = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(j * 0.9) * Math.cos(j * 0.37));
    max[j] = MAXH * taper * noise;
    h[j] = max[j] * (0.15 + Math.random() * 0.15); // a light dusting from the start
  }
  return { n, h, max };
}

export function startFestivalFx(canvas, festival) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const kind = KIND[festival] || 'snow';
  const sprites = (PAL[PAL_OF[festival]] || PAL.snow).map(([c, h]) => sprite(c, h));
  const fine = window.matchMedia?.('(pointer: fine)').matches;
  let W = 0, H = 0, raf = 0, last = performance.now();

  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const density = kind === 'sparkle' ? 20000 : kind === 'petal' ? 30000 : kind === 'snow' ? 9000 : 15000;
  const N = Math.round(Math.min(kind === 'snow' ? 200 : 110, Math.max(28, (W * H) / density)));

  function spawn(p, initial) {
    p.z = Math.random();                                    // depth: 0 far … 1 near
    p.x = Math.random() * W;
    p.ph = Math.random() * 6.283; p.sw = 0.4 + Math.random() * 0.9;
    p.rot = Math.random() * 6.283; p.vr = (Math.random() - 0.5) * 0.05;
    p.kx = 0; p.ky = 0;
    p.s = sprites[(Math.random() * sprites.length) | 0];
    if (kind === 'snow') {
      p.r = 0.9 + p.z * p.z * 2.9;
      p.vy = 0.3 + p.z * 1.05;
      p.a = 0.55 + p.z * 0.45;
      p.cr = p.z > 0.88 && Math.random() < 0.35;            // a few near flakes are real six-arm crystals
    } else if (kind === 'ember') {
      p.r = 0.8 + p.z * 2.2; p.vy = -(0.25 + p.z * 0.75); p.a = 0.45 + p.z * 0.55;
    } else if (kind === 'sparkle') {
      p.r = 0.7 + p.z * 2.1; p.vy = 0.03 + p.z * 0.09; p.a = 0.5 + p.z * 0.5;
      p.tw = Math.random() * 6.283; p.tws = 0.02 + Math.random() * 0.045;
    } else if (kind === 'petal') {
      p.r = 3 + p.z * 4; p.vy = 0.35 + p.z * 0.8; p.a = 0.55 + p.z * 0.45;
      p.c = PETALS[(Math.random() * PETALS.length) | 0];
    } else {
      p.r = 0.9 + p.z * 2.2; p.vy = 0.3 + p.z * 0.85; p.a = 0.45 + p.z * 0.5;
    }
    if (kind === 'ember') p.y = initial ? Math.random() * H : H + 10 + Math.random() * 30;
    else if (kind === 'sparkle') p.y = Math.random() * H;
    else p.y = initial ? Math.random() * H : -10 - Math.random() * 40;
    return p;
  }

  const flakes = Array.from({ length: N }, () => spawn({}, true));
  const bits = [];                                          // bursts and knocked-off snow
  const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, on: false, t: 0 };
  let gust = 0;

  // ---- snow caps ----
  const store = new WeakMap();
  let caps = [], capsAt = -1e9, capsDirty = true;
  function refreshCaps(now) {
    if (kind !== 'snow') return;
    if (!(capsDirty && now - capsAt > 80) && now - capsAt < 500) {
      for (const c of caps) c.rect = c.el.getBoundingClientRect();
      return;
    }
    capsAt = now; capsDirty = false;
    const dialogs = document.querySelectorAll('[role="dialog"]');
    const root = dialogs.length ? dialogs[dialogs.length - 1] : document;
    const next = [];
    for (const el of root.querySelectorAll(CAP_SEL)) {
      if (next.length >= 28) break;
      if (el.parentElement?.closest(CAP_SEL)) continue;    // nested card: only the outer one gets snow
      const r = el.getBoundingClientRect();
      if (r.width < 80 || r.height < 24 || r.top < 6 || r.top > H - 12 || r.right < 0 || r.left > W) continue;
      const hit = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.left + r.width / 2)), r.top + 3);
      if (!hit || !el.contains(hit)) continue;             // hidden behind a header, menu or overlay
      const n = Math.max(2, Math.ceil(r.width / STEP) + 1);
      let s = store.get(el);
      if (!s || s.n !== n) { s = mkCap(n); store.set(el, s); }
      next.push({ el, rect: r, s });
    }
    caps = next;
  }
  function deposit(s, j, amt) {
    for (let k = -2; k <= 2; k++) {
      const i = j + k;
      if (i < 0 || i >= s.n) continue;
      const w = k === 0 ? 1 : (k === 1 || k === -1) ? 0.55 : 0.2;
      s.h[i] = Math.min(s.max[i], s.h[i] + amt * w);
    }
  }

  function burst(x, y, n, speed, life, gravity) {
    for (let i = 0; i < n && bits.length < 260; i++) {
      const an = Math.random() * 6.283, sp = speed * (0.35 + Math.random() * 0.65);
      bits.push({ x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - (kind === 'ember' ? 0.6 : 0), g: gravity, life, max: life,
        r: 0.8 + Math.random() * 1.8, s: sprites[(Math.random() * sprites.length) | 0], c: PETALS[(Math.random() * PETALS.length) | 0], rot: Math.random() * 6.283 });
    }
  }

  // ---- input ----
  const onMove = (e) => {
    const now = performance.now();
    if (ptr.on && now - ptr.t < 100) { ptr.vx = e.clientX - ptr.x; ptr.vy = e.clientY - ptr.y; } else { ptr.vx = 0; ptr.vy = 0; }
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; ptr.t = now;
    gust = Math.max(-1.6, Math.min(1.6, gust + ptr.vx * 0.003));
  };
  const onLeave = () => { ptr.on = false; ptr.x = ptr.y = -9999; };
  const onDown = (e) => {
    const x = e.clientX, y = e.clientY;
    for (const p of flakes) {
      const dx = p.x - x, dy = p.y - y, d2 = dx * dx + dy * dy;
      if (d2 < 170 * 170) { const d = Math.sqrt(d2) || 1, f = (1 - d / 170) * 5; p.kx += (dx / d) * f; p.ky += (dy / d) * f * 0.7; }
    }
    if (e.target?.closest?.('button, a, input, textarea, select, label, [role="button"], [contenteditable]')) return;
    if (kind === 'snow') burst(x, y, 10, 2.2, 70, 0.035);
    else if (kind === 'sparkle') burst(x, y, 18, 3.4, 60, 0.04);
    else if (kind === 'ember') burst(x, y, 14, 2.6, 60, -0.01);
    else if (kind === 'petal') burst(x, y, 8, 2, 90, 0.03);
    else burst(x, y, 16, 3, 60, 0.05);
  };
  const onScroll = () => { capsDirty = true; };
  const onResize = () => { resize(); capsDirty = true; };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  window.addEventListener('resize', onResize);

  const drawSprite = (s, x, y, size, a) => { ctx.globalAlpha = a; ctx.drawImage(s, x - size / 2, y - size / 2, size, size); };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(3, (now - last) / 16.667); last = now;
    refreshCaps(now);
    gust *= Math.pow(0.97, dt);
    const wind = Math.sin(now * 0.00012) * 0.35 + Math.sin(now * 0.00031) * 0.15 + gust;
    const moving = ptr.on && now - ptr.t < 80;
    ctx.clearRect(0, 0, W, H);

    // pointer brushes settled snow off the top of a card
    if (kind === 'snow' && moving && Math.abs(ptr.vx) + Math.abs(ptr.vy) > 2) {
      for (const c of caps) {
        const r = c.rect;
        if (ptr.x < r.left || ptr.x > r.right || ptr.y < r.top - 14 || ptr.y > r.top + 8) continue;
        const j0 = ((ptr.x - r.left) / STEP) | 0;
        for (let j = Math.max(0, j0 - 5); j <= Math.min(c.s.n - 1, j0 + 5); j++) {
          if (c.s.h[j] > 1 && bits.length < 260 && Math.random() < 0.5) {
            bits.push({ x: r.left + j * STEP, y: r.top - c.s.h[j], vx: ptr.vx * 0.12 + (Math.random() - 0.5) * 0.8, vy: -0.6 - Math.random() * 1.4,
              g: 0.07, life: 70, max: 70, r: 0.8 + Math.random() * 1.4, s: sprites[0] });
          }
          c.s.h[j] *= 0.15;
        }
      }
    }

    // snow caps
    if (kind === 'snow') {
      for (const c of caps) {
        const { rect: r, s } = c;
        let any = false;
        for (let j = 0; j < s.n; j++) if (s.h[j] > 0.35) { any = true; break; }
        if (!any) continue;
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(r.left, r.top + 0.5);
        let px = r.left, py = r.top - s.h[0];
        ctx.lineTo(px, py);
        for (let j = 1; j < s.n; j++) {
          const x = Math.min(r.right, r.left + j * STEP), y = r.top - s.h[j];
          ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
          px = x; py = y;
        }
        ctx.lineTo(r.right, py); ctx.lineTo(r.right, r.top + 0.5); ctx.closePath();
        const g = ctx.createLinearGradient(0, r.top - MAXH, 0, r.top + 1);
        g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, '#F4F8FC'); g.addColorStop(1, '#D9E5F2');
        ctx.fillStyle = g;
        ctx.shadowColor = 'rgba(60,94,140,.38)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = -0.5;
        ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = 'rgba(118,148,188,.75)'; ctx.lineWidth = 0.9; ctx.stroke();
      }
    }

    // particles
    for (const p of flakes) {
      const py = p.y;
      p.ph += 0.012 * p.sw * dt;
      p.kx *= Math.pow(0.93, dt); p.ky *= Math.pow(0.93, dt);
      if (ptr.on) {
        const dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1, f = 1 - d / R;
          p.kx += ((dx / d) * f * 0.9 + ptr.vx * 0.025 * f) * dt;
          p.ky += ((dy / d) * f * 0.6 + ptr.vy * 0.025 * f) * dt;
        }
      }
      if (kind === 'sparkle') {
        p.tw += p.tws * dt;
        p.x += (wind * 0.15 + p.kx) * dt; p.y += (p.vy + p.ky) * dt;
      } else {
        const sway = Math.sin(p.ph) * p.sw * (kind === 'petal' ? 0.8 : kind === 'ember' ? 0.5 : 0.35);
        p.x += (wind * (0.3 + p.z * 0.9) + sway + p.kx) * dt;
        p.y += (p.vy + p.ky) * dt;
        p.rot += p.vr * dt;
      }
      if (p.x < -20) p.x += W + 40; else if (p.x > W + 20) p.x -= W + 40;
      if (kind === 'ember' ? p.y < -14 : kind === 'sparkle' ? (p.y > H + 10 || p.y < -10) : p.y > H + 14) { spawn(p, false); continue; }

      if (kind === 'snow' && p.z > 0.3 && p.ky > -0.5) {
        let landed = false;
        for (const c of caps) {
          const r = c.rect;
          if (p.x <= r.left + 2 || p.x >= r.right - 2) continue;
          const j = ((p.x - r.left) / STEP) | 0;
          const surf = r.top - c.s.h[j];
          if (py < surf && p.y >= surf) { deposit(c.s, j, p.r * 0.5); spawn(p, false); landed = true; break; }
        }
        if (landed) continue;
      }

      if (kind === 'petal') {
        ctx.save();
        ctx.globalAlpha = p.a; ctx.fillStyle = p.c;
        ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(p.ph)));
        ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 6.283); ctx.fill();
        ctx.restore();
        continue;
      }
      let a = p.a;
      if (kind === 'sparkle') a *= 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(p.tw));
      else if (kind === 'ember') a *= 0.72 + 0.28 * Math.sin(now * 0.008 + p.ph * 3);
      drawSprite(p.s, p.x, p.y, p.r * (kind === 'snow' ? 4.6 : 4.2), a);
      if (kind === 'snow' && p.cr) {
        ctx.globalAlpha = a * 0.85; ctx.strokeStyle = 'rgba(126,158,198,.95)'; ctx.lineWidth = 0.9;
        const L = p.r * 2.3;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) { const an = p.rot + k * 1.0472, cx = Math.cos(an) * L, sy = Math.sin(an) * L; ctx.moveTo(p.x - cx, p.y - sy); ctx.lineTo(p.x + cx, p.y + sy); }
        ctx.stroke();
      } else if (kind === 'sparkle' && p.z > 0.8) {
        ctx.globalAlpha = a * 0.7; ctx.strokeStyle = 'rgba(196,160,80,.9)'; ctx.lineWidth = 0.7;
        const L = p.r * 3.2;
        ctx.beginPath(); ctx.moveTo(p.x - L, p.y); ctx.lineTo(p.x + L, p.y); ctx.moveTo(p.x, p.y - L); ctx.lineTo(p.x, p.y + L); ctx.stroke();
      }
    }

    // bursts / knocked-off snow
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.vy += b.g * dt; b.vx *= Math.pow(0.985, dt);
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.y > H + 10) { bits.splice(i, 1); continue; }
      const a = Math.min(1, b.life / (b.max * 0.5));
      if (kind === 'petal') {
        ctx.save(); ctx.globalAlpha = a * 0.9; ctx.fillStyle = b.c; ctx.translate(b.x, b.y); ctx.rotate(b.rot += 0.05 * dt);
        ctx.beginPath(); ctx.ellipse(0, 0, 4, 2.2, 0, 0, 6.283); ctx.fill(); ctx.restore();
      } else drawSprite(b.s, b.x, b.y, b.r * 4.2, a);
    }
    ctx.globalAlpha = 1;
  }
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', onScroll, { capture: true });
    window.removeEventListener('resize', onResize);
    ctx.clearRect(0, 0, W, H);
    void fine;
  };
}
