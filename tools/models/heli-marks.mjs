import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,vertex,steps} from '../../src/game/automotive-mesh.js'
import {spot,at,HALF} from './heli-hull.mjs'
import {SIDES,TAU} from './heli-forms.mjs'

// Stencilled words and invented signs, cut from thin film that lies on the
// skin. Strokes run on a grid four wide and six high, like the block letters
// of the patrol car.
const strokes={
  A:'0004 0426 2646 4640 0343',B:'0006 0636 3644 4303 4340 4000',C:'4606 0600 0040',D:'0006 0626 2644 4442 4220 2000',E:'4606 0600 0040 0333',
  F:'0600 4606 0333',G:'4606 0600 0040 4043 4323',I:'2026',K:'0006 0346 0340',L:'0600 0040',N:'0006 0640 4046',O:'0006 0646 4640 4000',P:'0006 0646 4643 4303',
  R:'0006 0646 4643 4303 2340',S:'4606 0603 0343 4340 4000',T:'0646 2620',U:'0600 0040 4046',V:'0620 2046',W:'0610 1024 2430 3046',
  0:'0006 0646 4640 4000',1:'2026',2:'0646 4643 4303 0300 0040',7:'0646 4610','-':'0343'
}
export function write(b,part,text,{z,y,h,side=1,on,bold=.95,finish=F.TINT}){
  const unitOf=h/6,mesh=new Mesh(),width=(text.length*6-2)*unitOf
  const place=(i,p,q)=>{
    // Read from left to right on either flank.
    const x=(i*6+p)*unitOf-width/2,v=on(z+(side>0?-x:x),y+(q-3)*unitOf)
    return vertex([side*v[0]+side*v[3]*.0075,v[1]+v[4]*.0075,v[2]+v[5]*.0075],[side*v[3],v[4],v[5]])
  }
  ;[...text].forEach((c,i)=>{
    for(const s of strokes[c]?.split(' ')??[]){
      const [p,q,r,t]=[...s].map(Number),l=Math.hypot(r-p,t-q)||1,dx=(r-p)/l*bold/2,dy=(t-q)/l*bold/2
      // In short lengths, or a tall letter would cut through the round boom.
      const n=Math.ceil(l*unitOf/.06),go=(k,e)=>place(i,p-dx+(r-p+2*dx)*k-dy*e,q-dy+(t-q+2*dy)*k+dx*e)
      for(let k=0;k<n;k++)mesh.quad(go(k/n,1),go((k+1)/n,1),go((k+1)/n,-1),go(k/n,-1))
    }
  })
  b.add(part,finish,mesh)
}
const film=(b,part,finish,points,rows,side,lift=.007)=>{
  // A field of film between two edges, following the skin.
  const mesh=new Mesh(),g=points.map(([p,q])=>steps(0,1,rows).map(t=>{
    const v=spot([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],lift)
    return vertex([side*v[0],v[1],v[2]],[side*v[3],v[4],v[5]])
  }))
  for(let i=0;i<g.length-1;i++)for(let j=0;j<rows;j++)mesh.quad(g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1])
  b.add(part,finish,mesh)
}
export function marks(b,fine){
  const side=(z,y)=>spot([z,at(z,y)])
  for(const s of SIDES){
    // A slanted double band around the boom.
    for(const [z,w] of [[5.98,.2],[6.27,.07]])film(b,'marks',F.TINT,[0,1].map(k=>[[z+k*w,-HALF],[z+.1+k*w,HALF]]),fine?14:6,s)
    if(!fine)continue
    write(b,'marks','BW-27',{z:5.37,y:2.42,h:.22,side:s,on:side,bold:1.05})
    write(b,'marks','NO STEP',{z:3.1,y:2.72,h:.05,side:s,on:side})
    write(b,'marks','FUEL',{z:3.02,y:1.83,h:.045,side:s,on:side})
    // Warning stripes where the tail rotor turns.
    for(let i=0;i<5;i++)film(b,'marks',i%2?F.WHITE:F.RED,[0,1].map(k=>[[7.72+(i+k)*.055,-1.1],[7.78+(i+k)*.055,1.25]]),14,s)
    crest(b,s,-2.83,1.55,.13,side)
  }
}
// The sign of the city's air wing, as on the jets: three waves in a ring.
function crest(b,s,z,y,r,on){
  const ring=new Mesh(),n=28,v=(a,d)=>{const p=on(z-s*Math.sin(a)*d,y+Math.cos(a)*d);return vertex([s*(p[0]+p[3]*.004),p[1],p[2]],[s*p[3],p[4],p[5]])}
  for(let i=0;i<n;i++){const a=TAU*i/n,c=TAU*(i+1)/n;ring.quad(v(a,r),v(c,r),v(c,r*.86),v(a,r*.86))}
  for(const row of [-.42,0,.42])for(let i=0;i<12;i++){
    const p=t=>-.62+1.24*t,w=t=>row+.13*Math.sin(t*TAU*1.5),q=(t,d)=>{const e=on(z-s*p(t)*r,y+(w(t)+d)*r);return vertex([s*(e[0]+e[3]*.004),e[1],e[2]],[s*e[3],e[4],e[5]])}
    ring.quad(q(i/12,-.075),q((i+1)/12,-.075),q((i+1)/12,.075),q(i/12,.075))
  }
  b.add('marks',F.TINT,ring)
}
