import {MAT as M,ID,part,placed,rot,vec} from './common.js'
import {FLEETS,LIVERIES,REGISTRATIONS,TYPES} from './airliner-types.js'
import {plainBody,plainFan,plainFar,plainLeg} from './airliner-plain.js'
import {bakedParts,isBaked} from './airliner-parts.js'
import {bakedPieces,hullsOf,layoutOf} from './airliner-pieces.js'
import {lampsOf} from './airliner-lights.js'
export {FLEETS,LIVERIES,TYPES}

// makeAirliner(type,livery) describes one airliner. Its places are metres in its own
// space: wheels on y=0, middle of the length at z=0, nose to -Z, own left at -X.
//
//   parts    the whole plane as it stands at a gate: wheels down, flaps in
//   body     the same without what moves, far: a few parts for a plane far away
//   gear, flaps, fans   lists of moving pieces {id,parts,at,axis,turn,shift}: `parts`
//            around the hinge `at`, turned by `turn` radians about `axis` and moved by
//            `shift` metres when it is all the way out, see airliner-draw.js
//   lights   {p,color,kind} with kind nav, strobe, beacon, landing, taxi or logo
//   hulls    boxes for the solver
//   pieces   what it breaks into: {name,at,s,mass,fuel,parts,inside}, parts around `at`,
//            `inside` is what shows at the torn ends once a piece has come off
//   number, registration   which of the eight letterings it wears
//   doors    {x,y,z,side,w,h} of the cabin (side -1 is the left), y the height of the
//            sill. holds: the same for freight. engines: {x,y,z,r} at the fan
//   spots    where crews work: tow, power, fuel, water, lavatory, steps, chocks
const SIDES=[-1,1]

const legsOf=t=>[{id:'nose',x:0,z:t.gear.nose,across:2,rows:1,r:t.gear.tyre[0],top:t.axis-t.tall*.8},
  ...t.gear.main.flatMap(([x,z,across,rows],i)=>SIDES.map(s=>({id:(s<0?'left':'right')+(i||''),x:s*x,z,across,rows,r:t.gear.tyre[1],
    top:Math.max(t.propellers?t.axis-t.tall*.5:t.wing.y,t.gear.tyre[1]*3)})))]

function gearOf(t){
  return legsOf(t).map(leg=>{
    const at=vec(leg.x,leg.top,leg.z)
    return {id:leg.id,parts:placed(plainLeg(t,leg),at.clone().negate()),at,wheel:leg.r,
      // Nose wheels fold forward, the others inwards.
      axis:leg.id==='nose'||t.propellers?vec(1):vec(0,0,1),turn:leg.id==='nose'?-1.62:leg.x<0?1.5:-1.5,shift:vec()}
  })
}
function flapsOf(t){
  const {span,long,r,wing:{root,y,tip}}=t,chord=long*.17,half=span*.5-r*.4,k=t.propellers?.03:.45
  return SIDES.flatMap(s=>[.2,.46].map((u,i)=>{
    const x=r*.4+half*u,at=vec(s*x,y+(tip-y)*u-.05,root+chord*.92+Math.tan(k)*half*u*.55),q=rot(0,-s*k*.4)
    return {id:(s<0?'left':'right')+i,parts:[part(0,0,chord*.12,half*.25,.12,chord*.24,0xc9cdcd,M.CAB,q)],at,axis:vec(s).applyQuaternion(q),turn:s*.62,
      shift:vec(0,-.12,chord*.1)}
  }))
}
const fansOf=t=>t.engines.flatMap(([x,y,z,r],i)=>SIDES.map(s=>
  ({id:(s<0?'left':'right')+i,parts:plainFan(t,r),at:vec(s*x,y,z),axis:vec(0,0,1),turn:0,shift:vec(),r:t.propellers?1.95:r*.86})))

function spotsOf(t){
  const {r,gear,long,span,sill}=t,[main]=gear.main
  return {
    tow:vec(0,gear.tyre[0],gear.nose),power:vec(r*.35,t.axis-t.tall,gear.nose-1),
    fuel:vec(span*.23,t.wing.y+.2,t.wing.root+long*.13),water:vec(-r*.4,t.axis-t.tall,long*.24),lavatory:vec(r*.3,t.axis-t.tall*.6,long*.32),
    steps:vec(-r,sill,t.doors[0][0]),
    chocks:[vec(0,0,gear.nose),...gear.main.flatMap(([x,z])=>SIDES.map(s=>vec(s*x,0,z)))],
    tips:SIDES.map(s=>vec(s*span*.5,t.wing.tip,t.wing.root+long*.2)),wheelbase:main[1]-gear.nose
  }
}
// The plain look of the pieces, around their own middle.
function plainPieces(t,l,fixed){
  const {long,r,tall,axis}=t,wings=fixed.filter(a=>a.wing)
  const barrel=(z,d)=>[part(0,axis,z,r*2,d,tall*2,l.hull,M.CAB,rot(Math.PI/2),'barrel')]
  const own={nose:()=>fixed.slice(1,2),tail:()=>fixed.filter(a=>a.p.z>long*.36),wingL:()=>wings.filter(a=>a.p.x<0),wingR:()=>wings.filter(a=>a.p.x>0),
    engine:({side,index})=>{const [x,y,,k]=t.engines[index];return fixed.filter(a=>Math.abs(a.p.x-side*x)<.1&&Math.abs(a.p.y-y)<k)}}
  return layoutOf(t.id).map(a=>({...a,inside:NONE,parts:placed(own[a.name]?.(a)??barrel(a.at.z,a.s.z),a.at.clone().negate())}))
}
const NONE=[]
let serial=0
export function makeAirliner(type,livery){
  const t=TYPES[type],l=LIVERIES[livery]
  if(!t||!l)throw Error('No airliner '+type+' of '+livery)
  const body=plainBody(t,l),gear=gearOf(t),flaps=flapsOf(t),fans=fansOf(t),still=g=>placed(g.parts,g.at)
  for(const a of body)if(a.s.x>t.span*.3)a.wing=true
  const whole=[...body,...[...gear,...flaps,...fans].flatMap(still)],number=serial++%REGISTRATIONS.length
  let broken
  const baked=()=>isBaked(type)?bakedParts(type,livery,number):null
  return {
    kind:'airliner',id:serial,number,name:l.name+' '+t.name.toLowerCase(),registration:REGISTRATIONS[number],type,livery,s:vec(t.span,t.high,t.long),mass:t.mass,wide:Math.hypot(t.long,t.span)*.5,
    p:vec(),q:ID.clone(),body,far:plainFar(t,l),lights:lampsOf(type),
    // The baked looks are there once the renderer has loaded them. Their wings have
    // their flaps, and their engines the blades, in the pieces already.
    get parts(){return baked()?.standing??whole},
    get gear(){return baked()?.limbs??gear},
    get flaps(){return baked()?NONE:flaps},
    get fans(){return baked()?NONE:fans},
    get pieces(){return isBaked(type)?bakedPieces(type,livery,number):broken??=plainPieces(t,l,body)},
    hulls:hullsOf(type),spots:spotsOf(t),
    doors:t.doors.map(([z,side,w,h])=>({x:side*t.r,y:t.sill,z,side,w,h})),
    holds:[...t.holds.map(([z,w,h])=>({x:t.r,y:t.hold,z,side:1,w,h})),...t.bay?[{x:-t.r,y:t.sill,z:t.bay[0],side:-1,w:t.bay[1],h:t.bay[2],main:true}]:[]],
    engines:t.engines.flatMap(([x,y,z,r])=>SIDES.map(s=>({x:s*x,y,z,r})))
  }
}
