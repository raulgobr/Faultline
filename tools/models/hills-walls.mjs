import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,face,prism,moulding,rod,field,soft,dice,range,sides,disc,ball} from './hills-tools.mjs'

// The skins of the timber houses: lap siding, boards with battens, shingles and
// a base of brick or stone. A wall stands in the frame of its panel, W wide with
// the outside at +z. The game stretches it to the width that it needs, so only
// what may be stretched is part of it. Corner boards belong to the side walls.
const T=.16,Z=T/2
export const WALL={w:6,side:7.4,t:T}
const LAP=.11,LIP=.016

// One storey of plaster behind, and the ends that show when a panel has come off.
function core(bag,w,h,own=F.OWN){
  return bag.put(own,box(0,h/2,0,w,h,T,'n')).put(F.CREAM,box(0,h/2,-Z-.01,w-.03,h-.03,.02,'f'),box(0,.09,-Z-.03,w-.03,.14,.02,'f'))
}
// Boards that overlap: each leans out at its foot and leaves a line of shade,
// drawn as a dark strip so that it shows on the side without sun as well.
function lap(bag,w,from,to,seed,inset=()=>w/2){
  const roll=dice(seed),n=Math.round((to-from)/LAP),step=(to-from)/n
  for(let i=0;i<n;i++){
    const y=from+i*step,a=inset(y+step*.5),z=Z+LIP
    if(a<.12)continue
    bag.put(F.WOOD_TINT,face([-a,y,z],[a,y,z],[a,y+step,Z+.003],[-a,y+step,Z+.003]),face([-a,y,Z],[a,y,Z],[a,y,z],[-a,y,z]))
    bag.put(F.GAP,face([-a,y+step-.012,Z+.0066],[a,y+step-.012,Z+.0066],[a,y+step,Z+.0055],[-a,y+step,Z+.0055]))
    // Where two boards meet end to end.
    const x=(roll()-.5)*a*1.7
    if(i%2)bag.put(F.GAP,face([x-.002,y+.004,z+.001],[x+.002,y+.004,z+.001],[x+.002,y+step,Z+.005],[x-.002,y+step,Z+.005]))
  }
}
function battens(bag,w,from,to,top=()=>to){
  const n=Math.round(w/.3)
  bag.put(F.WOOD_TINT,face([-w/2,from,Z+.004],[w/2,from,Z+.004],[w/2,Math.min(to,top(w/2)),Z+.004],[-w/2,Math.min(to,top(-w/2)),Z+.004]))
  for(let i=0;i<=n;i++){
    const x=-w/2+.03+i*(w-.06)/n,high=top(x)
    if(high-from<.08)continue
    bag.put(F.WOOD_TINT,box(x,(from+high)/2,Z+.014,.046,high-from,.026,'nb')).put(F.GAP,...sides.map(s=>box(x+s*.028,(from+high)/2,Z+.005,.01,high-from,.002,'nlrtb')))
  }
}
// Cedar shingles: every row has its own joints, and some hang a little lower.
function shakes(bag,w,from,to,seed,inset=()=>w/2){
  const roll=dice(seed),n=Math.round((to-from)/.175),step=(to-from)/n
  for(let i=0;i<n;i++){
    const y=from+i*step,a=inset(y+step*.5)
    if(a<.15)continue
    bag.put(F.WOOD_TINT,face([-a,y,Z],[a,y,Z],[a,y,Z+.02],[-a,y,Z+.02]))
    bag.put(F.GAP,face([-a,y+step-.013,Z+.0066],[a,y+step-.013,Z+.0066],[a,y+step,Z+.0055],[-a,y+step,Z+.0055]))
    for(let x=-a;x<a-.02;){
      const wide=Math.min(a-x,.17+roll()*.23),drop=roll()<.3?.014:0,out=Z+.017+roll()*.008,b=Math.min(a,x+wide)
      bag.put(F.WOOD_TINT,face([x+.003,y-drop,out],[b-.003,y-drop,out],[b-.003,y+step,Z+.003],[x+.003,y+step,Z+.003]))
      x+=wide
    }
  }
}
// ---- the foot of a wall ----
function brickBase(bag,w,high){
  bag.put(F.BRICK,box(0,high/2,Z+.012,w,high,.03,'nb'))
  bag.put(F.STONE,moulding([[Z,high+.05],[Z+.05,high+.035],[Z+.05,high],[Z+.02,high-.006]],-w/2,w/2))
  // Soldier course under the sill.
  for(let x=-w/2+.06;x<w/2;x+=.225)bag.put(F.BRICK,box(x,high-.075,Z+.03,.205,.11,.012,'nlrtb'))
}
function stoneBase(bag,w,high,seed){
  const roll=dice(seed),n=high>.5?3:2,step=high/n
  bag.put(F.STONE,box(0,high/2,Z+.004,w,high,.012,'nb'))
  for(let i=0;i<n;i++)for(let x=-w/2;x<w/2-.05;){
    const wide=Math.min(w/2-x,.36+roll()*.44),out=.024+roll()*.016,y=(i+.5)*step
    bag.put(F.STONE,field(x+wide/2,y,Z+.008,wide-.016,step-.016,out-.008,.012))
    x+=wide
  }
  bag.put(F.CONCRETE,moulding([[Z,high+.05],[Z+.05,high+.03],[Z+.05,high],[Z+.02,high-.004]],-w/2,w/2))
}
function plinth(bag,w,high){
  bag.put(F.CONCRETE,box(0,high/2,Z+.012,w,high,.026,'nb'))
  // A board that throws the rain off, and air for the crawl space.
  bag.put(F.WHITE,moulding([[Z,high+.10],[Z+.045,high+.075],[Z+.045,high+.05],[Z+.03,high+.05],[Z+.03,high-.02],[Z+.01,high-.02]],-w/2,w/2))
  for(const s of sides)bag.put(F.DARK_STEEL,box(s*w*.27,high*.48,Z+.03,.36,.13,.014,'n'))
    .put(F.GAP,...range(4,i=>box(s*w*.27,high*.48-.042+i*.028,Z+.038,.31,.011,.004,'nlrtb')))
}
const frieze=(bag,w,h)=>bag.put(F.WHITE,box(0,h-.11,Z+.02,w,.22,.04,'n'),moulding([[Z+.03,h-.17],[Z+.055,h-.19],[Z+.03,h-.235]],-w/2,w/2))
// An L of two boards around each corner of the house, on the side walls only.
function corners(bag,w,h,y0,high=h){
  for(const s of sides)bag.put(F.WHITE,box(s*(w/2+.03),(y0+high)/2,Z+.016,.2,high-y0,.045,'n'),
    box(s*(w/2+T+.018),(y0+high)/2,Z-.06,.045,high-y0,.19,'n'))
}

export const FORMS={
  cottage:{h:2.75,foot:.3,skin:'lap'},colonial:{h:5.3,foot:.42,skin:'lap',brick:true},ranch:{h:2.6,foot:.86,skin:'batten',brick:true},
  farmhouse:{h:5.2,foot:.4,skin:'batten',stone:true},bungalow:{h:2.7,foot:.62,skin:'shake',stone:true}
}
const seedOf=name=>[...name].reduce((n,c)=>n*31+c.charCodeAt(0)|0,7)

function wall(name,{h,foot,skin,brick,stone},side){
  const w=side?WALL.side:WALL.w,bag=core(new Bag(),w,h),seed=seedOf(name)+side,top=h-.2,up=foot+(brick||stone?.05:.1)
  if(skin==='lap')lap(bag,w,up,top,seed)
  else if(skin==='shake')shakes(bag,w,up,top,seed)
  else{
    battens(bag,w,up,top)
    // Two storeys of upright boards need a band between them.
    if(h>4)bag.put(F.WHITE,moulding([[Z,2.95],[Z+.05,2.925],[Z+.05,2.89],[Z+.034,2.885],[Z+.034,2.72],[Z,2.72]],-w/2,w/2))
  }
  if(brick)brickBase(bag,w,foot)
  else if(stone)stoneBase(bag,w,foot,seed)
  else plinth(bag,w,foot)
  frieze(bag,w,h)
  if(side)corners(bag,w,h,brick||stone?foot+.05:.02)
  return bag
}
// The same wall from the other side of the street.
function plainWall({h,foot,skin,brick,stone},side){
  const w=side?WALL.side:WALL.w,bag=new Bag().put(F.OWN,box(0,h/2,0,w,h,T,'n')).put(F.CREAM,box(0,h/2,-Z-.01,w-.03,h-.03,.02,'flrtb'))
  bag.put(brick?F.BRICK:stone?F.STONE:F.CONCRETE,box(0,foot/2,Z+.016,w,foot,.034,'nb')).put(F.WHITE,box(0,h-.11,Z+.018,w,.22,.036,'nt'))
  if(!brick&&!stone)bag.put(F.WHITE,box(0,foot+.03,Z+.02,w,.09,.04,'n'))
  // Battens show across the street, boards that overlap are a pattern by then.
  if(skin==='batten')bag.put(F.OWN,...range(14,i=>box(-w/2+(i+.5)*w/14,(foot+h-.2)/2,Z+.015,.06,h-.2-foot,.03,'nbt'))).put(F.GAP,...range(14,i=>box(-w/2+(i+.5)*w/14+.036,(foot+h-.2)/2,Z+.003,.012,h-.2-foot,.002,'nlrtb')))
  if(side)for(const s of sides)bag.put(F.WHITE,box(s*(w/2+.03),h/2,Z+.016,.2,h,.045,'nbt'),box(s*(w/2+T+.018),h/2,Z-.06,.045,h,.19,'nbt'))
  return bag
}

// ---- the triangle under the roof ----
// `WIDE` by `RISE` metres; those of the houses differ by a quarter at most.
export const GABLE={w:7.6,h:2.5}
const slant=y=>Math.max(0,GABLE.w/2*(1-y/GABLE.h))
function gable(skin){
  const {w,h}=GABLE,bag=new Bag().put(F.WOOD_TINT,prism([[-w/2,0],[w/2,0],[0,h]],-Z,Z,'s'))
  if(skin==='lap')lap(bag,w,0,h,91,y=>slant(y)-.02)
  else if(skin==='shake')shakes(bag,w,0,h,92,y=>slant(y)-.02)
  else battensUnder(bag,w,h)
  const long=Math.hypot(w/2,h),n=[h/long,w/2/long]
  // Boards along both slopes, just under the roof.
  for(const s of sides){
    const a=[s*w/2,0],b=[0,h],d=.17
    bag.put(F.WHITE,prism([a,b,[b[0]-s*n[0]*0,b[1]-d/n[1]],[a[0]-s*d/n[0],a[1]]],Z,Z+.035,'n'))
  }
  if(skin==='lap')vent(bag,h*.42)
  return bag
}
function battensUnder(bag,w,h){
  const n=Math.round(w/.3)
  for(let i=1;i<n;i++){
    const x=-w/2+i*w/n,high=h*(1-Math.abs(x)/(w/2))-.05
    if(high>.1)bag.put(F.WOOD_TINT,box(x,high/2,Z+.013,.046,high,.026,'nb'))
  }
}
// A round window of slats that lets the loft breathe.
function vent(bag,y){
  const r=.34,ring=range(8,i=>[Math.sin((i+.5)*Math.PI/4)*r,y+Math.cos((i+.5)*Math.PI/4)*r]).reverse()
  bag.put(F.WHITE,prism(ring.map(([x,v])=>[x*1.25,y+(v-y)*1.25]),Z,Z+.05,'n')).put(F.GAP,prism(ring,Z,Z+.052,'n'))
  for(let i=0;i<8;i++){
    const v=y-.27+i*.077,a=Math.sqrt(Math.max(0,r*r-(v-y)**2))*.95
    bag.put(F.WHITE,face([-a,v-.025,Z+.072],[a,v-.025,Z+.072],[a,v+.03,Z+.053],[-a,v+.03,Z+.053]))
  }
}
const plainGable=()=>new Bag().put(F.OWN,prism([[-GABLE.w/2,0],[GABLE.w/2,0],[0,GABLE.h]],-Z,Z,'b'))
  .put(F.WHITE,...sides.map(s=>prism([[s*GABLE.w/2,0],[0,GABLE.h],[0,GABLE.h-.21],[s*(GABLE.w/2-.55),0]],Z,Z+.03,'ns')))

// The cheeks and the front of a window in the roof: shingles all over.
const DORMER={w:2.2,h:1.5}
function dormer(){
  const {w,h}=DORMER,bag=core(new Bag(),w,h)
  shakes(bag,w,0,h,55)
  return bag.put(F.WHITE,...sides.map(s=>box(s*(w/2-.05),h/2,Z+.018,.1,h,.045,'n')))
}

export function* walls(){
  const small={p:[0,DORMER.h/2,0],s:[DORMER.w,DORMER.h,T]}
  yield {name:'hillDormer',box:small,parts:[[F.OWN,box(0,DORMER.h/2,0,DORMER.w,DORMER.h,T)]],shade:false}
  yield {name:'hillDormer+',box:small,parts:dormer().parts,shade:{reach:.1,strength:.25}}
  for(const [name,look] of Object.entries(FORMS))for(const side of [0,1]){
    const shape='hill'+name[0].toUpperCase()+name.slice(1)+(side?'Side':'Wall'),frame={p:[0,look.h/2,0],s:[side?WALL.side:WALL.w,look.h,T]}
    yield {name:shape,box:frame,parts:plainWall(look,side).parts,shade:false}
    yield {name:shape+'+',box:frame,parts:wall(name,look,side).parts,shade:{reach:.1,strength:.25}}
  }
  const frame={p:[0,GABLE.h/2,0],s:[GABLE.w,GABLE.h,T]}
  for(const skin of ['lap','batten','shake']){
    const shape='hillGable'+skin[0].toUpperCase()+skin.slice(1)
    yield {name:shape,box:frame,parts:plainGable().parts,shade:false}
    yield {name:shape+'+',box:frame,parts:gable(skin).parts,shade:{reach:.1,strength:.25}}
  }
}
export {box,rod,soft,disc,ball}
