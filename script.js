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
  try {
    const saved = JSON.parse(localStorage.getItem('birthday-personalization') || '{}');
    if (saved && typeof saved === 'object') state = { ...state, ...saved };
  } catch (e) { console.warn('Saved personalization could not be read', e); }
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
function openSettings() {
  const panel=$('#settingsPanel'), scrim=$('#panelScrim');
  if(panel){panel.classList.add('open');panel.setAttribute('aria-hidden','false');}
  if(scrim)scrim.classList.add('show');
}
function closeSettings() {
  const panel=$('#settingsPanel'), scrim=$('#panelScrim');
  if(panel){panel.classList.remove('open');panel.setAttribute('aria-hidden','true');}
  if(scrim)scrim.classList.remove('show');
}

function openDB() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB is unavailable'));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve,reject) => {
    const request=indexedDB.open('eighteen-birthday-media',1);
    request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('media'))db.createObjectStore('media');};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error || new Error('Could not open media storage'));
    request.onblocked=()=>reject(new Error('Media storage is blocked by another tab'));
  }).catch(error=>{dbPromise=null;throw error;});
  return dbPromise;
}
async function mediaSet(key,value) {
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('media','readwrite');
    tx.objectStore('media').put(value,key);
    tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error || new Error('Storage write aborted'));
  });
}
async function mediaGet(key) {
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('media','readonly'),request=tx.objectStore('media').get(key);
    request.onsuccess=()=>resolve(request.result || '');
    request.onerror=()=>reject(request.error);
  });
}
async function mediaClear() {
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('media','readwrite');tx.objectStore('media').clear();
    tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error || new Error('Storage clear aborted'));
  });
}
async function loadMedia() {
  for (const key of mediaKeys) {
    try {
      const stored=await mediaGet(key);
      const value=stored || (CONFIG.media && CONFIG.media[key]) || (key==='child'?(CONFIG.media||{}).childhood:key==='now'?(CONFIG.media||{}).current:'');
      if (!value) continue;
      state[key]=value;
      if(key==='child'||key==='now') renderPortrait(key,value);
      else if(key==='music'){const audio=$('#backgroundAudio');if(audio)audio.src=value;}
      else if(key==='secret') renderSecret(value);
      else if(key==='letter') renderLetter(value);
    } catch(error) { console.warn('Could not restore '+key+' from browser storage',error); }
  }
}
function loadImage(src) {
  return new Promise((resolve,reject)=>{
    const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('The selected image could not be decoded'));img.src=src;
  });
}
function drawImageCover(ctx,img,w,h) {
  if(!ctx||!img||!img.width||!img.height)return;
  const scale=Math.max(w/img.width,h/img.height),iw=img.width*scale,ih=img.height*scale;
  ctx.drawImage(img,(w-iw)/2,(h-ih)/2,iw,ih);
}
function drawPortrait(canvas,which,mode) {
  if(!canvas||!canvas._image)return;
  const img=canvas._image,rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
  const w=Math.max(1,rect.width),h=Math.max(1,rect.height);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx=canvas.getContext('2d');if(!ctx)return;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  if(mode==='pixel'){
    const size=Math.max(5,Math.round(w/42)),small=document.createElement('canvas');
    small.width=Math.max(1,Math.ceil(w/size));small.height=Math.max(1,Math.ceil(h/size));
    const smallCtx=small.getContext('2d');drawImageCover(smallCtx,img,small.width,small.height);
    ctx.imageSmoothingEnabled=false;ctx.drawImage(small,0,0,small.width,small.height,0,0,w,h);
  } else {ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';drawImageCover(ctx,img,w,h);}
}
function animatePixelReveal(canvas,which) {
  if(!canvas||!canvas._image)return;
  const mode=canvas.dataset.mode||'original';
  if(!hasGSAP||reduceMotion){drawPortrait(canvas,which,mode);return;}
  const img=canvas._image,rect=canvas.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height),dpr=Math.min(window.devicePixelRatio||1,2);
  const cols=Math.min(58,Math.max(24,Math.floor(w/8))),rows=Math.max(1,Math.ceil(cols*h/w)),off=document.createElement('canvas');
  off.width=cols;off.height=rows;const offCtx=off.getContext('2d');drawImageCover(offCtx,img,cols,rows);
  let pixels;try{pixels=offCtx.getImageData(0,0,cols,rows).data;}catch(e){drawPortrait(canvas,which,mode);return;}
  const ctx=canvas.getContext('2d');canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const cells=[];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const n=(y*cols+x)*4;if(pixels[n+3]<40)continue;cells.push({x,y,color:'rgba('+pixels[n]+','+pixels[n+1]+','+pixels[n+2]+','+(pixels[n+3]/255)+')',sx:(Math.random()-.5)*w*1.4,sy:(Math.random()-.5)*h*1.3,delay:Math.random()*.55});}
  const progress={value:0};
  const paint=()=>{ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);const cw=w/cols,ch=h/rows;for(const cell of cells){const p=Math.max(0,Math.min(1,(progress.value-cell.delay*.38)/(1-cell.delay*.38))),ease=1-Math.pow(1-p,3);ctx.globalAlpha=Math.min(1,p*1.8);ctx.fillStyle=cell.color;ctx.fillRect(cell.sx*(1-ease)+cell.x*cw,cell.sy*(1-ease)+cell.y*ch,cw+1,ch+1);}ctx.globalAlpha=1;};
  try{gsap.to(progress,{value:1,duration:2.1,ease:'power3.out',onUpdate:paint,onComplete:()=>drawPortrait(canvas,which,mode)});}catch(e){drawPortrait(canvas,which,mode);}
}
async function renderPortrait(which,src) {
  const canvas=$(which==='child'?'#childCanvas':'#nowCanvas'),empty=$(which==='child'?'#childEmpty':'#nowEmpty');
  if(!canvas||!empty)return;
  try {
    const img=await loadImage(src);canvas._image=img;empty.hidden=true;
    drawPortrait(canvas,which,canvas.dataset.mode||'pixel');
    if(which==='now'){const final=$('#finalPhoto'),placeholder=$('#finalPhotoPlaceholder');if(final&&placeholder){final.src=src;final.hidden=false;placeholder.hidden=true;}}
    animatePixelReveal(canvas,which);
  } catch(error){console.warn('Could not display '+which+' photo',error);toast('A saved photo could not be displayed. Please upload it again.');}
}
function renderLetter(src) {
  const card=$('#uploadedLetter'),img=$('#letterPhoto');
  if(!card||!img)return;
  img.src=src;card.hidden=false;
  if(hasGSAP&&hasScrollTrigger&&!reduceMotion){
    const scene=$('#letterEnvelope'),flap=$('.letter-envelope-flap',scene),seal=$('.letter-envelope-seal',scene),photo=$('.letter-photo-frame',scene);
    if(scene&&flap&&seal&&photo&&!scene.dataset.animationBound){
      scene.dataset.animationBound='1';
      gsap.set([flap,seal,photo],{clearProps:'all'});
      ScrollTrigger.create({trigger:scene,start:'top 78%',once:true,onEnter:()=>gsap.timeline().to(flap,{rotateX:180,duration:.8,ease:'power2.inOut'}).to(seal,{scale:0,opacity:0,duration:.3},'-=.45').to(photo,{y:0,scale:1,opacity:1,duration:1.15,ease:'back.out(1.2)'},'-=.1')});
    }
  } else {const photo=$('.letter-photo-frame',card);if(photo){photo.style.opacity='1';photo.style.transform='none';}}
}
function renderSecret(src,type) {
  const box=$('#secretMedia');if(!box)return;box.replaceChildren();
  const audio=String(type||'').startsWith('audio/')||(!type&&String(src).startsWith('data:audio'));
  const media=document.createElement(audio?'audio':'video');media.controls=true;media.preload='metadata';media.src=src;
  if(!audio){media.playsInline=true;media.style.maxHeight='260px';}
  box.append(media);
}
function setFinalPhoto(src) {
  const image=$('#finalPhoto'),placeholder=$('#finalPhotoPlaceholder');if(!image||!placeholder)return;
  image.src=src;image.hidden=false;placeholder.hidden=true;
}
function resetMediaUI(key) {
  if(key==='child'||key==='now'){
    const canvas=$(key==='child'?'#childCanvas':'#nowCanvas'),empty=$(key==='child'?'#childEmpty':'#nowEmpty');
    if(canvas){canvas._image=null;const ctx=canvas.getContext('2d');if(ctx)ctx.clearRect(0,0,canvas.width,canvas.height);}
    if(empty)empty.hidden=false;
    if(key==='now'){const f=$('#finalPhoto'),p=$('#finalPhotoPlaceholder');if(f)f.hidden=true;if(p)p.hidden=false;}
  } else if(key==='letter'){const card=$('#uploadedLetter'),img=$('#letterPhoto');if(card)card.hidden=true;if(img)img.removeAttribute('src');}
  else if(key==='music'){const a=$('#backgroundAudio');if(a){a.pause();a.removeAttribute('src');a.load();}const b=$('#musicToggle');if(b)b.textContent='♪';}
  else if(key==='secret'){const box=$('#secretMedia');if(box)box.replaceChildren();}
}
async function handleUpload(input) {
  const file=input.files&&input.files[0];if(!file)return;
  const key=input.dataset.upload;
  const allowed=key==='child'||key==='now'||key==='letter'?file.type.startsWith('image/'):key==='music'?file.type.startsWith('audio/'):key==='secret'?/^(audio|video)\//.test(file.type):false;
  if(!allowed){toast('Please choose a supported '+(key==='music'?'audio':key==='secret'?'audio or video':'image')+' file.');input.value='';return;}
  if(file.size>18*1024*1024){toast('Please choose a file smaller than 18 MB.');input.value='';return;}
  try {
    const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error||new Error('File read failed'));reader.readAsDataURL(file);});
    if(key==='child'||key==='now'||key==='letter')await loadImage(dataUrl);
    await mediaSet(key,dataUrl);state[key]=dataUrl;
    if(key==='child'||key==='now')await renderPortrait(key,dataUrl);
    else if(key==='letter')renderLetter(dataUrl);
    else if(key==='music'){const audio=$('#backgroundAudio');audio.src=dataUrl;audio.play().catch(()=>{});}
    else if(key==='secret')renderSecret(dataUrl,file.type);
    toast('Added '+({child:'childhood photo',now:'current photo',letter:'letter photograph',music:'background music',secret:'secret message'}[key])+'.');
  } catch(error) {console.error('Upload failed',error);toast(error && error.name==='QuotaExceededError'?'Browser storage is full. Remove some media and try again.':'Could not save this file. Try a smaller file or another browser.');}
  finally {input.value='';}
}
function updateUnlock() {
  const status=$('#unlockStatus'),button=$('#giftButton');if(!status||!button)return;
  if(state.unlock){const timestamp=new Date(state.unlock).getTime(),locked=Number.isFinite(timestamp)&&Date.now()<timestamp;button.disabled=locked;button.style.opacity=locked?'.45':'1';status.textContent=locked?'YOUR SURPRISE IS WAITING · '+new Date(timestamp).toLocaleString():'YOUR LITTLE SURPRISE IS READY WHEN YOU ARE';}
  else {button.disabled=false;button.style.opacity='1';status.textContent='THE LITTLE SURPRISE IS READY WHEN YOU ARE';}
}
function showGiftReveal() {
  const reveal=$('#giftReveal');if(!reveal)return;
  reveal.hidden=false;
  const message=$('#revealMessage');if(message)message.textContent=state.message||defaults.message;
  safeScroll(reveal);
}
function runGiftSequence() {
  const box=$('#giftBox'),stage=$('.gift-stage'),reveal=$('#giftReveal');if(!box||!stage||!reveal)return;
  if(!hasGSAP||reduceMotion){box.classList.add('opened');setTimeout(showGiftReveal,250);return;}
  try {
    const lid=$('.gift-lid',box),ribbons=$$('.gift-ribbon-v,.gift-ribbon-h',box),sparkles=$$('.gift-spark',stage);
    if(!lid){box.classList.add('opened');showGiftReveal();return;}
    gsap.timeline({onComplete:showGiftReveal})
      .to(stage,{scale:1.05,duration:.4,ease:'power2.out'})
      .to(stage,{filter:'brightness(1.45)',duration:.5},'<')
      .to(ribbons,{scale:.2,rotation:35,opacity:0,stagger:.08,duration:.55,ease:'back.in(1.5)'},'-.1')
      .to(lid,{y:-55,rotationX:-120,transformOrigin:'50% 100%',duration:1,ease:'power3.inOut'},'-.15')
      .to(sparkles,{scale:2.2,opacity:1,stagger:.06,duration:.4,y:-30},'-.55')
      .to(sparkles,{opacity:0,y:-85,duration:.8,stagger:.04},'-.15')
      .to(stage,{filter:'brightness(1)',scale:1,duration:.8},'-.5');
  } catch(error){console.warn('Gift animation fallback',error);box.classList.add('opened');showGiftReveal();}
}
function replayJourney() {
  giftOpened=false;
  const box=$('#giftBox'),reveal=$('#giftReveal');
  if(box){box.classList.remove('opened');const lid=$('.gift-lid',box);if(lid&&hasGSAP)try{gsap.set(lid,{clearProps:'all'});}catch(error){console.warn('Could not reset gift animation',error);}}
  if(reveal)reveal.hidden=true;
  const revealMessage=$('#revealMessage');if(revealMessage)revealMessage.textContent=state.message||defaults.message;
  updateUnlock();
  safeScroll($('#top'));
}

function setupScrollScenes() {
  if(scrollObserver){scrollObserver.disconnect();scrollObserver=null;}
  const revealItems=$('.reveal,.section-pad,.portrait-card,.letter-card,.final-copy,.final-photo-wrap');
  if(hasGSAP&&hasScrollTrigger&&!reduceMotion){
    try {
      ScrollTrigger.getAll().forEach(trigger=>{if(trigger.vars&&trigger.vars.id==='birthday-reveal')trigger.kill();});
      revealItems.forEach((el,index)=>{
        if(el.dataset.scrollReady==='1')return;el.dataset.scrollReady='1';
        gsap.fromTo(el,{autoAlpha:0,y:22},{autoAlpha:1,y:0,duration:.75,delay:index%3*.04,ease:'power2.out',scrollTrigger:{trigger:el,start:'top 88%',toggleActions:'play reverse play reverse',id:'birthday-reveal'}});
      });
      ScrollTrigger.refresh();
      return;
    } catch(error){console.warn('GSAP scroll setup fallback',error);}
  }
  if('IntersectionObserver' in window){
    scrollObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add('in-view');}else{entry.target.classList.remove('in-view');}
    }),{threshold:.08,rootMargin:'0px 0px -8% 0px'});
    revealItems.forEach(el=>{el.classList.add('reveal-ready');scrollObserver.observe(el);});
  } else revealItems.forEach(el=>el.classList.add('in-view'));
}
function animateChapterMessages() {
  const chapters=$$('.timeline-item');
  if(!chapters.length)return;
  const reveal=el=>{if(el.dataset.chapterShown==='1')return;el.dataset.chapterShown='1';el.classList.add('chapter-enter');};
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){reveal(entry.target);observer.unobserve(entry.target);}
    }),{threshold:.12,rootMargin:'0px 0px -5% 0px'});
    chapters.forEach(el=>observer.observe(el));
  } else chapters.forEach(reveal);
}
function initTimeline() {
  const container=$('#timeline');if(!container)return;
  if(!container.children.length)timelineData.forEach(([title,copy],index)=>{
    const item=document.createElement('article');item.className='timeline-item reveal';item.dataset.age=String(index+1);item.style.setProperty('--chapter-delay',((index%4)*.16)+'s');
    const age=document.createElement('div');age.className='timeline-age';age.textContent=String(index+1).padStart(2,'0');
    const heading=document.createElement('h3');heading.textContent=title;const paragraph=document.createElement('p');paragraph.textContent=copy;
    item.append(age,heading,paragraph);container.append(item);
  });
  buildTimelineRoute();
  animateChapterMessages();
}
function buildTimelineRoute() {
  const container=$('#timeline');if(!container)return;
  const items=$('.timeline-item',container);if(!items.length)return;
  let svg=$('.timeline-route',container);
  if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('timeline-route');svg.setAttribute('aria-hidden','true');container.prepend(svg);}
  const width=Math.max(1,container.clientWidth),height=Math.max(1,container.scrollHeight);
  svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.setAttribute('preserveAspectRatio','none');svg.style.height=height+'px';
  const points=items.map((item,index)=>{
    const r=item.getBoundingClientRect(),base=container.getBoundingClientRect();
    const x=Math.max(12,Math.min(width-12,r.left-base.left+(index%2===0?r.width*.88:r.width*.12)));
    const y=r.top-base.top+r.height*.08;
    return [x,y];
  });
  let d='';
  points.forEach((p,i)=>{
    if(i===0){d='M '+p[0]+' '+p[1];return;}
    const prev=points[i-1],mid=(prev[1]+p[1])/2;
    d+=' C '+prev[0]+' '+mid+', '+p[0]+' '+mid+', '+p[0]+' '+p[1];
  });
  svg.replaceChildren();
  const make=(tag,cls)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);el.setAttribute('class',cls);return el;};
  const halo=make('path','route-halo'),base=make('path','route-base'),progress=make('path','route-progress'),head=make('circle','route-head');
  [halo,base,progress].forEach(p=>p.setAttribute('d',d));head.setAttribute('r','6');
  svg.append(halo,base,progress,head);
  const length=progress.getTotalLength();progress.style.strokeDasharray=String(length);progress.style.strokeDashoffset=String(length);
  const update=()=>{
    const rect=container.getBoundingClientRect(),vh=window.innerHeight||1;
    const fraction=Math.max(0,Math.min(1,(vh*.78-rect.top)/(rect.height+vh*.78)));
    progress.style.strokeDashoffset=String(length*(1-fraction));
    const point=progress.getPointAtLength(length*fraction);head.setAttribute('cx',point.x);head.setAttribute('cy',point.y);
    const current=Math.min(items.length-1,Math.floor(fraction*items.length));
    items.forEach((item,i)=>item.classList.toggle('milestone-current',i===current));
  };
  if(!container.dataset.routeBound){container.dataset.routeBound='1';window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',()=>{buildTimelineRoute();},{passive:true});}
  update();
}
function initBirthdaySettings() {
  applyName();loadFields();updateUnlock();
  const save=$('#saveSettings');if(save)save.addEventListener('click',()=>{
    state.name=($('#nameInput')?.value||'').trim()||'Shreejita';state.birthday=$('#dateInput')?.value||'';
    state.message=($('#messageInput')?.value||'').trim()||defaults.message;state.unlock=$('#unlockInput')?.value||'';
    try{localStorage.setItem('birthday-personalization',JSON.stringify(state));}catch(e){console.warn('Could not save personalization',e);}
    applyName();updateUnlock();const msg=$('#revealMessage');if(msg)msg.textContent=state.message;toast('Your details have been saved on this device.');closeSettings();
  });
  const toggle=$('#settingsToggle'),close=$('#settingsClose'),scrim=$('#panelScrim');
  if(toggle)toggle.addEventListener('click',openSettings);if(close)close.addEventListener('click',closeSettings);if(scrim)scrim.addEventListener('click',closeSettings);
  const clear=$('#clearUploads');if(clear)clear.addEventListener('click',async()=>{
    if(!window.confirm('Clear all locally saved photos, music and voice/video files?'))return;
    try{await mediaClear();mediaKeys.forEach(key=>{state[key]='';resetMediaUI(key);});toast('Your locally saved media has been cleared.');}
    catch(error){console.error('Could not clear browser media',error);toast('Browser media could not be cleared.');}
  });
}
function initPhotoEffects() {
  $$('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
    const key=button.dataset.photo,canvas=$(key==='child'?'#childCanvas':'#nowCanvas');if(!canvas)return;
    canvas.dataset.mode=button.dataset.mode;
    $$('[data-photo="'+key+'"][data-mode]').forEach(other=>other.classList.toggle('active',other===button));
    drawPortrait(canvas,key,button.dataset.mode);
  }));
}
function initUploads() { $$('[data-upload]').forEach(input=>input.addEventListener('change',()=>handleUpload(input))); }
function initMusic() {
  const button=$('#musicToggle'),audio=$('#backgroundAudio');if(!button||!audio)return;
  button.addEventListener('click',()=>{
    if(!audio.src){toast('Add your own music in Personalize first.');return;}
    if(audio.paused)audio.play().then(()=>{button.textContent='Ⅱ';}).catch(()=>toast('Tap again to allow music playback.'));
    else{audio.pause();button.textContent='♪';}
  });
  audio.addEventListener('play',()=>{button.textContent='Ⅱ';});
  audio.addEventListener('pause',()=>{button.textContent='♪';});
}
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

function initBirthdayVideoIntro() {
  const overlay=$('#birthdayVideoIntro'),video=$('#birthdayIntroVideo');
  if(!overlay||!video)return;
  let finished=false,started=false,failTimer=0;
  const sound=$('#birthdayIntroSound'),skip=$('#birthdayIntroSkip');
  const finishIntro=()=>{
    if(finished)return;finished=true;clearTimeout(failTimer);
    try{video.pause();}catch(_){}
    const backdrop=$('.birthday-video-backdrop',overlay);if(backdrop)try{backdrop.pause();}catch(_){}
    overlay.classList.add('is-leaving');
    const remove=()=>{if(overlay.isConnected)overlay.remove();};
    overlay.addEventListener('transitionend',remove,{once:true});setTimeout(remove,1500);
  };
  if(skip)skip.addEventListener('click',finishIntro,{once:true});
  video.addEventListener('ended',finishIntro,{once:true});
  video.addEventListener('error',finishIntro,{once:true});
  video.querySelectorAll('source').forEach(source=>source.addEventListener('error',finishIntro,{once:true}));
  video.addEventListener('playing',()=>{started=true;clearTimeout(failTimer);},{once:true});
  if(sound)sound.addEventListener('click',async()=>{
    try{video.muted=false;video.volume=1;await video.play();sound.textContent='♫ Sound on';sound.classList.add('is-enabled');}
    catch(_){video.muted=true;sound.textContent='♫ Enable sound';}
  });
  video.addEventListener('canplay',()=>clearTimeout(failTimer));
  video.addEventListener('stalled',()=>{failTimer=setTimeout(()=>{if(!started)finishIntro();},18000);},{once:true});
  const attempt=async()=>{
    try{video.muted=false;video.volume=1;await video.play();if(sound){sound.textContent='♫ Sound on';sound.classList.add('is-enabled');}}
    catch(_){video.muted=true;try{await video.play();if(sound)sound.textContent='♫ Enable sound';}catch(__){finishIntro();}}
  };
  if(sound)sound.hidden=false;
  attempt();
  document.addEventListener('visibilitychange',()=>{if(!finished&&!document.hidden&&!video.ended&&video.paused&&video.readyState>=2)video.play().catch(()=>{});});
  failTimer=setTimeout(()=>{if(!started)finishIntro();},8000);
}

function init() {
  if(document.documentElement.dataset.birthdayInitialized==='1')return;
  document.documentElement.dataset.birthdayInitialized='1';
  initBirthdayVideoIntro();
  loadSavedPersonalization();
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