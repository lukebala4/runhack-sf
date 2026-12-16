'use strict';
const one = (sel,root=document) => root.querySelector(sel);
const all = (sel,root=document) => Array.from(root.querySelectorAll(sel));
const byId = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const portrait = matchMedia('(orientation:portrait)');
const cover = one('.opening'), menu=byId('directory'), picture=byId('picture');
const where = one('.where'), mast=one('.mast'), film=one('#player video');

function preview(link){
  const city=link?.hash.slice(1);
  if (city===cover.dataset.peek) return;
  if (city) cover.dataset.peek=city;
  else delete cover.dataset.peek;
  all('.peek').forEach(img=>img.classList.toggle('on',img.dataset.for===city));
  all('.names a').forEach(a=>a.classList.toggle('selected',a===link));
}
function listenForChoice(nav,show){
  nav.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse' && !portrait.matches && innerWidth>740 && innerHeight>560) show(e.target.closest('a'));
  });
  nav.addEventListener('pointerleave',()=>show());
  nav.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible') && !portrait.matches) show(e.target.closest('a'))});
  nav.addEventListener('focusout',()=>show());
}
listenForChoice(one('.names'),preview);

// Keep the next race in view until someone explores a past event.
const menuPreview=one('.menu-art img');
const menuCaption=one('.menu-art span');
function menuArt(link){
  const city=link?.hash.slice(1) || 'san-francisco';
  if(menuPreview.dataset.city===city)return;
  const art=one('.peek[data-for="'+city+'"]');
  menuPreview.dataset.city=city;
  menuPreview.src=art.dataset.menuSrc || art.dataset.src;
  menuCaption.textContent=link?.querySelector('span').textContent || '';
}
// On compact screens the bridge sits behind the SF title and stays there.
const sidePreview=matchMedia('(min-width:661px) and (min-height:531px)');
for(const link of all('.menu-past a')){
  link.addEventListener('pointerenter',e=>{
    if(sidePreview.matches && e.pointerType!=='touch')menuArt(link);
  });
  link.addEventListener('pointerleave',()=>menuArt());
  link.addEventListener('focus',()=>{if(sidePreview.matches)menuArt(link)});
  link.addEventListener('blur',()=>menuArt());
}
sidePreview.addEventListener('change',()=>{if(menu.open)menuArt()});

// Load each city photo on hover or keyboard focus.
function preparePreview(event){
  const link=event.target.closest('a');
  if(!link || portrait.matches || (event.type==='pointerover' && event.pointerType!=='mouse'))return;
  const image=one('.peek[data-for="'+link.hash.slice(1)+'"]');
  if(image && !image.hasAttribute('src'))image.src=image.dataset.src;
}
one('.names').addEventListener('pointerover',preparePreview);
one('.names').addEventListener('focusin',preparePreview);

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

const syncClip=()=>document.dispatchEvent(new Event("dialog-change"));
function closeDialogs(){
  all('dialog[open]').forEach(dialog=>dialog.close());
}
function openDialog(dialog){
  closeDialogs();
  if(dialog===menu) menuArt();
  dialog.showModal();
  syncClip();
  if (dialog.id==='player'){
    film.muted=true;
    film.play().catch(()=>{});
  }
}
for(const dialog of all('dialog')){
  dialog.addEventListener('close',()=>{
    if(dialog.id==='player')film.pause();
    syncClip();
  });
  one('[data-close]',dialog).onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const box=dialog.getBoundingClientRect();
    if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) dialog.close();
  });
}
all('[data-open]').forEach(btn=>btn.onclick=e=>{
  e.preventDefault();
  const dialog=byId(btn.dataset.open);
  if (btn.dataset.entry==='independent') {
    dialog.dataset.entry=btn.dataset.entry;
    one('.invite-summary',dialog).textContent='We’ll email you when independent entries open. Apply solo or with two teammates.';
  }
  openDialog(dialog);
});


let images=[],index=0;
const count=(i,total)=>String(i+1).padStart(2,'0')+' / '+String(total).padStart(2,'0');
function showPhoto(i){
  index=(i+images.length)%images.length;
  const src=images[index];
  const img=one('img',picture);
  img.src=src.currentSrc || src.src; img.alt=src.alt;
  one('.rail span',picture).textContent=count(index,images.length);
}
one('.next',picture).onclick=()=>showPhoto(index+1);
one('.prev',picture).onclick=()=>showPhoto(index-1);
picture.addEventListener('keydown',e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();showPhoto(index+(e.key==='ArrowRight'?1:-1));
  }
});
let start;
picture.addEventListener('touchstart',e=>start=e.touches[0].clientX,{passive:true});
picture.addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-start;
  if(Math.abs(dx)>50)showPhoto(index+(dx<0?1:-1));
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
  ['#timeline','#san-francisco'],['#timeline-heading','#san-francisco'],
  ['#questions','#race-day'],['#numbers','#impact'],['#distance','#impact'],
  ['#sauna','blog.html#london'],['#leaderboard','mechanics.html#leaderboard']
]);
if(oldLocations.has(location.hash))location.replace(oldLocations.get(location.hash));

const sections={rule:'The rule',london:'London',barcelona:'Barcelona','san-francisco':'San Francisco'};
function displaySection(id){
  where.hidden=!id;
  where.textContent=sections[id] || '';
  mast.classList.toggle('solid',Boolean(id));
}
displaySection('');

// The same city can be chosen by name or by its pin on the map.
const mapNav=one('.opening .earth');
const cityLinks=all('.names a');
function highlightCity(pin){
  const city=pin && !mapNav.classList.contains('dragging') ? pin.hash : '';
  cityLinks.forEach(link=>link.classList.toggle('from-map',link.hash===city));
}
listenForChoice(mapNav,highlightCity);
mapNav.addEventListener('pointerdown',()=>highlightCity());

function closeNavigation(){
  if(menu.open)menu.close();
  preview();
}
all('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
  if(e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || a.dataset.open)return;
  closeNavigation();
  if(!a.closest('.names,.earth,.menu-main,.finish,.partnership,.intro,.brand,.photo-link,.closing-actions,.chapter-jump,.race-answers'))return;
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
  const jump=a.closest('.names,.earth,.menu-main,.chapter-jump,.finish-bar') || dest===cover || dest.id==='sponsor';
  dest.scrollIntoView({behavior:reduced.matches||jump?'instant':'auto'});
}));
matchMedia('(orientation:portrait)').addEventListener('change',()=>preview());
window.addEventListener('popstate',()=>{trackingScroll=false;closeDialogs();preview()});

// Keep explicit links and browser history intact. Update a copied link only after
// the visitor has moved into a different part of the story and stopped scrolling.
let trackingScroll=false, scrollIdle, navFrame, activeSection;
let activeMenuId;
const menuLinks=all('.menu-main a');
const anchors=all('section[data-nav],.photo-reel,#film,#race-day,#faq');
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
  return cover;
}
function markChapter(){
  navFrame=0;
  const anchor=currentAnchor(anchors);
  const section=anchor.closest('section[data-nav]') || cover;
  if(activeSection!==section){
    activeSection=section;
    displaySection(section.dataset.nav);
  }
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
  const hash=anchor===cover?'':'#'+anchor.id;
  if(location.hash!==hash)history.replaceState(history.state,'',location.pathname+location.search+hash);
}
window.addEventListener('scroll',()=>{
  if(!navFrame)navFrame=requestAnimationFrame(markChapter);
  clearTimeout(scrollIdle);
  if(trackingScroll)scrollIdle=setTimeout(recordPosition,220);
},{passive:true});
window.addEventListener('resize',markChapter);
markChapter();


(() => {
  const dialog = document.getElementById('waitlist');
  const canRegister = ['https://www.runninghackathon.com', 'https://runninghackathon.com'].includes(location.origin);
  const form = dialog.querySelector('form');
  const { email, website } = form.elements;
  const submit = form.querySelector('button');
  const heading = dialog.querySelector('h2');
  const [first, second] = heading.querySelectorAll('span');
  const summary = dialog.querySelector('.invite-summary');
  const intro = [first.textContent, second.textContent, summary.textContent];
  const status = dialog.querySelector('#invite-status');
  const invite = dialog.querySelector('.team-invite');
  const fallback = invite.querySelector('textarea');
  const share = {
    title: 'Running Hackathon San Francisco',
    text: 'Want to race with me in San Francisco in April 2027? Three of us take turns running and building software by voice.',
    url: 'https://www.runninghackathon.com/#san-francisco'
  };
  let pending;

  if (navigator.share) invite.querySelector('#invite-hint').textContent = 'Choose how to share the race link.';

  function busy(value) {
    submit.disabled = email.readOnly = value;
    status.textContent = value ? 'Joining the waitlist…' : '';
  }

  function confirmSignup(duplicate) {
    form.reset();
    form.hidden = true;
    invite.hidden = false;
    first.textContent = 'You’re on';
    second.textContent = 'the list';
    summary.textContent = duplicate
      ? 'You’re already signed up. We’ll email you when entries open.'
      : 'We’ll email you when entries open.';
    heading.focus();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || form.hidden) return;
    const address = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      status.textContent = 'Please enter a valid email address.';
      email.focus();
      return;
    }
    if (!canRegister) {
      status.textContent = 'The waitlist is temporarily unavailable. Please try again later.';
      return;
    }
    busy(true);
    const request = pending = new AbortController();
    const timer = setTimeout(() => request.abort(), 15000);
    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: address, website: website.value, source: location.hostname + location.pathname + (dialog.dataset.entry ? '#' + dialog.dataset.entry : '') }),
        signal: request.signal
      });
      const result = await response.json();
      if (pending !== request) return;
      busy(false);
      if (response.ok && result.ok === true) confirmSignup(result.alreadyRegistered);
      else status.textContent = result.error || 'We couldn’t add you. Please try again.';
    } catch {
      if (pending !== request) return;
      busy(false);
      status.textContent = 'We couldn’t confirm your signup. Please try again.';
    } finally {
      clearTimeout(timer);
      if (pending === request) pending = null;
    }
  });

  invite.querySelector('button').addEventListener('click', async () => {
    status.textContent = '';
    fallback.hidden = true;
    const message = share.text + '\n' + share.url;
    try {
      if (navigator.share) await navigator.share(share);
      else {
        await navigator.clipboard.writeText(message);
        if (dialog.open && !invite.hidden) status.textContent = 'Invitation copied. Paste it into your group chat.';
      }
    } catch (error) {
      if (error.name === 'AbortError' || !dialog.open || invite.hidden) return;
      status.textContent = 'Select and copy this invitation.';
      fallback.value = message;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
    }
  });

  dialog.addEventListener('close', () => {
    pending?.abort();
    pending = null;
    busy(false);
    form.reset();
    form.hidden = false;
    invite.hidden = fallback.hidden = true;
    delete dialog.dataset.entry;
    [first.textContent, second.textContent, summary.textContent] = intro;
    dialog.scrollTop = 0;
  });
})();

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

// A shared link can open the same dialog as the cover and footer.
const invite=byId('waitlist');
function checkInvite(){
  if(location.hash==='#waitlist' && !invite.open)openDialog(invite);
}
invite.addEventListener('close',()=>{
  if(location.hash==='#waitlist') history.replaceState(null,'',location.pathname+location.search);
});
window.addEventListener('hashchange',checkInvite);
checkInvite();

// Reserve the rail's height in CSS, then populate it near the viewport.
for(const reel of all('.photo-reel'))whenNear(reel,()=>initialiseReel(reel));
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

// Map the cursor across the whole control, keeping its hit area and text still.
const rimControls='.mast [data-open="directory"], .menu-top [data-close], .finish-bar .up';
for(const button of all(rimControls+', :is(a,button):has(> svg.arr)')){
  const rim=button.matches(rimControls);
  const arrow=button.querySelector('svg.arr');
  const down=button.matches('.down'),up=button.matches('.up');
  const left=button.matches('.prev,[data-shift="-1"]');
  const diagonal=button.matches('.mast [data-open="waitlist"]');
  const follow=event=>{
    if(reduced.matches || event.pointerType!=='mouse')return;
    const box=button.getBoundingClientRect();
    const x=Math.max(-1,Math.min(1,2*(event.clientX-box.left)/box.width-1));
    if(rim)button.style.setProperty('--pointer-x',((x+1)*50).toFixed(1)+'%');
    if(!arrow)return;
    const y=Math.max(-1,Math.min(1,2*(event.clientY-box.top)/box.height-1));
    // The left arrow is mirrored, while the vertical ones are rotated.
    const [along,across]=down?[y,-x]:up?[-y,x]:left?[-x,y]:
      diagonal?[(x-y)/2,(x+y)/2]:[x,y];
    arrow.style.setProperty('--aim',(across*7).toFixed(1)+'deg');
    arrow.style.setProperty('--reach',(4.5+along*2.5).toFixed(1));
  };
  const reset=()=>{
    if(rim)button.style.removeProperty('--pointer-x');
    arrow?.style.removeProperty('--aim');
    arrow?.style.removeProperty('--reach');
  };
  button.addEventListener('pointerenter',follow);
  button.addEventListener('pointermove',follow);
  button.addEventListener('pointerleave',reset);
  button.addEventListener('pointercancel',reset);
}
