'use strict';
const one = (sel,root=document) => root.querySelector(sel);
const all = (sel,root=document) => Array.from(root.querySelectorAll(sel));
const byId = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const hero = byId('film'), menu=byId('directory'), picture=byId('picture');

function whenNear(element,load){
  if(!('IntersectionObserver' in window)){load();return}
  let loaded=false;
  const io=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting))start();
  },{rootMargin:'800px 0px'});
  function start(){
    if(loaded)return;
    loaded=true;
    io.disconnect();
    element.removeEventListener('focusin',start);
    load();
  }
  element.addEventListener('focusin',start);
  io.observe(element);
}
const finishPhoto=one('.finish');
if(finishPhoto)whenNear(finishPhoto,()=>finishPhoto.classList.add('photo-ready'));
// Only the press clipping uses Archivo and Martel.
const clipping=one('.clip');
if(clipping)whenNear(clipping,()=>clipping.classList.add('type-ready'));

let images=[],index=0;
const count=(i,total)=>String(i+1).padStart(2,'0')+' / '+String(total).padStart(2,'0');
function showPhoto(i){
  index=(i+images.length)%images.length;
  const src=images[index];
  // The selected tile is already decoded. Show it at once while the full
  // image loads, even when swiping quickly on a slow connection.
  const img=new Image();
  img.alt=src.alt;
  if(src.thumb){
    img.style.background='center / contain no-repeat url("'+src.thumb+'")';
    img.onload=()=>{img.style.background=''};
    img.onerror=()=>{
      img.onerror=null;
      img.src=src.thumb;
    };
  }
  img.src=src.currentSrc || src.src;
  one('img',picture).replaceWith(img);
  one('.rail span',picture).textContent=count(index,images.length);
}
one('.next',picture).onclick=()=>showPhoto(index+1);
one('.prev',picture).onclick=()=>showPhoto(index-1);
picture.addEventListener('keydown',e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();showPhoto(index+(e.key==='ArrowRight'?1:-1));
  }
});
// Only a deliberate, one-finger horizontal swipe changes the photograph.
let start;
picture.addEventListener('touchstart',e=>{
  start=e.touches.length===1 && !e.target.closest('button') ? e.touches[0] : null;
},{passive:true});
picture.addEventListener('touchcancel',()=>{start=null},{passive:true});
picture.addEventListener('touchend',e=>{
  if(!start)return;
  const touch=e.changedTouches[0],dx=touch.clientX-start.clientX,dy=touch.clientY-start.clientY;
  start=null;
  if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy) && !(window.visualViewport?.scale>1)){
    showPhoto(index+(dx<0?1:-1));
  }
},{passive:true});

// The awards photos use the same swipe and keyboard controls as both city reels.
const awards=all('.celebrations button');
awards.forEach((button,i)=>button.addEventListener('click',()=>{
  images=awards.map(item=>one('img',item));
  showPhoto(i);
  openDialog(picture);
}));

// Keep shared links from before the guide and stories moved off the homepage.
const oldLocations=new Map([
  ['#rule','mechanics.html#relay'],['#rule-heading','mechanics.html#relay'],
  ['#timeline','#san-francisco'],['#timeline-heading','#san-francisco'],
  ['#questions','#race-day'],['#numbers','#impact'],
  ['#sauna','blog.html#london'],['#leaderboard','mechanics.html#leaderboard'],
  ['#judging','mechanics.html#judging'],['#relay','mechanics.html#relay']
]);
function followOldLocation(){
  const destination=oldLocations.get(location.hash);
  if(destination)location.replace(destination);
}
followOldLocation();
window.addEventListener('hashchange',followOldLocation);

all('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
  if(e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || a.dataset.open)return;
  if(menu.open)menu.close();
  if(!a.closest('.film-next,.names,.menu-main,.finish,.mast,.photo-link,.closing-actions,.race-answers'))return;
  const dest=byId(a.hash.slice(1));
  if(!dest)return;
  e.preventDefault();
  trackingScroll=false;
  if(location.hash!==a.hash) history.pushState(null,'',a.hash);
  if(dest.id==='sponsor') one('.sponsor-contact',dest).focus({preventScroll:true});
  else {
    dest.tabIndex=-1;
    dest.focus({preventScroll:true});
  }
  const jump=a.closest('.mast,.names,.menu-main,.finish-bar') || dest===hero || dest.id==='sponsor';
  dest.scrollIntoView({behavior:reduced.matches||jump?'instant':'auto'});
}));
window.addEventListener('popstate',()=>{trackingScroll=false;closeDialogs()});

// Keep explicit links and browser history intact. Update a copied link only after
// the visitor has moved into a different part of the story and stopped scrolling.
let trackingScroll=false, scrollIdle, navFrame;
let activeMenuId;
const mast=one('.mast');
const invitation=one('.cover-join',hero);
let reveal;
const menuLinks=all('.menu-main a');
const anchors=all('section[data-nav],.photo-reel,#race-day,#faq');
function noteScroll(event){
  if(event.type==='keydown' && !['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key))return;
  if(!one('dialog[open]'))trackingScroll=true;
}
for(const name of ['keydown','wheel','touchmove','pointerdown']) window.addEventListener(name,noteScroll,{passive:true});
function currentAnchor(items){
  const line=Math.max(92,innerHeight*.24);
  if(scrollY+innerHeight>=document.documentElement.scrollHeight-2)return byId('sponsor');
  for(let i=items.length-1;i>=0;i--){
    const rect=items[i].getBoundingClientRect();
    if(rect.top<=line && rect.bottom>line)return items[i];
  }
  return hero;
}
function markChapter(){
  navFrame=0;
  // Fade over one bar height, before the photograph reaches the navigation.
  const opacity=Math.min(1, Math.max(0,scrollY / 60));
  const showJoin=invitation.getBoundingClientRect().bottom <= 60;
  const anchor=currentAnchor(anchors);
  if(opacity!==reveal){
    reveal=opacity;
    mast.style.setProperty('--reveal',reveal);
  }
  mast.classList.toggle('show-join',showJoin);
  const section=anchor.closest('section[data-nav]') || hero;
  const id=['race-day','faq','sponsor'].includes(anchor.id)?anchor.id:section.dataset.nav;
  if(activeMenuId===id)return;
  activeMenuId=id;
  for(const a of menuLinks){
    if(id && a.pathname===location.pathname && a.hash==='#'+id)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
}
function recordPosition(){
  if(!trackingScroll || one('dialog[open]'))return;
  const anchor=currentAnchor(anchors);
  const target=byId(location.hash.slice(1));
  if(target && target!==anchor && anchor.contains(target)){
    const r=target.getBoundingClientRect();
    if(r.top<innerHeight*.3 && r.bottom>70)return;
  }
  const hash=anchor===hero?'':'#'+anchor.id;
  if(location.hash!==hash)history.replaceState(history.state,'',location.pathname+location.search+hash);
}
window.addEventListener('scroll',()=>{
  if(!navFrame)navFrame=requestAnimationFrame(markChapter);
  clearTimeout(scrollIdle);
  if(trackingScroll)scrollIdle=setTimeout(recordPosition,220);
},{passive:true});
window.addEventListener('resize',markChapter);
markChapter();


// Only the mail client opens the draft. No contact form data is submitted.
const emailOptions=byId('email-options');
const emailApp=one('.email-app',emailOptions);
const recipient=emailApp.getAttribute('href').slice('mailto:'.length);
const drafts={
  sponsor:{
    subject:'Running Hackathon San Francisco partnership',
    body:"I'm interested in sponsoring Running Hackathon in San Francisco in April 2027. Could you send me the sponsorship deck and let me know which options are available?"
  },
  access:{
    subject:'Running Hackathon access',
    body:"I'm interested in racing in San Francisco. Could you tell me more about access to the track and any pace requirements?"
  },
  general:{
    subject:'Running Hackathon San Francisco enquiry',
    body:"I have a question about Running Hackathon in San Francisco.\n\n[Your question]"
  }
};
function openEmailOptions(kind){
  const {subject,body}=drafts[kind];
  const message=['Hi Luke and Siena,',body,'Thanks!'].join('\n\n');
  const to=encodeURIComponent(recipient);
  const title=encodeURIComponent(subject);
  const text=encodeURIComponent(message);
  one('.gmail',emailOptions).href=`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${title}&body=${text}`;
  one('.outlook',emailOptions).href=`https://outlook.office.com/mail/deeplink/compose?to=${to}&subject=${title}&body=${text}`;
  const nativeText=encodeURIComponent(message.replaceAll('\n','\r\n'));
  emailApp.href=`mailto:${recipient}?subject=${title}&body=${nativeText}`;
  openDialog(emailOptions);
}
for(const button of all('button[data-contact]')){
  button.addEventListener('click',()=>openEmailOptions(button.dataset.contact));
}
for(const contact of all('a[href^="mailto:runninghackathon@gmail.com"]')){
  if(contact===emailApp)continue;
  contact.setAttribute('aria-haspopup','dialog');
  contact.setAttribute('aria-controls',emailOptions.id);
  contact.addEventListener('click',event=>{
    if(event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)return;
    event.preventDefault();
    openEmailOptions(contact.dataset.contact || 'general');
  });
}
emailOptions.addEventListener('close',()=>{
  emailOptions.scrollTop=0;
  const address=one('.email-address',emailOptions);
  address.classList.remove('done');
  one('.copied',address).textContent='';
});

// Reserve the final height before following a shared gallery link. Leave the
// photos in the inert template until the city is near the viewport.
const galleryOrder={
  'photos-london':[5,7,4,13,0,11,17,15,9,8,10,12,19,16,14,18,1,2,3,6],
  'photos-barcelona':[6,0,19,11,9,15,13,7,8,10,17,16,14,1,5,18,2,3,4,12]
};
for(const reel of all('.photo-reel')){
  const order=galleryOrder[reel.id];
  const template=one('template',reel);
  const frames=template && all('img',template.content);
  if(!order || frames?.length!==order.length || !window.PointerEvent ||
     !window.IntersectionObserver || !CSS.supports('transform-style','preserve-3d')){
    whenNear(reel,()=>initialiseReel(reel));
    continue;
  }
  reel.classList.add('has-dome');
  whenNear(reel,()=>{
    try{
      initialiseDome(reel,order.map(i=>{
        const img=frames[i];
        const src=new URL(img.getAttribute('src'),document.baseURI).href;
        return {src,thumb:img.dataset.thumb || src,alt:img.alt,
          high:reel.id==='photos-barcelona' && [0,5,6,7,9,10,14,15,17,18].includes(i)};
      }));
    } catch(error){
      one('.race-dome',reel)?.remove();
      reel.classList.remove('has-dome');
      initialiseReel(reel);
      console.warn('Using photo reel',error);
    }
  });
}

// The offset rows follow React Bits Dome Gallery by David Haz. Only the
// front of the sphere is mounted. One column rotates into service at each edge.
function initialiseDome(reel,photos){
  const london=reel.id==='photos-london',city=london?'London':'Barcelona';
  const compact=matchMedia('(max-width:740px)');
  const total=photos.length,step=360/total;
  const wrap=(n,m=total)=>((n%m)+m)%m;
  const clamp=(n,limit)=>Math.max(-limit,Math.min(limit,n));
  const root=document.createElement('div');
  root.className='race-dome';
  root.tabIndex=0;
  root.setAttribute('role','group');
  const title=reel.id+'-title',description=reel.id+'-current';
  root.setAttribute('aria-labelledby',title);
  root.setAttribute('aria-describedby',description);
  const arrow='<svg aria-hidden="true" width="33" height="20" viewBox="0 0 36 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 10H34 M24 1l10 9-10 9"/></svg>';
  root.innerHTML=`
    <div class="dome-stage" aria-hidden="true"><div class="dome-ball"></div></div>
    <div class="dome-caption">
      <div><h3 id="${title}">${city}<sup aria-hidden="true">${london?'01':'02'}</sup></h3>
        <p><span>Swipe through </span>${total} photos</p></div>
      <div class="dome-dial" aria-hidden="true">Drag to explore<div class="dome-ticks"><b></b><i></i></div></div>
      <div class="dome-arrows">
        <button type="button" aria-label="Previous ${city} photo">${arrow}</button>
        <button type="button" aria-label="Next ${city} photo">${arrow}</button>
      </div>
      <span class="sr" id="${description}" role="status"></span>
    </div>`;
  const stage=one('.dome-stage',root),ball=one('.dome-ball',root);
  const ticks=one('.dome-ticks b',root),status=one('[role=status]',root);
  const columns=[];
  let radius,span,center,rotation=-19,tilt=-5;
  let raf=0,visible=false,intro=true,drag,tap;

  function column(n){
    const slot=wrap(n,2*span+1),col=wrap(n);
    let group=columns[slot];
    if(!group){
      group=document.createElement('div');
      group.className='dome-column';
      for(let row=-2;row<=2;row++){
        const tile=document.createElement('div');
        tile.className='exposure';
        const img=new Image();
        img.draggable=false;
        img.decoding='async';
        img.onerror=()=>{
          if(img.src!==img.dataset.full)img.src=img.dataset.full;
        };
        tile.append(img);
        group.append(tile);
      }
      columns[slot]=group;
      ball.append(group);
    }
    if(group.dataset.col===String(col))return;
    group.dataset.col=col;
    group.style.transform='rotateY('+col*step+'deg)';
    for(let row=-2;row<=2;row++){
      const tile=group.children[row+2],img=tile.firstChild;
      const angle=(row+(col%2)*.5)*14;
      const i=wrap(col+row*(compact.matches?4:5)),photo=photos[i];
      tile.style.setProperty('--latitude',Math.cos(angle*Math.PI/180));
      tile.style.transform='rotateX('+angle+'deg) translateZ(var(--radius))';
      tile.dataset.photo=i;
      img.style.objectPosition=photo.high?'50% 22%':'';
      img.dataset.full=photo.src;
      img.alt=photo.alt;
      img.src=photo.thumb;
    }
  }
  function paint(x,y){
    tilt=x;rotation=y;
    ball.style.transform='translateZ('+-radius+'px) rotateX('+x+'deg) rotateY('+y+'deg)';
    if(!compact.matches)ticks.style.transform='translate3d('+wrap(y/step*40,40)+'px,0,0)';
    const next=Math.round(-y/step);
    if(next===center)return;
    center=next;
    column(center);
    for(let d=1;d<=span;d++){column(center-d);column(center+d)}
  }
  function measure(){
    const width=root.offsetWidth,height=root.offsetHeight;
    const size=Math.max(.855*width,Math.min(1.26*height,1.55*width));
    const limit=compact.matches?2:3;
    if(size===radius && limit===span)return;
    if(limit!==span){
      span=limit;
      columns.length=0;
      ball.replaceChildren();
      center=undefined;
    }
    radius=size;
    root.style.setProperty('--radius',size+'px');
    paint(tilt,rotation);
  }
  function stop(){
    cancelAnimationFrame(raf);
    raf=0;intro=false;
  }
  function tween(x,y,ms){
    stop();
    if(reduced.matches){paint(x,y);return}
    const fromX=tilt,fromY=rotation,start=performance.now();
    function tick(now){
      const t=Math.min(1,Math.max(0,(now-start)/ms)),u=1-(1-t)**4;
      paint(fromX+(x-fromX)*u,fromY+(y-fromY)*u);
      if(t<1)raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  function next(direction){
    const target=center+direction,i=wrap(target);
    status.textContent='Photo '+(i+1)+' of '+total+'. '+photos[i].alt;
    tween(-(i%2)*7,-target*step,390);
  }
  function open(tile){
    stop();
    const box=tile.getBoundingClientRect();
    images=photos;
    showPhoto(Number(tile.dataset.photo));
    picture.addEventListener('close',()=>root.focus({preventScroll:true}),{once:true});
    openDialog(picture);
    if(!reduced.matches){
      const dx=box.left+box.width/2-innerWidth/2,dy=box.top+box.height/2-innerHeight/2;
      const scale=Math.max(.14,Math.min(.75,box.width/innerWidth));
      one('img',picture).animate([
        {transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')',opacity:.55},
        {transform:'none',opacity:1}
      ],{duration:255,easing:'cubic-bezier(.2,.78,.16,1)'});
    }
  }
  function coast(vx,vy){
    let last=performance.now();
    function spin(now){
      const dt=Math.max(1,Math.min(now-last,36));
      last=now;
      vx*=Math.exp(-dt/225);
      vy*=Math.exp(-dt/170);
      paint(clamp(tilt-vy*dt,16),rotation+vx*dt);
      if(visible && Math.abs(vx)+Math.abs(vy)>.0013)raf=requestAnimationFrame(spin);
    }
    raf=requestAnimationFrame(spin);
  }
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !e.isPrimary)return;
    stop();
    tap=e.target.closest('.exposure');
    drag={id:e.pointerId,touch:e.pointerType==='touch',x:e.clientX,y:e.clientY,
      fromX:tilt,fromY:rotation,lastX:e.clientX,lastY:e.clientY,time:e.timeStamp,vx:0,vy:0};
    stage.setPointerCapture(e.pointerId);
  });
  function move(e){
    if(!drag || e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    const first=!drag.moved;
    if(first){
      if(Math.hypot(dx,dy)<=5)return;
      drag.moved=true;
      tap=null;
      stage.classList.add('grabbing');
    }
    const dt=e.timeStamp-drag.time;
    if(dt>0 && (e.clientX!==drag.lastX || e.clientY!==drag.lastY)){
      const weight=Math.min(1,dt/25);
      drag.vx+=( (e.clientX-drag.lastX)/dt-drag.vx)*weight;
      drag.vy+=( (e.clientY-drag.lastY)/dt-drag.vy)*weight;
      drag.lastX=e.clientX;drag.lastY=e.clientY;drag.time=e.timeStamp;
    }
    const deg=61.5/radius;
    drag.tilt=clamp(drag.fromX-(drag.touch?0:dy)*deg,16);
    drag.rotation=drag.fromY+dx*deg;
    // Respond immediately at the drag threshold, then combine extra samples
    // from high-frequency mice and touch screens into one paint per frame.
    if(first){paint(drag.tilt,drag.rotation);return}
    if(!raf)raf=requestAnimationFrame(()=>{
      raf=0;
      paint(drag.tilt,drag.rotation);
    });
  }
  stage.addEventListener('pointermove',move);
  stage.addEventListener('pointerup',e=>{
    if(!drag || e.pointerId!==drag.id)return;
    move(e);
    const last=drag;
    drag=null;
    if(!last.moved)return;
    stop();
    stage.classList.remove('grabbing');
    paint(last.tilt,last.rotation);
    if(reduced.matches || e.timeStamp-last.time>85)return;
    const deg=61.5/radius;
    coast(clamp(last.vx,2.5)*deg,last.touch?0:clamp(last.vy,2)*deg);
  });
  stage.addEventListener('lostpointercapture',e=>{
    if(drag && e.pointerId===drag.id){
      stop();drag=null;tap=null;
      stage.classList.remove('grabbing');
    }
  });
  stage.addEventListener('click',()=>{
    if(tap)open(tap);
    tap=null;
  });
  const [previous,forward]=all('.dome-arrows button',root);
  previous.onclick=()=>next(-1);
  forward.onclick=()=>next(1);
  reel.append(root);
  measure();
  status.textContent='Use left and right arrows to choose a photo. Press Enter to view it.';
  new ResizeObserver(measure).observe(root);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible && intro)tween(0,0,850);
    if(!visible && !intro)stop();
  }).observe(root);
  reel.addEventListener('keydown',e=>{
    if(e.altKey || e.metaKey || e.ctrlKey)return;
    if(e.key==='ArrowLeft' || e.key==='ArrowRight'){
      e.preventDefault();
      next(e.key==='ArrowRight'?1:-1);
    }else if((e.target===root || e.target===reel) && (e.key==='Enter'||e.key===' ')){
      e.preventDefault();
      open(columns[wrap(center,columns.length)].children[2]);
    }
  });
}

function initialiseReel(reel){
  const rail=one('.frames',reel);
  const source=one('template',rail);
  if(source)rail.replaceChildren(source.content);
  const originals=all('[data-frame]',rail);
  const photos=originals.map(el=>one('img',el));
  const size=photos.length;
  const counter=one('.frame-number',reel);
  const status=document.createElement('span');
  status.className='sr';
  status.setAttribute('role','status');
  status.setAttribute('aria-live','polite');
  status.setAttribute('aria-atomic','true');
  status.id=reel.id+'-current';
  rail.setAttribute('aria-describedby',status.id);
  let cursor=0, target=null, timer, drag, touched=false, moving=false;
  const describe=()=>`Photo ${cursor+1} of ${size}. ${photos[cursor].alt}`;
  status.textContent=describe();
  reel.append(status);
  const copies=items=>items.map(el=>{
    const copy=document.createElement('span');
    copy.dataset.frame=el.dataset.frame;
    copy.setAttribute('aria-hidden','true');
    const image=one('img',el).cloneNode();
    image.alt='';
    copy.append(image);
    return copy;
  });
  let frames=[],padding=0;
  const offsets=[];
  let width,height;
  let navigating=false;
  function positionCurrent(){
    rail.scrollTo({left:offsets[padding+cursor],behavior:'instant'});
    if(status.textContent!==describe())status.textContent=describe();
  }
  const resized=()=>width!==rail.clientWidth || height!==rail.clientHeight;
  function align(){
    clearTimeout(timer);
    width=rail.clientWidth;
    height=rail.clientHeight;
    // Only mirror enough frames to fill the viewport and a little extra
    // for a swipe. Widths vary, especially for the Barcelona portraits.
    const desired=Math.min(size,Math.ceil(width/Math.max(1,height*.8))+2);
    if(desired!==padding){
      padding=desired;
      frames=[...copies(originals.slice(-padding)),...originals,...copies(originals.slice(0,padding))];
      rail.replaceChildren(...frames);
    }
    const inset=parseFloat(getComputedStyle(rail).scrollPaddingLeft);
    offsets.length=frames.length;
    frames.forEach((el,i)=>offsets[i]=el.offsetLeft-inset);
    navigating=false;
    positionCurrent();
    target=null;
  }
  align();
  new ResizeObserver(()=>{if(resized())align()}).observe(rail);
  function nearest(){
    const x=rail.scrollLeft;
    return offsets.reduce((best,position,i)=>Math.abs(position-x)<Math.abs(offsets[best]-x)?i:best,0);
  }
  function update(n){
    if(n===cursor)return;
    cursor=n;
    counter.textContent=count(n,size);
  }
  function settle(){
    if(touched || drag || resized())return;
    const i=nearest();
    update(Number(frames[i].dataset.frame));
    target=null;
    navigating=false;
    positionCurrent();
  }
  function afterMovement(){
    clearTimeout(timer);
    timer=setTimeout(settle,180);
  }
  rail.addEventListener('scroll',()=>{
    // A browser can snap during layout, before ResizeObserver has remeasured.
    // Ignore that movement until the current picture has been repositioned.
    if(resized())return;
    // Page jumps can re-snap a newly mounted rail to a mirrored frame.
    // Keep the selected image until the visitor actually moves this reel.
    if(!navigating){
      if(Math.abs(rail.scrollLeft-offsets[padding+cursor])>2)positionCurrent();
      return;
    }
    update(Number(frames[nearest()].dataset.frame));
    afterMovement();
  },{passive:true});
  rail.addEventListener('touchstart',()=>{touched=true;navigating=true;target=null;moving=false},{passive:true});
  for(const event of ['touchend','touchcancel'])rail.addEventListener(event,()=>{
    touched=false;afterMovement();
  },{passive:true});
  rail.addEventListener('wheel',e=>{
    if(e.deltaX || e.shiftKey){navigating=true;target=null;afterMovement()}
  },{passive:true});
  function move(step){
    navigating=true;
    let from=target??nearest();
    // A second click can arrive before the last wrap has settled.
    if(from<padding || from>=padding+size){
      from=padding+Number(frames[from].dataset.frame);
      rail.scrollLeft=offsets[from];
    }
    const dest=from+step;
    target=dest;
    rail.scrollTo({left:offsets[dest],behavior:reduced.matches?'instant':'smooth'});
    afterMovement();
  }
  for(const b of all('[data-shift]',reel))b.onclick=()=>move(Number(b.dataset.shift));
  function expand(i){
    images=photos;
    showPhoto(i);
    // Keep the visible frame aligned when returning from the fullscreen viewer.
    rail.focus({preventScroll:true});
    picture.addEventListener('close',()=>{
      update(index);
      navigating=false;
      positionCurrent();
    },{once:true});
    openDialog(picture);
  }
  reel.addEventListener('keydown',e=>{
    if(e.altKey || e.metaKey || e.ctrlKey)return;
    if(e.key==='ArrowLeft' || e.key==='ArrowRight'){
      e.preventDefault();move(e.key==='ArrowRight'?1:-1);
    } else if((e.key==='Enter'||e.key===' ') && (e.target===rail||e.target===reel)){
      e.preventDefault();expand(cursor);
    }
  });
  rail.addEventListener('pointerdown',e=>{
    moving=false;
    if(e.pointerType!=='mouse'||e.button!==0)return;
    target=null;
    drag={x:e.clientX,left:rail.scrollLeft};
  });
  rail.addEventListener('pointermove',e=>{
    if(!drag||!e.buttons)return;
    const dx=e.clientX-drag.x;
    if(!moving && Math.abs(dx)<6)return;
    if(!moving){
      moving=true;
      navigating=true;
      rail.setPointerCapture(e.pointerId);
      rail.classList.add('dragging');
    }
    rail.scrollLeft=drag.left-dx;
  });
  function drop(){
    if(!drag)return;
    drag=null;
    if(moving){
      const i=nearest();
      rail.classList.remove('dragging');
      rail.scrollTo({left:offsets[i],behavior:reduced.matches?'instant':'smooth'});
    }
    afterMovement();
  }
  window.addEventListener('pointerup',drop);
  rail.addEventListener('pointercancel',drop);
  window.addEventListener('blur',drop);
  rail.addEventListener('click',e=>{
    const frame=e.target.closest('[data-frame]');
    if(frame && !moving)expand(Number(frame.dataset.frame));
  });
}
