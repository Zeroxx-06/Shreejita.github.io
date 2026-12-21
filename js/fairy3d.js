/* ============================================================
   FAIRY 3D — v20261222-f4 · COMPLETE REDESIGN & SCROLL ANIMATION FIX
   ============================================================
   What changed in this version (full redesign, requested):

   1) APPEARANCE — brand new character. The old chibi build is gone.
      An elegant, slender fairy (≈6 heads tall) is sculpted in real
      3D: soft ivory skin, flowing chestnut hair with secondary sway,
      a pastel-pink layered dress (satin bodice + tulle overskirt +
      petal hem), delicate translucent butterfly wings with vein
      detail and independent left/right flapping, gold circlet with
      a small gem, ballet pointe shoes, and a glowing star wand.
      Lighting: hemisphere + warm key + rose rim + a soft pink point
      light that travels with her (subtle magical glow).

   2) EXACT TIMING — the fairy is COMPLETELY HIDDEN for chapters
      1–17, the hero, and the video intro. She only materializes
      when the visitor reaches Chapter 18 (the 18th timeline photo),
      with a sparkle reveal, and remains until the very end.

   3) SCROLL PATH — one continuous route from Chapter 18 to the
      final section: 18th photo → timeline end → both portrait
      frames → photo bridge → letters → gift box → (gift reveal) →
      final photo. The route is a Catmull-Rom spline through the
      REAL DOM anchors, evaluated every frame from scrollY with a
      critically-damped spring, so her position is smoothly
      connected to scroll progress, she banks/pitches into the
      direction of travel, and reverse scrolling is equally smooth.

   4) GLITCH PROOFING — the fairy is created exactly once (module
      init guard + single canvas + single rAF loop); ZERO scroll
      listeners (scrollY is polled in the loop, never hijacked);
      anchors use offsetTop chains (immune to reveal/CSS transforms,
      so no position jumps when GSAP animates sections); no CSS
      transforms are applied to the fairy canvas; hearts re-arm on
      reverse scroll instead of duplicating; DPR is capped; the
      renderer pauses when the tab is hidden; everything disposes
      on pagehide.

   5) OPTIONAL RIGGED GLB — if assets/models/fairy.glb is ever
      added to the repo, it is loaded via GLTFLoader and its
      skeleton clips drive the character automatically (status
      reports mode 'glb+clips'); otherwise the sculpted character
      above is used and status.mode stays 'procedural'.

   Status contract (unchanged): window.__FAIRY3D =
     { mode, glb, clips, chapters, waypoints, state, progress, webgl, version }
   ============================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createHeartsSystem } from './hearts3d.js?v=20261222-3d1';

(function () {
  'use strict';
  if (document.documentElement.dataset.fairy3dInit === '1') return;
  document.documentElement.dataset.fairy3dInit = '1';

  const VERSION = '20261222-f4';
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const isMobile = () => window.innerWidth < 650;
  const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const easeOutBack = k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
  const WORDS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN',
    'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN'];

  const status = { mode: 'boot', glb: false, clips: [], chapters: 0, waypoints: 0, state: 'boot', progress: 0, webgl: true, version: VERSION };
  window.__FAIRY3D = status;

  /* ---------------- injected styles (same contract as before) ---------------- */
  function injectStyles() {
    if (document.getElementById('fairy3dStyles')) return;
    const style = document.createElement('style');
    style.id = 'fairy3dStyles';
    style.textContent = [
      '.fairy3d-canvas{position:fixed;inset:0;width:100%;height:100%;margin:0;padding:0;z-index:5;pointer-events:none;display:block}',
      '.timeline-age-label{display:block;font:500 9px \'DM Sans\',sans-serif;letter-spacing:.32em;color:#a56a80;margin-top:6px;text-transform:uppercase;opacity:.9}',
      '.timeline-memory-photo.fairy-photo-glow,.portrait-frame.fairy-photo-glow,#finalPhotoPlaceholder.fairy-photo-glow,#giftBox.fairy-photo-glow{box-shadow:0 0 0 3px rgba(168,94,122,.5),0 16px 44px rgba(168,94,122,.30)!important}',
      '.fairy-final-message{max-width:880px;margin:30px auto 4px;text-align:center;display:flex;flex-direction:column;gap:10px;opacity:0;transform:translateY(20px);transition:opacity 1.1s ease,transform 1.1s ease}',
      '.fairy-final-message .ffm-a{font:500 11px/1 \'DM Sans\',sans-serif;letter-spacing:.44em;color:#9c6078}',
      '.fairy-final-message .ffm-b{font:italic 500 clamp(24px,3.6vw,42px)/1.2 \'Playfair Display\',Georgia,serif;color:#7d455b}',
      '.fairy-final-message .ffm-c{font:italic 400 clamp(15px,2vw,22px)/1.4 \'Playfair Display\',Georgia,serif;color:#a56a80}',
      '.fairy-final-message.show{opacity:1;transform:none}',
      '.timeline-end,.fairy-final-message{position:relative;z-index:1}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function labelChapters(items) {
    items.forEach((item, i) => {
      const age = item.querySelector('.timeline-age');
      if (age && i < WORDS.length && !age.querySelector('.timeline-age-label')) {
        const s = document.createElement('span');
        s.className = 'timeline-age-label';
        s.textContent = 'AGE ' + WORDS[i];
        age.appendChild(s);
      }
    });
  }

  function ensureFinalMessage(section) {
    let msg = section.querySelector('.fairy-final-message');
    if (msg) return msg;
    const end = section.querySelector('.timeline-end');
    msg = document.createElement('div');
    msg.className = 'fairy-final-message';
    msg.id = 'fairyFinalMessage';
    msg.innerHTML =
      '<span class="ffm-a">AND HERE YOU ARE...</span>' +
      '<span class="ffm-b">18 YEARS OF BEAUTIFUL MEMORIES.</span>' +
      '<span class="ffm-c">AND THE BEST IS YET TO COME.</span>';
    if (end && end.parentNode) end.parentNode.insertBefore(msg, end);
    else section.appendChild(msg);
    return msg;
  }

  /* ---------------- textures ---------------- */
  function radialTexture(inner, outer, size) {
    const s = size || 128; /* size resolved once — gradient coords must never be NaN */
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.45, inner);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    return new THREE.CanvasTexture(c);
  }

  /* delicate butterfly membrane: white core → pink → lilac, soft speckles */
  function wingTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 8, 128, 132, 150);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.38, 'rgba(250,206,224,0.72)');
    grad.addColorStop(0.7, 'rgba(206,187,238,0.5)');
    grad.addColorStop(1, 'rgba(255,231,243,0.10)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 105;
      g.beginPath();
      g.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 0.8 + Math.random() * 1.6, 0, Math.PI * 2);
      g.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  /* ============================================================
     THE FAIRY — sculpted in real 3D with a joint hierarchy.
     Local space: upright along +Y, face toward +Z, ~96 units tall.
     ============================================================ */
  function buildProceduralFairy(scene) {
    const skin = new THREE.MeshStandardMaterial({ color: 0xffe9dc, roughness: 0.48, metalness: 0 });
    const skinDeep = new THREE.MeshStandardMaterial({ color: 0xf3c6a8, roughness: 0.52, metalness: 0 });
    const hairM = new THREE.MeshStandardMaterial({ color: 0x6b4234, roughness: 0.42, metalness: 0.02 });
    const bodiceM = new THREE.MeshStandardMaterial({ color: 0xe894b2, roughness: 0.4, metalness: 0.05 });
    const skirtM = new THREE.MeshStandardMaterial({ color: 0xffd6e4, roughness: 0.52, metalness: 0, side: THREE.DoubleSide });
    const tulleM = new THREE.MeshStandardMaterial({ color: 0xfff0f6, roughness: 0.55, metalness: 0, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    const petalM = new THREE.MeshStandardMaterial({ color: 0xffe4ee, roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
    const ribbonM = new THREE.MeshStandardMaterial({ color: 0xfff4f8, roughness: 0.42, metalness: 0 });
    const goldM = new THREE.MeshStandardMaterial({ color: 0xf2cf96, roughness: 0.35, metalness: 0.25, emissive: 0x3d2c12, emissiveIntensity: 0.4 });
    const gemM = new THREE.MeshStandardMaterial({ color: 0xff9ec4, roughness: 0.2, metalness: 0.1, emissive: 0xff6fa5, emissiveIntensity: 0.45 });
    const shoeM = new THREE.MeshStandardMaterial({ color: 0xf2b9cc, roughness: 0.36, metalness: 0.05 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x46262f, roughness: 0.35 });
    const irisM = new THREE.MeshStandardMaterial({ color: 0x8a5a46, roughness: 0.25 });
    const whiteM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushM = new THREE.MeshBasicMaterial({ color: 0xf7a8ba, transparent: true, opacity: 0.4 });
    const veinM = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
    const wTex = wingTexture();
    const wingM = new THREE.MeshBasicMaterial({ map: wTex, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    const haloTex = radialTexture('rgba(255,190,214,0.5)', 'rgba(255,190,214,0)', 128);
    const starTex = radialTexture('rgba(255,238,198,0.95)', 'rgba(236,203,124,0)', 128);

    const root = new THREE.Group();   /* world position + yaw + lean */
    const body = new THREE.Group();   /* pitch refinement + bob */
    root.add(body);

    /* ---- legs: slender, trailing behind in flight, pointe shoes ---- */
    function buildLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 3.2, 50.5, 0);
      hip.rotation.x = 0.5;
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(2.05, 12, 4, 10), skinDeep);
      thigh.position.y = -8;
      const knee = new THREE.Group();
      knee.position.y = -19.5;
      knee.rotation.x = -0.32;
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(1.62, 10, 4, 10), skinDeep);
      shin.position.y = -7;
      const ankle = new THREE.Group();
      ankle.position.y = -15.5;
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(2.05, 12, 10), shoeM);
      shoe.scale.set(1.12, 0.72, 2.0);
      shoe.position.set(0, -1.1, 2.1);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.28, 6, 16), ribbonM);
      strap.rotation.x = Math.PI * 0.5;
      strap.position.y = -0.4;
      ankle.add(shoe, strap);
      knee.add(shin, ankle);
      hip.add(thigh, knee);
      body.add(hip);
      return { hip: hip, knee: knee, ankle: ankle };
    }
    const legL = buildLeg(-1);
    const legR = buildLeg(1);

    /* ---- torso: soft skin under a satin bodice ---- */
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(5.0, 13, 6, 14), skin);
    torso.position.y = 66;
    body.add(torso);
    const bodicePts = [
      new THREE.Vector2(5.4, 77.5), new THREE.Vector2(6.4, 74.2), new THREE.Vector2(7.0, 70.2),
      new THREE.Vector2(6.6, 64.5), new THREE.Vector2(5.9, 59.2), new THREE.Vector2(5.7, 56.2)
    ];
    const bodice = new THREE.Mesh(new THREE.LatheGeometry(bodicePts, 26), bodiceM);
    body.add(bodice);
    const bodiceCap = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), bodiceM);
    bodiceCap.position.y = 77.6;
    bodiceCap.scale.set(1.9, 0.6, 1.4);
    body.add(bodiceCap);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 6.5, 10), skin);
    neck.position.y = 79.8;
    body.add(neck);
    [-1, 1].forEach(side => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(3.7, 12, 10), bodiceM);
      puff.position.set(side * 9.6, 76, 0);
      body.add(puff);
    });

    /* ---- dress: skirt + tulle overskirt + petal hem + ribbon ---- */
    const dressGroup = new THREE.Group();
    body.add(dressGroup);
    const skirtPts = [
      new THREE.Vector2(5.8, 56.5), new THREE.Vector2(7.4, 50), new THREE.Vector2(11.5, 43),
      new THREE.Vector2(16.5, 37.5), new THREE.Vector2(19.5, 33.8), new THREE.Vector2(20.3, 33.2)
    ];
    const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtPts, 30), skirtM);
    dressGroup.add(skirt);
    const tullePts = [
      new THREE.Vector2(6.1, 57), new THREE.Vector2(8.0, 49), new THREE.Vector2(13.5, 41.5),
      new THREE.Vector2(20.5, 34.5), new THREE.Vector2(23.5, 31.5), new THREE.Vector2(24.2, 31)
    ];
    const tulle = new THREE.Mesh(new THREE.LatheGeometry(tullePts, 30), tulleM);
    tulle.renderOrder = 1;
    dressGroup.add(tulle);
    const hemPetals = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.CircleGeometry(4.4, 10, 0, Math.PI * 0.78), petalM);
      petal.position.set(Math.sin(a) * 20.2, 33.4, Math.cos(a) * 20.2);
      petal.rotation.y = a;
      petal.rotation.x = -1.3;
      petal.userData.baseRx = -1.3;
      petal.userData.phase = i * 0.8;
      hemPetals.push(petal);
      dressGroup.add(petal);
    }
    const waist = new THREE.Mesh(new THREE.TorusGeometry(5.9, 0.75, 8, 24), ribbonM);
    waist.rotation.x = Math.PI * 0.5;
    waist.position.y = 56.2;
    dressGroup.add(waist);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), gemM);
    gem.position.set(0, 56.4, 6.3);
    dressGroup.add(gem);
    const ribbonTails = [];
    [-1, 1].forEach(side => {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.6, 0.35), ribbonM);
      tail.position.set(side * 1.7, 53.6, 5.9);
      tail.rotation.z = side * -0.14;
      tail.userData.side = side;
      ribbonTails.push(tail);
      dressGroup.add(tail);
    });

    /* ---- arms: elegant, one holds the star wand ---- */
    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 9.6, 75.6, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(1.85, 9, 4, 10), skin);
      upper.position.y = -6.2;
      const elbow = new THREE.Group();
      elbow.position.y = -12.8;
      elbow.rotation.x = -0.22;
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 8, 4, 10), skin);
      fore.position.y = -5.4;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(2.05, 12, 10), skinDeep);
      hand.scale.set(0.85, 1.15, 0.6);
      hand.position.y = -12.2;
      elbow.add(fore, hand);
      shoulder.add(upper, elbow);
      body.add(shoulder);
      return { shoulder: shoulder, elbow: elbow, hand: hand, side: side, wandStar: null };
    }
    const armL = buildArm(-1);
    const armR = buildArm(1);
    armL.shoulder.rotation.z = -0.3;
    armR.shoulder.rotation.z = 0.3;
    /* the wand, in her right hand */
    const wandStick = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 6.5, 8), goldM);
    wandStick.rotation.x = 0.85;
    wandStick.position.set(0, -14.5, 1.6);
    armR.elbow.add(wandStick);
    const wandStar = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true, opacity: 0.9, depthWrite: false }));
    wandStar.scale.setScalar(6);
    wandStar.position.set(0, -17.5, 2.9);
    armR.elbow.add(wandStar);
    armR.wandStar = wandStar;

    /* ---- head: serene face, soft features ---- */
    const headGroup = new THREE.Group();
    headGroup.position.y = 88;
    body.add(headGroup);
    const head = new THREE.Mesh(new THREE.SphereGeometry(8, 26, 20), skin);
    head.scale.set(0.95, 1.05, 0.94);
    headGroup.add(head);
    [-1, 1].forEach(side => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), skin);
      ear.position.set(side * 7.7, -0.4, 0.3);
      ear.scale.set(0.6, 1, 0.8);
      headGroup.add(ear);
    });
    function buildEye(side) {
      const eye = new THREE.Group();
      eye.position.set(side * 2.85, 1.0, 7.0);
      const white = new THREE.Mesh(new THREE.SphereGeometry(1.85, 14, 12), whiteM);
      white.scale.set(1, 1.05, 0.5);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 10), irisM);
      iris.position.z = 0.82;
      iris.scale.set(1, 1.3, 0.55);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), darkM);
      pupil.position.z = 1.12;
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), whiteM);
      glint.position.set(0.45, 0.45, 1.28);
      const lash = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.14, 6, 16, Math.PI * 0.6), darkM);
      lash.position.set(0, 0.3, 0.55);
      lash.rotation.x = -0.45;
      lash.rotation.z = Math.PI * 0.2;
      eye.add(white, iris, pupil, glint, lash);
      headGroup.add(eye);
      return eye;
    }
    const eyeL = buildEye(-1);
    const eyeR = buildEye(1);
    [-1, 1].forEach(side => {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.36, 0.36), hairM);
      brow.position.set(side * 3.0, 4.4, 7.0);
      brow.rotation.z = side * -0.1;
      headGroup.add(brow);
      const blush = new THREE.Mesh(new THREE.CircleGeometry(1.3, 12), blushM);
      blush.position.set(side * 4.7, -2.1, 7.05);
      blush.rotation.set(-0.1, side * -0.55, 0);
      headGroup.add(blush);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 6), skin);
    nose.position.set(0, -1.4, 8.0);
    headGroup.add(nose);
    const mouthM = new THREE.MeshStandardMaterial({ color: 0xb26072, roughness: 0.3 });
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.15, 8, 18, Math.PI * 0.72), mouthM);
    mouth.position.set(0, -3.9, 7.4);
    mouth.rotation.z = Math.PI + (Math.PI - Math.PI * 0.72) / 2;
    mouth.rotation.x = -0.12;
    headGroup.add(mouth);

    /* ---- hair: cap, back volume, long swaying strands, face tendrils ---- */
    const hairGroup = new THREE.Group();
    headGroup.add(hairGroup);
    /* crown cap — stops above the brow line so the face stays visible */
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(8.85, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.34), hairM);
    hairCap.position.set(0, 0.8, -0.5);
    hairGroup.add(hairCap);
    /* side/back wrap — phi-limited so the front face window (63°..117°) is open */
    const hairWrap = new THREE.Mesh(new THREE.SphereGeometry(8.62, 24, 16, Math.PI * 0.65, Math.PI * 1.7, Math.PI * 0.3, Math.PI * 0.42), hairM);
    hairWrap.position.set(0, 0.2, -0.7);
    hairGroup.add(hairWrap);
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(8.55, 22, 16, Math.PI * 1.05, Math.PI * 1.9, Math.PI * 0.15, Math.PI * 0.6), hairM);
    hairBack.position.set(0, -0.8, -1.4);
    hairGroup.add(hairBack);
    const strands = [];
    function hairStrand(pts, radius, phase) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 7, false), hairM);
      tube.userData.phase = phase;
      strands.push(tube);
      hairGroup.add(tube);
      return tube;
    }
    [-1, 1].forEach(side => {
      hairStrand([
        new THREE.Vector3(side * 6.2, 6.2, -2.0), new THREE.Vector3(side * 7.6, -0.5, -4.8),
        new THREE.Vector3(side * 6.8, -12, -6.2), new THREE.Vector3(side * 5.2, -24, -5.4),
        new THREE.Vector3(side * 4.6, -33, -4.0)
      ], 2.0, 0.4 + (side > 0 ? 0 : 0.5));
      hairStrand([
        new THREE.Vector3(side * 4.4, 6.6, -3.4), new THREE.Vector3(side * 5.6, 0, -6.2),
        new THREE.Vector3(side * 4.6, -11, -7.0), new THREE.Vector3(side * 3.0, -22, -6.2),
        new THREE.Vector3(side * 2.4, -30, -5.0)
      ], 1.85, 1.1 + (side > 0 ? 0 : 0.5));
      hairStrand([
        new THREE.Vector3(side * 6.9, 5.5, 2.8), new THREE.Vector3(side * 8.1, -2, 3.4),
        new THREE.Vector3(side * 7.4, -12, 2.2), new THREE.Vector3(side * 6.4, -20, 1.2)
      ], 1.55, 1.9 + (side > 0 ? 0 : 0.5));
    });
    [-1, 1].forEach(side => {
      hairStrand([
        new THREE.Vector3(side * 1.6, 7.0, -2.6), new THREE.Vector3(side * 2.6, 0, -6.0),
        new THREE.Vector3(side * 2.5, -16, -6.8), new THREE.Vector3(side * 3.5, -30, -5.6)
      ], 1.9, 2.6 + (side > 0 ? 0 : 0.4));
    });

    /* ---- circlet with a small glowing gem ---- */
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(8.35, 0.27, 8, 26), goldM);
    circlet.position.set(0, 4.2, 0);
    circlet.rotation.x = -0.28;
    headGroup.add(circlet);
    const circletGem = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), gemM);
    circletGem.position.set(0, 4.4, 8.35);
    headGroup.add(circletGem);

    /* ---- butterfly wings: fore + hind lobes, independent roots ---- */
    function foreLobe(len, wid) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.bezierCurveTo(wid * 0.55, len * 0.18, wid * 1.02, len * 0.55, wid * 0.72, len * 0.92);
      sh.bezierCurveTo(wid * 0.45, len * 1.06, wid * 0.05, len * 0.99, 0, len * 0.86);
      sh.bezierCurveTo(-wid * 0.3, len * 0.62, -wid * 0.44, len * 0.26, 0, 0);
      return new THREE.ShapeGeometry(sh, 14);
    }
    function hindLobe(len, wid) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.bezierCurveTo(wid * 0.9, len * 0.1, wid * 0.95, len * 0.6, wid * 0.35, len * 0.95);
      sh.bezierCurveTo(wid * 0.05, len * 1.12, -wid * 0.45, len * 0.9, -wid * 0.5, len * 0.45);
      sh.bezierCurveTo(-wid * 0.5, len * 0.15, -wid * 0.25, 0, 0, 0);
      return new THREE.ShapeGeometry(sh, 12);
    }
    function buildWing(side, phase) {
      const wingRoot = new THREE.Group();
      wingRoot.position.set(side * 2.3, 74.5, -7.2);
      const fore = new THREE.Group();
      fore.rotation.z = side * -0.52;
      const foreMesh = new THREE.Mesh(foreLobe(30, 11.5), wingM);
      fore.add(foreMesh);
      const vGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 2, 0.05), new THREE.Vector3(0, 25, 0.05),
        new THREE.Vector3(0, 14, 0.05), new THREE.Vector3(5.4, 21, 0.05),
        new THREE.Vector3(0, 10, 0.05), new THREE.Vector3(-4.4, 18.5, 0.05)
      ]);
      fore.add(new THREE.LineSegments(vGeo, veinM));
      const hind = new THREE.Group();
      hind.rotation.z = side * -1.32;
      hind.position.set(side * 1.2, -1.8, -0.4);
      hind.add(new THREE.Mesh(hindLobe(19, 8), wingM));
      wingRoot.add(fore, hind);
      body.add(wingRoot);
      return { root: wingRoot, fore: fore, hind: hind, side: side, phase: phase };
    }
    const wingR = buildWing(1, 0);
    const wingL = buildWing(-1, 0.24);

    /* ---- magical glow ---- */
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0.5, depthWrite: false, depthTest: false }));
    halo.scale.setScalar(66);
    halo.position.set(0, 86, -11);
    halo.renderOrder = -1;
    body.add(halo);
    const glowLight = new THREE.PointLight(0xffd9e6, 0.65, 320, 2);
    glowLight.position.set(0, 78, 16);
    body.add(glowLight);

    scene.add(root);
    return {
      root: root, body: body, headGroup: headGroup, torso: torso,
      eyes: [eyeL, eyeR], hairGroup: hairGroup, strands: strands,
      dressGroup: dressGroup, hemPetals: hemPetals, ribbonTails: ribbonTails,
      armL: armL, armR: armR, legL: legL, legR: legR,
      wingL: wingL, wingR: wingR, halo: halo, glowLight: glowLight, wandStar: wandStar,
      wingMats: [wingM],
      materials: [skin, skinDeep, hairM, bodiceM, skirtM, tulleM, petalM, ribbonM, goldM, gemM, shoeM, darkM, irisM, whiteM, blushM, veinM, wingM, mouthM]
    };
  }

  /* ============================================================
     SPARKLE POOL — small fading sprites (reveal ring, trail,
     wand puffs, finale rain). Reused, never recreated.
     ============================================================ */
  function createSparkles(scene) {
    const tex = radialTexture('rgba(255,236,214,0.95)', 'rgba(234,203,121,0)', 128);
    const texPink = radialTexture('rgba(255,205,224,0.95)', 'rgba(241,175,197,0)', 128);
    const POOL = 30;
    const items = [];
    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.SpriteMaterial({ map: i % 2 ? tex : texPink, transparent: true, opacity: 0, depthWrite: false });
      const spr = new THREE.Sprite(mat);
      spr.visible = false;
      scene.add(spr);
      items.push({ spr: spr, vel: new THREE.Vector3(), life: 0, ttl: 1, size: 5 });
    }
    let cursor = 0;
    function spawn(pos, opts) {
      const o = opts || {};
      const s = items[cursor];
      cursor = (cursor + 1) % POOL;
      s.spr.visible = true;
      s.spr.position.copy(pos);
      s.size = (o.size || 4.5) + Math.random() * 2.5;
      s.spr.scale.setScalar(s.size);
      s.spr.material.opacity = o.opacity != null ? o.opacity : 0.9;
      s.vel.set((o.vx || 0) + (Math.random() - 0.5) * 24, (o.vy || 0) + (Math.random() - 0.5) * 22 + 6, (o.vz || 0) + (Math.random() - 0.5) * 12);
      s.life = 0;
      s.ttl = (o.ttl || 0.8) * (0.75 + Math.random() * 0.5);
    }
    function update(dt) {
      const dtS = dt / 1000;
      items.forEach(s => {
        if (!s.spr.visible) return;
        s.life += dtS;
        if (s.life >= s.ttl) { s.spr.visible = false; s.spr.material.opacity = 0; return; }
        s.vel.y -= 12 * dtS;
        s.vel.multiplyScalar(Math.max(0, 1 - 1.3 * dtS));
        s.spr.position.addScaledVector(s.vel, dtS);
        const k = s.life / s.ttl;
        s.spr.material.opacity = 0.9 * (1 - k);
        s.spr.scale.setScalar(s.size * (1 + k * 0.35));
      });
    }
    function dispose() { items.forEach(s => s.spr.material.dispose()); }
    return { spawn: spawn, update: update, dispose: dispose };
  }

  /* ============================================================
     OPTIONAL RIGGED GLB — if assets/models/fairy.glb exists and
     is rigged, its skeleton drives the character. Honest status:
     absent → the sculpted fairy above stays in charge.
     ============================================================ */
  function attachGLBIfAvailable(parts, scene, onResult) {
    let settled = false;
    const finish = ok => { if (!settled) { settled = true; onResult(ok); } };
    const timeout = window.setTimeout(() => finish(false), 4500);
    try {
      new GLTFLoader().load('assets/models/fairy.glb', gltf => {
        window.clearTimeout(timeout);
        try {
          const model = gltf.scene;
          const clips = gltf.animations || [];
          const box = new THREE.Box3().setFromObject(model);
          const h = Math.max(0.001, box.max.y - box.min.y);
          model.scale.setScalar(90 / h);
          const box2 = new THREE.Box3().setFromObject(model);
          const cy = (box2.min.y + box2.max.y) * 0.5;
          model.position.y -= cy;
          let hasWingBones = false;
          model.traverse(o => { if (o.isBone && /wing/i.test(o.name || '')) hasWingBones = true; });
          parts.wingL.root.visible = !hasWingBones;
          parts.wingR.root.visible = !hasWingBones;
          const useClips = clips.length > 0;
          scene.add(model);
          let mixer = null, actions = {};
          if (useClips) {
            mixer = new THREE.AnimationMixer(model);
            const pick = re => clips.find(c => re.test((c.name || '').toLowerCase()));
            const make = (clip, name) => {
              if (!clip) return;
              const a = mixer.clipAction(clip);
              a.play();
              actions[name] = a;
            };
            make(pick(/fly|glide|move/), 'fly');
            make(pick(/idle|hover|float/), 'idle');
            if (!actions.fly && clips[0]) make(clips[0], 'fly');
            parts.body.children.forEach(ch => {
              if (ch !== parts.wingL.root && ch !== parts.wingR.root && ch !== parts.halo && !ch.isLight) ch.visible = false;
            });
          }
          status.glb = true;
          status.clips = clips.map(c => c.name || 'clip');
          status.mode = useClips ? 'glb+clips' : 'glb';
          finish({ model: model, mixer: mixer, actions: actions, useClips: useClips });
        } catch (e) { finish(false); }
      }, undefined, () => { window.clearTimeout(timeout); finish(false); });
    } catch (e) { window.clearTimeout(timeout); finish(false); }
  }

  /* ============================================================
     MAIN CONTROLLER — one canvas, one loop, zero scroll listeners
     ============================================================ */
  function startSystem(section, timelineBox, items) {
    injectStyles();
    labelChapters(items);
    const finalMsg = ensureFinalMessage(section);

    const canvas = document.createElement('canvas');
    canvas.className = 'fairy3d-canvas';
    canvas.id = 'fairy3dCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
      renderer.setClearColor(0x000000, 0);
    } catch (e) {
      status.webgl = false;
      status.mode = 'webgl-unavailable';
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(es => es.forEach(en => {
          if (en.isIntersecting) { finalMsg.classList.add('show'); io.disconnect(); }
        }), { threshold: 0.4 });
        io.observe(finalMsg);
      } else finalMsg.classList.add('show');
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 1, 8000);
    scene.add(new THREE.HemisphereLight(0xfff6f2, 0xc9a2b0, 1.2));
    const sun = new THREE.DirectionalLight(0xfff2e6, 1.3);
    sun.position.set(220, 320, 420);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xffd9e4, 0.55);
    rim.position.set(-260, -140, 260);
    scene.add(rim);

    let vw = 1, vh = 1, camDist = 1000, pxScale = 1.3;
    function resize() {
      vw = Math.max(1, window.innerWidth);
      vh = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile() ? 1.35 : 1.6);
      renderer.setPixelRatio(dpr);
      renderer.setSize(vw, vh, false);
      camera.aspect = vw / vh;
      camDist = (vh * 0.5) / Math.tan((camera.fov * 0.5) * Math.PI / 180);
      camera.position.set(0, 0, camDist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      pxScale = clamp(vh * (isMobile() ? 0.14 : 0.165), 85, 170) / 96;
      collectRoute();
      if (staticMode) renderStatic();
    }

    /* hearts: host = document.body so the z-0 fixed canvas paints
       above plain section backgrounds everywhere on the route,
       while z-1 photographs still cover it (hearts emerge from
       BEHIND the photos) and the fairy canvas (z-5) flies on top */
    const hearts = createHeartsSystem({ host: document.body, reducedMotion: reduceMotion });
    const sparks = createSparkles(scene);

    const parts = buildProceduralFairy(scene);
    parts.root.visible = false; /* hidden until Chapter 18 */
    let glb = null;
    attachGLBIfAvailable(parts, scene, res => { glb = res; });
    status.mode = 'procedural';
    status.chapters = items.length;

    /* ---------------- route: Chapter 18 → the final section ---------------- */
    const route = [];
    const q = s => document.querySelector(s);
    const qa = s => Array.from(document.querySelectorAll(s));
    let lastDocH = -1, lastRevealHidden = null;

    /* the site JS may swap/hide anchors after load (e.g. the final photo
       placeholder is display:none once the real photo is placed) —
       pick the first anchor that is actually rendered */
    function firstVisible(sels) {
      for (let i = 0; i < sels.length; i++) {
        const el = q(sels[i]);
        if (el && el.getBoundingClientRect().height > 2) return el;
      }
      return null;
    }

    function pageCenterY(el) {
      let y = 0, n = el;
      while (n) { y += n.offsetTop; n = n.offsetParent; }
      return y + el.getBoundingClientRect().height * 0.5;
    }

    function addWaypoint(el, burstEl, side, big) {
      if (!el) return;
      const target = burstEl || el;
      const r = target.getBoundingClientRect();
      if (r.height < 2) return; /* display:none / collapsed anchor — never let it collapse the route */
      const cx = r.left + r.width * 0.5 + window.scrollX;
      const cy = pageCenterY(target);
      const off = isMobile() ? 34 : 66;
      const half = Math.max(26, r.width * 0.5);
      const hx = clamp(cx + side * (half + off), 46, Math.max(46, vw - 46));
      route.push({ el: el, burstEl: burstEl, cx: cx, cy: cy, hx: hx, big: !!big, done: false });
    }

    function collectRoute() {
      route.length = 0;
      /* 1 — the Chapter 18 photograph (reveal happens here); re-queried
         live so a DOM rebuild by the site script can never strand us
         with detached nodes */
      const liveItems = qa('.timeline-item');
      const item18 = liveItems[17] || items[17];
      if (item18 && item18.isConnected) addWaypoint(item18, item18.querySelector('.timeline-memory-photo') || item18, -1, false);
      /* 2 — end of the timeline */
      addWaypoint(q('.timeline-end'), null, 1, false);
      /* 3+4 — the two portrait frames */
      const frames = qa('#portraits .portrait-frame');
      if (frames[0]) addWaypoint(frames[0], null, -1, false);
      if (frames[1]) addWaypoint(frames[1], null, 1, false);
      /* 5 — the photo bridge */
      addWaypoint(q('.photo-bridge'), null, -1, false);
      /* 6 — the letters */
      const letters = qa('#letters .letter-card').filter(c => !c.hidden);
      addWaypoint(letters[0] || q('#letters'), null, 1, false);
      /* 7 — the gift box (big burst) */
      addWaypoint(q('#giftBox'), null, -1, true);
      /* 8 — the gift reveal, only once it is unlocked */
      const gr = q('#giftReveal');
      if (gr && !gr.hidden) addWaypoint(gr.querySelector('.reveal-content') || gr, null, 1, false);
      /* 9 — the final photo (big burst + wave). The placeholder is
         display:none once the real photo is placed, so prefer it only
         while visible, then the photo itself, then the copy block. */
      const fin = firstVisible(['#finalPhotoPlaceholder', '#finalPhoto']) || q('.final-copy') || q('#finale');
      addWaypoint(fin, null, -1, true);
      status.waypoints = route.length;
    }

    /* Catmull-Rom through the waypoint hover points, in page space */
    const pathPt = { x: 0, y: 0 };
    function evalPath(u) {
      const P = route;
      const n = P.length;
      if (!n) { pathPt.x = 0; pathPt.y = 0; return pathPt; }
      if (u <= P[0].cy) { pathPt.x = P[0].hx; pathPt.y = P[0].cy; return pathPt; }
      if (u >= P[n - 1].cy) { pathPt.x = P[n - 1].hx; pathPt.y = P[n - 1].cy; return pathPt; }
      let i = 0;
      while (i < n - 2 && u >= P[i + 1].cy) i++;
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
      const span = Math.max(1, p2.cy - p1.cy);
      const t = clamp((u - p1.cy) / span, 0, 1);
      const t2 = t * t, t3 = t2 * t;
      pathPt.x = 0.5 * (2 * p1.hx + (-p0.hx + p2.hx) * t + (2 * p0.hx - 5 * p1.hx + 4 * p2.hx - p3.hx) * t2 + (-p0.hx + 3 * p1.hx - 3 * p2.hx + p3.hx) * t3);
      pathPt.y = 0.5 * (2 * p1.cy + (-p0.cy + p2.cy) * t + (2 * p0.cy - 5 * p1.cy + 4 * p2.cy - p3.cy) * t2 + (-p0.cy + 3 * p1.cy - 3 * p2.cy + p3.cy) * t3);
      return pathPt;
    }

    /* ---------------- flight state ---------------- */
    const pos = new THREE.Vector3(0, 0, 26);
    const prevPos = new THREE.Vector3();
    const target = new THREE.Vector3();
    const velEst = new THREE.Vector3();
    const handPos = new THREE.Vector3();
    let revealed = false, revealK = 0, finalShown = false;
    let yawCur = 0.12, leanCur = 0, pitchCur = 0;
    let flapPhase = Math.random() * 6.283;
    let blinkAt = 2600, blinkT = -1;
    let gT = 0;                 /* wand-gesture countdown */
    let idleT = 0;              /* time parked at the finale */
    let finWaveDone = false;
    let trailAt = 0, glowEl = null, glowTimer = 0;
    let rafId = 0, lastT = 0, running = false, disposed = false;
    const staticMode = reduceMotion;

    /* "reached Chapter 18" = the 18th photo center rises to ~72% of the viewport */
    function showAtU() { return route.length ? route[0].cy - vh * 0.22 : Infinity; }

    function fireWaypoint(w) {
      const el = w.burstEl || w.el;
      const r = el.getBoundingClientRect();
      if (hearts) hearts.burst(r, { big: w.big });
      el.classList.add('fairy-photo-glow');
      if (glowEl && glowEl !== el) glowEl.classList.remove('fairy-photo-glow');
      glowEl = el;
      window.clearTimeout(glowTimer);
      glowTimer = window.setTimeout(() => el.classList.remove('fairy-photo-glow'), 1900);
      gT = 1.15;
      parts.armR.elbow.getWorldPosition(handPos);
      handPos.y -= 10 * parts.root.scale.x;
      for (let k = 0; k < 8; k++) {
        sparks.spawn(handPos, { vx: (Math.random() - 0.5) * 60, vy: 26 + Math.random() * 40, size: 4, ttl: 0.9 });
      }
      if (route.indexOf(w) === route.length - 1 && !finWaveDone) {
        finWaveDone = true;
        window.setTimeout(() => {
          if (!disposed && hearts) hearts.burst(el.getBoundingClientRect(), { big: true, count: isMobile() ? 14 : 22 });
        }, 1900);
      }
    }

    function spawnRevealRing() {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        sparks.spawn(pos, { vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, size: 5, ttl: 1.1, opacity: 0.95 });
      }
    }

    /* ---------------- per-frame character animation ---------------- */
    function animateFairy(dtS, now) {
      const flying = clamp(velEst.length() / 300, 0, 1);
      /* independent butterfly flapping (left/right phase offset + lagged lobes) */
      const hz = 2.3 + flying * 0.7;
      flapPhase += hz * Math.PI * 2 * dtS;
      const amp = lerp(0.42, 0.62, flying);
      const fR = Math.sin(flapPhase), fL = Math.sin(flapPhase + 0.24);
      parts.wingR.root.rotation.y = 0.5 + fR * 0.52 * amp;
      parts.wingL.root.rotation.y = -(0.5 + fL * 0.52 * amp);
      parts.wingR.root.rotation.z = 0.1 + Math.sin(flapPhase * 0.5 + 1) * 0.06;
      parts.wingL.root.rotation.z = -(0.1 + Math.sin(flapPhase * 0.5 + 1.3) * 0.06);
      parts.wingR.fore.rotation.z = -0.52 + Math.sin(flapPhase - 0.4) * 0.12;
      parts.wingL.fore.rotation.z = 0.52 - Math.sin(flapPhase - 0.45) * 0.12;
      parts.wingR.hind.rotation.z = -1.32 + Math.sin(flapPhase - 0.7) * 0.16;
      parts.wingL.hind.rotation.z = 1.32 - Math.sin(flapPhase - 0.75) * 0.16;

      /* breathing + magical glow */
      parts.torso.scale.y = 1 + Math.sin(now * 0.0021) * 0.02;
      parts.halo.material.opacity = (0.4 + Math.sin(now * 0.0023) * 0.09) * clamp(revealK * 1.6, 0, 1);
      parts.wandStar.material.opacity = 0.9 * clamp(revealK * 1.6, 0, 1);
      parts.wandStar.scale.setScalar(5.6 + Math.sin(now * 0.004) * 0.8);

      /* blink */
      if (blinkT < 0 && now > blinkAt) { blinkT = 0; blinkAt = now + 2600 + Math.random() * 2800; }
      if (blinkT >= 0) {
        blinkT += dtS * 1000;
        const k = blinkT / 130;
        const lidY = k < 0.5 ? 1 - easeOut(k * 2) * 0.9 : 0.1 + easeOut((k - 0.5) * 2) * 0.9;
        parts.eyes.forEach(e => { e.scale.y = clamp(lidY, 0.08, 1); });
        if (blinkT > 130) { blinkT = -1; parts.eyes.forEach(e => { e.scale.y = 1; }); }
      }

      /* hair + dress secondary motion (lags behind velocity) */
      parts.hairGroup.rotation.z = lerp(parts.hairGroup.rotation.z, clamp(-velEst.x * 0.0012, -0.28, 0.28) + Math.sin(now * 0.0019) * 0.035, 0.08);
      parts.hairGroup.rotation.x = lerp(parts.hairGroup.rotation.x, clamp(-velEst.y * 0.0009, -0.22, 0.22), 0.08);
      parts.strands.forEach(str => {
        str.rotation.x = Math.sin(now * 0.0021 + str.userData.phase) * 0.05;
        str.rotation.z = Math.sin(now * 0.0016 + str.userData.phase * 1.3) * 0.045;
      });
      parts.dressGroup.rotation.z = lerp(parts.dressGroup.rotation.z, clamp(-velEst.x * 0.0009, -0.22, 0.22) + Math.sin(now * 0.0018) * 0.03, 0.09);
      parts.dressGroup.rotation.x = lerp(parts.dressGroup.rotation.x, clamp(velEst.y * 0.0007, -0.16, 0.16), 0.09);
      parts.hemPetals.forEach(p => { p.rotation.x = p.userData.baseRx + Math.sin(now * 0.0026 + p.userData.phase) * 0.12; });
      parts.ribbonTails.forEach(r => { r.rotation.z = r.userData.side * -0.14 + Math.sin(now * 0.003 + r.userData.side) * 0.15; });

      /* arms: idle sway; the wand hand rises when a heart is released */
      parts.armL.shoulder.rotation.z = -0.3 + Math.sin(now * 0.0021) * 0.05;
      parts.armL.elbow.rotation.x = -0.22 + Math.sin(now * 0.0024 + 1) * 0.04;
      if (gT > 0) {
        const p = 1.15 - gT;
        const rise = easeOut(clamp(p / 0.3, 0, 1));
        const fall = easeInOut(clamp((p - 0.85) / 0.3, 0, 1));
        const g = rise * (1 - fall);
        parts.armR.shoulder.rotation.x = 0.06 - 1.75 * g;
        parts.armR.shoulder.rotation.z = 0.3 + 0.25 * g;
        parts.armR.elbow.rotation.x = -0.22 - 0.35 * g + Math.sin(now * 0.02) * 0.28 * g;
        parts.wandStar.scale.setScalar(5.6 + 3.2 * g * (0.6 + 0.4 * Math.sin(now * 0.012)));
      } else {
        parts.armR.shoulder.rotation.x = lerp(parts.armR.shoulder.rotation.x, 0.06 + Math.sin(now * 0.0023) * 0.05, 0.1);
        parts.armR.shoulder.rotation.z = lerp(parts.armR.shoulder.rotation.z, 0.3, 0.1);
        parts.armR.elbow.rotation.x = lerp(parts.armR.elbow.rotation.x, -0.22, 0.1);
      }

      /* legs trail gently behind the flight */
      parts.legL.hip.rotation.x = 0.5 + Math.sin(flapPhase * 0.5) * 0.08;
      parts.legR.hip.rotation.x = 0.5 - Math.sin(flapPhase * 0.5) * 0.08;
      parts.legL.knee.rotation.x = -0.32 + Math.sin(flapPhase * 0.5) * 0.05;
      parts.legR.knee.rotation.x = -0.32 - Math.sin(flapPhase * 0.5) * 0.05;

      /* rigged GLB mixer, if a model ever ships */
      if (glb && glb.mixer) {
        const act = glb.actions;
        if (act.fly && act.idle) {
          act.fly.weight = lerp(act.fly.weight, flying > 0.3 ? 1 : 0, 0.08);
          act.idle.weight = lerp(act.idle.weight, flying > 0.3 ? 0 : 1, 0.08);
        }
        glb.mixer.update(dtS);
      }
    }

    /* ---------------- orientation, banking, gaze, bob ---------------- */
    function applyPose(now) {
      parts.root.position.copy(pos);
      const sf = clamp(velEst.length() / 260, 0, 1);
      yawCur = lerp(yawCur, clamp(velEst.x * 0.0035, -0.85, 0.85) * sf + 0.12, 0.08);
      leanCur = lerp(leanCur, clamp(-velEst.x * 0.002, -0.4, 0.4) * sf, 0.09);
      pitchCur = lerp(pitchCur, clamp(-velEst.y * 0.001, -0.22, 0.22), 0.09);
      parts.root.rotation.y = yawCur;
      parts.root.rotation.z = leanCur;
      parts.body.rotation.x = pitchCur;
      parts.body.position.set(Math.sin(now * 0.0009) * 2.2, Math.sin(now * 0.0016) * 3.2, Math.sin(now * 0.0012) * 1.8);
      /* gaze toward the next waypoint on the route */
      const sy = window.scrollY || 0;
      const u = sy + vh * 0.5;
      let nxt = route[route.length - 1];
      for (let i = 0; i < route.length; i++) { if (route[i].cy > u) { nxt = route[i]; break; } }
      if (nxt) {
        const dx = (nxt.cx - vw * 0.5) - pos.x;
        const dy = (vh * 0.5 - (nxt.cy - sy)) - pos.y;
        parts.headGroup.rotation.y = lerp(parts.headGroup.rotation.y, clamp(dx * 0.003, -0.5, 0.5), 0.06);
        parts.headGroup.rotation.x = lerp(parts.headGroup.rotation.x, clamp(-dy * 0.002, -0.3, 0.3), 0.06);
      }
    }

    /* ---------------- main loop (single rAF, zero scroll listeners) ---------------- */
    function frame(now) {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(50, now - (lastT || now));
      lastT = now;
      if (document.hidden) return;
      if (document.body.classList.contains('motion-paused')) { renderer.render(scene, camera); return; }
      const dtS = Math.max(0.001, dt / 1000);
      const sy = window.scrollY || 0;
      const u = sy + vh * 0.5;
      const showAt = showAtU();

      /* completely hidden before Chapter 18 — the canvas stays clear */
      if (!revealed) {
        if (u >= showAt && route.length >= 3) {
          revealed = true; revealK = 0; status.state = 'revealing';
          const p0 = evalPath(showAt);
          pos.set(p0.x - vw * 0.5, vh * 0.5 - (p0.y - sy), 26);
          prevPos.copy(pos);
          spawnRevealRing();
        } else {
          if (parts.root.visible) { parts.root.visible = false; renderer.clear(); }
          return;
        }
      }
      if (u < showAt - vh * 0.1) {
        /* reverse scroll back before Chapter 18: clean, graceful hide */
        revealed = false; parts.root.visible = false; renderer.clear();
        status.state = 'hidden'; status.progress = 0;
        route.forEach(w => { w.done = false; });
        finWaveDone = false;
        return;
      }

      revealK = Math.min(1, revealK + dt / 1400);
      parts.root.visible = true;
      if (revealK >= 1 && !finalShown) { finalShown = true; finalMsg.classList.add('show'); }

      /* scroll-synced target: spline + gentle float + finale drift */
      const p = evalPath(u);
      const lastW = route[route.length - 1];
      /* the page cannot scroll the final anchor past viewport centre —
         treat document end as "route complete" too */
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
      const atEnd = u >= lastW.cy - vh * 0.05 || sy >= maxScroll - 4;
      let driftX = 0, driftY = 0;
      if (atEnd) { /* tolerate the end-of-page scroll clamp */
        idleT += dtS;
        const wgt = clamp((idleT - 0.6) / 1.4, 0, 1);
        driftX = Math.cos(idleT * 1.55) * 42 * wgt;
        driftY = Math.sin(idleT * 1.55) * 24 * wgt;
      } else idleT = 0;
      target.set(
        p.x - vw * 0.5 + Math.sin(now * 0.0011) * 3 + driftX,
        /* screen-space clamp: at the route extremes the anchor can sit
           near/above the viewport edge (page footer, reveal start) —
           keep her gliding in the middle band so she is always seen */
        clamp(vh * 0.5 - (p.y - sy) + Math.sin(now * 0.0017) * 5 + driftY, vh * 0.14, vh * 0.86),
        26 + Math.sin(now * 0.0013) * 2
      );

      /* critically-damped spring — no jumps, scroll-locked, reverse-safe */
      prevPos.copy(pos);
      pos.lerp(target, 1 - Math.exp(-dtS * 6));
      velEst.set((pos.x - prevPos.x) / dtS, (pos.y - prevPos.y) / dtS, 0);

      parts.root.scale.setScalar(pxScale * Math.max(0.02, easeOutBack(revealK)));

      applyPose(now);
      animateFairy(dtS, now);
      sparks.update(dt);

      /* hearts: released when SHE reaches each image; re-armed on reverse scroll.
         The last waypoint uses a wider trigger because the page-end scroll
         clamp can stop the anchor just short of the usual threshold. */
      route.forEach((w, wi) => {
        const trig = (wi === route.length - 1) ? w.cy - vh * 0.34 : w.cy - vh * 0.22;
        const ax = w.cx - vw * 0.5;
        const ay = vh * 0.5 - (w.cy - sy);
        const d = Math.hypot(pos.x - ax, pos.y - ay);
        if (!w.done && u >= trig && d < 230 && revealK > 0.5) { w.done = true; fireWaypoint(w); }
        else if (w.done && u < w.cy - vh * 0.7) w.done = false;
      });

      /* sparkle trail while genuinely flying */
      if (velEst.length() > 140 && now - trailAt > (isMobile() ? 120 : 70)) {
        trailAt = now;
        sparks.spawn(pos, { vx: -velEst.x * 0.1, vy: -velEst.y * 0.1, size: 3.6, ttl: 0.7, opacity: 0.8 });
      }

      status.progress = clamp((u - route[0].cy) / Math.max(1, lastW.cy - route[0].cy), 0, 1);
      status.state = revealK < 1 ? 'revealing' : (atEnd ? 'finale' : 'flying');
      /* live telemetry — screen-space position of the character */
      status.px = Number.isFinite(pos.x) ? Math.round(pos.x + vw * 0.5) : 'NaN';
      status.py = Number.isFinite(pos.y) ? Math.round(vh * 0.5 - pos.y) : 'NaN';
      status.ty = Number.isFinite(target.y) ? Math.round(vh * 0.5 - target.y) : 'NaN';
      status.visible = parts.root.visible;
      renderer.render(scene, camera);
    }

    /* ---- reduced motion: one elegant still beside the Chapter 18 photo ---- */
    function renderStatic() {
      if (!route.length) return;
      canvas.style.position = 'absolute';
      canvas.style.left = '0px';
      canvas.style.top = section.offsetTop + 'px';
      const w = Math.max(1, section.clientWidth), h = Math.max(1, section.scrollHeight);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const dist = (h * 0.5) / Math.tan((camera.fov * 0.5) * Math.PI / 180);
      camera.position.set(0, 0, dist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      const w0 = route[0].burstEl || route[0].el;
      const pr = w0.getBoundingClientRect();
      const sr = section.getBoundingClientRect();
      const x = (pr.right - sr.left + 76) - w * 0.5;
      const y = (pr.top - sr.top + pr.height * 0.4) - h * 0.5;
      pos.set(x, y, 26);
      velEst.set(0, 0, 0);
      revealed = true; revealK = 1;
      parts.root.visible = true;
      parts.root.scale.setScalar(pxScale);
      applyPose(performance.now());
      animateFairy(0.016, performance.now());
      renderer.render(scene, camera);
      status.state = 'static';
    }

    /* ---------------- lifecycle ---------------- */
    let watchId = 0;
    function onResize() { resize(); }
    function onLoad() { collectRoute(); if (staticMode) renderStatic(); }
    function onVis() {
      if (document.hidden) {
        if (running) { running = false; cancelAnimationFrame(rafId); rafId = 0; }
      } else if (!running && !disposed && !staticMode) {
        running = true; lastT = 0; rafId = requestAnimationFrame(frame);
      }
    }
    function watch() {
      /* recompute unconditionally — the live layout can shift at any
         time (photos/videos loading, gift reveal unlocking) and stale
         anchor positions would silently misplace the whole route */
      collectRoute();
    }
    function disposeAll() {
      if (disposed) return;
      disposed = true;
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.clearInterval(watchId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('load', onLoad);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', disposeAll);
      if (glowEl) glowEl.classList.remove('fairy-photo-glow');
      window.clearTimeout(glowTimer);
      if (hearts) hearts.dispose();
      sparks.dispose();
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    resize(); /* also runs collectRoute() the first time */
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('load', onLoad);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', disposeAll, { once: true });
    watchId = window.setInterval(watch, 2500);

    if (staticMode) {
      renderStatic();
      status.state = 'static';
    } else {
      running = true;
      rafId = requestAnimationFrame(frame);
      status.state = 'hidden';
    }
  }

  /* ============================================================
     BOOT — wait for the real timeline (18 chapters), then start
     ============================================================ */
  function boot(tries) {
    const section = document.querySelector('.timeline-section');
    const timelineBox = document.getElementById('timeline');
    const items = Array.from(document.querySelectorAll('.timeline-item'));
    if (section && timelineBox && items.length >= 18) {
      try { startSystem(section, timelineBox, items); }
      catch (e) { console.error('Fairy 3D failed to start', e); status.mode = 'error'; }
      return;
    }
    if ((tries || 0) < 24) window.setTimeout(() => boot((tries || 0) + 1), 350);
    else status.mode = 'timeline-not-found';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => boot(0), { once: true });
  else boot(0);
})();
