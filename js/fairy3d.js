/* ============================================================
   FAIRY 3D — the ULTIMATE 3D fairy journey (Three.js)
   Replaces the old SVG/CSS fairy with a genuine 3D character:

   - Real 3D fairy built from geometry: sculpted head, expressive
     eyes (blinking, looking at photos), swaying hair strands,
     fantasy dress with hem petals, jointed arms/legs, and TWO
     INDEPENDENT wing groups (near/far, fast natural flapping
     with per-wing variation — never a single rigid flap).
   - Optional rigged GLB support: if assets/models/fairy.glb is
     present it is loaded (GLTFLoader) and its skeleton clips
     drive the character; otherwise the procedural fairy is used
     and the status is reported honestly via window.__FAIRY3D.
   - Flight state machine:
       INTRO → TRAVEL → APPROACH → HOVER → INTERACT → (FINALE
       at age 18) → REST, with DEPART handled on scroll.
     Physics: acceleration/steering, banking into turns, pitch
     on climb, smooth easing — no teleporting, no sliding.
   - Destinations come from the REAL DOM: every timeline
     photograph/card rect (getBoundingClientRect) is converted
     to scene coordinates every frame. Nothing is hardcoded and
     scrolling is never hijacked (passive listeners only).
   - At every chapter the fairy hovers beside the photograph,
     looks at it, performs a small magic gesture, and 3D hearts
     (js/hearts3d.js) emerge from BEHIND that photograph.
   - AGE 18 finale: one orbit around the photo, a bigger heart
     wave, then the final message is revealed.
   - Performance: single fairy reused for all 18 chapters,
     pooled sparkles, capped DPR, rAF paused when hidden or the
     garden toggle is on, prefers-reduced-motion gets a static
     single-frame render. Everything disposes on teardown.

   v20261222-3d2 FIX: radialTexture() crashed with
   "Failed to execute 'createRadialGradient' ... non-finite"
   because the gradient used `size / 2` while `size` may be
   undefined (callers omit it and the canvas fell back to 128).
   The whole fairy system died at boot and never rendered.
   The size is now resolved once into `s` and used everywhere.

   v20261222-3d3 FIX: boot() passed a NodeList (from
   querySelectorAll) into startSystem(), whose chapter registry
   calls items.map(...) — NodeList has no .map, so the fairy
   crashed a second time right after registering 18 chapters
   ("TypeError: items.map is not a function"). The list is now
   converted with Array.from() before use.
   ============================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createHeartsSystem } from './hearts3d.js?v=20261222-3d1';

(function () {
  'use strict';
  if (document.documentElement.dataset.fairy3dInit === '1') return;
  document.documentElement.dataset.fairy3dInit = '1';

  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const isMobile = () => window.innerWidth < 650;
  const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const WORDS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN',
    'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN'];

  const status = { mode: 'boot', glb: false, clips: [], chapters: 0, state: 'boot', webgl: true };
  window.__FAIRY3D = status;

  /* ---------------- injected styles ---------------- */
  function injectStyles() {
    if (document.getElementById('fairy3dStyles')) return;
    const style = document.createElement('style');
    style.id = 'fairy3dStyles';
    style.textContent = [
      '.fairy3d-canvas{position:fixed;inset:0;width:100%;height:100%;margin:0;padding:0;z-index:5;pointer-events:none;display:block}',
      '.timeline-age-label{display:block;font:500 9px \'DM Sans\',sans-serif;letter-spacing:.32em;color:#a56a80;margin-top:6px;text-transform:uppercase;opacity:.9}',
      '.timeline-memory-photo.fairy-photo-glow{box-shadow:0 0 0 3px rgba(168,94,122,.5),0 16px 44px rgba(168,94,122,.30)!important}',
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
    const s = size || 128; /* FIX: resolve size once — gradient coords must never be NaN */
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.45, inner);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function wingTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 34, 6, 64, 60, 92);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.4, 'rgba(247,201,220,0.62)');
    grad.addColorStop(0.75, 'rgba(199,181,236,0.4)');
    grad.addColorStop(1, 'rgba(255,231,240,0.12)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  /* ============================================================
     PROCEDURAL FAIRY — a real 3D character assembled from
     geometry, with a full joint hierarchy for animation.
     Coordinates: upright along +Y, face toward +Z.
     ============================================================ */
  function buildProceduralFairy(scene) {
    const skin = new THREE.MeshStandardMaterial({ color: 0xffe3d2, roughness: 0.5, metalness: 0 });
    const skinDeep = new THREE.MeshStandardMaterial({ color: 0xf6c4a6, roughness: 0.55, metalness: 0 });
    const hairM = new THREE.MeshStandardMaterial({ color: 0x5b3a44, roughness: 0.45, metalness: 0 });
    const dressM = new THREE.MeshStandardMaterial({ color: 0xe08ea9, roughness: 0.46, metalness: 0.02 });
    const dressLightM = new THREE.MeshStandardMaterial({ color: 0xfbe3ec, roughness: 0.4, metalness: 0 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x3a222c, roughness: 0.35 });
    const irisM = new THREE.MeshStandardMaterial({ color: 0x6b4450, roughness: 0.25 });
    const shoeM = new THREE.MeshStandardMaterial({ color: 0xd9a23c, roughness: 0.35, metalness: 0.35 });
    const blushM = new THREE.MeshBasicMaterial({ color: 0xf2a3b4, transparent: true, opacity: 0.45 });
    const whiteM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const veinM = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
    const wTex = wingTexture();
    const wingM = new THREE.MeshBasicMaterial({
      map: wTex, transparent: true, opacity: 0.82,
      side: THREE.DoubleSide, depthWrite: false
    });
    const haloTex = radialTexture('rgba(255,190,212,0.55)', 'rgba(255,190,212,0)');
    const starTex = radialTexture('rgba(255,236,190,0.95)', 'rgba(234,203,121,0)');

    const root = new THREE.Group();          /* world position + lean */
    const body = new THREE.Group();          /* pitch/bank refinement */
    root.add(body);

    /* ---- legs (mostly hidden by the dress) ---- */
    function buildLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 2.4, -7, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(1.9, 6, 4, 10), skinDeep);
      thigh.position.y = -4.5;
      const knee = new THREE.Group();
      knee.position.y = -9;
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 5.5, 4, 10), skinDeep);
      shin.position.y = -4;
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 10), shoeM);
      shoe.scale.set(1, 0.65, 1.7);
      shoe.position.set(0, -8.4, 1.1);
      knee.add(shin, shoe);
      hip.add(thigh, knee);
      body.add(hip);
      return { hip: hip, knee: knee };
    }
    const legL = buildLeg(-1);
    const legR = buildLeg(1);

    /* ---- torso ---- */
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(4.6, 7.5, 6, 14), dressM);
    torso.position.y = 5.2;
    body.add(torso);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 2.4, 10), skin);
    neck.position.y = 10.6;
    body.add(neck);

    /* ---- dress: lathe bell + hem petals ---- */
    const dressPts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const y = 3.5 - t * 17;
      const r = 3.4 + Math.pow(t, 1.4) * 12.8 + Math.sin(t * Math.PI) * 0.7;
      dressPts.push(new THREE.Vector2(r, y));
    }
    const dressGroup = new THREE.Group();
    dressGroup.position.y = 1;
    const dress = new THREE.Mesh(new THREE.LatheGeometry(dressPts, 28), dressM);
    dressGroup.add(dress);
    const hemPetals = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.CircleGeometry(4.6, 10, 0, Math.PI * 0.8), dressLightM);
      petal.material = dressLightM;
      petal.position.set(Math.sin(a) * 13.2, -12.6, Math.cos(a) * 13.2);
      petal.rotation.set(-1.25, a, 0);
      petal.userData.phase = i * 0.9;
      hemPetals.push(petal);
      dressGroup.add(petal);
    }
    const waistBand = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.7, 8, 22), dressLightM);
    waistBand.rotation.x = Math.PI * 0.5;
    waistBand.position.y = 3.6;
    dressGroup.add(waistBand);
    body.add(dressGroup);

    /* ---- arms with elbow joints + star wand ---- */
    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 5.6, 9.2, 0);
      const sleeve = new THREE.Mesh(new THREE.ConeGeometry(2.7, 4, 12), dressLightM);
      sleeve.rotation.x = Math.PI;
      sleeve.position.y = -1.6;
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(1.7, 5.5, 4, 10), skin);
      upper.position.y = -4.6;
      const elbow = new THREE.Group();
      elbow.position.y = -9;
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(1.45, 5, 4, 10), skin);
      fore.position.y = -3.8;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(2.0, 12, 10), skinDeep);
      hand.position.y = -7.6;
      const wand = new THREE.Sprite(new THREE.SpriteMaterial({
        map: starTex, transparent: true, opacity: 0.9, depthWrite: false
      }));
      wand.scale.setScalar(7);
      wand.position.set(0, -9.4, 0.6);
      elbow.add(fore, hand, wand);
      shoulder.add(sleeve, upper, elbow);
      body.add(shoulder);
      return { shoulder: shoulder, elbow: elbow, hand: hand, wand: wand };
    }
    const armL = buildArm(-1);
    const armR = buildArm(1);
    armL.shoulder.rotation.z = 0.5; armL.shoulder.rotation.x = 0.18;
    armR.shoulder.rotation.z = -0.5; armR.shoulder.rotation.x = 0.18;
    armL.elbow.rotation.x = -0.28; armR.elbow.rotation.x = -0.28;

    /* ---- head with expressive face ---- */
    const headGroup = new THREE.Group();
    headGroup.position.y = 19.3;
    body.add(headGroup);
    const head = new THREE.Mesh(new THREE.SphereGeometry(8, 26, 20), skin);
    head.scale.set(1, 0.98, 0.94);
    headGroup.add(head);

    function buildEye(side) {
      const eye = new THREE.Group();
      eye.position.set(side * 3.1, 1.1, 6.9);
      const white = new THREE.Mesh(new THREE.SphereGeometry(2.25, 14, 12), whiteM);
      white.scale.set(1, 1.15, 0.55);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), irisM);
      iris.position.z = 0.95;
      iris.scale.set(1, 1.25, 0.5);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), darkM);
      pupil.position.z = 1.28;
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), whiteM);
      glint.position.set(0.5, 0.5, 1.4);
      eye.add(white, iris, pupil, glint);
      headGroup.add(eye);
      return eye;
    }
    const eyeL = buildEye(-1);
    const eyeR = buildEye(1);
    /* brows */
    [-1, 1].forEach(side => {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.5), hairM);
      brow.position.set(side * 3.2, 4.3, 7.1);
      brow.rotation.z = side * -0.12;
      headGroup.add(brow);
    });
    /* smile */
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.24, 8, 18, Math.PI * 0.8), darkM);
    mouth.position.set(0, -2.6, 7.5);
    mouth.rotation.z = Math.PI + (Math.PI - Math.PI * 0.8) / 2;
    mouth.rotation.x = -0.15;
    headGroup.add(mouth);
    /* blush + ears */
    [-1, 1].forEach(side => {
      const blush = new THREE.Mesh(new THREE.CircleGeometry(1.35, 12), blushM);
      blush.position.set(side * 4.7, -1.0, 6.7);
      blush.rotation.set(-0.12, side * -0.38, 0);
      headGroup.add(blush);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(1.35, 10, 8), skin);
      ear.position.set(side * 7.9, 0.1, 0.4);
      headGroup.add(ear);
    });

    /* ---- hair: cap + swaying strands + buns ---- */
    const hairGroup = new THREE.Group();
    headGroup.add(hairGroup);
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(8.7, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.6), hairM);
    hairCap.position.set(0, 0.8, -0.4);
    hairGroup.add(hairCap);
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(8.4, 22, 16, Math.PI * 1.15, Math.PI * 1.7, Math.PI * 0.42, Math.PI * 0.5), hairM);
    hairBack.position.set(0, 0.2, -0.5);
    hairGroup.add(hairBack);
    const strands = [];
    const strandDefs = [
      [-1, 1.95, 13.5, -4.5], [1, 1.95, 13.5, -4.5],
      [-1, 2.55, 11.5, -6.2], [1, 2.55, 11.5, -6.2],
      [-1, 3.1, 9.5, -7.4], [1, 3.1, 9.5, -7.4],
      [0, 3.3, 8.5, -8.2]
    ];
    strandDefs.forEach((d, idx) => {
      const side = d[0], a = d[1], len = d[2], z0 = d[3];
      const x0 = Math.sin(a) * 8.1 * (side === 0 ? 1 : side);
      const p0 = new THREE.Vector3(side * x0, 25.2, z0 + 2.5);
      const p1 = new THREE.Vector3(side * (x0 * 1.06 + 0.6), 25.2 - len * 0.45, z0 - 1.4);
      const p2 = new THREE.Vector3(side * (x0 * 0.96 - 0.5), 25.2 - len * 0.78, z0 - 2.2);
      const p3 = new THREE.Vector3(side * (x0 * 0.86 + 0.3), 25.2 - len, z0 - 1.6);
      const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 1.5, 7, false), hairM);
      tube.userData.phase = idx * 0.7;
      strands.push(tube);
      hairGroup.add(tube);
    });
    [-1, 1].forEach(side => {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(3.1, 14, 12), hairM);
      bun.position.set(side * 8.3, 7.0, -2.6);
      hairGroup.add(bun);
    });

    /* ---- wings: two independent root groups, two lobes each ---- */
    function wingLobe(len, wid) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.bezierCurveTo(wid, len * 0.30, wid * 0.92, len * 0.74, 0, len);
      sh.bezierCurveTo(-wid * 0.92, len * 0.74, -wid, len * 0.30, 0, 0);
      return new THREE.ShapeGeometry(sh, 14);
    }
    function buildWing(side) {
      const wingRoot = new THREE.Group();
      wingRoot.position.set(side * 2.0, 13.2, -6.4);
      wingRoot.rotation.y = side * 0.95;
      const lobeA = new THREE.Mesh(wingLobe(20.5, 8.6), wingM);
      lobeA.position.y = 0.5;
      const lobeB = new THREE.Mesh(wingLobe(13.5, 5.8), wingM);
      lobeB.position.y = -1.6;
      lobeB.rotation.z = side * -0.55;
      /* delicate veins */
      const vGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 2, 0.05), new THREE.Vector3(0, 17, 0.05),
        new THREE.Vector3(0, 9, 0.05), new THREE.Vector3(3.4, 13.5, 0.05),
        new THREE.Vector3(0, 8, 0.05), new THREE.Vector3(-3.4, 13, 0.05)
      ]);
      const veins = new THREE.LineSegments(vGeo, veinM);
      const holderA = new THREE.Group();
      holderA.add(lobeA, veins);
      const holderB = new THREE.Group();
      holderB.add(lobeB);
      wingRoot.add(holderA, holderB);
      body.add(wingRoot);
      return {
        root: wingRoot, holderA: holderA, holderB: holderB,
        side: side, phase: side > 0 ? 0 : 0.22
      };
    }
    const wingNear = buildWing(1);   /* right wing = near wing */
    const wingFar = buildWing(-1);

    /* ---- soft magic glow ---- */
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTex, transparent: true, opacity: 0.5, depthWrite: false, depthTest: false
    }));
    halo.scale.setScalar(64);
    halo.position.set(0, 12, -9);
    halo.renderOrder = -1;
    body.add(halo);

    const parts = {
      root: root, body: body, headGroup: headGroup,
      eyes: [eyeL, eyeR],
      hairGroup: hairGroup, strands: strands,
      dressGroup: dressGroup, hemPetals: hemPetals,
      armL: armL, armR: armR,
      legL: legL, legR: legR,
      wingNear: wingNear, wingFar: wingFar,
      halo: halo, materials: [skin, skinDeep, hairM, dressM, dressLightM, darkM, irisM, shoeM, blushM, whiteM, veinM, wingM]
    };
    scene.add(root);
    return parts;
  }

  /* ============================================================
     SPARKLE POOL — small fading sprites reused everywhere
     (flight trail, hand bursts, finale rain)
     ============================================================ */
  function createSparkles(scene) {
    const tex = radialTexture('rgba(255,236,214,0.95)', 'rgba(234,203,121,0)');
    const texPink = radialTexture('rgba(255,205,224,0.95)', 'rgba(241,175,197,0)');
    const POOL = 26;
    const items = [];
    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.SpriteMaterial({
        map: i % 2 ? tex : texPink, transparent: true, opacity: 0, depthWrite: false
      });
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
      s.vel.set((o.vx || 0) + (Math.random() - 0.5) * 34, (o.vy || 0) + (Math.random() - 0.5) * 30 + 8, (o.vz || 0) + (Math.random() - 0.5) * 18);
      s.life = 0;
      s.ttl = (o.ttl || 0.8) * (0.75 + Math.random() * 0.5);
    }
    function update(dt) {
      const dtS = dt / 1000;
      items.forEach(s => {
        if (!s.spr.visible) return;
        s.life += dtS;
        if (s.life >= s.ttl) { s.spr.visible = false; s.spr.material.opacity = 0; return; }
        s.vel.y -= 14 * dtS;
        s.vel.multiplyScalar(Math.max(0, 1 - 1.4 * dtS));
        s.spr.position.addScaledVector(s.vel, dtS);
        const k = s.life / s.ttl;
        s.spr.material.opacity = 0.9 * (1 - k);
        s.spr.scale.setScalar(s.size * (1 + k * 0.4));
      });
    }
    function dispose() { items.forEach(s => s.spr.material.dispose()); }
    return { spawn: spawn, update: update, dispose: dispose };
  }

  /* ============================================================
     OPTIONAL RIGGED GLB — if assets/models/fairy.glb exists and
     is rigged, its skeleton clips drive the character. Reported
     honestly: if it is absent the procedural fairy stays in
     charge and status.mode === 'procedural'.
     ============================================================ */
  function attachGLBIfAvailable(parts, scene, onResult) {
    let settled = false;
    const finish = ok => { if (!settled) { settled = true; onResult(ok); } };
    const timeout = window.setTimeout(() => finish(false), 6500);
    try {
      new GLTFLoader().load('assets/models/fairy.glb', gltf => {
        window.clearTimeout(timeout);
        try {
          const model = gltf.scene;
          const clips = gltf.animations || [];
          const box = new THREE.Box3().setFromObject(model);
          const h = Math.max(0.001, box.max.y - box.min.y);
          model.scale.setScalar(58 / h);
          const box2 = new THREE.Box3().setFromObject(model);
          const cy = (box2.min.y + box2.max.y) * 0.5;
          model.position.y -= cy;
          /* wings bones? if none, keep the procedural wings visible */
          let hasWingBones = false;
          model.traverse(o => { if (o.isBone && /wing/i.test(o.name || '')) hasWingBones = true; });
          parts.wingNear.root.visible = !hasWingBones;
          parts.wingFar.root.visible = !hasWingBones;
          /* hide the procedural body only when clips will animate the GLB */
          const useClips = clips.length > 0;
          scene.add(model);
          let mixer = null, actions = {};
          if (useClips) {
            mixer = new THREE.AnimationMixer(model);
            const pick = re => clips.find(c => re.test((c.name || '').toLowerCase()));
            const idle = pick(/idle|hover|float/), fly = pick(/fly|glide|move/), wave = pick(/wave|interact|cast/);
            const make = (clip, name) => {
              if (!clip) return;
              const a = mixer.clipAction(clip);
              a.play();
              actions[name] = a;
            };
            make(idle, 'idle'); make(fly, 'fly'); make(wave, 'wave');
            if (actions.idle) { actions.idle.timeScale = 1; }
          } else {
            /* rigged but clip-less: keep the procedural body hidden except wings,
               and say so honestly in the status */
            parts.body.children.forEach(ch => {
              if (ch !== parts.wingNear.root && ch !== parts.wingFar.root && ch !== parts.halo) ch.visible = false;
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
     MAIN CONTROLLER
     ============================================================ */
  function startSystem(section, timelineBox, items) {
    injectStyles();
    labelChapters(items);
    const finalMsg = ensureFinalMessage(section);

    /* fairy canvas lives inside the timeline section's stacking
       context (z 5) so she flies ABOVE the photographs while the
       hearts canvas below (in .timeline, z 0) emerges BEHIND them */
    const canvas = document.createElement('canvas');
    canvas.className = 'fairy3d-canvas';
    canvas.id = 'fairy3dCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    section.appendChild(canvas);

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
    scene.add(new THREE.HemisphereLight(0xfff6f2, 0xc9a2b0, 1.25));
    const sun = new THREE.DirectionalLight(0xfff2e6, 1.25);
    sun.position.set(220, 320, 420);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xffd9e4, 0.5);
    rim.position.set(-260, -120, 260);
    scene.add(rim);

    let vw = 1, vh = 1, camDist = 1000;
    function resize() {
      const mobile = isMobile();
      vw = Math.max(1, window.innerWidth);
      vh = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.35 : 1.6);
      renderer.setPixelRatio(dpr);
      renderer.setSize(vw, vh, false);
      camera.aspect = vw / vh;
      camDist = (vh * 0.5) / Math.tan((camera.fov * 0.5) * Math.PI / 180);
      camera.position.set(0, 0, camDist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      if (staticMode) renderStatic();
    }
    const worldX = px => px - vw * 0.5;
    const worldY = py => vh * 0.5 - py;

    const hearts = createHeartsSystem({ host: timelineBox, reducedMotion: reduceMotion });
    const sparks = createSparkles(scene);

    const parts = buildProceduralFairy(scene);
    parts.root.scale.setScalar(isMobile() ? 0.8 : 1);
    let glb = null;
    attachGLBIfAvailable(parts, scene, res => { glb = res; });
    status.mode = 'procedural';
    status.chapters = items.length;

    /* ---- chapter registry (real DOM anchors) ---- */
    const chapters = items.map((item, i) => ({
      item: item,
      photo: item.querySelector('.timeline-memory-photo'),
      side: i % 2 === 0 ? 1 : -1,
      interacted: false,
      lastGlow: 0
    }));

    /* ---- flight state ---- */
    let state = 'boot';
    let activeIdx = -1;
    const pos = new THREE.Vector3(0, 0, 30);
    const vel = new THREE.Vector3();
    const target = new THREE.Vector3();
    let yawCur = 0.15, leanCur = 0, pitchCur = 0;
    let flapPhase = Math.random() * 6.283;
    let blinkAt = 2.4, blinkT = -1;
    let hoverT = 0, interactT = 0, approachT = 0, introT = 0, finT = 0, departT = 0;
    let finBurstA = false, finBurstB = false, heartFired = false;
    let introSpawn = new THREE.Vector3();
    let lastScrollY = window.scrollY || 0, scrollVel = 0;
    let trailAt = 0, photoGlowEl = null, photoGlowTimer = 0;
    let rafId = 0, lastT = 0, running = false, disposed = false;
    const staticMode = reduceMotion;

    function setState(s) { state = s; status.state = s; hoverT = 0; interactT = 0; approachT = 0; }

    function anchorEl(ch) { return ch.photo || ch.item; }
    function anchorRect(ch) { return anchorEl(ch).getBoundingClientRect(); }

    function hoverPoint(ch, out) {
      const r = anchorRect(ch);
      const off = isMobile() ? 36 : 64;
      const x = ch.side > 0 ? (r.right + off) : (r.left - off);
      const y = r.top + r.height * 0.36;
      out.set(
        clamp(worldX(x), -vw * 0.5 + 40, vw * 0.5 - 40),
        clamp(worldY(y), -vh * 0.5 + 70, vh * 0.5 - 90),
        26
      );
      return r;
    }

    function pickActive() {
      const focus = vh * 0.44;
      let best = -1, bd = 1e9;
      for (let i = 0; i < chapters.length; i++) {
        const r = anchorRect(chapters[i]);
        if (r.bottom < -60 || r.top > vh + 60) continue;
        const d = Math.abs((r.top + r.height * 0.5) - focus);
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) return;
      if (activeIdx >= 0 && best !== activeIdx) {
        const rc = anchorRect(chapters[activeIdx]);
        const cd = Math.abs((rc.top + rc.height * 0.5) - focus);
        if (bd > cd - 42) best = activeIdx;
      }
      if (best !== activeIdx) {
        if (activeIdx >= 0) chapters[activeIdx].interacted = false;
        activeIdx = best;
        if (state !== 'intro' && state !== 'boot') setState('travel');
      }
    }

    /* ---- intro flight around the section heading ---- */
    function startIntro() {
      const title = section.querySelector('.section-heading .section-title');
      const r = title ? title.getBoundingClientRect() : section.getBoundingClientRect();
      introSpawn.set(clamp(r.right - vw * 0.5 + 60, 60, vw - 60), Math.min(r.top, vh * 0.35) - vh * 0.16, 40);
      pos.copy(introSpawn);
      vel.set(0, 0, 0);
      introT = 0;
      setState('intro');
    }

    /* ---- interactions ---- */
    function fireChapterMagic(ch, big) {
      const el = anchorEl(ch);
      const r = el.getBoundingClientRect();
      if (hearts) hearts.burst(r, { big: big });
      if (el.tagName === 'IMG' || ch.photo) {
        el.classList.add('fairy-photo-glow');
        if (photoGlowEl && photoGlowEl !== el) photoGlowEl.classList.remove('fairy-photo-glow');
        photoGlowEl = el;
        window.clearTimeout(photoGlowTimer);
        photoGlowTimer = window.setTimeout(() => el.classList.remove('fairy-photo-glow'), 1900);
      }
      /* sparkle puff at the wand hand */
      const handPos = new THREE.Vector3();
      parts.armR.elbow.getWorldPosition(handPos);
      handPos.y -= 8 * parts.root.scale.x;
      for (let k = 0; k < 9; k++) {
        sparks.spawn(handPos, { vx: (Math.random() - 0.5) * 60, vy: 30 + Math.random() * 40, size: 4, ttl: 0.9 });
      }
    }

    function showFinalMessage() { finalMsg.classList.add('show'); }
    if (staticMode && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(en => {
        if (en.isIntersecting) { showFinalMessage(); io.disconnect(); }
      }), { threshold: 0.4 });
      io.observe(finalMsg);
    }

    /* ---- per-frame procedural animation ---- */
    const flapSpeeds = { boot: 6.2, intro: 7.0, travel: 7.5, approach: 6.8, hover: 6.0, interact: 5.0, depart: 7.6, finale: 6.4, rest: 4.8 };
    function animateFairy(dt, t) {
      const st = state;
      /* independent wing flap with per-wing variation */
      const speedHz = (flapSpeeds[st] || 6.2) * (0.94 + 0.06 * Math.sin(t * 0.0006));
      flapPhase += speedHz * Math.PI * 2 * dt / 1000;
      const amp = st === 'hover' || st === 'rest' || st === 'interact' ? 0.62 : 0.86;
      const sN = Math.sin(flapPhase + parts.wingNear.phase);
      const sF = Math.sin(flapPhase + parts.wingFar.phase);
      parts.wingNear.root.rotation.z = sN * amp;
      parts.wingFar.root.rotation.z = sF * amp * 0.92;
      parts.wingNear.holderA.rotation.z = Math.sin(flapPhase - 0.35) * 0.16;
      parts.wingNear.holderB.rotation.z = Math.sin(flapPhase - 0.6) * 0.24;
      parts.wingFar.holderA.rotation.z = Math.sin(flapPhase - 0.35 - 0.1) * 0.14;
      parts.wingFar.holderB.rotation.z = Math.sin(flapPhase - 0.6 - 0.1) * 0.22;

      /* breathing + halo pulse */
      torso && (torso.scale.y = 1 + Math.sin(t * 0.0021) * 0.02);
      parts.halo.material.opacity = 0.42 + Math.sin(t * 0.0023) * 0.1;

      /* blink */
      if (blinkT < 0 && t > blinkAt) { blinkT = 0; blinkAt = t + 2600 + Math.random() * 2800; }
      if (blinkT >= 0) {
        blinkT += dt;
        const k = blinkT / 130;
        const sy = k < 0.5 ? 1 - easeOut(k * 2) * 0.9 : 0.1 + easeOut((k - 0.5) * 2) * 0.9;
        parts.eyes.forEach(e => { e.scale.y = clamp(sy, 0.08, 1); });
        if (blinkT > 130) { blinkT = -1; parts.eyes.forEach(e => { e.scale.y = 1; }); }
      }

      /* hair + dress secondary motion (lag behind acceleration) */
      const lag = clamp(-vel.x * 0.0016, -0.3, 0.3);
      parts.hairGroup.rotation.z = lerp(parts.hairGroup.rotation.z, lag + Math.sin(t * 0.0021) * 0.03, 0.08);
      parts.hairGroup.rotation.x = lerp(parts.hairGroup.rotation.x, clamp(-vel.y * 0.0011, -0.22, 0.22), 0.08);
      parts.strands.forEach(str => {
        str.rotation.x = Math.sin(t * 0.0022 + str.userData.phase) * 0.055;
        str.rotation.z = Math.sin(t * 0.0017 + str.userData.phase * 1.3) * 0.05;
      });
      parts.dressGroup.rotation.z = lerp(parts.dressGroup.rotation.z, clamp(-vel.x * 0.0011, -0.24, 0.24) + Math.sin(t * 0.0018) * 0.03, 0.09);
      parts.dressGroup.rotation.x = lerp(parts.dressGroup.rotation.x, clamp(vel.y * 0.0008, -0.18, 0.18), 0.09);
      parts.hemPetals.forEach(p => { p.rotation.z = Math.sin(t * 0.0026 + p.userData.phase) * 0.14; });

      /* idle arm sway; INTERACT raises the wand for the magic gesture */
      const idle = Math.sin(t * 0.0025) * 0.06;
      parts.armL.shoulder.rotation.z = 0.5 + idle;
      parts.armL.shoulder.rotation.x = 0.18 + Math.sin(t * 0.0021 + 1) * 0.05;
      if (state === 'interact') {
        const g = interactT;
        const raise = easeOut(clamp(g / 0.35, 0, 1)) * (1 - easeInOut(clamp((g - 1.1) / 0.4, 0, 1)));
        parts.armR.shoulder.rotation.x = 0.18 - 2.05 * raise;
        parts.armR.shoulder.rotation.z = -0.5 - 0.35 * raise;
        parts.armR.elbow.rotation.x = -0.28 - 0.5 * raise + Math.sin(g * 9) * 0.45 * raise;
        parts.armR.elbow.rotation.z = Math.sin(g * 11) * 0.3 * raise;
        parts.armR.wand.scale.setScalar(7 + 3.4 * raise * (0.6 + 0.4 * Math.sin(g * 12)));
        parts.headGroup.rotation.z = 0.12 * raise;
      } else {
        parts.armR.shoulder.rotation.z = lerp(parts.armR.shoulder.rotation.z, -0.5 - idle, 0.1);
        parts.armR.shoulder.rotation.x = lerp(parts.armR.shoulder.rotation.x, 0.18 + Math.sin(t * 0.0023) * 0.05, 0.1);
        parts.armR.elbow.rotation.x = lerp(parts.armR.elbow.rotation.x, -0.28, 0.1);
        parts.armR.elbow.rotation.z = lerp(parts.armR.elbow.rotation.z, 0, 0.1);
        parts.armR.wand.scale.setScalar(lerp(parts.armR.wand.scale.x, 7, 0.1));
        parts.headGroup.rotation.z = lerp(parts.headGroup.rotation.z, 0, 0.1);
      }

      /* legs trail gently during flight */
      const swing = Math.sin(flapPhase * 0.5) * 0.1;
      parts.legL.hip.rotation.x = swing;
      parts.legR.hip.rotation.x = -swing;

      /* GLB mixer */
      if (glb && glb.mixer) {
        const act = glb.actions;
        if (act.fly && act.idle) {
          const flying = state === 'travel' || state === 'depart' || state === 'intro' || state === 'finale';
          act.fly.weight = lerp(act.fly.weight, flying ? 1 : 0, 0.08);
          act.idle.weight = lerp(act.idle.weight, flying ? 0 : 1, 0.08);
        }
        glb.mixer.update(dt / 1000);
      }
    }
    let torso = null;
    parts.body.children.forEach(ch => { if (ch.isMesh && ch.geometry && ch.geometry.type === 'CapsuleGeometry') torso = torso || ch; });

    /* ---- orientation + visual bob ---- */
    const bobV = new THREE.Vector3();
    function applyPose(t) {
      parts.root.position.copy(pos);
      const speed = vel.length();
      const leanT = clamp(-vel.x * 0.0011, -0.42, 0.42) * clamp(speed / 220, 0, 1);
      leanCur = lerp(leanCur, leanT, 0.09);
      const yawT = clamp(vel.x * 0.002, -1.0, 1.0) * clamp(speed / 240, 0, 1) + 0.15;
      yawCur = lerp(yawCur, yawT, 0.08);
      const pitchT = clamp(-vel.y * 0.0007, -0.25, 0.25);
      pitchCur = lerp(pitchCur, pitchT, 0.09);
      parts.root.rotation.z = leanCur;
      parts.body.rotation.x = pitchCur;
      parts.root.rotation.y = yawCur;
      /* hover/interact figure-8 bob (visual only, not physics) */
      const bobA = state === 'hover' || state === 'interact' || state === 'rest' ? 3.2 : 1.6;
      bobV.set(Math.sin(t * 0.0016) * bobA * 0.7, Math.sin(t * 0.0024) * bobA, Math.sin(t * 0.001) * 2);
      parts.body.position.set(bobV.x, bobV.y, bobV.z);
      /* look at the photo while hovering / interacting */
      if ((state === 'hover' || state === 'interact') && activeIdx >= 0) {
        const r = anchorRect(chapters[activeIdx]);
        const dx = worldX(r.left + r.width * 0.5) - pos.x;
        const dy = worldY(r.top + r.height * 0.5) - pos.y;
        parts.headGroup.rotation.y = lerp(parts.headGroup.rotation.y, clamp(dx * 0.003, -0.55, 0.55), 0.1);
        parts.headGroup.rotation.x = lerp(parts.headGroup.rotation.x, clamp(-dy * 0.002, -0.35, 0.35), 0.1);
      } else {
        parts.headGroup.rotation.y = lerp(parts.headGroup.rotation.y, Math.sin(t * 0.0009) * 0.08, 0.06);
        parts.headGroup.rotation.x = lerp(parts.headGroup.rotation.x, 0, 0.06);
      }
    }

    /* ---- main frame ---- */
    function frame(now) {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(48, now - (lastT || now));
      lastT = now;
      if (document.hidden) return;
      if (document.body.classList.contains('motion-paused')) { renderer.render(scene, camera); return; }
      const dtS = dt / 1000;

      /* scroll velocity (passive knowledge, never blocks scrolling) */
      const sy = window.scrollY || 0;
      scrollVel = lerp(scrollVel, (sy - lastScrollY) / Math.max(0.001, dtS), 0.25);
      lastScrollY = sy;

      const secR = section.getBoundingClientRect();
      const sectionVisible = secR.bottom > 0 && secR.top < vh;
      if (!sectionVisible) {
        /* sleep offscreen: keep the fairy parked at her last chapter anchor */
        if (activeIdx >= 0) hoverPoint(chapters[activeIdx], target);
        pos.lerp(target, Math.min(1, dtS * 4));
        applyPose(now);
        animateFairy(dt, now);
        renderer.render(scene, camera);
        return;
      }

      const introOverlay = document.getElementById('birthdayVideoIntro');
      const introGone = !introOverlay || introOverlay.classList.contains('is-leaving');

      if (state === 'boot') {
        if (introGone && (secR.top < vh * 0.9)) {
          const title = section.querySelector('.section-heading .section-title');
          const tr = title ? title.getBoundingClientRect() : secR;
          if (tr.top < vh && tr.bottom > 0 && !staticMode) startIntro();
          else setState('travel');
        }
        renderer.render(scene, camera);
        return;
      }

      pickActive();
      if (activeIdx < 0) { renderer.render(scene, camera); return; }

      /* ----- state machine ----- */
      if (state === 'intro') {
        introT += dtS;
        const title = section.querySelector('.section-heading .section-title');
        const r = title ? title.getBoundingClientRect() : section.getBoundingClientRect();
        const cx = worldX(r.left + r.width * 0.5), cy = worldY(r.top + r.height * 0.5);
        if (introT < 0.85) {
          const p = easeInOut(clamp(introT / 0.85, 0, 1));
          target.set(introSpawn.x + (cx + r.width * 0.32 - introSpawn.x) * p, introSpawn.y + (cy + r.height * 0.42 - introSpawn.y) * p, 40);
          vel.lerp(target.clone().sub(pos).multiplyScalar(2.4), 0.2);
          pos.addScaledVector(vel, dtS);
        } else if (introT < 2.75) {
          const a = (introT - 0.85) / 1.9 * Math.PI * 2;
          const rx = Math.min(r.width * 0.5 + 66, 250), ry = 44;
          target.set(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 40);
          vel.lerp(target.clone().sub(pos).multiplyScalar(3.0), 0.25);
          pos.addScaledVector(vel, dtS);
          if (!heartFired && a > 4.6) { heartFired = true; for (let k = 0; k < 6; k++) sparks.spawn(pos, { size: 4.5, ttl: 1 }); }
        } else {
          heartFired = false;
          setState('travel');
        }
        if (Math.abs(scrollVel) > 260) setState('travel');
      } else if (state === 'travel') {
        hoverPoint(chapters[activeIdx], target);
        const desired = target.clone().sub(pos);
        const dist = desired.length();
        const vDes = desired.normalize().multiplyScalar(Math.min(360, 60 + dist * 3.0));
        vel.lerp(vDes, Math.min(1, dtS * 3.2));
        pos.addScaledVector(vel, dtS);
        if (dist < 22 && Math.abs(scrollVel) < 90) setState('approach');
      } else if (state === 'approach') {
        approachT += dtS;
        hoverPoint(chapters[activeIdx], target);
        vel.multiplyScalar(Math.max(0, 1 - 6 * dtS));
        pos.lerp(target, Math.min(1, dtS * 4.5));
        pos.addScaledVector(vel, dtS);
        if (pos.distanceTo(target) < 7 || approachT > 1.6) setState('hover');
      } else if (state === 'hover') {
        hoverPoint(chapters[activeIdx], target);
        vel.addScaledVector(target.clone().sub(pos), dtS * 22);
        vel.multiplyScalar(Math.max(0, 1 - 5 * dtS));
        pos.addScaledVector(vel, dtS);
        hoverT += dtS;
        if (hoverT > 0.55 && !chapters[activeIdx].interacted) {
          chapters[activeIdx].interacted = true;
          setState('interact');
        }
        if (Math.abs(scrollVel) > 170) setState('depart');
      } else if (state === 'interact') {
        interactT += dtS;
        hoverPoint(chapters[activeIdx], target);
        vel.addScaledVector(target.clone().sub(pos), dtS * 22);
        vel.multiplyScalar(Math.max(0, 1 - 5 * dtS));
        pos.addScaledVector(vel, dtS);
        if (!heartFired && interactT > 0.55) {
          heartFired = true;
          fireChapterMagic(chapters[activeIdx], activeIdx === chapters.length - 1);
        }
        if (interactT > 1.5) {
          heartFired = false;
          setState(activeIdx === chapters.length - 1 ? 'finale' : 'hover');
        }
        if (Math.abs(scrollVel) > 170) { heartFired = false; setState('depart'); }
      } else if (state === 'finale') {
        finT += dtS;
        const ch = chapters[chapters.length - 1];
        const r = anchorRect(ch);
        const cx = worldX(r.left + r.width * 0.5), cy = worldY(r.top + r.height * 0.5);
        const rx = r.width * 0.5 + (isMobile() ? 62 : 88), ry = r.height * 0.5 + (isMobile() ? 40 : 56);
        const D = 3.0;
        const a = easeInOut(clamp(finT / D, 0, 1)) * Math.PI * 2 - 0.5;
        target.set(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry * 0.6, 44);
        vel.lerp(target.clone().sub(pos).multiplyScalar(3.4), 0.22);
        pos.addScaledVector(vel, dtS);
        if (!finBurstA && finT > 0.25) { finBurstA = true; if (hearts) hearts.burst(r, { big: true }); }
        if (!finBurstB && finT > 2.15) { finBurstB = true; if (hearts) hearts.burst(r, { big: true, count: isMobile() ? 14 : 22 }); for (let k = 0; k < 10; k++) sparks.spawn(pos, { size: 5, ttl: 1.2 }); }
        if (finT >= D) { finBurstA = finBurstB = false; finT = 0; setState('rest'); showFinalMessage(); }
        if (Math.abs(scrollVel) > 260) { finBurstA = finBurstB = false; finT = 0; setState('travel'); }
      } else if (state === 'rest') {
        const ch = chapters[chapters.length - 1];
        const r = anchorRect(ch);
        target.set(
          worldX(r.right + (isMobile() ? 46 : 74)),
          worldY(r.top + r.height * 0.3),
          44
        );
        vel.addScaledVector(target.clone().sub(pos), dtS * 14);
        vel.multiplyScalar(Math.max(0, 1 - 5 * dtS));
        pos.addScaledVector(vel, dtS);
        if (Math.abs(scrollVel) > 150) setState('travel');
      } else if (state === 'depart') {
        departT += dtS;
        vel.y -= 60 * dtS * Math.sign(scrollVel || 1);
        pos.addScaledVector(vel, dtS);
        if (departT > 0.3) { departT = 0; setState('travel'); }
      }

      /* sparkle trail while really flying */
      const speed = vel.length();
      if (speed > 135 && now - trailAt > (isMobile() ? 120 : 70)) {
        trailAt = now;
        sparks.spawn(pos, { vx: -vel.x * 0.12, vy: -vel.y * 0.12, size: 3.6, ttl: 0.7, opacity: 0.8 });
      }

      applyPose(now);
      animateFairy(dt, now);
      sparks.update(dt);
      renderer.render(scene, camera);
    }

    /* ---- static single-frame render for reduced motion ---- */
    function renderStatic() {
      /* the canvas becomes an absolutely-positioned still of the fairy
         beside the section heading — one render, zero motion */
      canvas.style.position = 'absolute';
      const w = section.clientWidth, h = section.scrollHeight;
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const dist = (h * 0.5) / Math.tan((camera.fov * 0.5) * Math.PI / 180);
      camera.position.set(0, 0, dist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      const title = section.querySelector('.section-heading .section-title');
      const r = title ? title.getBoundingClientRect() : section.getBoundingClientRect();
      const secTop = section.getBoundingClientRect().top;
      /* simple, readable placement: right of the heading, inside the section */
      const x = (r.left + r.width + 58);
      const y = (r.top - secTop + r.height * 0.45);
      pos.set(x - w * 0.5, h * 0.5 - y, 30);
      vel.set(0, 0, 0);
      state = 'rest';
      applyPose(performance.now());
      animateFairy(16, performance.now());
      renderer.render(scene, camera);
    }

    /* ---- lifecycle ---- */
    function onResize() { resize(); }
    function onVis() { if (!document.hidden && !running && !disposed && !staticMode) { running = true; lastT = 0; rafId = requestAnimationFrame(frame); } }
    function onHide() { if (document.hidden && running) { running = false; cancelAnimationFrame(rafId); rafId = 0; } }

    resize();
    /* park the fairy offscreen until the intro/travel transition places her */
    pos.set(vw * 0.3, -vh * 0.42, 30);
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('visibilitychange', onHide);

    if (staticMode) {
      renderStatic();
      status.state = 'static';
    } else {
      running = true;
      rafId = requestAnimationFrame(frame);
      status.state = 'ready';
    }

    window.addEventListener('pagehide', () => {
      if (disposed) return;
      disposed = true;
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('visibilitychange', onHide);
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
    }, { once: true });
  }

  /* ============================================================
     BOOT — wait for the timeline items, then start
     ============================================================ */
  function boot(tries) {
    const section = document.querySelector('.timeline-section');
    const timelineBox = document.getElementById('timeline');
    const items = Array.from(document.querySelectorAll('.timeline-item')); /* NodeList -> Array: chapter registry uses .map() */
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
