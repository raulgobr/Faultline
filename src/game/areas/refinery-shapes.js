// Meshes that a works consists of: curved plates of a tank, before and after a
// fire, round and straight railings, caged ladders, winding stairs, lattice,
// pipe bends. One instance each instead of dozens of boxes. All of them fill a
// unit cube around the origin and are stretched to their size like any shape.
// Shared with render/materials/tanks.js: a metal part with this number or more is the
// wall of a tank, and its courses of plates are SEAM metres high.
export const RUNS=200,SEAM=2.35
const TURN=Math.PI*2
const at=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

class Mesh{
  constructor(){this.out=[]}
  tri(a,b,c,na,nb,nc){
    // The outside is whichever side the normals say it is.
    const flip=dot(cross(sub(b,a),sub(c,a)),na)<0
    for(const [p,n] of flip?[[a,na],[c,nc],[b,nb]]:[[a,na],[b,nb],[c,nc]])this.out.push(...p,...n,p[0]+.5,p[1]+.5)
  }
  quad(a,b,c,d,na,nb=na,nc=na,nd=na){this.tri(a,b,c,na,nb,nc);this.tri(a,c,d,na,nc,nd)}
  // A square bar. `size` is its thickness along x, y and z, because a shape is
  // stretched by different amounts along its axes.
  bar(a,b,size){
    const way=unit(sub(b,a)),side=Math.abs(way[1])>.8?[1,0,0]:[0,1,0]
    const u=unit(cross(way,side)),v=unit(cross(u,way))
    const off=(s,t)=>u.map((x,i)=>(x*s+v[i]*t)*.5*size[i]*1.2)
    const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>off(s,t))
    for(let i=0;i<4;i++){
      const p=ring[i],q=ring[(i+1)%4],n=unit(mix(p,q,.5))
      this.quad(a.map((x,k)=>x+p[k]),a.map((x,k)=>x+q[k]),b.map((x,k)=>x+q[k]),b.map((x,k)=>x+p[k]),n)
    }
  }
  slab(x0,x1,y0,y1,z0,z1){
    const c=(x,y,z)=>[x?x1:x0,y?y1:y0,z?z1:z0]
    for(const s of [0,1]){
      const n=s?1:-1
      this.quad(c(s,0,0),c(s,1,0),c(s,1,1),c(s,0,1),[n,0,0])
      this.quad(c(0,s,0),c(1,s,0),c(1,s,1),c(0,s,1),[0,n,0])
      this.quad(c(0,0,s),c(1,0,s),c(1,1,s),c(0,1,s),[0,0,n])
    }
  }
  done(){return new Float32Array(this.out)}
}

// One of n plates that make the wall of a round tank, centred on +Z. The part
// stands in the middle of the tank and has the size of the whole tank.
const THICK=.0045
export function plate(n,torn=null){
  const m=new Mesh(),cols=Math.max(5,Math.round(44/n)),rows=torn?4:1,half=Math.PI/n
  const edge=i=>torn?torn[i%torn.length]:1
  const point=(i,j,inner)=>{
    const a=-half+2*half*i/cols,t=j/rows*edge(i)
    // Where the wall was torn open it leans out and curls over.
    const r=.5-(inner?THICK:0)+(torn?.055*t*t*(1+.6*Math.sin(i*2.3)):0)
    return at(a,r,t-.5)
  }
  const normal=(i,s)=>{const a=-half+2*half*i/cols;return [Math.sin(a)*s,0,Math.cos(a)*s]}
  for(let i=0;i<cols;i++){
    for(let j=0;j<rows;j++)for(const inner of [0,1]){
      const s=inner?-1:1
      m.quad(point(i,j,inner),point(i+1,j,inner),point(i+1,j+1,inner),point(i,j+1,inner),normal(i,s),normal(i+1,s),normal(i+1,s),normal(i,s))
    }
    m.quad(point(i,rows,0),point(i+1,rows,0),point(i+1,rows,1),point(i,rows,1),[0,1,0])
  }
  for(const i of [0,cols])for(let j=0;j<rows;j++){
    const a=-half+2*half*i/cols,s=i?1:-1
    m.quad(point(i,j,0),point(i,j+1,0),point(i,j+1,1),point(i,j,1),[Math.cos(a)*s,0,-Math.sin(a)*s])
  }
  return m.done()
}
// A sixth of a sphere, from pole to pole.
function petal(){
  const m=new Mesh(),cols=5,rows=10,half=Math.PI/6
  const point=(i,j,r)=>{
    const a=-half+2*half*i/cols,b=(j/rows-.5)*Math.PI*.94
    return [Math.sin(a)*Math.cos(b)*r,Math.sin(b)*r,Math.cos(a)*Math.cos(b)*r]
  }
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)for(const s of [1,-1]){
    const r=s>0?.5:.492,p=[point(i,j,r),point(i+1,j,r),point(i+1,j+1,r),point(i,j+1,r)]
    m.quad(...p,...p.map(v=>unit(v).map(x=>x*s)))
  }
  return m.done()
}
// The railing around a round platform: twelve posts, two rails and a toe board.
function railing(){
  const m=new Mesh(),steps=24
  for(let i=0;i<steps;i++){
    const a=TURN*i/steps,b=TURN*(i+1)/steps
    for(const [y,w] of [[.5,.011],[.05,.008]])m.bar(at(a,.49,y),at(b,.49,y),[w,.05,w])
    if(i%2===0)m.bar(at(a,.49,-.5),at(a,.49,.5),[.010,.05,.010])
    const n=unit(at((a+b)*.5,1,0))
    m.quad(at(a,.492,-.5),at(b,.492,-.5),at(b,.492,-.38),at(a,.492,-.38),n)
  }
  return m.done()
}
// Three metres of straight railing. Its depth is given in metres.
function fence(){
  const m=new Mesh()
  for(const x of [-.5,-.1667,.1667,.5])m.bar([x,-.5,0],[x,.5,0],[.015,.05,.045])
  for(const y of [.5,.05])m.bar([-.5,y,0],[.5,y,0],[.015,.05,.045])
  m.slab(-.5,.5,-.5,-.38,-.008,.008)
  return m.done()
}
// Nine metres of ladder in its cage, which stands out toward +Z.
function ladder(){
  const m=new Mesh(),rail=[.05,.004,.05]
  for(const s of [-1,1])m.bar([s*.24,-.5,0],[s*.24,.5,0],rail)
  for(let i=0;i<30;i++)m.bar([-.24,-.49+i/30,0],[.24,-.49+i/30,0],[.03,.0036,.03])
  const hoop=k=>[Math.sin((k-3)*.5)*.38,0,.36+Math.cos((k-3)*.5)*.38]
  for(let j=0;j<8;j++)for(let k=0;k<6;k++){
    const y=-.22+j*.1
    m.bar(hoop(k).map((v,i)=>i===1?y:v),hoop(k+1).map((v,i)=>i===1?y:v),[.035,.006,.035])
  }
  for(const k of [0,2,3,4,6])m.bar(hoop(k).map((v,i)=>i===1?-.24:v),hoop(k).map((v,i)=>i===1?.5:v),[.03,.004,.03])
  return m.done()
}
// Stairs that wind around a tank as high as the shape, over a sixth of its
// round, with a railing on the outside.
export const STAIR={from:0,turn:1.15}
function stair(){
  const m=new Mesh(),steps=38,out=.523,mid=.5005
  const y=i=>-.5+i/steps,a=i=>STAIR.from+STAIR.turn*i/steps
  for(let i=0;i<steps;i++){
    const p=at(a(i),mid,y(i+1)),q=at(a(i),out,y(i+1)),r=at(a(i+.86),out,y(i+1)),s=at(a(i+.86),mid,y(i+1))
    const low=v=>[v[0],v[1]-.004,v[2]]
    m.quad(p,q,r,s,[0,1,0]);m.quad(low(p),low(q),low(r),low(s),[0,-1,0])
    m.quad(q,r,low(r),low(q),unit([q[0],0,q[2]]))
    if(i%2===0){
      const n=unit(at(a(i+1),1,0)),e=k=>at(a(i+k),out,y(i+k))
      // The stringer, seen from both sides.
      const down=v=>[v[0],v[1]-.022,v[2]],up=v=>[v[0],v[1]+.012,v[2]]
      m.quad(down(e(0)),down(e(2)),up(e(2)),up(e(0)),n);m.quad(down(e(0)),down(e(2)),up(e(2)),up(e(0)),n.map(v=>-v))
      const rise=.072
      m.bar(at(a(i),out,y(i)+rise),at(a(i+2),out,y(i+2)+rise),[.0017,.004,.0017])
      m.bar(at(a(i),out,y(i)+rise*.55),at(a(i+2),out,y(i+2)+rise*.55),[.0013,.003,.0013])
      if(i%4===0)m.bar(at(a(i),out,y(i)),at(a(i),out,y(i)+rise),[.0017,.004,.0017])
    }
  }
  return m.done()
}
// A bay of a square lattice mast: four legs, frames and crossed braces.
function lattice(){
  const m=new Mesh(),e=.47,leg=[.06,.06,.06],thin=[.034,.034,.034],corners=[[-e,-e],[e,-e],[e,e],[-e,e]]
  corners.forEach(([x,z],i)=>{
    const [u,w]=corners[(i+1)%4]
    m.bar([x,-.5,z],[x,.5,z],leg)
    for(const y of [-.47,.47])m.bar([x,y,z],[u,y,w],thin)
    m.bar([x,-.47,z],[u,.47,w],thin);m.bar([u,-.47,w],[x,.47,z],thin)
  })
  return m.done()
}
// A quarter bend of a pipe that comes up from -Y and leaves toward +X. The
// diameter of the pipe is one, and its axis turns on a radius of one.
function bend(){
  const m=new Mesh(),turns=6,sides=12
  const point=(i,k)=>{
    const a=Math.PI*.5*i/turns,b=TURN*k/sides,r=Math.cos(b),c=[1-Math.cos(a),Math.sin(a)]
    const n=[-Math.cos(a)*r,Math.sin(a)*r,Math.sin(b)]
    return {p:[c[0]+n[0]*.5,c[1]+n[1]*.5,n[2]*.5],n}
  }
  for(let i=0;i<turns;i++)for(let k=0;k<sides;k++){
    const q=[point(i,k),point(i+1,k),point(i+1,k+1),point(i,k+1)]
    m.quad(...q.map(a=>a.p),...q.map(a=>a.n))
  }
  return m.done()
}
// A funnel that narrows downwards from the full width to two fifths of it.
function funnel(){
  const m=new Mesh(),sides=24,low=.2
  for(let i=0;i<sides;i++){
    const a=TURN*i/sides,b=TURN*(i+1)/sides,n=c=>unit([Math.sin(c),-.3,Math.cos(c)])
    m.quad(at(a,low,-.5),at(b,low,-.5),at(b,.5,.5),at(a,.5,.5),n(a),n(b),n(b),n(a))
    m.tri(at(a,.5,.5),at(b,.5,.5),[0,.5,0],[0,1,0],[0,1,0],[0,1,0])
    m.tri(at(a,low,-.5),at(b,low,-.5),[0,-.5,0],[0,-1,0],[0,-1,0],[0,-1,0])
  }
  return m.done()
}

// How far up the wall still stands along one torn plate, as a share of it.
const torn=[.62,.9,.7,.38,.55,.98,.8]
export function refineryShapes(){
  return {worksPlate8:plate(8),worksPlate4:plate(4),worksTorn8:plate(8,torn),worksPetal:petal(),worksRailing:railing(),
    worksFence:fence(),worksLadder:ladder(),worksStair:stair(),worksLattice:lattice(),worksBend:bend(),worksFunnel:funnel()}
}
