import {MAT as M,ID,TAU,rot,vec} from '../common.js'
import {BLUE_LIGHT,CHALK,GREEN_LIGHT,RED_LIGHT,SIDES,WHITE_LIGHT,YELLOW} from './airport-parts.js'

// The paved ground of the airfield with everything painted on it, and the
// lights that are set into it. Thin layers above the lawn: the solid ground
// below is the slab that kit.ground() lays under the whole lot.
export const RUNWAY={z:740,half:20,x0:-280,x1:280}
export const TAXIWAY={z:690,half:9,x0:-286,x1:286}
export const APRON={x0:-290,x1:290,z0:609,z1:676}
// Links between the apron, the taxiway and the runway: [x, half width, from apron].
export const LINKS=[[-262,10,true],[-86,9,true],[88,9,true],[262,10,true]]
const BASE=.252,TOP=.262,PAINT=.27
// The variants of the road surface for the open field, see airfield.js in the materials.
const GROOVED=41,ASPHALT=42,SLABS=43
const TAR=0x55585c,GREY=0x6b6d6e,CONCRETE=0x9c9a93,OCHRE=0xe7ab1e,STOP_RED=0xc23a2a

function layers(kit){
  const flat=(x0,x1,z0,z1,top,color,mat,param=0)=>{
    const a=kit.box((x0+x1)*.5,top-.006,(z0+z1)*.5,x1-x0,.012,z1-z0,color,mat)
    a.param=param
    return a
  }
  return {
    pave:(x0,x1,z0,z1,kind=ASPHALT,top=TOP)=>flat(x0,x1,z0,z1,top,kind===SLABS?CONCRETE:kind===GROOVED?TAR:GREY,M.ROAD,kind),
    paint:(x0,x1,z0,z1,color=CHALK,top=PAINT)=>flat(Math.min(x0,x1),Math.max(x0,x1),Math.min(z0,z1),Math.max(z0,z1),top,color,M.MARK),
    line:(a,b,wide,color=OCHRE,top=PAINT)=>{
      const x=b[0]-a[0],z=b[1]-a[1],long=Math.hypot(x,z)
      kit.box((a[0]+b[0])*.5,top-.006,(a[1]+b[1])*.5,wide,.012,long+wide,color,M.MARK,rot(0,Math.atan2(x,z)))
    }
  }
}
// A curve of short lines between two straight ones, like the painted taxi lines.
function bend(line,from,corner,to,wide,color){
  let last=from
  for(let i=1;i<=6;i++){
    const t=i/6,u=1-t,p=[0,1].map(k=>u*u*from[k]+2*u*t*corner[k]+t*t*to[k])
    line(last,p,wide,color)
    last=p
  }
}

// ---- the runway ----
// Digits as strokes in a field 3 wide and 9 high, `v` counts from the foot.
const TALL=1.4
const strokes={
  0:[[-1.5,-.7,0,9],[.7,1.5,0,9],[-.7,.7,0,1.2],[-.7,.7,7.8,9]],
  9:[[.7,1.5,0,9],[-1.5,-.7,4,9],[-.7,.7,7.8,9],[-.7,.7,4,5.1],[-1.5,.7,0,1.2]],
  2:[[-1.5,-.7,0,5],[.7,1.5,4,9],[-.7,1.5,0,1.2],[-.7,.7,3.9,5],[-1.5,.7,7.8,9]],
  7:[[-1.5,1.5,7.8,9],[.7,1.5,5.4,7.8],[.25,1.05,3,5.4],[-.2,.6,0,3]]
}
function number(paint,text,x,dir){
  // The pilot flies towards `dir`: up on the page is ahead, right is on his right.
  for(const [n,c] of [...text].entries())for(const [u0,u1,v0,v1] of strokes[c]){
    const across=(n-.5)*5
    paint(x+dir*v0*TALL,x+dir*v1*TALL,RUNWAY.z+dir*(across+u0)*TALL,RUNWAY.z+dir*(across+u1)*TALL)
  }
}
function runway(kit,{pave,paint}){
  const {z,half,x0,x1}=RUNWAY
  pave(x0-12,x1+12,z-half-6,z+half+6,ASPHALT,BASE)
  pave(x0-6,x1+6,z-half,z+half,GROOVED)
  for(const s of SIDES)paint(x0,x1,z+s*(half-1.4),z+s*(half-.5))
  for(const [x,dir,text] of [[x0,1,'09'],[x1,-1,'27']]){
    paint(x+dir*1,x+dir*2.2,z-half+1.4,z+half-1.4)
    for(const s of SIDES)for(let i=0;i<4;i++)paint(x+dir*6,x+dir*31,z+s*(2.6+i*3.6),z+s*(4.5+i*3.6))
    number(paint,text,x+dir*37,dir)
    // Where to touch down: two broad blocks and pairs of bars around them.
    for(const s of SIDES){
      paint(x+dir*118,x+dir*150,z+s*4.2,z+s*9.4)
      for(const [d,n] of [[74,3],[182,2],[214,1]])for(let i=0;i<n;i++)paint(x+dir*d,x+dir*(d+20),z+s*(4.2+i*2.6),z+s*(6+i*2.6))
    }
  }
  for(let x=x0+56;x<x1-70;x+=46)paint(x,x+26,z-.45,z+.45)
  // Yellow chevrons on the paving beyond both ends.
  for(const dir of SIDES)for(const s of SIDES)for(const k of [0,1]){
    const x=dir>0?x1+7+k*4:x0-7-k*4
    kit.box(x,PAINT-.006,z+s*7,.8,.012,16,YELLOW,M.MARK,rot(0,dir*s*.5))
  }
}

// ---- taxiways, apron and stands ----
function taxiways(kit,{pave,paint,line}){
  const {z,half,x0,x1}=TAXIWAY,edge=RUNWAY.z-RUNWAY.half
  pave(x0-4,x1+4,z-half-3.5,z+half+3.5,ASPHALT,BASE)
  pave(x0,x1,z-half,z+half)
  line([x0+18,z],[x1-18,z],.34)
  for(const s of SIDES)for(const k of [.2,.75]){
    const at=z+s*(half-k)
    paint(x0,x1,at-.12,at+.12,OCHRE)
  }
  for(const [x,wide] of LINKS){
    pave(x-wide,x+wide,z+half,edge,ASPHALT,TOP+.001)
    pave(x-wide,x+wide,APRON.z1,z-half,ASPHALT,TOP+.001)
    line([x,APRON.z1-8],[x,edge+2],.34)
    for(const s of SIDES)if(Math.abs(x+s*20)<x1-6){
      bend(line,[x,z-14],[x,z],[x+s*14,z],.3,OCHRE)
      bend(line,[x,z+14],[x,z],[x+s*14,z],.3,OCHRE)
    }
    // Nobody crosses this line without a word from the tower.
    const hold=edge-9
    for(const k of [0,1])paint(x-wide+.6,x+wide-.6,hold+k*.9,hold+k*.9+.42,OCHRE,PAINT+.004)
    for(const k of [2,3])for(let u=-wide+.6;u<wide-1.4;u+=2.4)paint(x+u,x+u+1.4,hold+k*.9,hold+k*.9+.42,OCHRE,PAINT+.004)
  }
}
function apron(kit,{pave,paint,line},{gates,stands,road}){
  const {x0,x1,z0,z1}=APRON
  pave(x0,x1,z0,z1,SLABS)
  paint(x0,x1,z1-.5,z1-.25,OCHRE)
  // The lane for carts and tugs between the terminal and the noses.
  for(const z of [road.z0,road.z1])paint(road.x0,road.x1,z-.09,z+.09)
  for(let x=road.x0+2;x<road.x1-2;x+=7)paint(x,x+3.2,(road.z0+road.z1)*.5-.07,(road.z0+road.z1)*.5+.07)
  for(const {x,z,span,nose,tail} of [...gates,...stands]){
    // Lead-in line with its stop bar, and the red box that must stay free.
    line([x,z1+5],[x,nose+3],.3)
    paint(x-1.6,x+1.6,z-13.5,z-13.1,OCHRE)
    const r=span*.5+1.6
    for(const s of SIDES){
      line([x+s*4.2,nose-2],[x+s*r,z-7],.22,STOP_RED)
      line([x+s*r,z-7],[x+s*r,tail-4],.22,STOP_RED)
    }
    for(let i=-2;i<=2;i++)line([x+i*1.5-.6,nose-2.4],[x+i*1.5+.6,nose-1],.2,STOP_RED)
  }
}
// A round pad for a helicopter with its H.
export function pad(kit,x,z,r=9.5){
  const layer=(w,d,top,color,mat,param,q=ID,shape='box')=>{kit.box(x,top-.006,z,w,.012,d,color,mat,q,shape).param=param}
  layer(r*2+4,r*2+4,TOP+.002,TAR,M.ROAD,ASPHALT)
  layer(r*2,r*2,PAINT,0x2f6a63,M.MARK,0,ID,'barrel')
  for(let i=0;i<30;i++){
    const a=TAU*i/30
    kit.box(x+Math.sin(a)*(r-.5),PAINT+.002,z+Math.cos(a)*(r-.5),TAU*(r-.5)/30+.04,.012,.55,CHALK,M.MARK,rot(0,a))
  }
  for(const s of SIDES)kit.box(x+s*2.1,PAINT+.002,z,1.05,.012,7,CHALK,M.MARK)
  kit.box(x,PAINT+.002,z,3.2,.012,1.05,CHALK,M.MARK)
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    kit.box(x+Math.sin(a)*(r+1),PAINT+.03,z+Math.cos(a)*(r+1),.16,.08,.16,GREEN_LIGHT,M.GLOW,ID,'drum')
  }
}

// Concrete in and around the halls, level with the apron: [x0, x1, z0, z1].
const YARDS=[[-287,-190,570,609],[-173,-141,575,609],[-121,-82,584,609],[-62,-42,584,609],[164,228,572.2,609],[-134,-124,567.6,609]]
export function yards(kit){
  const {pave,paint}=layers(kit)
  for(const [x0,x1,z0,z1] of YARDS)pave(x0,x1,z0,z1,SLABS,TOP-.002)
  // Bays for the trucks that bring the freight.
  for(let x=170;x<=226;x+=11)paint(x-.1,x+.1,572.6,579.4,CHALK)
}

// ---- lights in the ground ----
const THRESHOLD=0xffc45a
// Their colours in the list of the lamps, see render/lamp-field.js.
const TONES=new Map([[WHITE_LIGHT,3],[THRESHOLD,4],[GREEN_LIGHT,5],[BLUE_LIGHT,6],[RED_LIGHT,7]])
function lights(kit){
  const beacons=kit.city.beacons??=[],shine=(x,y,z,color)=>beacons.push({p:vec(x,y,z),tone:TONES.get(color)})
  const light=(x,z,color,size=.3)=>{
    shine(x,PAINT+.2+size*.3,z,color)
    kit.box(x,PAINT+.07,z,size*.9,.16,size*.9,0xc08f14,M.PLAIN,ID,'fieldLamp')
    kit.box(x,PAINT+.15+size*.3,z,size,size,size,color,M.GLOW,ID,'ball')
  }
  const {z,half,x0,x1}=RUNWAY
  for(const s of SIDES)for(let i=0;i<=20;i++)light(x0+(x1-x0)*i/20,z+s*(half+1.2),i<3||i>17?THRESHOLD:WHITE_LIGHT,.22)
  // Green where a landing begins, red where the runway ends.
  for(const dir of SIDES)for(let i=0;i<10;i++){
    const at=z-half+2+i*4
    light(dir>0?x1+3:x0-3,at,i%2?RED_LIGHT:GREEN_LIGHT,.24)
  }
  const free=x=>!LINKS.some(([at,wide])=>Math.abs(at-x)<wide+2)
  for(const s of SIDES)for(let x=TAXIWAY.x0+8;x<TAXIWAY.x1;x+=30)
    if(free(x))light(x,TAXIWAY.z+s*(TAXIWAY.half+1.6),BLUE_LIGHT,.19)
  for(const [x,wide] of LINKS)for(const s of SIDES)for(const at of [702,711])light(x+s*(wide+1.4),at,BLUE_LIGHT,.19)
  // Four boxes show the pilot whether he is too high: white, or too low: red.
  for(const dir of SIDES)for(let i=0;i<4;i++){
    const x=dir>0?x1-134:x0+134,at=z+dir*(half+9+i*3.4)
    kit.box(x,.62,at,1.1,.5,1.5,0xd9822b,M.METAL)
    kit.box(x+dir*.57,.66,at,.04,.26,1.2,i<2?WHITE_LIGHT:RED_LIGHT,M.GLOW)
    shine(x+dir*.7,.72,at,i<2?WHITE_LIGHT:RED_LIGHT)
    for(const s of SIDES)kit.box(x,.3,at+s*.5,.1,.3,.1,0x4d5254,M.METAL)
  }
  // Rows of white bars lead to the threshold over the last metres of land.
  for(const dir of SIDES)for(const [d,n] of [[8,5],[15,3]])for(let i=-n;i<=n;i++)
    light((dir>0?x1:x0)+dir*d,z+i*1.9,WHITE_LIGHT,.22)
}

export function ground(kit,plan){
  const lay=layers(kit)
  runway(kit,lay)
  taxiways(kit,lay)
  apron(kit,lay,plan)
  yards(kit)
  lights(kit)
}
export {layers,SLABS,ASPHALT}
