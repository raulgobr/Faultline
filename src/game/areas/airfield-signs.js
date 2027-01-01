import {MAT as M,part,rot,vec} from '../common.js'
import {HALF_LANE,LANES,LANE_SHOULDER,RUNWAYS} from '../airfield-plan.js'
import {FIELD_SIGN,SIGN,signCode} from '../../render/materials/airfield-letters.js'
import {DARK,FLOOR,STEEL,SIDES,trim} from './airport-parts.js'
import {HOLDS,PAPI} from './airfield-lights.js'
import {pavementAt} from './airfield-ground.js'

// The lit signs beside the lanes: white on red where nobody may go on without a word
// from the tower, yellow on black for the lane one is on, black on yellow with arrows
// for those that cross. They stand on thin legs that snap when a wing meets them.
const HIGH=.98,LEG=.34,PITCH=.5
const width=text=>Math.max(2,text.length)*PITCH+.14

// `front` and `back` are lists of [kind,text], from left to right for the reader.
function sign(kit,x,z,yaw,front,back=[]){
  const long=Math.max(...[front,back].map(row=>row.reduce((n,[,t])=>n+width(t),0)))+.16
  const parts=[part(0,LEG+HIGH/2,0,long,HIGH,.26,DARK,M.METAL),part(0,LEG+HIGH+.02,0,long+.06,.05,.32,STEEL,M.METAL)]
  for(const s of SIDES)parts.push(part(s*(long/2-.3),LEG/2,0,.09,LEG,.09,STEEL,M.METAL))
  for(const [row,side] of [[front,1],[back,-1]]){
    let u=-row.reduce((n,[,t])=>n+width(t),0)/2
    for(const [kind,text] of row){
      const w=width(text)
      const face=part(side*(u+w/2),LEG+HIGH/2,side*.145,w-.02,HIGH-.08,.02,signCode(kind,text),M.SIGN,rot(0,side>0?0:Math.PI))
      face.param=FIELD_SIGN
      parts.push(trim(face))
      u+=w
    }
  }
  return Object.assign(kit.prop('sign',x,z,vec(long,LEG+HIGH,.4),parts,rot(0,yaw),null,FLOOR),{mass:.12})
}
const clear=(x,z)=>pavementAt(x,z).hard>.4
const OFF=HALF_LANE+LANE_SHOULDER+2.6
// A sign for whoever comes along `yaw` (0 to the north), `u` metres before (x,z).
function beside(kit,x,z,yaw,u,front,back){
  const ahead=[-Math.sin(yaw),-Math.cos(yaw)],left=[ahead[1],-ahead[0]]
  for(let off=OFF;off<OFF+26;off+=3){
    const at=[x-ahead[0]*u+left[0]*off,z-ahead[1]*u+left[1]*off]
    if(clear(...at))return sign(kit,...at,yaw,front,back)
  }
  return null
}
const runs=(l,t)=>t>=l.from-1&&t<=l.to+1

export function signs(kit){
  // At every hold, on both sides of the lane. On the back is what waits there for him
  // who comes from the runway.
  for(const {x,z,side,runway:{names}} of HOLDS){
    const lane=LANES.find(l=>!l.axis&&l.at===x&&runs(l,z)),yaw=side>0?0:Math.PI
    // The left number is that of the end on the left.
    const red=side>0?names:[...names].reverse()
    for(const s of SIDES)sign(kit,x+s*OFF,z+side*1.2,yaw,[[SIGN.RUNWAY,red[0]+'-'],[SIGN.RUNWAY,red[1]],...s*side<0?[[SIGN.PLACE,lane.id]]:[]],[[SIGN.PLACE,lane.id]])
  }
  // Before the crossings of two lanes: where the other one leads to.
  for(const c of LANES)if(!c.axis)for(const r of LANES){
    if(!r.axis||!runs(c,r.at)||!runs(r,c.at))continue
    const west=c.at-60>=r.from,east=c.at+60<=r.to,up=r.at-60>=c.from,down=r.at+60<=c.to
    const arrows=(id,left,right)=>[[SIGN.WAY,(left?'<':'')+id+(right?'>':'')]]
    if(east)beside(kit,c.at,r.at,Math.PI/2,52,[[SIGN.PLACE,r.id],...arrows(c.id,down,up)])
    if(up)beside(kit,c.at,r.at,Math.PI,52,[[SIGN.PLACE,c.id],...arrows(r.id,east,west)])
    if(down&&r.id!=='B')beside(kit,c.at,r.at,0,52,[[SIGN.PLACE,c.id],...arrows(r.id,west,east)])
  }
  // How much of a runway is left, in hundreds of metres.
  for(const {z,x1} of RUNWAYS)for(const u of [300,600,900,1200,1500])
    sign(kit,x1-u,z-38,Math.PI/2,[[SIGN.METRES,String((2*x1-u)/100|0).padStart(2,' ')]],[[SIGN.METRES,String(u/100).padStart(2,' ')]])
}

// The boxes of the lights that show the angle of the approach.
export function angleLights(kit){
  const list=[]
  for(const r of RUNWAYS)for(const side of SIDES)for(let k=0;k<4;k++){
    const x=side*(r.x1-PAPI.in),z=r.z+side*(PAPI.off+k*PAPI.gap)
    const parts=[part(0,.5,0,1.5,.34,1.1,0xd9602a,M.METAL),part(0,.69,-.1,1.6,.04,1.3,0xe9732f,M.METAL),part(0,.04,0,1.8,.08,1.4,0x9c9a93,M.CONCRETE)]
    for(const s of SIDES)parts.push(part(s*.62,.2,.3,.07,.34,.07,STEEL,M.METAL),part(s*.62,.2,-.3,.07,.34,.07,STEEL,M.METAL))
    for(const u of [-.45,0,.45])parts.push(trim(part(u,.5,.56,.3,.2,.03,0xdfeaf0,M.GLASS)))
    list.push({x,z,prop:Object.assign(kit.prop('sign',x,z,vec(1.6,.72,1.3),parts,rot(0,side*Math.PI/2),null,FLOOR),{mass:.15})})
  }
  return list
}
