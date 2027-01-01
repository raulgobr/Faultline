import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,face,rod,range} from './hills-tools.mjs'
import {lathe} from '../../src/game/automotive-mesh.js'

// What all models of Goldfield share: folded sheet steel, corrugated rings, boards.
// Metres, y up, the outside of a wall toward +z.
export * from './hills-tools.mjs'
export {F}

// A model with its twin for close views: `make(true)` is the rich one.
export function* pair(name,p,s,make,{shade={reach:.4,strength:.75},far=false}={}){
  yield {name,box:{p,s},parts:make(false).parts,shade:far}
  yield {name:name+'+',box:{p,s},parts:make(true).parts,shade}
}

// Sheet steel with trapezoid ribs that run up from y0 to y1.
export function ribbed(bag,finish,w,y0,y1,z,{pitch=.25,rise=.032,top=.035,side=.022,x=0}={}){
  const n=Math.max(1,Math.round(w/pitch)),step=w/n
  const strip=(a,za,b,zb)=>bag.put(finish,face([a,y0,za],[b,y0,zb],[b,y1,zb],[a,y1,za]))
  for(let i=0;i<n;i++){
    const l=x-w/2+i*step,m=l+step/2,a=m-top/2-side,b=m-top/2,c=m+top/2,d=m+top/2+side
    strip(l,z,a,z);strip(a,z,b,z+rise);strip(b,z+rise,c,z+rise);strip(c,z+rise,d,z);strip(d,z,l+step,z)
  }
  return bag
}
// Upright boards with a batten over every joint. `top` gives their height at x.
export function boarded(bag,finish,w,y0,z,top,{pitch=.3,batten=.055,close=true,holes=[]}={}){
  const n=Math.round(w/pitch),step=w/n,hole=x=>holes.find(h=>x>h.x-h.w/2&&x<h.x+h.w/2)
  const board=(a,b,lo,la,lb)=>{if(Math.max(la,lb)>lo+.03)bag.put(finish,face([a,lo,z],[b,lo,z],[b,Math.max(lo,lb),z],[a,Math.max(lo,la),z]))}
  for(let i=0;i<n;i++){
    const a=-w/2+i*step,b=a+step,h=hole((a+b)/2)
    if(h){
      if(h.y-h.h/2>y0+.02)board(a,b,y0,h.y-h.h/2,h.y-h.h/2)
      board(a,b,h.y+h.h/2,top(a),top(b))
    }else board(a,b,y0,top(a),top(b))
    if(!i||hole(a-.01)||hole(a+.01))continue
    const t=top(a)-.02
    if(t<y0+.1)continue
    bag.put(finish,box(a,(y0+t)/2,z+.013,batten,t-y0,.026,close?'nb':'nbt'))
    if(close)bag.put(F.GAP,box(a+batten/2+.004,(y0+t)/2,z+.002,.008,t-y0,.003,'nlrtb'))
  }
  return bag
}
// A round wall of corrugated steel, from y0 up, seen from outside and inside.
export function corrugated(bag,finish,r,y0,h,{wave=.15,deep=.018,n=40,close=true,inside=true}={}){
  const rows=close?Math.round(h/wave):Math.max(3,Math.round(h/.34)),profile=[]
  if(close)for(let i=0;i<rows;i++)for(const [t,d] of [[0,0],[.25,deep],[.5,0],[.75,-deep]])profile.push([r+d,y0+(i+t)*h/rows])
  else for(let i=0;i<rows;i++)profile.push([r-deep*.5,y0+i*h/rows],[r+deep*1.6,y0+(i+.5)*h/rows])
  profile.push([r,y0+h])
  bag.put(finish,lathe(profile,n))
  if(inside)bag.put(finish,lathe([[r-.03,y0],[r-.03,y0+h]],n,{inward:true}))
  return bag
}
// A ladder up the wall at +z, with its cage of hoops.
export function climb(bag,x,z,y0,y1,{cage=true,w=.42}={}){
  for(const s of [-1,1])bag.put(F.GALVANISED,rod([x+s*w/2,y0,z],[x+s*w/2,y1,z],.022,5))
  for(let y=y0+.25;y<y1;y+=.3)bag.put(F.GALVANISED,rod([x-w/2,y,z],[x+w/2,y,z],.014,4))
  if(!cage)return bag
  for(let y=y0+2.3;y<y1;y+=.9){
    const ring=range(7,i=>{const a=Math.PI*i/6;return [x+Math.cos(a)*.36,y,z+Math.sin(a)*.62]})
    for(let i=1;i<7;i++)bag.put(F.GALVANISED,rod(ring[i-1],ring[i],.016,4))
  }
  for(const i of [1,3,5]){const a=Math.PI*i/6;bag.put(F.GALVANISED,rod([x+Math.cos(a)*.36,y0+2.3,z+Math.sin(a)*.62],[x+Math.cos(a)*.36,y1,z+Math.sin(a)*.62],.014,4))}
  return bag
}
export const bag=()=>new Bag()
export {lathe}
