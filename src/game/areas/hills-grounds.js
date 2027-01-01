import {vec,rot,part,link,ID,TAU,MAT as M} from '../common.js'
import {bench,basket} from '../northbank-parks.js'
import {STONE,WHITE,PINE,IRON,QUARTER,fine,box,turned,gable} from './hills-carpentry.js'
import {FLOOR} from './hills-plots.js'

// Everything of Fernhill that lies outdoors: the churchyard, the playground,
// the sports field, the camp in the wood, the fields and the lookout at the
// shore. What stands is a prop that a car knocks over; the rest is painted
// on the lawn.
const GRANITE=[0x9a9b98,0x7d8083,0xb3aea2,0x6a6d70],DIRT=0x6b5238,SAND=0xd3bd8c,TUBE=0xc23a2c

export const surface=(kit,x,z,w,d,color,mat=M.GRASS,top=.256,high=.03)=>kit.box(x,top-high/2,z,w,high,d,color,mat)
const put=(kit,kind,x,z,size,parts,mass,{turn=0,detail=null,hulls=null}={})=>{
  const o=kit.prop(kind,x,z,size,parts,rot(0,turn),detail)
  o.mass=mass
  if(hulls)o.hulls=hulls.map(h=>({...h,p:h.p.clone().setY(h.p.y-size.y/2)}))
  return o
}
export const seat=(kit,x,z,turn)=>bench((kind,px,pz,size,parts,q,detail)=>kit.prop(kind,px,pz,size,parts,q,detail),x,z,rot(0,turn))

// ---- churchyard ----
function gravestone(kit,x,z,k){
  const color=GRANITE[k%4],h=.62+(k*37%5)*.09,parts=[part(0,.08,0,.86,.16,.36,color,M.CONCRETE)]
  if(k%5===3)parts.push(part(0,.75,0,.17,1.25,.13,color,M.CONCRETE),part(0,1.0,0,.68,.17,.13,color,M.CONCRETE))
  else parts.push(part(0,h/2+.1,0,.66,h,.15,color,M.CONCRETE),...k%2?[part(0,h+.1,0,.66,.15,.66,color,M.CONCRETE,rot(TAU/4),'drum')]:[])
  put(kit,'gravestone',x,z,vec(.8,k%5===3?1.38:h+.3,.34),parts,.24,{detail:k%3===0?[
    part(-.2,.1,.32,.16,.2,.16,0x7a4a35,M.PLAIN,ID,'drum'),part(-.2,.27,.32,.24,.2,.24,[0xc94a4a,0xe2c04a,0xd9d4e6][k%3],M.PLAIN,ID,'ball')]:null})
}
export function churchyard(kit,x0,x1,z0,z1){
  const middle=(z0+z1)/2
  surface(kit,(x0+x1)/2,middle,x1-x0,1.8,0xbba88a,M.CONCRETE,.262)
  let k=0
  for(let row=0;row<4;row++)for(let i=0;i<7;i++){
    const x=x0+3+i*(x1-x0-6)/6,z=row<2?z0+3.5+row*5.4:z1-1.6-(row-2)*5.4
    k++
    // Old rows have gaps.
    if((i*5+row*3)%7===2||(i+row*2)%5===4)continue
    gravestone(kit,x+Math.sin(k*2.1)*.4,z,k)
    surface(kit,x+Math.sin(k*2.1)*.4,z+1.25,.95,1.9,0x5f7440,M.GRASS,.262)
  }
  seat(kit,x0+9,middle-1.6,0)
  seat(kit,x1-12,middle+1.6,TAU/2)
}

// ---- playground ----
export function playground(kit,x,z){
  surface(kit,x,z,27,18,SAND,M.PLAIN,.262)
  for(const s of [-1,1]){
    kit.box(x,.29,z+s*9.1,27.4,.12,.2,PINE,M.WOOD)
    kit.box(x+s*13.6,.29,z,.2,.12,18.4,PINE,M.WOOD)
  }
  // A tower with a roof, a ladder and a slide.
  const deck=1.55,parts=[part(0,deck,0,1.5,.1,1.5,PINE,M.WOOD),part(0,3.35,0,2.1,.8,2.1,0x2f6fa8,M.PLAIN,ID,'spire')],detail=[]
  for(const a of [-1,1])for(const b of [-1,1])parts.push(part(a*.68,1.5,b*.68,.11,3,.11,TUBE,M.METAL))
  for(const s of [-1,1])parts.push(part(s*.68,deck+.45,0,.05,.75,1.3,0xe2b33a))
  for(let i=0;i<5;i++)detail.push(part(0,.25+i*.29,-.82,.9,.05,.08,TUBE,M.METAL))
  parts.push(link(vec(0,deck+.02,.75),vec(0,.42,2.9),.62,0xe2b33a,M.METAL,'box'),part(0,.4,3.2,.62,.06,.7,0xe2b33a,M.METAL))
  parts[parts.length-2].s.z=.06
  for(const s of [-1,1])parts.push(link(vec(s*.32,deck+.14,.75),vec(s*.32,.54,2.9),.07,TUBE,M.METAL))
  put(kit,'slide',x-7,z-2,vec(1.7,3.7,1.7),parts,.32,{detail,hulls:[box(0,1.55,0,1.5,.14,1.5),box(-.68,1.5,0,.12,3,1.5),box(.68,1.5,0,.12,3,1.5),box(0,3.3,0,1.6,.5,1.6),box(0,.8,1.9,.7,1,2.2)]})
  // Climbing dome of tubes.
  const dome=[],at=(ring,i)=>{const r=[2.1,1.75,1.0][ring],y=[0,1.05,1.75][ring],a=(i+ring*.5)*TAU/8;return vec(Math.sin(a)*r,y,Math.cos(a)*r)}
  for(let i=0;i<8;i++){
    dome.push(link(at(0,i),at(1,i),.05,0x2f8f6a,M.METAL),link(at(0,i+1),at(1,i),.05,0x2f8f6a,M.METAL),link(at(1,i),at(1,i+1),.05,0xe2b33a,M.METAL),
      link(at(1,i),at(2,i),.05,0x2f8f6a,M.METAL),link(at(1,i+1),at(2,i),.05,0x2f8f6a,M.METAL),link(at(2,i),at(2,i+1),.05,0xe2b33a,M.METAL))
  }
  put(kit,'climber',x+2,z-4.6,vec(3.6,1.8,3.6),dome,.09,{hulls:[box(0,.5,0,3.7,1,1.6),box(0,.5,0,1.6,1,3.7),box(0,1.4,0,2,.8,2)]})
  // A seesaw and a roundabout.
  put(kit,'seesaw',x+1.5,z+4.6,vec(3.4,.9,.4),[part(0,.3,0,.5,.6,.34,IRON,M.METAL,rot(0,0,TAU/8)),part(0,.62,0,3.5,.08,.3,TUBE,M.WOOD,rot(0,0,.14)),
    part(-1.45,.62,0,.05,.4,.34,IRON,M.METAL),part(1.45,1.02,0,.05,.4,.34,IRON,M.METAL)],.05)
  const spin=[part(0,.34,0,2.3,.1,2.3,0x2f6fa8,M.METAL,ID,'drum'),part(0,.2,0,.4,.3,.4,IRON,M.METAL,ID,'drum')]
  for(let i=0;i<4;i++){const a=i*TAU/4;spin.push(link(vec(Math.sin(a)*1.05,.38,Math.cos(a)*1.05),vec(Math.sin(a)*1.05,1.05,Math.cos(a)*1.05),.05,WHITE,M.METAL),link(vec(Math.sin(a)*1.05,1.05,Math.cos(a)*1.05),vec(0,1.05,0),.05,WHITE,M.METAL))}
  put(kit,'roundabout',x+8.6,z+3.4,vec(2.2,1.1,2.2),spin,.16)
}
// Half a court: a painted floor with one basket at its north end.
export function court(kit,x,z,w=15,d=14,face=0){
  surface(kit,x,z,w,d,0x3f6f63,M.CONCRETE,.266,.04)
  const line=(dx,dz,a,b)=>kit.box(x+dx,.272,z+dz,a,.014,b,0xe6e2d4,M.MARK),s=face?1:-1
  for(const k of [-1,1])line(k*(w/2-.5),0,.09,d-1)
  line(0,s*(d/2-.5),w-1,.09)
  line(0,-s*(d/2-.5),w-1,.09)
  for(const k of [-1,1])line(k*1.8,s*(d/2-3.2),.09,5.4)
  line(0,s*(d/2-5.9),3.6,.09)
  basket((kind,px,pz,size,parts,q,detail)=>kit.prop(kind,px,pz,size,parts,q,detail),x,z+s*(d/2-.4),rot(0,face?TAU/2:0))
}

// ---- sports field ----
export function field(kit,x,z,w=100,d=58){
  // The mower leaves stripes.
  const n=10
  for(let i=0;i<n;i++)surface(kit,x+(i-(n-1)/2)*w/n,z,w/n,d,i%2?0x64843f:0x587838,M.GRASS,.258)
  const line=(dx,dz,a,b)=>kit.box(x+dx,.266,z+dz,a,.014,b,0xe8e5da,M.MARK),W=w-6,D=d-6
  for(const s of [-1,1]){
    line(0,s*D/2,W,.12)
    line(s*W/2,0,.12,D)
    line(s*(W/2-15),0,.12,34)
    for(const t of [-1,1])line(s*(W/2-7.5),t*17,15,.12)
    goal(kit,x+s*(W/2+.6),z,s>0?TAU/4:-TAU/4)
  }
  line(0,0,.12,D)
  for(let i=0;i<20;i++){
    const a=(i+.5)*TAU/20
    kit.fixed(part(x+Math.sin(a)*8.6,.266,z+Math.cos(a)*8.6,2.8,.014,.12,0xe8e5da,M.MARK,rot(0,a)))
  }
}
// The track around it: two straights and two bends of red cinder.
export function running(kit,x,z,w,d){
  const lane=5.4,r=d/2-lane/2,half=(w-d)/2,red=0xa4573c
  for(const s of [-1,1])surface(kit,x,z+s*r,half*2,lane,red,M.CONCRETE,.254)
  const n=14,long=2*r*Math.tan(Math.PI/n/2)*1.06+.6
  for(const s of [-1,1])for(let i=0;i<n;i++){
    const a=(i+.5)*Math.PI/n,out=vec(Math.sin(a)*s,0,Math.cos(a))
    kit.fixed(part(x+s*half+out.x*r,.2385,z+out.z*r,long,.028,lane,red,M.CONCRETE,rot(0,Math.atan2(out.x,out.z))))
  }
  for(const s of [-1,1])for(const k of [-1,1])kit.box(x,.262,z+s*r+k*lane/6,half*2,.012,.07,0xe8e5da,M.MARK)
}
function goal(kit,x,z,turn){
  const parts=[link(vec(-3.6,2.4,0),vec(3.6,2.4,0),.12,WHITE,M.METAL)],detail=[]
  for(const s of [-1,1])parts.push(link(vec(s*3.6,0,0),vec(s*3.6,2.45,0),.12,WHITE,M.METAL),link(vec(s*3.6,2.4,0),vec(s*3.6,0,1.7),.06,WHITE,M.METAL),link(vec(s*3.6,.05,0),vec(s*3.6,.05,1.7),.06,WHITE,M.METAL))
  parts.push(link(vec(-3.6,.05,1.7),vec(3.6,.05,1.7),.06,WHITE,M.METAL))
  for(let i=1;i<16;i++)detail.push(link(vec(-3.6+i*.45,2.38,.02),vec(-3.6+i*.45,.06,1.68),.014,0xd8d8d2))
  for(let i=1;i<6;i++)detail.push(link(vec(-3.6,2.4-i*.39,.01+i*.28),vec(3.6,2.4-i*.39,.01+i*.28),.014,0xd8d8d2))
  put(kit,'goal',x,z,vec(7.3,2.5,1.8),parts,.09,{turn,detail,hulls:[box(-3.6,1.2,0,.14,2.4,.14),box(3.6,1.2,0,.14,2.4,.14),box(0,2.4,0,7.2,.14,.14),box(0,.06,1.7,7.2,.12,.12)]})
}

// ---- the camp in the wood ----
export function tent(kit,x,z,turn,color){
  put(kit,'tent',x,z,vec(2.4,1.5,3.0),[part(0,.76,0,2.5,1.5,3.1,color,M.PLAIN,ID,'gable'),part(0,.6,1.56,1.0,1.18,.03,0x2b3230,M.PLAIN,ID,'gable'),part(0,.03,0,2.5,.05,3.2,0x4d5a50)],.018,{turn})
}
export function fireplace(kit,x,z){
  const parts=[part(0,.05,0,1.3,.1,1.3,0x3a3836,M.PLAIN,ID,'drum')]
  for(let i=0;i<8;i++){const a=i*TAU/8;parts.push(part(Math.sin(a)*.62,.12,Math.cos(a)*.62,.34,.26,.28,GRANITE[i%4],M.WALL,rot(0,a),'rock'))}
  for(let i=0;i<3;i++)parts.push(part(0,.22,0,.13,.13,.95,0x4a3626,M.BARK,rot(.25,i*2.1)))
  put(kit,'fireplace',x,z,vec(1.4,.34,1.4),parts,.12)
  for(let i=0;i<3;i++){const a=.6+i*2.1;put(kit,'log',x+Math.sin(a)*2.3,z+Math.cos(a)*2.3,vec(2,.42,.42),[part(0,.21,0,.42,2,.42,0x6a543c,M.BARK,rot(0,0,TAU/4),'drum')],.14,{turn:a})}
}
export function caravan(kit,x,z,turn){
  const parts=[part(0,1.35,0,4.9,1.75,2.05,0xe9e6dc,M.METAL),part(0,2.27,0,4.4,.14,1.9,0xe9e6dc,M.METAL),part(0,1.0,0,4.93,.24,2.08,0xd9803a,M.METAL),part(2.9,.55,0,1.3,.1,.16,IRON,M.METAL),
    part(-1.2,1.65,1.03,1.1,.62,.05,0x56707a,M.GLASS),part(.4,1.65,1.03,1.1,.62,.05,0x56707a,M.GLASS),part(1.65,1.38,1.03,.62,1.6,.05,0xd8d3c4)]
  for(const s of [-1,1])parts.push(part(-.2,.36,s*.95,.72,.22,.72,0x23282a,M.TIRE,rot(TAU/4),'drum'))
  put(kit,'caravan',x,z,vec(4.9,2.35,2.1),parts,.75,{turn})
}

// ---- fields ----
export function crops(kit,x,z,w,d,color,step=1.7){
  surface(kit,x,z,w,d,DIRT,M.BARK,.252)
  for(let u=-w/2+step/2;u<w/2;u+=step)kit.box(x+u,.34,z,step*.64,.26,d-1,color,M.GRASS)
}
export function bale(kit,x,z,turn){
  put(kit,'bale',x,z,vec(1.35,1.4,1.4),[part(0,.7,0,1.4,1.3,1.4,0xc9aa5b,M.WOOD,rot(0,0,TAU/4),'drum'),part(.62,.7,0,.9,.1,.9,0xb3934a,M.WOOD,rot(0,0,TAU/4),'drum')],.3,{turn})
}

// ---- at the shore ----
// The sign that greets whoever comes over the dam.
export function townSign(kit,x,z){
  const parts=[part(0,.45,0,6.6,.9,.7,0x8d5b48,M.BRICK),part(0,.95,0,6.8,.12,.86,STONE,M.CONCRETE),part(0,2.0,0,5.6,1.9,.14,0x2f5a48,M.WOOD),part(0,3.0,0,5.9,.14,.26,WHITE),
    kit.sign('WELCOME TO',0,2.55,.08,2.6,.42),kit.sign('FERNHILL',0,1.8,.08,4.7,1.0),kit.sign('FERNHILL',0,1.9,-.08,4.7,1.0,0xede6d7,QUARTER[2])]
  for(const s of [-1,1])parts.push(part(s*2.95,1.6,0,.26,3.2,.26,WHITE),part(s*2.95,3.3,0,.34,.3,.34,WHITE,M.PLAIN,ID,'ball'))
  put(kit,'townsign',x,z,vec(6.8,3.3,.8),parts,1.4,{hulls:[box(0,.48,0,6.6,.96,.7),box(0,2.1,0,6,2,.24)]})
}
export {FLOOR,fine,turned,gable}
