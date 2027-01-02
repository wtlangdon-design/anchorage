// player/controller.js — input listeners, movement integration, and camera follow.
// Ported from the reference input block (ref 665-689, EXCLUDING the .tab click
// listener at 690-695 which belongs to ui/panels), movement (ref 1105-1123) and
// camera (ref 1179-1194). Zero behaviour change.

import * as slide from "./slide.js?v=63";

let config, story;
let THREE, S, cam, getPlayer, getHands, setHandPose, heightAt, toast, visorEl, actions;

const keys={};
let drag=false,lx=0,ly=0,turning=0;

// The thumb stick, when there is one. It reports its own speed because there is
// A run on open ground builds: after a few seconds of it he is into his stride, and a long way goes by a good deal faster.
// Anything that slows him, or is worth slowing for, and he has to find it again.
let strode=0;
const pace_=(dt,fz)=>{const p=config.player,Q=p.stride;strode=fz<.5||S.below||S.words||S.quiet>.3||S.speed<p.walkSpeed*.8?0:strode+dt;const k=Math.max(0,Math.min(1,(strode-Q.after)/Q.takes));return p.sprintSpeed+(Q.speed-p.sprintSpeed)*k*k*(3-2*k);};
// no shift key on a phone: pushing past mobile.stick.sprintAt is the sprint.
const stick={x:0,z:0,on:false,sprint:false};
export function setStick(x,z,sprint){
  stick.x=x; stick.z=z; stick.sprint=!!sprint;
  stick.on=(x!==0||z!==0);
}
// Looking, from whatever is doing the looking. The mouse path passes its own
// sensitivities; touch passes the mobile ones, which are a little higher because
// a thumb travels less than a mouse.
export function applyLook(dx,dy,lookSens,pitchSens){
  const c=config.player.camera;
  S.mouse=true;
  S.camYaw-=dx*(lookSens||c.lookSensitivity);
  S.camPitch=Math.max(c.minPitch,Math.min(c.maxPitch,S.camPitch+dy*(pitchSens||c.pitchSensitivity)));
}

let blocked=null, drawn=null;
export function initController(cfg, st, deps){
  config = cfg;
  story = st;
  THREE = deps.THREE;
  S = deps.S;
  cam = deps.cam;
  getPlayer = deps.getPlayer;
  getHands = deps.getHands;
  setHandPose = deps.setHandPose;
  heightAt = deps.heightAt; blocked = deps.blocked; drawn = deps.drawn;
  toast = deps.toast;
  visorEl = deps.visorEl;
  actions = deps.actions;

  const camCfg = config.player.camera;

  addEventListener("keydown",e=>{
    const tag=(e.target&&e.target.tagName||"").toLowerCase();
    if(tag==="input"||tag==="textarea"||e.target.isContentEditable)return;
    const k=e.key.toLowerCase();
    if(["w","a","s","d"," ","arrowup","arrowdown","arrowleft","arrowright"].includes(k))e.preventDefault();
    keys[k]=true;
    // fps and mute are controls, not actions in the world: they work with an
    // overlay up and they do not fall through to anything else
    if(k==="f"){actions.toggleFps();return}
    if(k==="v"){actions.toggleMute();return}
    if(document.querySelector(".overlay.on")){if(k==="escape")actions.closeOverlay();return}
    if(k==="e")actions.interact();
    if(k==="l")actions.openLog();
    if(k==="m")actions.openChart();
    if(k==="h"||k==="?")actions.openKeys();
    if(k==="t")actions.transmit();
  });
  addEventListener("keyup",e=>{keys[e.key.toLowerCase()]=false});
  addEventListener("mousedown",e=>{if(e.target.tagName==="CANVAS"&&!document.querySelector(".overlay.on")){drag=true;lx=e.clientX;ly=e.clientY}});
  addEventListener("mouseup",()=>drag=false);
  addEventListener("mousemove",e=>{if(!drag)return;
    applyLook(e.clientX-lx,e.clientY-ly);
    lx=e.clientX;ly=e.clientY});
}

export function getKeys(){ return keys; }
export function clearKeys(){ for(const k in keys)keys[k]=false; }

// Movement. There is no boundary clamp anywhere any more: the canyon holds you
// because rock is genuinely in the way. A step onto ground steeper than
// player.maxClimbGrade is refused, and then retried on each axis alone so that
// walking into a wall at an angle slides you along it instead of stopping you
// dead. Worst case that is three heightAt calls a frame.
export function updateMovement(dt){
  const p=config.player;
  let fx=0,fz=0,turn=0,running=keys.shift;
  if(stick.on){ fx=stick.x; fz=stick.z; running=stick.sprint; }
  else{
    if(keys.w||keys.arrowup)fz+=1;
    if(keys.s||keys.arrowdown)fz-=1;
    if(keys.a||keys.arrowleft)turn+=1;
    if(keys.d||keys.arrowright)turn-=1;
    if(slide.sliding()){fx=-turn;turn=0}       // on his back he cannot turn; the same keys steer
  }
  // he has stopped to look at somebody (traces.js): his feet stay where they are, and he can turn and look as he likes
  if((S.held||S.words===2)&&!slide.sliding())fx=fz=0;
  // left and right turn him on the spot, or as he goes, and he walks the way he faces. A body takes a moment to start and to stop
  turning+=(turn*p.turnRate-turning)*(1-Math.exp(-dt*p.turnEase));
  if(Math.abs(turning)>.002)S.camYaw+=turning*dt;
  const mag=Math.hypot(fx,fz),spd=S.words===1?p.walkSpeed*p.listenShare:fz<0?p.walkSpeed*p.backShare:running?pace_(dt,fz):p.walkSpeed;     // nobody runs backwards
  // sitting down (game/supper.js): he is let down on to the seat, may look and turn, and any step gets him up again
  if(S.seat){ const q=S.seat,k=1-Math.exp(-dt*p.seat.ease); S.speed*=Math.exp(-dt*p.deceleration);
    if(q.up){S.px+=(q.bx-S.px)*k;S.pz+=(q.bz-S.pz)*k;if(Math.hypot(q.bx-S.px,q.bz-S.pz)<.06)S.seat=null;}
    else{S.px+=(q.x-S.px)*k;S.pz+=(q.z-S.pz)*k;q.t=(q.t||0)+dt;if(Math.abs(fz)<.4&&Math.abs(fx)<.4)q.free=true;if(q.free&&q.t>p.seat.least&&Math.hypot(fx,fz)>.5)q.rise();}
    return;}
  if(slide.sliding()){                         // off his feet: the slope has him, and he can only steer
    const m=Math.max(1,mag),cy=Math.cos(S.camYaw),sy=Math.sin(S.camYaw);
    slide.tickSlide(dt,(cy*fz+sy*fx)/m,(-sy*fz+cy*fx)/m); S.speed*=Math.exp(-dt*p.deceleration); return;
  }
  if(mag>0){
    if(S.surveying){actions.cancelSurvey()}
    fx/=mag;fz/=mag;
    const cy=Math.cos(S.camYaw),sy=Math.sin(S.camYaw);
    const wx=cy*fz+sy*fx,wz=-sy*fz+cy*fx;
    if(slide.tryStart(wx,wz,spd))return;
    S.speed+=(spd-S.speed)*(1-Math.exp(-dt*p.acceleration));      // a man in a suit does not start at full speed
    const v=Math.min(spd,S.speed),dx=wx*v*dt, dz=wz*v*dt;
    const y0=heightAt(S.px,S.pz);
    const walkable=(nx,nz)=>{
      const run=Math.hypot(nx-S.px,nz-S.pz);
      if(run<1e-6)return true;
      if(blocked&&blocked(nx,nz))return false;     // growth across the way
      return (heightAt(nx,nz)-y0)/run <= p.maxClimbGrade;
    };
    if(walkable(S.px+dx,S.pz+dz)){S.px+=dx;S.pz+=dz}
    else if(walkable(S.px+dx,S.pz)){S.px+=dx}          // slide along the wall
    else if(walkable(S.px,S.pz+dz)){S.pz+=dz}
    S.heading=Math.atan2(wx,wz);
    {const u=Math.max(0,Math.min(1,(S.speed-p.walkSpeed)/(p.sprintSpeed-p.walkSpeed)));S.bob+=dt*(p.bobRateWalk+(p.bobRateRun-p.bobRateWalk)*u)*Math.min(1,.45+.55*S.speed/p.walkSpeed)}
    // walking on by the thumb stick, before he has ever looked about, he comes round to face the way he goes
    if(!S.mouse&&fz>0){const want=Math.atan2(-wz,wx);
      let dd=((want-S.camYaw+Math.PI*3)%(Math.PI*2))-Math.PI;
      S.camYaw+=dd*Math.min(1,dt*config.player.camera.autoTurnRate)}
  }else S.speed*=Math.exp(-dt*p.deceleration);
}

// The camera. There is only one now: you are inside the helmet, and the visor
// vignette and the gloves are the only body you get. rig.js still builds the
// figure and gait.js still drives it — S.bob times the footfalls and the head
// bob — the body simply never renders.
export function updateCamera(dt){
  const camCfg=config.player.camera;
  const gy=heightAt(S.px,S.pz);
  getPlayer().visible=false;
  const k=Math.min(1,S.speed/config.gait.speedNormaliser);
  cam.position.set(S.px+Math.cos(S.bob*.5)*.02*k,gy+camCfg.firstPersonEyeHeight-slide.drop()*config.player.slide.sit-(S.sit||0)*config.player.seat.drop-(S.below?(S.below===3?config.last.low:S.below===4?config.pit.low:S.below===5?config.chair.low:config.burrow.low):0)+Math.sin(S.bob)*.035*k,S.pz);
  // close in against a bank the ground that is drawn stands higher than the ground he is on,
  // and his eyes must never go under it
  if(drawn) cam.position.y=Math.max(cam.position.y,drawn(S.px,S.pz)+camCfg.clear);
  const tilt=Math.cos(S.camPitch),dir=new THREE.Vector3(Math.cos(S.camYaw)*tilt,-Math.sin(S.camPitch),-Math.sin(S.camYaw)*tilt);
  cam.lookAt(cam.position.clone().add(dir));
  // a start: his head jerks and settles. It never changes where he is looking
  if(S.jolt>.01){const j=S.jolt*S.jolt,w=(S.animT||0)*1;cam.rotateZ(Math.sin(w*47)*camCfg.jolt*j);cam.position.y+=Math.sin(w*61+1)*camCfg.jolt*.5*j;}
  slide.dress(dt); S.sit=(S.sit||0)+((S.seat&&!S.seat.up?1:0)-(S.sit||0))*(1-Math.exp(-dt*config.player.seat.ease));
  // Arms rest low and out of frame; the scanner comes up while surveying.
  if(setHandPose) setHandPose(S.surveying ? 1 : 0, S.bob, k, S.camYaw);
}
