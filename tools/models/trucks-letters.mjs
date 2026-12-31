import {Mesh,vertex} from '../../src/game/automotive-mesh.js'

// Painted lettering as geometry, so that it is sharp from any distance and costs
// no texture. Letters are strokes on a grid of four by six with clipped corners,
// as a sign writer cuts them from foil.
const O=[[1,0],[3,0],[4,1.2],[4,4.8],[3,6],[1,6],[0,4.8],[0,1.2],[1,0]]
const GLYPHS={
  A:[4,[[0,0],[0,4.6],[1.3,6],[2.7,6],[4,4.6],[4,0]],[[0,2.3],[4,2.3]]],
  B:[4,[[0,0],[0,6],[3,6],[3.9,5.2],[3.9,3.9],[3.1,3.1],[0,3.1]],[[3.1,3.1],[4,2.2],[4,.9],[3,0],[0,0]]],
  C:[4,[[4,1.2],[3,0],[1,0],[0,1.2],[0,4.8],[1,6],[3,6],[4,4.8]]],
  D:[4,[[0,0],[0,6],[2.8,6],[4,4.8],[4,1.2],[2.8,0],[0,0]]],
  E:[3.7,[[3.7,0],[0,0],[0,6],[3.7,6]],[[0,3.1],[3,3.1]]],
  F:[3.6,[[0,0],[0,6],[3.6,6]],[[0,3.1],[3,3.1]]],
  G:[4,[[4,4.8],[3,6],[1,6],[0,4.8],[0,1.2],[1,0],[3,0],[4,1.2],[4,2.9],[2.2,2.9]]],
  H:[4,[[0,0],[0,6]],[[4,0],[4,6]],[[0,3],[4,3]]],
  I:[.4,[[.2,0],[.2,6]]],
  J:[3.4,[[0,1.2],[1,0],[2.4,0],[3.4,1.2],[3.4,6]]],
  K:[4,[[0,0],[0,6]],[[3.8,6],[.3,2.7]],[[1.5,3.8],[4,0]]],
  L:[3.5,[[0,6],[0,0],[3.5,0]]],
  M:[4.8,[[0,0],[0,6],[2.4,2.4],[4.8,6],[4.8,0]]],
  N:[4,[[0,0],[0,6],[4,0],[4,6]]],
  O:[4,O],
  P:[4,[[0,0],[0,6],[3,6],[4,5],[4,3.6],[3,2.6],[0,2.6]]],
  Q:[4,O,[[2.4,1.6],[4.2,-.4]]],
  R:[4,[[0,0],[0,6],[3,6],[4,5],[4,3.6],[3,2.6],[0,2.6]],[[1.9,2.6],[4,0]]],
  S:[4,[[0,1.1],[1,0],[3,0],[4,1],[4,2.2],[3.1,3.1],[.9,3.1],[0,4],[0,5],[1,6],[3,6],[4,4.9]]],
  T:[4,[[2,0],[2,6]],[[0,6],[4,6]]],
  U:[4,[[0,6],[0,1.2],[1,0],[3,0],[4,1.2],[4,6]]],
  V:[4,[[0,6],[2,0],[4,6]]],
  W:[5.2,[[0,6],[1.2,0],[2.6,4.2],[4,0],[5.2,6]]],
  X:[4,[[0,0],[4,6]],[[0,6],[4,0]]],
  Y:[4,[[0,6],[2,2.8],[4,6]],[[2,2.8],[2,0]]],
  Z:[4,[[0,6],[4,6],[0,0],[4,0]]],
  0:[4,O],
  1:[2.4,[[.4,4.6],[1.8,6],[1.8,0]]],
  2:[4,[[0,4.8],[1,6],[3,6],[4,4.9],[4,3.7],[0,0],[4,0]]],
  3:[4,[[0,5],[1,6],[3,6],[4,5],[4,4],[3.1,3.1],[1.4,3.1]],[[3.1,3.1],[4,2.2],[4,1],[3,0],[1,0],[0,1]]],
  4:[4,[[3,0],[3,6],[0,1.8],[4,1.8]]],
  5:[4,[[3.8,6],[.2,6],[0,3.4],[3,3.4],[4,2.4],[4,1.1],[3,0],[1,0],[0,1]]],
  6:[4,[[3.8,5.2],[3,6],[1,6],[0,4.8],[0,1.2],[1,0],[3,0],[4,1],[4,2.3],[3,3.3],[0,3.3]]],
  7:[4,[[0,6],[4,6],[1.4,0]]],
  8:[4,[[1,3.1],[0,4],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3.1],[1,3.1],[0,2.2],[0,1],[1,0],[3,0],[4,1],[4,2.2],[3,3.1]]],
  9:[4,[[.2,.8],[1,0],[3,0],[4,1.2],[4,4.8],[3,6],[1,6],[0,5],[0,3.8],[1,2.8],[4,2.8]]],
  '-':[2.6,[[0,3],[2.6,3]]],'.':[.6,[[.3,-.5],[.3,.6]]],'/':[3,[[0,0],[3,6]]],' ':[1.4]
}

// The outline of a stroke. Joints are mitred, so no corner shows a notch.
function stroke(points,weight){
  const half=weight/2,n=points.length,ring=points[0][0]===points[n-1][0]&&points[0][1]===points[n-1][1]
  const way=(a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return [x/l,y/l]}
  const edge=points.map((p,i)=>{
    const before=i?way(points[i-1],p):ring?way(points[n-2],p):null,after=i<n-1?way(p,points[i+1]):ring?way(p,points[1]):null
    const a=before??after,b=after??before,x=-(a[1]+b[1]),y=a[0]+b[0],k=half*2/Math.max(.9,x*x+y*y)
    // Open ends reach half a stroke further, like the corners beside them.
    const push=(before?0:-half)+(after?0:half),way0=before&&after?[0,0]:a
    return [[p[0]+x*k+way0[0]*push,p[1]+y*k+way0[1]*push],[p[0]-x*k+way0[0]*push,p[1]-y*k+way0[1]*push]]
  })
  return edge.slice(1).map((b,i)=>[edge[i][0],edge[i][1],b[1],b[0]])
}
// Quads of a line of text in metres, centred on the origin.
// A mitre at a sharp turn, as in W, M and N, would pinch the stroke. There one
// line ends and the next one starts.
function lines(points){
  const out=[[points[0]]]
  for(let i=1;i<points.length;i++){
    const p=points[i],a=points[i-1],b=points[i+1]
    out[out.length-1].push(p)
    if(!b)continue
    const [x,y,u,v]=[p[0]-a[0],p[1]-a[1],b[0]-p[0],b[1]-p[1]]
    if(x*u+y*v<-.5*Math.hypot(x,y)*Math.hypot(u,v))out.push([p])
  }
  return out
}
export function write(text,height,{weight=1,space=1.5,stretch=1}={}){
  const k=height/(6+weight),quads=[]
  let x=0
  for(const letter of text){
    const [width,...strokes]=GLYPHS[letter]
    for(const line of strokes.flatMap(lines))for(const quad of stroke(line,weight))quads.push(quad.map(([a,b])=>[(x+a)*k*stretch,(b-3)*k]))
    x+=width+weight+space
  }
  const middle=(x-space-weight)*k*stretch/2
  return quads.map(quad=>quad.map(([a,b])=>[a-middle,b]))
}

// Lays flat quads on a surface. `place(x,y)` gives a point and the way it faces.
// Long strokes are divided, or they would sink into a curved wall.
export function decal(quads,place,step=.14){
  const mesh=new Mesh()
  for(const [a,b,c,d] of quads){
    const long=Math.hypot(d[0]-a[0],d[1]-a[1]),wide=Math.hypot(b[0]-a[0],b[1]-a[1])
    const n=Math.max(1,Math.ceil(long/step)),m=Math.max(1,Math.ceil(wide/step))
    const at=(s,t)=>{
      const p=[0,1].map(k=>(a[k]*(1-s)+b[k]*s)*(1-t)+(d[k]*(1-s)+c[k]*s)*t),{p:q,n:up}=place(...p)
      return vertex(q,up,p[0],p[1])
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)mesh.quad(at(j/m,i/n),at((j+1)/m,i/n),at((j+1)/m,(i+1)/n),at(j/m,(i+1)/n))
  }
  return mesh
}
// Where text goes on an upright wall that faces x, X, z or Z.
export const wall=(axis,[x,y,z],lift=.003)=>(u,v)=>axis==='z'?{p:[x+u,y+v,z+lift],n:[0,0,1]}:axis==='Z'?{p:[x-u,y+v,z-lift],n:[0,0,-1]}:
  axis==='x'?{p:[x+lift,y+v,z-u],n:[1,0,0]}:{p:[x-lift,y+v,z+u],n:[-1,0,0]}
export const box=(w,h,x=0,y=0)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
