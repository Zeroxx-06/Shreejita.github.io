(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const CONFIG = window.BIRTHDAY_CONFIG || {};
const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasGSAP = !!(window.gsap && typeof window.gsap.timeline === 'function');
const hasScrollTrigger = hasGSAP && !!window.ScrollTrigger;
if (hasScrollTrigger) { try { window.gsap.registerPlugin(window.ScrollTrigger); } catch (e) { console.warn('ScrollTrigger registration skipped', e); } }
if (hasGSAP && window.MotionPathPlugin) { try { window.gsap.registerPlugin(window.MotionPathPlugin); } catch (e) { console.warn('MotionPathPlugin registration skipped', e); } }

const defaults = {
  name: 'Shreejita', birthday: '', message: 'May your days be full of laughter, your heart full of love, and your dreams closer than ever. You deserve every beautiful thing life has to offer.',
  unlock: '', child: '', now: '', music: '', secret: '', letter: ''
};
let state = { ...defaults, ...(CONFIG.personalization || {}) };
let started = false, giftOpened = false, animationsPaused = false;
let dbPromise = null, butterflyFrame = 0, worldFrame = 0, scrollObserver = null;
const mediaKeys = ['child', 'now', 'music', 'secret', 'letter'];
const timelineData = [
 ['The Beginning','The world became a little brighter.'],['Little Adventures','Every tiny step opened a new door.'],
 ['Tiny Smiles','A smile that could light up a room.'],['Endless Curiosity','A thousand questions and a world to explore.'],
 ['A World of Dreams','Big dreams in a little heart.'],['Growing Beautifully','Learning, laughing, and finding her way.'],
 ['Little Discoveries','New places, new stories, new wonders.'],['Sweet Memories','The kind of moments that stay forever.'],
 ['A Heart Full of Dreams','A little braver with every passing year.'],['A New Chapter','The world began to feel a little bigger.'],
 ['Becoming Stronger','Finding strength in ways she never knew.'],['Beautiful Changes','Growing into her own kind of magic.'],
 ['Finding Yourself','Discovering the person you want to be.'],['Growing Confidence','Letting your own light shine.'],
 ['Unforgettable Moments','Collecting stories worth keeping.'],['New Dreams','Looking forward with an open heart.'],
 ['Almost Eighteen','One more page before a new beginning.'],['The Beautiful You','Eighteen years of becoming wonderfully you.']
];

function toast(message) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message; el.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2600);
}
function safeScroll(el) { if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }
function loadSavedPersonalization() {
  // Personalization is intentionally locked; published site configuration is authoritative.
}
function applyName() {
  const name = String(state.name || 'Shreejita').slice(0, 40);
  $$('[data-her-name]').forEach(el => { el.textContent = name; });
  const hero = $('.hero-description');
  if (hero) hero.textContent = 'HAPPY 18TH BIRTHDAY, ' + name.toUpperCase() + ' — eighteen chapters, a garden of memories, and a thousand beautiful things still to come.';
  document.title = 'Shreejite — ' + name + ' · 18th Birthday';
}
function loadFields() {
  const pairs = [['#nameInput','name'],['#dateInput','birthday'],['#messageInput','message'],['#unlockInput','unlock']];
  pairs.forEach(([selector,key]) => { const el=$(selector); if(el) el.value=state[key] || ''; });
}
function openSettings() {}
function closeSettings() {}
function initBirthdaySettings() {
  applyName();
  updateUnlock();
  const msg=$('#revealMessage');
  if(msg)msg.textContent=state.message||defaults.message;
}

function initUploads() { /* Visitor photo uploads are intentionally disabled. */ }
function initMotionToggle() {
  const button=$('#motionToggle');if(!button)return;
  button.addEventListener('click',()=>{
    animationsPaused=!animationsPaused;document.body.classList.toggle('motion-paused',animationsPaused);document.body.classList.toggle('garden-paused',animationsPaused);
    button.classList.toggle('is-paused',animationsPaused);button.textContent=animationsPaused?'▶':'Ⅱ';
    if(hasGSAP){if(animationsPaused)gsap.globalTimeline.pause();else gsap.globalTimeline.resume();}
  });
}
function initGift() {
  const gift=$('#giftButton'),read=$('#readFinal'),replay=$('#replayButton');
  if(gift)gift.addEventListener('click',()=>{
    if(state.unlock&&Date.now()<new Date(state.unlock).getTime()){toast('Not quite yet. Your little surprise is still waiting.');return;}
    if(giftOpened){safeScroll($('#giftReveal'));return;}giftOpened=true;runGiftSequence();
  });
  if(read)read.addEventListener('click',()=>safeScroll($('#finale')));
  if(replay)replay.addEventListener('click',replayJourney);
}
function initButterflySystem() {
  const canvas=$('#butterflyCanvas');if(!canvas||canvas.dataset.initialized)return;canvas.dataset.initialized='1';
  const ctx=canvas.getContext('2d');if(!ctx)return;
  let width=0,height=0,last=0,start=performance.now(),dpr=1;
  const resize=()=>{dpr=Math.min(window.devicePixelRatio||1,1.5);width=window.innerWidth;height=window.innerHeight;canvas.width=width*dpr;canvas.height=height*dpr;canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(dpr,0,0,dpr,0,0);};
  resize();window.addEventListener('resize',resize,{passive:true});
  const dust=Array.from({length:Math.min(130,Math.floor(width*height/6500))},()=>({x:Math.random()*width,y:Math.random()*height,r:.5+Math.random()*1.8,a:.15+Math.random()*.55,s:.2+Math.random()*.7}));
  function drawButterfly(x,y,scale,angle,flap){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);
    [-1,1].forEach(side=>{ctx.save();ctx.scale(side,1);ctx.rotate(Math.sin(flap)*.4);const gradient=ctx.createLinearGradient(0,-5,65,-60);gradient.addColorStop(0,'#e8ffff');gradient.addColorStop(.35,'#32d9ff');gradient.addColorStop(1,'#08245f');ctx.fillStyle=gradient;ctx.shadowColor='#28cfff';ctx.shadowBlur=15;ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(8,-35,35,-78,69,-63);ctx.bezierCurveTo(92,-48,69,-8,12,10);ctx.closePath();ctx.fill();ctx.restore();});
    ctx.beginPath();ctx.ellipse(0,4,2.8,15,0,0,Math.PI*2);ctx.fillStyle='#061a35';ctx.fill();ctx.strokeStyle='#a8f8ff';ctx.stroke();
    ctx.restore();
  }
  const wishButton=$('#butterflyWishButton');
  if(wishButton&&!wishButton.dataset.bound){
    wishButton.dataset.bound='1';
    wishButton.addEventListener('click',()=>toast('Happy birthday, '+String(state.name||'Shreejite')+'! 🎂🦋 May your 18th year bloom with happiness, love and beautiful surprises.'));
    wishButton.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();wishButton.click();}});
  }
  function frame(now){
    if(document.hidden){butterflyFrame=requestAnimationFrame(frame);return;}
    const dt=Math.min(40,now-(last||now));last=now;const sec=(now-start)/1000;ctx.clearRect(0,0,width,height);
    if(!animationsPaused){
      dust.forEach(p=>{p.y-=p.s*dt/16*.22;p.x+=Math.sin(sec+p.y*.01)*.08*dt/16;if(p.y<0)p.y=height;ctx.globalAlpha=p.a;ctx.fillStyle='#72ddff';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();});ctx.globalAlpha=1;
      const x=width*(.5+Math.sin(sec*.31)*.34);
      const y=height*(.3+Math.sin(sec*.57)*.2);
      drawButterfly(x,y,.38,Math.sin(sec)*.2,sec*11);
      if(wishButton){wishButton.style.left=x+'px';wishButton.style.top=y+'px';wishButton.style.display='block';}
    } else if(wishButton) wishButton.style.display='none';
    butterflyFrame=requestAnimationFrame(frame);
  }
  butterflyFrame=requestAnimationFrame(frame);
}
function initBackgroundAnimation() {
  const canvas=$('#worldCanvas');if(!canvas||canvas.dataset.initialized)return;canvas.dataset.initialized='1';
  const ctx=canvas.getContext('2d');if(!ctx)return;let w=0,h=0,dpr=1,last=0,time=0;
  const resize=()=>{dpr=Math.min(window.devicePixelRatio||1,1.5);w=innerWidth;h=innerHeight;canvas.width=w*dpr;canvas.height=h*dpr;canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.setTransform(dpr,0,0,dpr,0,0);};
  resize();window.addEventListener('resize',resize,{passive:true});
  const particles=Array.from({length:Math.min(90,Math.floor(w*h/9000))},()=>({x:Math.random()*w,y:Math.random()*h,r:1+Math.random()*2,v:.15+Math.random()*.4}));
  function draw(now){if(document.hidden){worldFrame=requestAnimationFrame(draw);return;}const dt=Math.min(40,now-(last||now));last=now;time+=dt;if(!animationsPaused){ctx.clearRect(0,0,w,h);particles.forEach(p=>{p.y-=p.v*dt/16;if(p.y<0)p.y=h;ctx.globalAlpha=.12+.12*Math.sin(time*.001+p.x);ctx.fillStyle='#e7c276';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();});ctx.globalAlpha=1;}worldFrame=requestAnimationFrame(draw);}
  worldFrame=requestAnimationFrame(draw);
}

function initHeroBouquet() {
  const host=$('.hero-art');if(!host||host.querySelector('.hero-lily-bouquet'))return;
  const wrap=document.createElement('div');wrap.className='hero-lily-bouquet';wrap.setAttribute('aria-hidden','true');
  const flower=(tone,rotate,scale)=>'<svg viewBox="0 0 180 230" style="--flower-tone:'+tone+';transform:rotate('+rotate+'deg) scale('+scale+')" focusable="false"><path d="M90 220 Q84 160 92 92" fill="none" stroke="#718a69" stroke-width="5"/><path d="M90 190 Q30 150 22 176 Q54 205 90 190Z" fill="#49684d" stroke="#8da27e" stroke-width="2"/><path d="M92 210 Q145 155 158 178 Q132 210 92 210Z" fill="#49684d" stroke="#8da27e" stroke-width="2"/><g fill="'+tone+'" stroke="#fff0f4" stroke-opacity=".8" stroke-width="2"><path d="M90 112 C25 88 30 20 70 38 C85 47 90 77 90 112Z"/><path d="M90 112 C155 88 150 20 110 38 C95 47 90 77 90 112Z"/><path d="M90 112 C40 48 75 0 90 35 C105 0 140 48 90 112Z"/><path d="M90 112 C45 115 52 165 83 145Z" opacity=".8"/><path d="M90 112 C135 115 128 165 97 145Z" opacity=".8"/></g><circle cx="90" cy="105" r="8" fill="#eacb79"/><path d="M90 105L72 80M90 105L108 78M90 105L118 96M90 105L62 96" stroke="#d5a85f" stroke-width="2.5" stroke-linecap="round"/></svg>';
  wrap.innerHTML=flower('#f0c5d2',-18,.86)+flower('#fff0e9',-4,1.02)+flower('#eaa9c0',17,.9)+flower('#f7d6df',-29,.7)+flower('#f1c1ce',25,.72);
  host.append(wrap);
  const canvas=$('#bouquetCanvas');if(canvas)canvas.style.display='none';
}

function initGardenSystem() {
  const lilies=$('#worldLilies'),bees=$('#worldBees');
  if(lilies&&!lilies.children.length){
    const positions=[
      ['2%','8%'],['18%','24%'],['78%','7%'],['92%','28%'],['-3%','48%'],['82%','55%'],
      ['12%','76%'],['66%','82%'],['36%','4%'],['48%','36%'],['28%','60%'],['98%','78%'],
      ['5%','92%'],['72%','96%'],['55%','14%'],['-4%','68%'],['88%','43%'],['39%','91%'],
      ['22%','-8%'],['61%','62%'],['100%','12%'],['-5%','28%'],['45%','72%'],['14%','42%']
    ];
    positions.forEach(([left,top],i)=>{
      const flower=document.createElement('div');flower.className='world-lily';flower.style.left=left;flower.style.top=top;
      flower.style.setProperty('--flower-scale',String(.72+(i%5)*.12));flower.style.animationDelay=(-i*1.37)+'s';
      flower.innerHTML='<svg viewBox="0 0 100 120" aria-hidden="true"><path class="lily-stem" d="M50 120 Q45 80 50 35"/><path class="lily-leaf" d="M48 90 Q5 55 8 82 Q28 105 48 90Z"/><path class="lily-leaf" d="M52 101 Q95 65 92 91 Q72 113 52 101Z"/><g class="petal-open" fill="'+(i%3===0?'#fff0e9':i%3===1?'#f1bfd0':'#e9a8c1')+'"><path class="lily-petal" d="M50 42 C5 28 8 -8 38 8 C47 15 50 27 50 42Z"/><path class="lily-petal" d="M50 42 C95 28 92 -8 62 8 C53 15 50 27 50 42Z"/><path class="lily-petal" d="M50 42 C24 5 40 -22 50 0 C60 -22 76 5 50 42Z"/><path class="lily-petal" d="M50 42 C4 60 12 92 38 72 C46 64 49 52 50 42Z"/><path class="lily-petal" d="M50 42 C96 60 88 92 62 72 C54 64 51 52 50 42Z"/></g><circle class="lily-center" cx="50" cy="40" r="5"/><path class="lily-stamen" d="M50 40L37 20M50 40L63 19M50 40L70 31M50 40L30 31"/></svg>';
      lilies.append(flower);
    });
  }
  if(bees&&!bees.children.length){
    for(let i=0;i<7;i++){const bee=document.createElement('span');bee.className='world-bee';bee.textContent='🐝';bee.style.left=(8+i*14)+'%';bee.style.top=(18+(i%4)*19)+'%';bee.style.animation='beeFlight '+(12+i*2.3)+'s ease-in-out infinite alternate';bee.style.animationDelay=(-i*2.6)+'s';bees.append(bee);}
  }
  const pollen=$('#ambientPetals');
  if(pollen&&!pollen.children.length){for(let i=0;i<90;i++){const mote=document.createElement('i');mote.className='garden-pollen';mote.style.left=(Math.random()*100)+'%';mote.style.top=(Math.random()*100)+'%';mote.style.setProperty('--duration',(9+Math.random()*12)+'s');mote.style.animationDelay=(-Math.random()*18)+'s';pollen.append(mote);}}
}
function initNavigation() {
  $$('.desktop-nav a,.wordmark[href^="#"],a.pill-button[href^="#"],#backToTop').forEach(link=>{
    if(link.dataset.navBound==='1')return;
    link.dataset.navBound='1';
    link.addEventListener('click',event=>{
      const href=link.getAttribute('href');
      const target=href&&$(href);
      if(!target)return;
      event.preventDefault();
      safeScroll(target);
    });
  });
}
function init() {
  if(document.documentElement.dataset.birthdayInitialized==='1')return;
  document.documentElement.dataset.birthdayInitialized='1';
  const steps=[initTimeline,initBirthdaySettings,initPhotoEffects,initUploads,initMusic,initMotionToggle,initGift,initNavigation,initButterflySystem,initBackgroundAnimation,initGardenSystem,initHeroBouquet,setupScrollScenes];
  steps.forEach(step=>{try{step();}catch(error){console.error('Birthday feature initialization failed: '+step.name,error);}});
  loadMedia().catch(error=>console.error('Saved media restore failed',error));
  window.setInterval(updateUnlock,30000);
  const main=$('#mainContent');if(main){main.style.display='block';main.removeAttribute('inert');main.setAttribute('aria-hidden','false');}
  window.setTimeout(()=>{if(window.ScrollTrigger)try{ScrollTrigger.refresh();}catch(error){console.warn('ScrollTrigger refresh skipped',error);}try{buildTimelineRoute();}catch(error){console.warn('Timeline route fallback',error);}},250);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
else init();
})();