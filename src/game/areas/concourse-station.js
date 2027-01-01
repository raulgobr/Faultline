import {ID,MAT as M,part,rot} from '../common.js'
import {FLOOR,GALV,SIDES,TEAL,hull,member,trim} from './airport-parts.js'
import {ROOFED,TRAIN} from './concourse-rail.js'
import {stand} from './concourse-shapes.js'
import {back,label} from './concourse-things.js'

// The end of the line from the city: a slab track that comes out of a tunnel, a
// platform with a roof of wood, and a train that waits with its doors open. One can
// walk through all of its cars.
export const STATION={x:732,rail:551.6,long:56}
const {x:X,rail:RAIL,long:LONG}=STATION,RISE=.18,PIECES=4,STEP=LONG/PIECES
// Height of the platform above the floor outside, and its near and far edge.
const UP=TRAIN.floor+RISE-.02,NEAR=1.72,FAR=9.4,MID=(NEAR+FAR)/2
const CARS=Array.from({length:TRAIN.cars},(_,i)=>(i-(TRAIN.cars-1)/2)*(TRAIN.long+TRAIN.gap))

function platform(kit,add){
  for(let k=0;k<PIECES;k++){
    const x=(k-(PIECES-1)/2)*STEP,parts=[part(x,UP/2,MID,STEP-.02,UP-.02,FAR-NEAR,0xbfbab0,M.CONCRETE),trim(part(x,UP,MID+.2,STEP-.02,.04,FAR-NEAR-.5,0xd6d2c8,M.PAVING)),
      trim(part(x,UP+.012,NEAR+.1,STEP-.02,.04,.2,0xf2f1ea,M.PLAIN)),trim(part(x,UP+.018,NEAR+.62,STEP-.02,.03,.4,0xf0b722,M.PLAIN))]
    const hulls=[hull(x,UP/2,MID,STEP,UP,FAR-NEAR)]
    // Broad steps down to the square in the middle, a railing along the rest.
    if(k===1||k===2)for(let i=1;i<4;i++){
      const y=UP*(1-i/4)
      parts.push(part(x,y/2,FAR+i*.34-.17,STEP-.02,y,.34,0xc9c4b9,M.CONCRETE));hulls.push(hull(x,y/2,FAR+i*.34-.17,STEP,y,.34))
    }else{
      parts.push(trim(part(x,UP+.55,FAR-.08,STEP,1,.03,0xa9ccd0,M.GLASS)),part(x,UP+1.07,FAR-.08,STEP,.06,.08,GALV,M.METAL));hulls.push(hull(x,UP+.55,FAR-.08,STEP,1.1,.12))
    }
    add('platform'+k,40,260,parts,[],{whole:true,crumbles:true,hulls})
    const roof=[],bays=Math.floor(STEP/ROOFED.long)
    for(let i=0;i<bays;i++)roof.push(stand('cncCanopy',x+(i-(bays-1)/2)*STEP/bays,UP,NEAR+3.4,TEAL,{kx:STEP/bays/ROOFED.long}))
    for(const s of SIDES)roof.push(label(kit,k%2?'TRAINS':'BREAKWATER',x,UP+2.86,NEAR+3.4+s*.13,k%2?1.9:3,.36,0xffffff,s>0?ID:back))
    roof.push(part(x,UP+2.86,NEAR+3.4,3.6,.56,.2,0x123f47,M.METAL))
    add('roof'+k,5,90,roof,['platform'+k],{joint:.6,whole:true,hulls:[hull(x,UP+ROOFED.high+.4,NEAR+3.4,STEP,.5,ROOFED.deep),...Array.from({length:bays},(_,i)=>hull(x+(i-(bays-1)/2)*STEP/bays,UP+1.7,NEAR+3.4,.24,3.4,.24))]})
  }
  for(const s of SIDES){
    const run=9,x=s*(LONG/2+run/2),q=rot(0,0,-s*Math.atan2(UP,run)),long=Math.hypot(UP,run)
    add('ramp'+(s>0?'R':'L'),14,220,[part(x,UP/2-.1,MID+1.4,long,.2,4.6,0xbfbab0,M.CONCRETE,q),...SIDES.map(e=>part(x,UP/2+.9,MID+1.4+e*2.25,long,.06,.07,GALV,M.METAL,q))],[],{whole:true,hulls:[hull(x,UP/2-.11,MID+1.4,long,.22,4.6,q)]})
  }
}
// What one walks on and into in a car: floor, roof, far side, and the near side
// without its doorways.
function shell(x){
  const {long,wide,floor,top,doors,door}=TRAIN,y=RISE,edges=[-long/2,...doors.flatMap(d=>[d-door/2,d+door/2]),long/2],tall=top-floor-.3,list=[
    hull(x,y+floor-.3,0,long+TRAIN.gap,.6,wide*2-.1),hull(x,y+top-.12,0,long,.26,wide*1.9),hull(x,y+floor+tall/2,-wide+.06,long,tall,.14)]
  for(let i=0;i<edges.length;i+=2)list.push(hull(x+(edges[i]+edges[i+1])/2,y+floor+tall/2,wide-.06,edges[i+1]-edges[i],tall,.14))
  return list
}
function train(add){
  const last=CARS.length-1,end=TRAIN.long/2
  for(const [i,x] of CARS.entries()){
    const parts=[stand('cncTrain',x,RISE,0,TEAL,{mat:M.CAB})],hulls=shell(x),s=i===0?-1:i===last?1:0
    if(s){
      parts.push(stand('cncNose',x+s*end,RISE,0,TEAL,{mat:M.CAB,q:s>0?ID:back}))
      hulls.push(hull(x+s*(end+1.2),RISE+1.7,0,2.4,2.6,2.7))
    }
    if(i<last)parts.push(part(x+end+TRAIN.gap/2,RISE+2.2,0,TRAIN.gap+.1,2.6,2.3,0x1b1f22,M.LOUVER))
    add('car'+i,17,210,parts,[],{whole:true,hulls})
  }
}
// Concrete, two rails, and the mouth of the tunnel under a planted bank.
function track(kit){
  const west=X-LONG/2-40,east=X+LONG/2+6,x=(west+east)/2,long=east-west
  kit.box(x,FLOOR-.06,RAIL,long,.16,3.5,0x8f8c85,M.CONCRETE)
  for(const s of SIDES){
    kit.box(x,FLOOR+.05,RAIL+s*.74,long,.1,.34,0xa6a29a,M.CONCRETE);kit.box(x,FLOOR+RISE-.05,RAIL+s*.74,long,.13,.07,0x8a7f76,M.METAL)
  }
  const solid=(...a)=>kit.solid(kit.box(...a)),mouth=west+6
  solid(mouth-7,3,RAIL,13,5.5,3.4,0x0c0d0e,M.PLAIN)
  for(const s of SIDES)solid(mouth-5.5,3.2,RAIL+s*2.55,15,6,1.7,0xb7b2a8,M.CONCRETE)
  solid(mouth-5.5,6.3,RAIL,15.4,1.1,7.2,0xc3beb3,M.CONCRETE)
  kit.box(mouth+2.2,6.35,RAIL,.1,.7,6.6,TEAL,M.PLAIN)
  for(const [z,w] of [[RAIL+5.6,6.6]])solid(mouth-7,1.9,z,19,3.6,w,0x6d7d48,M.GRASS,rot(.42))
  solid(mouth-15,2.2,RAIL+1.5,8,4.4,13,0x6d7d48,M.GRASS,rot(0,0,.4))
  solid(east-1,FLOOR+.7,RAIL,.9,1.3,2.7,0xd8581f,M.METAL)
}
export function station(kit){
  track(kit)
  const members=[],add=(id,mass,hp,parts,on,more)=>members.push(member(id,mass,hp,parts,on,more))
  platform(kit,add)
  kit.structure({name:'Airport station',category:'structure',x:X,y:FLOOR,z:RAIL,yaw:0,members})
  const cars=[]
  train((id,mass,hp,parts,on,more)=>cars.push(member(id,mass,hp,parts,on,more)))
  kit.structure({name:'Airport train',category:'vehicle',x:X,y:FLOOR,z:RAIL,yaw:0,members:cars})
  kit.place('Airport station',X,RAIL+7,'seat')
}
