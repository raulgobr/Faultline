import {vec} from './common.js'
import {groundAt} from './world.js'
import {RESERVOIR} from './terrain.js'

// Stillwater Dam in numbers. The wall is an arch: its upstream face is a part of a
// cylinder that bulges against the water, so the load runs into the rock on both
// sides. Everything of it is measured round one axis, which stands in the valley
// south of the wall. Angle 0 looks north from there, columns count to the east.
const {dam,level}=RESERVOIR
export const LEVEL=level,CREST=dam.high
export const AXIS={x:dam.x,z:dam.z+70}
export const RADIUS=80,STEP=5.5*Math.PI/180
// Columns from -SIDE to SIDE. The outer ones end in the rock.
export const SIDE=8,COLUMNS=2*SIDE+1
// The lifts of the wall, from its footing to the crest.
export const ROWS=[-7,0,6.4,12.8,19.2,25.6,CREST]
// The spillway: these columns end below the gates.
export const BAYS=1,SILL=ROWS[5]
export const thick=y=>5.4+6.2*Math.max(0,1-y/CREST)**1.35
export const innerRadius=y=>RADIUS-thick(y)

export const blockId=(row,k)=>'block'+row+':'+k
// A place in the frame of the wall, and one in the world.
export const round=(angle,r,y=0,out=vec())=>out.set(Math.sin(angle)*r,y,-Math.cos(angle)*r)
export const inWorldOf=(angle,r,y=0,out=vec())=>out.set(AXIS.x+Math.sin(angle)*r,y,AXIS.z-Math.cos(angle)*r)
export const angleAt=(x,z)=>Math.atan2(x-AXIS.x,AXIS.z-z)
export const radiusAt=(x,z)=>Math.hypot(x-AXIS.x,z-AXIS.z)
export const columnAt=(x,z)=>Math.round(angleAt(x,z)/STEP)

// The lowest ground under the foot of a column.
function lowest(k,y){
  let low=Infinity
  for(const a of [-.5,0,.5])for(const r of [RADIUS,innerRadius(y)]){
    const p=inWorldOf((k+a)*STEP,r)
    low=Math.min(low,groundAt(p.x,p.z))
  }
  return low
}
// Which blocks there are: the rock takes the place of all others. The builders of
// the hills may move the ground, the wall follows it.
let plan=null
export function blocks(){
  if(plan)return plan
  plan=[]
  for(let k=-SIDE;k<=SIDE;k++){
    let first=true
    for(let row=0;row<ROWS.length-1;row++){
      if(row===ROWS.length-2&&Math.abs(k)<=BAYS)continue
      if(lowest(k,ROWS[row])>ROWS[row+1]-.6)continue
      plan.push({id:blockId(row,k),row,k,footed:first})
      first=false
    }
  }
  return plan
}
