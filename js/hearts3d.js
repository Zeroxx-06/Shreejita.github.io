/* ============================================================
   HEARTS 3D — photo-relative heart emission system (Three.js)
   Real 3D heart geometry (ExtrudeGeometry — never an emoji),
   rendered on a transparent WebGL layer that sits BEHIND the
   timeline cards and photographs (z-index 0 inside .timeline,
   below .timeline-item which is z-index 1). Hearts therefore
   emerge FROM BEHIND a photograph and blow outward into the
   surrounding space.

   - One InstancedMesh pool shared by all 18 chapters
   - Six-direction blow-out: up / left / right / toward the
     viewer / away from the viewer / down — varied size+speed
   - True 3D tumble + float, gentle gravity, slow fade-out
   - Emission origin follows the LIVE DOM rect of each photo
     (getBoundingClientRect) — responsive + mobile safe
   - Renders only while hearts are alive, then stops its loop
   ============================================================ */
import * as THREE from 'three';

const BG_FADE = new THREE.Color(0xefe4e4); /* timeline paper tone for fade-out */
const PALETTE = [0xf6b7ca, 0xef9ab6, 0xe280a8, 0xc96a92, 0xf1dcae]; /* soft pink, rose, deep rose, champagne */
const HIDDEN_Y = -99999;

function buildHeartGeometry() {
  /* Upright heart: bottom point (0,-0.55), lobes at the top,
     centre dip at (0, 0.24). Width ~1.2, height ~1.07. */
  const s = new THREE.Shape();
  s.moveTo(0, -0.55);
  s.bezierCurveTo(0.56, -0.18, 0.60, 0.14, 0.40, 0.34);
  s.bezierCurveTo(0.22, 0.52, 0.03, 0.44, 0.00, 0.24);
  s.bezierCurveTo(-0.03, 0.44, -0.22, 0.52, -0.40, 0.34);
  s.bezierCurveTo(-0.60, 0.14, -0.56, -0.18, 0, -0.55);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.07,
    bevelSegments: 2,
    curveSegments: 16
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

export function createHeartsSystem(opts) {
  const host = opts && opts.host;
  if (!host) return null;
  const reduced = !!(opts && opts.reducedMotion);
  const isMobile = () => window.innerWidth < 650;

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
  } catch (e) {
    return null; /* no WebGL: system absent, site unaffected */
  }
  const canvas = renderer.domElement;
  canvas.id = 'hearts3dCanvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;margin:0;padding:0;pointer-events:none;z-index:0;display:block;opacity:0;transition:opacity .5s ease';
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 1, 6000);
  scene.add(new THREE.HemisphereLight(0xfff6f2, 0xd9b3c2, 1.3));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
  dirLight.position.set(160, 260, 340);
  scene.add(dirLight);

  /* world units == screen pixels at z = 0 (camera distance derived from fov) */
  let vw = 1, vh = 1, camDist = 1000;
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
  }
  resize();

  const MAX = isMobile() ? 72 : 160;
  const geometry = buildHeartGeometry();
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0.06,
    transparent: true,
    opacity: 0.94
  });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const tmpO = new THREE.Object3D();
  const tmpC = new THREE.Color();
  const pool = [];
  for (let i = 0; i < MAX; i++) {
    pool.push({
      active: false,
      pos: new THREE.Vector3(0, HIDDEN_Y, 0),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      rs: new THREE.Vector3(),
      size: 10,
      life: 0,
      ttl: 1,
      phase: 0,
      col0: new THREE.Color(PALETTE[i % PALETTE.length])
    });
    tmpO.position.set(0, HIDDEN_Y, 0);
    tmpO.scale.setScalar(0.001);
    tmpO.updateMatrix();
    mesh.setMatrixAt(i, tmpO.matrix);
    mesh.setColorAt(i, pool[i].col0);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  let cursor = 0;
  let rafId = 0, lastT = 0, running = false, warmUntil = 0;
  let disposed = false;

  const SIX_DIRECTIONS = [
    [0, 1, 0.06],      /* up */
    [-1, 0.30, 0.10],  /* left */
    [1, 0.30, 0.10],   /* right */
    [0, -1, 0.05],     /* down */
    [0, 0.18, 1],      /* toward the viewer */
    [0.05, 0.12, -1]   /* away from the viewer */
  ];

  function burst(rect, opts) {
    if (disposed || reduced || !rect) return;
    const o = opts || {};
    const big = !!o.big;
    const mobile = isMobile();
    let n = (o.count != null) ? o.count : (mobile ? 10 : 16);
    if (big) n = Math.round(n * 1.7);
    const cx = rect.left + rect.width * 0.5 - vw * 0.5;
    const cy = vh * 0.5 - (rect.top + rect.height * 0.5);
    for (let k = 0; k < n; k++) {
      const i = cursor;
      cursor = (cursor + 1) % MAX;
      const h = pool[i];
      const d = SIX_DIRECTIONS[k % SIX_DIRECTIONS.length];
      const jx = d[0] + (Math.random() - 0.5) * 0.5;
      const jy = d[1] + (Math.random() - 0.5) * 0.5;
      const jz = d[2] + (Math.random() - 0.5) * 0.35;
      const inv = 1 / Math.max(0.35, Math.hypot(jx, jy, jz));
      const sp = (44 + Math.random() * 72) * (big ? 1.12 : 1);
      h.active = true;
      h.life = 0;
      h.ttl = 2.5 + Math.random() * 1.7;
      h.size = (mobile ? 6.5 : 8.5) + Math.random() * (mobile ? 5 : 7.5);
      if (big) h.size *= 1.25;
      /* spawn INSIDE the photo rect (behind the DOM photo) with depth variance */
      h.pos.set(
        cx + (Math.random() - 0.5) * rect.width * 0.56,
        cy + (Math.random() - 0.5) * rect.height * 0.44,
        -12 - Math.random() * 16
      );
      h.vel.set(
        jx * inv * sp,
        jy * inv * sp,
        jz * inv * sp * (jz > 0.5 ? 2.3 : 1.0)
      );
      h.rot.set(Math.random() * 6.283, Math.random() * 6.283, Math.random() * 6.283);
      h.rs.set((Math.random() - 0.5) * 5.2, (Math.random() - 0.5) * 4.6, (Math.random() - 0.5) * 3.4);
      h.phase = Math.random() * 6.283;
      h.col0.setHex(PALETTE[(Math.random() * PALETTE.length) | 0]);
    }
    canvas.style.opacity = '1';
    warmUntil = performance.now() + 2600;
    startLoop();
  }

  function update(dt) {
    const dtS = dt / 1000;
    for (let i = 0; i < MAX; i++) {
      const h = pool[i];
      if (!h.active) continue;
      h.life += dtS;
      if (h.life >= h.ttl) {
        h.active = false;
        tmpO.position.set(0, HIDDEN_Y, 0);
        tmpO.scale.setScalar(0.001);
        tmpO.updateMatrix();
        mesh.setMatrixAt(i, tmpO.matrix);
        continue;
      }
      /* blow-away physics: gentle gravity + soft wobble + drag */
      h.vel.y -= 16 * dtS;
      h.vel.x += Math.sin(h.life * 2.6 + h.phase) * 6 * dtS;
      h.vel.y += Math.cos(h.life * 2.1 + h.phase) * 5 * dtS;
      const drag = Math.max(0, 1 - 0.55 * dtS);
      h.vel.multiplyScalar(drag);
      h.pos.addScaledVector(h.vel, dtS);
      if (h.pos.z > 340) { h.pos.z = 340; h.vel.z *= -0.25; }
      if (h.pos.z < -280) { h.pos.z = -280; h.vel.z *= -0.25; }
      /* 3D tumble */
      h.rot.x += h.rs.x * dtS;
      h.rot.y += h.rs.y * dtS;
      h.rot.z += h.rs.z * dtS;
      const k = h.life / h.ttl;
      let sc = h.size;
      if (k < 0.12) sc *= 0.25 + 0.75 * (k / 0.12);          /* pop in */
      let fade = 1;
      if (k > 0.74) { fade = 1 - (k - 0.74) / 0.26; sc *= fade * fade; } /* slow fade */
      tmpO.position.copy(h.pos);
      tmpO.rotation.copy(h.rot);
      tmpO.scale.setScalar(Math.max(0.001, sc));
      tmpO.updateMatrix();
      mesh.setMatrixAt(i, tmpO.matrix);
      if (mesh.instanceColor) {
        tmpC.copy(h.col0).lerp(BG_FADE, 1 - fade);
        mesh.setColorAt(i, tmpC);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(50, now - (lastT || now));
    if (document.hidden) { lastT = now; return; }
    lastT = now;
    update(dt);
    renderer.render(scene, camera);
    let any = false;
    for (let i = 0; i < MAX; i++) if (pool[i].active) { any = true; break; }
    if (!any && now > warmUntil) {
      canvas.style.opacity = '0';
      stopLoop();
    }
  }

  function startLoop() {
    if (running || disposed) return;
    running = true;
    lastT = 0;
    rafId = requestAnimationFrame(frame);
  }
  function stopLoop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  window.addEventListener('resize', resize, { passive: true });

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopLoop();
    window.removeEventListener('resize', resize);
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }

  return {
    burst: burst,
    dispose: dispose,
    isReduced: () => reduced
  };
}
