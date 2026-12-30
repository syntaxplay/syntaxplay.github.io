/* SYNTAX — visitor's notebook :: interactions
   Modules: helpers · preloader · nav/progress · ticker · grain · hero fx
   glitch · tilt · reveal · tally · mini terminal · room-07 game
   checklist · lightbox · video facades · audio engine · downloads
   konami · image protection */
'use strict';

const $  = (s, c) => (c || document).querySelector(s);
const $$ = (s, c) => [...(c || document).querySelectorAll(s)];
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { const v = localStorage.getItem('syntax-' + k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('syntax-' + k, v); } catch (e) {} }
};
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const onScroll = (fn) => { let pending = false; addEventListener('scroll', () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; fn(); }); }, { passive: true }); };

/* ============================================================
   AUDIO ENGINE (all synthesized, no files)
   ============================================================ */
const AudioFX = (() => {
  let AC = null, master = null;
  let soundOn = store.get('sound', '1') !== '0';
  let unlocked = false; /* nothing sounds until the user actually touches the page */

  const ctx = () => {
    if (!AC) {
      try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
        master = AC.createGain();
        master.gain.value = 0.9;
        master.connect(AC.destination);
      } catch (e) { return null; }
    }
    if (AC.state === 'suspended') AC.resume().catch(() => {});
    return AC;
  };

  const out = () => master || ctx() && master;

  const tone = (freq, dur = 0.08, type = 'square', vol = 0.04, when = 0, slideTo = null) => {
    if (!soundOn || !unlocked) return;
    const ac = ctx(); if (!ac) return;
    const t0 = ac.currentTime + when;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(out());
    o.start(t0); o.stop(t0 + dur + 0.02);
  };

  const noise = (dur = 0.4, filterType = 'bandpass', freq = 800, vol = 0.08, when = 0, q = 1) => {
    if (!soundOn || !unlocked) return;
    const ac = ctx(); if (!ac) return;
    const t0 = ac.currentTime + when;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(out());
    src.start(t0);
  };

  /* one-shots */
  const sfx = {
    tick:      () => tone(950 + Math.random() * 500, 0.025, 'square', 0.018),
    hover:     (f = 440) => tone(f, 0.035, 'square', 0.028),
    click:     (f = 220) => { tone(f / 2, 0.06, 'square', 0.035); tone(f, 0.07, 'square', 0.03, 0.05); },
    deny:      () => { tone(140, 0.09, 'sawtooth', 0.05); tone(98, 0.12, 'sawtooth', 0.05, 0.09); },
    ok:        () => { tone(523.25, 0.09, 'triangle', 0.05); tone(783.99, 0.14, 'triangle', 0.05, 0.08); },
    doorClank: () => { noise(0.5, 'lowpass', 300, 0.4, 0, 0.8); tone(82, 0.55, 'sine', 0.32, 0, 38); noise(0.08, 'highpass', 2500, 0.12, 0.02); },
    lightOn:   () => { noise(0.18, 'highpass', 3200, 0.18); tone(1200, 0.05, 'square', 0.03, 0.04); tone(1800, 0.07, 'square', 0.025, 0.12); },
    fireCrackle: () => { for (let i = 0; i < 9; i++) noise(0.05 + Math.random() * 0.05, 'bandpass', 900 + Math.random() * 2200, 0.12, Math.random() * 0.9, 2); tone(196, 0.5, 'sine', 0.05, 0.1); tone(246.94, 0.5, 'sine', 0.04, 0.16); tone(293.66, 0.6, 'sine', 0.04, 0.22); },
    whisper:   () => { noise(1.6, 'bandpass', 600, 0.09, 0, 6); noise(1.2, 'bandpass', 1400, 0.05, 0.35, 8); },
    drip:      () => { const f = [660, 587.33, 523.25, 440, 392][(Math.random() * 5) | 0]; tone(f, 1.6, 'sine', 0.025, 0, f * 0.92); },
    heartbeat: () => { tone(55, 0.12, 'sine', 0.28); tone(50, 0.1, 'sine', 0.2, 0.28); },
    eat:       () => { tone(70, 0.9, 'sawtooth', 0.22, 0, 34); noise(0.9, 'lowpass', 180, 0.3, 0.1); },
    stamp:     () => { noise(0.08, 'lowpass', 500, 0.3); tone(90, 0.18, 'sine', 0.22, 0, 55); },
    chime:     () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.5, 'triangle', 0.05, i * 0.12)); }
  };

  /* ambience: drone + rain + drips (+ rare whisper) */
  let amb = null;
  const startAmbience = () => {
    if (amb || !soundOn || !unlocked) return;
    const ac = ctx(); if (!ac) return;
    try {
      const gMaster = ac.createGain();
      gMaster.gain.value = 0.0001;
      gMaster.connect(master);
      gMaster.gain.exponentialRampToValueAtTime(0.055, ac.currentTime + 4);

      const o1 = ac.createOscillator(); o1.type = 'sine';     o1.frequency.value = 55;
      const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 55.7;
      const gg = ac.createGain(); gg.gain.value = 0.18;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 150;
      o1.connect(gg); o2.connect(gg); gg.connect(lp); lp.connect(gMaster);
      o1.start(); o2.start();

      const len = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const ns = ac.createBufferSource(); ns.buffer = buf; ns.loop = true;
      const nf = ac.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 420;
      const ng = ac.createGain(); ng.gain.value = 0.055;
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.07;
      const lg = ac.createGain(); lg.gain.value = 0.03;
      lfo.connect(lg); lg.connect(ng.gain);
      ns.connect(nf); nf.connect(ng); ng.connect(gMaster);
      ns.start(); lfo.start();

      let dripTimer = null, whisperTimer = null;
      const scheduleDrip = () => {
        dripTimer = setTimeout(() => {
          if (soundOn && !document.hidden) sfx.drip();
          scheduleDrip();
        }, 7000 + Math.random() * 9000);
      };
      const scheduleWhisper = () => {
        whisperTimer = setTimeout(() => {
          if (soundOn && !document.hidden && Math.random() < 0.7) sfx.whisper();
          scheduleWhisper();
        }, 45000 + Math.random() * 35000);
      };
      scheduleDrip(); scheduleWhisper();

      amb = { gMaster, nodes: [o1, o2, ns, lfo], stop() {
        clearTimeout(dripTimer); clearTimeout(whisperTimer);
        try {
          this.gMaster.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.5);
          setTimeout(() => { try { this.nodes.forEach(n => n.stop()); } catch (e) {} this.gMaster.disconnect(); }, 650);
        } catch (e) {}
      } };
    } catch (e) {}
  };
  const stopAmbience = () => { if (amb) { const a = amb; amb = null; a.stop(); } };

  const setSound = (on) => {
    soundOn = on;
    store.set('sound', on ? '1' : '0');
    if (on) { unlocked = true; startAmbience(); sfx.ok(); } else stopAmbience();
  };
  const isOn = () => soundOn;

  /* unlock on first gesture */
  const kick = () => { unlocked = true; startAmbience(); };
  addEventListener('pointerdown', kick, { once: true });
  addEventListener('keydown', kick, { once: true });
  addEventListener('touchend', kick, { once: true });
  addEventListener('pointerdown', () => { try { if (AC && AC.state === 'suspended') AC.resume(); } catch (e) {} });
  document.addEventListener('visibilitychange', () => { if (!AC) return; try { if (document.hidden) AC.suspend().catch(() => {}); else if (soundOn) AC.resume().catch(() => {}); } catch (e) {} });

  return { sfx, setSound, isOn };
})();

/* ============================================================
   TOAST
   ============================================================ */
const toastEl = $('#toast');
let toastTimer = null;
function showToast(msg, dur = 4200) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), dur);
}

/* ============================================================
   FX (grain + hero particles) with global toggle
   ============================================================ */
let fxOn = store.get('fx', '1') !== '0';
const applyFx = () => document.body.classList.toggle('fx-off', !fxOn);
applyFx();

/* film grain — pre-rendered frames cycled (cheap on low-end devices) */
(function grain() {
  const cv = $('#grain'); if (!cv) return;
  const ctx2 = cv.getContext('2d');
  let frames = [], fi = 0, rebuildTimer = null;
  const makeFrame = () => {
    const c = document.createElement('canvas');
    c.width = cv.width; c.height = cv.height;
    const g = c.getContext('2d');
    const img = g.createImageData(c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  };
  const rebuild = () => { frames = [makeFrame(), makeFrame(), makeFrame()]; };
  const resize = () => {
    cv.width = Math.max(1, Math.ceil(innerWidth / 2));
    cv.height = Math.max(1, Math.ceil(innerHeight / 2));
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(rebuild, 180);
  };
  resize(); rebuild(); addEventListener('resize', resize);
  let frame = 0;
  (function loop() {
    requestAnimationFrame(loop);
    if (!fxOn || REDUCED || document.hidden || !frames.length) return;
    if (++frame % 5) return;
    ctx2.clearRect(0, 0, cv.width, cv.height);
    ctx2.globalAlpha = 0.5;
    ctx2.drawImage(frames[fi++ % frames.length], 0, 0);
    ctx2.globalAlpha = 1;
  })();
})();

/* hero: embers + rain + dust motes */
(function heroFx() {
  const cv = $('#fx'), hero = $('.hero'); if (!cv || !hero) return;
  const ctx2 = cv.getContext('2d');
  let W = 0, H = 0, parts = [];
  const DPR = Math.min(1.5, window.devicePixelRatio || 1);
  const spawn = (any) => {
    const r = Math.random();
    const kind = r < 0.45 ? 'ember' : r < 0.8 ? 'rain' : 'dust';
    return {
      kind,
      x: Math.random() * W,
      y: any ? Math.random() * H : (kind === 'rain' ? -20 : H + 8),
      r: kind === 'rain' ? 0.8 : 1.0 + Math.random() * 2.2,
      vy: kind === 'rain' ? 5.5 + Math.random() * 3.5 : 0.12 + Math.random() * 0.32,
      vx: kind === 'rain' ? -0.6 : (Math.random() - 0.5) * 0.16,
      len: kind === 'rain' ? 12 + Math.random() * 14 : 0,
      a: kind === 'rain' ? 0.18 + Math.random() * 0.16 : 0.35 + Math.random() * 0.4,
      ph: Math.random() * Math.PI * 2
    };
  };
  const resize = () => {
    W = hero.offsetWidth; H = hero.offsetHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx2.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = clamp(Math.floor(W / 22), 40, 110);
    parts = Array.from({ length: n }, () => spawn(true));
  };
  resize(); addEventListener('resize', resize); addEventListener('load', resize);
  let heroVisible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { heroVisible = e[0].isIntersecting; }, { threshold: 0 }).observe(hero);
  (function tick(t) {
    requestAnimationFrame(tick);
    if (document.hidden || !heroVisible) return;
    ctx2.clearRect(0, 0, W, H);
    if (!fxOn || REDUCED) return;
    for (const p of parts) {
      p.y += p.vy; p.x += p.vx + (p.kind === 'dust' ? Math.sin(t / 1600 + p.ph) * 0.15 : 0);
      if (p.kind === 'rain') {
        if (p.y > H + 20) Object.assign(p, spawn(false));
        ctx2.strokeStyle = 'rgba(140,190,220,' + p.a + ')';
        ctx2.lineWidth = p.r;
        ctx2.beginPath(); ctx2.moveTo(p.x, p.y); ctx2.lineTo(p.x + p.vx * 2, p.y + p.len); ctx2.stroke();
      } else {
        if (p.y < -8) Object.assign(p, spawn(false));
        ctx2.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(t / 700 + p.ph));
        ctx2.fillStyle = p.kind === 'ember' ? '#ffb35c' : '#d8c79b';
        ctx2.beginPath(); ctx2.arc(p.x, p.y, p.r, 0, 7); ctx2.fill();
        ctx2.globalAlpha = 1;
      }
    }
  })(0);
})();

/* hero glow follows the cursor (fine pointers) */
(function glow() {
  if (!window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const hero = $('.hero'), lamp = $('.hero-glow'); if (!hero || !lamp) return;
  let tx = innerWidth * 0.3, ty = 200, x = tx, y = ty, raf = null;
  const step = () => {
    x += (tx - x) * 0.08; y += (ty - y) * 0.08;
    lamp.style.translate = x + 'px ' + y + 'px';
    if (Math.abs(tx - x) > 0.5 || Math.abs(ty - y) > 0.5) raf = requestAnimationFrame(step); else raf = null;
  };
  hero.addEventListener('mousemove', e => {
    const b = hero.getBoundingClientRect();
    tx = e.clientX - b.left; ty = e.clientY - b.top;
    if (!raf) raf = requestAnimationFrame(step);
  });
})();

/* occasional title surge */
(function surge() {
  const h1 = $('.hero-title'); if (!h1 || REDUCED) return;
  const fire = () => {
    h1.classList.add('surge');
    setTimeout(() => h1.classList.remove('surge'), 520);
    setTimeout(fire, 9000 + Math.random() * 14000);
  };
  setTimeout(fire, 5000);
})();

/* ============================================================
   TILT (polaroids & hero cover) — subtle 3d
   ============================================================ */
(function tilt() {
  if (REDUCED || !matchMedia('(hover: hover)').matches) return;
  $$('.tilt').forEach(el => {
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = 'perspective(900px) rotateY(' + (px * 8).toFixed(2) + 'deg) rotateX(' + (-py * 8).toFixed(2) + 'deg) translateY(-3px)';
    });
    el.addEventListener('mouseleave', () => { el.style.transform = ''; });
  });
})();

/* ============================================================
   REVEAL ON SCROLL
   ============================================================ */
const RV = '.note-card,.gallery figure,.polaroid,.terminal-big,.cover-fig,.tally,.spec-row,.spec-meter,details.faq,.band p,.check li,.bench li,.video-row,.lex .note-card';
(function reveal() {
  document.documentElement.classList.add('js-ready');
  const els = $$(RV);
  if (!('IntersectionObserver' in window) || REDUCED) { els.forEach(el => el.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { threshold: 0.08, rootMargin: '0px 0px -8% 0px' });
  els.forEach(el => { el.classList.add('rv'); io.observe(el); });
})();

/* ============================================================
   TALLY COUNT-UP
   ============================================================ */
(function tally() {
  const box = $('#tallyBox'); if (!box) return;
  const nums = $$('[data-n]', box);
  let done = false;
  const run = () => {
    if (done) return;
    const r = box.getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0) return;
    done = true;
    const t0 = performance.now();
    (function step(now) {
      const k = clamp((now - t0) / 1300, 0, 1), e = 1 - Math.pow(1 - k, 3);
      nums.forEach(s => { s.textContent = Math.round(+s.dataset.n * e); });
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  };
  onScroll(run); addEventListener('resize', run); setTimeout(run, 900);
})();

/* ============================================================
   PROGRESS HAIRLINE
   ============================================================ */
(function progress() {
  const bar = $('#progress'); if (!bar) return;
  const update = () => {
    const h = document.documentElement, k = h.scrollHeight - innerHeight;
    bar.style.width = (k > 0 ? (h.scrollTop / k) * 100 : 0) + '%';
  };
  onScroll(update); addEventListener('resize', update); update();
})();

/* ============================================================
   TICKER
   ============================================================ */
(function ticker() {
  const el = $('#marquee'); if (!el) return;
  el.textContent = (el.textContent + el.textContent).slice(0, 640);
  let x = 0, last = performance.now(), vis = true;
  const heroEl = $('.hero');
  if (heroEl && 'IntersectionObserver' in window) new IntersectionObserver((e) => { vis = e[0].isIntersecting; }, { threshold: 0 }).observe(heroEl);
  (function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(100, now - last); last = now;
    const half = el.scrollWidth / 2;
    if (document.hidden || REDUCED || !vis) return;
    x -= 45 * dt / 1000;
    if (half > 0 && x <= -half) x += half;
    el.style.transform = 'translateX(' + x + 'px)';
  })(last);
})();

/* ============================================================
   SMOOTH ANCHORS (hashless) + MOBILE MENU + PRELOADER
   ============================================================ */
$$('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const id = a.getAttribute('href').slice(1);
    const t = id ? document.getElementById(id) : null;
    if (t || id === 'top') {
      e.preventDefault();
      (t || $('main')).scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' });
      history.replaceState(null, '', location.pathname + location.search);
      const mm = $('#mobileMenu'); if (mm && !mm.hidden) { mm.hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); }
    }
  });
});
if (location.hash) history.replaceState(null, '', location.pathname + location.search);

const menuBtn = $('#menuBtn'), mobileMenu = $('#mobileMenu');
if (menuBtn && mobileMenu) {
  menuBtn.addEventListener('click', () => {
    const open = mobileMenu.hidden;
    mobileMenu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    AudioFX.sfx.click(330);
  });
}

(function preloader() {
  const p = $('#preloader'); if (!p) return;
  let seen = false;
  try { seen = sessionStorage.getItem('syntax-booted') === '1'; } catch (e) {}
  if (seen || REDUCED) { p.remove(); return; }
  try { sessionStorage.setItem('syntax-booted', '1'); } catch (e) {}
  const dismiss = () => { if (!p.isConnected) return; p.classList.add('done'); setTimeout(() => p.remove(), 700); };
  p.addEventListener('click', dismiss);
  addEventListener('load', () => setTimeout(dismiss, 900));
  setTimeout(dismiss, 3200); /* hard cap */
})();

/* ============================================================
   MINI HERO TERMINAL
   ============================================================ */
(function mini() {
  const form = $('#miniForm'); if (!form) return;
  const input = $('#miniInput'), scene = $('#miniScene');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const raw = input.value.trim(); if (!raw) return;
    const v = raw.toLowerCase();
    scene.classList.remove('is-open', 'is-locked');
    if (v.includes('open')) {
      scene.textContent = 'door: OPEN — rewritten in ink ✓';
      scene.classList.add('is-open');
      AudioFX.sfx.doorClank();
    } else if (v.includes('lock')) {
      scene.textContent = "door: LOCKED. it knows you're here.";
      scene.classList.add('is-locked');
      AudioFX.sfx.deny();
    } else if (v.includes('soap')) {
      scene.textContent = 'soap: [entry sealed]. finish the game first.';
      AudioFX.sfx.whisper();
    } else if (v.includes('fox')) {
      scene.textContent = 'fox: it walks. you watch. it watches back.';
      AudioFX.sfx.whisper();
    } else {
      scene.textContent = '"' + raw + '" in ink... the walls tremble...';
      AudioFX.sfx.tick();
    }
    input.value = '';
  });
  input.addEventListener('keydown', () => AudioFX.sfx.tick());
})();

/* ============================================================
   ROOM-07 — the playable text adventure
   ============================================================ */
(() => {
  const log = $('#gameLog'); if (!log) return;
  const form = $('#gameForm'), input = $('#gameInput');
  const sanityFill = $('#sanityFill'), sanityPct = $('#sanityPct'), statusEl = $('#gameStatus');
  const bigTerm = $('#terminalBig');
  const SAVE_KEY = 'game-v1';

  const freshState = () => ({ door: false, light: false, terminalRead: false, north: false, sanity: 100, batteries: 0 });
  let state = freshState();

  const say = (html, cls = '') => {
    const div = document.createElement('div');
    div.className = cls; div.innerHTML = html;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  };
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const paintSanity = () => {
    const s = clamp(Math.round(state.sanity), 0, 100);
    if (sanityFill) { sanityFill.style.width = s + '%'; sanityFill.classList.toggle('low', s < 35); }
    if (sanityPct) { sanityPct.textContent = s + '%'; sanityPct.classList.toggle('low', s < 35); }
  };
  const paintStatus = () => {
    if (statusEl) statusEl.textContent =
      'door: ' + (state.door ? 'OPEN' : 'LOCKED') +
      ' · light: ' + (state.light ? 'ON' : 'OFF') +
      ' · batteries: ' + state.batteries +
      ' · terminal: ' + (state.terminalRead ? 'read' : 'unread');
  };
  const paintAll = () => { paintSanity(); paintStatus(); };
  const hurt = (n) => {
    state.sanity -= n;
    if (state.sanity < 35 && state.sanity + n >= 35) AudioFX.sfx.heartbeat();
    if (state.sanity <= 0) {
      state.sanity = 0; paintSanity();
      say('Your hands go cold. The ink drinks the light. <b>Something EATS you.</b>', 'bad');
      AudioFX.sfx.eat();
      if (bigTerm) { bigTerm.classList.add('shake', 'overload'); setTimeout(() => bigTerm.classList.remove('shake', 'overload'), 950); }
      setTimeout(() => {
        const keepBatteries = state.batteries;
        state = freshState(); state.batteries = keepBatteries; state.sanity = 50;
        say('You wake up on cold tile. Again. (sanity restored to 50% — the Komplex is patient)', 'sys-msg');
        paintAll();
      }, 900);
      return true;
    }
    return false;
  };
  const flashTerminal = () => {
    const heroCard = $('#heroTerminal');
    [bigTerm, heroCard].forEach(el => { if (!el) return; el.classList.remove('flash-on'); void el.offsetWidth; el.classList.add('flash-on'); setTimeout(() => el.classList.remove('flash-on'), 1150); });
  };

  const save = () => {
    store.set(SAVE_KEY, JSON.stringify(state));
    say('Progress burned into the save file. <i>syntax-save.bin</i> — the Komplex keeps it warm.', 'sys-msg');
  };
  const load = () => {
    try {
      const raw = store.get(SAVE_KEY, null); if (!raw) return false;
      const s = JSON.parse(raw);
      if (typeof s !== 'object' || s === null) return false;
      state = Object.assign(freshState(), s);
      paintAll();
      return true;
    } catch (e) { return false; }
  };
  const reset = () => { try { localStorage.removeItem('syntax-' + SAVE_KEY); } catch (e) {} state = freshState(); paintAll(); };

  /* boot sequence, typed out */
  const bootLines = [
    ['SYNTAX KOMPLEX // ROOM-07 — connection established.', 'sys-msg'],
    ['You wake up in a cold room. Your head throbs. There is a <b>door</b> [locked], a flickering ink <b>terminal</b>, a dim <b>lamp</b>.', ''],
    ['Hint: <b>read terminal</b> — you will rewrite reality in ink from there.', 'ok']
  ];
  const typeLine = (html, cls, done) => {
    const plain = html.replace(/<[^>]*>/g, '');
    const div = document.createElement('div');
    div.className = cls; log.appendChild(div);
    let i = 0;
    const iv = setInterval(() => {
      div.textContent = plain.slice(0, ++i);
      log.scrollTop = log.scrollHeight;
      if (i >= plain.length) { clearInterval(iv); div.innerHTML = html; log.scrollTop = log.scrollHeight; done && done(); }
    }, 9);
  };
  const boot = () => {
    let li = 0;
    const next = () => { if (li < bootLines.length) { const [h, c] = bootLines[li++]; typeLine(h, c, next); } };
    next();
  };

  const has = (t, ...ws) => ws.some(w => t.includes(w));

  const cmd = (raw) => {
    const t = ' ' + raw.toLowerCase().trim() + ' ';
    say('&gt; ' + esc(raw), 'echo');

    if (has(t, 'help', 'commands')) {
      say('Commands: <b>look around</b> · <b>read terminal</b> · <b>turn on light</b> · <b>open door</b> · <b>go north</b> · <b>go left</b> / <b>go right</b> · <b>inventory</b> · <b>take battery</b> · <b>status</b> · <b>save</b> / <b>load</b> / <b>reset</b> · <b>clear</b>', 'sys-msg');
      return;
    }
    if (has(t, 'status', 'sanity', 'health')) {
      say('Sanity: <b>' + Math.round(state.sanity) + '%</b> | Door: ' + (state.door ? 'OPEN' : 'LOCKED') + ' | Light: ' + (state.light ? 'ON' : 'OFF') + ' | Batteries: ' + state.batteries, 'sys-msg');
      return;
    }
    if (has(t, 'inventory', 'inv', 'pockets')) {
      say(state.batteries > 0
        ? 'Pockets: <b>' + state.batteries + '</b> batter' + (state.batteries === 1 ? 'y' : 'ies') + ', one headache, a note that says “TRUST YOUR INTUITION”.'
        : 'Pockets: lint, one headache, a note that says “TRUST YOUR INTUITION”. No batteries yet.', 'sys-msg');
      return;
    }
    if (has(t, 'save')) { save(); return; }
    if (has(t, 'load', 'restore')) { say(load() ? 'Ink remembers. Progress restored.' : 'No save found in the ink.', 'sys-msg'); return; }
    if (has(t, 'reset', 'restart')) { reset(); say('Room-07 reset. The walls pretend nothing happened.', 'sys-msg'); return; }
    if (has(t, 'clear', 'cls')) { log.innerHTML = ''; return; }
    if (has(t, 'look', 'inspect', 'search', 'around', 'examine')) {
      say('Room: damp walls, an old <b>battery</b> on the floor, a <b>wooden box</b> on the shelf, an ink <b>terminal</b> buzzing in the corner. Above the door, written in ink: “TRUST YOUR INTUITION”.');
      if (!state.light) say('Too dark. Try <b>turn on light</b>.', 'warn');
      return;
    }
    if (has(t, 'soap')) { say('soap: <i>[entry sealed]</i> — finish the real game first. I am not proud of what it is.', 'sys-msg'); AudioFX.sfx.whisper(); return; }
    if (has(t, 'fox')) { say('fox: it walks the corridor at 3 a.m. It has your eyes. <i>keep moving.</i>', 'warn'); AudioFX.sfx.whisper(); return; }
    if (has(t, 'lever')) { say('lever: green means go. two of them. pulling both means 100%. I pulled both. the Komplex sang.', 'sys-msg'); return; }
    if (has(t, 'terminal', 'laptop', 'computer', 'read', 'write', 'ink')) {
      state.terminalRead = true;
      say('terminal:<br><code>room-07.definition = "dark, locked, silent"</code><br>Ink cursor dripping. Rewrite one word: try <b>turn on light</b> or <b>open door</b>.', 'ok');
      AudioFX.sfx.ok();
      paintStatus();
      return;
    }
    if (has(t, 'light', 'lamp', 'bright', 'turn on', 'switch on')) {
      if (!state.terminalRead) { say('First <b>read terminal</b>. Reality is written in ink from there.', 'warn'); AudioFX.sfx.deny(); return; }
      state.light = true;
      say('You wash away “dark” → write <b>“bright”</b> in ink. The lamp crackles on. Scratch marks appear on the walls...', 'ok');
      AudioFX.sfx.lightOn();
      flashTerminal();
      paintStatus();
      return;
    }
    if (has(t, 'door', 'open', 'unlock')) {
      if (!state.terminalRead) { say('The door is cold and unresponsive. First <b>read terminal</b>.', 'warn'); AudioFX.sfx.deny(); return; }
      if (!state.light) { say('You cannot find the word in the dark. First <b>turn on light</b>.', 'bad'); AudioFX.sfx.deny(); hurt(5); return; }
      state.door = true;
      say('“locked” → <b>“open”</b>. <i>CLANK.</i> The door swings ajar. Rain sounds drift from the cold corridor...', 'ok');
      AudioFX.sfx.doorClank();
      paintStatus();
      say('Type <b>go north</b> to step into the corridor.', 'sys-msg');
      return;
    }
    if (has(t, 'battery', 'take', 'pick', 'grab')) {
      state.batteries += 1;
      say('You pocket a small <b>battery</b>. The terminal glows a little brighter. (' + state.batteries + ' in your pocket — players collect these for 100%!)', 'ok');
      AudioFX.sfx.ok();
      paintStatus();
      return;
    }
    if (has(t, 'box', 'wooden', 'shelf')) { say('The wooden box is empty except for a note: “the second lever is behind the painting of rain.”', 'sys-msg'); return; }
    if (has(t, 'north', 'corridor', 'go', 'exit', 'escape', 'leave')) {
      if (!state.door) { say('The door is locked. Rewrite reality first.', 'bad'); AudioFX.sfx.deny(); return; }
      if (has(t, 'left', 'fire', 'warm')) {
        say('A small fireplace. Rain hits the window. Sanity restored. <b>+20 sanity.</b> A note in ink: “Syntax loves you. Stay.”', 'ok');
        state.sanity = clamp(state.sanity + 20, 0, 100);
        AudioFX.sfx.fireCrackle();
        say('You finished the mini chapter! Keep an eye out for the full demo.', 'ok');
        AudioFX.sfx.chime();
        paintAll();
        return;
      }
      if (has(t, 'right', 'dark', 'whisper')) {
        say('You walk into the darkness. Something <b>EATS</b> you. You wake up in the room again. (−30 sanity)', 'bad');
        AudioFX.sfx.eat();
        hurt(30);
        if (state.sanity > 0) { state.door = false; state.north = false; }
        paintAll();
        return;
      }
      state.north = true;
      say('Corridor: two ways — <b>left</b>, crackling fire and warmth · <b>right</b>, deep darkness and whispers. Which one? <b>go left</b> / <b>go right</b>', 'warn');
      return;
    }
    if (has(t, 'left', 'fire', 'warm')) {
      if (!state.north) { say('Get to the northern corridor first — <b>go north</b>.', 'warn'); return; }
      say('A small fireplace. Rain hits the window. Sanity restored. <b>+20 sanity.</b> A note in ink: “Syntax loves you. Stay.”', 'ok');
      state.sanity = clamp(state.sanity + 20, 0, 100);
      AudioFX.sfx.fireCrackle();
      say('You finished the mini chapter! Keep an eye out for the full demo.', 'ok');
      AudioFX.sfx.chime();
      paintAll();
      return;
    }
    if (has(t, 'right', 'dark', 'whisper')) {
      if (!state.north) { say('Get to the northern corridor first — <b>go north</b>.', 'warn'); return; }
      say('You walk into the darkness. Something <b>EATS</b> you. You wake up in the room again. (−30 sanity)', 'bad');
      AudioFX.sfx.eat();
      hurt(30);
      if (state.sanity > 0) { state.door = false; state.north = false; }
      paintAll();
      return;
    }
    if (has(t, 'fate', 'destiny')) { say('The terminal considers this. “FATE: [draft — unsaved].” Write smaller words first.', 'ok'); return; }
    if (has(t, 'hello', 'hi', 'hey')) { say('Syntax whispers: “...hello...”', 'sys-msg'); AudioFX.sfx.whisper(); return; }
    if (has(t, 'echo', 'repeat')) { say(esc(raw), 'echo'); return; }
    say('Syntax does not understand: “' + raw.replace(/[<>&"]/g, '') + '”? Type <b>help</b>.', 'sys-msg');
    AudioFX.sfx.deny();
  };

  form.addEventListener('submit', e => { e.preventDefault(); const v = input.value.trim(); if (!v) return; input.value = ''; cmd(v); });
  $$('#hintRow button').forEach(b => b.addEventListener('click', () => { cmd(b.dataset.cmd); input.focus(); }));
  input.addEventListener('keydown', () => AudioFX.sfx.tick());

  const hadSave = load();
  boot();
  if (hadSave) say('A save file surfaced from the ink. <b>Progress restored.</b> (type <b>reset</b> to start over)', 'sys-msg');
  paintAll();
})();
/* ============================================================
   100% CHECKLIST
   ============================================================ */
(function checklist() {
  const boxes = $$('.check input'); if (!boxes.length) return;
  const counter = $('#checkCount'), fill = $('#inkProgressFill'), allBox = $('#allInked');
  const paint = () => {
    const n = boxes.filter(b => b.checked).length;
    if (counter) counter.textContent = n + '/' + boxes.length + ' inked';
    if (fill) fill.style.width = (n / boxes.length * 100) + '%';
    const complete = n === boxes.length;
    if (allBox) allBox.hidden = !complete;
    return complete;
  };
  boxes.forEach(b => {
    b.checked = store.get(b.dataset.k, '0') === '1';
    b.addEventListener('change', () => {
      store.set(b.dataset.k, b.checked ? '1' : '0');
      AudioFX.sfx.stamp();
      const complete = paint();
      if (complete && b.checked) { AudioFX.sfx.chime(); showToast('THE KOMPLEX ACKNOWLEDGES YOU. seven for seven.'); }
    });
  });
  paint();
})();

/* ============================================================
   FAQ (sound on toggle)
   ============================================================ */
$$('details.faq summary').forEach(s => s.addEventListener('click', () => AudioFX.sfx.click(320)));

/* ============================================================
   REDACTED WORD — peek on hold / toggle on click
   ============================================================ */
$$('.redact').forEach(btn => {
  const revealWord = () => { btn.textContent = 'locked'; };
  const hideWord = () => { btn.textContent = '██████'; };
  btn.addEventListener('mousedown', revealWord);
  addEventListener('mouseup', hideWord);
  btn.addEventListener('mouseleave', hideWord);
  btn.addEventListener('focus', revealWord);
  btn.addEventListener('blur', hideWord);
  btn.addEventListener('click', () => { btn.textContent === '██████' ? revealWord() : hideWord(); });
});

/* ============================================================
   LIGHTBOX with prev/next + counter
   ============================================================ */
(function lightbox() {
  const lb = $('#lightbox'); if (!lb) return;
  const img = $('#lightbox img'), cap = $('.cap', lb), count = $('.lb-count', lb);
  const figures = $$('#galleryGrid figure, #motionGrid figure');
  const items = figures.map(f => {
    const c = f.querySelector('canvas'), im = f.querySelector('img');
    const fig = f.querySelector('figcaption');
    return { src: c ? c.dataset.src : (im ? im.src : ''), caption: fig ? fig.textContent : '' };
  });
  let idx = 0, lastFocus = null;
  const render = () => {
    const it = items[idx]; if (!it) return;
    img.src = it.src; img.alt = it.caption || 'evidence photo';
    cap.textContent = it.caption;
    count.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
  };
  const open = (i) => {
    idx = (i + items.length) % items.length;
    lastFocus = document.activeElement;
    render();
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    $('.x', lb).focus();
    AudioFX.sfx.click(500);
  };
  const close = () => {
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  const step = (d) => { idx = (idx + d + items.length) % items.length; render(); AudioFX.sfx.tick(); };

  figures.forEach((f, i) => {
    f.setAttribute('tabindex', '0');
    f.setAttribute('role', 'button');
    f.setAttribute('aria-label', 'Enlarge: ' + ((f.querySelector('figcaption') || {}).textContent || 'photo'));
    f.addEventListener('click', () => open(i));
    f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); } });
  });
  $('.x', lb).addEventListener('click', close);
  $('.lb-prev', lb).addEventListener('click', () => step(-1));
  $('.lb-next', lb).addEventListener('click', () => step(1));
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
  });
  let touchX = null;
  lb.addEventListener('touchstart', e => { touchX = e.changedTouches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
  }, { passive: true });
})();

/* ============================================================
   BANDS — parallax drift
   ============================================================ */
(function bands() {
  if (REDUCED) return;
  const items = $$('.band p'); if (!items.length) return;
  const update = () => {
    for (const p of items) {
      const b = p.closest('.band').getBoundingClientRect();
      const k = (b.top + b.height / 2 - innerHeight / 2) / innerHeight;
      p.style.transform = 'translateY(' + (-k * 40).toFixed(1) + 'px)';
    }
  };
  onScroll(update); addEventListener('resize', update); update();
})();

/* ============================================================
   IMAGE PROTECTION (stills only — gifs keep animating)
   ============================================================ */
$$('.gallery img, .polaroid img, .hero-img').forEach(i => i.setAttribute('draggable', 'false'));
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('img,canvas')) e.preventDefault(); });
document.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('img')) e.preventDefault(); });

$$('.gallery img, .polaroid img, .hero-img').forEach(img => {
  if (/\.gif(\?|#|$)/i.test(img.src)) return;
  const paint = () => {
    if (!img.naturalWidth || !img.isConnected) return;
    const h = Math.round(parseFloat(getComputedStyle(img).height)) || 200;
    const w = Math.max(2, Math.round(img.getBoundingClientRect().width)) || Math.round(h * 16 / 9);
    const cv = document.createElement('canvas');
    cv.width = Math.min(w * 2, 1600); cv.height = Math.max(2, Math.round(cv.width * h / w));
    const c = cv.getContext('2d');
    const s = Math.max(cv.width / img.naturalWidth, cv.height / img.naturalHeight);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    c.drawImage(img, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
    cv.dataset.src = img.src;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', img.alt || 'game screenshot');
    img.replaceWith(cv);
  };
  if (img.complete && img.naturalWidth) paint(); else img.addEventListener('load', paint);
});

/* ============================================================
   VIDEO FACADES → click to load the real iframe
   ============================================================ */
$$('.video-facade').forEach(btn => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.video; if (!id) return;
    const frame = btn.closest('.video-frame');
    const iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
    iframe.title = btn.getAttribute('aria-label') || 'SYNTAX video';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.loading = 'lazy';
    frame.replaceChildren(iframe);
    AudioFX.sfx.doorClank();
    showToast('TAPE ROLLING. eyes on the room.');
  });
});

/* ============================================================
   DOWNLOAD BUTTONS — assembled at runtime + toast flavor
   ============================================================ */
const DLP = [
  'aHR0cHM6Ly93d3cuZHJvcGJveC5jb20vc2NsL2ZpL205aHRpeTZlbjY1dnZ3cnVh',
  'azZybS9TeW50YXhEZW1vLnppcD9ybGtleT03cXAybXplaGtkZW91cGNnaGpqNmUw',
  'NGd4JnN0PWtnbG55MWFhJmRsPTE='
];
const dlUrl = () => { try { return atob(DLP.join('')); } catch (e) { return ''; } };
const DL_LINES = [
  'SyntaxDemo.zip — the Komplex allows you to leave... for now.',
  'SyntaxDemo.zip — handle with ink.',
  'SyntaxDemo.zip — seven batteries recommended.'
];
$$('a.dl').forEach(a => {
  const arm = () => {
    if (!a.getAttribute('href')) {
      const u = dlUrl();
      if (u) { a.setAttribute('href', u); a.setAttribute('download', 'SyntaxDemo.zip'); }
    }
  };
  a.addEventListener('pointerenter', arm);
  a.addEventListener('focusin', arm);
  a.addEventListener('click', e => {
    const u = dlUrl(); if (!u) return;
    e.preventDefault();
    a.setAttribute('href', u); a.setAttribute('download', 'SyntaxDemo.zip');
    AudioFX.sfx.doorClank();
    showToast(DL_LINES[(Math.random() * DL_LINES.length) | 0]);
    location.href = u;
  });
  a.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.click(); } });
  ['copy', 'cut'].forEach(ev => a.addEventListener(ev, e => e.preventDefault()));
  a.addEventListener('dragstart', e => e.preventDefault());
  a.addEventListener('contextmenu', e => e.preventDefault());
});

/* ============================================================
   SOUND / FX TOGGLES
   ============================================================ */
(function toggles() {
  const snd = $('#soundToggle'), fx = $('#fxToggle');
  const paintSnd = () => { if (snd) { snd.textContent = AudioFX.isOn() ? '♪ sound on' : '♪ sound off'; snd.setAttribute('aria-pressed', String(AudioFX.isOn())); } };
  const paintFx  = () => { if (fx)  { fx.textContent  = fxOn ? 'fx: on' : 'fx: off';             fx.setAttribute('aria-pressed', String(fxOn)); } };
  if (snd) snd.addEventListener('click', () => { AudioFX.setSound(!AudioFX.isOn()); paintSnd(); });
  if (fx)  fx.addEventListener('click', () => { fxOn = !fxOn; store.set('fx', fxOn ? '1' : '0'); applyFx(); paintFx(); AudioFX.sfx.click(300); });
  paintSnd(); paintFx();
})();

/* hover/click blips for the interactive chrome */
(function uiSounds() {
  const NOTES = [220, 246.94, 261.63, 293.66, 329.63, 392, 440, 493.88, 523.25, 587.33, 659.25, 783.99];
  const toneFor = (el, salt) => {
    let h = salt >>> 0; const s = el.textContent || '';
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
    return NOTES[h % NOTES.length];
  };
  const wire = (sel, salt, clickFn) => $$(sel).forEach(el => {
    const f = toneFor(el, salt);
    el.addEventListener('mouseenter', () => AudioFX.sfx.hover(f));
    el.addEventListener('click', () => clickFn ? clickFn(f) : AudioFX.sfx.click(f));
  });
  wire('a.stamp-btn, #miniForm button, #gameForm button', 7);
  wire('.nav nav a, #mobileMenu a, footer a', 41);
  wire('.hint-row button', 131);
  wire('.gallery figure', 257, f => AudioFX.sfx.click(f * 2));
  wire('.check label', 521, f => { AudioFX.sfx.click(f); setTimeout(() => AudioFX.sfx.click(f * 1.335), 60); });
})();

/* ============================================================
   KONAMI CODE — the fox walks
   ============================================================ */
(function konami() {
  const seq = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  let i = 0;
  const overlay = $('#konami'); if (!overlay) return;
  addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    if (/INPUT|TEXTAREA/.test(tag)) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    i = (key === seq[i]) ? i + 1 : (key === seq[0] ? 1 : 0);
    if (i === seq.length) {
      i = 0;
      overlay.classList.add('show');
      overlay.setAttribute('aria-hidden', 'false');
      AudioFX.sfx.whisper();
      setTimeout(() => AudioFX.sfx.doorClank(), 600);
      setTimeout(() => { overlay.classList.remove('show'); overlay.setAttribute('aria-hidden', 'true'); }, 4200);
    }
  });
})();
