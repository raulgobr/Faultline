import {PIERS,STANDS} from './airfield-plan.js'
import {TYPES} from './airliner-types.js'
import {DECK,GATES} from './areas/concourse-plan.js'
import {RAMP} from './ramp-boxes.js'

// Who stands where at which plane, and the ways between. Places at a stand are metres in
// the frame of the plane that stands there: x to its own right, z to its tail, 0 in the
// middle of its length, as in airliner-types.js.
export const FLOOR=.26
// What the ramp has to know of a type, out of airliner-types.js. Doors and holds are the
// places along the hull: doors on the left, holds on the right.
const known=new Map()
export function figures(type){
  let f=known.get(type)
  if(f)return f
  const t=TYPES[type]??TYPES.narrow,[main]=t.gear.main,[engine]=t.engines
  f={type,long:t.long,span:t.span,r:t.r,sill:t.sill,hold:t.hold,cargo:!!t.cargo,bay:t.bay,gear:t.gear.nose,mains:[main[0],main[1]],
    doors:t.doors.filter(d=>d[1]<0).map(d=>d[0]),holds:t.holds.map(h=>h[0]),engine:type==='bizjet'?null:[engine[0],engine[2]],wing:[t.wing.root,t.wing.y,t.wing.tip]}
  known.set(type,f)
  return f
}

// ---- from the frame of a stand into the world ----
export function toWorld(stand,x,z,out={}){
  const c=Math.cos(stand.yaw),s=Math.sin(stand.yaw)
  out.x=stand.x+x*c+z*s
  out.z=stand.z-x*s+z*c
  return out
}
export function toStand(stand,x,z,out={}){
  const c=Math.cos(stand.yaw),s=Math.sin(stand.yaw),dx=x-stand.x,dz=z-stand.z
  out.x=dx*c-dz*s
  out.z=dx*s+dz*c
  return out
}
const world=(stand,points)=>points.map(([x,z,r])=>{const p=toWorld(stand,x,z);return r===undefined?[p.x,p.z]:[p.x,p.z,r]})

// ---- the jobs at a plane ----
// {kind, side, spot, way, lift, when, long}: the vehicle waits at the start of its way and
// drives to its end, `spot`, nose first. When it is done it goes back the same way in
// reverse. `when` is the second after the plane has stopped, `long` how long it works.
// What is `still` stands there as long as the plane does.
const half=kind=>RAMP[kind].size[2]*.5
// Beside the hull, the nose of the vehicle to it, `gap` metres away.
const beside=(f,kind,gap)=>f.r+gap+half(kind)
const straight=(kind,side,x,z,back,more)=>({kind,side,spot:[side*x,z],way:[[side*(x+back),z],[side*x,z]],...more})
// From the lot in front of the wing, past its tip or under it, to a place behind it.
const around=(kind,side,x,z,lane,from,more)=>({kind,side,spot:[side*x,z],way:[[side*lane,from],[side*lane,z,6],[side*x,z]],...more})
export function jobsAt(type,stand){
  const f=figures(type),{long,r,holds,doors,wing,hold,sill}=f,nose=-long*.5
  // The leading edge of the wing at this distance from the middle.
  const edge=x=>wing[0]+Math.tan(f.type==='regional'?.03:.45)*x,unit={kind:'gpu',spot:[r+(type==='regional'?2.7:1.7),nose+2.4],still:true}
  if(type==='bizjet')return [unit]
  if(type==='regional')return [unit,straight('beltloader',1,r+3.4,holds[0],8,{hold,when:14,long:150}),straight('fueller',-1,8.6,edge(8)-3.6,6,{when:22,long:90,hose:true})]
  const wide=f.long>50,front=f.engine[0]+(wide?3.2:2.2),meals=sill-1.1,jobs=[unit]
  if(!f.cargo)jobs.push(straight('catering',1,beside(f,'catering',.2),doors[0],wide?12:10.5,{lift:meals,when:26,long:110}))
  jobs.push(straight('fueller',-1,front+half('fueller'),edge(front)-(wide?4.4:5.4),wide?7:4.6,{when:24,long:120,hose:true}))
  if(wide){
    // The containers wait on their dollies between the loader and the engine.
    const row=holds[0]+3.15,side=r+8.8,train=(kind,x,load)=>({kind,spot:[x,row],turn:-Math.PI/2,still:true,load})
    jobs.push(straight('highloader',1,beside(f,'highloader',.5),holds[0],11,{lift:hold,when:14,long:170,freight:true}),
      around('beltloader',1,r+3.4,holds[1],25.4,nose+7,{hold,when:18,long:170}),
      ...f.cargo?[straight('highloader',-1,beside(f,'highloader',.5),f.bay[0],11,{lift:sill,when:16,long:170,freight:true})]:
        [around('catering',1,beside(f,'catering',.2),doors.at(-1),29,nose+9,{lift:meals,when:34,long:100})],
      around('service',-1,r+.8+half('service'),long*.34,Math.max(30.6,front+19),nose+8,{when:30,long:90}),
      train('dolly',side,'uld'),train('dolly',side+3.65,'uld'),train('towtug',side+7.1))
  }else jobs.push(straight('beltloader',1,r+3.4,holds[0],8.5,{hold,when:14,long:170}),around('beltloader',1,r+3.4,holds[1],17.6,-7.4,{hold,when:18,long:170}),
    straight('service',-1,r+.8+half('service'),long*.36,8,{when:30,long:90}),{kind:'bagcart',spot:[r+7.3,holds[0]+3.1],still:true,load:'bags'})
  // No bridge here: stairs on wheels.
  const steps=r+half('airstairs')+.1
  if(!stand.pier&&!stand.cargo)jobs.push(straight('airstairs',-1,steps,doors[0],8,{rise:sill,when:9,long:190}))
  return jobs
}
// The tug waits beside the nose, along the wall. In front of the plane it goes on, then
// backs up until the nose wheel stands in its cradle, 1.9 m behind its middle.
export const CRADLE=1.9
export function tugAt(type){
  const f=figures(type),z=-f.long*.5-2.75,end=f.gear-CRADLE,r=Math.min(6,end-z)
  return {wait:[9.8,z],past:[[9.8,z],[-r-.4,z]],back:[[-r-.4,z],[0,z,r],[0,end]],hold:[0,end]}
}

// ---- the bridge ----
// Where it leaves the wall: at the opening that the pier has for it.
const OUT=2.4
export const UPSTAIRS=DECK
export function bridgeAt(stand){
  const gate=GATES.find(g=>g.id===stand.id)
  if(!gate)return null
  const p=toStand(stand,gate.x+gate.out*OUT,gate.z)
  return {stand,x:p.x,z:p.z,wall:toStand(stand,gate.x,gate.z).z}
}

// ---- trains of baggage ----
// From the wall of the baggage hall along the road behind the tails, up beside the loader
// at the rear hold, round, and back again. Two lanes, everybody keeps to the right.
const LANE=1.9
const TAILS={'A-1':384,A1:586,'B-1':634,B1:845}
// Along the back wall of the hall: the lane where trains wait, and the two that they
// drive on. Every train has a place of its own, so that nobody stands in a lane.
export const YARD={wait:691.3,west:694.1,east:696.9}
// The how manieth stand it is on its side of the pier, from the hall.
const slotOf=stand=>STANDS.filter(s=>s.pier===stand.pier&&sideOf(s)===sideOf(stand)&&s.z<stand.z).length
const sideOf=stand=>{const pier=PIERS.find(p=>p.id===stand.pier);return pier?Math.sign(stand.x-pier.x):0}
export const tailRoad=stand=>TAILS[stand.pier+sideOf(stand)]
export function trainWay(stand,type){
  const road=tailRoad(stand),f=figures(type)
  if(!road||f.holds.length<2)return null
  const dir=-sideOf(stand),down=road-LANE,up=road+LANE,row=f.r+9.8,out=f.span*.5+1.4,top=f.holds[1]-10
  const [b,c]=world(stand,[[row,top],[out,top]]),k=slotOf(stand),{wait,west,east}=YARD,at=m=>road+dir*(m+21*k)
  // One loop from the nose of the waiting train and back to it. Towards the pier the
  // trains turn round before they wait, away from it when they set off.
  const yard=dir>0?[[at(14),wait],[at(12.5),wait],[at(5.5),west],[down,west]]:[[at(30),wait],[at(35.7),wait,2.8],[at(35.7),east,2.8],[down,east]]
  const home=dir>0?[[up,east],[at(31),east,2.8],[at(31),wait,2.8],[at(14),wait]]:[[up,west],[at(8.5),west],[at(15.5),wait],[at(30),wait]]
  return {points:[...yard,[down,b[1]],b,c,[up,c[1]],...home],stop:toWorld(stand,row,f.holds[1]-5.5),row}
}
export {STANDS,sideOf,world}
