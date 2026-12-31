// Canvas fallback for browsers without WebGL 2. Uses the simulation's actual
// geometry and effects. Depth and UVs are interpolated in reciprocal space.
import { vec, quat, ID, MAT as M } from './common.js'
import { surface, terrain, materials } from './software-materials.js'
import { ruinParts } from './ruin-model.js'
import {displayed} from './motion.js'
import {eachAfloat} from './fleet-motion.js'
import {NORTH} from './world.js'
import {CraterMesh} from './crater-mesh.js'
import {styleOf} from './automotive-parts.js'
import {plainCabin} from './cabin-plain.js'
import { near, drawRound, paintCoat, drawShard, drawBox } from './software-solids.js'
import { spanModel, drawFloor, drawEarth, drawTower } from './software-city.js'
import { drawSystems, drawFlood } from './software-stage.js'
import { drawSprites, drawSky, drawImageAt, darkFor, veil } from './software-sprites.js'

const origin=vec()
const panelCounts=[3,2,2,3,2,4],frameWidths=[.053,.05,.22,.11,.21,.074]
const temp=vec(), turn=quat(), shadowSize=vec(), trunk=vec(), vertical=vec(0,1,0)
const vertex=()=>({x:0,y:0,z:0,u:0,v:0})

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
  round(s,color,mat,shape,steps){drawRound(this,s,color,mat,shape,steps)}
  coat(color,vehicle){return paintCoat(this,color,vehicle)}
  shard(s,color,rim){drawShard(this,s,color,rim)}
  box(p,s,q,color,mat,param,shape){drawBox(this,p,s,q,color,mat,param,shape)}

  releaseRun(){
    this.city=this.world=this.marks=this.order=this.road=this.northRoad=null
    this.trim=this.slabs=this.view=this.stage=null
    this.coats.clear()
    this.earth=new CraterMesh()
    if(this.fixed)this.fixed.valid=false
  }
  prepare(city){
    this.city=city
    this.fixed.valid=false
    this.road=terrain(city,this.images)
    this.northRoad=city.expanded?terrain(city,this.images,NORTH):null
    this.stage=null
    this.world=city.fixed.filter(a=>a.fine?false:a.mat===M.FAR||a.p.y>.24||a.s.y>1||a.mat===M.GRASS||a.mat===M.PAVING||a.mat===M.ROAD||a.mat===M.WATER)
    this.marks=city.fixed.filter(a=>a.mat===M.MARK)
    this.trim=new WeakMap()
    this.slabs=new WeakMap()
    for(const b of city.towers)for(const row of b.rows){
      const parts=[]
      for(const tile of row.tiles)if(tile.wall)for(const a of tile.parts){
        if((a.mat<M.FACADE||a.mat>=M.ROOF)&&!a.baked)parts.push(a)
      }
      this.trim.set(row,parts)
    }
    this.order=city.towers.slice()
    this.previousEye=vec(1e6,0,0)
  }
  floor(b,row){drawFloor(this,b,row)}
  earthSurface(){drawEarth(this)}
  tower(b){drawTower(this,b)}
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
    const cabin=distance<20&&!o.cabinObscured&&!o.wrecked&&o.cabin&&plainCabin(o,styleOf(o.kind))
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
      this.driverWindow=cabin[0]?.cabin
      if(this.driverWindow)for(const a of cabin){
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
  sprites(ctx,fx,view){drawSprites(this,ctx,fx,view)}
  sky(c){drawSky(this,c)}
  imageAt(c,p,s,q,color,mat,spin,alpha,name){drawImageAt(this,c,p,s,q,color,mat,spin,alpha,name)}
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
    if(arena.structures)for(const s of arena.structures.list)this.object(arena.structures.view.sketch(s))
    for(const o of arena.objects)this.object(displayed(o,view))
    if(arena.response?.missiles)for(const o of arena.response.missiles)this.object(displayed(o,view))
    for(const o of arena.falling)this.object(displayed(o,view))
    eachAfloat(arena,o=>this.object(displayed(o,view)))
    drawSystems(this,arena,view)
    drawFlood(this,arena,view)
    if(arena.crowd)for(const a of arena.crowd.parts){
      this.fading=a.coverage<1?a.coverage*64:0
      this.part(a)
    }
    this.fading=0
    const draw=(p,s,q,color,mat,param,alpha,name)=>this.box(p,s,q,color,mat,param,name)
    this.instances(fx.opaque,draw)
    frame.putImageData(this.image,0,0)
    const dark=darkFor(view)
    if(dark)veil(frame,dark.veil,w,h)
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
      if(dark)veil(frame,dark.weapon,w,h)
      ctx.drawImage(frame.canvas,0,0)
    }
  }
}
