// Tools of the hospital and market models. Every model stands in the frame of
// one bay: x runs along the wall from its middle, y up from the floor of the
// storey, z out of the wall. The glass of the facade has its outer face at .18.
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,block,unit,vertex} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'

export {F,kit}
export const TAU=Math.PI*2,GLASS=.18,BAY=5.2,H=4
// The box of all models of this set: one metre around the foot of the bay.
export const HERE={p:[0,0,0],s:[1,1,1]}
export function dice(seed){
  let s=seed>>>0
  return (a=0,b=1)=>{
    s=Math.imul(s^s>>>15,0x2c1b3c6d)+0x9e3779b9>>>0
    let h=Math.imul(s^s>>>12,0x297a2d39)
    h=(h^h>>>15)>>>0
    return a+(b-a)*h/4294967296
  }
}
// A box from its faces, with a small bevel.
export const bx=(x0,x1,y0,y1,z0,z1,bevel=.006)=>block([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[x1-x0,y1-y0,z1-z0],bevel)
// A frame of four straight bars. Both arguments are x0,x1,y0,y1: the frame and
// its opening. (Plates with a hole close some openings with a stray triangle.)
export function holed([x0,x1,y0,y1],[hx0,hx1,hy0,hy1],z0,z1,bevel=.006){
  const m=new Mesh()
  m.add(bx(x0,hx0,y0,y1,z0,z1,bevel),bx(hx1,x1,y0,y1,z0,z1,bevel),bx(hx0-.004,hx1+.004,y0,hy0,z0,z1-.001,bevel),bx(hx0-.004,hx1+.004,hy1,y1,z0,z1-.001,bevel))
  return m
}
// Width, height and middle as x0,x1,y0,y1.
export const around=(w,h,x=0,y=0)=>[x-w/2,x+w/2,y-h/2,y+h/2]
export function quad(a,b,c,d,n){
  const m=new Mesh(),uv=[[0,0],[1,0],[1,1],[0,1]]
  m.quad(...[a,b,c,d].map((p,i)=>vertex(p,n,...uv[i])))
  return m
}
// The five faces of a stone in a wall, for things that come by the hundred.
export function stone(x0,x1,y0,y1,z0,z1){
  const m=new Mesh()
  m.add(quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]),quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0]),
    quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0]),quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0]),
    quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0]))
  return m
}
// A profile of [z,y] points along x, closed at both ends. Sharp edges.
export function moulding(x0,x1,points){
  const m=new Mesh(),n=points.length
  let area=0
  points.forEach(([z,y],i)=>{const [u,v]=points[(i+1)%n];area+=z*v-u*y})
  const turn=area>0?1:-1
  points.forEach((p,i)=>{
    const q=points[(i+1)%n],k=unit(0,(p[0]-q[0])*turn,(q[1]-p[1])*turn)
    m.add(quad([x0,p[1],p[0]],[x1,p[1],p[0]],[x1,q[1],q[0]],[x0,q[1],q[0]],k))
  })
  for(const [x,s] of [[x0,-1],[x1,1]])for(let i=1;i<n-1;i++){
    m.tri(...[points[0],points[i],points[i+1]].map(([z,y])=>vertex([x,y,z],[s,0,0],z,y)))
  }
  return m
}
// Letters of single strokes, as chalk, brush and router leave them.
const glyphs={
  A:'0,0 2,6 4,0|1,2 3,2',B:'0,0 0,6 3,6 4,5 3,3 0,3|3,3 4,1.5 3,0 0,0',C:'4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1',D:'0,0 0,6 2.5,6 4,4 4,2 2.5,0 0,0',
  E:'4,6 0,6 0,0 4,0|0,3 3,3',F:'4,6 0,6 0,0|0,3 3,3',G:'4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,3 2.4,3',H:'0,0 0,6|4,0 4,6|0,3 4,3',I:'2,0 2,6',
  J:'0,1 1,0 3,0 4,1 4,6',K:'0,0 0,6|4,6 0,2.6|1.4,3.6 4,0',L:'0,6 0,0 4,0',M:'0,0 0,6 2,3 4,6 4,0',N:'0,0 0,6 4,0 4,6',
  O:'1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0',P:'0,0 0,6 3,6 4,5 4,4 3,3 0,3',Q:'1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0|2.6,1.6 4.3,-.4',R:'0,0 0,6 3,6 4,5 4,4 3,3 0,3|2,3 4,0',
  S:'4,5 3,6 1,6 0,5 0,4 4,2 4,1 3,0 1,0 0,1',T:'0,6 4,6|2,6 2,0',U:'0,6 0,1 1,0 3,0 4,1 4,6',V:'0,6 2,0 4,6',W:'0,6 1,0 2,4 3,0 4,6',X:'0,0 4,6|0,6 4,0',
  Y:'0,6 2,3 4,6|2,3 2,0',Z:'0,6 4,6 0,0 4,0',0:'1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0|1,1.4 3,4.6',1:'.8,4.8 2,6 2,0|.8,0 3.2,0',2:'0,5 1,6 3,6 4,5 4,4 0,0 4,0',
  3:'0,6 4,6 2,3.6 4,2.2 4,1 3,0 1,0 0,1',4:'3,0 3,6 0,2 4,2',5:'4,6 0,6 0,3.4 3,3.4 4,2.4 4,1 3,0 0,0',6:'4,6 1,4.4 0,2.6 0,1 1,0 3,0 4,1 4,2.4 3,3.2 .4,3.2',
  7:'0,6 4,6 1.4,0',8:'1,3.1 0,4 0,5 1,6 3,6 4,5 4,4 3,3.1 1,3.1 0,2 0,1 1,0 3,0 4,1 4,2 3,3.1',9:'0,0 3,1.6 4,3.4 4,5 3,6 1,6 0,5 0,3.6 1,2.8 3.6,2.8',
  '-':'.6,2.6 3.4,2.6','.':'1.8,0 2.2,0','/':'0,0 4,6','+':'2,1 2,5|0,3 4,3',"'":'2,6 1.6,4.6','&':'4,0 1,4.4 1,5.4 2,6 3,5.4 2.8,4.4 .4,2 .4,.8 1.4,0 2.6,0 4,2'
}
// Text `h` metres high on a plane at z that faces +z, centred on x.
export function letters(text,{x=0,y=0,z=0,h=.1,w=.13,tall=1,rng=null}={}){
  const m=new Mesh(),k=h/6,pitch=5.6*k*tall,half=h*w*.5,wide=pitch*text.length-1.6*k*tall
  const jig=()=>rng?rng(-.32,.32):0
  ;[...text].forEach((c,i)=>{
    const left=x-wide/2+i*pitch
    for(const stroke of (glyphs[c]??'').split('|')){
      if(!stroke)continue
      const p=stroke.split(' ').map(a=>a.split(',').map(Number)).map(([u,v])=>[left+(u+jig())*k*tall,y+(v+jig())*k])
      for(let j=1;j<p.length;j++){
        const [a,b]=[p[j-1],p[j]],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dx=(b[0]-a[0])/l*half,dy=(b[1]-a[1])/l*half
        m.add(quad([a[0]-dx+dy,a[1]-dy-dx,z],[b[0]+dx+dy,b[1]+dy-dx,z],[b[0]+dx-dy,b[1]+dy+dx,z],[a[0]-dx-dy,a[1]-dy+dx,z],[0,0,1]))
      }
    }
  })
  return m
}
// A row of parts at several places along x.
export const at=(xs,parts)=>kit.gather(xs.flatMap(x=>kit.place(parts,{at:[x,0,0]})))
