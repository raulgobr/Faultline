import R from '@dimforge/rapier3d-simd-compat'
import {vec,ID} from './common.js'

// The player's body: move, then push the capsule out of whatever it entered.
// Short steps keep its centre on the near side of the thinnest wall. A slide
// along a surface needs no special case and cannot catch on a grazing cast.
const half=.54, radius=.36
const skin=.03, stride=.16, passes=5
const climb=.38, floorSlope=.62
// Rubble up to this many tonnes moves aside for him.
const HEFT=1.3
// Indoors: metres up or down per metre walked, a little more than a flight of
// stairs takes, and how much of each step is left on such a slope. What is
// lost adds up in the player's speed, to about two thirds of a level walk.
const cling=.75, steep=.9
const start=vec(), level=vec()
const body=new R.Capsule(half,radius)
const reach=new R.Capsule(half,radius+skin)
const down={x:0,y:-1,z:0}

export class Walker{
  constructor(scene,groups,probe,ignored){
    this.scene=scene
    this.groups=groups
    this.probe=probe
    // Terrain height is known exactly, so the ground slabs are left out.
    this.ignored=ignored
    this.near=[]
    this.touched=[]   // light loose things beside him, for a push
    this.spares=[0,1,2,3].map(()=>({collider:null,normal:{x:0,z:0}}))
    this.sloped=false
    this.steady=c=>!this.ignored(c)&&!(c.parent()?.isDynamic()&&c.parent().mass()<.2)
    this.solid=c=>!this.ignored(c)
  }
  cast(at,dir,distance,filter=this.solid){
    return this.scene.castShape(at,ID,dir,body,skin*.5,distance,true,
      undefined,this.groups,this.probe,undefined,filter)
  }
  free(at){
    return !this.scene.intersectionWithShape(at,ID,body,undefined,this.groups,this.probe,undefined,this.solid)
  }
  // Returns true when something underneath carries the player.
  settle(at){
    const {near}=this
    let standing=false
    for(let pass=0;pass<passes;pass++){
      near.length=0
      this.scene.intersectionsWithShape(at,ID,reach,c=>{near.push(c);return true},
        undefined,this.groups,this.probe,undefined,this.solid)
      let moved=false
      for(const c of near){
        const hit=c.contactShape(body,at,ID,skin)
        if(!hit||hit.distance>=skin-1e-4)continue
        const n=hit.normal1
        // What gives way pushes him aside, but never down through a doorway
        // or below the sill he is about to cross.
        let loose=false
        if(n.y>floorSlope)standing=true
        else loose=this.touch(c,n)
        const depth=Math.min(skin-hit.distance,radius)
        at.x+=n.x*depth;at.z+=n.z*depth
        if(!loose||n.y>0)at.y+=n.y*depth
        moved=true
      }
      if(!moved)break
    }
    return standing
  }
  // Notes a loose thing beside him. Returns whether it is light enough to move.
  touch(collider,n){
    const {touched}=this,thing=collider.parent()
    if(!thing?.isDynamic()||thing.mass()>HEFT)return false
    if(touched.length>=this.spares.length||touched.some(a=>a.collider===collider))return true
    const entry=this.spares[touched.length]
    entry.collider=collider
    entry.normal.x=n.x
    entry.normal.z=n.z
    touched.push(entry)
    return true
  }
  // Raise the body over a kerb or a slab, advance and set it down again. The
  // round foot meets the edge of a tread first, so judge the tread itself one
  // body radius further on.
  stepOver(from,dx,dz){
    const length=Math.hypot(dx,dz)
    if(length<1e-4)return null
    const above=from.clone()
    above.y+=climb
    if(!this.free(above))return null
    const at=above.clone(),beyond=above.clone()
    const ahead=Math.max(length,.06)/length,probe=(radius+.05)/length
    at.x+=dx*ahead;at.z+=dz*ahead
    beyond.x+=dx*probe;beyond.z+=dz*probe
    if(!this.free(at)||!this.free(beyond))return null
    const tread=this.cast(beyond,down,climb,this.steady)
    if(!tread||tread.time_of_impact<=0||Math.abs(tread.normal1.y)<floorSlope)return null
    if(beyond.y-tread.time_of_impact<from.y+.02)return null
    const landing=this.cast(at,down,climb,this.steady)
    at.y-=landing?landing.time_of_impact:climb
    return at.y>=from.y?at:null
  }
  // On stairs a push against the slope would slow the climb down, and the
  // way down would be a row of small falls. Raise the body, advance, set it
  // down: its height follows the stairs exactly. Returns how far it came
  // along the wanted way, or -1 when there is no floor to stand on.
  glide(at,delta){
    const length=Math.hypot(delta.x,delta.z),lift=length*cling+.02
    start.copy(at)
    level.set(delta.x,0,delta.z).multiplyScalar(this.sloped?steep:1)
    at.y+=lift
    this.advance(at,level,false)
    const floor=this.cast(at,down,2*lift+.04+at.y-start.y-lift,this.steady)
    if(!floor||floor.time_of_impact<=0||Math.abs(floor.normal1.y)<floorSlope){at.copy(start);return -1}
    at.y-=floor.time_of_impact
    this.sloped=Math.abs(at.y-start.y)>.2*length
    return ((at.x-start.x)*delta.x+(at.z-start.z)*delta.z)/length
  }
  move(at,delta,canClimb,indoors=false){
    this.touched.length=0
    const length=indoors?Math.hypot(delta.x,delta.z):0
    if(length<1e-4)return this.advance(at,delta,canClimb)
    const along=this.glide(at,delta)
    if(along>.6*length)return true
    // Something is in the way that may be low enough to climb.
    const x=at.x,y=at.y,z=at.z,standing=this.advance(at.copy(start),delta,canClimb)
    if(along<0||((at.x-start.x)*delta.x+(at.z-start.z)*delta.z)/length>along)return standing
    at.set(x,y,z)
    return true
  }
  advance(at,delta,canClimb){
    const length=delta.length()
    if(length<1e-7)return this.settle(at)
    const steps=Math.ceil(length/stride)
    // Nothing within reach of the whole path is by far the usual case.
    if(steps>1&&!this.cast(at,delta.clone().divideScalar(length),length)){
      at.add(delta)
      return this.settle(at)
    }
    const part=delta.clone().divideScalar(steps),before=vec()
    let standing=false
    for(let i=0;i<steps;i++){
      before.copy(at)
      at.add(part)
      standing=this.settle(at)
      if(!canClimb||part.y>.05)continue
      const wanted=Math.hypot(part.x,part.z)
      const along=((at.x-before.x)*part.x+(at.z-before.z)*part.z)/Math.max(wanted,1e-6)
      if(along>wanted*.7)continue
      const step=this.stepOver(before,part.x,part.z)
      if(step){at.copy(step);standing=true}
    }
    return standing
  }
}
