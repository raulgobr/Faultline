import {TAU} from '../common.js'
import {PAD,RAMPS} from './quarry-plan.js'

// The round of the haul trucks: from the excavator up the ramp, backwards to the hopper,
// down again and home. quarry-haul.js drives on it, quarry.js draws the tracks.
const BASE=.27                   // height of the yard under the tyres
const PACE={go:7.2,turn:4.6,back:2.6}
export const STEP=.5             // metres from one point to the next

// The road as a drawing: forward, a turn to the left (or right) of a radius, backwards.
const MOVES=[['go',16],['turn',Math.PI,9],['go',88],['turn',Math.PI/2,9],['back',25.8],['tip'],['go',19.8],['turn',-Math.PI/2,9],
  ['go',60],['turn',Math.PI,9],['go',117],['turn',Math.PI/3,12],['turn',-Math.PI/3,12]]
export const START={x:931.5,z:-1581,yaw:0}
// Points half a metre apart: {x,y,z,yaw,pitch,pace,back,stop}.
export function course(){
  const list=[]
  let {x,z,yaw}=START
  const add=(pace,back=false)=>list.push({x,z,y:roadAt(x,z),yaw,pitch:0,pace,back,stop:null})
  add(PACE.go)
  list[0].stop='load'
  for(const [kind,a,r] of MOVES){
    if(kind==='tip'){list.at(-1).stop='tip';continue}
    const long=kind==='turn'?Math.abs(a)*r:a,n=Math.round(long/STEP),back=kind==='back'
    for(let i=0;i<n;i++){
      const way=long/n*(back?-1:1),bend=kind==='turn'?a/n:0
      yaw+=bend/2
      x-=Math.sin(yaw)*way
      z-=Math.cos(yaw)*way
      yaw+=bend/2
      add(PACE[kind],back)
    }
  }
  // Straight on to where it began, whatever rounding has left over.
  const from={x,z},long=Math.hypot(START.x-x,START.z-z),n=Math.max(1,Math.round(long/STEP))
  for(let i=1;i<n;i++){
    x=from.x+(START.x-from.x)*i/n
    z=from.z+(START.z-from.z)*i/n
    yaw=Math.round(yaw/TAU)*TAU
    add(PACE.go)
  }
  const count=list.length
  list.forEach((p,i)=>{
    const ahead=list[Math.min(count-1,i+4)],behind=list[Math.max(0,i-4)]
    const d=Math.hypot(ahead.x-behind.x,ahead.z-behind.z),fall=d>1?Math.atan2(ahead.y-behind.y,d):0
    p.pitch=p.back?-fall:fall
  })
  return list
}
// Height of the haul road: the yard, both ramps and the pad between them.
export function roadAt(x,z){
  if(x>PAD.x0&&x<PAD.x1&&z>=PAD.z0&&z<=PAD.z1)return PAD.y
  for(const r of RAMPS)if(Math.abs(x-r.x)<6){
    const t=(z-r.low)/(r.high-r.low)
    if(t>0&&t<1)return Math.max(BASE,PAD.y*t)
  }
  return BASE
}
