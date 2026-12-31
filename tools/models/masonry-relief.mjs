// Tools for walls with depth. Everything is in the frame of one bay: x from
// -2.6 to 2.6, y from -2 to 2 around the middle of the storey, z out of the
// wall, whose face is at FACE.
import {ShapeUtils,Vector2} from 'three'
import {Mesh,merge,unit,vertex} from '../../src/game/automotive-mesh.js'

export const FACE=.18,HALF=2.6
// Texture coordinates of a place in the bay. A hair inside the edges, where
// the next bay would begin.
export const place=(x,y)=>[Math.min(.9995,Math.max(.0005,x/5.2+.5)),Math.min(.9995,Math.max(.0005,y/4+.5))]
const at=(x,y,z,n)=>vertex([x,y,z],n,...place(x,y))
export const flat=(a,b,c,d,n)=>{const m=new Mesh();m.quad(...[a,b,c,d].map(p=>at(...p,n)));return m}

const cuts=(list,lo,hi)=>[...new Set([lo,hi,...list].map(x=>+x.toFixed(4)))].filter(x=>x>=lo&&x<=hi).sort((a,b)=>a-b)
// A wall of rectangles at different depths. fields: [x0,x1,y0,y1,z], the last
// one that covers a spot wins. With `hole` the field has sides down to z, but
// no floor. lines: further cuts, for occlusion to live on. Neighbours share all
// their corners, so nothing glints through.
export function relief({x=[-HALF,HALF],y=[-2,2],z=FACE,fields=[],lines=[[],[]]}){
  const xs=cuts([...lines[0],...fields.flatMap(f=>[f[0],f[1]])],...x),ys=cuts([...lines[1],...fields.flatMap(f=>[f[2],f[3]])],...y)
  const mesh=new Mesh(),spot=(i,j)=>{
    const u=(xs[i]+xs[i+1])/2,v=(ys[j]+ys[j+1])/2
    let out={z,hole:false}
    for(const [x0,x1,y0,y1,depth,hole] of fields)if(u>x0&&u<x1&&v>y0&&v<y1)out={z:depth,hole:!!hole}
    return out
  }
  const grid=xs.slice(1).map((_,i)=>ys.slice(1).map((_,j)=>spot(i,j)))
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
    const a=grid[i][j],[x0,x1,y0,y1]=[xs[i],xs[i+1],ys[j],ys[j+1]],right=grid[i+1]?.[j],up=grid[i][j+1]
    if(!a.hole)mesh.add(flat([x0,y0,a.z],[x1,y0,a.z],[x1,y1,a.z],[x0,y1,a.z],[0,0,1]))
    if(right&&right.z!==a.z)mesh.add(flat([x1,y0,a.z],[x1,y1,a.z],[x1,y1,right.z],[x1,y0,right.z],[Math.sign(a.z-right.z),0,0]))
    if(up&&up.z!==a.z)mesh.add(flat([x0,y1,a.z],[x1,y1,a.z],[x1,y1,up.z],[x0,y1,up.z],[0,Math.sign(a.z-up.z),0]))
  }
  return mesh
}

// A moulding along x. outline: [out, up] pairs from the wall below around the
// front to the wall above, out measured from the face. Sharp turns stay sharp.
export function moulding(outline,x0,x1,{caps=true,crease=.72,steps=1}={}){
  const mesh=new Mesh(),normals=outline.slice(1).map(([z,y],i)=>{const [a,b]=outline[i];return unit(0,z-a,-(y-b))})
  const lit=normals.map(n=>n.map(v=>-v))
  const soft=(i,k)=>{
    const a=lit[i],b=lit[k]
    return b&&a[1]*b[1]+a[2]*b[2]>crease?unit(0,a[1]+b[1],a[2]+b[2]):a
  }
  for(let i=0;i<outline.length-1;i++){
    const [z0,y0]=outline[i],[z1,y1]=outline[i+1],a=soft(i,i-1),b=soft(i,i+1)
    for(let s=0;s<steps;s++){
      const u=x0+(x1-x0)*s/steps,v=x0+(x1-x0)*(s+1)/steps
      mesh.quad(at(u,y0,FACE+z0,a),at(v,y0,FACE+z0,a),at(v,y1,FACE+z1,b),at(u,y1,FACE+z1,b))
    }
  }
  if(caps){
    const points=outline.map(([z,y])=>new Vector2(z,y)),list=ShapeUtils.isClockWise(points)?points.slice().reverse():points
    for(const [i,j,k] of ShapeUtils.triangulateShape(list,[]))for(const [x,s] of [[x0,-1],[x1,1]])
      mesh.tri(...[i,j,k].map(n=>at(x,list[n].y,FACE+list[n].x,[s,0,0])))
  }
  return mesh
}
// A box between two corners with a small bevel at the front edges only, or none.
export function brick(x0,x1,y0,y1,z0,z1,bevel=0){
  const mesh=new Mesh(),b=bevel,quad=(p,n)=>mesh.quad(...p.map(v=>at(...v,n)))
  quad([[x0+b,y0+b,z1],[x1-b,y0+b,z1],[x1-b,y1-b,z1],[x0+b,y1-b,z1]],[0,0,1])
  const side=z1-b
  if(b){
    const k=Math.SQRT1_2
    quad([[x0,y0,side],[x1,y0,side],[x1-b,y0+b,z1],[x0+b,y0+b,z1]],[0,-k,k])
    quad([[x0,y1,side],[x1,y1,side],[x1-b,y1-b,z1],[x0+b,y1-b,z1]],[0,k,k])
    quad([[x0,y0,side],[x0,y1,side],[x0+b,y1-b,z1],[x0+b,y0+b,z1]],[-k,0,k])
    quad([[x1,y0,side],[x1,y1,side],[x1-b,y1-b,z1],[x1-b,y0+b,z1]],[k,0,k])
  }
  quad([[x0,y0,z0],[x1,y0,z0],[x1,y0,side],[x0,y0,side]],[0,-1,0])
  quad([[x0,y1,z0],[x1,y1,z0],[x1,y1,side],[x0,y1,side]],[0,1,0])
  quad([[x0,y0,z0],[x0,y1,z0],[x0,y1,side],[x0,y0,side]],[-1,0,0])
  quad([[x1,y0,z0],[x1,y1,z0],[x1,y1,side],[x1,y0,side]],[1,0,0])
  return mesh
}
// The wall as the rooms see it. One flat sheet, as on every other panel.
export const inside=()=>flat([-HALF,-2,-FACE],[HALF,-2,-FACE],[HALF,2,-FACE],[-HALF,2,-FACE],[0,0,-1])
// Puts place() on meshes that come from elsewhere.
export const wrapped=mesh=>mesh.map(v=>{[v[6],v[7]]=place(v[0],v[1])})
export {merge}
