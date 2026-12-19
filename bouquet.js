/* ============================================================
   FOREVER BLOOM — cinematic birthday bouquet
   A fully procedural flower bouquet (SVG geometry + Canvas FX).
   Nothing here uses images, videos or external assets.

   Integration: self-initialises inside the hero .hero-art stage,
   exactly where the old hero flowers used to be, and never
   touches the rest of the birthday website.
   ============================================================ */
(() => {
  'use strict';

  const scene = document.querySelector('.hero');
  if (!scene || scene.dataset.fbbInit) return;
  scene.dataset.fbbInit = '1';

  const stage = document.getElementById('fbbStage');
  const host = document.getElementById('fbbSvgHost');
  const canvasBack = document.getElementById('fbbCanvasBack');
  const canvasFront = document.getElementById('fbbCanvasFront');
  const lightEl = document.getElementById('fbbLight');
  const zoomEl = scene.querySelector('.fbb-zoom');
  const hintBtn = document.getElementById('fbbBloomButton');
  if (!stage || !host || !canvasBack || !canvasFront) return;

  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const canAnimate = typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';
  const finePointer = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);

  /* ---------- deterministic randomness (art-directed) ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rnd = mulberry32(20261218);
  const rr = (a, b) => a + (b - a) * rnd();
  const f1 = n => Math.round(n * 10) / 10;

  /* ============================================================
     1. SVG BUILDERS — every flower is generated from geometry
     ============================================================ */

  function defs() {
    return `<defs>
    <linearGradient id="fbbLilyA" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff1f5"/><stop offset=".38" stop-color="#f6b9cd"/>
      <stop offset=".72" stop-color="#e083a8"/><stop offset="1" stop-color="#a81e55"/>
    </linearGradient>
    <linearGradient id="fbbLilyB" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffeef1"/><stop offset=".40" stop-color="#f2a7c0"/>
      <stop offset=".74" stop-color="#d8739d"/><stop offset="1" stop-color="#9c1a4e"/>
    </linearGradient>
    <linearGradient id="fbbLilyC" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff5f6"/><stop offset=".36" stop-color="#f9c4d4"/>
      <stop offset=".70" stop-color="#e58cab"/><stop offset="1" stop-color="#b02459"/>
    </linearGradient>
    <linearGradient id="fbbLeafG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3f8a5c"/><stop offset=".55" stop-color="#2b6e46"/>
      <stop offset="1" stop-color="#17432c"/>
    </linearGradient>
    <radialGradient id="fbbRoseSheen" cx=".36" cy=".30" r=".95">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".22"/>
      <stop offset=".45" stop-color="#ffffff" stop-opacity=".03"/>
      <stop offset="1" stop-color="#3c0a23" stop-opacity=".38"/>
    </radialGradient>
    <radialGradient id="fbbFlowerShadow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#5e1030" stop-opacity=".42"/>
      <stop offset="1" stop-color="#5e1030" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="fbbGlowPink" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ff9dbb" stop-opacity=".30"/>
      <stop offset="1" stop-color="#ff9dbb" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="fbbGlowGold" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#eacb79" stop-opacity=".16"/>
      <stop offset="1" stop-color="#eacb79" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fbbCupG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d795ac"/><stop offset=".55" stop-color="#b97793"/><stop offset="1" stop-color="#8d5270"/>
    </linearGradient>
    <linearGradient id="fbbMidG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b96f8d"/><stop offset=".6" stop-color="#96587a"/><stop offset="1" stop-color="#744159"/>
    </linearGradient>
    <linearGradient id="fbbWingG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e5a7bc"/><stop offset=".5" stop-color="#cd8ba6"/><stop offset="1" stop-color="#96587a"/>
    </linearGradient>
    <linearGradient id="fbbWingG2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#df9db4"/><stop offset=".5" stop-color="#c47e9a"/><stop offset="1" stop-color="#8d5270"/>
    </linearGradient>
    <linearGradient id="fbbInnerG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e2a8bd"/><stop offset=".55" stop-color="#c47e9a"/><stop offset="1" stop-color="#8f5070"/>
    </linearGradient>
    <linearGradient id="fbbBandG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e0a5ba"/><stop offset="1" stop-color="#8d5270"/>
    </linearGradient>
    <linearGradient id="fbbBottomG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#cd8ba6"/><stop offset="1" stop-color="#87506b"/>
    </linearGradient>
    <linearGradient id="fbbBowG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f1eaee"/><stop offset="1" stop-color="#d8cfd6"/>
    </linearGradient>
    <linearGradient id="fbbTailG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f7f2f4"/><stop offset=".6" stop-color="#e7dfe4"/><stop offset="1" stop-color="#d3c9d1"/>
    </linearGradient>
    </defs>`;
  }

  function backdrop() {
    let stars = '';
    for (let i = 0; i < 30; i++) {
      const x = f1(rr(40, 760)), y = f1(rr(30, 560));
      const r = f1(rr(.7, 1.7));
      const o = f1(rr(.06, .22));
      stars += `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" opacity="${o}"/>`;
    }
    return `<g aria-hidden="true">
      <ellipse cx="400" cy="330" rx="310" ry="260" fill="url(#fbbGlowPink)"/>
      <ellipse cx="240" cy="540" rx="190" ry="170" fill="url(#fbbGlowGold)"/>
      <ellipse cx="570" cy="250" rx="170" ry="160" fill="url(#fbbGlowGold)"/>
      ${stars}</g>`;
  }

  /* leaf: base at (cx,cy), tip reaches len in direction ang (deg) */
  function leaf(cx, cy, len, ang, opts) {
    const o = opts || {};
    const w = len * rr(.30, .36);
    const bend = rr(-.14, .14) * len;
    const d = `M0,0 C ${f1(-w)},${f1(-len * .30)} ${f1(-w * 1.08 + bend * .4)},${f1(-len * .66)} ${f1(bend * .5 - w * .12)},${f1(-len * .9)} C ${f1(bend * .5 - w * .04)},${f1(-len * 1.02)} ${f1(bend * .5 + w * .18)},${f1(-len * 1.0)} ${f1(bend + w * .14)},${f1(-len * .88)} C ${f1(w * 1.04 + bend * .4)},${f1(-len * .6)} ${f1(w * .9)},${f1(-len * .26)} 0,0 Z`;
    const vein = `M0,-6 C ${f1(bend * .2)},${f1(-len * .32)} ${f1(bend * .45)},${f1(-len * .58)} ${f1(bend * .5)},${f1(-len * .88)}`;
    const v1 = `M0,${f1(-len * .26)} Q ${f1(-w * .42)},${f1(-len * .38)} ${f1(-w * .6)},${f1(-len * .5)}`;
    const v2 = `M0,${f1(-len * .46)} Q ${f1(w * .4)},${f1(-len * .58)} ${f1(w * .58)},${f1(-len * .72)}`;
    return `<g transform="translate(${f1(cx)} ${f1(cy)}) rotate(${f1(ang)})">` +
      `<g class="fbb-leaf-sway">` +
      `<path d="${d}" fill="url(#fbbLeafG)" stroke="#12402a" stroke-opacity=".55" stroke-width="1.4"/>` +
      `<path d="${d}" fill="none" stroke="#0e301f" stroke-opacity=".35" stroke-width="2.4" transform="translate(1.6 1)"/>` +
      `<path d="${vein}" fill="none" stroke="#9fd8ae" stroke-opacity="${o.vein || .5}" stroke-width="1.6"/>` +
      `<path d="${v1}" fill="none" stroke="#9fd8ae" stroke-opacity=".28" stroke-width="1"/>` +
      `<path d="${v2}" fill="none" stroke="#9fd8ae" stroke-opacity=".28" stroke-width="1"/>` +
      `</g></g>`;
  }

  /* rose: layered rings of individually shaped petals + curled center */
  function rose(cx, cy, R, rot, ringDelay) {
    const rings = [
      { n: 3, r: .32, c: '#5a1836' },
      { n: 4, r: .50, c: '#72264a' },
      { n: 4, r: .68, c: '#8a3257' },
      { n: 5, r: .84, c: '#9f4468' },
      { n: 6, r: 1.0, c: '#b5567c' }
    ];
    let out = `<g transform="translate(${cx} ${cy}) rotate(${rot})"><g class="fbb-rose">`;
    out += `<ellipse cx="0" cy="${f1(R * .06)}" rx="${f1(R * .8)}" ry="${f1(R * .34)}" fill="url(#fbbFlowerShadow)"/>`;
    out += `<g class="fbb-rfade"><circle cx="0" cy="0" r="${f1(R * .40)}" fill="#4e1630"/></g>`;
    rings.forEach((ring, k) => {
      const rl = R * ring.r, rw = rl * 1.02;
      let petals = '';
      for (let i = 0; i < ring.n; i++) {
        const a = (360 / ring.n) * i + rr(-9, 9) + k * 24;
        const wob = rr(.92, 1.06);
        const d = `M0,0 C ${f1(-rw * .40)},${f1(-rl * .30)} ${f1(-rw * .52 * wob)},${f1(-rl * .74)} ${f1(-rw * .30)},${f1(-rl * .93)} C ${f1(-rw * .13)},${f1(-rl * 1.05)} ${f1(rw * .14)},${f1(-rl * 1.04)} ${f1(rw * .30)},${f1(-rl * .90)} C ${f1(rw * .48 * wob)},${f1(-rl * .72)} ${f1(rw * .44)},${f1(-rl * .30)} 0,0 Z`;
        const stroke = k === rings.length - 1 ? 'stroke="#e8a0b8" stroke-opacity=".55" stroke-width="1.5"' : 'stroke="#43102a" stroke-opacity=".4" stroke-width="1.2"';
        petals += `<g transform="rotate(${f1(a)})"><path d="${d}" fill="${ring.c}" ${stroke}/></g>`;
      }
      out += `<g class="fbb-rr" data-delay="${ringDelay + k * 105}">${petals}</g>`;
    });
    out += `<g class="fbb-rcenter" data-delay="${ringDelay + 540}">` +
      `<path d="M-4,3 C -10,-4 1,-13 7,-6 C 11,-1 5,6 -1,4" fill="none" stroke="#521631" stroke-width="2.4" stroke-linecap="round"/>` +
      `<circle cx="1" cy="-1" r="2.8" fill="#3e1127"/>` +
      `<circle cx="${f1(-R * .1)}" cy="${f1(-R * .12)}" r="${f1(R * .95)}" fill="url(#fbbRoseSheen)"/>` +
      `</g></g></g>`;
    return out;
  }

  /* lily: six recurved tepals, veins, spots, stamens, pistil */
  function lily(cx, cy, R, rot, tone, petalDelay) {
    const L = R, W = R * .58;
    const grad = tone === 0 ? 'fbbLilyA' : tone === 1 ? 'fbbLilyB' : 'fbbLilyC';
    const petalPath = `M0,-4 C ${f1(-W * .50)},${f1(-L * .22)} ${f1(-W * .66)},${f1(-L * .52)} ${f1(-W * .40)},${f1(-L * .80)} C ${f1(-W * .26)},${f1(-L * .94)} ${f1(-W * .10)},${f1(-L * 1.0)} ${f1(W * .04)},${f1(-L * .97)} C ${f1(W * .22)},${f1(-L * .90)} ${f1(W * .40)},${f1(-L * .62)} ${f1(W * .46)},${f1(-L * .36)} C ${f1(W * .50)},${f1(-L * .16)} ${f1(W * .28)},${f1(-L * .04)} 0,-4 Z`;
    let petals = '';
    for (let i = 0; i < 6; i++) {
      const a = 60 * i + rr(-6, 6);
      let spots = '';
      const nSpots = 5 + Math.floor(rnd() * 4);
      for (let s = 0; s < nSpots; s++) {
        const sx = rr(-W * .26, W * .26), sy = -L * rr(.34, .72);
        spots += `<ellipse cx="${f1(sx)}" cy="${f1(sy)}" rx="${f1(rr(1.8, 3.2))}" ry="${f1(rr(1.1, 2.2))}" fill="#8e183f" opacity="${f1(rr(.24, .46))}" transform="rotate(${f1(rr(-24, 24))} ${f1(sx)} ${f1(sy)})"/>`;
      }
      const mainVein = `M0,-10 C ${f1(-W * .07)},${f1(-L * .34)} ${f1(W * .06)},${f1(-L * .62)} 0,${f1(-L * .87)}`;
      const vL = `M0,${f1(-L * .30)} C ${f1(-W * .18)},${f1(-L * .38)} ${f1(-W * .3)},${f1(-L * .5)} ${f1(-W * .34)},${f1(-L * .62)}`;
      const vR = `M0,${f1(-L * .46)} C ${f1(W * .16)},${f1(-L * .54)} ${f1(W * .28)},${f1(-L * .64)} ${f1(W * .32)},${f1(-L * .74)}`;
      petals += `<g transform="rotate(${f1(a)})">` +
        `<g class="fbb-lp" data-delay="${petalDelay + i * 75}">` +
        `<path d="${petalPath}" fill="url(#${grad})" stroke="#8c123f" stroke-opacity=".28" stroke-width="1"/>` +
        `<path d="${petalPath}" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="1.6" transform="translate(-2 -1)"/>` +
        `<path d="${petalPath}" fill="none" stroke="#7a1440" stroke-opacity=".22" stroke-width="2.6" transform="translate(2.4 .6)"/>` +
        `<path d="${mainVein}" fill="none" stroke="#c4547f" stroke-opacity=".5" stroke-width="1.4"/>` +
        `<path d="${vL}" fill="none" stroke="#c4547f" stroke-opacity=".3" stroke-width="1"/>` +
        `<path d="${vR}" fill="none" stroke="#c4547f" stroke-opacity=".3" stroke-width="1"/>` +
        spots +
        `</g></g>`;
    }
    let stamens = '';
    const stAngles = [-64, -38, -14, 14, 40, 62];
    stAngles.forEach(a => {
      const len = R * rr(.42, .55);
      const ex = Math.sin(a * Math.PI / 180) * len, ey = -Math.cos(a * Math.PI / 180) * len;
      const cx1 = ex * .35, cy1 = ey * .55, cx2 = ex * .75, cy2 = ey * .85;
      stamens += `<path d="M0,0 C ${f1(cx1)},${f1(cy1)} ${f1(cx2)},${f1(cy2)} ${f1(ex)},${f1(ey)}" fill="none" stroke="#d99a3f" stroke-width="2.4" stroke-linecap="round"/>` +
        `<ellipse cx="${f1(ex)}" cy="${f1(ey)}" rx="6.4" ry="3" fill="#b0611f" stroke="#8f4c15" stroke-width=".8" transform="rotate(${f1(a * .6)} ${f1(ex)} ${f1(ey)})"/>` +
        `<ellipse cx="${f1(ex - 1)}" cy="${f1(ey - 1)}" rx="3" ry="1.2" fill="#e8a83e" opacity=".8" transform="rotate(${f1(a * .6)} ${f1(ex)} ${f1(ey)})"/>`;
    });
    const pistilLen = R * .58;
    const px = 2, py = -pistilLen;
    const pistil = `<path d="M0,0 C 2,${f1(-pistilLen * .35)} -2,${f1(-pistilLen * .6)} ${px},${f1(py)}" fill="none" stroke="#8fae6b" stroke-width="3" stroke-linecap="round"/>` +
      `<ellipse cx="${px}" cy="${f1(py - 2)}" rx="4.6" ry="6.4" fill="#c4d69a" stroke="#7fa05e" stroke-width="1"/>`;
    return `<g transform="translate(${cx} ${cy}) rotate(${rot})"><g class="fbb-lily">` +
      `<ellipse cx="0" cy="${f1(R * .08)}" rx="${f1(R * .72)}" ry="${f1(R * .3)}" fill="url(#fbbFlowerShadow)"/>` +
      petals +
      `<g class="fbb-lcore" data-delay="${petalDelay + 620}">` +
      stamens + pistil +
      `<circle cx="0" cy="0" r="4" fill="#ffe9a8" opacity=".95"/>` +
      `<ellipse cx="0" cy="2" rx="${f1(R * .3)}" ry="${f1(R * .14)}" fill="#7c1a3f" opacity=".3"/>` +
      `</g></g></g>`;
  }

  /* wrapper: back cup + mid fold (behind flowers) */
  function paperBack() {
    return `<g class="fbb-paper-back">` +
      `<g class="fbb-a" data-a="cup">` +
      `<path d="M170,332 C204,242 296,204 400,204 C504,204 596,242 630,332 C622,452 544,596 400,676 C256,596 178,452 170,332 Z" fill="url(#fbbCupG)"/>` +
      `<path d="M178,318 C214,240 300,208 400,208 C500,208 586,240 622,318" fill="none" stroke="#f4c3d4" stroke-opacity=".5" stroke-width="2.6"/>` +
      `<path d="M188,352 C224,286 306,248 400,246" fill="none" stroke="#744159" stroke-opacity=".22" stroke-width="5"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="mid">` +
      `<path d="M400,656 C360,590 330,490 326,392 C348,346 372,330 400,330 C428,330 452,346 474,392 C470,490 440,590 400,656 Z" fill="url(#fbbMidG)"/>` +
      `<path d="M400,334 C376,336 356,352 342,382" fill="none" stroke="#f2c3d4" stroke-opacity=".4" stroke-width="2"/>` +
      `</g></g>`;
  }

  /* wrapper: outer wings, inner front panels, pleats (in front of flowers) */
  function paperFront() {
    return `<g class="fbb-paper-front">` +
      `<g class="fbb-a" data-a="wingL">` +
      `<path d="M400,660 C332,612 254,522 200,420 C176,372 164,330 176,300 C186,274 212,264 238,280 C276,304 318,352 352,420 C368,452 380,502 388,562 C394,602 398,632 400,660 Z" fill="url(#fbbWingG)" stroke="#f2c6d6" stroke-opacity=".45" stroke-width="2"/>` +
      `<path d="M188,306 C200,284 222,276 242,290" fill="none" stroke="#fadfe9" stroke-opacity=".65" stroke-width="3"/>` +
      `<path d="M236,330 C296,392 342,462 380,556" fill="none" stroke="#744159" stroke-opacity=".28" stroke-width="4"/>` +
      `<path d="M208,368 C258,438 312,506 368,584" fill="none" stroke="#744159" stroke-opacity=".18" stroke-width="3"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="wingR">` +
      `<path d="M400,660 C468,612 546,522 600,418 C624,370 636,328 624,298 C614,272 588,262 562,278 C524,302 482,350 448,420 C432,452 420,502 412,562 C406,602 402,632 400,660 Z" fill="url(#fbbWingG2)" stroke="#f2c6d6" stroke-opacity=".4" stroke-width="2"/>` +
      `<path d="M612,304 C600,282 578,274 558,288" fill="none" stroke="#fadfe9" stroke-opacity=".55" stroke-width="3"/>` +
      `<path d="M564,326 C504,390 458,460 420,554" fill="none" stroke="#744159" stroke-opacity=".28" stroke-width="4"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="innerL">` +
      `<path d="M400,658 C360,610 330,540 316,478 C308,440 314,408 334,398 C354,390 376,402 386,428 C394,452 398,490 400,530 C399,580 399,620 400,658 Z" fill="url(#fbbInnerG)" stroke="#f6cede" stroke-opacity=".5" stroke-width="2"/>` +
      `<path d="M336,404 C350,396 366,402 378,420" fill="none" stroke="#fce4ec" stroke-opacity=".6" stroke-width="2.6"/>` +
      `<path d="M322,470 C334,530 356,590 388,640" fill="none" stroke="#744159" stroke-opacity=".3" stroke-width="3"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="innerR">` +
      `<path d="M400,658 C440,610 470,540 485,480 C493,442 487,410 467,400 C447,392 425,404 415,430 C406,454 402,492 400,532 C401,582 401,620 400,658 Z" fill="url(#fbbInnerG)" stroke="#f6cede" stroke-opacity=".5" stroke-width="2"/>` +
      `<path d="M464,406 C450,398 434,404 422,422" fill="none" stroke="#fce4ec" stroke-opacity=".6" stroke-width="2.6"/>` +
      `<path d="M478,472 C466,532 444,592 412,642" fill="none" stroke="#744159" stroke-opacity=".3" stroke-width="3"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="pleat">` +
      `<path d="M398,656 C382,568 366,492 358,436" fill="none" stroke="#744159" stroke-opacity=".4" stroke-width="3"/>` +
      `<path d="M402,656 C420,566 438,488 448,432" fill="none" stroke="#744159" stroke-opacity=".38" stroke-width="3"/>` +
      `<path d="M360,640 C340,560 324,486 318,438" fill="none" stroke="#744159" stroke-opacity=".26" stroke-width="2.4"/>` +
      `<path d="M442,640 C462,558 478,484 484,436" fill="none" stroke="#744159" stroke-opacity=".26" stroke-width="2.4"/>` +
      `<path d="M394,650 C384,560 376,490 372,442" fill="none" stroke="#f4c9d9" stroke-opacity=".42" stroke-width="1.8"/>` +
      `<path d="M408,650 C420,558 430,488 436,440" fill="none" stroke="#f4c9d9" stroke-opacity=".42" stroke-width="1.8"/>` +
      `<path d="M400,530 C382,470 370,420 366,384" fill="none" stroke="#f4c9d9" stroke-opacity=".25" stroke-width="1.6"/>` +
      `<path d="M400,530 C418,470 430,420 434,384" fill="none" stroke="#744159" stroke-opacity=".3" stroke-width="1.8"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="accent">${leaf(314, 356, 74, -34, { vein: .42 })}${leaf(490, 360, 76, 32, { vein: .42 })}</g>` +
      `</g>`;
  }

  /* gathered waist band + bottom ruffle + white ribbon bow */
  function waistAndBow() {
    return `<g class="fbb-waist">` +
      `<g class="fbb-a" data-a="bottom">` +
      `<path d="M352,684 C358,726 374,750 400,754 C426,750 442,726 448,684 C430,700 414,708 400,708 C386,708 370,700 352,684 Z" fill="url(#fbbBottomG)"/>` +
      `<path d="M372,700 C376,724 386,742 400,748" fill="none" stroke="#f2c3d4" stroke-opacity=".4" stroke-width="2"/>` +
      `<path d="M428,700 C424,724 414,742 400,748" fill="none" stroke="#7e4460" stroke-opacity=".35" stroke-width="2"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="band">` +
      `<path d="M330,636 C356,618 444,618 470,636 C466,672 442,692 400,692 C358,692 334,672 330,636 Z" fill="url(#fbbBandG)"/>` +
      `<path d="M368,624 C366,644 368,664 374,684" fill="none" stroke="#a05474" stroke-opacity=".4" stroke-width="2.4"/>` +
      `<path d="M400,620 L400,690" stroke="#a05474" stroke-opacity=".3" stroke-width="2"/>` +
      `<path d="M432,624 C434,644 432,664 426,684" fill="none" stroke="#a05474" stroke-opacity=".4" stroke-width="2.4"/>` +
      `<path d="M336,632 C362,616 438,616 464,632" fill="none" stroke="#f4cbd9" stroke-opacity=".55" stroke-width="2.4"/>` +
      `</g></g>` +
      `<g class="fbb-bow">` +
      `<g class="fbb-a" data-a="tailL">` +
      `<path d="M386,690 C368,724 354,760 350,798 L364,788 L376,800 C376,764 386,728 402,698 Z" fill="url(#fbbTailG)"/>` +
      `<path d="M384,700 C370,730 360,760 356,790" fill="none" stroke="#c9bdc6" stroke-opacity=".5" stroke-width="1.6"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="tailR">` +
      `<path d="M414,690 C430,726 442,758 448,796 L436,786 L424,800 C426,762 416,726 398,698 Z" fill="url(#fbbTailG)"/>` +
      `<path d="M416,700 C428,730 436,758 440,788" fill="none" stroke="#c9bdc6" stroke-opacity=".5" stroke-width="1.6"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="loopL">` +
      `<path d="M392,664 C348,630 300,636 294,666 C288,700 340,708 392,688 C398,684 398,670 392,664 Z" fill="url(#fbbBowG)"/>` +
      `<path d="M388,670 C354,646 314,652 310,670 C308,688 352,692 388,680 Z" fill="#cfc2cb" opacity=".4"/>` +
      `<path d="M300,648 C316,640 340,642 360,652" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width="2"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="loopR">` +
      `<path d="M408,664 C452,630 500,636 506,666 C512,700 460,708 408,688 C402,684 402,670 408,664 Z" fill="url(#fbbBowG)"/>` +
      `<path d="M412,670 C446,646 486,652 490,670 C492,688 448,692 412,680 Z" fill="#cfc2cb" opacity=".4"/>` +
      `<path d="M500,648 C484,640 460,642 440,652" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width="2"/>` +
      `</g>` +
      `<g class="fbb-a" data-a="knot">` +
      `<path d="M384,658 C392,652 408,652 416,658 C422,664 422,682 416,688 C408,694 392,694 384,688 C378,682 378,664 384,658 Z" fill="url(#fbbBowG)"/>` +
      `<path d="M386,662 C394,657 406,657 414,662" fill="none" stroke="#ffffff" stroke-opacity=".75" stroke-width="1.8"/>` +
      `<path d="M384,684 C394,690 406,690 416,684" fill="none" stroke="#c2b6c0" stroke-opacity=".6" stroke-width="1.6"/>` +
      `</g></g>`;
  }

  function buildSVG() {
    /* --- flowers layout (hand-arranged, art-directed) --- */
    const leavesBack = [
      [180, 340, -38, 130], [620, 336, 40, 126], [232, 268, -62, 110],
      [566, 262, 60, 112], [150, 420, -12, 96], [652, 416, 14, 98],
      [270, 220, -78, 88], [532, 214, 76, 90]
    ];
    const leavesMid = [
      [352, 300, -30, 74], [448, 306, 28, 76], [320, 336, -24, 62],
      [484, 340, 26, 62], [368, 384, -12, 56], [436, 386, 14, 56]
    ];
    const roses = [
      [352, 225, 56, 8, 2450], [462, 240, 56, -8, 2710],
      [400, 308, 60, 0, 2970], [270, 368, 44, 22, 3230], [530, 370, 46, -18, 3490]
    ];
    const lilies = [
      [296, 286, 100, -14, 0, 2700], [506, 276, 98, 13, 1, 3080],
      [398, 186, 86, -2, 2, 3420], [330, 398, 92, -30, 1, 3760],
      [470, 404, 94, 26, 0, 4100]
    ];

    let s = '<svg viewBox="0 0 800 880" focusable="false" aria-hidden="true">';
    s += defs();
    s += backdrop();
    s += '<g class="fbb-leaves-back">';
    leavesBack.forEach((lf, i) => { s += leaf(lf[0], lf[1], lf[3], lf[2], { vein: .45 }); });
    s += '</g>';
    s += paperBack();
    s += '<g class="fbb-parallax-cluster"><g class="fbb-cluster-sway">';
    /* leaves peeking between the flowers */
    [[352, 300, -30, 74], [448, 306, 28, 76], [320, 336, -24, 62], [484, 340, 26, 62]]
      .forEach(lf => { s += leaf(lf[0], lf[1], lf[3], lf[2], { vein: .4 }); });
    /* true bouquet interleaving: lily → rose → lily → rose … */
    const L = i => lily(lilies[i][0], lilies[i][1], lilies[i][2], lilies[i][3], lilies[i][4], lilies[i][5]);
    s += L(0);                    /* left lily */
    s += rose(roses[0][0], roses[0][1], roses[0][2], roses[0][3], roses[0][4]);
    s += L(2);                    /* top lily */
    s += rose(roses[1][0], roses[1][1], roses[1][2], roses[1][3], roses[1][4]);
    s += L(1);                    /* right lily */
    s += rose(roses[2][0], roses[2][1], roses[2][2], roses[2][3], roses[2][4]);
    s += L(3);                    /* lower-left lily */
    s += rose(roses[3][0], roses[3][1], roses[3][2], roses[3][3], roses[3][4]);
    s += L(4);                    /* lower-right lily */
    s += rose(roses[4][0], roses[4][1], roses[4][2], roses[4][3], roses[4][4]);
    /* two leaves accent the paper fold */
    [[368, 386, -12, 56], [436, 388, 14, 56]]
      .forEach(lf => { s += leaf(lf[0], lf[1], lf[3], lf[2], { vein: .4 }); });
    s += '</g></g>';
    s += paperFront();
    s += waistAndBow();
    s += '</svg>';
    return s;
  }

  /* ============================================================
     2. MOUNT + initial hidden states (only when we can animate)
     ============================================================ */
  let svg = null;
  let animEls = { paper: {}, leavesBack: [], leavesMid: [], roseRings: [], roseFades: [], roseCenters: [], lilyPetals: [], lilyCores: [] };

  function mount() {
    host.innerHTML = buildSVG();
    svg = host.querySelector('svg');
    if (!reduceMotion && canAnimate) {
      /* everything starts hidden; the reveal timeline brings it to life */
      const ORIGIN_GATHER = '400px 664px';
      const paperKeys = ['cup', 'mid', 'wingL', 'wingR', 'innerL', 'innerR', 'pleat', 'band', 'bottom', 'tailL', 'tailR', 'loopL', 'loopR', 'knot', 'accent'];
      paperKeys.forEach(k => {
        const el = svg.querySelector('.fbb-a[data-a="' + k + '"]');
        if (!el) return;
        el.style.opacity = '0';
        el.style.transformOrigin = ORIGIN_GATHER;
        if (k === 'tailL' || k === 'tailR') el.style.transformOrigin = '400px 690px';
        if (k === 'loopL' || k === 'loopR' || k === 'knot') el.style.transformOrigin = '400px 674px';
        if (k === 'accent') { el.style.transformOrigin = '400px 400px'; }
        animEls.paper[k] = el;
      });
      svg.querySelectorAll('.fbb-leaves-back .fbb-leaf-sway').forEach(el => {
        el.style.opacity = '0';
        el.style.transformBox = 'fill-box';
        el.style.transformOrigin = '50% 100%';
        animEls.leavesBack.push(el);
      });
      svg.querySelectorAll('.fbb-parallax-cluster .fbb-leaf-sway').forEach(el => {
        el.style.opacity = '0';
        el.style.transformBox = 'fill-box';
        el.style.transformOrigin = '50% 100%';
        animEls.leavesMid.push(el);
      });
      svg.querySelectorAll('.fbb-rfade').forEach(el => { el.style.opacity = '0'; animEls.roseFades.push(el); });
      svg.querySelectorAll('.fbb-rr').forEach(el => {
        el.style.transformBox = 'fill-box';
        el.style.transformOrigin = '50% 50%';
        el.style.transform = 'scale(.08)';
        animEls.roseRings.push(el);
      });
      svg.querySelectorAll('.fbb-rcenter').forEach(el => { el.style.opacity = '0'; animEls.roseCenters.push(el); });
      svg.querySelectorAll('.fbb-lp').forEach(el => {
        el.style.transformBox = 'fill-box';
        el.style.transformOrigin = '50% 100%';
        el.style.transform = 'scale(.12)';
        el.style.opacity = '0';
        animEls.lilyPetals.push(el);
      });
      svg.querySelectorAll('.fbb-lcore').forEach(el => { el.style.opacity = '0'; animEls.lilyCores.push(el); });
    }
  }

  /* ============================================================
     3. CANVAS LAYERS — particles in front, butterflies behind/front
     ============================================================ */
  const ctxBack = canvasBack.getContext('2d');
  const ctxFront = canvasFront.getContext('2d');
  let W = 0, H = 0, DPR = 1, sx = 1, sy = 1;
  let orbit = { cx: 0, cy: 0, rx: 0, ry: 0 };
  let landPt = { x: 0, y: 0 };
  const isMobile = () => window.innerWidth < 650;

  function resize() {
    const rect = stage.getBoundingClientRect();
    if (!rect.width) return;
    DPR = Math.min(window.devicePixelRatio || 1, 1.75);
    W = rect.width; H = rect.height;
    sx = W / 800; sy = H / 880;
    [canvasBack, canvasFront].forEach(c => {
      c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
      c.getContext('2d').setTransform(DPR, 0, 0, DPR, 0, 0);
    });
    orbit = { cx: W * .5, cy: H * .40, rx: W * .47, ry: H * .33 };
    landPt = { x: 430 * sx, y: 148 * sy };
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  /* pre-rendered glow sprites (fast particles) */
  function makeSprite(size, color, mid) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, color);
    grad.addColorStop(mid || .35, color.replace(/[\d.]+\)$/, '0.5)'));
    grad.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }
  const spGold = makeSprite(26, 'rgba(234,203,121,0.9)');
  const spPink = makeSprite(30, 'rgba(255,157,187,0.9)');
  const spWhite = makeSprite(18, 'rgba(255,255,255,0.95)');
  const spBlue = makeSprite(22, 'rgba(143,212,255,0.95)');

  /* ============================================================
     4. PARTICLES — gold sparkles, pink glows, petals, hearts
     ============================================================ */
  const parts = [];
  const MAXP = () => (isMobile() ? 130 : 300);
  let timeSec = 0;

  function spawn(p) { if (parts.length < MAXP()) parts.push(p); }

  function spawnAmbient(dt) {
    const target = isMobile() ? 26 : 58;
    let ambient = 0;
    for (const p of parts) if (p.kind === 'spark' || p.kind === 'pink' || p.kind === 'white' || p.kind === 'petal') ambient++;
    const rate = Math.max(0, target - ambient) * dt / 1400;
    if (Math.random() < rate) {
      const roll = Math.random();
      const a = Math.random() * Math.PI * 2;
      if (roll < .34) { /* gold sparkle around bouquet edges */
        spawn({ kind: 'spark', x: orbit.cx + Math.cos(a) * (W * .28 + Math.random() * W * .18), y: orbit.cy + Math.sin(a) * (H * .24 + Math.random() * H * .2), vx: rr(-6, 6), vy: rr(-26, -12), life: 0, max: rr(2600, 4600), size: rr(3, 6.5), seed: Math.random() * 9, sprite: spGold });
      } else if (roll < .58) { /* pink glow near the paper */
        spawn({ kind: 'pink', x: W * rr(.2, .8), y: H * rr(.42, .82), vx: rr(-5, 5), vy: rr(-18, -8), life: 0, max: rr(3200, 5600), size: rr(5, 10), seed: Math.random() * 9, sprite: spPink });
      } else if (roll < .84) { /* faint white mote */
        spawn({ kind: 'white', x: Math.random() * W, y: H * rr(.1, .8), vx: rr(-4, 4), vy: rr(-14, -6), life: 0, max: rr(2800, 5200), size: rr(1.5, 3.4), seed: Math.random() * 9, sprite: spWhite });
      } else { /* floating petal */
        spawn({ kind: 'petal', x: W * rr(.3, .7), y: H * rr(.14, .5), vx: rr(-8, 8), vy: rr(-20, -10), life: 0, max: rr(4200, 7000), size: rr(4, 7.5), rot: Math.random() * 6.28, vr: rr(-1.4, 1.4), seed: Math.random() * 9, color: ['#f6b7ca', '#ef9ab6', '#fbd3dd'][Math.floor(Math.random() * 3)] });
      }
    }
  }

  function spawnConverge() { /* stage 2 — pink light gathering to the centre */
    const a = Math.random() * Math.PI * 2;
    const rad = Math.max(W, H) * (.30 + Math.random() * .12);
    spawn({ kind: 'converge', x: orbit.cx + Math.cos(a) * rad, y: orbit.cy + Math.sin(a) * rad * .8, vx: 0, vy: 0, life: 0, max: rr(900, 1400), size: rr(2.5, 5.5), tx: orbit.cx + rr(-20, 20) * sx, ty: orbit.cy + rr(-24, 10) * sy, seed: Math.random() * 9, sprite: Math.random() < .55 ? spPink : spWhite });
  }

  function spawnTrail(x, y) {
    spawn({ kind: 'trail', x: x + rr(-3, 3), y: y + rr(-3, 3), vx: rr(-14, 14), vy: rr(-4, 18), life: 0, max: rr(500, 850), size: rr(1.6, 3.4), seed: Math.random() * 9, sprite: Math.random() < .6 ? spBlue : spWhite });
  }

  function spawnBurst(x, y, n, spread, kinds) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = rr(20, spread);
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      if (kind === 'petal') {
        spawn({ kind: 'petal', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0, max: rr(2600, 4200), size: rr(4.5, 8), rot: Math.random() * 6.28, vr: rr(-2, 2), seed: Math.random() * 9, color: ['#f6b7ca', '#ef9ab6', '#fbd3dd'][Math.floor(Math.random() * 3)] });
      } else if (kind === 'heart') {
        spawn({ kind: 'heart', x: x + rr(-30, 30) * sx, y: y + rr(-20, 10) * sy, vx: rr(-10, 10), vy: rr(-46, -24), life: 0, max: rr(1700, 2400), size: rr(5, 9), rot: rr(-.3, .3), seed: Math.random() * 9 });
      } else {
        spawn({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 14, life: 0, max: rr(900, 1800), size: rr(2.5, 6), seed: Math.random() * 9, sprite: kind === 'white' ? spWhite : (Math.random() < .6 ? spGold : spPink) });
      }
    }
  }

  function drawHeart(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(0, s * .8);
    ctx.bezierCurveTo(-s * .5, s * .1, -s * .9, -s * .2, -s * .55, -s * .55);
    ctx.bezierCurveTo(-s * .25, -s * .8, -s * .05, -s * .55, 0, -s * .3);
    ctx.bezierCurveTo(s * .05, -s * .55, s * .25, -s * .8, s * .55, -s * .55);
    ctx.bezierCurveTo(s * .9, -s * .2, s * .5, s * .1, 0, s * .8);
    ctx.closePath();
  }

  function updateAndDraw(ctx, dt, frontLayer) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      const k = p.life / p.max;
      let alpha = 1;
      if (p.kind === 'converge') {
        /* accelerate toward the centre, then dissolve */
        const prog = k < .85 ? (k / .85) : 1;
        const e = prog * prog;
        const px = p.x + (p.tx - p.x) * e, py = p.y + (p.ty - p.y) * e;
        alpha = k < .8 ? .5 + k * .5 : Math.max(0, 1 - (k - .8) / .2);
        ctx.globalAlpha = alpha * .85;
        const s = p.size * (1 + k * .6);
        ctx.drawImage(p.sprite, px - s, py - s, s * 2, s * 2);
        continue;
      }
      if (p.kind === 'trail') {
        alpha = 1 - k;
        ctx.globalAlpha = alpha * .9;
        ctx.drawImage(p.sprite, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
        continue;
      }
      /* shared gentle physics */
      const sway = Math.sin(timeSec * .0012 + p.seed) * (p.kind === 'petal' ? 14 : 6) * dt / 16;
      p.x += (p.vx + sway) * dt / 16;
      p.y += p.vy * dt / 16;
      p.vx *= (1 - .12 * dt / 1000);
      if (p.kind === 'petal' || p.kind === 'heart') p.rot += (p.vr || 0) * dt / 1000;
      const fadeIn = Math.min(1, p.life / 400);
      alpha = fadeIn * (1 - Math.pow(k, 2.2));
      ctx.globalAlpha = Math.max(0, alpha * (p.kind === 'white' ? .8 : .95));
      if (p.kind === 'petal') {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.quadraticCurveTo(p.size * .72, -p.size * .25, 0, p.size);
        ctx.quadraticCurveTo(-p.size * .72, -p.size * .25, 0, -p.size);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'heart') {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1 + Math.sin(timeSec * .004 + p.seed) * .08, 1);
        ctx.fillStyle = 'rgba(255,140,175,.92)';
        ctx.shadowColor = 'rgba(255,120,160,.8)'; ctx.shadowBlur = 8;
        drawHeart(ctx, p.size);
        ctx.fill();
        ctx.restore();
      } else {
        const tw = p.kind === 'spark' ? (.65 + .35 * Math.sin(timeSec * .008 + p.seed * 7)) : 1;
        const s = p.size * (p.kind === 'pink' ? 1.6 : 1.2) * tw;
        ctx.drawImage(p.sprite, p.x - s, p.y - s, s * 2, s * 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ============================================================
     5. BUTTERFLIES — three travellers on curved flight paths
     ============================================================ */
  function makeButterfly(opts) {
    return {
      layer: 'front', mode: 'hidden', t: 0,
      a0: opts.a0, orbSpeed: opts.orbSpeed, speedMul: opts.speedMul || 1,
      w1: rr(.6, 1.1), w2: rr(.5, 1), A1: rr(14, 26), A2: rr(10, 20),
      flapSpeed: rr(8.5, 11.5), flapPhase: Math.random() * 6.28,
      scale: opts.scale, startX: opts.startX, startY: opts.startY,
      enterDur: opts.enterDur || 1900,
      x: 0, y: 0, ang: 0, flap: 0,
      depthTimer: rr(4000, 8000), depthHold: 0,
      landCooldown: opts.landCooldown || 0, landState: null, landT: 0,
      fromX: 0, fromY: 0
    };
  }
  const butterflies = [
    makeButterfly({ a0: 2.2, orbSpeed: .32, scale: .42, startX: -70, startY: .74, enterDur: 2000, landCooldown: 9000 }),
    makeButterfly({ a0: 5.1, orbSpeed: -.26, scale: .36, startX: W + 70, startY: .16, enterDur: 2200 }),
    makeButterfly({ a0: 3.6, orbSpeed: .22, scale: .30, startX: W * .9, startY: 1.05, enterDur: 2400 })
  ];

  function orbitPos(b, sec) {
    const a = b.a0 + sec * b.orbSpeed;
    let x = orbit.cx + Math.cos(a) * orbit.rx + Math.sin(sec * b.w1) * b.A1;
    let y = orbit.cy + Math.sin(a * 1.13) * orbit.ry + Math.cos(sec * b.w2) * b.A2;
    x = Math.max(24, Math.min(W - 24, x));
    y = Math.max(24, Math.min(H - 24, y));
    return { x, y };
  }

  function easeInOut(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }

  function updateButterfly(b, dt, sec) {
    b.t += dt * b.speedMul / 1000;
    const dest = orbitPos(b, sec);
    let px, py;
    if (b.mode === 'hidden') { b.x = b.startX * W; b.y = b.startY * H; return; }
    if (b.mode === 'enter') {
      const k = Math.min(1, b.t / (b.enterDur / 1000));
      const e = easeInOut(k);
      px = (b.startX * W) + (dest.x - b.startX * W) * e;
      py = (b.startY * H) + (dest.y - b.startY * H) * e;
      if (k >= 1) b.mode = 'orbit';
    } else if (b.mode === 'orbit') {
      px = dest.x; py = dest.y;
      /* depth switching: occasionally slip behind the bouquet */
      b.depthTimer -= dt;
      if (b.depthHold > 0) {
        b.depthHold -= dt;
        if (b.depthHold <= 0) b.layer = 'front';
      } else if (b.depthTimer <= 0) {
        b.depthTimer = rr(5000, 9000);
        if (Math.abs(px - orbit.cx) < W * .30 && py > H * .12 && py < H * .62) {
          b.layer = 'back';
          b.depthHold = rr(1600, 2800);
        }
      }
      /* one butterfly sometimes lands on the top lily */
      if (b.landCooldown > 0) b.landCooldown -= dt;
      else if (!b.landState && Math.abs(px - landPt.x) < W * .26) { b.landState = 'toLand'; b.fromX = px; b.fromY = py; b.landT = 0; }
      if (b.landState) {
        b.landT += dt / 1000;
        if (b.landState === 'toLand') {
          const k = Math.min(1, b.landT / 1.5), e = easeInOut(k);
          px = b.fromX + (landPt.x - b.fromX) * e;
          py = b.fromY + (landPt.y - b.fromY) * e;
          if (k >= 1) { b.landState = 'land'; b.landT = 0; }
        } else if (b.landState === 'land') {
          px = landPt.x + Math.sin(b.landT * 2) * 1.5;
          py = landPt.y + Math.cos(b.landT * 1.7) * 1.5;
          if (b.landT > 2.4) { b.landState = 'leave'; b.fromX = px; b.fromY = py; b.landT = 0; }
        } else if (b.landState === 'leave') {
          const k = Math.min(1, b.landT / 1.3), e = easeInOut(k);
          const d = orbitPos(b, sec + .3);
          px = b.fromX + (d.x - b.fromX) * e;
          py = b.fromY + (d.y - b.fromY) * e;
          if (k >= 1) { b.landState = null; b.landCooldown = rr(18000, 28000); }
        }
      }
    }
    const dx = px - b.x, dy = py - b.y;
    if (dx || dy) {
      const target = Math.atan2(dy, dx) * .45;
      b.ang += (target - b.ang) * Math.min(1, dt / 260);
    }
    b.x = px; b.y = py;
    b.flap += dt / 1000 * b.flapSpeed * (b.landState === 'land' ? .38 : 1);
  }

  function drawButterfly(ctx, b) {
    const x = b.x, y = b.y, s = b.scale * (isMobile() ? .85 : 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(b.ang + Math.sin(b.t * 1.7) * .06);
    ctx.scale(s, s);
    const flap = b.flap + b.flapPhase;
    for (let side = -1; side <= 1; side += 2) {
      const f = .18 + .82 * Math.abs(Math.cos(flap));
      ctx.save();
      ctx.scale(side * f, 1);
      /* hind wing */
      let g = ctx.createLinearGradient(0, 2, 34, 26);
      g.addColorStop(0, '#7deeff'); g.addColorStop(1, '#0b3f8e');
      ctx.fillStyle = g;
      ctx.shadowColor = '#3fd4ff'; ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.bezierCurveTo(10, 4, 30, 6, 36, 20);
      ctx.bezierCurveTo(30, 34, 10, 30, 0, 14);
      ctx.closePath(); ctx.fill();
      /* fore wing */
      g = ctx.createLinearGradient(0, -4, 58, -52);
      g.addColorStop(0, '#eafcff'); g.addColorStop(.4, '#4fd8ff'); g.addColorStop(1, '#0a2f74');
      ctx.fillStyle = g;
      ctx.shadowColor = '#49dcff'; ctx.shadowBlur = 13;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.bezierCurveTo(8, -30, 34, -64, 58, -56);
      ctx.bezierCurveTo(76, -48, 64, -14, 14, 6);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      /* delicate wing pattern */
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.ellipse(30, -38, 3.2, 2.2, -.5, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.ellipse(44, -46, 2.2, 1.6, -.5, 0, 6.3); ctx.fill();
      ctx.strokeStyle = 'rgba(160,240,255,.45)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(6, -6); ctx.quadraticCurveTo(26, -30, 50, -50); ctx.stroke();
      ctx.restore();
    }
    const bg = ctx.createLinearGradient(0, -8, 0, 14);
    bg.addColorStop(0, '#123055'); bg.addColorStop(1, '#061426');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(0, 6, 3, 13, 0, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#9feaff'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = '#bfefff'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-1, -6); ctx.quadraticCurveTo(-7, -16, -11, -19); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, -6); ctx.quadraticCurveTo(7, -16, 11, -19); ctx.stroke();
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath(); ctx.arc(-11, -19, 1.4, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -19, 1.4, 0, 6.3); ctx.fill();
    ctx.restore();
  }

  /* ============================================================
     6. REVEAL CHOREOGRAPHY (~5.6s cinematic timeline)
     ============================================================ */
  let playStarted = false, revealed = false, revealT0 = 0;

  function anim(el, kf, opt) { try { return el.animate(kf, opt); } catch (e) { return null; } }
  const EASE_BLOOM = 'cubic-bezier(.3,1.28,.42,1)';
  const EASE_OUT = 'cubic-bezier(.22,1,.36,1)';

  function playReveal() {
    if (playStarted) return;
    playStarted = true;
    revealT0 = performance.now();
    if (reduceMotion || !canAnimate) { finishInstantly(); return; }

    /* paper rises and unfolds */
    const paperSeq = [
      ['cup', 900, 950], ['mid', 1080, 850],
      ['wingL', 1400, 880], ['wingR', 1520, 880],
      ['innerL', 1700, 820], ['innerR', 1800, 820],
      ['pleat', 2050, 480], ['band', 2260, 520], ['bottom', 2340, 520],
      ['accent', 2500, 600],
      ['loopL', 2600, 500], ['loopR', 2660, 500],
      ['knot', 2800, 440], ['tailL', 2920, 540], ['tailR', 2980, 540]
    ];
    paperSeq.forEach(([key, delay, dur]) => {
      const el = animEls.paper[key];
      if (!el) return;
      const closed = (key === 'loopL' || key === 'loopR' || key === 'knot') ? 'scale(.3)' :
        (key === 'tailL' || key === 'tailR') ? 'scaleY(.25)' :
          (key === 'accent') ? 'scale(.4)' : 'translateY(34px) scaleY(.62)';
      anim(el, [
        { transform: closed, opacity: 0 },
        { transform: closed === 'scale(.3)' ? 'scale(1.08)' : closed, opacity: 1, offset: .7 },
        { transform: 'none', opacity: 1 }
      ], { duration: dur, delay, easing: EASE_BLOOM, fill: 'both' });
    });

    /* leaves pop in behind the flowers */
    animEls.leavesBack.forEach((el, i) => {
      anim(el, [
        { transform: 'scale(.05)', opacity: 0 },
        { transform: 'scale(1.08)', opacity: 1, offset: .72 },
        { transform: 'scale(1)', opacity: 1 }
      ], { duration: 580, delay: 1500 + i * 95, easing: EASE_BLOOM, fill: 'both' });
    });
    animEls.leavesMid.forEach((el, i) => {
      anim(el, [
        { transform: 'scale(.05)', opacity: 0 },
        { transform: 'scale(1.08)', opacity: 1, offset: .72 },
        { transform: 'scale(1)', opacity: 1 }
      ], { duration: 560, delay: 2350 + i * 90, easing: EASE_BLOOM, fill: 'both' });
    });

    /* roses bloom ring by ring, inner → outer */
    animEls.roseFades.forEach(el => {
      anim(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 2380, fill: 'both' });
    });
    animEls.roseRings.forEach(el => {
      anim(el, [
        { transform: 'scale(.08)', opacity: .4 },
        { transform: 'scale(1.07)', opacity: 1, offset: .72 },
        { transform: 'scale(1)', opacity: 1 }
      ], { duration: 640, delay: parseInt(el.dataset.delay || '2450', 10), easing: EASE_BLOOM, fill: 'both' });
    });
    animEls.roseCenters.forEach(el => {
      anim(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: parseInt(el.dataset.delay || '2990', 10), fill: 'both' });
    });

    /* lilies unfold petal by petal */
    animEls.lilyPetals.forEach(el => {
      anim(el, [
        { transform: 'scale(.12)', opacity: 0 },
        { transform: 'scale(.5)', opacity: 1, offset: .3 },
        { transform: 'scale(1.08)', offset: .74 },
        { transform: 'scale(1)', opacity: 1 }
      ], { duration: 980, delay: parseInt(el.dataset.delay || '2700', 10), easing: EASE_BLOOM, fill: 'both' });
    });
    animEls.lilyCores.forEach(el => {
      anim(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: parseInt(el.dataset.delay || '3320', 10), fill: 'both' });
    });

    /* cinematic light + slow camera push-in */
    anim(lightEl, [
      { opacity: 0 }, { opacity: .9, offset: .55 }, { opacity: .3 }
    ], { duration: 1500, delay: 4350, easing: 'ease-in-out', fill: 'both' });
    anim(zoomEl, [
      { transform: 'scale(.955)' }, { transform: 'scale(1)' }
    ], { duration: 1350, delay: 4400, easing: EASE_OUT, fill: 'both' });

    /* butterflies join the scene */
    butterflies[0].mode = 'enter'; butterflies[0].t = 0;
    window.setTimeout(() => { butterflies[1].mode = 'enter'; butterflies[1].t = 0; }, 4600);
    window.setTimeout(() => { butterflies[2].mode = 'enter'; butterflies[2].t = 0; }, 5150);

    window.setTimeout(() => finishReveal(), 5650);
  }

  function finishReveal() {
    if (revealed) return;
    revealed = true;
    scene.classList.add('fbb-idle');
  }

  function finishInstantly() {
    /* reduced motion / no WAAPI: present the finished bouquet */
    const show = el => { if (el) { el.style.opacity = '1'; el.style.transform = 'none'; } };
    Object.keys(animEls.paper).forEach(k => show(animEls.paper[k]));
    animEls.leavesBack.concat(animEls.leavesMid).forEach(show);
    animEls.roseFades.concat(animEls.roseCenters).concat(animEls.lilyCores).forEach(show);
    animEls.roseRings.forEach(el => { el.style.transform = 'none'; el.style.opacity = '1'; });
    animEls.lilyPetals.forEach(el => { el.style.transform = 'none'; el.style.opacity = '1'; });
    if (lightEl) lightEl.style.opacity = '.45';
    butterflies.forEach((b, i) => {
      b.mode = 'orbit';
      const p = orbitPos(b, i * 2.1);
      b.x = p.x; b.y = p.y; b.flap = i * 1.3;
    });
    finishReveal();
    drawStaticFrame();
  }

  /* ============================================================
     7. MASTER ANIMATION LOOP (single rAF, visibility aware)
     ============================================================ */
  let rafId = 0, lastT = 0, inView = true, parX = 0, parY = 0, parTX = 0, parTY = 0;
  const svgHostEl = host;

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    if (document.hidden) { lastT = now; return; }
    if (!inView) { lastT = now; return; }
    if (document.body.classList.contains('motion-paused')) { lastT = now; return; }
    const dt = Math.min(48, now - (lastT || now));
    lastT = now;
    timeSec = now;
    const sec = (now - revealT0) / 1000;

    /* pointer parallax easing */
    parX += (parTX - parX) * Math.min(1, dt / 180);
    parY += (parTY - parY) * Math.min(1, dt / 180);
    svgHostEl.style.transform = 'translate3d(' + parX.toFixed(2) + 'px,' + parY.toFixed(2) + 'px,0)';
    canvasFront.style.transform = 'translate3d(' + (-parX * .5).toFixed(2) + 'px,' + (-parY * .5).toFixed(2) + 'px,0)';
    canvasBack.style.transform = 'translate3d(' + (-parX * .25).toFixed(2) + 'px,' + (-parY * .25).toFixed(2) + 'px,0)';

    /* choreographed particle windows */
    if (!revealed) {
      const ms = now - revealT0;
      if (ms > 700 && ms < 2250 && Math.random() < .55) spawnConverge();
    }
    if (revealed || (now - revealT0) > 2400) spawnAmbient(dt);

    /* butterflies */
    ctxBack.clearRect(0, 0, W, H);
    ctxFront.clearRect(0, 0, W, H);
    for (const b of butterflies) {
      if (b.mode === 'hidden') continue;
      updateButterfly(b, dt, sec);
      if (b.mode === 'enter' && b === butterflies[0] && (now - revealT0) < 2100) {
        /* sparkle trail while the first butterfly carries the scene in */
        spawnTrail(b.x, b.y);
        if (Math.random() < .4) spawnTrail(b.x, b.y);
      }
      drawButterfly(b.layer === 'back' ? ctxBack : ctxFront, b);
    }

    /* particles */
    updateAndDraw(ctxFront, dt, true);
  }

  function startLoop() {
    if (rafId || reduceMotion) return;
    rafId = requestAnimationFrame(tick);
  }

  function drawStaticFrame() {
    /* one gentle frame for reduced-motion users */
    ctxBack.clearRect(0, 0, W, H);
    ctxFront.clearRect(0, 0, W, H);
    for (let i = 0; i < (isMobile() ? 14 : 30); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = [spGold, spPink, spWhite][Math.floor(Math.random() * 3)];
      const s = rr(3, 6);
      ctxFront.globalAlpha = rr(.25, .6);
      ctxFront.drawImage(sp, orbit.cx + Math.cos(a) * W * rr(.24, .4) - s, orbit.cy + Math.sin(a) * H * rr(.2, .3) - s, s * 2, s * 2);
    }
    ctxFront.globalAlpha = 1;
    butterflies.forEach(b => drawButterfly(b.layer === 'back' ? ctxBack : ctxFront, b));
  }

  /* ============================================================
     8. INTERACTIONS — parallax, hover sparkle, bloom tap
     ============================================================ */
  if (finePointer && !reduceMotion) {
    scene.addEventListener('pointermove', e => {
      const rect = stage.getBoundingClientRect();
      if (!rect.width) return;
      const nx = (e.clientX - (rect.left + rect.width / 2)) / rect.width;
      const ny = (e.clientY - (rect.top + rect.height / 2)) / rect.height;
      parTX = Math.max(-14, Math.min(14, nx * 16));
      parTY = Math.max(-10, Math.min(10, ny * 12));
    }, { passive: true });
    scene.addEventListener('pointerleave', () => { parTX = 0; parTY = 0; }, { passive: true });
    stage.addEventListener('pointerenter', () => {
      if (revealed) spawnBurst(W * .5, H * .34, 10, 60, ['spark', 'white']);
    }, { passive: true });
  }

  let lastPulse = 0;
  function bloomPulse() {
    if (!revealed) return;
    const now = performance.now();
    if (now - lastPulse < 380) return;
    lastPulse = now;
    const sway = svg.querySelector('.fbb-cluster-sway');
    if (sway && canAnimate && !reduceMotion) {
      anim(sway, [
        { transform: 'scale(1)' }, { transform: 'scale(1.035)' }, { transform: 'scale(1)' }
      ], { duration: 520, easing: 'ease-in-out' });
    }
    if (lightEl && canAnimate && !reduceMotion) {
      anim(lightEl, [{ opacity: .5 }, { opacity: 1 }, { opacity: .5 }], { duration: 640, easing: 'ease-in-out' });
    }
    spawnBurst(W * .5, H * .3, isMobile() ? 7 : 12, 70, ['petal']);
    spawnBurst(W * .5, H * .34, isMobile() ? 3 : 5, 40, ['heart']);
    spawnBurst(W * .5, H * .34, 14, 90, ['spark']);
  }
  stage.addEventListener('pointerdown', bloomPulse, { passive: true });
  if (hintBtn) hintBtn.addEventListener('click', bloomPulse);
  /* keyboard accessibility for the stage itself */
  stage.tabIndex = 0;
  stage.setAttribute('role', 'button');
  stage.setAttribute('aria-label', 'Touch the bouquet for a little birthday magic');
  stage.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bloomPulse(); }
  });

  /* ============================================================
     8b. WAIT FOR THE VIDEO INTRO — the reveal must not play while
     the birthday video overlay is still covering the screen
     ============================================================ */
  function whenIntroDone(cb) {
    const intro = document.getElementById('birthdayVideoIntro');
    if (!intro || !intro.isConnected || intro.classList.contains('is-leaving')) { cb(); return; }
    let fired = false;
    const fire = () => {
      if (fired) return;
      fired = true;
      try { moClass.disconnect(); } catch (e) {}
      try { moBody.disconnect(); } catch (e) {}
      cb();
    };
    const moClass = new MutationObserver(() => {
      if (!intro.isConnected || intro.classList.contains('is-leaving')) fire();
    });
    const moBody = new MutationObserver(() => {
      if (!intro.isConnected) fire();
    });
    moClass.observe(intro, { attributes: true, attributeFilter: ['class'] });
    moBody.observe(document.body, { childList: true });
    window.setTimeout(fire, 25000);
  }

  /* ============================================================
     9. VISIBILITY MANAGEMENT (IntersectionObserver)
     ============================================================ */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      entries.forEach(en => { inView = en.isIntersecting; });
    }, { rootMargin: '140px 0px' }).observe(stage);
    new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { startLoop(); whenIntroDone(playReveal); }
      });
    }, { threshold: .22 }).observe(stage);
  } else {
    window.setTimeout(() => { startLoop(); whenIntroDone(playReveal); }, 900);
  }
  /* safety net: if the observer never fires (edge cases), reveal late */
  window.setTimeout(() => { if (!playStarted) { startLoop(); whenIntroDone(playReveal); } }, 6000);

  /* ============================================================
     10. BOOT
     ============================================================ */
  try {
    mount();
    if (reduceMotion) {
      finishInstantly();
    } else {
      startLoop();
    }
  } catch (err) {
    console.error('Forever Bloom bouquet failed to start', err);
  }
})();
