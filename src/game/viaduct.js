import {vec,quat} from './common.js'
import {column,girder,bearing,span,platform,canopy,stairs} from './viaduct-parts.js'
import {PORTALS,SPANS,STATIONS,LOOP,RAIL,along} from './viaduct-route.js'

// The elevated railway as structures (see steelwork.js): columns carry the
// girder across the street, two girders carry each span, and platforms, roofs
// and stairs go down with what they rest on. Four spans make one structure, so
// that a scratch in the paint does not touch the rest of the line. The last of
// them rests on the girder of the next one with a bearing. train-track.js takes
// the bearing away when that girder falls.
const MASS={column:2.4,girder:5.6,metre:.92,platform:1.05,canopy:2.6,stairs:4.2,bearing:.3}
const HP={column:150,girder:170,span:210,platform:190,canopy:60,stairs:90,bearing:420}
export const BLOCK=4
export const blocks=SPANS.length/BLOCK

// Every member with its place in the world.
export function members(){
  const list=[]
  // Whatever crosses the street comes off on its own, so that a span hangs from
  // the girder that still stands instead of falling with half of the street.
  const add=(block,id,role,made,mass,on,needs,joint=1)=>list.push({block,id,role,...made,mass,hp:HP[role],on,needs,joint})
  const blockOf=i=>Math.floor(i/BLOCK)
  const ends=a=>['g'+a.i,(blockOf(a.next)===blockOf(a.i)?'g':'b')+a.next]
  PORTALS.forEach((p,i)=>{
    // Columns break like the concrete they stand in, although most of what one sees is steel.
    for(const side of [-1,1])add(blockOf(i),(side<0?'l':'r')+i,'column',{...column(p,side),brittle:true},MASS.column,[],0,0)
    add(blockOf(i),'g'+i,'girder',girder(p),MASS.girder,['l'+i,'r'+i],2,0)
    if(i%BLOCK===0)add((blockOf(i)+blocks-1)%blocks,'b'+i,'bearing',bearing(p),MASS.bearing,[],0,0)
  })
  for(const a of SPANS)add(blockOf(a.i),'s'+a.i,'span',span(a),MASS.metre*a.length,ends(a),2)
  STATIONS.forEach(({name,first},n)=>{
    for(let k=0;k<3;k++){
      const a=SPANS[(first+k)%SPANS.length],end=1-k,id=n+'-'+k,block=blockOf(a.i)
      add(block,'p'+id,'platform',platform(a,end,name),MASS.platform*a.length,ends(a),2)
      add(block,'c'+id,'canopy',canopy(a,end,name),MASS.canopy,['p'+id],1)
      if(end)add(block,'t'+id,'stairs',stairs(end>0?a.from:a.from+a.length,end),MASS.stairs,['p'+id],1)
    }
  })
  return list
}

// Whatever stands where the line goes makes room for it: trees at the foot of
// a column, the lamp on the inner side of a corner, boxes on the kerb.
const REACH=13,PLAY=.22,CELL=8
const nearLine=(x,z)=>{
  const {left,right,top,bottom}=LOOP
  const inside=Math.min(x-left,right-x,z-top,bottom-z)
  // On the corners the curve leaves the street by a few metres.
  return inside>-REACH&&inside<REACH+8
}
const local=vec(),back=quat(),at=vec()
function touches(hull,p,r){
  local.copy(p).sub(hull.p).applyQuaternion(back.copy(hull.q).conjugate())
  return Math.abs(local.x)<hull.s.x*.5+r&&Math.abs(local.y)<hull.s.y*.5+r&&Math.abs(local.z)<hull.s.z*.5+r
}
const cell=v=>Math.floor(v/CELL),keyOf=(x,z)=>cell(x)*4096+cell(z)
// A part is looked at in points along its length, as thick as it is there.
function reaches(o,a,grid){
  if(a.detail)return false
  const {x,y,z}=a.s,long=Math.max(x,y,z),axis=x===long?'x':y===long?'y':'z'
  const thick=.5*(axis==='x'?Math.max(y,z):axis==='y'?Math.max(x,z):Math.max(x,y))
  const n=Math.max(1,Math.ceil(long/Math.max(.5,thick*1.6))),r=Math.min(thick,o.kind==='tree'?1.5:9)+PLAY
  for(let i=0;i<n;i++){
    at.set(0,0,0)[axis]=long*((i+.5)/n-.5)
    at.applyQuaternion(a.q).add(a.p).applyQuaternion(o.q).add(o.p)
    const near=grid.get(keyOf(at.x,at.z))
    if(near)for(const h of near)if(touches(h,at,r))return true
  }
  return false
}
export function clearWay(city,list){
  const grid=new Map()
  const enter=h=>{
    const r=Math.hypot(h.s.x,h.s.z)*.5+1.6
    for(let i=cell(h.p.x-r);i<=cell(h.p.x+r);i++)for(let k=cell(h.p.z-r);k<=cell(h.p.z+r);k++){
      const near=grid.get(i*4096+k)
      if(near)near.push(h)
      else grid.set(i*4096+k,[h])
    }
  }
  for(const m of list)m.hulls.forEach(enter)
  // The room that a train needs above the rails.
  for(const a of SPANS)for(let d=0;d<a.length;d+=2){
    const p=along(a.from+d)
    enter({p:vec(p.x,RAIL+1.9,p.z),s:vec(3.4,4.1,3.4),q:quat()})
  }
  const gone=new Set(city.props.filter(o=>nearLine(o.p.x,o.p.z)&&o.parts?.some(a=>reaches(o,a,grid))))
  if(gone.size)city.props=city.props.filter(o=>!gone.has(o))
  return [...gone]
}

const moved=(list,x,z)=>list.map(a=>({...a,p:vec(a.p.x-x,a.p.y,a.p.z-z)}))
export function viaduct(city){
  const list=members()
  city.rail={cleared:clearWay(city,list).length}
  for(let k=0;k<blocks;k++){
    const own=list.filter(m=>m.block===k),feet=own.filter(m=>m.role==='girder')
    const x=feet.reduce((sum,m)=>sum+m.hulls[0].p.x,0)/feet.length,z=feet.reduce((sum,m)=>sum+m.hulls[0].p.z,0)/feet.length
    city.structures.push({name:'viaduct',category:'structure',block:k,x,z,yaw:0,
      members:own.map(m=>({...m,parts:moved(m.parts,x,z),hulls:moved(m.hulls,x,z)}))})
  }
}
