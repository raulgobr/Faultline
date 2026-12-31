import {clamp} from './common.js'
import {JOINTS,ANKLE,axes} from './ragdoll.js'
import {HANDS,strike,spin} from './fall-reactions.js'

// How each cause looks. What was hit, from where and how hard decides about
// the posture of the next second: doubled over a wound in the belly, chest
// out after a shot from behind, spun around by a hit in the shoulder. `r` and
// `q` are the same numbers for the same person, and nobody falls like the one
// beside.
//   dx, dz   way of the blow on the ground, `ahead` 1 when it comes from behind
//   point    where it landed, `high` its height on a person of 1.75 m
//   off      how far to the person's left of their middle
const {LIMP,CLUTCH,BRACE,FLAIL}=HANDS
const running=a=>a.speed>2.1
// The hand of the side that was hit, and the other one.
const hands=(side,near,far)=>side>0?[far,near]:[near,far]

// A round goes through. It hurts and unbalances, it does not carry anybody off.
function bullet(hit){
  const {body,reaction,point,way,dx,dz,power,impact}=hit,push=clamp(power/3.8,.4,1.4)
  if(impact.bodyPart==='head'){headShot(hit,push);return}
  if(running(hit.a)){stumble(hit,push);return}
  strike(body,point,dx,way.y*.3,dz,.34*push,1.9*push)
  if(impact.bodyPart==='leg')swept(hit,push)
  else if(Math.abs(hit.off)>.105&&hit.high>1.12)spun(hit,push)
  else if(hit.high<1.13&&hit.ahead<.35)doubled(hit,push)
  else if(hit.ahead>.4)pushed(hit,push)
  else if(hit.ahead<-.4)knockedBack(hit,push)
  else flank(hit,push)
  reaction.hurt(body,point.x,point.y,point.z)
}
// The head whips and everything below lets go, one leg before the other. The
// trunk is still on its way over when the knees reach the ground.
function headShot({body,reaction,point,way,dx,dz,side,r,q},push){
  reaction.begin(body,'drop',dx,dz,side,r)
  strike(body,point,dx,way.y*.4,dz,.25*push,3.1*push,.05)
  // A little of it turns the shoulders.
  spin(body,dz*(.2+1.1*r)*push,(q-.5)*4,-dx*(.2+1.1*r)*push)
}
// Somebody on the run takes the blow along for another step or two.
function stumble({a,body,reaction,point,way,dx,dz,side,r},push){
  const leg=r>.72
  reaction.begin(body,'tumble',a.face.x,a.face.z,side,r)
    .reach(r<.5?[BRACE,BRACE]:hands(side,CLUTCH,BRACE))
    .post({bend:.35+.4*r,yaw:(r-.5)*3})
  if(!leg)reaction.stagger(1+(r<.3))
  strike(body,point,dx,way.y*.3,dz,.2*push,1.4*push)
}
// In the chest from the front: back onto the heels with steps that come too
// late, down on the seat, round and down on one side, or only the knees go.
function knockedBack({body,reaction,dx,dz,side,r,q},push){
  if(r<.5)reaction.begin(body,'stagger',dx,dz,side,r)
    .reach([FLAIL,FLAIL],hands(side,CLUTCH,q<.4?CLUTCH:FLAIL),.2+.2*q)
    .post({sway:.16+.2*push*q,bend:-.1,yaw:(q-.5)*3})
    .stagger(r<.17?3:r<.36?2:1)
  else if(r<.72)reaction.begin(body,'buckle',dx,dz,side,r).reach(hands(side,CLUTCH,BRACE))
    .post({sway:.12+.3*q,yaw:(q-.5)*5})
  else if(r<.87)reaction.begin(body,'spun',dx,dz,side,r).reach(hands(side,CLUTCH,FLAIL))
    .post({yaw:(q<.5?-1:1)*(3.4+2*push),sway:.25}).stagger(1)
  else reaction.begin(body,'cut',-dx,-dz,side,r).reach([CLUTCH,CLUTCH]).post({bend:.1+.3*q}).stagger(1)
}
// From behind: hips and chest are thrown out, arms and head stay behind. The
// feet come too late, and they pitch over onto their face.
function pushed({body,reaction,dx,dz,side,r,q},push){
  reaction.begin(body,'arch',dx,dz,side,r).reach([FLAIL,FLAIL],q<.45?[BRACE,BRACE]:[LIMP,LIMP],.24+.12*r)
    .post({bend:-.24-.14*q,yaw:(q-.5)*3.4,next:{bend:.4+.4*q,sway:.2*push}})
  if(r<.72)reaction.stagger(r<.2?3:r<.45?2:1)
}
// In the belly: they fold up around the wound, sink onto the knees and tip
// over with the hands still there.
function doubled({a,body,reaction,dx,dz,side,r,q,ahead}){
  reaction.begin(body,'fold',dx*.3-a.face.x*.7,dz*.3-a.face.z*.7,side,r).reach([CLUTCH,CLUTCH])
    .post({bend:.6+.6*q,yaw:(r-.5)*3})
  if(ahead<0&&r<.75)reaction.stagger(r<.3?2:1)
}
// In the shoulder: it goes back and takes the rest along.
function spun({body,reaction,dx,dz,side,r,off},push){
  const turn=dx*axes[6]+dz*axes[8]>0?-1:1
  reaction.begin(body,'spun',dx,dz,side,r).reach(hands(side,LIMP,CLUTCH))
    .post({yaw:turn*Math.sign(off)*(5.2+2.6*r)*Math.min(1.2,push),sway:.18})
    .stagger(1+(r<.4))
}
// From the side: the body bends over the flank that was hit.
function flank({body,reaction,dx,dz,side,r,q}){
  reaction.begin(body,r<.6?'stagger':'buckle',dx,dz,side,r).reach(hands(side,CLUTCH,q<.5?FLAIL:BRACE))
    .post({sway:r<.4?.1+.15*q:-.2-.25*q,yaw:(q-.5)*4})
  if(r<.6)reaction.stagger(r<.25?2:1)
}
// The leg is knocked away.
function swept({body,reaction,point,dx,dz,side,r},push){
  reaction.begin(body,'buckle',-dx,-dz,side,r).reach(hands(side,CLUTCH,BRACE)).post({sway:.25})
  strike(body,point,dx,0,dz,0,1.9*push,.03)
}
// A leg folds under its owner, or a hit in the arm turns them round and down.
function giveWay(hit){
  const {a,body,reaction,point,way,dx,dz,side,r,power,impact}=hit,leg=impact.bodyPart==='leg',push=clamp(power/3.8,.4,1.4)
  strike(body,point,dx,way.y*.3,dz,.22,Math.min(2.2,power*.5))
  if(running(a)){stumble(hit,push);return}
  if(leg)reaction.begin(body,'knees',a.face.x*.6+dx*.4,a.face.z*.6+dz*.4,side,r).reach([BRACE,BRACE]).post({bend:.3})
  else reaction.begin(body,'spun',dx,dz,side,r).reach(hands(side,LIMP,CLUTCH)).post({yaw:-side*(2.6+2*r),sway:.2}).stagger(1)
}
// Consciousness goes, and with it the last hold.
function fade({a,body,reaction,side,r}){
  reaction.begin(body,'limp',a.face.x,a.face.z,side,r)
}
// Somebody who lies there already is only pushed.
export function prone({body,reaction,point,way,dx,dz,side,r,power}){
  reaction.begin(body,'limp',dx,dz,side,r)
  strike(body,point,dx,way.y*.4,dz,.12*power/3.8,Math.min(2.2,power*.4))
}
// Close up the whole load lands at once and takes somebody off their feet.
// Further out it is a hard push.
function shotgun(hit){
  const {body,reaction,point,dx,dz,side,r,q,power,off,high}=hit
  if(power<4.2){bullet({...hit,power:Math.max(power,3.8)});return}
  const k=clamp(power/7,.6,1.5),low=high<1.13
  reaction.begin(body,'thrown',dx,dz,side,r).reach([FLAIL,FLAIL])
    .post({bend:low?.8:-.15,yaw:clamp(-off*28,-5,5)*(hit.ahead>0?1:-1)})
  strike(body,point,dx,.16,dz,1.6*k,2*k,.09)
  // The chest goes first, the legs swing up behind it.
  const over=low?-.5:(1.5+1.3*q)*k
  spin(body,dz*over,0,-dx*over)
  for(let i=0;i<JOINTS;i++)body.push(i,0,i<ANKLE+4?.75*k:1.05*k,0)
}
// The beam cuts without a push. For a moment every muscle is tight, then
// nothing holds any more and nobody puts out a hand.
function cutter({a,body,reaction,point,dx,dz,side,r}){
  reaction.begin(body,running(a)?'tumble':'stiff',a.face.x,a.face.z,side,r).post({bend:-.22-.15*r})
  strike(body,point,dx,0,dz,.04,.4)
}
function shove({body,reaction,point,way,dx,dz,side,r,power}){
  reaction.begin(body,'flail',dx,dz,side,r).reach([FLAIL,FLAIL])
  strike(body,point,dx,Math.max(.12,way.y*.5),dz,power*.42,power*.2,.12)
  for(let i=0;i<JOINTS;i++)body.push(i,0,1.7,0)
  spin(body,dz*(1.1+r)*-1,(r-.5)*3,dx*(1.1+r))
}
// A long cut turns them with the blade. They stand there for a moment with a
// hand on it, go down on their knees, and only then fall.
function katana(hit){
  const {a,body,reaction,point,way,dx,dz,side,r,power,impact}=hit,turn=impact.variant==='reverse'?1:-1
  strike(body,point,dx,way.y*.4,dz,.22,.6*power)
  if(running(a)){stumble(hit,1);return}
  if(r<.3)reaction.begin(body,'stagger',dx,dz,side,r).reach([CLUTCH,CLUTCH]).post({yaw:turn*(3+2*r),bend:.4}).stagger(2)
  else reaction.begin(body,'cut',a.face.x*.8+dx*.2,a.face.z*.8+dz*.2,side,r).reach(hands(side,CLUTCH,r<.7?CLUTCH:LIMP))
    .post({yaw:turn*(2.2+1.6*r),bend:.22+.3*r}).linger(.12+.5*(r-.3))
}
// Weight from above: down on the side that it struck, at once and hard.
function axe({body,reaction,point,way,dx,dz,side,r,power,off}){
  reaction.begin(body,'driven',dx,dz,side,r).reach(hands(side,LIMP,FLAIL)).post({sway:.5,yaw:clamp(-off*16,-3,3)})
  strike(body,point,dx,Math.min(-.35,way.y),dz,.32*power,.62*power,.08)
}
// The saw pushes them away in front of it, doubled over.
function chainsaw({body,reaction,point,dx,dz,side,r,power}){
  reaction.begin(body,'fold',dx,dz,side,r).reach([CLUTCH,CLUTCH]).post({bend:.75,yaw:(r-.5)*3}).stagger(r<.6?2:1)
  strike(body,point,dx,.1,dz,.34*power,.55*power)
}
// The wave lifts and turns people, further out it only knocks them over.
function blast({body,reaction,dx,dz,side,r,power}){
  const push=power*.42,lift=clamp(power*.36,0,4.6)
  reaction.begin(body,push>2.4?'flail':'thrown',dx,dz,side,r).reach([FLAIL,FLAIL])
  const {p}=body,low=Math.min(p[ANKLE*3+1],p[ANKLE*3+4])
  for(let i=0;i<JOINTS;i++){
    // It comes along the street and catches the legs and the trunk unequally.
    const y=p[i*3+1]-low,k=push*(.82+.3*Math.sin(y*2.1+r*6)),n=Math.sin(i*12.9898+r*234.6)*43758.5453
    body.push(i,dx*k,lift*(.85+.3*(n-Math.floor(n))),dz*k)
  }
  const turn=(r<.62?-1:1)*(1.2+r*2.4)*clamp(push/4,.3,1.25)
  spin(body,dz*turn,(r*7%1-.5)*3.4,-dx*turn)
}
// The bumper takes the legs along, the trunk stays behind and comes down on
// the bonnet. The metal itself does the rest.
function vehicle({a,body,reaction,dx,dz,side,r,power,impact}){
  const speed=power/.58,{p}=body,car=impact.obj
  reaction.begin(body,'struck',dx,dz,side,r).reach([FLAIL,FLAIL])
  const edge=a.p.y+(car&&car.s.y>2?1.5:.72)
  for(let i=0;i<JOINTS;i++){
    const y=p[i*3+1],k=speed*clamp((edge+.25-y)/.4,.12,.92)
    body.push(i,dx*k,y<edge?.5+speed*.05:0,dz*k)
  }
}
// Something heavy from above drives the body into its knees and to the floor.
function masonry({body,reaction,point,way,dx,dz,side,r,power}){
  const speed=power/.58,down=way.y< -.45
  reaction.begin(body,down?'driven':'thrown',dx,dz,side,r).post({sway:.3})
  strike(body,point,way.x*.7,way.y,way.z*.7,Math.min(speed*.5,down?5.5:4.2),speed*.12,.12)
}
// The end of a long fall. There is nothing left that could hold the body up.
function height({body,reaction,point,dx,dz,side,r}){
  reaction.begin(body,'limp',dx,dz,side,r)
  strike(body,point,dx,0,dz,.5+r*.7,.4)
}
export function thrown({a,body,reaction,dx,dz,side,r}){
  const far=Math.hypot(a.v.x,a.v.y,a.v.z)>2.6,{v}=body
  for(let j=0;j<JOINTS*3;j+=3){v[j]=a.v.x;v[j+1]=a.v.y;v[j+2]=a.v.z}
  reaction.begin(body,far?'flail':'buckle',dx,dz,side,r).reach(far?[FLAIL,FLAIL]:[CLUTCH,BRACE])
}

export const CAUSES={auto:bullet,rifle:bullet,shotgun,cutter,impulse:shove,blast,vehicle,masonry,height,
  katana,axe,chainsaw,limb:giveWay,bleeding:fade}
// Somebody on the ground can neither stagger nor drop to the knees.
for(const cause of [bullet,shotgun,cutter,katana,axe,chainsaw])cause.stands=true
