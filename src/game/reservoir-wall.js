import {vec,part,link,rot,MAT as M} from './common.js'
import {AXIS,BAYS,CREST,RADIUS,ROWS,SIDE,SILL,STEP,blockId,blocks,innerRadius,round,thick} from './reservoir-plan.js'
import {DECK,arched,damCode} from './reservoir-shapes.js'
import {shaped} from './reservoir-models.js'

// The wall of Stillwater Dam as a structure: blocks of concrete in lifts and
// columns, each held by the one below it or by its neighbours, which is what an
// arch does. On the crest runs a road with a parapet, a railing and lamps, in the
// middle three gates stand between their piers.
const concrete=0xb4afa3,dark=0x8f8b81,steel=0x6f7c80,gateBlue=0x3f6272,hoist=0xc9a13a
// Rows of blocks with windows, and how far to both sides.
const WINDOWS={2:5,4:6}
// What a block takes. A bolt does 100 to the one that it hits.
export const BLOCK=1800
export const pierId=n=>'pier'+n,gateId=n=>'gate'+n,deckId=k=>'deck'+k
const hull=(p,s,q)=>({p,s:vec(...s),q})
const yawOf=k=>rot(0,-k*STEP)

function block({id,row,k,footed},known){
  const lo=ROWS[row],hi=ROWS[row+1],mid=(lo+hi)/2,t=thick(mid),r=RADIUS-t/2
  // As wide as it is on the side of the valley: full boxes would overlap round the arch,
  // and the solver would hold a loose block between its neighbours like a keystone.
  const wide=2*(RADIUS-t)*Math.tan(STEP/2)*.97
  const parts=[arched('rsWall'+row,k,concrete,M.CONCRETE,damCode(row,k))]
  // The galleries inside the wall have a row of windows at two heights.
  if(WINDOWS[row]&&(k+row)%2===0&&Math.abs(k)<=WINDOWS[row])
    parts.push(shaped('damWindow',steel,{at:round(k*STEP,innerRadius(mid)-.12,mid),q:yawOf(k),mat:M.CONCRETE}))
  const on=footed?[]:[blockId(row-1,k),blockId(row,k-1),blockId(row,k+1)].filter(a=>known.has(a))
  return {id,parts,
    hulls:[hull(round(k*STEP,r,mid),[wide,hi-lo,t],yawOf(k))],
    mass:Math.round(2.4*r*STEP*t*(hi-lo)),hp:BLOCK,on,joint:0,brittle:false,burst:'dust',whole:true}
}
function deck(k,on){
  const {water,valley,top}=DECK,q=yawOf(k),wide=2*RADIUS*Math.tan(STEP/2),at=(r,y)=>round(k*STEP,r,y)
  const parts=[arched('rsDeck',k,0xa39e93,M.CONCRETE)]
  parts.push(shaped('damRail',steel,{at:at(valley+.16,top),q}))
  // A lamp on every second column, over the parapet, and a winch over every gate.
  if(k%2===0)parts.push(shaped('damLamp',0x46545a,{at:at(water-.18,top+1.1),q}))
  if(Math.abs(k)<=BAYS)parts.push(shaped('damHoist',hoist,{at:at(water+1.25,top-.1),q}))
  return {id:deckId(k),parts,hulls:[hull(at((water+valley)/2,top-.28),[wide,.55,water-valley],q),
    hull(at(water-.17,top+.55),[wide,1.15,.4],q),hull(at(valley+.15,top+.55),[wide*.98,1.15,.12],q)],
    mass:32,hp:150,on,joint:0,brittle:true}
}
// Between the bays of the spillway: half a column further round than the blocks.
function pier(n){
  const k=n-BAYS-.5,q=yawOf(k),long=9.4,r=RADIUS-1.9,mid=(SILL+CREST)/2+.1,p=round(k*STEP,r,mid)
  const nose=round(k*STEP,r+long/2,mid),parts=[part(p.x,p.y,p.z,1.5,CREST-SILL+.4,long,dark,M.CONCRETE,q),
    part(nose.x,nose.y,nose.z,1.5,CREST-SILL+.4,1.5,dark,M.CONCRETE,q,'drum')]
  const on=[blockId(4,Math.floor(k)),blockId(4,Math.ceil(k))]
  return {id:pierId(n),parts,hulls:[hull(p,[1.5,CREST-SILL+.4,long],q)],mass:200,hp:480,on,joint:0,brittle:true}
}
// A curved plate that turns on an axle behind it. `lift` from 0 to 1 opens it.
export const GATE={r:7.6,high:5.6,axle:SILL+2.6}
export function gateParts(n,lift=0){
  const k=n-BAYS,q0=yawOf(k),wide=2*(RADIUS-1)*Math.tan(STEP/2)-1.62,parts=[]
  const axle=round(k*STEP,RADIUS-.7-GATE.r,GATE.axle),up=lift*.92,turned=vec()
  // In the frame of the bay: x across, z towards the valley from the axle.
  const put=(x,y,z,s,color,tip=0,mat=M.METAL,shape='box')=>{
    const q=q0.clone().multiply(rot(tip,0)),p=turned.set(x,y,z).applyQuaternion(q0).add(axle)
    parts.push(part(p.x,p.y,p.z,...s,color,mat,q,shape))
  }
  const n1=7
  for(let i=0;i<n1;i++){
    const a=-.38+(i+.5)/n1*.8+up,r=GATE.r
    put(0,Math.sin(a)*r,-Math.cos(a)*r,[wide,GATE.high/n1*1.09,.12],i%2?gateBlue:0x436878,a)
    put(0,Math.sin(a)*(r-.22),-Math.cos(a)*(r-.22),[wide,.14,.34],0x34505d,a)
  }
  for(const x of [-.5,-.18,.18,.5])put(x*wide*.96,Math.sin(up)*(GATE.r-.3),-Math.cos(up)*(GATE.r-.3),[.14,GATE.high*.96,.3],0x34505d,up)
  for(const s of [-1,1])for(const a of [-.26,.3]){
    const from=vec(s*(wide/2-.4),0,0),to=vec(s*(wide/2-.4),Math.sin(a+up)*(GATE.r-.3),-Math.cos(a+up)*(GATE.r-.3))
    for(const p of [from,to])p.applyQuaternion(q0).add(axle)
    parts.push(link(from,to,.34,0x34505d,M.METAL,'box'))
  }
  return parts
}
function gate(n){
  const k=n-BAYS,q=yawOf(k),wide=2*(RADIUS-1)*Math.tan(STEP/2)-1.62
  return {id:gateId(n),parts:gateParts(n),hulls:[hull(round(k*STEP,RADIUS-.8,SILL+2.7),[wide,GATE.high,.7],q)],
    mass:34,hp:260,on:[pierId(n),pierId(n+1)],needs:2,joint:0,brittle:false}
}

export function damDef(){
  const plan=blocks(),known=new Set(plan.map(b=>b.id)),members=plan.map(b=>block(b,known))
  for(let n=0;n<=2*BAYS+1;n++)members.push(pier(n))
  for(let n=0;n<=2*BAYS;n++)members.push(gate(n))
  for(let k=-SIDE;k<=SIDE;k++){
    const under=Math.abs(k)<=BAYS?[pierId(k+BAYS),pierId(k+BAYS+1)]:[blockId(ROWS.length-2,k)].filter(a=>known.has(a))
    members.push(deck(k,under))
  }
  return {name:'Stillwater Dam',category:'structure',role:'dam',area:'reservoir',x:AXIS.x,y:0,z:AXIS.z,yaw:0,members}
}
