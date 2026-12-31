import {vec,rot,part,link,placed,ID,MAT as M} from './common.js'
import {along,heading,LEGS,RAIL,BEAM,UNDERSIDE,PLATFORM,COLUMN} from './viaduct-route.js'
import {ACROSS,BAY,OLD_STEEL,shaped} from './rail-shapes.js'

// The steel of the elevated railway, piece by piece: what one member of the
// structure looks like and which boxes it is solid with. Everything is laid
// out along -Z with +X to the right of the train, then turned into the street.
const TIMBER=0x4d4036,TIES=[0x4a3d33,0x54463a,0x413831,0x5d4d3f,0x4b4139]
export const PAINT=0x46685d,SHADE=0x395449,DARK=0x2a2f33
// Half the length of a sleeper, and how far the walkway beside it reaches.
const TIE=1.36,WALK=2.42
// Metres between what is solid of two neighbours. Tight ones would wedge into an
// arch and stay up there without the girder between them.
const OPEN=.3
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const fine=a=>Object.assign(a,{detail:true})
const trim=a=>Object.assign(a,{detail:true,cosmetic:true})

function turned({parts,hulls},p,yaw){
  const q=rot(0,yaw)
  return {parts:placed(parts,p,q),hulls:placed(hulls,p,q)}
}

const HALF=rot(0,Math.PI)
const iron=(name,x,y,z,options)=>shaped(name,x,y,z,PAINT,{param:OLD_STEEL,...options})
// A riveted column on a concrete foot, with a bracket up to the girder.
export function column(portal,side){
  const x=side*COLUMN,parts=[
    part(x,.36,0,1.0,.52,1.0,0x8d8b84,M.CONCRETE),
    iron('viaColumn',x,0,0,{q:side<0?HALF:ID}),
    // The warning stripes that keep lorries off.
    trim(part(x,1.3,0,.6,.9,.46,0xc8a13a,M.STRIPE))
  ]
  return turned({parts,hulls:[hull(x,.36,0,1,.52,1),hull(x,2.98,0,.5,4.76,.45)]},vec(portal.x,0,portal.z),heading(portal.dx,portal.dz))
}

// The plate girder across the street, in lengths that repeat, with a lamp for
// the walkers at each end.
export function girder(portal){
  const long=2*COLUMN+.9,h=BEAM-UNDERSIDE,y=(BEAM+UNDERSIDE)/2,parts=[],n=Math.round(long/ACROSS)
  for(let i=0;i<n;i++)parts.push(iron('viaCross',(i+.5-n/2)*long/n,0,0,{wide:long/n}))
  for(const side of [-1,1])parts.push(iron('viaSeat',side*COLUMN,0,0,{q:side<0?HALF:ID}),
    fine(shaped('viaLamp',side*5.9,UNDERSIDE,0,PAINT)))
  return turned({parts,hulls:[hull(0,y,0,long,h,.5)]},vec(portal.x,0,portal.z),heading(portal.dx,portal.dz))
}

// The two shoes on a girder in which the next structure begins. They come off whole.
export function bearing(portal){
  const parts=[-1,1].map(side=>part(side*.94,BEAM+.03,0,.5,.07,.44,DARK,M.METAL))
  return {...turned({parts,hulls:[hull(0,BEAM+.03,0,2.3,.06,.4)]},vec(portal.x,0,portal.z),heading(portal.dx,portal.dz)),whole:true}
}

// Straight pieces that follow the rails. Curves are cut into short chords.
function chords(from,length){
  const cuts=[0]
  for(const leg of [...LEGS,{...LEGS[0],from:LEGS.at(-1).from+LEGS.at(-1).length}]){
    const d=leg.from-from
    if(d>.01&&d<length-.01)cuts.push(d)
  }
  cuts.push(length)
  const list=[]
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],bent=along(from+(a+b)/2).curve
    const n=bent?Math.ceil((b-a)/2.7):1
    for(let k=0;k<n;k++){
      const s0=from+a+(b-a)*k/n,s1=from+a+(b-a)*(k+1)/n
      const p=along(s0),q=along(s1),dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz)
      list.push({x:(p.x+q.x)/2,z:(p.z+q.z)/2,length:l,yaw:heading(dx/l,dz/l),bent:!!bent,at:s0})
    }
  }
  return list
}

const LIGHTS=[[2.24,0x3a1210],[2.5,0x3a2a10],[2.76,0x58ff9a]]
function signal(x,y,z){
  return [fine(shaped('viaSignal',x,y,z,DARK)),
    ...LIGHTS.map(([h,color],k)=>trim(part(x,y+h,z+.016,.15,.15,.02,color,k>1?M.GLOW:M.PLAIN,ID,'ball')))]
}

// One span: two girders with their bracing, sleepers, rails, the live rail and the
// walkway for the track workers, bay by bay. Daylight falls between the sleepers.
export function span({i:index,from,length,cross}){
  const parts=[],hulls=[]
  for(const c of chords(from,length)){
    // Chords of a curve reach into each other, or the outer side would gape.
    const list=[],n=Math.max(1,Math.round(c.length/BAY)),step=c.length/n,long=step+(c.bent?.16:0)
    for(let i=0;i<n;i++){
      const z=(i+.5-n/2)*step
      list.push(iron('viaDeck',0,0,z,{long}),iron('viaBeam',0,0,z,{long}))
      // Over a crossing the girders are deeper between their feet.
      if(cross&&i&&i<n-1)list.push(i===1||i===n-2?iron('viaKeelEnd',0,0,z,{long,q:i===1?ID:HALF}):iron('viaKeel',0,0,z,{long}))
      for(const [x,y,w,h] of [[-1.2,RAIL-.085,.15,.13],[1.06,RAIL-.085,.1,.13],[1.273,RAIL+.142,.25,.036]])
        list.push(part(x,y,z,w,h,long,i%3?TIMBER:0x5a4c40,M.WOOD))
    }
    // No sleeper lies quite like the one before it.
    const ties=Math.max(1,Math.round(c.length/BAY*4))
    for(let i=0;i<ties;i++){
      const wild=Math.sin((i+c.at)*12.9898)*.5
      list.push(shaped('viaTie',wild*.09,RAIL-.24,(i+.5-ties/2)*c.length/ties,TIES[(i*7+ties)%TIES.length],{mat:M.WOOD,q:rot(0,wild*.035)}))
    }
    // Every other straight span carries a signal on the walkway. Its upper lamp is lit:
    // the way is free. On curves the ends of a car would touch it.
    if(!parts.length&&!c.bent&&index%2)list.push(...signal(-WALK+.2,RAIL-.12,1.2-c.length/2))
    const deck=hull((TIE-WALK)/2,(BEAM+RAIL)/2,0,TIE+WALK,RAIL-BEAM,c.length+(c.bent?.16:0)-OPEN)
    const at=turned({parts:list,hulls:[deck]},vec(c.x,0,c.z),c.yaw)
    parts.push(...at.parts)
    hulls.push(...at.hulls)
  }
  return {parts,hulls}
}

// The stations have a file of their own.
export {platform,canopy,stairs,STAIR} from './station-parts.js'
