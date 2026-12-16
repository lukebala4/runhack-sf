// Shared by the homepage, race guide and stories.
(() => {
'use strict';
const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const menu = one('#directory');
if (!menu) return;
const opener = one('[data-open="directory"]');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');

// Keep the next race in view until someone explores a past event.
const menuPreview=one('.menu-art img');
const menuCaption=one('.menu-art span');
function menuArt(link){
  const city=link?.hash.slice(1) || 'san-francisco';
  if(menuPreview.dataset.city===city)return;
  const art=link || one('#menu-race a');
  menuPreview.dataset.city=city;
  menuPreview.src=art.dataset.menuSrc;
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

// On the guide and stories, identify the chapter currently under the masthead.
function markSection(){
  const links = all('.contents a[href^="#"]');
  if (!links.length) return;
  const line = Math.max(100, innerHeight * .25);
  const active = links.filter(link => one(link.hash).getBoundingClientRect().top <= line).pop() || links[0];
  for(const link of all('.menu-groups a')){
    const current = link.pathname === location.pathname && link.hash === active.hash;
    if(current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

opener.addEventListener('click', () => {
  markSection();
  menuArt();
  openDialog(menu);
  one('#directory .menu-main').scrollTop = 0;
});
menu.addEventListener('click', event => {
  const link = event.target.closest('a');
  if(!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  // Avoid restoring an open dialog when the visitor navigates Back.
  menu.close();
});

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
})();
