import {vec,quat,rot,clamp,PITCH,MAT,UP} from './common.js'
import {Batch} from './batches.js'
import {MARK} from './car-show.js'
import {heightAt} from './terrain.js'
import {inCountry,normalUnder} from './terrain-contact.js'

const point=vec(),dims=vec(),yaw=quat(),flat=rot(-Math.PI*.5),q=quat()
const s=[-1,1]
const lean=quat(),slope=vec()
const down=vec(0,-1,0),xAxis=vec(),yAxis=vec(),zAxis=vec(),origin=vec()
// In the hills a shadow lies on the slope: turns `q` with it and gives the height.
const onSlope=(p,out)=>out.premultiply(lean.setFromUnitVectors(UP,normalUnder(p.x,p.z,slope)))
const raised=p=>Math.abs(p.x-PITCH*Math.round(p.x/PITCH))>7.1&&Math.abs(p.z-PITCH*Math.round(p.z/PITCH))>7.1

// A small set of instanced, depth-tested footprints. This is supplementary
// diffuse occlusion in shade, where a sun shadow cannot ground the wheels.
// Lights and shadows use the same local chassis axes as the visible parts.
export class GroundLight{
  constructor(){
    this.shade=new Batch()
    this.spill=new Batch()
    this.contacts=new WeakMap()
    this.entrances=new WeakMap()
  }
  begin(detail,arena){
    this.shade.reset()
    this.spill.reset()
    this.arena=arena
    this.probes=5+detail*5
    this.reach=36+detail*23
  }
  debris(o,fade){
    const {p,s,q:rotation}=o
    if(o.mass<.09||s.x+s.z<.64)return
    const x=xAxis.set(1,0,0).applyQuaternion(rotation)
    const y=yAxis.set(0,1,0).applyQuaternion(rotation)
    const z=zAxis.set(0,0,1).applyQuaternion(rotation)
    // The projected centre of a tipped slab is several metres from its
    // loaded edge. Move the contact point toward that edge continuously.
    const half=(Math.abs(x.y)*s.x+Math.abs(y.y)*s.y+Math.abs(z.y)*s.z)*.5
    point.copy(p)
    point.addScaledVector(x,-.43*s.x*clamp(x.y*6,-1,1))
    point.addScaledVector(z,-.43*s.z*clamp(z.y*6,-1,1))
    point.addScaledVector(y,-.43*s.y*clamp(y.y*6,-1,1))
    point.y=p.y-half
    const arena=this.arena
    let h=raised(point)?.22:.021
    if(arena?.physics){
      let a=this.contacts.get(o)
      const moved=!a||Math.abs(a.x-point.x)+Math.abs(a.z-point.z)>.41||Math.abs(a.from-point.y)>.75
      if(moved||arena.time>a.until||a.rev!==arena.ruinRevision){
        if(this.probes>0){
          this.probes--
          origin.copy(point).y+=.48
          const hit=arena.physics.ray(origin,down,2.16,o,false)
          if(!a)this.contacts.set(o,a={})
          a.x=point.x;a.z=point.z;a.from=point.y
          a.rev=arena.ruinRevision
          a.until=arena.time+(o.body?.isSleeping?.() ? .6 : .11)
          a.height=hit?.normal.y>.68?hit.p.y:-Infinity
        }else if(moved)return
      }
      h=a.height
    }
    if(point.y<h-.39||point.y>h+1.4)return
    const lift=Math.max(0,point.y-h)
    const amount=fade*(1-lift/1.4)**2*(.68+.21*Math.abs(y.y))
    const width=Math.max(.31,s.x*(1-.83*Math.abs(x.y)))+.43+lift*.77
    const depth=Math.max(.31,s.z*(1-.83*Math.abs(z.y)))+.43+lift*.77
    const angle=Math.atan2(z.x,z.z)*.5
    yaw.set(0,Math.sin(angle),0,Math.cos(angle))
    point.y=h+.018
    this.stamp(this.shade,35,point,width*1.39,depth*1.39,amount,0x080908,q.multiplyQuaternions(yaw,flat))
  }
  stamp(batch,kind,p,w,d,opacity,color=0x070b12,rotation=flat){
    if(opacity<.003)return
    batch.add('billboard',p,dims.set(w,d,1),rotation,color,kind,0,opacity)
  }
  // Marks of the tyres, see SkidMarks in car-show.js.
  skids({data,count},eye){
    const far=this.reach*this.reach
    for(let i=0;i<count*MARK;i+=MARK){
      const dx=data[i]-eye.x,dz=data[i+2]-eye.z,d=dx*dx+dz*dz
      if(d>far)continue
      const half=data[i+3]*.5
      yaw.set(0,Math.sin(half),0,Math.cos(half))
      point.set(data[i],data[i+1],data[i+2])
      q.multiplyQuaternions(yaw,flat)
      const nx=data[i+7],nz=data[i+8]
      if(nx||nz){
        slope.set(nx,Math.sqrt(Math.max(.01,1-nx*nx-nz*nz)),nz)
        point.addScaledVector(slope,.045)
        q.premultiply(lean.setFromUnitVectors(UP,slope))
      }else point.y+=raised(point)?.012:.044 // the road is drawn a little above the one that the wheels stand on
      this.stamp(this.shade,31,point,data[i+5],data[i+4],data[i+6]*Math.min(1,4-4*d/far),0x060607,q)
    }
  }
  // Both the glazing and its canopy belong to the same ground-floor bay.
  // Search a ground floor once, and again when one of its bays was rebuilt.
  doors(row){
    const known=this.entrances.get(row)
    if(known?.every(({tile,parts})=>tile.parts===parts))return known
    const doors=[]
    for(const tile of row.tiles)if(tile.wall)for(const door of tile.parts){
      if(door.mat===MAT.GLASS&&door.param===3)doors.push({tile,door,parts:tile.parts})
    }
    this.entrances.set(row,doors)
    return doors
  }
  shops(tower,eye){
    const row=tower.rows[0]
    if(!row)return
    // Follow the surviving door transform, including corner entrances.
    for(const {tile,door} of this.doors(row))if(tile.alive){
      const depth=3.82
      point.set(0,0,depth*.5+.08).applyQuaternion(door.q).add(door.p)
      const fade=clamp(4-4*point.distanceToSquared(eye)/(this.reach*this.reach),0,1)
      if(!fade)continue
      point.y=raised(point)?.237:.044
      this.stamp(this.spill,38,point,5.61,depth,.196*fade,0xffcf91,q.multiplyQuaternions(door.q,flat))
    }
  }
  prop(o,distance){
    const fade=clamp(4-distance*4/(this.reach*this.reach),0,1)
    if(!fade)return
    const {p,kind}=o
    if(o.vehicle||o.military||o.wrecked){
      const wild=inCountry(p.x,p.z),y=wild?heightAt(p.x,p.z)+.05:raised(p)?.231:.043
      if(kind==='helicopter'||p.y>y+o.s.y*.5+2)return
      const {x:w,z:length}=o.s
      const amount=fade*clamp(1.05-.56*Math.max(0,p.y-o.s.y*.5-y),0,1)
      if(!amount)return
      yaw.set(0,o.q.y,0,o.q.w).normalize()
      q.multiplyQuaternions(yaw,flat)
      if(wild)onSlope(p,q)
      point.set(p.x,y,p.z)
      this.stamp(this.shade,34,point,w*1.54,length*1.26,.81*amount,0x04060c,q)
      const level=1-2*(o.q.x*o.q.x+o.q.z*o.q.z)
      if(level<.87||amount<.55)return
      for(const side of s){
        if(distance<24**2)for(const axle of s){
          point.set(side*w*.45,0,axle*length*.31).applyQuaternion(yaw).add(p)
          point.y=wild?heightAt(point.x,point.z)+.05:y+.001
          this.stamp(this.shade,35,point,.79,1.12,.93*amount,0x020303,q)
        }
        if(o.wrecked||o.dark||o.damage>.5||o.hp<=0||kind==='tank')continue
        point.set(side*w*.349,0,-length*.5-3.78).applyQuaternion(yaw).add(p)
        point.y=wild?heightAt(point.x,point.z)+.07:y+.012
        this.stamp(this.spill,36,point,4.8,8.52,.234*amount,0xffedce,q)
        point.set(side*w*.32,0,length*.5+.32).applyQuaternion(yaw).add(p)
        point.y=wild?heightAt(point.x,point.z)+.07:y+.011
        this.stamp(this.spill,35,point,1.59,2.38,(o.braking?.249:.089)*amount,0xff290a,q)
      }
      return
    }
    if(o.rubble||o.kind==='section')return this.debris(o,fade)
    if(o.active||o.pile)return
    if(kind==='lamp'){
      point.set(o.reach??-3.1,0,0).applyQuaternion(o.q).add(p)
      point.y=.053
      this.stamp(this.spill,35,point,14,13,.138*fade,0xffd69a)
      point.lerp(p,.8).setY(.238)
      this.stamp(this.spill,35,point,7.8,6.6,.122*fade,0xffd69a)
    }
    const tree=kind==='tree'
    if(tree||kind==='bin'||kind==='hydrant'||kind==='lamp'){
      point.set(p.x,tree?.265:.232,p.z)
      const k=tree?3.58:kind==='bin'?1.91:1.174
      this.stamp(this.shade,35,point,k,k,.69*fade)
    }
  }
  foot(a,dist){
    if(a.airborne||a.indoor||dist>this.reach*this.reach)return
    const size=a.dead?1.98:.961,wild=inCountry(a.p.x,a.p.z)
    if(wild){
      const y=heightAt(a.p.x,a.p.z)
      if(a.p.y>y+.34)return
      this.stamp(this.shade,35,point.copy(a.p).setY(y+.05),size,size,.69*(a.coverage??1),0x070b12,onSlope(a.p,q.copy(flat)))
    }else if(a.p.y<=.34)this.stamp(this.shade,35,point.copy(a.p).setY(a.p.y>.14?.232:.041),size,size,.69*(a.coverage??1))
  }
}
