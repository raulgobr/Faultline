import {F,Mesh,Model,TAU,vertex} from './west-parts.mjs'
import {dice} from './pinewood-logs.mjs'

// What one stands on in Pinewood: gravel, earth, and the edges between them, which
// are never straight. Flat pieces with their top on y=0, one metre large, to be
// stretched; a lane is ten metres long.
const up=[0,1,0],flat=(x,z)=>vertex([x,0,z],up,x,z)
function blob(finish,seed,n=22,rough=.17,frayed=0){
  return fine=>{
    const roll=dice(seed),m=new Mesh(),a=roll()*9,b=roll()*9
    const rim=Array.from({length:n},(_,i)=>{const t=i/n*TAU,r=.5*(1-rough*(.5+.3*Math.sin(3*t+a)+.2*Math.sin(5*t+b)+frayed*(.16*Math.sin(11*t+b)+.1*Math.sin(23*t+a)+.08*roll())));return [Math.sin(t)*r,Math.cos(t)*r]})
    for(let i=0;i<n;i++){const [x,z]=rim[i],[u,v]=rim[(i+1)%n];m.tri(flat(0,0),flat(x,z),flat(u,v))}
    return new Model(fine).put(finish,m)
  }
}
function lane(finish,seed){
  return fine=>{
    const roll=dice(seed),m=new Mesh(),n=20,a=roll()*9,b=roll()*9
    const edge=(s,i)=>{const t=i/n*TAU;return flat(s*(.42+.05*Math.sin(2*t+a+s)+.03*Math.sin(5*t+b*s)),-5+i/n*10)}
    for(let i=0;i<n;i++)m.quad(edge(-1,i),edge(-1,i+1),edge(1,i+1),edge(1,i))
    return new Model(fine).put(finish,m)
  }
}
// A whole yard: its edge runs in and out of the grass.
export const pineYard=blob(F.SOIL,27,90,.24,1)
export const pineGrit=blob(F.GRAVEL,5)
export const pineMud=blob(F.SOIL,9)
export const pineDust=blob(F.OWN,14,18,.3)
// Bark and splinters, in the colour of the part.
export const pineBark=blob(F.STRAW,31,40,.34,1)
export const pineLane=lane(F.SOIL,21)
// What the lorries use: two ruts that are always wet, in the colour of the part.
export const pineHaul=fine=>{
  const m=new Model(fine)
  for(const s of [-1,1])m.add(lane(F.STRAW,40+s)(fine).parts.map(([f,mesh])=>[f,mesh.map(v=>{v[0]=v[0]*.13+s*.2;v[6]=v[0]})]))
  return m
}
