import {ShapeUtils,Vector2} from 'three'
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,block,lathe,sheet,steps,spline,unit,vertex} from '../../src/game/automotive-mesh.js'

// Tools of the shop fronts. Everything is modelled in the frame of one bay:
// x runs along the wall from the middle of the pane, y up from the pavement,
// z out of the wall. The outer face of the wall lies at z=0.
export const TAU=Math.PI*2
// The opening between two columns, and the two mullions beside the door. The
// first one stands where the steel rib of a tower comes down.
export const X0=-1.52,X1=2.6,TOP=3.18,M0=0,M1=1.08

export const bx=(x0,x1,y0,y1,z0,z1,bevel=.006)=>block([(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[x1-x0,y1-y0,z1-z0],bevel)

// Finish OWN carries a colour of the shop palette in its texture coordinate,
// or one of the special surfaces behind it, see materials/shops.js.
export const SPECIAL={ROOM:2,PANE:4,POSTER:6,LIGHT:8,SPRAY:10}
export const ink=(mesh,colour,shade=1)=>mesh.map(v=>{v[6]=(colour+.5)/32;v[7]=shade*.5})
export const special=(mesh,code,number=0)=>mesh.map(v=>{v[6]=code;v[7]=number})
export const INK={CREAM:0,NAVY:1,WINE:2,FOREST:3,MUSTARD:4,TEAL:5,CLAY:6,BLACK:7,WHITE:8,SKY:9,PINK:10,PLUM:11,OLIVE:12,TAN:13,
  BROWN:14,CRUST:15,GOLDEN:16,ORANGE:17,APPLE:18,LEMON:19,LIME:20,AUBERGINE:21,BOTTLE:22,AMBER:23,CLEAR:24,CLARET:25,KRAFT:26,
  FELT:27,ROSE:28,LILAC:29,LEAF:30,GOLD:31}

// A flat piece with straight edges, four corners and the way it faces.
export function quad(a,b,c,d,n,uv=[[0,0],[1,0],[1,1],[0,1]]){
  const m=new Mesh()
  m.quad(...[a,b,c,d].map((p,i)=>vertex(p,n,...uv[i])))
  return m
}
// A plain box with only the named faces: front, back, left, right, up, down.
export function crate(x0,x1,y0,y1,z0,z1,faces='flru'){
  const m=new Mesh(),side={
    f:[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]],b:[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1]],
    l:[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0]],r:[[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0]],
    u:[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0]],d:[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0]]}
  for(const f of faces){const [a,b,c,d,n]=side[f];m.add(quad(a,b,c,d,n))}
  return m
}
// A mitred frame: a profile of [inset, z] carried around a rectangle, and the
// panel it encloses. Steps with one inset are the edges of a rebate.
export function framed(x0,x1,y0,y1,profile,fill=true){
  const m=new Mesh(),way=[[0,-1],[1,0],[0,1],[-1,0]]
  const at=([a,z])=>[[x0+a,y0+a,z],[x1-a,y0+a,z],[x1-a,y1-a,z],[x0+a,y1-a,z]]
  for(let i=0;i<profile.length-1;i++){
    const p=profile[i],q=profile[i+1],A=at(p),B=at(q)
    if(p[0]===q[0]&&p[1]===q[1])continue
    for(let k=0;k<4;k++){
      const [dx,dy]=way[k],rise=q[1]-p[1],run=q[0]-p[0],l=(k+1)%4
      m.add(quad(A[k],A[l],B[l],B[k],unit(dx*rise,dy*rise,run)))
    }
  }
  if(fill)m.add(quad(...at(profile[profile.length-1]),[0,0,1]))
  return m
}
// A raised and fielded panel in a frame, as joiners make it.
export const fielded=(x0,x1,y0,y1,z)=>framed(x0,x1,y0,y1,[[0,z],[.012,z-.004],[.02,z-.016],[.034,z-.016],[.07,z-.004]])
// Beads that hold a pane.
export const bead=(x0,x1,y0,y1,z)=>framed(x0,x1,y0,y1,[[0,z],[.004,z],[.02,z-.022]],false)

// A profile of [z,y] points run along x with closed ends. Points go around
// the solid in either direction.
export function run(x0,x1,points){
  const m=new Mesh()
  let area=0
  points.forEach((p,i)=>{const q=points[(i+1)%points.length];area+=p[0]*q[1]-q[0]*p[1]})
  const s=area>0?1:-1
  points.forEach((p,i)=>{
    const q=points[(i+1)%points.length],n=unit(0,-(q[0]-p[0])*s,(q[1]-p[1])*s)
    m.add(quad([x0,p[1],p[0]],[x1,p[1],p[0]],[x1,q[1],q[0]],[x0,q[1],q[0]],n))
  })
  const flat=points.map(([x,y])=>new Vector2(x,y))
  for(const tri of ShapeUtils.triangulateShape(flat,[]))for(const [x,nx] of [[x0,-1],[x1,1]])
    m.tri(...tri.map(i=>vertex([x,points[i][1],points[i][0]],[nx,0,0],points[i][0],points[i][1])))
  return m
}
// Turned work on a vertical axis. Repeated points keep an edge.
export const turned=(x,z,profile,n=10,options)=>lathe(profile,n,options).moved(x,0,z)
// Edges stay sharp where the profile turns.
export const edged=profile=>profile.flatMap((p,i)=>i&&i<profile.length-1?[p,p]:[p])

// A body from oval sections [height, half width, half depth, shift x, shift z],
// with a smooth skin between them.
export function body(keys,n=10,m=8,from=0,to=TAU){
  const curve=spline(keys.map(k=>k[0]),keys.map(k=>[k[1],k[2],k[3]??0,k[4]??0]))
  const lo=keys[0][0],hi=keys[keys.length-1][0]
  return sheet(steps(from,to,n),steps(lo,hi,m),(u,v)=>{
    const [rx,rz,cx,cz]=curve(Math.min(hi,Math.max(lo,v))).slice()
    return [cx+Math.max(rx,.0005)*Math.sin(u),v,cz+Math.max(rz,.0005)*Math.cos(u)]
  },{h:.01,k:.004})
}
// Round and egg-shaped things.
export const egg=(x,y,z,rx,ry,rz,n=8,m=5)=>sheet(steps(0,TAU,n),steps(-Math.PI/2+.02,Math.PI/2-.02,m),
  (u,v)=>[x+rx*Math.cos(v)*Math.sin(u),y+ry*Math.sin(v),z+rz*Math.cos(v)*Math.cos(u)],{h:.01,k:.01})

// A repeatable stream of numbers, so that a bake never changes by itself.
export function dice(seed){
  return (a=0,b=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return a+(b-a)*(seed/4294967296)
  }
}
export const choose=(r,list)=>list[Math.min(list.length-1,Math.floor(r()*list.length))]
// Collects [finish, mesh] pairs. own() is short for a colour of the palette.
export class Kit{
  constructor(){this.parts=[]}
  add(finish,...meshes){for(const m of meshes)this.parts.push([finish,m]);return this}
  own(colour,mesh,shade=1){return this.add(F.OWN,ink(mesh,colour,shade))}
  special(code,number,mesh){return this.add(F.OWN,special(mesh,code,number))}
  all(parts){this.parts.push(...parts);return this}
  // The same things again somewhere else, turned about the vertical axis.
  put(kit,x=0,y=0,z=0,angle=0,scale=1){
    for(const [f,m] of kit.parts??kit){
      let c=m
      if(scale!==1)c=c.map(v=>{v[0]*=scale;v[1]*=scale;v[2]*=scale})
      if(angle)c=c.turned(1,angle)
      this.parts.push([f,c.moved(x,y,z)])
    }
    return this
  }
}
export {F}
