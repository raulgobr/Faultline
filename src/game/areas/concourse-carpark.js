import {MAT as M,ID,clamp,part,rot,vec} from '../common.js'
import {CHALK,FLOOR,STEEL,WHITE,hull,member,trim} from './airport-parts.js'
import {toneOf} from './concourse-hall.js'
import {PLAY} from './concourse-plan.js'
import {label} from './concourse-things.js'

// A car park of three floors above the ground, with a way for cars along its south side
// that climbs one floor on every run. Three bays, each a structure, and the way up.
export const PARK={x:426,z:569,bay:20,bays:3,deep:36,high:3.1,floors:3}
const {bay:W,deep:D,high:H,floors:N,bays:B}=PARK,T=.38
const LANE={z:D/2+3,wide:5.6,from:-24,to:12}      // the slope, in the frame of the house
const CONCRETE=0xcfccc4,GLOWS=0xfff0d8
const COLUMNS=[-8,8].flatMap(x=>[-12.5,0,12.5].map(z=>[x,z]))
export const levelAt=n=>FLOOR+n*H

function floor(add,n,b){
  const y=n*H,foot=y-H,x0=(b-(B-1)/2)*W,gap=u=>u+x0>LANE.to-1&&u+x0<LANE.to+9||n<N&&u+x0<LANE.from-1
  add('columns'+n,9,200,COLUMNS.map(([x,z])=>part(x,foot+(H-T)/2,z,.5,H-T,.5,CONCRETE,M.CONCRETE)),n>1?['floor'+(n-1)]:[],{crumbles:true,hulls:COLUMNS.map(([x,z])=>hull(x,foot+(H-T)/2,z,.5,H-T,.5))})
  // The edge towards the way up is open where cars turn in and out.
  const pieces=[]
  for(let u=-W/2;u<W/2;u+=2)if(!gap(u+1))pieces.push(u+1)
  const parts=[part(0,y-T/2,0,W-.02,T,D,CONCRETE,M.CONCRETE),trim(part(0,y+.002,0,W-.02,.012,D-.4,0x6b6d6e,M.ROAD,ID,'box',42)),
    // Coloured blades hang in front of it, like the leaves of the trees in the hall.
    part(0,y+.35,-D/2-.12,W-.1,1.5,.1,toneOf((n*2+b*3)*1.6),M.LOUVER),part(0,y+.5,-D/2+.1,W-.02,1,.2,CONCRETE,M.CONCRETE),
    ...pieces.map(u=>part(u,y+.5,D/2-.1,2,1,.2,CONCRETE,M.CONCRETE)),
    ...[-9,9].map(z=>trim(part(0,y-T-.07,z,W-4,.125,.16,GLOWS,M.GLOW))),
    ...[-15.2,15.2].flatMap(z=>Array.from({length:7},(_,i)=>trim(part((i-3)*2.7,y+.014,z,.1,.012,4.9,CHALK,M.MARK))))]
  const hulls=[hull(0,y-T/2,0,W-PLAY,T,D),hull(0,y+.5,-D/2+.1,W-PLAY,1,.24),...pieces.map(u=>hull(u,y+.5,D/2-.1,2-PLAY,1,.24))]
  if(b===0||b===B-1){
    const x=(b?1:-1)*(W/2-.1)
    parts.push(part(x,y+.5,0,.2,1,D,CONCRETE,M.CONCRETE),part(x*1.012,y+.35,0,.1,1.5,D-.2,toneOf((n*2+b*3+1)*1.6),M.LOUVER));hulls.push(hull(x,y+.5,0,.24,1,D))
  }
  add('floor'+n,60,280,parts,['columns'+n],{whole:true,brittle:true,hulls})
}
// One run of the way up: a level piece, the slope, a level piece at the next floor.
function runUp(add,n){
  const y0=n*H,y1=y0+H,{z,wide,from,to}=LANE,run=to-from,q=rot(0,0,Math.atan2(H,run)),long=Math.hypot(run,H)+.06,mid=(from+to)/2
  const ends=[[to+4.5,9,y1],...n?[[from-3,6,y0]]:[]],parts=[],hulls=[]
  parts.push(part(mid,(y0+y1)/2-T/2,z,long,T,wide,CONCRETE,M.CONCRETE,q),trim(part(mid,(y0+y1)/2+.004,z,long,.014,wide-.3,0x5b5e62,M.ROAD,q,'box',42)),part(mid,(y0+y1)/2+.45,z+wide/2-.1,long,1,.2,CONCRETE,M.CONCRETE,q))
  hulls.push(hull(mid,(y0+y1)/2-T/2,z,long,T,wide,q),hull(mid,(y0+y1)/2+.5,z+wide/2-.1,long,1.1,.24,q))
  for(const [x,w,y] of ends){
    parts.push(part(x,y-T/2,z,w,T,wide,CONCRETE,M.CONCRETE),part(x,y+.5,z+wide/2-.1,w,1,.2,CONCRETE,M.CONCRETE))
    hulls.push(hull(x,y-T/2,z,w,T,wide),hull(x,y+.5,z+wide/2-.1,w,1.1,.24))
  }
  const posts=[to+8,to-1,mid,...n?[from-5]:[]],feet=posts.map(x=>[x,(x>=to?y1:x<from?y0:y0+H*clamp((x-from)/run,0,1))-T])
  const base=n?(n-1)*H:0
  add('props'+n,5,170,feet.map(([x,top])=>part(x,(top+base)/2,z+wide/2-.35,.4,top-base,.4,CONCRETE,M.CONCRETE)),n?['run'+(n-1)]:[],{crumbles:true,hulls:feet.map(([x,top])=>hull(x,(top+base)/2,z+wide/2-.35,.4,top-base,.4))})
  add('run'+n,34,240,parts,['props'+n],{whole:true,brittle:true,hulls})
}
export function carPark(kit){
  const {x,z}=PARK
  for(let b=0;b<B;b++){
    const members=[],add=(id,mass,hp,parts,on,more)=>members.push(member(id,mass,hp,parts,on,more))
    for(let n=1;n<=N;n++)floor(add,n,b)
    kit.structure({name:'Car park '+(b+1),category:'structure',drops:true,x:x+(b-(B-1)/2)*W,y:FLOOR,z,yaw:0,members})
  }
  const members=[],add=(id,mass,hp,parts,on,more)=>members.push(member(id,mass,hp,parts,on,more))
  for(let n=0;n<N;n++)runUp(add,n)
  // The tower with the stairs carries the name.
  const tall=N*H+4.4,u=B*W/2+2.6,q=rot(0,Math.PI)
  add('tower',30,260,[part(u,tall/2,-12,5,tall,6,WHITE,M.PLAIN),part(u,tall/2,-15.06,3.4,tall-1.6,.1,0x9fc6cc,M.CAB),part(u,tall+.1,-12,5.3,.2,6.3,STEEL,M.METAL),part(u+2.54,tall-2,-12,.1,3,5.4,0x2d6f8f,M.PLAIN),
    label(kit,'CAR PARK 2',u+2.62,tall-2,-12,5,.9,0xffffff,rot(0,Math.PI/2)),label(kit,'CAR PARK 2',u,tall-.9,-15.13,4.4,.7,0x24506a,q)],[],{whole:true,brittle:true,hulls:[hull(u,tall/2,-12,5,tall,6)]})
  kit.structure({name:'Car park ramps',category:'structure',x,y:FLOOR,z,yaw:0,members})
  parked(kit)
}
// Who has left a car here: floor, bay, place in it, row, kind. Nothing as high as a van,
// which does not go flat and would hold up the floor above it.
const ROWS=[-15.2,-5.2,5.2,15.2],KINDS=['car','suv','hatch','car','hatch','suv']
function parked(kit){
  const customers=[]
  for(let n=0;n<=N;n++)for(let b=0;b<B;b++)for(const [r,v] of ROWS.entries())for(let i=0;i<5;i++){
    if(kit.rng()>.2-.035*n||r===3&&(b===2||b===0))continue
    customers.push({kind:KINDS[customers.length%KINDS.length],p:vec(PARK.x+(b-1)*W+(i-2)*2.7,levelAt(n)+.02,PARK.z+v),turn:r%2?Math.PI:0})
  }
  (kit.city.yards??=[]).push({area:kit.area.id,customers})
}
