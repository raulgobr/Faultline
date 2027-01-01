import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,part,MAT as M,UP,clamp} from './common.js'
import {Batch} from './batches.js'
import {gravity} from './gravity.js'
import {groundAt} from './world.js'
import {knotsOf,pointAt,ropeAt,trackOf} from './cableway-line.js'

// Every track has two ropes: the thick one that the wheels run on, and the thin haul
// rope under it that draws the cabin. Between two supports each of them is one span.
// A whole span lies in the lists of what never moves, and only the two on which the
// cabins hang right now are laid anew for every picture. A span that is torn becomes
// two chains of points: they whip back, fall, and lie where they fell.
export const HAUL=.62                         // metres that the haul rope lies lower
const LINKS=15,REST=.2,LONGEST=14             // m/s, seconds
const RECOIL=17,WHIP=9                        // m/s of the torn ends
const STRENGTH={track:150,haul:78}
// A rope is never thinner in the picture than this share of its distance, or it breaks
// into dots. It is packed again when the eye has come this much nearer or farther.
const THIN={track:.0018,haul:.0015},SHIFT=.22
const LOOK={track:{color:0x53585b,thick:.062,thin:THIN.track},haul:{color:0x3c4144,thick:.036,thin:THIN.haul}}
const FOUND=(64<<16)|1                        // shots and the grapple find it, nothing leans on it
const FREE=[1,2,4,5]                          // the spans that hang outside of the stations
const draft=new Batch(),a=vec(),b=vec(),d=vec(),mid=vec(),turn=quat(),from=vec()

const FACES=[0,4,6,0,6,2, 1,3,7,1,7,5, 0,1,5,0,5,4, 2,6,7,2,7,3, 0,2,3,0,3,1, 4,5,7,4,7,6]
// Boxes along the ropes, thicker than they are: a rope is hard to hit.
function shapeOf(track,k){
  const knots=knotsOf(track,k),n=knots.length-1,points=new Float32Array(n*24),faces=new Uint32Array(n*36)
  for(let i=0;i<n;i++){
    pointAt(track,knots[i],a);pointAt(track,knots[i+1],b)
    mid.lerpVectors(a,b,.5);mid.y-=HAUL*.5+track.give[knots[i]]*.4
    const long=d.subVectors(b,a).length()
    turn.setFromUnitVectors(UP,d.divideScalar(long))
    for(let c=0;c<8;c++){
      d.set((c&1?.5:-.5)*.34,(c&2?.5:-.5)*long,(c&4?.5:-.5)*(HAUL+.5)).applyQuaternion(turn).add(mid)
      points.set([d.x,d.y,d.z],i*24+c*3)
    }
    for(let c=0;c<36;c++)faces[i*36+c]=FACES[c]+i*8
  }
  return R.ColliderDesc.trimesh(points,faces).setCollisionGroups(FOUND)
}

// One half of a torn span. Its first point hangs on a support, if that still stands.
class Chain{
  constructor(points,look){
    const {length}=points
    this.points=points
    this.last=points.map(p=>p.clone())
    this.link=0
    for(let i=1;i<length;i++)this.link+=points[i].distanceTo(points[i-1])/(length-1)
    this.pin=points[0].clone()
    this.look=look
    // Each link needs a turn of its own: without one a part gets the shared one.
    this.parts=Array.from({length:length-1},()=>part(0,0,0,look.thick,1,look.thick,look.color,M.METAL,quat(),'rod'))
  }
  // The tension that was in it throws the torn end back and up.
  whip(random){
    const {points,last}=this,n=points.length,side=(random()-.5)*2
    for(let i=1;i<n;i++){
      const t=i/(n-1),speed=t*t
      d.subVectors(points[i-1],points[i]).normalize().multiplyScalar(RECOIL*speed)
      d.y+=WHIP*speed
      d.x+=side*WHIP*speed;d.z-=side*2*speed
      last[i].addScaledVector(d,-1/60)
    }
  }
  step(dt){
    const {points,last}=this,fall=gravity*dt*dt
    let fastest=0
    for(let i=0;i<points.length;i++){
      const p=points[i],l=last[i],x=p.x-l.x,y=p.y-l.y,z=p.z-l.z
      l.copy(p)
      p.x+=x*.995;p.y+=y*.995-fall;p.z+=z*.995
      const floor=groundAt(p.x,p.z)+.08
      if(p.y<floor){
        p.y=floor
        l.x=p.x-x*.4;l.z=p.z-z*.4;l.y=floor
      }
    }
    for(let k=0;k<8;k++){
      if(this.pin)points[0].copy(this.pin)
      for(let i=1;i<points.length;i++){
        const p=points[i-1],q=points[i],long=d.subVectors(q,p).length()
        if(long<=this.link)continue
        d.multiplyScalar((long-this.link)/long*.5)
        p.add(d);q.sub(d)
      }
    }
    if(this.pin)points[0].copy(this.pin)
    for(let i=0;i<points.length;i++)fastest=Math.max(fastest,points[i].distanceToSquared(last[i]))
    return Math.sqrt(fastest)/dt
  }
  shape(){
    for(let i=0;i<this.parts.length;i++)lay(this.parts[i],this.points[i],this.points[i+1],this.look)
    return this.parts
  }
}
// `from` is where the picture is seen from.
function lay(o,start,end,look){
  const long=d.subVectors(end,start).length()
  o.p.lerpVectors(start,end,.5)
  const thick=Math.max(look.thick,o.p.distanceTo(from)*look.thin)
  o.s.set(thick,long+.03,thick)
  if(long>1e-4)o.q.setFromUnitVectors(UP,d.divideScalar(long))
}

class Span{
  constructor(ropes,side,k){
    this.ropes=ropes
    this.kind='falling'                       // see the wheel of the pier: the tools ask for damage()
    this.ride=true
    this.side=side
    this.k=k
    this.track=trackOf(side)
    this.knots=knotsOf(this.track,k)
    this.free=FREE.includes(k)
    this.hp={...STRENGTH}
    this.torn={track:null,haul:null}          // chains of a rope that is gone
    this.until=0
    this.quiet=0
    this.moving=false
    this.dirty=true
    this.seen=vec(1e6)                       // the eye when it was packed
    this.entry={distance:0}
    this.p=pointAt(this.track,this.knots[this.knots.length>>1],vec())
    this.q=quat()
    this.radius=0
    for(const i of this.knots)this.radius=Math.max(this.radius,this.p.distanceTo(pointAt(this.track,i,a)))
    this.parts=[]
    this.collider=null
  }
  get whole(){return !this.torn.track&&!this.torn.haul}
  damage(p,radius=2,dir=null,round=false){
    this.ropes.line.arena.emit('spark',p.clone(),1,UP)
    this.ropes.strike(p,radius*.4+1.4,round?16:42,dir)
  }
  // The rope as it hangs, with a cabin at entry `at` or without one.
  hang(at){
    const {knots,parts}=this
    let n=0
    for(const kind of ['track','haul']){
      if(this.torn[kind])continue
      const look=LOOK[kind],low=kind==='haul'?HAUL:0
      for(let i=1;i<knots.length;i++){
        const f=knots[i-1],t=knots[i]
        // One more bend where the wheels stand.
        if(at>f&&at<t){n=this.piece(n,f,at,at,low,look);n=this.piece(n,at,t,at,low,look)}
        else n=this.piece(n,f,t,at,low,look)
      }
    }
    parts.length=n
    return parts
  }
  piece(n,f,t,at,low,look){
    const {track}=this
    a.set(track.x[f],ropeAt(track,f,at)-low,track.z[f])
    b.set(track.x[t],ropeAt(track,t,at)-low,track.z[t])
    const o=this.parts[n]??=part(0,0,0,1,1,1,look.color,M.METAL,quat(),'rod')
    o.color=look.color
    lay(o,a,b,look)
    return n+1
  }
  // The rope parts at entry `at`. The halves keep hanging on what still stands.
  tear(kind,at,held){
    if(this.torn[kind])return null
    const {track,knots}=this,low=kind==='haul'?HAUL:0,first=knots[0],last=knots.at(-1)
    at=clamp(at,first+2,last-2)
    const half=(from,to)=>Array.from({length:LINKS+1},(_,i)=>{
      const p=pointAt(track,Math.round(from+(to-from)*i/LINKS))
      p.y-=low
      return p
    })
    const chains=[[first,at],[last,at]].map(([from,to],i)=>{
      const chain=new Chain(half(from,to),LOOK[kind])
      if(!held[i])chain.pin=null
      chain.whip(()=>this.ropes.line.arena.random())
      return chain
    })
    this.torn[kind]=chains
    this.until=this.ropes.line.arena.time+LONGEST
    this.quiet=0
    this.moving=this.dirty=true
    return pointAt(track,at)
  }
  // A support has gone: what hung on it falls.
  release(end){
    for(const chains of Object.values(this.torn))if(chains&&chains[end].pin){
      chains[end].pin=null
      this.until=this.ropes.line.arena.time+LONGEST
      this.quiet=0
      this.moving=this.dirty=true
    }
  }
  step(dt){
    let fastest=0
    for(const chains of Object.values(this.torn))if(chains)for(const c of chains)fastest=Math.max(fastest,c.step(dt))
    this.quiet=fastest<REST?this.quiet+dt:0
    if(this.quiet<.6&&this.ropes.line.arena.time<this.until)return
    this.moving=false
    this.dirty=true
  }
  // What lies or hangs still goes to the resident lists, the rest into every picture.
  place(scene,at){
    const {eye}=scene,distance=Math.max(6,this.p.distanceTo(eye)-this.radius)
    from.copy(eye)
    if(this.moving||at>=0){
      if(this.entry.shown){scene.world.put(this.entry);this.entry.shown=false}
      if(scene.visible(this.p.x-eye.x,this.p.y-eye.y,this.p.z-eye.z,this.radius+8))this.fill(scene.moving,at)
      this.dirty=true
      return
    }
    if(!this.dirty&&this.seen.distanceTo(eye)<SHIFT*(distance+30))return
    this.dirty=false
    this.seen.copy(eye)
    this.entry.distance=distance*distance
    this.entry.shown=true
    this.fill(draft.reset(),-1)
    scene.world.put(this.entry,draft)
  }
  fill(batch,at){
    batch.parts(this.hang(at))
    for(const chains of Object.values(this.torn))if(chains)for(const c of chains)batch.parts(c.shape())
  }
}

export class Ropes{
  constructor(line){
    this.line=line
    this.spans=[]
    this.scene=null
    this.moving=0
    for(const side of [-1,1])for(let k=0;k<trackOf(side).spans.length;k++)this.spans.push(new Span(this,side,k))
    const ph=line.arena.physics
    if(ph?.scene)for(const s of this.spans)if(s.free){
      s.collider=ph.scene.createCollider(shapeOf(s.track,s.k))
      ph.targets.set(s.collider.handle,s)
    }
  }
  find(side,k){return this.spans.find(s=>s.side===side&&s.k===k)}
  broken(side,k,kind='track'){return !!this.find(side,k).torn[kind]}
  // Damage around a point. The nearest rope of each kind takes it. True if one was there.
  strike(p,reach,amount,dir=null){
    let found=false
    for(const s of this.spans){
      if(!s.free||s.p.distanceToSquared(p)>(s.radius+reach+4)**2)continue
      const at=this.line.loadOf(s)
      for(const kind of ['haul','track']){
        if(s.torn[kind])continue
        const near=this.nearest(s,p,kind==='haul'?HAUL:0,at)
        if(near.d>reach)continue
        found=true
        s.hp[kind]-=amount*(1-.6*near.d/reach)
        if(s.hp[kind]<=0)this.line.snap(s,kind,near.i,dir)
      }
    }
    return found
  }
  nearest(s,p,low,at){
    const {track,knots}=s
    let i=knots[0],least=Infinity
    for(let k=knots[0];k<=knots.at(-1);k++){
      const x=track.x[k]-p.x,y=ropeAt(track,k,at)-low-p.y,z=track.z[k]-p.z,q=x*x+y*y+z*z
      if(q<least){least=q;i=k}
    }
    return {i,d:Math.sqrt(least)}
  }
  step(dt){
    if(!this.moving)return
    this.moving=0
    for(const s of this.spans)if(s.moving){s.step(dt);if(s.moving)this.moving++}
  }
  drop(s){
    if(!s.collider)return
    const ph=this.line.arena.physics
    ph.targets.delete(s.collider.handle)
    ph.scene.removeCollider(s.collider,true)
    s.collider=null
  }
  draw(scene){
    // Another setup of the scene has emptied its lists.
    if(this.scene!==scene.props){
      this.scene=scene.props
      for(const s of this.spans){s.dirty=true;s.entry={distance:0,shown:false}}
    }
    for(const s of this.spans)s.place(scene,this.line.loadOf(s))
  }
  dispose(){for(const s of this.spans)this.drop(s)}
}
