import {rot,vec} from '../common.js'

export const REACH=36            // metres of air that heat crosses

// Everything at Cinder Point that holds oil or gas, taken from the structures.
// The builders mark such a member with `vessel:{kind,d,h}` and `fuel`. Its fuel
// is taken off the member, so that the structure only breaks and refinery-fire.js
// decides when it goes up.
//   p     its foot, or its middle where it hangs above the ground
//   fire  where flames come out before it goes up
//   r,top radius and height, `ball` the size of its cloud of fire
//   shell the members that must not break, `skin` those that go with it
//   near  its neighbours with the air between them and the heat per second
const POINTS={oil:1400,gas:3200,bell:4200,bullet:1500,column:2200,reactor:3600,heater:1500,wagon:1100,drum:900,arm:800,ship:5200}
const flying=new Set(['bell'])

export function vesselsOf(list){
  const vessels=[]
  for(const s of list){
    if(s.area!=='refinery')continue
    for(const def of s.def?.members??[]){
      if(!def.vessel||!def.fuel)continue
      const m=s.members.find(o=>o.id===def.id)
      if(m)vessels.push(vesselOf(s,m,def))
    }
  }
  for(const v of vessels)v.near=neighbours(v,vessels)
  return vessels
}
function vesselOf(s,m,def){
  const {kind,d,h,x=0,y=0,z=0}=def.vessel,q=rot(0,s.def.yaw??0)
  const p=vec(x,y,z).applyQuaternion(q).add(vec(s.def.x,0,s.def.z)),r=d*.5
  const prefix=def.id.slice(0,-3),own=kind==='oil'?s.members.filter(o=>o.id.startsWith(prefix)&&/^(wall\d+|oil|roof|stairs)$/.test(o.id.slice(prefix.length))):[m]
  m.fuel=0
  return {kind,m,s,q,p,r,top:h,fire:p.clone().setY(y+h*(kind==='oil'?.95:.5)),fuel:def.fuel,ball:ballOf(kind,r,def.fuel),points:POINTS[kind]+Math.round(r*60),
    shell:kind==='oil'?own.filter(o=>!o.id.endsWith('stairs')):own,skin:own,state:0,heat:0,since:0,due:0,unpaid:false,near:null,pool:null,flying:flying.has(kind)}
}
// Gas burns in a larger cloud than oil, which mostly burns on the ground.
const ballOf=(kind,r,fuel)=>kind==='oil'?Math.min(24,9+r*.8):kind==='gas'||kind==='bell'?Math.min(30,fuel*1.15):Math.max(8,fuel*.85)

function neighbours(v,all){
  const list=[]
  for(const to of all){
    if(to===v)continue
    const gap=Math.max(0,Math.hypot(to.p.x-v.p.x,to.p.z-v.p.z)-to.r-v.r)
    if(gap<REACH)list.push({to,gap,rate:.38*(1-gap/REACH)**1.5*Math.min(1.2,.55+v.r/22)})
  }
  return list.sort((a,b)=>a.gap-b.gap)
}

// The flare burns while its mast stands and gas reaches it. Steam and smoke come
// out of whatever a builder has marked with `vent:{y,r,white}`.
export function fittings(list){
  const vents=[]
  let flare={tip:vec(),burning:false}
  for(const s of list){
    if(s.area!=='refinery')continue
    const q=rot(0,s.def.yaw??0),place=(x,y,z)=>vec(x,y,z).applyQuaternion(q).add(vec(s.def.x,0,s.def.z))
    for(const def of s.def.members){
      const m=s.members.find(o=>o.id===def.id)
      if(def.vent)vents.push({m,p:place(def.vent.x??0,def.vent.y,def.vent.z??0),r:def.vent.r,white:!!def.vent.white})
      if(def.tip)flare={tip:place(0,def.tip,0),mast:m,drum:s.members.find(o=>o.id==='drum'),get burning(){return this.mast.standing&&this.drum.standing}}
    }
  }
  return {vents,flare}
}
