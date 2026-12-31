// Canvas fallback for browsers without WebGL 2. Uses the simulation's actual
// geometry and effects. Depth and UVs are interpolated in reciprocal space.
import { vec, quat, ID, MAT as M, H, EDGE, TAU, cssColor } from './common.js'
import { surface, terrain, materials, paintMap } from './software-materials.js'
import { foundationParts, ruinParts } from './ruin-model.js'
import {displayed} from './motion.js'
import {eachAfloat} from './fleet-motion.js'
import {CENTRAL,NORTH,onNorthbank} from './world.js'
import {CraterMesh} from './crater-mesh.js'
import {crowdShapes} from './crowd-mesh.js'
import {CLEARED} from '../render/visor.js'

const origin=vec(), sun=vec(.82,.38,-.57).normalize()
const near=.065
const panelCounts=[3,2,2,3,2,4],frameWidths=[.053,.05,.22,.11,.21,.074]
const temp=vec(), turn=quat(), shadowSize=vec(), trunk=vec(), vertical=vec(0,1,0)
function shade(color,light,haze) {
  const l=light*(1-haze)
  return 0xff000000|Math.min(255,(color>>16)*l+183*haze)
      |(Math.min(255,(color>>8&255)*l+194*haze)<<8)
      |(Math.min(255,(color&255)*l+200*haze)<<16)
}

// Faces use the bit order x, y, z. Corners wind from upper left.
const sides=[
  [2,6,4,0],[7,3,1,5],[0,1,5,4],[2,3,7,6],[3,2,0,1],[6,7,5,4]
]
const vertex=()=>({x:0,y:0,z:0,u:0,v:0})
const basis=[vec(1,0,0),vec(0,1,0),vec(0,0,1)]
// Every part of a person reads better as a rounded stamp than as a box.
const rounded=new Set(['tyre','tyreFar','rim','rimFar','barrel','drum','rod','cone',...Object.keys(crowdShapes())])
const barrelSide=[0,1,2,3], capA=[0,1,4,0], capB=[2,3,5,2], triangle=[0,1,2,2]
const ring=Array.from({length:16},(_,i)=>vec(Math.cos(TAU*i/16),0,Math.sin(TAU*i/16)))

// Collapse geometry changes only when another bay is removed. Draw an intact
// run with its real floor offset and material, but never seal a breached row
// with a block. All cached positions stay local to the moving section.
const spans=new WeakMap()
function spanModel(o){
  const cached=spans.get(o.parts)
  if(cached&&cached.hulls===o.hulls)return cached
  const parts=[],b=o.tower,half=o.s.y*.5
  let radius=o.s.length()*.5
  const merged=new Set()
  if(b&&o.layers)for(const h of o.hulls||[]){
    if(Math.abs(h.s.x-b.w)>.01||Math.abs(h.s.z-b.d)>.01)continue
    const first=Math.round((h.p.y+half-h.s.y*.5)/H)
    if(!o.layers[first]||o.layers[first].scar||o.layers[first].pitted)continue
    const end=first+Math.round(h.s.y/H)
    for(let i=first;i<end;i++)merged.add(i)
    parts.push({p:h.p,s:h.s,q:h.q||ID,shape:'span',mat:M.FACADE+b.style,color:b.shade,
      param:o.layers[first].f+(b.residential?64:0)})
  }
  for(const a of o.parts){
    const size=a.s.length()
    // Include the tops of masts and rooftop plant in the camera bound.
    radius=Math.max(radius,a.p.length()+.5*size)
    if(size<1.6||a.cosmetic&&!a.mount)continue
    const level=Math.floor((a.p.y+half)/H)
    if(!merged.has(level))parts.push(a)
  }
  for(const a of o.fractureParts||[])if(a.s.lengthSq()>8)parts.push(a)
  const model={parts,radius:radius+1,hulls:o.hulls}
  spans.set(o.parts,model)
  return model
}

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

export class SoftwareRenderer {
  constructor(canvas,images) {
    this.canvas=canvas
    this.ctx=canvas.getContext('2d',{alpha:false})
    this.images=images
    Object.assign(this,materials(images))
    this.coats=new Map()
    this.earth=new CraterMesh()
    this.corners=Array.from({length:12},vertex)
    this.poly=Array.from({length:6},vertex)
    this.axes=[vec(),vec(),vec()]
    this.direction=[vec(),vec(),vec()]
    this.center=vec()
    this.xyz=vec()
    this.fog=0
    // Mineral dust is lighter than fuel smoke. Retain the same alpha and
    // noise field, tinting the sunlit slopes just once at texture load.
    const dust=surface(this.smoke.width,this.smoke.height)
    dust.drawImage(this.smoke,0,0)
    dust.globalCompositeOperation='source-atop'
    const tint=dust.createLinearGradient(0,0,0,this.smoke.height)
    tint.addColorStop(0,'#ffe4bfa6')
    tint.addColorStop(1,'#c7aa926b')
    dust.fillStyle=tint
    dust.fillRect(0,0,this.smoke.width,this.smoke.height)
    this.dust=dust.canvas
  }
  resize(quality) {
    const {width,height}=this.canvas
    const scale=Math.min(1,Math.sqrt((quality==='high'?690000:quality==='medium'?445000:265000)/(width*height)))
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
    if(this.w===w&&this.h===h)return
    this.w=w;this.h=h
    this.frame=surface(w,h)
    this.image=this.frame.createImageData(w,h)
    this.buffer=new Uint32Array(this.image.data.buffer)
    this.depth=new Float32Array(w*h)
    this.roomDepth=new Float32Array(w*h)
    this.windowId=new Uint16Array(w*h)
    this.fixed={eye:vec(),q:quat(),color:new Uint32Array(w*h),depth:new Float32Array(w*h)}
    this.vignette=this.ctx.createRadialGradient(w/2,h/2,.27*Math.min(w,h),w/2,h/2,.56*Math.hypot(w,h))
    this.vignette.addColorStop(0,'#00000000')
    this.vignette.addColorStop(1,'#0213295c')
  }
  camera(eye,q,fov){
    this.eye=eye
    this.right=vec(1,0,0).applyQuaternion(q)
    this.up=vec(0,1,0).applyQuaternion(q)
    this.forward=vec(0,0,-1).applyQuaternion(q)
    this.f=this.h*.5/Math.tan(fov*Math.PI/360)
    this.sx=this.w/(2*this.f);this.sy=this.h/(2*this.f)
  }
  project(p,v){
    v.x=p.dot(this.right);v.y=-p.dot(this.up);v.z=p.dot(this.forward)
    return v
  }
  visible(v,r){
    return v.z+r>near && Math.abs(v.x)<v.z*this.sx+r*(1+this.sx) && Math.abs(v.y)<v.z*this.sy+r*(1+this.sy)
  }
  // Sutherland-Hodgman clipping before the perspective divide allows the
  // player to fly through a damaged wall or stand next to a tall facade.
  face(side,color,map=null,u=1,v=1,offset=0,light=1,start=0) {
    const {corners,poly,w,h,f}=this
    let a=corners[side[3]],n=0
    a.u=start;a.v=offset+v
    for(let i=0;i<4;i++){
      const b=corners[side[i]]
      b.u=i===1||i===2?start+u:start;b.v=i<2?offset:offset+v
      if((a.z<near)!==(b.z<near)){
        const t=(near-a.z)/(b.z-a.z),p=poly[n++]
        p.x=a.x+(b.x-a.x)*t;p.y=a.y+(b.y-a.y)*t;p.z=near
        p.u=a.u+(b.u-a.u)*t;p.v=a.v+(b.v-a.v)*t
      }
      if(b.z>=near){
        const p=poly[n++]
        p.x=b.x;p.y=b.y;p.z=b.z;p.u=b.u;p.v=b.v
      }
      a=b
    }
    if(n<3)return
    let minX=w,maxX=0,minY=h,maxY=0
    for(let i=0;i<n;i++){
      const p=poly[i],z=1/p.z
      p.x=p.x*z*f+w*.5;p.y=p.y*z*f+h*.5;p.z=z
      p.u*=z;p.v*=z
      minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x)
      minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y)
    }
    if(minX>=w||maxX<0||minY>=h||maxY<0)return
    if(Math.ceil(minX-.5)>=Math.ceil(maxX-.5)||Math.ceil(minY-.5)>=Math.ceil(maxY-.5))return
    // Choose a prefiltered level once per polygon rather than sampling several
    // texels per pixel. This also keeps distant window grids from shimmering.
    let texel=1
    if(map?.mip){
      const ratio=(maxX-minX+maxY-minY)/Math.max(1,u+v)
      while(map.mip && ratio<texel*.62){texel*=.5;map=map.mip}
    }
    const pixels=this.buffer,depth=this.depth
    const texture=map?.data,tw=map?.w,th=map?.h
    const shadow=map?.shadow
    const wrap=map && (u+start>map.w/texel+.001 || v+offset>map.h/texel+.001)
    const detail=(map===this.road||map&&map===this.northRoad)&&this.eye.y<28?(start?this.pavers:this.gravel):null
    const haze=this.fog,scale=light*(1-haze)
    const cut=this.cut,eye=this.eye,fw=this.forward,rt=this.right,up=this.up
    const limit=Math.min(h,Math.ceil(maxY-.5))
    for(let y=Math.max(0,Math.ceil(minY-.5));y<limit;y++) {
      let x0=Infinity,x1=-Infinity,z0=0,z1=0,u0=0,u1=0,v0=0,v1=0
      let prev=poly[n-1]
      for(let i=0;i<n;i++){
        const next=poly[i]
        if((prev.y>y+.5)!==(next.y>y+.5)){
          const t=(y+.5-prev.y)/(next.y-prev.y)
          const x=prev.x+(next.x-prev.x)*t
          const z=prev.z+(next.z-prev.z)*t
          const u=prev.u+(next.u-prev.u)*t,v=prev.v+(next.v-prev.v)*t
          if(x<x0){x0=x;z0=z;u0=u;v0=v}
          if(x>x1){x1=x;z1=z;u1=u;v1=v}
        }
        prev=next
      }
      const left=Math.max(0,Math.ceil(x0-.5)),right=Math.min(w,Math.ceil(x1-.5))
      if(left>=right)continue
      const step=1/(x1-x0),dz=(z1-z0)*step,du=(u1-u0)*step,dv=(v1-v0)*step
      const shift=left+.5-x0
      let z=z0+dz*shift,tx=u0+du*shift,ty=v0+dv*shift
      if(this.room){
        this.glassSpan(y,left,right,z,dz,color)
        continue
      }
      if(this.driverWindow){
        // Keep only the nearest cabin fragment behind this car's glazing.
        // The metal frame and a closer car both mask the occupant.
        for(let i=y*w+left,end=y*w+right;i<end;i++,z+=dz){
          if(this.windowId[i]!==this.driverWindow||z>depth[i]||z<=this.roomDepth[i])continue
          this.roomDepth[i]=z
          const tint=pixels[i],alpha=this.driverAlpha,glass=1-.55*alpha
          pixels[i]=0xff000000|((tint&255)*glass+(color&255)*.45*alpha)|
            (((tint>>8&255)*glass+(color>>8&255)*.46*alpha)<<8)|
            (((tint>>16&255)*glass+(color>>16&255)*.48*alpha)<<16)
        }
        continue
      }
      for(let i=y*w+left,end=y*w+right;i<end;i++,z+=dz,tx+=du,ty+=dv){
        if(z<=depth[i])continue
        if(this.fading && (((i-y*w)*29+y*17)&63)>=this.fading)continue
        if(cut){
          // Reproject only road, sidewalk and water pixels. This also cuts
          // markings and the ocean plane where a pit is below sea level.
          const dx=(i-y*w+.5-w*.5)/f,dy=(h*.5-y-.5)/f
          if(cut.covers(eye.x+(fw.x+rt.x*dx+up.x*dy)/z,eye.z+(fw.z+rt.z*dx+up.z*dy)/z))continue
        }
        if(texture){
          const sample=texel/z
          const S=tx*sample,T=ty*sample
          const c=wrap ? texture[((T|0)%th)*tw+((S|0)%tw)] : texture[(T|0)*tw+(S|0)]
          if(!c)continue
          if(shadow){
            const old=pixels[i],fade=1-(c>>>24)*.003
            pixels[i]=0xff000000|((old&255)*fade)|(((old>>8&255)*fade)<<8)|(((old>>16&255)*fade)<<16)
            continue
          }
          const l=detail && z>.033 ? scale*detail[((T*16)&511)*512+((S*16)&511)] : scale
          pixels[i]=0xff000000|Math.min(255,(c&255)*l+183*haze)
            |(Math.min(255,(c>>8&255)*l+194*haze)<<8)
            |(Math.min(255,(c>>16&255)*l+200*haze)<<16)
        }else pixels[i]=color
        if(this.masking){
          this.windowId[i]=this.windshield
          if(this.windshield)this.roomDepth[i]=0
        }
        depth[i]=z
      }
    }
  }
  // The same faceted cylinders are used for wheels, water tanks, tapered
  // trunks and metal coils. Project their local axes once per ring.
  round(s,color,mat,shape,steps) {
    const {center,xyz,direction,corners:c}=this
    const [x,y,z]=this.axes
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
    const end=shade(color,fn+(cap===capA?1:-1)*direction[1].y*.31,this.fog)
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
          this.face(barrelSide,0,mat===M.BARK?this.bark:this.wood,36,256,0,l,i*13)
        }else this.face(barrelSide,shade(color,l,this.fog))
      }
      if(!conical || cap===capB)this.face(cap,end)
    }
  }
  coat(color,vehicle=false){
    const key=vehicle?color+0x1000000:color
    if(!this.coats.has(key))this.coats.set(key,paintMap(color,vehicle))
    return this.coats.get(key)
  }
  shard(s,color,rim){
    const {center,xyz,direction,corners}=this
    const [x,y,z]=this.axes,[u,v,w]=direction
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
      const end=shade(color,.62+Math.max(0,sign*v.dot(sun))*.52+v.y*sign*.23,this.fog)
      for(const face of crowns[sign<0?1:0])this.face(face,end)
    }
    const lx=u.dot(sun),ly=v.dot(sun),lz=w.dot(sun)
    for(let i=0;i<6;i++){
      const a=rim[i],b=rim[(i+1)%6]
      const nx=(b[1]-a[1])*s.z,nz=(a[0]-b[0])*s.x
      const edge=(a[0]*s.x*nx+a[1]*s.z*nz)*.5
      const ny=(bottom-top)*edge/s.y
      if(vx*nx+vy*ny+vz*nz+edge*(top+bottom)*.5>=0)continue
      const light=(.56*Math.max(0,lx*nx+ly*ny+lz*nz)+.21*(u.y*nx+v.y*ny+w.y*nz))/Math.hypot(nx,ny,nz)
      this.face(facets[i],shade(color,.62+light,this.fog))
    }
  }
  box(p,s,q,color,mat=0,param=0,shape='box'){
    const rel=this.xyz.subVectors(p,this.eye)
    const center=this.project(rel,this.center)
    const radius=(s.x+s.y+s.z)*.5
    if(!this.visible(center,radius)||radius*this.f<center.z*.52)return
    const {axes,direction,corners}=this
    this.fog=mat===M.ROAD ? 0 : Math.min(.84,Math.max(0,center.z*.00127-.022))
    for(let k=0;k<3;k++){
      const n=direction[k].copy(basis[k]).applyQuaternion(q)
      this.project(n,axes[k]).multiplyScalar(.5*(k===0?s.x:k===1?s.y:s.z))
    }
    if(rounded.has(shape)){
      const size=s.x*this.f/Math.max(.015,center.z)
      if(size>5)return this.round(s,color,mat,shape,size>42?16:8)
    }
    if(chipped[shape]&&radius*this.f>center.z*4&&s.y>0)return this.shard(s,color,chipped[shape])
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
      this.cut=this.earth.active?this.earth:null
      this.face(sides[3],0,this.shadow,64,64)
      this.cut=null
      return
    }
    if(mat===M.ROAD){
      const map=onNorthbank(p.x,p.z)&&this.northRoad||this.road
      this.face(sides[3],0,map,map.w,map.h)
      return
    }
    if(mat===M.TREE){this.face(sides[5],0,this.leaf,this.leaf.w,this.leaf.h,0,.66+.07*param);return}
    for(let k=0;k<3;k++){
      const n=direction[k], facing=n.dot(rel)
      if(Math.abs(facing)<(k===0?s.x:k===1?s.y:s.z)*.5)continue
      const sign=facing<0?1:-1, side=sides[2*k+(sign>0?1:0)]
      const diffuse=n.dot(sun)*sign,up=n.y*sign
      let l=.66+Math.max(0,diffuse)*.57+up*.23
      if(mat===M.GLOW||mat===31)l=1.36
      if(mat===M.DEVICE ||mat===M.WIRE)l+=.16
      if(mat===M.SIGN && k===2 && this.labels[param]){
        this.face(side,0,this.labels[param],256,48,0,1.33)
      }else if(mat===M.PAVING&&k===1){
        const scale=this.road.w/(EDGE*2)
        const bank=onNorthbank(p.x,p.z)&&this.northRoad?NORTH:CENTRAL
        this.face(side,0,bank===NORTH?this.northRoad:this.road,s.x*scale,s.z*scale,
          (p.z-bank.top-s.z*.5)*scale,1,(p.x-bank.left-s.x*.5)*scale)
      }else if(mat===M.GRASS&&k===1){
        this.face(side,0,this.grass,256,256,0,1.23)
      }else if(mat===M.DECO&&k!==1){
        this.face(side,0,this.deco,(k===2?s.x:s.z)*25,s.y*20,0,.93+.42*diffuse)
      }else if(mat===M.WOOD||mat===M.BRICK){
        this.face(side,0,mat===M.WOOD?this.wood:this.brick,256,256,0,l)
      }else if((mat===M.DEVICE ||mat===M.WIRE) && s.x+s.y+s.z>.135){
        this.face(side,0,this.coat(color),96,96,0,l)
      }else if(mat===M.CAB || shape==='cabin'){
        this.face(side,0,this.coat(color,true),96,96,0,l)
      }else if(mat===M.CONCRETE && s.y>.5 && center.z<62){
        this.face(side,0,this.stone,256,256,0,l*(.4+(color&255)/265))
      }else if(mat===M.FAR && k!==1 && param<6){
        this.face(side,0,this.walls[param%6],384,Math.min(1024,s.y*7),0,.87+.38*diffuse)
      }else if(mat>=M.FACADE && mat<M.ROOF && k!==1 && (s.z>2||k===2)){
        const width=k===2?s.x:s.z
        const first=param%64
        const power=shape==='span'||shape==='releasedPane'?.8:1
        if(first===0 && s.y<=4.05 && center.z<110){
          const index=Math.abs(Math.floor(p.x*.62+p.z*.89))%this.stores.length
          this.face(side,0,this.stores[index],384,256,0,.95+.18*diffuse)
        }else if(param>=64){
          this.face(side,0,this.brick,width/5.2*128,s.y*20,Math.max(0,960-first*80-s.y*20),power*(.97+.39*diffuse))
        }else{
          const glint=Math.max(0,1-Math.abs(this.forward.dot(sun)-2*n.dot(this.forward)*diffuse*sign-.98)*9)
          this.face(side,0,this.walls[mat-M.FACADE],width/5.2*64,s.y*8,
            Math.max(0,1024-first*32-s.y*8),power*(.96+.34*diffuse)+.39*glint)
        }
      }else if(k===1&&sign<0&&shape==='span'){
        this.face(side,shade(0x756d62,l,this.fog))
      }else if(k===1 && mat>=M.FACADE && mat<=M.ROOF && s.x>12){
        this.face(side,0,this.roof,384,384,0,1)
      }else if(k!==1 && mat===M.LOUVER && s.x>1){
        this.face(side,0,this.louver,320,s.y*40,0,l)
      }else this.face(side,shade(color,l,this.fog))
    }
  }

  releaseRun(){
    this.city=this.world=this.marks=this.order=this.road=this.northRoad=null
    this.trim=this.slabs=this.view=null
    this.coats.clear()
    this.earth=new CraterMesh()
    if(this.fixed)this.fixed.valid=false
  }
  prepare(city){
    this.city=city
    this.fixed.valid=false
    this.road=terrain(city,this.images)
    this.northRoad=city.expanded?terrain(city,this.images,NORTH):null
    this.world=city.fixed.filter(a=>a.fine?false:a.mat===M.FAR||a.p.y>.24||a.s.y>1||a.mat===M.GRASS||a.mat===M.PAVING||a.mat===M.ROAD||a.mat===M.WATER)
    this.marks=city.fixed.filter(a=>a.mat===M.MARK)
    this.trim=new WeakMap()
    this.slabs=new WeakMap()
    for(const b of city.towers)for(const row of b.rows){
      const parts=[]
      for(const tile of row.tiles)if(tile.wall)for(const a of tile.parts){
        if(a.mat<M.FACADE||a.mat>=M.ROOF)parts.push(a)
      }
      this.trim.set(row,parts)
    }
    this.order=city.towers.slice()
    this.previousEye=vec(1e6,0,0)
  }
  floor(b,row){
    // Coalesce surviving floor panels between holes. The floor is flat,
    // so distant faces can share a span without covering a missing tile.
    let cached=this.slabs.get(row)
    if(cached?.scar!==row.scar){
      const parts=[]
      for(let i=0;i<b.nx;i++)for(let j=0;j<b.nz;){
        const t=row.tiles[i*b.nz+j++]
        if(!t.alive)continue
        const first=j
        while(j<b.nz && row.tiles[i*b.nz+j].alive)j++
        const slab=t.slab, p=slab.p.clone(), s=slab.s.clone()
        const span=(j-first)*b.dz
        p.z+=span*.5
        s.z+=span
        parts.push({...slab,p,s})
      }
      cached={scar:row.scar,parts}
      this.slabs.set(row,cached)
    }
    for(const a of cached.parts)this.part(a)
  }
  earthSurface(){
    const tris=this.earth.surface.shapes.get('earth')?.array
    if(!tris)return
    const normal=this.direction[0],ab=this.direction[1],ac=this.direction[2]
    for(const range of this.earth.ranges){
      const mid=this.project(temp.subVectors(range.p,this.eye),this.center)
      if(!this.visible(mid,15))continue
      const haze=Math.min(.84,Math.max(0,mid.z*.00127-.022))
      for(let i=range.start*16;i<range.end*16;i+=16){
        const a=this.xyz.fromArray(tris,i).sub(this.eye)
        ab.fromArray(tris,i+4);ac.fromArray(tris,i+8)
        normal.crossVectors(ab,ac).normalize()
        if(a.dot(normal)>0)continue
        this.project(a,this.corners[0])
        this.project(temp.copy(a).add(ab),this.corners[1])
        this.project(temp.copy(a).add(ac),this.corners[2])
        const y=tris[i+1]+(ab.y+ac.y)/3
        const color=y>-.13?0x4b4744:y>-.52?0x817465:0x80684f
        const light=(.77+.53*normal.dot(sun)+.12*normal.y)*Math.max(.5,1+y*.049)
        this.face(triangle,shade(color,light,haze))
      }
    }
    for(const [shape,{array:v,count}] of this.earth.stones.shapes){
      for(let i=0;i<count*16;i+=16){
        temp.fromArray(v,i)
        if(temp.distanceToSquared(this.eye)>this.trimRange**2)continue
        this.box(temp,shadowSize.fromArray(v,i+4),turn.fromArray(v,i+8),0x6a645f,17,0,shape)
      }
    }
  }
  tower(b){
    let peak=b.top
    for(const a of b.crown)peak=Math.max(peak,a.p.y+a.s.y*.5)
    const center=vec(b.x,peak*.5,b.z)
    if(!this.visible(this.project(temp.subVectors(center,this.eye),this.center),peak*.5+22))return
    const size=vec(b.w,0,b.d)
    const range2=(this.eye.x-b.x)**2+(this.eye.z-b.z)**2
    const close=range2<this.detailRange**2
    if(!b.rows.length){
      const dist=range2+this.eye.y**2
      for(const a of foundationParts(b,dist<30**2?0:dist<this.detailRange**2?1:2))this.part(a)
      return
    }
    // An intact run costs one box. Only breached floors need their individual
    // wall panels, exposed slabs and inner columns.
    let first=0
    const run=end=>{
      if(end<=first)return
      center.y=b.base+(end+first)*H*.5
      size.y=(end-first)*H
      this.box(center,size,ID,end===b.rows.length?0x98989a:0x5c514b,M.FACADE+b.style,first+(b.residential?64:0))
    }
    for(const row of b.rows){
      const dist2=range2+(this.eye.y-row.f*H)**2
      if(!row.scar&&!row.pitted && (row.f!==0 || !close)){
        if(close && dist2<this.trimRange**2)for(const a of this.trim.get(row)){
          if(dist2>46**2 && (a.cosmetic||a.s.x+a.s.y+a.s.z<2))continue
          this.part(a)
        }
        continue
      }
      run(row.f)
      first=row.f+1
      const far=dist2>this.trimRange**2
      const merge=dist2>28**2
      if(merge)this.floor(b,row)
      for(const tile of row.tiles)if(tile.alive){
        if(!merge)this.part(tile.slab)
        for(const a of tile.parts){
          if(far && (a.cosmetic||a.detail||a.s.x+a.s.y+a.s.z<1.6))continue
          this.part(a)
        }
      }
    }
    run(b.rows.length)
    for(const a of b.crown){
      if(!close&&a.fadeTrim)continue
      this.part(a)
    }
  }
  // The compatibility path already has depth for the static city. Test the
  // perspective-correct hit on each pane before tinting it with the moving
  // figure. Neither the sky nor the foreground architecture is overwritten.
  glassSpan(y,left,right,z,dz,ink){
    const {w,h,f,forward,eye,up,room}=this
    const {p,nx,nz,style,brick,lobby}=room.bay
    const v=(h*.5-y-.5)/f
    const fx=forward.x+v*up.x,fy=forward.y+v*up.y,fz=forward.z+v*up.z
    const frame=brick?.339:lobby?.049:frameWidths[style]
    const count=brick?2:panelCounts[style]
    const weight=room.visibility*(lobby?.78:.599)
    for(let x=left;x<right;x++,z+=dz){
      const idx=y*w+x, front=this.depth[idx]
      if(z>=front||z<=this.roomDepth[idx])continue
      const u=(x+.5-w*.5)/f
      const dx=eye.x-p.x+(fx+u*this.right.x)/front
      const dzWorld=eye.z-p.z+(fz+u*this.right.z)/front
      const dy=eye.y-p.y+(fy+u*this.right.y)/front
      if(Math.abs(dx*nx+dzWorld*nz-.18)>.052||Math.abs(dy)>(brick?1.31:1.923))continue
      const cell=((dx*nz-dzWorld*nx)/5.2+.5)*count
      if(Math.abs(cell-Math.round(cell))<frame*.51)continue
      this.roomDepth[idx]=z
      const old=this.buffer[idx], keep=1-weight
      this.buffer[idx]=0xff000000|((old&255)*keep+(ink&255)*weight)|
        (((old>>8&255)*keep+(ink>>8&255)*weight)<<8)|(((old>>16&255)*keep+(ink>>16&255)*weight)<<16)
    }
  }
  part(a){
    this.box(a.p,a.s,a.q,a.color,a.mat,Math.floor(a.param),a.shape)
  }
  object(o){
    const p=this.project(temp.subVectors(o.p,this.eye),this.center)
    const span=o.kind==='falling'?spanModel(o):null
    if(!this.visible(p,span?.radius??(o.s.x+o.s.y+o.s.z)*.5+3))return
    const distance=p.z
    if(span&&distance>this.detailRange+Math.min(42,span.radius*.75)){
      for(const a of span.parts){
        turn.multiplyQuaternions(o.q,a.q)
        temp.copy(a.p).applyQuaternion(o.q).add(o.p)
        this.box(temp,a.s,turn,a.color,a.mat,Math.floor(a.param),a.releasedBay!=null?'releasedPane':a.shape)
      }
      return
    }
    const far=distance>this.detailRange+10
    // Aircraft bring a list of plain shapes and are seen against the sky.
    const minimum=o.plain?0:far?3:distance>this.trimRange*.7?.85:0
    if(!span&&!o.rubble&&!o.active&&!o.plain&&distance>188&&o.kind!=='boat')return
    if((o.vehicle||o.military)&&o.p.y<4&&!far){
      const yaw=Math.atan2(2*(o.q.y*o.q.w+o.q.x*o.q.z),1-2*(o.q.y*o.q.y+o.q.x*o.q.x))
      turn.setFromAxisAngle(vertical,yaw)
      temp.set(o.p.x-.19,.041,o.p.z+.16)
      shadowSize.set(o.s.x*1.65,.018,o.s.z*1.43)
      this.box(temp,shadowSize,turn,0,-1)
    }
    let leaves=false
    const cabin=distance<20&&!o.cabinObscured&&!o.wrecked&&o.cabin
    this.masking=cabin
    for(const a of o.plain||o.parts){
      this.windshield=cabin&&a.mat===M.GLASS?a.cabin||0:0
      // Pressed sheets of a car body have no meaningful box of their own.
      if(a.thin)continue
      if(o.kind==='tree' && a.shape==='rod' && a.p.y>0)continue
      if(a.mat===M.TREE) {
        if(leaves)continue
        leaves=true
        turn.copy(this.view.q)
      }else{
        if(minimum && a.s.x+a.s.y+a.s.z<minimum && (far||a.mat!==M.GLOW))continue
        turn.multiplyQuaternions(o.q,a.q)
      }
      temp.copy(a.p).applyQuaternion(o.q).add(o.p)
      if(a.mat===M.TREE)temp.x+=.056*Math.sin(this.time*.86+o.p.z)
      if(a.mat===M.BARK){
        trunk.copy(a.s)
        // A baked tree fills its whole box. Draw only the stem.
        if(a.shape!=='rod')trunk.x=trunk.z=o.s.x*.7
        trunk.y*=.77
        temp.y-=a.s.y*.115
        this.box(temp,trunk,turn,a.color,a.mat,0,'rod')
      }else this.box(temp,a.s,turn,a.color,a.mat,Math.floor(a.param),a.releasedBay!=null?'releasedPane':a.shape)
    }
    this.masking=false
    if(cabin){
      this.driverAlpha=Math.min(1,(20-distance)*.125)
      this.driverWindow=o.cabin[0]?.cabin
      if(this.driverWindow)for(const a of o.cabin){
        turn.multiplyQuaternions(o.q,a.q)
        temp.copy(a.p).applyQuaternion(o.q).add(o.p)
        this.box(temp,a.s,turn,a.color,a.mat,0,a.shape)
      }
      this.driverWindow=0
    }
    if(o.fractureParts&&(span||distance<this.detailRange+18)){
      for(const a of o.fractureParts){
        if(distance>=this.detailRange+18&&a.s.lengthSq()<=8)continue
        turn.multiplyQuaternions(o.q,a.q)
        temp.copy(a.p).applyQuaternion(o.q).add(o.p)
        this.box(temp,a.s,turn,a.color,a.mat,Math.floor(a.param),a.shape)
      }
    }
    if(o.streetDetail&&distance<this.trimRange*.7){
      for(const a of o.streetDetail){
        turn.multiplyQuaternions(o.q,a.q)
        temp.copy(a.p).applyQuaternion(o.q).add(o.p)
        this.box(temp,a.s,turn,a.color,a.mat,Math.floor(a.param),a.shape)
      }
    }
  }
  instances(batch,draw){
    if(!batch)return
    const p=vec(),s=vec(),q=quat()
    for(const [name,items] of batch.shapes){
      const a=items.array
      for(let i=0;i<items.count*16;i+=16){
        p.fromArray(a,i);s.fromArray(a,i+4);q.fromArray(a,i+8)
        const color=(Math.round(a[i+12]*255)<<16)|(Math.round(a[i+13]*255)<<8)|Math.round(a[i+14]*255)
        draw(p,s,q,color,a[i+7],a[i+3],a[i+15],name)
      }
    }
  }
  // Smoke and dust, and light on top. The vision mask leaves a hint of dust.
  sprites(ctx,fx,view){
    const air=1-CLEARED*(view.mask??0)
    const sprite=(p,s,q,color,mat,spin,alpha,name)=>this.imageAt(ctx,p,s,q,color,mat,spin,mat===40?alpha*air:alpha,name)
    ctx.save()
    this.instances(fx.alpha,sprite)
    ctx.globalCompositeOperation='lighter'
    this.instances(fx.glow,sprite)
    ctx.restore()
  }
  sky(c){
    const sky=this.images.sky,d=this.forward
    const turn=Math.atan2(d.x,-d.z)/TAU+.466
    const width=this.f*TAU,height=width*.5
    const x=this.w*.5-((turn+1)%1)*width,y=this.h*.5+this.f*Math.asin(d.y)-height*.543
    c.fillStyle=d.y>0?'#184675':'#33708f'
    c.fillRect(0,0,this.w,this.h)
    for(let i=-1;i<=1;i++){
      const left=x+width*i
      if(left<this.w&&left+width>0)c.drawImage(sky,left,y,width+1,height)
    }
    const horizon=y+height*.543
    c.fillStyle='#607f946e'
    c.fillRect(0,Math.max(0,horizon),this.w,this.h)
  }
  imageAt(c,p,s,q,color,mat,spin,alpha,name){
    if(alpha<=.005)return
    c.globalAlpha=Math.min(1,alpha)
    if(name==='rod'){
      const delta=vec(0,s.y*.5,0).applyQuaternion(q)
      const a=this.project(temp.subVectors(p,this.eye).sub(delta),vec())
      const b=this.project(temp.subVectors(p,this.eye).add(delta),vec())
      if(a.z<near||b.z<near)return
      c.strokeStyle=cssColor(color)
      c.lineWidth=Math.max(.85,s.x*this.f/Math.sqrt(a.z*b.z))
      c.beginPath()
      c.moveTo(this.w*.5+this.f*a.x/a.z,this.h*.5+this.f*a.y/a.z)
      c.lineTo(this.w*.5+this.f*b.x/b.z,this.h*.5+this.f*b.y/b.z)
      c.stroke()
      return
    }
    const v=this.project(temp.subVectors(p,this.eye),this.center)
    if(v.z<near || !this.visible(v,s.x*.5))return
    const x=this.w*.5+this.f*v.x/v.z,y=this.h*.5+this.f*v.y/v.z,r=s.x*.5*this.f/v.z
    if(r<.34 || r>this.w*3)return
    if(mat===40&&r>12){
      // Avoid toggling an entire plume when its centre crosses a building.
      // Sample projected coverage against the existing city depth buffer.
      const z=1/Math.max(near,v.z-s.x*.22)
      let total=0,clear=0
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        const u=Math.floor(x+i*r*.46),t=Math.floor(y+j*r*.46*s.y/s.x)
        if(u<0||u>=this.w||t<0||t>=this.h)continue
        total++
        if(this.depth[t*this.w+u]<=z)clear++
      }
      if(total&&!clear)return
      if(total)c.globalAlpha*=clear/total
    }else if(x>=0&&x<this.w&&y>=0&&y<this.h&&this.depth[(y|0)*this.w+(x|0)]>1/Math.max(near,v.z-s.x*.46))return
    const hex=cssColor(color)
    if(mat===37&&name!=='billboard'){
      // Fractured glazing has an orientation, unlike its separate glint.
      // Project both pane axes so the visible sliver narrows as it spins.
      temp.set(1,0,0).applyQuaternion(q)
      const ax=temp.dot(this.right)*r,ay=-temp.dot(this.up)*r
      temp.set(0,1,0).applyQuaternion(q)
      const bx=temp.dot(this.right)*r*s.y/s.x,by=-temp.dot(this.up)*r*s.y/s.x
      c.fillStyle=hex
      c.beginPath()
      c.moveTo(x-ax-.63*bx,y-ay-.63*by)
      c.lineTo(x+.72*ax-bx,y+.72*ay-by)
      c.lineTo(x+ax+.34*bx,y+ay+.34*by)
      c.lineTo(x-.46*ax+bx,y-.46*ay+by)
      c.fill()
      return
    }
    if(mat===40 || mat===41){
      c.save();c.translate(x,y);c.rotate(spin)
      const h=r*s.y/s.x
      c.drawImage(mat===41?this.fire:q.z<0?this.dust:this.smoke,-r,-h,r*2,h*2);c.restore()
      return
    }
    if(mat===45){
      c.strokeStyle=hex;c.lineWidth=Math.max(1,r*.014)
      c.beginPath();c.arc(x,y,r*.89,0,TAU);c.stroke()
      return
    }
    if(mat===46){
      c.save();c.translate(x,y);c.rotate(spin);c.scale(1,s.y/s.x)
      const flare=c.createRadialGradient(0,0,0,0,0,r)
      flare.addColorStop(0,'#ffffea');flare.addColorStop(.21,hex+'a0');flare.addColorStop(1,hex+'00')
      c.fillStyle=flare;c.fillRect(-r,-r,r*2,r*2);c.restore()
      return
    }
    const gradient=c.createRadialGradient(x,y,0,x,y,r)
    if(mat===44){
      gradient.addColorStop(0,'#000')
      gradient.addColorStop(.31,'#040012')
      gradient.addColorStop(.38,'#f5cbff')
      gradient.addColorStop(.47,'#ad56ffbb')
    }else{
      gradient.addColorStop(0,mat===43?'#fff':hex)
      gradient.addColorStop(.26,hex+'8e')
    }
    gradient.addColorStop(1,hex+'00')
    c.fillStyle=gradient;c.fillRect(x-r,y-r,r*2,r*2)
  }
  render(arena,view,fx={},weapon=null) {
    this.view=view
    this.resize(view.quality)
    if(arena.city!==this.city)this.prepare(arena.city)
    this.camera(view.eye,view.q,view.fov)
    this.earth.update(arena.craters)
    this.earth.nearby(view.eye,view.quality)
    const {ctx,frame,canvas,w,h}=this
    this.time=arena.time
    this.detailRange=view.quality==='low'?51:view.quality==='medium'?67:84
    this.trimRange=this.detailRange*.77
    // A stationary camera can retain the solid city's colour and depth.
    // Wait for two matching views before caching to avoid copying on a
    // moving camera. Zoom, damage and detail changes invalidate it.
    const fixed=this.fixed
    const still=fixed.revision===arena.revision && fixed.ruinRevision===arena.ruinRevision &&
      fixed.terrainRevision===this.earth.revision && fixed.quality===view.quality &&
      Math.abs(view.fov-fixed.fov)<.0001 && fixed.eye.distanceToSquared(view.eye)<1e-10 &&
      fixed.q.dot(view.q)>1-1e-11
    if(still && fixed.valid){
      this.buffer.set(fixed.color)
      this.depth.set(fixed.depth)
    }else{
      this.buffer.fill(0);this.depth.fill(0)
      if(this.previousEye.distanceToSquared(this.eye)>16){
        this.order.sort((a,b)=>(a.x-this.eye.x)**2+(a.z-this.eye.z)**2-(b.x-this.eye.x)**2-(b.z-this.eye.z)**2)
        this.previousEye.copy(this.eye)
      }
      for(const b of this.order)this.tower(b)
      const cut=this.earth.active?this.earth:null
      for(const a of this.world){
        this.cut=a.p.y<1.34?cut:null
        this.part(a)
      }
      this.cut=cut
      if(this.eye.y<24)for(const a of this.marks){
        if(a.p.distanceToSquared(this.eye)<38*38)this.part(a)
      }
      this.cut=null
      if(cut)this.earthSurface()
      for(const ruin of arena.ruins||[]){
        const {p,s}=ruin
        const center=this.project(temp.subVectors(p,this.eye),this.center)
        if(!this.visible(center,Math.hypot(s.x,s.z)*.5+s.y+2))continue
        const distance=p.distanceTo(this.eye)-Math.max(s.x,s.z)*.5
        const lod=distance<this.trimRange*.27?0:distance<this.detailRange?1:2
        for(const a of ruinParts(ruin,lod))this.part(a)
      }
      fixed.valid=still
      if(still){
        fixed.color.set(this.buffer)
        fixed.depth.set(this.depth)
      }else{
        fixed.eye.copy(view.eye)
        fixed.q.copy(view.q)
        fixed.fov=view.fov
        fixed.revision=arena.revision
        fixed.ruinRevision=arena.ruinRevision
        fixed.terrainRevision=this.earth.revision
        fixed.quality=view.quality
      }
    }
    for(const b of arena.bridges||[])for(const u of b.units){
      if(!u.visible||!this.visible(this.project(temp.subVectors(u.p,this.eye),this.center),u.radius))continue
      const close=this.center.z<this.detailRange+u.radius
      for(const a of u.parts)if(close||!a.detail)this.part(a)
    }
    const residents=arena.crowd?.occupants
    if(residents?.visible.length){
      this.roomDepth.fill(0)
      for(const span of residents.visible){
        this.room=span
        for(let i=span.start;i<span.end;i++)this.part(residents.rig.parts[i])
      }
      this.room=null
    }
    this.windowId.fill(0)
    for(const o of arena.objects)this.object(displayed(o,view))
    if(arena.response?.missiles)for(const o of arena.response.missiles)this.object(displayed(o,view))
    for(const o of arena.falling)this.object(displayed(o,view))
    eachAfloat(arena,o=>this.object(displayed(o,view)))
    if(arena.crowd)for(const a of arena.crowd.parts){
      this.fading=a.coverage<1?a.coverage*64:0
      this.part(a)
    }
    this.fading=0
    const draw=(p,s,q,color,mat,param,alpha,name)=>this.box(p,s,q,color,mat,param,name)
    this.instances(fx.opaque,draw)
    frame.putImageData(this.image,0,0)
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
    this.sky(ctx)
    ctx.drawImage(frame.canvas,0,0)
    this.sprites(ctx,fx,view)
    ctx.fillStyle=this.vignette;ctx.fillRect(0,0,w,h)
    if(view.slow){ctx.fillStyle='#3364ff1f';ctx.fillRect(0,0,w,h)}
    if(weapon){
      this.camera(origin,ID,57)
      this.depth.fill(0);this.buffer.fill(0)
      this.instances(weapon,(p,s,q,color,mat,param,alpha,name)=>{
        this.box(p,s,q,color,mat,Math.floor(param),name)
      })
      frame.putImageData(this.image,0,0)
      ctx.drawImage(frame.canvas,0,0)
    }
  }
}
