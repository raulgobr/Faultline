import {clamp,placed,quat,vec,TAU,UP} from '../common.js'
import {scorch} from './airport-burn.js'
import {FLOOR,hull} from './airport-parts.js'
import {kiteParts} from './airport-planes.js'

// Now and then a light aircraft comes in over the water, touches down, rolls
// along its strip, a piece of taxiway B, and climbs away at the other end. It keeps to its path until
// something hits it. From then on it is loose like anything else in the city: it
// burns, falls, and goes up where it comes down.
const NEAR=800,ALARM=4                      // metres to the runway; from this alert on nobody flies
const FIRST=8,PAUSE=35,LOOK=3,MOURNING=200  // seconds
const START=-1300,DECIDE=-340,TOUCH=-175,LEAVE=55,END=1300    // metres along the flight
const SLOPE=.115,ROUND=90,OVER=24
const CENTRE=1.4,FALL=14                    // its middle above the wheels, seconds until it is given up
const PAINTS=[[0xf2efe6,0xc0392b],[0xe8c33a,0x26343c],[0xf2efe6,0x1f5d8c],[0xf2efe6,0x2f7a4b]]
const X=vec(1),Z=vec(0,0,1)
const from=vec(),way=vec(),out=vec(),spin=vec(),tilt=quat(),bank=quat()

// Height of the wheels above the runway and speed, `u` metres along the flight.
export function heightAt(u){
  const d=Math.max(0,TOUCH-u,u-LEAVE)
  return SLOPE*(d<ROUND?d*d/(2*ROUND):d-ROUND*.5)
}
export const speedAt=u=>34-12*Math.max(0,1-Math.abs(u-(TOUCH+LEAVE)*.5)/170)

// What it breaks into: hull, both wings, tail. `at` is the middle of each piece.
function piecesOf({body,gear,wing,tail}){
  const half=wing.length/2
  return [
    {at:vec(0,-.05,-.4),s:vec(1.2,1.4,6.2),mass:.62,parts:[...body,...gear]},
    {at:vec(-2.8,.95,-.1),s:vec(5.3,.3,1.5),mass:.13,parts:wing.slice(0,half)},
    {at:vec(2.8,.95,-.1),s:vec(5.3,.3,1.5),mass:.13,parts:wing.slice(half)},
    {at:vec(0,.6,3.8),s:vec(3.2,1.3,1),mass:.09,parts:tail}
  ]
}
function aeroplane(paint){
  const sets=kiteParts(paint)
  for(const name in sets)sets[name]=placed(sets[name],vec(0,-CENTRE,0))
  const [blade]=sets.blade
  return {kind:'plane',name:'Light aircraft',p:vec(),q:quat(),s:vec(10.8,2.7,7.6),mass:1.1,blade,
    parts:Object.values(sets).flat(),pieces:piecesOf(sets),casters:[...sets.body,...sets.wing],
    hulls:[hull(0,-.05,-.9,1.1,1.4,4.6),hull(0,.2,2.6,.5,.6,2.8),hull(0,.92,0,10.8,.2,1.4),hull(0,.6,3.9,3.2,1.2,.9)]}
}

export function createFlights(arena){
  const plan=arena.city?.flights
  if(!plan)return null
  let plane=null,lost=false,wait=FIRST,count=0
  let u=0,dir=1,over=0,last=0,pitch=0,age=0,decided=false,blocked=false

  // Somebody or something on the strip, a hole in it, or the sea.
  function occupied(){
    if(arena.flood?.active)return true
    const eye=arena.viewer,long=LEAVE-TOUCH+130
    if(eye&&Math.abs(eye.z-plan.z)<16&&Math.abs(eye.x-plan.x)<300&&eye.y<14)return true
    for(const y of [.8,2.5])if(arena.physics.ray(from.set(plan.x+dir*(TOUCH-40),y,plan.z),way.set(dir,0,0),long,plane,true))return true
    for(let x=TOUCH-40;x<LEAVE+90;x+=9)if(arena.streetHeight(from.set(plan.x+dir*x,0,plan.z))<-.12)return true
    return false
  }
  function depart(){
    dir=count%2?-1:1
    plane=aeroplane(PAINTS[count++%PAINTS.length])
    u=START
    last=heightAt(u)
    over=pitch=0
    lost=decided=blocked=false
    pose(last)
    arena.objects.push(plane)
    arena.physics.attach(plane,true)
  }
  function pose(h){
    const {p,q,blade}=plane
    p.set(plan.x+dir*u,FLOOR+CENTRE+h,plan.z)
    q.setFromAxisAngle(UP,-dir*TAU/4).multiply(tilt.setFromAxisAngle(X,pitch))
      .multiply(bank.setFromAxisAngle(Z,Math.sin(u*.023)*Math.min(.05,h*.004)))
    blade.q.setFromAxisAngle(Z,u*1.37%TAU)
  }
  function fly(dt){
    const way=speedAt(u)*dt
    u+=way
    if(u>END)return leave(PAUSE)
    // The last look before it goes down: a pilot who does not like it flies over.
    if(!decided&&u>DECIDE){decided=true;blocked=occupied()}
    over+=clamp((blocked?OVER:0)-over,-4*dt,5*dt)
    const h=heightAt(u)+over,climb=(h-last)/way
    last=h
    pitch+=(climb*.8+.05*Math.min(1,h/4)-pitch)*Math.min(1,3*dt)
    pose(h)
    plane.body.setNextKinematicTranslation(plane.p)
    plane.body.setNextKinematicRotation(plane.q)
  }
  function lose(){
    lost=true
    age=0
    // The first hard contact sets it off, see collision() of the arena.
    plane.thrown=FALL
    arena.emit('fire',plane.p.clone(),1.7,UP,plane)
    plane.body.setAngvel(spin.set(-.5,dir*.3,dir*1.2),true)
  }
  function fall(dt){
    if(plane===arena.held){age=0;return}
    age+=dt
    if(plane.thrown>0&&!plane.submerged&&age<FALL)return
    const v=plane.body.linvel()
    for(const {at,s,mass,parts} of plane.pieces){
      out.copy(at).applyQuaternion(plane.q)
      const o={kind:'panel',active:true,rubble:true,p:out.clone().add(plane.p),q:plane.q.clone(),s,mass,parts:placed(parts,at.clone().negate())}
      arena.addRubble(o,out.setLength(3).add(v).setY(Math.max(1.5,out.y*.3)))
    }
    leave(MOURNING)
  }
  function leave(pause){
    arena.remove(plane)
    plane=null
    wait=pause
  }

  return {
    name:'flights',
    get plane(){return plane},
    event(kind,p,size,dir,obj){
      if(kind==='tankRupture'&&p)scorch(arena,p,size,obj)
    },
    step(dt){
      if(plane){
        // It may have left the world, or somebody has cleared it away.
        if(!plane.body)return leave(MOURNING)
        if(!lost&&plane.active)lose()
        return lost?fall(dt):fly(dt)
      }
      wait-=dt
      if(wait>0)return
      wait=LOOK
      const eye=arena.viewer
      if(eye&&(eye.x-plan.x)**2+(eye.z-plan.z)**2<NEAR*NEAR&&!((arena.response?.level??0)>=ALARM))depart()
    }
  }
}
