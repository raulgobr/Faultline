import {F,Model,Face,block,box2,right,drum,disc,dome,ring,TAU} from './rescue-kit.mjs'

// Everything on the fire engine that gives light by itself. Each of these is a
// part of its own, because its colour changes when it is switched. They stand
// a little in front of the housings of the other models.
const FACE=new Face([.865,0,-5.02],[-1,0,0],[0,0,-1]),SIDE=1.215,BACK=5.08
const lens=(model,face,a0,a1,b0,b1,l,[na,nb],fine)=>{
  // Up close a lamp is a field of small optics, beyond that one bright plate.
  if(!fine)return model.add(F.OWN,face.slab([[a0,b0],[a1,b0],[a1,b1],[a0,b1]],l-.01,l))
  const w=(a1-a0)/na,h=(b1-b0)/nb
  for(let i=0;i<na;i++)for(let j=0;j<nb;j++)
    model.add(F.OWN,face.slab(box2(a0+w*(i+.07),a0+w*(i+.93),b0+h*(j+.07),b0+h*(j+.93)),l-.006,l+.002))
  return model
}
export function beams(fine){
  const model=new Model()
  for(const a of [-.1,.1]){
    const at=l=>FACE.at(a,1.245,l)
    if(!fine){model.add(F.OWN,drum(at(.08),FACE.n,.07,.014,10));continue}
    model.add(F.OWN,dome(at(.08),FACE.n,.031,.018,14,3),ring(at(.086),FACE.n,.079,.011,.008,24))
  }
  return new Model().pair(model)
}
export function stops(fine){
  const model=new Model(),face=new Face([1.085,0,BACK],[1,0,0],[0,0,1])
  for(const [b,h] of [[1.86,.13],[1.66,.13],[1.04,.16]])lens(model,face,-.06,.06,b-h/2,b+h/2,.046,[3,4],fine)
  return new Model().pair(model)
}
export function ambers(fine){
  const model=new Model(),face=new Face([1.085,0,BACK],[1,0,0],[0,0,1])
  lens(model,face,-.06,.06,1.395,1.525,.046,[3,4],fine);lens(model,FACE,-.165,.165,.968,1.032,.09,[8,1],fine)
  for(const [z,y] of [[-.31,1.31],[1.96,.98],[5,.98]])lens(model,right(SIDE),-z-.03,-z+.03,y-.013,y+.013,.0125,[3,1],fine)
  return new Model().pair(model)
}
// Half of the beacon bar, a lens on the rear corner, and across from them the
// lamp beside the grille and the beacon on the locker.
function set(fine){
  const near=new Model(),far=new Model()
  for(let i=0;i<6;i++)near.add(F.OWN,block([.31+(i+.5)*.137,3.165,-4.778],[.118,.092,.257],fine?.012:0))
  if(fine)for(let i=0;i<6;i++)for(const z of [-4.9085,-4.6475])for(const y of [3.145,3.185])
    near.add(F.OWN,...[-.032,0,.032].map(x=>disc([.31+(i+.5)*.137+x,y,z+Math.sign(z+4.778)*.002],[0,0,Math.sign(z+4.778)],.0145,6)))
  lens(near,right(SIDE),-4.891,-4.801,2.19,2.41,.0265,[3,7],fine)
  lens(far,FACE,-.165,.165,1.46,1.55,.09,[8,2],fine)
  far.add(F.OWN,drum([1.08,3.062,4.86],[0,1,0],.0895,.055,fine?24:8,0))
  if(fine)for(let i=0;i<12;i++){const t=TAU*i/12,d=[Math.cos(t),0,Math.sin(t)];far.add(F.OWN,dome([1.08+d[0]*.089,3.09,4.86+d[2]*.089],d,.016,.008,6,1))}
  return near.join(far,m=>m.mirrored())
}
export const flashR=set
export const flashL=fine=>new Model().join(set(fine),m=>m.mirrored())
export const flashW=fine=>{
  const model=new Model()
  for(const s of [-1,1])for(const x of [.09,.2])model.add(F.OWN,block([s*x,3.165,-4.778],[.085,.075,.25],fine?.012:0))
  return model
}
