// Boxes, faceted cylinders and broken shards for the canvas fallback: each
// shape is turned into the flat faces that the renderer rasterizes.
import { vec, ID, MAT as M, EDGE, TAU } from './common.js'
import { paintMap } from './software-materials.js'
import {NORTH,CENTRAL,landAt,onNorthbank} from './world.js'
import {crowdShapes} from './crowd-mesh.js'
import {bounds} from './bake.js'
import {powerShapes} from './areas/power-lines.js'
import {refineryShapes} from './areas/refinery-shapes.js'
import {pierShapes} from './areas/pier-shapes.js'
import {airy} from './areas/docks-models.js'
import {airy as openwork} from './areas/works-models.js'
import {isWhole,standFor} from './areas/airport-rich.js'
import {TREES,TWINS,LEVELS,treeName} from './forest-mesh.js'
import {SOOT} from './forest-models.js'

export const sun=vec(.82,.38,-.57).normalize()
export const near=.065
export function shade(color,light,haze) {
  const l=light*(1-haze)
  return 0xff000000|Math.min(255,(color>>16)*l+183*haze)
      |(Math.min(255,(color>>8&255)*l+194*haze)<<8)
      |(Math.min(255,(color&255)*l+200*haze)<<16)
}

// Faces use the bit order x, y, z. Corners wind from upper left.
const sides=[
  [2,6,4,0],[7,3,1,5],[0,1,5,4],[2,3,7,6],[3,2,0,1],[6,7,5,4]
]
const basis=[vec(1,0,0),vec(0,1,0),vec(0,0,1)]
// Every part of a person reads better as a rounded stamp than as a box.
const rounded=new Set(['tyre','tyreFar','tyreTruck','tyreLug','rim','rimFar','rimTruck','barrel','drum','ferryWaist','rod','cone',...Object.keys(crowdShapes())])
const barrelSide=[0,1,2,3], capA=[0,1,4,0], capB=[2,3,5,2]
const ring=Array.from({length:16},(_,i)=>vec(Math.cos(TAU*i/16),0,Math.sin(TAU*i/16)))

// Six-sided convex profiles keep a sheared edge at street scale without
// tessellating the full 3D fracture mesh in the compatibility rasterizer.
const chipped={
  slabA:[[-.98,-.84],[.53,-.94],[.97,-.4],[.74,.65],[.28,.97],[-.94,.39]],
  slabB:[[-.8,-.52],[-.22,-.96],[.91,-.77],[.98,.28],[.28,.92],[-.96,.68]],
  rock:[[-.93,-.33],[-.36,-.97],[.79,-.67],[.98,.15],[.3,.96],[-.72,.63]],
  glass:[[-.94,-.68],[.33,-.94],[.98,-.28],[.6,.59],[-.39,.97],[-.78,.41]]
}
const facets=Array.from({length:6},(_,i)=>[i,(i+1)%6,(i+1)%6+6,i+6])
const crowns=[[[0,1,2,3],[0,3,4,5]],[[6,7,8,9],[6,9,10,11]]]

// The same faceted cylinders are used for wheels, water tanks, tapered
// trunks and metal coils. Project their local axes once per ring.
export function drawRound(renderer,s,color,mat,shape,steps){
  const {center,xyz,direction,corners:c}=renderer
  const [x,y,z]=renderer.axes
  const conical=shape==='cone', top=conical?0:mat===M.BARK?.52:1
  const point=(i,a,b,h,r)=>{
    const v=c[i]
    v.x=center.x+y.x*h+(x.x*a+z.x*b)*r
    v.y=center.y+y.y*h+(x.y*a+z.y*b)*r
    v.z=center.z+y.z*h+(x.z*a+z.z*b)*r
  }
  point(4,0,0,1,0);point(5,0,0,-1,0)
  const cap=xyz.dot(direction[1])<0?capA:capB
  const keyX=direction[0].dot(sun),keyZ=direction[2].dot(sun)
  const viewX=direction[0].dot(xyz),viewZ=direction[2].dot(xyz)
  const device=mat===M.DEVICE || mat===M.WIRE
  const fn=mat===M.GLOW?1.42:device?.82:.7
  const end=shade(color,fn+(cap===capA?1:-1)*direction[1].y*.31,renderer.fog)
  const step=ring.length/steps
  for(let i=0;i<ring.length;i+=step){
    const a=ring[i], b=ring[(i+step)%ring.length]
    point(0,a.x,a.z,1,top);point(3,a.x,a.z,-1,1)
    point(1,b.x,b.z,1,top);point(2,b.x,b.z,-1,1)
    const nx=(a.x+b.x)*.5,nz=(a.z+b.z)*.5
    if(conical || nx*viewX+nz*viewZ<-s.x*.45){
      const key=keyX*nx+keyZ*nz,up=direction[0].y*nx+direction[2].y*nz
      const gloss=mat===M.METAL||device ? Math.max(0,1-Math.abs(key-.35)*9)*.54:0
      const l=fn+up*.29+key*.28+gloss
      if(mat===M.BARK||mat===M.WOOD){
        renderer.face(barrelSide,0,mat===M.BARK?renderer.bark:renderer.wood,36,256,0,l,i*13)
      }else renderer.face(barrelSide,shade(color,l,renderer.fog))
    }
    if(!conical || cap===capB)renderer.face(cap,end)
  }
}
export function paintCoat(renderer,color,vehicle=false){
  const key=vehicle?color+0x1000000:color
  if(!renderer.coats.has(key))renderer.coats.set(key,paintMap(color,vehicle))
  return renderer.coats.get(key)
}
export function drawShard(renderer,s,color,rim){
  const {center,xyz,direction,corners}=renderer
  const [x,y,z]=renderer.axes,[u,v,w]=direction
  const top=rim===chipped.rock?.61:1,bottom=rim===chipped.rock?1:.86
  const vx=xyz.dot(u),vy=xyz.dot(v),vz=xyz.dot(w)
  for(let i=0;i<12;i++){
    const a=rim[i%6],size=i<6?top:bottom
    const sx=a[0]*size,sy=i<6?1:-1,sz=a[1]*size
    const c=corners[i]
    c.x=center.x+x.x*sx+y.x*sy+z.x*sz
    c.y=center.y+x.y*sx+y.y*sy+z.y*sz
    c.z=center.z+x.z*sx+y.z*sy+z.z*sz
  }
  const sign=vy<0?1:-1
  if(Math.abs(vy)>s.y*.5){
    const end=shade(color,.62+Math.max(0,sign*v.dot(sun))*.52+v.y*sign*.23,renderer.fog)
    for(const face of crowns[sign<0?1:0])renderer.face(face,end)
  }
  const lx=u.dot(sun),ly=v.dot(sun),lz=w.dot(sun)
  for(let i=0;i<6;i++){
    const a=rim[i],b=rim[(i+1)%6]
    const nx=(b[1]-a[1])*s.z,nz=(a[0]-b[0])*s.x
    const edge=(a[0]*s.x*nx+a[1]*s.z*nz)*.5
    const ny=(bottom-top)*edge/s.y
    if(vx*nx+vy*ny+vz*nz+edge*(top+bottom)*.5>=0)continue
    const light=(.56*Math.max(0,lx*nx+ly*ny+lz*nz)+.21*(u.y*nx+v.y*ny+w.y*nz))/Math.hypot(nx,ny,nz)
    renderer.face(facets[i],shade(color,.62+light,renderer.fog))
  }
}
// The plates of a round tank or tower are modelled in the box of the whole ring.
// Here each of them is the box that it fills by itself.
const ASIDE=.25            // from the middle of the ring, in shares of its width
let plates=null
const plate=vec(),width=vec()
const ringPlates=()=>{
  const list=new Map(Object.entries({...powerShapes(),...refineryShapes()}).map(([name,mesh])=>[name,bounds(mesh)])
    .filter(([,{p}])=>Math.max(Math.abs(p.x),Math.abs(p.z))>ASIDE))
  // The baked walls of the oil tanks fill the same places as the plain plates.
  for(const n of [4,8])list.set('tankWall'+n,list.get('worksPlate'+n))
  return list
}
// A big wheel is mostly air, and the box around it would be a wall. It is drawn
// by its own triangles. `axes` are half as long as the box.
let hollow=null
const wheelMeshes=()=>new Map(Object.entries(pierShapes().shapes).filter(([name])=>name.startsWith('wheel')))
const triangle=[0,1,2,2]
function drawMesh(renderer,mesh,color){
  const {center,axes:[x,y,z],corners:[a,b,c]}=renderer
  for(let i=0;i<mesh.length;i+=24){
    for(let n=0;n<3;n++){
      const o=i+n*8,u=mesh[o]*2,v=mesh[o+1]*2,w=mesh[o+2]*2,to=n===0?a:n===1?b:c
      to.x=center.x+x.x*u+y.x*v+z.x*w
      to.y=center.y+x.y*u+y.y*v+z.y*w
      to.z=center.z+x.z*u+y.z*v+z.z*w
    }
    const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z
    // The far side of every bar is hidden by the near one.
    if((uy*vz-uz*vy)*a.x+(uz*vx-ux*vz)*a.y+(ux*vy-uy*vx)*a.z>=0)continue
    renderer.face(triangle,color)
  }
}
// A whole tree of the forest is a cone here, and a burnt one its bare stem.
const green=new Set(),burnt=new Set(),STEM=.1
for(const name of TREES)for(let twin=0;twin<TWINS;twin++)for(const level in LEVELS){
  green.add(treeName(name,twin,level))
  burnt.add(treeName(name,twin,level,true))
}
// As a box, what hangs at a window would shut it.
const drapes=new Set(['curtains','blind'])
export function drawBox(renderer,p,s,q,color,mat=0,param=0,shape='box'){
  // A thing at the airport is drawn from its boxes here, not from the close-up of the whole.
  if(drapes.has(shape)||airy(shape)||openwork(shape)||isWhole(shape))return
  shape=standFor[shape]??shape
  const own=(plates??=ringPlates()).get(shape)
  if(own){
    p=plate.copy(own.p).multiply(s).applyQuaternion(q).add(p)
    s=width.copy(own.s).multiply(s)
  }
  if(green.has(shape))shape='cone'
  else if(burnt.has(shape)){
    shape='cone'
    color=SOOT
    s=width.set(s.x*STEM,s.y,s.z*STEM)
  }
  const rel=renderer.xyz.subVectors(p,renderer.eye)
  const center=renderer.project(rel,renderer.center)
  const radius=(s.x+s.y+s.z)*.5
  if(!renderer.visible(center,radius)||radius*renderer.f<center.z*.52)return
  const {axes,direction,corners}=renderer
  renderer.fog=mat===M.ROAD ? 0 : Math.min(.84,Math.max(0,center.z*.00127-.022))
  for(let k=0;k<3;k++){
    const n=direction[k].copy(basis[k]).applyQuaternion(q)
    renderer.project(n,axes[k]).multiplyScalar(.5*(k===0?s.x:k===1?s.y:s.z))
  }
  const mesh=(hollow??=wheelMeshes()).get(shape)
  if(mesh)return drawMesh(renderer,mesh,shade(color,mat===M.GLOW?1.36:.8,renderer.fog))
  if(rounded.has(shape)){
    const size=s.x*renderer.f/Math.max(.015,center.z)
    if(size>5)return renderer.round(s,color,mat,shape,size>42?16:8)
  }
  if(chipped[shape]&&radius*renderer.f>center.z*4&&s.y>0)return renderer.shard(s,color,chipped[shape])
  const [x,y,z]=axes,greenhouse=shape==='cabin'||shape?.includes('Glass')
  for(let i=0;i<8;i++){
    const taper=greenhouse&&(i&2)
    const sx=(i&1?1:-1)*(taper?.84:1),sy=(i&2)?1:-1,sz=(i&4?1:-1)*(taper?.67:1)
    const r=corners[i]
    r.x=center.x+x.x*sx+y.x*sy+z.x*sz
    r.y=center.y+x.y*sx+y.y*sy+z.y*sz
    r.z=center.z+x.z*sx+y.z*sy+z.z*sz
  }
  if(mat===-1){
    renderer.cut=renderer.earth.active?renderer.earth:null
    renderer.face(sides[3],0,renderer.shadow,64,64)
    renderer.cut=null
    return
  }
  // Only the two islands have a picture of their ground. The other shores get
  // plain colours.
  const land=mat===M.ROAD||mat===M.PAVING?landAt(p.x,p.z):null,plain=!!land&&land!==CENTRAL&&land!==NORTH
  if(mat===M.ROAD&&!plain){
    const map=onNorthbank(p.x,p.z)&&renderer.northRoad||renderer.road
    renderer.face(sides[3],0,map,map.w,map.h)
    return
  }
  if(mat===M.TREE){renderer.face(sides[5],0,renderer.leaf,renderer.leaf.w,renderer.leaf.h,0,.66+.07*param);return}
  for(let k=0;k<3;k++){
    const n=direction[k], facing=n.dot(rel)
    if(Math.abs(facing)<(k===0?s.x:k===1?s.y:s.z)*.5)continue
    const sign=facing<0?1:-1, side=sides[2*k+(sign>0?1:0)]
    const diffuse=n.dot(sun)*sign,up=n.y*sign
    let l=.66+Math.max(0,diffuse)*.57+up*.23
    if(mat===M.GLOW||mat===31)l=1.36
    if(mat===M.DEVICE ||mat===M.WIRE)l+=.16
    if(mat===M.SIGN && k===2 && renderer.labels[param]){
      renderer.face(side,0,renderer.labels[param],256,48,0,1.33)
    }else if(mat===M.PAVING&&k===1&&!plain){
      const scale=renderer.road.w/(EDGE*2)
      const bank=onNorthbank(p.x,p.z)&&renderer.northRoad?NORTH:CENTRAL
      renderer.face(side,0,bank===NORTH?renderer.northRoad:renderer.road,s.x*scale,s.z*scale,
        (p.z-bank.top-s.z*.5)*scale,1,(p.x-bank.left-s.x*.5)*scale)
    }else if(mat===M.GRASS&&k===1){
      renderer.face(side,0,renderer.grass,256,256,0,1.23)
    }else if(mat===M.DECO&&k!==1){
      renderer.face(side,0,renderer.deco,(k===2?s.x:s.z)*25,s.y*20,0,.93+.42*diffuse)
    }else if(mat===M.WOOD||mat===M.BRICK){
      renderer.face(side,0,mat===M.WOOD?renderer.wood:renderer.brick,256,256,0,l)
    }else if((mat===M.DEVICE ||mat===M.WIRE) && s.x+s.y+s.z>.135){
      renderer.face(side,0,renderer.coat(color),96,96,0,l)
    }else if(mat===M.CAB || shape==='cabin'){
      renderer.face(side,0,renderer.coat(color,true),96,96,0,l)
    }else if(mat===M.CONCRETE && s.y>.5 && center.z<62){
      renderer.face(side,0,renderer.stone,256,256,0,l*(.4+(color&255)/265))
    }else if(mat===M.FAR && k!==1 && param<6){
      renderer.face(side,0,renderer.walls[param%6],384,Math.min(1024,s.y*7),0,.87+.38*diffuse)
    }else if(mat>=M.FACADE && mat<M.ROOF && k!==1 && (s.z>2||k===2)){
      const width=k===2?s.x:s.z
      const first=param%64
      const power=shape==='span'||shape==='releasedPane'?.8:1
      if(first===0 && s.y<=4.05 && center.z<110){
        const index=Math.abs(Math.floor(p.x*.62+p.z*.89))%renderer.stores.length
        renderer.face(side,0,renderer.stores[index],384,256,0,.95+.18*diffuse)
      }else if(param>=64){
        renderer.face(side,0,renderer.brick,width/5.2*128,s.y*20,Math.max(0,960-first*80-s.y*20),power*(.97+.39*diffuse))
      }else{
        const glint=Math.max(0,1-Math.abs(renderer.forward.dot(sun)-2*n.dot(renderer.forward)*diffuse*sign-.98)*9)
        renderer.face(side,0,renderer.walls[mat-M.FACADE],width/5.2*64,s.y*8,
          Math.max(0,1024-first*32-s.y*8),power*(.96+.34*diffuse)+.39*glint)
      }
    }else if(k===1&&sign<0&&shape==='span'){
      renderer.face(side,shade(0x756d62,l,renderer.fog))
    }else if(k===1 && mat>=M.FACADE && mat<=M.ROOF && s.x>12){
      renderer.face(side,0,renderer.roof,384,384,0,1)
    }else if(k!==1 && mat===M.LOUVER && s.x>1){
      renderer.face(side,0,renderer.louver,320,s.y*40,0,l)
    }else renderer.face(side,shade(color,l,renderer.fog))
  }
}
