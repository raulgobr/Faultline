import {ID,MAT as M,clamp,part,rot,vec} from './common.js'
import {FAR} from './far-shore.js'

// The harbour ferry. It sails either way, so both of its ends are one model
// turned about. The houses consist of bays: a blast takes out whole bays, and
// what is left keeps its windows, doors and rails. Every shape is baked, see
// tools/models/ferry.mjs. Bow along +X, water line at y 0.
const LONG=21.05,WHITE=0xe4e0d4,ABOUT=rot(0,Math.PI)
export const FERRY_BAY=31/6           // length of a bay beside the car deck
// Where both the hull and its ends begin, and the bays from bow to stern.
const END=7.2,DECK=['ferryDeckF','ferryDeckW','ferryDeckD','ferryDeckV','ferryDeckW','ferryDeckE']
const SALOON=['ferrySaloonF','ferrySaloonD','ferrySaloonW','ferrySaloonE']

// Half of the beam, x metres from the middle and y over the water: fine at the
// water line, full at the deck that overhangs both ends.
export function ferryBeam(x,y){
  const t=clamp((y+.4)/2.7,0,1),k=1-.36*t**1.5
  return (5.22+.18*t)*Math.max(0,1-Math.abs(x/LONG)**(2/(.35+.65*k)))**(k*.5)
}
// Bring a point beside the hull to its plating and find the normal there. The
// white strake at the deck stands out by the width of a hand.
export function ferryPlate(at,normal){
  const side=Math.sign(at.z)||1,h=.05,x=at.x=clamp(at.x,-20.6,20.6),y=clamp(at.y,-.7,2.6)
  at.z=side*(ferryBeam(x,y)+(y>2.3?.12:0))
  return normal.set((ferryBeam(x-h,y)-ferryBeam(x+h,y))/(2*h),(ferryBeam(x,y-h)-ferryBeam(x,y+h))/(2*h),side).normalize()
}

// `name` picks one of three name boards.
export function ferryParts(hull,name){
  const out=[]
  const add=(shape,x,y,z,w,h,d,color=WHITE,turned=false,style=FAR.CABIN)=>{
    const a=part(x,y,z,w,h,d,color,M.FAR,turned?ABOUT:ID,shape,style+.5)
    a.solid=Math.min(w,h,d)>.9
    out.push(a)
    return a
  }
  // The waist stands in for the whole hull: as big as that, and as solid.
  Object.assign(add('ferryWaist',0,.9,0,42,3.4,10.4,hull,false,FAR.BLANK),{hull:true,oval:true})
  for(const turned of [false,true])Object.assign(add('ferryEnd',turned?-14.2:14.2,.9,0,14,3.4,10.4,hull,turned,FAR.BLANK),{hull:true,solid:false})
  for(const turned of [false,true]){
    const s=turned?-1:1
    for(const [i,shape] of DECK.entries())add(shape,s*(i-2.5)*FERRY_BAY,4,s*2.3,FERRY_BAY,2.8,4.6,WHITE,turned)
    for(const [i,shape] of SALOON.entries())add(shape,s*(i-1.5)*6,6.8,s*1.9,6,2.5,3.8,WHITE,turned)
    add('ferryBridge',s*9.5,9.35,0,3.6,2.3,4.6,WHITE,turned)
    add('ferryRaft',s*4,8.7,3.2,3.4,.8,1.1,WHITE,turned,FAR.BLANK)
    add('ferryName'+name,0,8.75,s*4.12,6.4,.5,.1,hull,turned,FAR.BLANK)
  }
  add('ferryBoat',0,8.9,-3.25,4.6,.8,1.5,WHITE,false,FAR.BLANK)
  add('ferryFunnel',0,10,0,2.4,3.6,2,hull,false,FAR.BLANK)
  add('ferryMast',9.5,12.6,0,.14,4.4,.14,WHITE,false,FAR.BLANK)
  return out
}

// What is left on one side of a break at x. The waist is cut off blunt, every other
// part stays whole with the half that has its middle, and an end now has to float.
export function ferryHalf(a,x,side){
  if(!a.oval)return (a.p.x-x)*side>0?[a.shape==='ferryEnd'?{...a,solid:true}:a]:[]
  const lo=side>0?x:-END,hi=side>0?END:x
  return [{...a,oval:false,shape:'box',p:a.p.clone().setX((lo+hi)*.5),s:a.s.clone().set(hi-lo,a.s.y,a.s.z*.97)}]
}
// Boxes that stop shots at an end that has broken off: [from, to, share of the beam].
const tip=[[-.5,0,.9],[0,.3,.66],[.3,.44,.36]]
export const ferryTip=({p,s,q})=>tip.map(([a,b,share])=>
  ({p:vec((a+b)*.5*s.x).applyQuaternion(q).add(p),q,s:vec((b-a)*s.x,s.y,s.z*share)}))

// Plain boxes that throw the shadow of a part. The decks stand out over the
// walls, and light falls through the panes of a wheelhouse.
const box=(a,x,y,z,w,h,d,shape='box')=>({shape,q:a.q,p:vec(x,y,z).applyQuaternion(a.q).add(a.p),s:vec(w,h,d)})
const casters={
  ferryWaist:a=>[box(a,0,0,0,42,3.4,10.4,'drum'),box(a,0,1.6,0,42.4,.4,10.8,'drum')],
  ferryEnd:a=>a.solid?[box(a,-7,0,0,28,3.4,10.4,'drum')]:[],
  ferryBridge:a=>[box(a,0,-.65,0,3.6,1,4.6),box(a,.1,1.2,0,4.4,.14,5.3)],
  ferryFunnel:a=>[box(a,0,0,0,2.4,3.6,2,'drum')],
  ferryMast:a=>[box(a,0,0,0,.2,4.4,.2)]
}
export function ferryShade(a){
  if(casters[a.shape])return casters[a.shape](a)
  if(a.shape.startsWith('ferryDeck'))return [box(a,0,0,0,a.s.x,a.s.y,a.s.z),box(a,0,1.5,.1,a.s.x,.25,4.8)]
  if(a.shape.startsWith('ferrySaloon'))return [box(a,0,0,0,a.s.x,a.s.y,a.s.z),box(a,0,1.35,.15,a.s.x,.22,4.1)]
  return a.shape.startsWith('ferry')?[box(a,0,0,0,a.s.x,a.s.y,a.s.z)]:null
}
