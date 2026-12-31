import {vec,part,rot,link,ID,TAU,MAT as M} from '../common.js'
import {HUB} from './pier-wheel.js'
import {CORAL,SUN,TEAL,SKY,ROSE,MINT,CREAM,WHITE,STEEL,BULB,cosmetic,hull,garland,hut,bench,bin,flagpole,parkCars} from './pier-kit.js'
import {stall} from './pier-stalls.js'
import {foodCourt} from './pier-attractions.js'
import {lawn} from './pier-park.js'

// The square under the big wheel: its two A frames, the wooden deck where the
// gondolas are boarded, stalls and strings of bulbs in a ring around it. The
// wheel stands in the line of the avenue to the north, along which it rolls.
const COURSE=564
export const SPOT={x:560,z:382}
const TIMBER=0x9c7449,CONCRETE=0xb5afa2

// A leg of two tubes with rungs, from its foot on the square to the bearing.
function leg(sx,sz){
  const foot=vec(sx*7.7,.5,sz*11.6),head=vec(sx*4.85,HUB-.4,sz*.7),parts=[part(foot.x,.32,foot.z,2.8,.64,2.8,CONCRETE,M.CONCRETE)]
  const rail=(o,t)=>foot.clone().lerp(head,t).add(vec(0,0,o*(.95-.6*t))),n=9
  for(const o of [-1,1])parts.push(link(rail(o,0),rail(o,1),.46,WHITE,M.METAL,'drum'))
  for(let i=0;i<n;i++)parts.push(link(rail(i%2?1:-1,(i+.1)/n),rail(i%2?-1:1,(i+1)/n),.17,CREAM,M.METAL))
  for(let i=1;i<12;i++){const p=rail(0,i/12);parts.push(cosmetic(part(p.x+sx*.36,p.y,p.z,.2,.2,.2,BULB,M.GLOW,ID,'ball')))}
  const spine=link(foot,head,1)
  return {id:'leg'+(sx<0?'A':'B')+(sz<0?1:2),parts,mass:11,on:[],hulls:[{p:spine.p,s:vec(.95,spine.s.y,1.5),q:spine.q},hull(foot.x,.32,foot.z,2.8,.64,2.8)]}
}
function bearing(sx){
  const id=sx<0?'A':'B',x=sx*4.95,parts=[part(x,HUB,0,1.7,2.3,2.9,CORAL,M.METAL),part(x,HUB+1.3,0,1.9,.3,3.1,WHITE,M.METAL),
    part(x+sx*.9,HUB,0,2.9,.3,2.9,SUN,M.METAL,rot(0,0,Math.PI/2),'barrel'),part(x+sx*1.05,HUB,0,1.5,.3,1.5,WHITE,M.METAL,rot(0,0,Math.PI/2),'barrel')]
  for(let i=0;i<10;i++){const a=i/10*TAU;parts.push(cosmetic(part(x+sx*1.08,HUB+Math.cos(a)*1.17,Math.sin(a)*1.17,.2,.2,.2,BULB,M.GLOW,ID,'ball')))}
  return {id:'head'+id,parts,mass:5,on:['leg'+id+1,'leg'+id+2],needs:2,hulls:[hull(x,HUB,0,1.8,2.7,3)]}
}
// A strut that keeps the feet of a frame together. Without it nothing falls.
function tie(sx){
  const id=sx<0?'A':'B',y=9.6,x=sx*(7.7-2.85*(y-.5)/(HUB-.9)),z=11.6-10.9*(y-.5)/(HUB-.9),parts=[]
  for(const o of [-.34,.34])parts.push(link(vec(x,y+o,-z),vec(x,y+o,z),.2,CREAM,M.METAL))
  for(let i=0;i<8;i++){const a=-z+i*z/4,b=a+z/4;parts.push(link(vec(x,y+(i%2?.34:-.34),a),vec(x,y+(i%2?-.34:.34),b),.12,CREAM,M.METAL))}
  return {id:'tie'+id,parts,mass:.7,on:['leg'+id+1,'leg'+id+2],needs:2,hulls:[hull(x,y,0,.3,.9,z*2)]}
}
export function wheelFrame(kit){
  return kit.structure({name:'Wheel frames',category:'structure',x:SPOT.x,z:SPOT.z,yaw:0,
    members:[leg(-1,-1),leg(-1,1),leg(1,-1),leg(1,1),tie(-1),tie(1),bearing(-1),bearing(1)]})
}

// The boarding deck with its ramp down to the north, in five loose pieces.
function deck(kit){
  const {x,z}=SPOT,h=2.1,w=8.6
  for(let i=-1;i<=1;i++){
    const parts=[part(0,h-.07,0,w,.14,4.6,TIMBER,M.WOOD)],d=4.6
    for(const s of [-1,1]){
      parts.push(part(s*(w/2-.06),h*.5,0,.1,h,d,CREAM,M.WOOD),part(s*(w/2-.1),h+.95,0,.09,.09,d,WHITE,M.METAL),part(s*(w/2-.1),h+.5,0,.06,.06,d,WHITE,M.METAL))
      for(const t of [-1,1])parts.push(part(s*(w/2-.1),h+.48,t*(d/2-.2),.09,.96,.09,WHITE,M.METAL))
      for(let k=0;k<5;k++)parts.push(part(s*(w/2),h*.5,(k-2)*.94,.03,h*.86,.42,[CORAL,SUN][k%2],M.WOOD))
    }
    const o=kit.prop('deck',x,z+i*4.65,vec(w,h+1,d),parts)
    o.mass=2.6
    o.hulls=[part(0,-.5,0,w,h,d,0),...[-1,1].map(s=>part(s*(w/2-.1),h*.5,0,.1,1,d,0))]
  }
  // The ramp to the north and the stairs to the south.
  const long=12,pitch=Math.atan2(h,long),slope=Math.hypot(h,long),ramp=[part(0,h/2-.07,0,w*.8,.14,slope,TIMBER,M.WOOD,rot(-pitch))]
  for(const s of [-1,1])ramp.push(part(s*w*.4,h/2+.86,0,.09,.09,slope,WHITE,M.METAL,rot(-pitch)),
    ...[-1,0,1].map(t=>part(s*w*.4,h/2+t*h*.45+.4,t*long*.45,.09,.95,.09,WHITE,M.METAL)))
  const r=kit.prop('deck',x,z-6.98-long/2,vec(w*.8,h,long),ramp)
  r.mass=2.4
  r.hulls=[part(0,-.12,0,w*.8,.2,slope,0,0,rot(-pitch))]
  const steps=[]
  for(let i=0;i<7;i++)steps.push(part(0,h*(i+.5)/7-.05,1.75-i*.5,4.6,.12,.54,TIMBER,M.WOOD),part(0,h*(i+.5)/14,1.52-i*.5,4.6,h*(i+.5)/7,.06,CREAM,M.WOOD))
  const st=kit.prop('deck',x,z+6.98+2,vec(4.6,h,4),steps)
  st.mass=1.1
  st.hulls=[part(0,-.15,0,4.6,.2,4.4,0,0,rot(Math.atan2(h,3.9)))]
  // Cog, motor and the hut of whoever runs it.
  const motor=kit.prop('motor',x+3.1,z,vec(1.2,1.5,2),[part(0,.75,0,1.1,1.5,1.9,TEAL,M.METAL),part(-.7,1.3,0,1.3,.3,1.3,STEEL,M.METAL,rot(0,0,Math.PI/2),'drum')],ID,null,.22+h)
  motor.mass=1.3
}

// Warm concrete with rings and rays of paint around the wheel, lawns to the south
// and a painted way to the gate of the stadium.
function paving(kit){
  const {x,z}=SPOT,paint=(px,pz,w,d,color,q=ID)=>kit.box(px,.268,pz,w,.014,d,color,M.MARK,q)
  kit.box(561,.245,392,90,.03,89,0xcdb99c,M.CONCRETE)
  kit.box(610,.24,420,8,.03,17,0xcdb99c,M.CONCRETE)
  for(const [r,w,color,n] of [[22.7,1,0xc0634f,72],[21.4,.4,SUN,64],[16.5,.7,TEAL,56]])
    for(let i=0;i<n;i++){const a=i/n*TAU;paint(x+Math.sin(a)*r,z+Math.cos(a)*r,TAU*(r+w/2)/n+.04,w,color,rot(0,a))}
  for(let i=0;i<24;i++){const a=(i+.5)/24*TAU;paint(x+Math.sin(a)*19,z+Math.cos(a)*19,.8,3.3,i%2?SUN:WHITE,rot(0,a))}
  for(const s of [-1,1])paint(598,420+s*6,30,.35,SUN)
  for(let i=0;i<5;i++)for(const s of [-1,1])paint(588+i*5,420+s*.7,2,.4,TEAL,rot(0,s*.75))
  for(const [px,w] of [[534,30],[582,36]]){
    lawn(kit,px,431.5,w,8)
    for(const s of [-1,1])kit.tree(px+s*w*.32,431.5,.8+.3*kit.rng())
  }
  for(const pz of [348,410])kit.tree(521,pz,.85)
}

export function plaza(kit){
  const {x,z}=SPOT
  paving(kit)
  deck(kit)
  hut(kit,x+8.6,z+14.8,-2.4,CORAL,{text:'TICKETS',w:2.4})
  // The ring of stalls leaves the way to the north open.
  const goods=[['HOT CORN',SUN],['LEMON ICE',MINT],['CANDY CLOUD',ROSE],['TIN CAN ALLEY',CORAL],['FRIED DOUGH',TEAL],['RING TOSS',SKY]]
  goods.forEach(([text,color],i)=>{
    const a=(i<3?1:-1)*(1.25+(i%3)*.52),r=27.5,px=x+Math.sin(a)*r,pz=z-Math.cos(a)*r
    stall(kit,px,pz,Math.atan2(x-px,z-pz),text,color)
  })
  const posts=Array.from({length:9},(_,i)=>{const a=.62+i*(TAU-1.24)/8;return [x+Math.sin(a)*21.2,z-Math.cos(a)*21.2]})
  for(let i=1;i<posts.length;i++)garland(kit,...posts[i-1],...posts[i],{h:5.4,flags:i%3===2,colors:[CORAL,SUN]})
  for(const [i,a] of [.5,2,2.75,3.5,5,5.75].entries())bench(kit,x+Math.sin(a)*18.8,z-Math.cos(a)*18.8,-a+Math.PI*2,[TEAL,CORAL][i%2])
  for(const a of [1.6,4.7])bin(kit,x+Math.sin(a)*20.4,z-Math.cos(a)*20.4,SUN)
  foodCourt(kit,600.5,376)
  for(const s of [-1,1])for(let i=0;i<2;i++)flagpole(kit,x+s*(12+i*5),z-30,[SUN,CORAL,TEAL,SKY][i+(s>0?2:0)],{h:10})
  kit.place('Brightwater Wheel',x,z+16,'crowd')
  // The street that it takes, a little to the right of its middle: so one rim runs along
  // the lane and the other one along the cars at the kerb.
  parkCars(kit,[205,222,251,287,318].map(z=>[COURSE+1.5,0,z,0]))
  return {x,z,frame:wheelFrame(kit),ramp:22,course:COURSE}
}
