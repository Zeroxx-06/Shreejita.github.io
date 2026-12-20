(() => {
'use strict';
/* ============================================================
   MAGICAL FAIRY JOURNEY — "THE YEARS THAT MADE YOU"
   A tiny fairy guides visitors through the 18 chapters of the
   timeline. She materializes at the top of the section, greets
   the heading with one graceful circle and a sprinkle of
   sparkles, then leads the visitor chapter by chapter
   (age 01 -> 18), driven by real scroll progress. She pauses
   beside each photograph, flutters her wings and sprinkles
   sparkles, and completes a golden final flight at AGE 18.
   Pure visual overlay: never captures scrolling or clicks.
   ============================================================ */
if (document.documentElement.dataset.fairyJourneyInit === '1') return;
document.documentElement.dataset.fairyJourneyInit = '1';

const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const smooth = t => t * t * (3 - 2 * t);
const easeInOut = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

const WORDS = ['ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE','TEN','ELEVEN','TWELVE','THIRTEEN','FOURTEEN','FIFTEEN','SIXTEEN','SEVENTEEN','EIGHTEEN'];
const PINKS = ['#e280a8', '#ef9ab6', '#c96a92', '#f3b9cd'];
const GOLDS = ['#e0a93f', '#f1cc7a', '#c98f2e', '#f7e3ae'];
const MIXC  = ['#e280a8', '#e0a93f', '#ef9ab6', '#f1cc7a'];
const STEPS = 26;

let section = null, layer = null, fairy = null, msg = null, timelineBox = null;
let anchors = [], keys = [], samples = [];
let docSecTop = 0, secH = 1, secW = 1, mobile = false, measured = false;
let pos = { x: 60, y: 60 }, prevX = 60, prevY = 60, vxs = 0, vys = 0, tilt = 0, mirror = 1;
let bobPhase = Math.random() * 6.283, bobAmp = 4.4;
let target = { x: 60, y: 60 };
let mode = 'boot'; /* boot -> intro -> journey */
let introPlayed = false, introStart = 0, introBurstDone = false;
let finaleActive = false, finaleStart = 0, lastFinale = 0, finaleDone = false;
let finaleCenter = { x: 0, y: 0 }, finaleRx = 58, finaleRy = 34;
let heading = null;
let pausedChapter = -1, lastFX = [], flutterTimer = 0;
let lastSpark = 0, sparkCount = 0, roTimer = 0;
let rafId = 0, lastT = 0, lastWritten = '', retries = 0;

/* ---------- styles ---------- */
const CSS_TEXT = [
'.fairy-journey-layer{position:absolute;inset:0;z-index:2;pointer-events:none;overflow:visible}',
'.fairy{position:absolute;left:0;top:0;width:84px;height:84px;margin:-42px 0 0 -42px;will-change:transform;opacity:1;transition:opacity .5s ease}',
'.fairy-aura{position:absolute;inset:-24%;border-radius:50%;background:radial-gradient(closest-side,rgba(255,216,237,.55),rgba(244,185,204,.22) 50%,rgba(232,202,131,.1) 72%,transparent 80%);animation:fairyAura 3.4s ease-in-out infinite alternate}',
'.fairy-royal .fairy-aura{background:radial-gradient(closest-side,rgba(255,240,200,.65),rgba(246,217,154,.3) 50%,rgba(255,255,255,.12) 72%,transparent 82%);inset:-30%}',
'.fairy-royal .fairy-svg{filter:drop-shadow(0 0 7px rgba(246,217,154,.5))}',
'@keyframes fairyAura{from{opacity:.55;transform:scale(.94)}to{opacity:1;transform:scale(1.06)}}',
'.fairy-svg{position:relative;display:block;width:100%;height:100%;overflow:visible}',
'.fw-near{transform-box:view-box;transform-origin:66px 48px;animation:fwNear .4s ease-in-out infinite alternate}',
'.fw-far{transform-box:view-box;transform-origin:63px 50px;animation:fwFar .4s ease-in-out infinite alternate;animation-delay:.07s}',
'@keyframes fwNear{from{transform:rotate(5deg)}to{transform:rotate(-25deg)}}',
'@keyframes fwFar{from{transform:rotate(3deg)}to{transform:rotate(-16deg)}}',
'.fairy-hover .fw-near,.fairy-hover .fw-far{animation-duration:.62s}',
'.fairy.flutter .fw-near,.fairy.flutter .fw-far{animation-duration:.21s}',
'.fw-vein{fill:none;stroke:rgba(255,255,255,.55);stroke-width:.9;stroke-linecap:round}',
'.fw-tw{transform-box:fill-box;transform-origin:center;animation:fwTw 2.8s ease-in-out infinite}',
'.fw-tw.tw2{animation-delay:.9s}.fw-tw.tw3{animation-delay:1.7s}',
'@keyframes fwTw{0%,100%{opacity:.15;transform:scale(.7)}50%{opacity:.9;transform:scale(1.15)}}',
'.fw-glow{animation:fwGlow 2.2s ease-in-out infinite alternate}',
'@keyframes fwGlow{from{opacity:.5}to{opacity:1}}',
'.fairy-spark{position:absolute;border-radius:50%;transform:translate(-50%,-50%);animation:fairySpark var(--sd,900ms) cubic-bezier(.25,.6,.4,1) forwards}',
'@keyframes fairySpark{0%{opacity:0;transform:translate(-50%,-50%) scale(.45)}12%{opacity:.92}100%{opacity:0;transform:translate(calc(-50% + var(--sx,16px)),calc(-50% + var(--sy,-18px))) scale(1.08)}}',
'.timeline-memory-photo.fairy-photo-glow{box-shadow:0 0 0 3px rgba(224,169,63,.5),0 14px 44px rgba(224,169,63,.32)!important}',
'.timeline-age-label{display:block;font:500 9px \'DM Sans\',sans-serif;letter-spacing:.32em;color:#a56a80;margin-top:6px;text-transform:uppercase;opacity:.9}',
'.fairy-final-message{max-width:880px;margin:30px auto 4px;text-align:center;display:flex;flex-direction:column;gap:10px;opacity:0;transform:translateY(20px);transition:opacity 1.1s ease,transform 1.1s ease}',
'.fairy-final-message .ffm-a{font:500 11px/1 \'DM Sans\',sans-serif;letter-spacing:.44em;color:#9c6078}',
'.fairy-final-message .ffm-b{font:italic 500 clamp(24px,3.6vw,42px)/1.2 \'Playfair Display\',Georgia,serif;color:#7d455b}',
'.fairy-final-message.show{opacity:1;transform:none}',
'.fairy-static .fairy-aura,.fairy-static .fw-near,.fairy-static .fw-far,.fairy-static .fw-tw,.fairy-static .fw-glow{animation:none!important}',
'@media(max-width:650px){.fairy{width:62px;height:62px;margin:-31px 0 0 -31px}}',
'@media(prefers-reduced-motion:reduce){.fairy-aura,.fw-near,.fw-far,.fw-tw,.fw-glow{animation:none!important}.fairy-spark{display:none!important}.fairy-final-message{transition:none}}'
].join('\n');

/* ---------- fairy artwork (detailed SVG, facing right) ---------- */
const FAIRY_SVG = [
'<span class="fairy-aura" aria-hidden="true"></span>',
'<svg class="fairy-svg" viewBox="0 0 140 120" aria-hidden="true" focusable="false">',
'<defs>',
'<linearGradient id="fwgA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".92"/><stop offset=".45" stop-color="#f7c9dc" stop-opacity=".62"/><stop offset="1" stop-color="#bcd2f8" stop-opacity=".42"/></linearGradient>',
'<linearGradient id="fwgB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".8"/><stop offset=".55" stop-color="#e3cdf4" stop-opacity=".5"/><stop offset="1" stop-color="#f8e3b9" stop-opacity=".38"/></linearGradient>',
'<linearGradient id="fdress" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe3ec"/><stop offset=".55" stop-color="#f0b0c8"/><stop offset="1" stop-color="#d67e9e"/></linearGradient>',
'<radialGradient id="fskin" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffeede"/><stop offset="1" stop-color="#f3c9af"/></radialGradient>',
'<radialGradient id="fstar"><stop offset="0" stop-color="#fff8dd"/><stop offset=".5" stop-color="#f6d98c"/><stop offset="1" stop-color="#f6d98c" stop-opacity="0"/></radialGradient>',
'</defs>',
'<g class="fw-far"><path d="M64 44 C 36 34, 18 22, 16 38 C 14 54, 40 52, 66 48 Z" fill="url(#fwgB)" opacity=".5"/><path d="M64 52 C 42 54, 26 64, 32 76 C 38 86, 56 72, 66 58 Z" fill="url(#fwgB)" opacity=".42"/></g>',
'<g class="fw-near"><path d="M66 42 C 40 26, 14 10, 12 30 C 10 50, 42 54, 68 50 Z" fill="url(#fwgA)" opacity=".78"/><path class="fw-vein" d="M66 46 C 46 40, 30 30, 20 24"/><path class="fw-vein" d="M66 48 C 48 46, 32 42, 22 36"/><path d="M66 54 C 44 56, 26 68, 34 80 C 42 90, 58 74, 68 60 Z" fill="url(#fwgA)" opacity=".7"/><path class="fw-vein" d="M66 58 C 52 62, 41 70, 35 78"/><ellipse cx="38" cy="32" rx="7" ry="3.6" fill="#ffffff" opacity=".3" transform="rotate(-18 38 32)"/></g>',
'<g class="fairy-figure">',
'<path d="M63 46 C 57 50, 52.5 56, 54.5 61" stroke="#f3c9af" stroke-width="2.3" fill="none" stroke-linecap="round" opacity=".9"/>',
'<path d="M60 87 C 59 94, 55 100, 49 105" stroke="#f3c9af" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
'<path d="M63.5 88 C 66 96, 72 101, 79 104" stroke="#efbda1" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
'<ellipse cx="48" cy="106.3" rx="3.2" ry="2" fill="#e8ca83" transform="rotate(-22 48 106.3)"/>',
'<ellipse cx="80.5" cy="105" rx="3.2" ry="2" fill="#e8ca83" transform="rotate(22 80.5 105)"/>',
'<path d="M58 40 C 54 46, 55 52, 57 57 C 48 68, 44 80, 47 88 C 56 92.5, 70 92.5, 78 87 C 80 77, 74 66, 66 57 C 68 51, 68 45, 66 40 Z" fill="url(#fdress)"/>',
'<path d="M47 88 C 56 92.5, 70 92.5, 78 87 C 76.5 91.5, 70 94.5, 62.5 94.5 C 55.5 94.5, 50 92, 47 88 Z" fill="#fbe7ef" opacity=".85"/>',
'<path d="M57 57 C 61 59.6, 63 59.6, 66 57" stroke="#c9708f" stroke-width="1" fill="none" opacity=".5"/>',
'<path d="M62.4 39.6 C 64.6 41.4, 66.6 41.4, 68.6 39.6" stroke="#ffffff" stroke-width="1.3" fill="none" opacity=".75"/>',
'<path d="M64.5 44 C 72 42, 80 38, 87.5 33.5" stroke="#f6d0b4" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
'<path d="M87.5 33.5 L 95.5 25.5" stroke="#e8ca83" stroke-width="1.7" stroke-linecap="round"/>',
'<circle cx="97.5" cy="23.5" r="8" fill="url(#fstar)" class="fw-glow"/>',
'<path d="M97.5 19.4 L98.7 22.5 L102 22.8 L99.5 24.9 L100.3 28 L97.5 26.2 L94.7 28 L95.5 24.9 L93 22.8 L96.3 22.5 Z" fill="#ffedbc"/>',
'<circle cx="66" cy="28" r="10" fill="url(#fskin)"/>',
'<path d="M56.2 26.5 C 55.4 17.2, 63.5 11.6, 70.4 14.9 C 76.6 17.9, 78 25.8, 74.6 31.6 C 73.2 28, 70.4 25.6, 66.8 25 C 62.6 24.4, 58.8 24.9, 56.2 26.5 Z" fill="#5b3a44"/>',
'<circle cx="55.6" cy="15.2" r="4.2" fill="#6b4450"/>',
'<path d="M57.6 14.6 C 60 13, 62.8 13.2, 64.8 14.8" stroke="#8a5a67" stroke-width="1.1" fill="none" opacity=".8"/>',
'<circle cx="52.6" cy="12.4" r="2.4" fill="url(#fstar)" class="fw-glow"/>',
'<ellipse cx="69.6" cy="27.4" rx="1.5" ry="1.9" fill="#4a2f38"/>',
'<circle cx="70.1" cy="26.8" r=".5" fill="#ffffff"/>',
'<path d="M72.6 30.4 C 71.8 31.4, 70.5 31.4, 69.9 30.8" stroke="#a9556e" stroke-width="1" fill="none" stroke-linecap="round"/>',
'<ellipse cx="67" cy="30.6" rx="2" ry="1.2" fill="#f2a3b4" opacity=".38"/>',
'</g>',
'<circle class="fw-tw tw1" cx="30" cy="16" r="1.6" fill="#ffe9f3"/>',
'<circle class="fw-tw tw2" cx="110" cy="54" r="1.4" fill="#fdeec9"/>',
'<circle class="fw-tw tw3" cx="24" cy="68" r="1.2" fill="#dceafc"/>',
'</svg>'
].join('');

/* ---------- helpers ---------- */
function injectStyles() {
  if (document.getElementById('fairyJourneyStyles')) return;
  const style = document.createElement('style');
  style.id = 'fairyJourneyStyles';
  style.textContent = CSS_TEXT;
  document.head.appendChild(style);
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
}

function buildSamples() {
  const n = anchors.length;
  samples = [];
  if (!n) return;
  const P = [{ x: anchors[0].x, y: anchors[0].y - 260 }];
  anchors.forEach(a => P.push({ x: a.x, y: a.y }));
  P.push({ x: anchors[n - 1].x, y: anchors[n - 1].y + 240 });
  for (let i = 0; i < n - 1; i++) {
    const p0 = P[i], p1 = P[i + 1], p2 = P[i + 2], p3 = P[i + 3] || p2;
    for (let s = 0; s < STEPS; s++) samples.push(catmull(p0, p1, p2, p3, s / STEPS));
  }
  samples.push({ x: anchors[n - 1].x, y: anchors[n - 1].y });
}

function journeyTarget(scrollY) {
  const n = anchors.length;
  if (!n) return { x: 60, y: 60 };
  if (scrollY <= keys[0]) return anchors[0];
  if (scrollY >= keys[n - 1]) return anchors[n - 1];
  let seg = 0;
  while (seg < n - 2 && scrollY >= keys[seg + 1]) seg++;
  const span = (keys[seg + 1] - keys[seg]) || 1;
  let t = clamp((scrollY - keys[seg]) / span, 0, 1);
  t = smooth(t);
  const idx = seg * STEPS + t * STEPS;
  const i0 = Math.min(samples.length - 1, Math.floor(idx));
  const i1 = Math.min(samples.length - 1, i0 + 1);
  const f = idx - Math.floor(idx);
  const a = samples[i0], b = samples[i1];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

function spawnSpark(x, y, color, size, dur, dx, dy) {
  if (!layer || sparkCount > (mobile ? 26 : 46)) return;
  const s = document.createElement('i');
  s.className = 'fairy-spark';
  s.style.left = x.toFixed(1) + 'px';
  s.style.top = y.toFixed(1) + 'px';
  s.style.width = s.style.height = size.toFixed(1) + 'px';
  s.style.background = 'radial-gradient(circle,#fff 0%,' + color + ' 52%,transparent 74%)';
  s.style.setProperty('--sx', dx.toFixed(1) + 'px');
  s.style.setProperty('--sy', dy.toFixed(1) + 'px');
  s.style.setProperty('--sd', dur.toFixed(0) + 'ms');
  layer.appendChild(s);
  sparkCount++;
  window.setTimeout(() => {
    if (s.parentNode) s.parentNode.removeChild(s);
    sparkCount = Math.max(0, sparkCount - 1);
  }, dur + 120);
}

function burst(cx, cy, colors, count, rx, ry) {
  for (let k = 0; k < count; k++) {
    const ang = (k / count) * Math.PI * 2 + Math.random() * 0.5;
    const r = 0.55 + Math.random() * 0.6;
    spawnSpark(cx + Math.cos(ang) * rx * r, cy + Math.sin(ang) * ry * r,
      colors[k % colors.length], 4.5 + Math.random() * 4,
      950 + Math.random() * 550,
      Math.cos(ang) * (14 + Math.random() * 22),
      Math.sin(ang) * (10 + Math.random() * 20) - 8);
  }
}

function flutter() {
  if (!fairy) return;
  clearTimeout(flutterTimer);
  fairy.classList.add('flutter');
  flutterTimer = window.setTimeout(() => fairy.classList.remove('flutter'), 950);
}

function chapterArrival(i) {
  if (!section) return;
  measure();
  const items = section.querySelectorAll('.timeline-item');
  const item = items[i];
  if (!item) return;
  const photo = item.querySelector('.timeline-memory-photo');
  const sRect = section.getBoundingClientRect();
  let cx, cy, rx, ry;
  if (photo) {
    const pr = photo.getBoundingClientRect();
    cx = pr.left + pr.width * 0.5 - sRect.left;
    cy = pr.top + pr.height * 0.5 - sRect.top;
    rx = pr.width * 0.5 + 18;
    ry = pr.height * 0.5 + 12;
    photo.classList.add('fairy-photo-glow');
    clearTimeout(photo._fairyGlowTimer);
    photo._fairyGlowTimer = window.setTimeout(() => photo.classList.remove('fairy-photo-glow'), 1750);
  } else {
    const r = item.getBoundingClientRect();
    cx = r.left + r.width * 0.5 - sRect.left;
    cy = r.top - sRect.top + 54;
    rx = r.width * 0.32;
    ry = 40;
  }
  burst(cx, cy, i === items.length - 1 ? GOLDS : PINKS, mobile ? 7 : 11, Math.max(30, rx), Math.max(26, ry));
}

function endHover() {
  if (pausedChapter < 0) return;
  pausedChapter = -1;
  if (fairy) fairy.classList.remove('fairy-hover');
  for (let k = 0; k < 3; k++) {
    spawnSpark(pos.x + (Math.random() - 0.5) * 18, pos.y + (Math.random() - 0.5) * 14,
      PINKS[k % PINKS.length], 3.5 + Math.random() * 2, 700 + Math.random() * 300,
      (Math.random() - 0.5) * 10, -8 - Math.random() * 10);
  }
}

/* ---------- geometry ---------- */
function measure() {
  if (!section || !layer) return;
  const items = section.querySelectorAll('.timeline-item');
  if (!items.length) { measured = false; return; }
  const sRect = section.getBoundingClientRect();
  const sy = window.scrollY || 0, sx = window.scrollX || 0;
  const vh = window.innerHeight || 1;
  docSecTop = sRect.top + sy;
  secW = Math.max(1, sRect.width);
  secH = Math.max(1, sRect.height);
  mobile = window.matchMedia ? window.matchMedia('(max-width:650px)').matches : window.innerWidth < 650;
  const off = mobile ? 20 : 34;
  anchors = []; keys = [];
  items.forEach((item, i) => {
    const photo = item.querySelector('.timeline-memory-photo');
    const r = item.getBoundingClientRect();
    let x, y;
    if (photo) {
      const pr = photo.getBoundingClientRect();
      y = pr.top + sy + pr.height * 0.38;
      x = (i % 2 === 0) ? (pr.right + sx - sRect.left + off) : (pr.left + sx - sRect.left - off);
    } else {
      y = r.top + sy + 62;
      x = (i % 2 === 0) ? (r.right + sx - sRect.left + off) : (r.left + sx - sRect.left - off);
    }
    x = clamp(x, 24, secW - 24);
    const yLocal = y - docSecTop;
    anchors.push({ x: x, y: yLocal });
    keys.push(docSecTop + yLocal - vh * 0.55);
  });
  for (let i = 1; i < keys.length; i++) if (keys[i] < keys[i - 1] + 70) keys[i] = keys[i - 1] + 70;
  buildSamples();
  const title = section.querySelector('.section-heading .section-title');
  if (title) {
    const tr = title.getBoundingClientRect();
    heading = {
      x: tr.left + sx - sRect.left + tr.width * 0.5,
      y: tr.top + sy - docSecTop + tr.height * 0.5,
      rx: Math.min(tr.width * 0.5 + 44, secW * 0.42),
      ry: tr.height * 0.5 + 24
    };
  }
  const last = anchors[anchors.length - 1];
  finaleCenter = { x: clamp(last.x - 4, 60, secW - 60), y: last.y - 46 };
  finaleRx = mobile ? 44 : 58;
  finaleRy = mobile ? 26 : 34;
  finaleRx = Math.min(finaleRx, secW - finaleCenter.x - 14, finaleCenter.x - 14);
  if (!measured) {
    const t = journeyTarget(sy);
    pos.x = prevX = t.x; pos.y = prevY = t.y;
  }
  measured = true;
}

/* ---------- intro flight ---------- */
function introTarget(now) {
  const t = (now - introStart) / 1000;
  const h = heading || { x: secW * 0.5, y: 150, rx: secW * 0.3, ry: 60 };
  const start = { x: secW * 0.74, y: 64 };
  const c0 = { x: clamp(h.x + h.rx, 60, secW - 40), y: h.y };
  if (t < 0.55) {
    const p = smooth(clamp(t / 0.55, 0, 1));
    return { x: start.x + (c0.x - start.x) * p * 0.35, y: start.y + (c0.y - start.y) * p * 0.5, op: p, s: 0.45 + 0.55 * p, done: false };
  }
  if (t < 1.4) {
    const p = smooth((t - 0.55) / 0.85);
    return { x: start.x + (c0.x - start.x) * p, y: start.y + (c0.y - start.y) * p + Math.sin(t * 5) * 2, op: 1, s: 1, done: false };
  }
  if (t < 2.8) {
    const th = (t - 1.4) / 1.4 * Math.PI * 2;
    return { x: h.x + Math.cos(th) * h.rx, y: h.y + Math.sin(th) * h.ry * 0.8, op: 1, s: 1, done: false };
  }
  if (t < 3.95) {
    const p = easeInOut(clamp((t - 2.8) / 1.15, 0, 1));
    const a = c0, b = anchors[0] || { x: secW * 0.3, y: 400 };
    const mx = (a.x + b.x) / 2 + 40, my = (a.y + b.y) / 2;
    const q = 1 - p;
    return { x: q * q * a.x + 2 * q * p * mx + p * p * b.x, y: q * q * a.y + 2 * q * p * my + p * p * b.y, op: 1, s: 1, done: false };
  }
  return { done: true };
}

/* ---------- render ---------- */
function applyTransform(now, scale) {
  const bob = Math.sin(now * 0.00215 + bobPhase) * bobAmp;
  const str = 'translate3d(' + pos.x.toFixed(1) + 'px,' + (pos.y + bob).toFixed(1) + 'px,0) rotate(' + ((mirror < 0 ? -1 : 1) * tilt).toFixed(1) + 'deg)' +
    (scale !== 1 ? ' scale(' + scale.toFixed(3) + ')' : '') + (mirror < 0 ? ' scaleX(-1)' : '');
  if (str !== lastWritten) { fairy.style.transform = str; lastWritten = str; }
}

function frame(now) {
  rafId = requestAnimationFrame(frame);
  if (!measured || !fairy) return;
  const dt = Math.min(50, now - (lastT || now));
  lastT = now;
  if (document.hidden) return;
  const pausedBody = document.body.classList.contains('motion-paused');
  const scrollY = window.scrollY || 0;
  const vh = window.innerHeight || 1;
  const visible = scrollY > docSecTop - vh * 1.4 && scrollY < docSecTop + secH + vh * 0.6;

  if (mode === 'boot' && !introPlayed && !pausedBody && visible && scrollY < (keys[0] || 0) + vh * 0.5) {
    introPlayed = true; mode = 'intro'; introStart = now; introBurstDone = false;
    pos.x = prevX = secW * 0.74; pos.y = prevY = 64;
    fairy.style.opacity = '0';
  }

  if (pausedBody) { applyTransform(now, 1); return; }

  if (!visible) {
    const t = journeyTarget(scrollY);
    pos.x = t.x; pos.y = t.y;
    vxs = vys = 0; tilt *= 0.9;
    applyTransform(now, 1);
    return;
  }

  let scale = 1;
  if (mode === 'intro') {
    const r = introTarget(now);
    if (scrollY > (keys[1] || keys[0]) + vh) { mode = 'journey'; fairy.style.opacity = ''; }
    else if (r.done) {
      mode = 'journey';
      fairy.style.opacity = '';
      if (!introBurstDone && heading) {
        introBurstDone = true;
        burst(heading.x, heading.y, MIXC, mobile ? 9 : 14, heading.rx * 0.8, heading.ry * 0.9);
      }
    } else {
      target.x = r.x; target.y = r.y;
      fairy.style.opacity = String(r.op);
      scale = r.s;
      if (!introBurstDone && (now - introStart) > 2820) {
        introBurstDone = true;
        burst(heading.x, heading.y, MIXC, mobile ? 9 : 14, heading.rx * 0.8, heading.ry * 0.9);
      }
    }
  }

  if (mode === 'journey') {
    const last = anchors.length - 1;
    if (!finaleActive && now - lastFinale > 6000 && scrollY >= keys[last] - 70 &&
        Math.hypot(pos.x - anchors[last].x, pos.y - anchors[last].y) < 74) {
      finaleActive = true; finaleStart = now; lastFinale = now;
      if (!fairy.classList.contains('fairy-royal')) fairy.classList.add('fairy-royal');
    }
    if (finaleActive) {
      const t = (now - finaleStart) / 1000, D = 2.1;
      if (t >= D) {
        finaleActive = false; finaleDone = true; endHover();
        if (msg && !msg.classList.contains('show')) msg.classList.add('show');
      } else {
        const th = easeInOut(clamp(t / D, 0, 1)) * Math.PI * 2;
        target.x = finaleCenter.x + Math.cos(th) * finaleRx;
        target.y = finaleCenter.y + Math.sin(th) * finaleRy;
        if (now - lastSpark > 46) {
          lastSpark = now;
          spawnSpark(target.x + Math.cos(th) * finaleRx * (0.2 + Math.random() * 0.5),
            target.y + Math.sin(th) * finaleRy * (0.2 + Math.random() * 0.5),
            GOLDS[(Math.random() * GOLDS.length) | 0], 4.5 + Math.random() * 4,
            900 + Math.random() * 500, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 20 - 6);
        }
      }
    } else {
      target = journeyTarget(scrollY);
    }

    /* chapter hover + arrival effects */
    if (!finaleActive) {
      let hover = -1;
      for (let i = 0; i < keys.length; i++) { if (Math.abs(scrollY - keys[i]) < 95) { hover = i; break; } }
      if (hover >= 0) {
        const a = anchors[hover];
        const d = Math.hypot(pos.x - a.x, pos.y - a.y);
        if (d < 62) {
          if (pausedChapter !== hover) {
            pausedChapter = hover;
            fairy.classList.add('fairy-hover');
            flutter();
            if (now - (lastFX[hover] || 0) > 5200) { lastFX[hover] = now; chapterArrival(hover); }
          }
        } else if (pausedChapter === hover && d > 120) endHover();
      } else if (pausedChapter >= 0) endHover();
    }
  }

  /* glide toward target */
  const tau = mode === 'intro' ? 110 : 175;
  const k = 1 - Math.exp(-dt / tau);
  pos.x += (target.x - pos.x) * k;
  pos.y += (target.y - pos.y) * k;

  /* velocity, tilt, mirror, bob */
  const vxInst = (pos.x - prevX) / (dt || 16) * 1000;
  const vyInst = (pos.y - prevY) / (dt || 16) * 1000;
  vxs += (vxInst - vxs) * 0.14;
  vys += (vyInst - vys) * 0.14;
  prevX = pos.x; prevY = pos.y;
  tilt += (clamp(vxs * 0.028, -14, 14) - tilt) * 0.12;
  if (vxs > 30) mirror = 1; else if (vxs < -30) mirror = -1;
  const bobTarget = (pausedChapter >= 0 ? 2.6 : 4.4) * (mobile ? 0.8 : 1);
  bobAmp += (bobTarget - bobAmp) * 0.05;

  /* fading sparkle trail */
  const sp = Math.hypot(pos.x - prevX, pos.y - prevY) / (dt || 16) * 1000;
  if (sp > 115 && now - lastSpark > (mobile ? 120 : 72)) {
    lastSpark = now;
    spawnSpark(pos.x, pos.y,
      finaleDone ? GOLDS[(Math.random() * GOLDS.length) | 0] : MIXC[(Math.random() * MIXC.length) | 0],
      4.5 + Math.random() * 3.5, 780 + Math.random() * 420,
      -vxs * 0.02 + (Math.random() - 0.5) * 14, -vys * 0.02 - 6 - Math.random() * 12);
  }

  applyTransform(now, scale);
}

/* ---------- setup ---------- */
function ensureLayer() {
  if (!section || document.getElementById('fairyJourneyLayer')) return;
  layer = document.createElement('div');
  layer.id = 'fairyJourneyLayer';
  layer.className = 'fairy-journey-layer';
  layer.setAttribute('aria-hidden', 'true');
  fairy = document.createElement('div');
  fairy.className = 'fairy';
  fairy.id = 'timelineFairy';
  fairy.innerHTML = FAIRY_SVG;
  layer.appendChild(fairy);
  section.appendChild(layer);
  const end = section.querySelector('.timeline-end');
  if (end) {
    msg = document.createElement('div');
    msg.className = 'fairy-final-message';
    msg.id = 'fairyFinalMessage';
    msg.innerHTML = '<span class="ffm-a">AND HERE YOU ARE...</span><span class="ffm-b">18 YEARS OF BECOMING YOU.</span>';
    end.parentNode.insertBefore(msg, end);
  }
}

function labelChapters() {
  if (!section) return;
  const ages = section.querySelectorAll('.timeline-item .timeline-age');
  ages.forEach((el, i) => {
    if (i < WORDS.length && !el.querySelector('.timeline-age-label')) {
      const s = document.createElement('span');
      s.className = 'timeline-age-label';
      s.textContent = 'AGE ' + WORDS[i];
      el.appendChild(s);
    }
  });
}

function staticFallback() {
  if (!fairy) return;
  fairy.classList.add('fairy-static');
  const sRect = section.getBoundingClientRect();
  let x, y;
  if (heading) {
    x = clamp(heading.x + heading.rx - 40, 30, secW - 70);
    y = heading.y;
  } else { x = secW * 0.3; y = 150; }
  pos.x = prevX = x; pos.y = prevY = y;
  applyTransform(performance.now(), 1);
  if (msg) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(entry => { if (entry.isIntersecting) { msg.classList.add('show'); io.disconnect(); } });
      }, { threshold: 0.4 });
      io.observe(msg);
    } else msg.classList.add('show');
  }
}

function onResize() {
  clearTimeout(roTimer);
  roTimer = window.setTimeout(measure, 180);
}

function init() {
  section = document.querySelector('.timeline-section');
  if (!section) return;
  injectStyles();
  timelineBox = document.getElementById('timeline');
  const items = section.querySelectorAll('.timeline-item');
  if (!items.length) {
    if (retries < 6) { retries++; window.setTimeout(init, 500); }
    return;
  }
  ensureLayer();
  labelChapters();
  measure();
  if (reduceMotion) { staticFallback(); return; }
  if ('ResizeObserver' in window && timelineBox) {
    try { new ResizeObserver(onResize).observe(timelineBox); } catch (e) { /* ignore */ }
  }
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('load', () => window.setTimeout(measure, 60), { once: true });
  [900, 2600, 6000].forEach(ms => window.setTimeout(measure, ms));
  lastT = 0;
  rafId = requestAnimationFrame(frame);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
})();
