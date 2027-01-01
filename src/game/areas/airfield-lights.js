import {HALF_LANE,HOLD,LANES,RUNWAYS,TURN} from '../airfield-plan.js'
import {pavementAt} from './airfield-ground.js'

// Every light in the ground of the large airport, as the real ones are laid. They
// throw no light on anything. render/airfield-lights.js draws them all in one go and
// works out their colour for the place of the eye: most of them look different from
// the front than from behind. A light is {x,y,z,kind,order,owner}. `order` is its
// number within a group. Those with an `owner` {name,id} hang on a member of a
// structure and go out when it falls.
export const LIGHT={EDGE:1,CENTRE:2,THRESHOLD:3,APPROACH:4,ROW:5,FLASH:6,PAPI:7,STOP:8,GUARD:9,LANE:10,SIDE:11}
// These come back with the emergency power, the lanes stay dark.
export const isEssential=kind=>kind<LIGHT.LANE
const GROUND=.3,RAISED=.62,HALF=RUNWAYS[0].wide/2,END=RUNWAYS[0].x1
export const APPROACH={gap:30,long:900,short:420,bar:300}
// The full system stands where everybody comes in: the western end of the south runway.
export const APPROACHES=RUNWAYS.flatMap(r=>[-1,1].map(side=>({runway:r,side,long:r.use==='arrivals'&&side<0})))
export const PAPI={in:300,off:HALF+15,gap:9}

function runwayLights(r,add){
  for(let x=-END+20;x<=END-20;x+=60)for(const s of [-1,1])add(x,RAISED,r.z+s*(HALF+1.6),LIGHT.EDGE)
  for(let x=-END+15;x<END;x+=30)add(x,GROUND,r.z+.55,LIGHT.CENTRE,Math.round((x+END-15)/30)%2)
  for(const side of [-1,1]){
    for(let i=0;i<22;i++)add(side*(END+1.2),GROUND+.05,r.z+(i-10.5)*2.1,LIGHT.THRESHOLD)
    // Barrettes where the wheels come down.
    if(r.use==='arrivals')for(let u=60;u<=900;u+=30)for(const s of [-1,1])for(let i=0;i<3;i++)
      add(side*(END-u),GROUND,r.z+s*(9+i*1.5),LIGHT.APPROACH)
    // The four that show the pilot whether he comes in too high or too low. They
    // stand to his left, the nearest to the runway looks up the steepest.
    for(let k=0;k<4;k++)add(side*(END-PAPI.in),RAISED+.1,r.z+side*(PAPI.off+k*PAPI.gap),LIGHT.PAPI,k)
  }
}
// The bars in front of a runway. `u` is their distance from its end.
export function approachRows({side,long}){
  const rows=[]
  for(let u=APPROACH.gap;u<=(long?APPROACH.long:APPROACH.short);u+=APPROACH.gap){
    const x=side*(END+u),lights=[[0,LIGHT.APPROACH],[-1.1,LIGHT.APPROACH],[1.1,LIGHT.APPROACH],[-2.2,LIGHT.APPROACH],[2.2,LIGHT.APPROACH]]
    if(u===APPROACH.bar)for(const s of [-1,1])for(let i=0;i<6;i++)lights.push([s*(4.6+i*1.5),LIGHT.APPROACH])
    if(long&&u<APPROACH.bar)for(const s of [-1,1])for(let i=0;i<3;i++)lights.push([s*(9+i*1.5),LIGHT.ROW])
    if(u>=APPROACH.bar)lights.push([0,LIGHT.FLASH])
    rows.push({u,x,lights,wide:u===APPROACH.bar?25:long&&u<APPROACH.bar?25:5.6})
  }
  return rows
}
const crossesHold=lane=>RUNWAYS.flatMap(r=>[-1,1].filter(s=>lane.from<=r.z+s*HOLD&&lane.to>=r.z+s*HOLD).map(s=>({x:lane.at,z:r.z+s*HOLD,side:s,runway:r})))
// Where a lane meets a runway: the place of the stop bar, and the side it lies on.
export const HOLDS=LANES.filter(l=>!l.axis).flatMap(crossesHold)
function holdLights(add){
  for(const {x,z} of HOLDS){
    for(let i=0;i<8;i++)add(x+(i-3.5)*2.8,GROUND,z,LIGHT.STOP)
    for(const s of [-1,1])for(let k=0;k<2;k++)add(x+s*(HALF_LANE+3.4+k*.55),RAISED+.35,z,LIGHT.GUARD,k)
  }
}
// Quarter circles that join the lanes with each other and with the runways, as they
// are painted: middle of the circle, and the way from there to its two ends.
export function turns(){
  const list=[],rows=[...LANES.filter(l=>l.axis).map(l=>({z:l.at,x0:l.from,x1:l.to})),...RUNWAYS.map(r=>({z:r.z,x0:r.x0,x1:r.x1,runway:true}))]
  for(const c of LANES)if(!c.axis)for(const r of rows){
    if(r.z<c.from||r.z>c.to||c.at<r.x0-1||c.at>r.x1+1)continue
    for(const sx of [-1,1])for(const sz of [-1,1])if(c.at+sx*TURN>=r.x0&&c.at+sx*TURN<=r.x1&&r.z+sz*TURN>=c.from&&r.z+sz*TURN<=c.to)
      list.push({x:c.at+sx*TURN,z:r.z+sz*TURN,sx,sz,runway:!!r.runway})
  }
  return list
}
function laneLights(add){
  const inside=(x,z)=>RUNWAYS.some(r=>Math.abs(z-r.z)<HALF+1)
  for(const l of LANES){
    for(let t=l.from+7.5;t<l.to;t+=15){
      const x=l.axis?t:l.at,z=l.axis?l.at:t
      if(!inside(x,z))add(x,GROUND,z,LIGHT.LANE)
    }
    for(let t=l.from+15;t<l.to;t+=30)for(const s of [-1,1]){
      const off=s*(HALF_LANE+1.3),x=l.axis?t:l.at+off,z=l.axis?l.at+off:t,{lane,apron}=pavementAt(x,z)
      if(lane>.4&&apron>0&&!inside(x,z))add(x,RAISED,z,LIGHT.SIDE)
    }
  }
  for(const {x,z,sx,sz,runway} of turns()){
    for(let i=1;i<6;i++){
      const a=i/6*Math.PI/2
      add(x-sx*TURN*Math.cos(a),GROUND,z-sz*TURN*Math.sin(a),LIGHT.LANE)
    }
    // A runway is broader than a lane, so the edge of the paving turns further out there.
    const near=TURN-HALF_LANE-1.3,further=runway?sz*(HALF-HALF_LANE):0
    for(let i=0;i<4;i++){
      const a=(i+.5)/4*Math.PI/2,u=x-sx*near*Math.cos(a),v=z+further-sz*near*Math.sin(a)
      const {lane,apron}=pavementAt(u,v)
      if(!(runway&&inside(u,v))&&lane>.4&&apron>0)add(u,RAISED,v,LIGHT.SIDE)
    }
  }
}
export function fieldLights(){
  const list=[],add=(x,y,z,kind,order=0,owner=null)=>list.push({x,y,z,kind,order,owner})
  for(const r of RUNWAYS)runwayLights(r,add)
  holdLights(add)
  laneLights(add)
  return list
}
