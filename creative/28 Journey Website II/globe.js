// Dotted orthographic globe. The SVG underneath is the non-interactive fallback.
import land from './globe-land.js';

const globe = document.querySelector('.opening .earth');
const map = globe.querySelector('canvas');
// Keep pixel transfers on the CPU for the per-frame ImageData upload.
const ctx = map.getContext('2d',{willReadFrequently:true});
const resetButton = globe.querySelector('.globe-reset');
const route = globe.querySelector('#race-route');
const leaders = globe.querySelector('.leaders');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const rad = Math.PI / 180;
const cos = Math.cos, sin = Math.sin;
const rollC = cos(12 * rad), rollS = sin(12 * rad);
const limit = (x,min,max) => Math.max(min,Math.min(max,x));
const startYaw = 60 * rad, startPitch = 30 * rad;
let yaw = startYaw, pitch = startPitch;
const palette = ['#213ea4','#244dea','#345bff','#507dff','#7298ff','#96beff','#c6e3ff','#e1f3ff']
  .map(hex=>[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16)));
const cities = [
  ['lon',-.1276,51.5072],
  ['bcn',2.1734,41.3851],
  ['sfo',-122.4194,37.7749]
].map(([id,lon,lat]) => ({
  link:globe.querySelector('.'+id), point:unit(lon,lat), sf:id==='sfo'
}));

function unit(lon,lat) {
  return [cos(lat*rad)*sin(lon*rad),sin(lat*rad),cos(lat*rad)*cos(lon*rad)];
}

// Rotate every layer with the same three axes. Screen space uses the original
// 1000 x 1000 route drawing, with z positive on the visible hemisphere.
const matrix = new Float64Array(9);
function orient() {
  const a=cos(yaw), b=sin(yaw), c=cos(pitch), d=sin(pitch);
  matrix.set([
    rollC*a+rollS*b*d, rollS*c, rollC*b-rollS*a*d,
    rollS*a-rollC*b*d, -rollC*c, rollS*b+rollC*a*d,
    -c*b, d, c*a
  ]);
}
function project([x,y,z]) {
  const m=matrix;
  return [500+485*(m[0]*x+m[1]*y+m[2]*z),
          500+485*(m[3]*x+m[4]*y+m[5]*z),
          m[6]*x+m[7]*y+m[8]*z];
}

const grid=[];
let dots;
function makeAtlas() {
  // Precompute trigonometry once, including points on the reverse side.
  for(let lon=-180;lon<180;lon+=15)
    grid.push(new Float32Array(Array.from({length:46},(_,i)=>unit(lon,4*i-90)).flat()));
  for(let lat=-75;lat<=75;lat+=15)
    grid.push(new Float32Array(Array.from({length:91},(_,i)=>unit(4*i-180,lat)).flat()));
  const xyz=[];
  let seed=178;
  for(const [row,...spans] of land) {
    const lat=row*.85, step=.85/cos(lat*rad);
    for(let i=0;i<spans.length;i+=2) {
      for(let j=0;j<spans[i+1];j++) {
        seed=seed*16807%2147483647;
        xyz.push(...unit((spans[i]+j+.5*(row%2))*step,lat),seed/2147483647);
      }
    }
  }
  dots = new Float32Array(xyz);
}

// Keep the rim and ocean in static CSS layers. Rasterise only the moving
// geography, in one reusable image instead of thousands of tiny strokes.
let width=0, surface, moving=false;
function setup() {
  const w=globe.getBoundingClientRect().width;
  if(!w || w===width) return;
  width=w;
  schedule();
}
function setMotion(active) {
  if(moving===active) return;
  moving=active;
  globe.classList.toggle('moving',active);
}
function drawAtlas() {
  // One screen pixel per sample while turning. Sharpen on the last frame.
  const side=moving ? limit(Math.round(width),340,640)
                    : Math.min(1600,Math.round(width*Math.max(2,devicePixelRatio)));
  if(!surface || surface.width!==side) {
    map.width=map.height=side;
    surface=ctx.createImageData(side,side);
    ctx.setTransform(side/1000,0,0,side/1000,0,0);
    ctx.strokeStyle='#668fff61';
    ctx.lineWidth=1.1;
  }
  const pixels=surface.data, m=matrix;
  pixels.fill(0);
  const center=(side-1)/2, radius=.485*side;
  for(let i=0;i<dots.length;i+=4) {
    const a=dots[i],b=dots[i+1],c=dots[i+2];
    const depth=m[6]*a+m[7]*b+m[8]*c;
    if(depth<=0) continue;
    const x=center+radius*(m[0]*a+m[1]*b+m[2]*c);
    const y=center+radius*(m[3]*a+m[4]*b+m[5]*c);
    const glint=dots[i+3], light=.42*(1-depth)+.4*(.8-y/side)+.34*glint;
    const n=glint>.965 ? 7 : limit(Math.floor(light*7),0,6);
    const rgb=palette[n],r=side*(3.5+.155*n)/2000;
    // Antialias the edge of each dot without a canvas path or allocation.
    const edge=r+.5,edge2=edge*edge,weight=255/(2*r);
    const left=Math.ceil(x-edge),right=x+edge;
    for(let py=Math.ceil(y-edge);py<=y+edge;py++){
      const span=edge2-(py-y)*(py-y);
      let offset=4*(py*side+left);
      for(let px=left;px<=right;px++,offset+=4){
        const alpha=(span-(px-x)*(px-x))*weight;
        if(alpha<=pixels[offset+3])continue;
        pixels[offset]=rgb[0];
        pixels[offset+1]=rgb[1];
        pixels[offset+2]=rgb[2];
        pixels[offset+3]=alpha;
      }
    }
  }
  ctx.putImageData(surface,0,0);
  ctx.beginPath();
  for(const line of grid) {
    let drawing=false;
    for(let i=0;i<line.length;i+=3) {
      const a=line[i], b=line[i+1], c=line[i+2];
      if(m[6]*a+m[7]*b+m[8]*c<0) {drawing=false;continue}
      const x=500+485*(m[0]*a+m[1]*b+m[2]*c);
      const y=500+485*(m[3]*a+m[4]*b+m[5]*c);
      if(drawing) ctx.lineTo(x,y);
      else ctx.moveTo(x,y);
      drawing=true;
    }
  }
  ctx.stroke();
}

const pair=(x,y)=>x.toFixed(1)+' '+y.toFixed(1);
function drawCities() {
  let ticks='';
  const positions=cities.map(({link,point,sf},i)=>{
    const [x,y,z]=project(point);
    if(link.hidden!==(z<=0)) link.hidden=z<=0;
    if (z<=0) return null;
    link.style.transform='translate3d('+x*width/1000+'px,'+y*width/1000+'px,0) translate(-50%,-50%)';
    link.style.opacity=Math.min(1,z*12);
    // Move labels to the inside at the rim, where the page would clip them.
    const west=sf ? x>165 : x>885;
    link.classList.toggle('flip',sf!==west);
    const dx=(west?-1:1)*(sf?52:48), dy=[-62,42,56][i];
    ticks+='M'+pair(x,y)+'l'+pair(dx,dy)+'h'+(west?-1:1)*(sf?52:75);
    return [x,y,z];
  });
  leaders.setAttribute('d',ticks);
  const [lon,bcn,sfo]=positions;
  let path='';
  if(lon && bcn) {
    path='M'+pair(...lon)+'Q'+pair(lon[0]+108,lon[1]+10)+' '+pair(...bcn);
  }
  if(bcn && sfo) {
    const [x,y]=bcn, [u,v]=sfo, dx=x-u;
    const rise=Math.min(315,Math.hypot(dx,y-v)*.47,y+110,v+110);
    path+=(lon?'':'M'+pair(x,y))+'C'+pair(x-dx*.18,y-rise*.92)+' '+pair(u+dx*.34,v-rise)+' '+pair(u,v);
  }
  route.setAttribute('d',path);
}

let frame=0, dirty=false, grabbed=false;
let vx=0, vy=0, lastTime=0;
function draw() {
  if(!width) return;
  orient();
  drawAtlas();
  drawCities();
  if(resetButton.hidden===dirty) resetButton.hidden=!dirty;
  if(map.hidden) {
    map.hidden=false;
    globe.querySelector('img').hidden=true;
  }
}
function rotate(dx,dy) {
  yaw+=dx;
  pitch=limit(pitch+dy,-Math.PI/2,Math.PI/2);
  dirty=true;
}
function tick(time) {
  frame=0;
  if(vx || vy) {
    const dt=limit(time-lastTime,0,40);
    lastTime=time;
    rotate(vx*dt,vy*dt);
    const decay=Math.exp(-dt/150);
    vx*=decay;
    vy*=decay;
    if(Math.hypot(vx,vy)<.00008) vx=vy=0;
    else schedule();
  }
  setMotion(grabbed || Boolean(vx || vy));
  draw();
}
function schedule() {
  if(!frame) frame=requestAnimationFrame(tick);
}
function stop() { vx=vy=0; }
function reset() {
  stop();
  yaw=startYaw;
  pitch=startPitch;
  dirty=false;
  globe.focus({preventScroll:true});
  schedule();
}

function controls() {
  let drag=null, blockClick=false;
  globe.tabIndex=0;
  globe.setAttribute('aria-label','Race globe. Drag or use arrow keys to rotate. Press Home to reset. Use the city list to choose a race.');
  globe.classList.add('interactive');
  globe.addEventListener('dragstart',e=>e.preventDefault());
  globe.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || e.target.closest('button'))return;
    stop();
    blockClick=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,active:false,vx:0,vy:0};
  });
  globe.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.active) {
      if(Math.hypot(dx,dy)<5)return;
      // A vertical swipe should scroll the page even when it starts on the map.
      if(e.pointerType==='touch' && Math.abs(dy)>Math.abs(dx)){drag=null;return}
      drag.active=blockClick=grabbed=true;
      globe.setPointerCapture(e.pointerId);
      globe.classList.add('dragging');
    }
    const dt=Math.max(8,e.timeStamp-drag.t);
    const ax=dx*2.55/width, ay=dy*2.2/width;
    rotate(ax,ay);
    drag.vx=limit(.4*drag.vx+.6*ax/dt,-.005,.005);
    drag.vy=limit(.4*drag.vy+.6*ay/dt,-.003,.003);
    drag.x=e.clientX;drag.y=e.clientY;drag.t=e.timeStamp;
    schedule();
  });
  function end(e) {
    if(!drag || (e.pointerId!=null && e.pointerId!==drag.id))return;
    if(e.type==='pointerup' && drag.active && !reduced.matches && e.timeStamp-drag.t<80) {
      vx=drag.vx;vy=drag.vy;lastTime=performance.now();schedule();
    }
    if(grabbed) {
      globe.classList.remove('dragging');
      grabbed=false;
      schedule();
    }
    drag=null;
  }
  for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,end);
  globe.addEventListener('lostpointercapture',e=>{if(e.target===globe)end(e)});
  globe.addEventListener('click',e=>{
    if(blockClick && e.detail>0 && !e.target.closest('button')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      blockClick=false;
    }
  },true);
  globe.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Home') { e.preventDefault();reset();return; }
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!step)return;
    e.preventDefault();
    stop();
    if(e.target!==globe)globe.focus({preventScroll:true});
    rotate(step[0]*rad*15,step[1]*rad*15);
    schedule();
  });
  resetButton.addEventListener('click',reset);
}

function start() {
  makeAtlas();
  controls();
  const resize=new ResizeObserver(()=>{setup();schedule()});
  resize.observe(globe);
  setup();
}
if(ctx && 'IntersectionObserver' in window) {
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    observer.disconnect();
    start();
  },{rootMargin:'700px'});
  observer.observe(globe);
} else if(ctx) start();
