import {ID,MAT as M,part,rot,vec} from '../common.js'
import {NATURE,NORTH_CAUSEWAY,SOUTH_CAUSEWAY,WATER} from '../world.js'
import {heightAt} from '../terrain.js'
import {ROAD} from './plots.js'

// The roads between the flat pieces: through the open country with gravel and
// grass beside the asphalt, over the water on arches, and the two causeways to
// the new town. What stands beside them is loose and gives way to a car.
const HALF=10.5,GRAVEL=8.9,DEEP=-4.7,QUARTER=Math.PI/2
const ASPHALT=0x62656a,GREY=0x8d877a,TURF=0x6f8248,STONE=0x958d7e,CAP=0xb3a994,PALE=0xb9b3a6,ROCK=[0x7a766d,0x8a8478,0x6b6862],SHADE=0x37342f
// The surface of the open field in materials/airfield.js: no lids, no arrows.
const PLAIN_ROAD=42
const YELLOW=0xd9a441,WHITE=0xd8d5cd,STEEL=0x303d42,ZINC=0x9aa0a2,TIMBER=0x6d5a45
// What a road has beside it, and the places at its lower and its upper end.
const ways={
  moorRoad:{edge:'wall',names:['HIGHMOOR','FERNHILL']},
  woodRoad:{edge:'rail',names:['PINEWOOD','FERNHILL']},
  farmRoad:{edge:'fence',names:['FERNHILL','GOLDFIELD']},
  fortRoad:{edge:'rail',names:['PINEWOOD','FORT CALDER']},
  stationRoad:{edge:'fence',names:['GOLDFIELD','DYNAMO FLATS']},
  quarryRoad:{edge:'wall',names:['GREYROCK QUARRY','GOLDFIELD']}
}
// Each of them belongs to the district at one of its ends.
export const wayBuilders={moorRoad:'highmoor',woodRoad:'pinewood',farmRoad:'goldfield',fortRoad:'pinewood',stationRoad:'goldfield',
  quarryRoad:'quarry',northCauseway:'meridian',southCauseway:'meridian'}

// A road in its own frame: `t` runs along it, `across` counts from its middle.
function frame(kit,{left,right,top,bottom}){
  const axis=right-left>bottom-top?1:0,middle=axis?(top+bottom)*.5:(left+right)*.5,[from,to]=axis?[left,right]:[top,bottom]
  const place=(t,across)=>axis?[t,middle+across]:[middle+across,t]
  const lay=(across,y,w,h,color,mat,a=from,b=to,param=0)=>{
    const [x,z]=place((a+b)*.5,across),o=axis?kit.box(x,y,z,b-a,h,w,color,mat):kit.box(x,y,z,w,h,b-a,color,mat)
    o.param=param
    return o
  }
  // A quarter turn if the road runs along x: local x points across it.
  return {kit,axis,middle,from,to,place,lay,turn:axis?QUARTER:0}
}
const along=(from,to,gap,use)=>{
  const count=Math.floor((to-from)/gap)
  for(let n=0;n<count;n++)use(from+(n+.5)*(to-from)/count,n)
}

// Where water lies on either side, in runs along the road, and the rest of it.
function crossings({place,from,to}){
  const wet=t=>[-1,1].some(s=>{
    const [x,z]=place(t,s*(HALF+10))
    return z>NATURE.bottom||heightAt(x,z)<WATER+.3
  })
  const runs=[]
  for(let t=from+2;t<to;t+=4){
    if(!wet(t))continue
    const last=runs.at(-1)
    if(last&&t-last[1]<12)last[1]=t+2
    else runs.push([t-2,t+2])
  }
  return runs.filter(([a,b])=>b-a>7).map(([a,b])=>[Math.max(from,a-2),b>to-6?to:b+2])
}
// What is open below a road, for the boats: runs [from,to,number of arches] along it.
const SPAN=12.5,WIDE_SPAN=18
const archesIn=(a,b,span)=>Math.max(1,Math.round((b-a)/span))
export function openings(dam){
  const causeway=dam===NORTH_CAUSEWAY||dam===SOUTH_CAUSEWAY
  if(!causeway&&!ways[dam.id])return []
  const f=frame(null,dam),span=causeway?WIDE_SPAN:SPAN
  return (causeway?[[f.from,f.to]]:crossings(f)).map(([a,b])=>[a,b,archesIn(a,b,span)])
}
function between(runs,from,to){
  const list=[]
  let at=from
  for(const [a,b] of runs){if(a>at)list.push([at,a]);at=b}
  if(at<to)list.push([at,to])
  return list
}

function asphalt({lay,from,to}){
  lay(0,-.04,2*ROAD,.08,ASPHALT,M.ROAD,from,to,PLAIN_ROAD)
  for(const s of [-1,1]){
    lay(s*.15,.013,.1,.02,YELLOW,M.MARK)
    lay(s*6.9,.015,.13,.015,WHITE,M.MARK)
    for(let t=from+4;t<to-3;t+=11.2)lay(s*3.45,.015,.13,.018,WHITE,M.MARK,t,t+3.6)
  }
}
// Gravel beside the asphalt, then turf that falls into the open ground.
function verges(f,a,b){
  const {kit,lay,axis,place}=f,middle=(a+b)*.5
  lay(0,-.35,2*HALF,.6,GREY,M.CONCRETE,a,b)
  for(const s of [-1,1]){
    lay(s*(ROAD+GRAVEL)*.5,-.02,GRAVEL-ROAD,.07,GREY,M.ROAD,a,b,PLAIN_ROAD)
    lay(s*(GRAVEL+HALF)*.5,.03,HALF-GRAVEL,.12,TURF,M.GRASS,a,b)
    const [x,z]=place(middle,s*(HALF+3)),tilt=s*.075
    if(axis)kit.solid(kit.box(x,-.27,z,b-a,.3,6.1,TURF,M.GRASS,rot(tilt)))
    else kit.solid(kit.box(x,-.27,z,6.1,.3,b-a,TURF,M.GRASS,rot(0,0,-tilt)))
  }
}

// Arches from bank to bank, with a parapet on both sides.
function arches(f,a,b,{stone=true,span=SPAN}={}){
  const {kit,lay,axis,place,turn}=f,n=archesIn(a,b,span),wide=(b-a)/n
  const color=stone?STONE:PALE,mat=stone?M.BRICK:M.CONCRETE,crown=-.08
  for(let i=0;i<n;i++){
    const [x,z]=place(a+(i+.5)*wide,0)
    for(const [shape,tint] of [['archway',color],['vault',SHADE]])
      kit.box(x,(DEEP+crown)*.5,z,wide,crown-DEEP,2*HALF+.3,tint,mat,axis?ID:rot(0,QUARTER),shape).open=true
    if(!i)continue
    lay(0,(DEEP-3)*.5,2*HALF,-3-DEEP,color,mat,a+i*wide-1.1,a+i*wide+1.1)
    // Rounded cutwaters part the stream in front of every pier.
    for(const s of [-1,1]){
      const [u,v]=place(a+i*wide,s*(HALF+.35))
      kit.box(u,-2.95,v,1.9,3.5,1.9,color,mat,ID,'drum')
      kit.box(u,-1.05,v,1.9,.6,1.9,CAP,M.CONCRETE,ID,'cone')
    }
  }
  if(stone)for(const s of [-1,1]){
    kit.solid(lay(s*(HALF-.1),.42,.46,1,color,mat,a,b))
    lay(s*(HALF-.1),.98,.64,.14,CAP,M.CONCRETE,a,b)
    lay(s*(ROAD+HALF-.35)*.5,.05,HALF-.35-ROAD,.2,CAP,M.PAVING,a,b)
    lay(s*(ROAD+.15),.09,.3,.24,CAP,M.CONCRETE,a,b)
    // Square ends to the walls, where the road comes from the land.
    for(const t of [a,b]){
      const [x,z]=place(t,s*(HALF-.1))
      kit.solid(kit.box(x,.5,z,.9,1.3,.9,color,mat))
      kit.box(x,1.23,z,1.1,.18,1.1,CAP,M.CONCRETE)
      for(let k=0;k<3;k++){
        const [u,v]=place(t+(t===a?-1:1)*(1.5+k*2.1),s*(HALF+1.5+k*.7+kit.rng())),r=1.9+kit.rng()*1.5
        kit.box(u,-1.1-k*.2,v,r,r*.8,r*.9,ROCK[Math.floor(kit.rng()*3)],M.CONCRETE,rot(kit.rng()*3,kit.rng()*6,0),'rock')
      }
    }
  }
  for(const t of [a,b])lay(0,-.014,2*ROAD,.05,0x4b5051,M.METAL,t-.18,t+.18)
}

// ---- what a car knocks over ----
const local=(w,h,d)=>vec(w,h,d)
function postAt({kit,place,turn},t,s){
  const [x,z]=place(t,s*(GRAVEL-.45))
  // Local x points away from the road, so the reflector looks at the traffic.
  kit.prop('post',x,z,local(.13,1.05,.13),[part(0,.5,0,.11,1,.05,0xd9d8d2,M.PLAIN),part(0,.84,0,.115,.17,.055,0x1c1e20,M.PLAIN),
    part(0,.84,.03,.05,.11,.012,s>0?0xffa63d:0xf2efe6,M.PLAIN),part(0,.84,-.03,.05,.11,.012,s>0?0xffa63d:0xf2efe6,M.PLAIN)],rot(0,turn),null,0).mass=.012
}
const RAIL=4
function guard(f,s,a,b){
  const {kit,place,turn}=f
  along(a,b,RAIL,(t,n)=>{
    const [x,z]=place(t,s*(GRAVEL+.35)),long=(b-a)/Math.floor((b-a)/RAIL),parts=[]
    for(const e of [-.25,.25])parts.push(part(.09*s,.38,e*long,.1,.8,.14,ZINC,M.METAL))
    parts.push(part(-.02*s,.66,0,.07,.1,long,ZINC,M.METAL),part(-.02*s,.52,0,.07,.1,long,ZINC,M.METAL),part(.02*s,.59,0,.04,.3,long,ZINC,M.METAL))
    kit.prop('rail',x,z,local(.24,.8,long-.04),parts,rot(0,turn),null,.02).mass=.22
  })
}
function drywall(f,s,a,b){
  const {kit,place,turn}=f
  along(a,b,3.4,t=>{
    const [x,z]=place(t,s*(HALF+.35)),long=(b-a)/Math.floor((b-a)/3.4),parts=[],high=.8+kit.rng()*.12
    parts.push(part(0,high*.5,0,.52,high,long+.04,STONE,M.BRICK))
    for(let u=-long/2+.24;u<long/2;u+=.46)
      parts.push(part(0,high+.07,u,.56+kit.rng()*.06,.2+kit.rng()*.08,.42,ROCK[Math.floor(kit.rng()*3)],M.CONCRETE,rot(0,0,(kit.rng()-.5)*.2)))
    kit.prop('wall',x,z,local(.56,high+.12,long-.03),parts,rot(0,turn),null,0).mass=1.9
  })
}
function timber(f,s,a,b){
  const {kit,place,turn}=f
  along(a,b,4,t=>{
    const [x,z]=place(t,s*(HALF+.3)),long=(b-a)/Math.floor((b-a)/4),lean=(kit.rng()-.5)*.03
    kit.prop('fence',x,z,local(.16,1.2,long-.04),[part(0,.58,-long/2+.1,.13,1.16,.13,TIMBER,M.WOOD,rot(0,0,lean)),
      ...[.38,.72,1.04].map((y,i)=>part(.07*(i%2?1:-1)*.4,y,0,.045,.13,long+.02,TIMBER,M.WOOD,rot((kit.rng()-.5)*.012)))],rot(0,turn),null,0).mass=.07
  })
}
const besides={wall:drywall,rail:guard,fence:timber}
// The name of the place ahead, on the right of the road.
function board({kit,axis,place},t,ahead,text){
  const s=(axis?-1:1)*-ahead,[x,z]=place(t,s*(HALF-.2)),w=1+text.length*.3
  const yaw=axis?(ahead<0?QUARTER:-QUARTER):ahead<0?0:Math.PI
  kit.prop('sign',x,z,local(w,2.75,.16),[part(0,2.05,0,w,1.05,.07,WHITE,M.PLAIN),part(0,2.05,.012,w-.12,.93,.07,0x24513c,M.PLAIN),
    kit.sign(text,0,2.05,.05,w-.6,.52),...[-1,1].map(e=>part(e*(w*.5-.35),1.3,-.06,.09,2.6,.09,ZINC,M.METAL,ID,'drum'))],rot(0,yaw),null,.05).mass=.09
}

function country(kit,dam){
  const f=frame(kit,dam),{from,to}=f,{edge,names}=ways[dam.id],wet=crossings(f),dry=between(wet,from,to)
  asphalt(f)
  for(const [a,b] of dry)verges(f,a,b)
  for(const [a,b] of wet)arches(f,a,b)
  for(const [a,b] of dry)for(const s of [-1,1]){
    // A rail leads to every bridge, whatever else stands beside the road.
    const low=a>from?Math.min(b,a+26):a+8,high=b<to?Math.max(low,b-26):b-8
    if(a>from)guard(f,s,a+1,low)
    if(b<to)guard(f,s,high,b-1)
    const long=high-low
    if(long>30)for(const [u,v] of edge==='rail'?[[.36,.6]]:s>0?[[.04,.46],[.54,.8]]:[[.16,.62],[.7,.95]])besides[edge](f,s,low+long*u,low+long*v)
  }
  for(let t=from+18,n=0;t<to-12;t+=27,n++)if(!wet.some(([a,b])=>t>a-3&&t<b+3))postAt(f,t,n%2?1:-1)
  board(f,from+15,-1,names[0])
  board(f,to-15,1,names[1])
}

// Concrete arches, a railing one can look through, lamps in pairs, and a pair of
// pylons at each end.
function causeway(kit,dam){
  const f=frame(kit,dam),{lay,place,from,to,axis}=f
  asphalt(f)
  arches(f,from,to,{stone:false,span:WIDE_SPAN})
  for(const s of [-1,1]){
    lay(s*(ROAD+HALF)*.5,.05,HALF-ROAD,.32,0xb7b0a6,M.PAVING)
    lay(s*(ROAD+.18),.19,.36,.139,0xbeb9b1,M.CONCRETE)
    const at=s*(HALF-.2)
    kit.solid(lay(at,.4,.4,.4,PALE,M.CONCRETE))
    kit.solid(lay(at,1.3,.16,.09,STEEL,M.METAL))
    lay(at,.82,.05,.05,STEEL,M.METAL)
    lay(at,1.06,.05,.05,STEEL,M.METAL)
    along(from,to,2.6,(t,n)=>{
      const [x,z]=place(t,at)
      kit.box(x,n%4?.93:1.02,z,n%4?.08:.3,n%4?.7:.95,n%4?.08:.3,n%4?STEEL:PALE,n%4?M.METAL:M.CONCRETE)
    })
    along(from,to,25,t=>{
      const [x,z]=place(t,s*8.5)
      kit.lamp(x,z,axis?s>0?3:1:s>0?0:2)
    })
    for(const t of [from+1.6,to-1.6]){
      const [x,z]=place(t,s*(HALF-.9))
      kit.solid(kit.box(x,2.4,z,1.7,4.8,1.7,PALE,M.CONCRETE))
      kit.box(x,.5,z,2.2,1,2.2,STONE,M.CONCRETE)
      kit.box(x,4.95,z,2.1,.3,2.1,CAP,M.CONCRETE)
      kit.box(x,6.1,z,.9,2.1,.9,PALE,M.CONCRETE)
      kit.box(x,7.45,z,.8,.8,.8,0xffe2b0,M.GLOW,ID,'ball')
    }
  }
}
export const layWay=(kit,dam)=>dam===NORTH_CAUSEWAY||dam===SOUTH_CAUSEWAY?causeway(kit,dam):country(kit,dam)
