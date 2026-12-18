'use strict';

// The Running Hackathon pass uses the React Bits Lanyard constraint solver
// (David Haz, licence in assets/licenses/react-bits-LICENSE.txt). The moving
// faces are compositor layers. Only the narrow fabric ribbon needs painting.
(() => {
const dialog = document.getElementById('waitlist');
const stage = dialog?.querySelector('.pass-stage');
if (!stage) return;
const card = stage.querySelector('.pass-card');
const canvas = stage.querySelector('canvas');
let ribbon;
const texture = stage.querySelector('.strap-texture');
const hint = dialog.querySelector('.pass-hint');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const small = matchMedia('(max-width:740px)');
const JOINTS = 4, NODE_WEIGHT = 20, MAX_STEP = 1 / 960, ITERATIONS = 2;
const BEVEL = .007, THICKNESS = .018;
const layout = {width:1.6, height:2.25, hangY:1.165};
const physics = {
  gravity:47.2, hold:175.49, stiffness:1888, spring:44.93, bandDamping:37.53,
  linearDrag:1.18, angularDrag:2.01, air:.15, broadside:.5, spinAir:.03,
  nodeDrag:2, nodeAir:.2, twist:78, twistDamping:8, grip:40, gripDamping:6
};

// Small, reusable vectors keep per-step allocations out of the animation.
class Vector {
  constructor(x=0,y=0,z=0) { this.set(x,y,z); }
  set(x,y,z) { this.x=x; this.y=y; this.z=z; return this; }
  copy(v) { return this.set(v.x,v.y,v.z); }
  addScaledVector(v,s) { this.x+=v.x*s; this.y+=v.y*s; this.z+=v.z*s; return this; }
  add(v) { return this.addScaledVector(v,1); }
  sub(v) { return this.addScaledVector(v,-1); }
  subVectors(a,b) { return this.set(a.x-b.x,a.y-b.y,a.z-b.z); }
  lerpVectors(a,b,t) { return this.subVectors(b,a).multiplyScalar(t).add(a); }
  multiplyScalar(s) { return this.set(this.x*s,this.y*s,this.z*s); }
  divideScalar(s) { return this.multiplyScalar(1/s); }
  dot(v) { return this.x*v.x+this.y*v.y+this.z*v.z; }
  crossVectors(a,b) { return this.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x); }
  lengthSq() { return this.dot(this); }
  length() { return Math.sqrt(this.lengthSq()); }
  normalize() { return this.divideScalar(this.length()||1); }
  setLength(s) { return this.normalize().multiplyScalar(s); }
  distanceTo(v) { return Math.sqrt((this.x-v.x)**2+(this.y-v.y)**2+(this.z-v.z)**2); }
  applyQuaternion({x,y,z,w}) {
    const dx=2*(y*this.z-z*this.y), dy=2*(z*this.x-x*this.z), dz=2*(x*this.y-y*this.x);
    return this.set(this.x+w*dx+y*dz-z*dy, this.y+w*dy+z*dx-x*dz, this.z+w*dz+x*dy-y*dx);
  }
}
class Rotation {
  constructor() { this.identity(); }
  set(x,y,z,w) { this.x=x; this.y=y; this.z=z; this.w=w; return this; }
  identity() { return this.set(0,0,0,1); }
  copy(q) { return this.set(q.x,q.y,q.z,q.w); }
  normalize() {
    const s=1/Math.sqrt(this.x**2+this.y**2+this.z**2+this.w**2);
    return this.set(this.x*s,this.y*s,this.z*s,this.w*s);
  }
  invert() { return this.set(-this.x,-this.y,-this.z,this.w); }
  multiply(q) { return this.product(this,q); }
  premultiply(q) { return this.product(q,this); }
  product(a,b) {
    return this.set(a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,
                    a.w*b.y+a.y*b.w+a.z*b.x-a.x*b.z,
                    a.w*b.z+a.z*b.w+a.x*b.y-a.y*b.x,
                    a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z);
  }
}

const createSimulation = () => {
  const vectors = () => Array.from({ length: JOINTS + 1 }, () => new Vector());
  return {
    nodes: vectors(),
    previous: vectors(),
    velocities: vectors(),
    lengths: new Float64Array(JOINTS),
    impulses: new Float64Array(JOINTS),
    rest: 1,
    anchor: new Vector(),
    body: {
      position: new Vector(),
      previous: new Vector(),
      velocity: new Vector(),
      quaternion: new Rotation(),
      previousQuaternion: new Rotation(),
      angular: new Vector(),
      mass: 1,
      inverseInertia: new Vector(1, 1, 1),
      hang: new Vector()
    },
    grab: null,
    turn: 0,
    twist: 0,
    twistRaw: 0,
    calm: 0
  };
};

const scratch = {
  a: new Vector(),
  b: new Vector(),
  c: new Vector(),
  d: new Vector(),
  e: new Vector(),
  f: new Vector(),
  g: new Vector(),
  pin: new Vector(),
  q: new Rotation(),
  r: new Rotation()
};

const applyInverseInertia = (body, vector, out) => {
  scratch.r.copy(body.quaternion).invert();
  out.copy(vector).applyQuaternion(scratch.r);
  out.set(out.x * body.inverseInertia.x, out.y * body.inverseInertia.y, out.z * body.inverseInertia.z);
  return out.applyQuaternion(body.quaternion);
};

const rotateBody = (q, w) => {
  const { x: qx, y: qy, z: qz, w: qw } = q;
  q.x += 0.5 * (w.x * qw + w.y * qz - w.z * qy);
  q.y += 0.5 * (w.y * qw + w.z * qx - w.x * qz);
  q.z += 0.5 * (w.z * qw + w.x * qy - w.y * qx);
  q.w += 0.5 * (-w.x * qx - w.y * qy - w.z * qz);
  q.normalize();
};

const bodyWeight = (body, r, normal) => {
  const rn = scratch.c.crossVectors(r, normal);
  return 1 / body.mass + rn.dot(applyInverseInertia(body, rn, scratch.d));
};

const pushBody = (body, r, impulse) => {
  body.position.addScaledVector(impulse, 1 / body.mass);
  rotateBody(body.quaternion, applyInverseInertia(body, scratch.e.crossVectors(r, impulse), scratch.f));
};

const solveSegment = (sim, i, h, physics) => {
  const { nodes, body } = sim;
  const a = nodes[i];
  const wa = i === 0 ? 0 : NODE_WEIGHT;
  const last = i === JOINTS - 1;
  const r = scratch.g;
  let b = nodes[i + 1];
  if (last) {
    r.copy(body.hang).applyQuaternion(body.quaternion);
    b = scratch.b.copy(body.position).add(r);
  }
  const delta = scratch.a.subVectors(b, a);
  const length = delta.length();
  const stretch = length - sim.rest;
  if (stretch <= 0 || length < 1e-9) return;
  const normal = delta.divideScalar(length);
  const wb = last ? bodyWeight(body, r, normal) : NODE_WEIGHT;
  const rate = (length - sim.lengths[i]) / h;
  const tension =
    physics.hold * Math.tanh((physics.stiffness * stretch) / physics.hold) +
    physics.spring * stretch +
    physics.bandDamping * Math.max(0, rate);
  const room = tension * h * h - sim.impulses[i];
  if (room <= 0) return;
  const lambda = Math.min(stretch / (wa + wb), room);
  sim.impulses[i] += lambda;
  if (wa) a.addScaledVector(normal, lambda * wa);
  if (last) pushBody(body, r, normal.multiplyScalar(-lambda));
  else b.addScaledVector(normal, -lambda * wb);
};

const solvePin = (body, grab, target) => {
  const r = scratch.g.copy(grab.local).applyQuaternion(body.quaternion);
  const delta = scratch.a.copy(target).sub(body.position).sub(r);
  const distance = delta.length();
  if (distance < 1e-9) return;
  const normal = delta.divideScalar(distance);
  const lambda = distance / bodyWeight(body, r, normal);
  pushBody(body, r, normal.multiplyScalar(lambda));
};

const placeHanging = (sim, layout, intro) => {
  const { nodes, previous, velocities, body, anchor } = sim;
  nodes[0].copy(anchor);
  for (let i = 1; i <= JOINTS; i++) {
    nodes[i].copy(nodes[i - 1]);
    nodes[i].x += intro ? sim.rest * .14 : 0;
    nodes[i].y -= intro ? sim.rest * .99 : sim.rest;
  }
  body.quaternion.identity();
  if (intro) body.quaternion.set(0, 0, Math.sin(.07), Math.cos(.07));
  body.hang.set(0, layout.hangY, 0);
  const offset = scratch.a.copy(body.hang).applyQuaternion(body.quaternion);
  body.position.copy(nodes[JOINTS]).sub(offset);
  body.previous.copy(body.position);
  body.previousQuaternion.copy(body.quaternion);
  body.velocity.set(0, 0, 0);
  body.angular.set(0, 0, 0);
  for (let i = 0; i <= JOINTS; i++) {
    previous[i].copy(nodes[i]);
    velocities[i].set(0, 0, 0);
  }
  sim.lengths.fill(sim.rest);
  sim.turn = 0;
  sim.twist = 0;
  sim.twistRaw = 0;
  sim.calm = 0;
};

const configureSimulation = (sim, layout, length) => {
  sim.rest = length / JOINTS;
  const { width, height } = layout;
  const body = sim.body;
  const t = THICKNESS + BEVEL * 2;
  body.mass = 1;
  body.inverseInertia.set(
    12 / (height * height + t * t),
    12 / (width * width + t * t),
    12 / (width * width + height * height)
  );
  body.hang.set(0, layout.hangY, 0);
};

const stepSimulation = (sim, dt, physics) => {
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6));
  const h = dt / steps;
  const { nodes, previous, velocities, body } = sim;
  const grab = sim.grab;
  const pin = scratch.pin;
  const nodeDrag = Math.exp(-physics.nodeDrag * h);
  const linearDrag = Math.exp(-physics.linearDrag * h);
  const angularDrag = Math.exp(-physics.angularDrag * h);

  for (let s = 0; s < steps; s++) {
    for (let i = 1; i < JOINTS; i++) {
      const v = velocities[i];
      v.y -= physics.gravity * h;
      previous[i].copy(nodes[i]);
      nodes[i].addScaledVector(v, h);
    }

    body.previous.copy(body.position);
    body.previousQuaternion.copy(body.quaternion);
    const q = body.quaternion;
    if (grab) {
      const turn = scratch.q.copy(grab.rotation).multiply(scratch.r.copy(q).invert());
      if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
      const torque = scratch.a.set(turn.x, turn.y, turn.z).multiplyScalar(2 * physics.grip);
      torque.addScaledVector(body.angular, -physics.gripDamping);
      body.angular.addScaledVector(applyInverseInertia(body, torque, scratch.b), h);
    }
    const up = scratch.a.set(0, 1, 0).applyQuaternion(q);
    const front = scratch.b.set(-up.x * up.z, -up.y * up.z, 1 - up.z * up.z);
    if (front.lengthSq() > 1e-3) {
      const facing = scratch.d.set(0, 0, 1).applyQuaternion(q);
      const raw = Math.atan2(scratch.e.crossVectors(front, facing).dot(up), front.dot(facing));
      let turned = raw - sim.twistRaw;
      if (turned > Math.PI) turned -= Math.PI * 2;
      else if (turned < -Math.PI) turned += Math.PI * 2;
      sim.twist += turned;
      sim.twistRaw = raw;
    }
    if (!grab) {
      const spin = body.angular.dot(up);
      body.angular.addScaledVector(up, (physics.twist * (sim.turn - sim.twist) - physics.twistDamping * spin) * h);
    }
    body.velocity.y -= physics.gravity * h;
    body.position.addScaledVector(body.velocity, h);
    rotateBody(body.quaternion, scratch.f.copy(body.angular).multiplyScalar(h));

    sim.impulses.fill(0);
    if (grab) pin.lerpVectors(grab.from, grab.target, (s + 1) / steps);
    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      for (let i = 0; i < JOINTS; i++) solveSegment(sim, i, h, physics);
      if (grab) solvePin(body, grab, pin);
    }

    for (let i = 1; i < JOINTS; i++) {
      const v = velocities[i].subVectors(nodes[i], previous[i]).divideScalar(h).multiplyScalar(nodeDrag);
      v.multiplyScalar(1 / (1 + physics.nodeAir * v.length() * h));
    }
    body.velocity.subVectors(body.position, body.previous).divideScalar(h);
    const dq = scratch.q.copy(body.previousQuaternion).invert().premultiply(body.quaternion);
    body.angular.set(dq.x, dq.y, dq.z).multiplyScalar((2 / h) * (dq.w < 0 ? -1 : 1));

    const normal = scratch.a.set(0, 0, 1).applyQuaternion(body.quaternion);
    const across = body.velocity.dot(normal);
    const along = scratch.b.copy(body.velocity).addScaledVector(normal, -across);
    along.multiplyScalar(1 / (1 + physics.air * along.length() * h));
    body.velocity
      .copy(along)
      .addScaledVector(normal, across / (1 + physics.broadside * Math.abs(across) * h))
      .multiplyScalar(linearDrag);
    body.angular.multiplyScalar(angularDrag / (1 + physics.spinAir * body.angular.length() * h));
    if (body.velocity.lengthSq() > 3600) body.velocity.setLength(60);
    if (body.angular.lengthSq() > 1600) body.angular.setLength(40);

    nodes[JOINTS].copy(body.hang).applyQuaternion(body.quaternion).add(body.position);
    for (let i = 0; i < JOINTS; i++) sim.lengths[i] = nodes[i].distanceTo(nodes[i + 1]);
  }

  if (grab) grab.from.copy(grab.target);

  let energy = body.velocity.lengthSq() + body.angular.lengthSq() * 0.3;
  for (let i = 1; i < JOINTS; i++) energy += velocities[i].lengthSq() * 0.05;
  sim.calm = energy < 1.5e-3 ? sim.calm + dt : 0;
};

const sim = createSimulation();
const body = sim.body;
let width, height, unit, distance, scale, active = false, frame = 0, last, press;
const camera = new Vector();
const point = new Vector();
const ray = new Vector();
const normal = new Vector();
const inverse = new Rotation();
const points = Array.from({length:JOINTS + 1},()=>({x:0,y:0}));

// Project the cloth joints into the same perspective as the two card faces.
// Draw short overlapping strips to let the printed strap curl through a flip.
function drawRibbon() {
  const ctx = ribbon;
  if (!ctx) return;
  ctx.resetTransform();
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(let i=0;i<=JOINTS;i++) {
    const v = sim.nodes[i];
    const k = unit*distance/(distance-v.z);
    points[i].x = width/2+v.x*k;
    points[i].y = height/2-v.y*k;
  }
  const hang = points[JOINTS];
  const widthAtCard = .3384 * unit * distance/(distance-sim.nodes[JOINTS].z);
  const tip = points[JOINTS-1];
  const tilt = Math.atan2(hang.y-tip.y,hang.x-tip.x);
  const jaw = .179*unit;
  // Pull the free end into the metal clamp.
  const endX=hang.x, endY=hang.y;
  hang.x-=Math.cos(tilt)*jaw;
  hang.y-=Math.sin(tilt)*jaw;
  const printed = texture.naturalWidth && texture.complete;
  const uWidth = texture.naturalWidth || 665;
  const texels = (texture.naturalHeight||142)/widthAtCard;
  let along=0;
  ctx.fillStyle='#1311d1';
  for(let i=JOINTS;i>0;i--) {
    const a=points[i-1], b=points[i];
    const dx=b.x-a.x, dy=b.y-a.y;
    const len=Math.hypot(dx,dy);
    if(len<.1)continue;
    const nx=dx/len, ny=dy/len;
    // Keep flat sections cheap. Only the edge of a twist needs fine strips.
    const strips=Math.max(1,Math.ceil(len/(Math.abs(sim.twist)<.18?10:1.25)));
    const size=len/strips;
    for(let j=0;j<strips;j++) {
      const t=(i-(j+.5)/strips)/JOINTS;
      const sx=Math.cos(sim.twist * Math.pow(t,1.3));
      const w=widthAtCard*Math.max(.045,Math.abs(sx));
      const d=j*size;
      ctx.setTransform(nx*scale,ny*scale,-ny*scale,nx*scale,(b.x-nx*d)*scale,(b.y-ny*d)*scale);
      const start=uWidth-((along+(j+1)*size)*texels % uWidth);
      if(printed) {
        const sw=Math.min(uWidth-start,(size+1)*texels);
        ctx.drawImage(texture,start,0,sw,texture.naturalHeight,-size-.65,-w/2,size+1,w);
      } else ctx.fillRect(-size-.65,-w/2,size+1,w);
      if(w<widthAtCard*.96) {
        ctx.fillStyle='rgba(3,5,42,'+(.6*(1-Math.abs(sx)))+')';
        ctx.fillRect(-size-.65,-w/2,size+1,w);
        ctx.fillStyle='#1311d1';
      }
    }
    along+=len;
  }
  ctx.setTransform(scale,0,0,scale,endX*scale,endY*scale);
  ctx.rotate(tilt-Math.PI/2);
  const w=Math.max(3,widthAtCard*1.12*Math.abs(Math.cos(sim.twist)));
  const h=.144*unit;
  const metal=ctx.createLinearGradient(0,-jaw,0,-jaw+h);
  metal.addColorStop(0,'#545565');metal.addColorStop(.1,'#bababf');
  metal.addColorStop(.18,'#81818d');metal.addColorStop(.86,'#737483');metal.addColorStop(1,'#414351');
  ctx.fillStyle=metal;
  ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(-w/2,-jaw,w,h,Math.min(w*.14,h*.21));
  else ctx.rect(-w/2,-jaw,w,h);
  ctx.fill();
}

function render() {
  const p=body.position, q=body.quaternion;
  const angle=2*Math.acos(Math.min(1,Math.max(-1,q.w)));
  card.style.transform='translate3d('+p.x*unit+'px,'+(-p.y*unit)+'px,'+p.z*unit+'px) rotate3d('+(-q.x)+','+q.y+','+(-q.z)+','+angle+'rad)';
  drawRibbon();
}

function tick(now) {
  frame=0;
  if (!active || document.hidden) return;
  const dt=Math.min(.033,Math.max(.001,(now-last)/1000));
  last=now;
  stepSimulation(sim,dt,physics);
  if(!Number.isFinite(body.position.x+body.position.y+body.position.z+body.quaternion.w)){
    sim.grab=null;
    placeHanging(sim,layout,false);
  }
  render();
  if(sim.calm<.24)frame=requestAnimationFrame(tick);
  else stage.classList.remove('moving');
}
function wake() {
  if(!active || frame || document.hidden)return;
  sim.calm=0;
  stage.classList.add('moving');
  last=performance.now();
  frame=requestAnimationFrame(tick);
}

function sync() {
  // Other dialogs (including every photo) share this event. Avoid forcing
  // a layout of the page or starting the canvas for an inactive pass.
  if(!dialog.open && !active)return;
  const w=stage.clientWidth, h=stage.clientHeight;
  if(!dialog.open || !w || !h || document.hidden) {
    if(frame)cancelAnimationFrame(frame);
    frame=0;active=false;
    sim.grab=press=null;
    stage.classList.remove('moving','held');
    return;
  }
  if(active && w===width && h===height)return;
  width=w;height=h;
  const intro=!active&&!reduced.matches;
  active=true;
  unit=Math.min(height*(small.matches?.705:.63)/layout.height, width*.72/layout.width);
  distance=height/2/unit/Math.tan(Math.PI/15);
  camera.set(0,0,distance);
  scale=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(width*scale);
  canvas.height=Math.round(height*scale);
  stage.style.perspective=distance*unit+'px';
  card.style.width=unit*layout.width+'px';
  card.style.height=unit*layout.height+'px';
  sim.anchor.set(0,height/2/unit+.2,0);
  const top=height/unit*(small.matches?.189:.228);
  configureSimulation(sim,layout,top+.2-(layout.hangY-layout.height/2));
  sim.grab=press=null;
  placeHanging(sim,layout,intro);
  render();
  stage.classList.add('inked');
  if(!reduced.matches)wake();
}

function flip() {
  if(!active||sim.grab)return;
  const direction=sim.turn>0?-1:1;
  sim.turn=sim.turn===0?Math.PI:0;
  if(reduced.matches) {
    sim.twist=sim.twistRaw=sim.turn;
    body.quaternion.set(0,Math.sin(sim.turn/2),0,Math.cos(sim.turn/2));
    body.angular.set(0,0,0);
    render();
    return;
  }
  body.angular.addScaledVector(normal.set(0,1,0).applyQuaternion(body.quaternion),14*direction);
  wake();
}
function aim(e) {
  return ray.set((e.clientX-press.left-width/2)/unit,(height/2-e.clientY+press.top)/unit,-distance).normalize();
}
card.addEventListener('pointerdown',e=>{
  if(!active || !e.isPrimary || e.button!==0 || press)return;
  const rect=stage.getBoundingClientRect();
  press={id:e.pointerId,left:rect.left,top:rect.top,x:e.clientX,y:e.clientY,time:performance.now()};
  const dir=aim(e);
  normal.set(0,0,1).applyQuaternion(body.quaternion);
  const cosine=dir.dot(normal);
  if(Math.abs(cosine)<.05){press=null;return}
  // Keep the selected point of the swinging card pinned to the finger.
  const reach=normal.dot(point.subVectors(body.position,camera))/cosine;
  point.copy(camera).addScaledVector(dir,reach);
  sim.grab={
    local:new Vector().subVectors(point,body.position).applyQuaternion(inverse.copy(body.quaternion).invert()),
    rotation:new Rotation().copy(body.quaternion),reach,
    from:new Vector().copy(point),target:new Vector().copy(point)
  };
  card.setPointerCapture(e.pointerId);
  hint.classList.add('used');
  stage.classList.add('held');
  e.preventDefault();
  wake();
});
card.addEventListener('pointermove',e=>{
  if(!press || press.id!==e.pointerId || !sim.grab)return;
  if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>5)press.moved=true;
  sim.grab.target.copy(camera).addScaledVector(aim(e),sim.grab.reach);
  wake();
});
function release(e) {
  if(!press || press.id!==e.pointerId)return;
  const tap=e.type==='pointerup' && !press.moved && performance.now()-press.time<470;
  sim.grab=press=null;
  stage.classList.remove('held');
  if(tap)flip();
  else wake();
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])card.addEventListener(name,release);
dialog.querySelector('.pass-flip').addEventListener('click',flip);
texture.addEventListener('load',()=>{if(active)drawRibbon()});

// Keep the art out of the homepage's critical path. The card and form work
// without a framework import, shader compilation or a second rendering phase.
let primed=false;
function prime() {
  if(primed || matchMedia('(max-height:535px)').matches)return;
  primed=true;
  ribbon=canvas.getContext('2d');
  for(const img of stage.querySelectorAll('img'))img.loading='eager';
}
for(const button of document.querySelectorAll('[data-open="waitlist"]')){
  for(const name of ['pointerenter','pointerdown','focus'])button.addEventListener(name,prime,{once:true,passive:true});
}
function update(){
  if(dialog.open)prime();
  sync();
}
dialog.addEventListener('beforetoggle',e=>{if(e.newState==='open')prime()});
document.addEventListener('dialog-change',update);
document.addEventListener('visibilitychange',update);
new ResizeObserver(update).observe(stage);
update();
})();
