import {vec,clamp} from './common.js'
import {cell} from './crowd-grid.js'
import {doorway} from './evacuation.js'
import {MOOD,interrupt,goTo,trip} from './crowd-mood.js'
import {above} from './terrain-contact.js'

// What a whole neighbourhood reacts to: which way a building is about to fall,
// how far its dust has rolled, and which streets stay closed afterwards. One
// record covers each site, so nobody has to scan the city for it.
const LIMIT=6,SCAN=.2
const CLOSED=210          // seconds until people use the streets around a ruin again
const FRESH=80            // seconds during which nobody slows down beside it
const AUDIENCE=22         // at most this many people behind one cordon
const FRONT=13,FADE=8     // first speed of the dust in m/s, seconds until it thins out
const MARGIN=3            // people keep this far from the edge of the path of a fall
const BERTH=30            // and this far from any rubble while it is fresh
const HEAPS=10            // fresh heaps that are looked after in one scan
const DRAW=170            // the curious come back from this far beyond a cordon
const sq=(x,z)=>x*x+z*z

export class Zone{
  constructor(){
    this.p=vec()
    this.clear()
  }
  clear(){
    this.tower=this.section=this.cordon=null
    this.x=this.z=this.dx=this.dz=0
    this.reach=this.half=this.leanUntil=0
    this.source=null
    this.dustFrom=this.dustUntil=this.spread=this.front=0
    this.radius=this.closedUntil=this.watchers=0
    this.touched=0
    return this
  }
  // Position along the path of the fall and distance to its middle line.
  contains(x,z){
    x-=this.x;z-=this.z
    const along=x*this.dx+z*this.dz,side=Math.abs(z*this.dx-x*this.dz)
    return side<this.half+MARGIN&&along>-this.half-MARGIN&&along<this.reach+MARGIN
  }
  clearOf(p){
    const x=p.x-this.x,z=p.z-this.z
    const along=x*this.dx+z*this.dz,over=along-clamp(along,0,this.reach)
    return Math.sqrt(sq(z*this.dx-x*this.dz,over))
  }
  // How well this corner serves someone who has to get out of the way.
  escape(node,p){return this.clearOf(node)-.35*Math.sqrt(sq(node.x-p.x,node.z-p.z))}
  away(p){return Math.sqrt(sq(p.x-this.p.x,p.z-this.p.z))}
}

export class Danger{
  constructor(crowd){
    this.crowd=crowd
    this.zones=[]
    this.pool=[]
    this.next=0
    this.dusty=false
    this.known=new WeakSet()
    this.heaps=[]
    this.turn=0
  }
  // Rubble has come to rest here. Keep people away from it for a while.
  litter(heap){
    if(this.known.has(heap))return
    this.known.add(heap)
    this.heaps.push({x:heap.p.x,z:heap.p.z,p:heap.p,rx:heap.s.x*.5+BERTH,rz:heap.s.z*.5+BERTH,
      until:this.crowd.time+FRESH})
  }
  nearHeap(x,z){
    for(const h of this.heaps)if(Math.abs(x-h.x)<h.rx&&Math.abs(z-h.z)<h.rz)return h
    return null
  }
  // A few heaps at a time. Each has its turn at least once in a second or two.
  clearAway(time){
    const {heaps}=this
    for(let n=Math.min(HEAPS,heaps.length);n>0;n--){
      const i=this.turn=(this.turn+1)%heaps.length,heap=heaps[i]
      if(heap.until<time){
        heaps[i]=heaps[heaps.length-1]
        heaps.pop()
        if(!heaps.length)return
        continue
      }
      scan.heap=heap
      this.crowd.nearby(heap.p,Math.max(heap.rx,heap.rz),keepsAway)
    }
  }
  // The record of this building, or the one that has been quiet the longest.
  site(tower,p){
    const {zones,crowd}=this
    let z=zones.find(z=>tower?z.tower===tower:sq(z.p.x-p.x,z.p.z-p.z)<30**2)
    if(!z){
      if(zones.length>=LIMIT){
        z=zones.reduce((a,b)=>b.touched<a.touched?b:a)
        zones.splice(zones.indexOf(z),1)
      }
      z=(z??this.pool.pop()??new Zone()).clear()
      z.tower=tower
      z.x=tower?.x??p.x
      z.z=tower?.z??p.z
      z.p.set(z.x,0,z.z)
      zones.push(z)
    }
    z.touched=crowd.time
    return z
  }
  towerAt(p){
    let best=null,near=36
    for(const b of this.crowd.blocks.get(cell(p.x,p.z))?.towers||[]){
      const d=sq(Math.max(0,Math.abs(p.x-b.x)-b.w*.5),Math.max(0,Math.abs(p.z-b.z)-b.d*.5))
      if(d<near){near=d;best=b}
    }
    return best
  }
  event(kind,p,size,dir,obj){
    if(kind==='creak')this.groan(p,dir)
    else if(kind==='collapse')this.collapse(p,size,dir,obj)
    else if(kind==='crushFront')this.billow(this.site(this.towerAt(p),p),p,obj?.volume??size*18)
    else if(kind==='impact'&&obj?.kind==='falling'&&size>=9)this.strike(p,obj)
  }
  // The load groans before the joint gives way, and the lean shows where to.
  groan(p,dir){
    const b=dir&&this.towerAt(p),flat=b?Math.sqrt(sq(dir.x,dir.z)):0
    if(flat>.3)this.lean(this.site(b,p),b,dir,flat,b.top-p.y,8)
  }
  lean(zone,b,dir,flat,height,seconds){
    zone.dx=dir.x/flat
    zone.dz=dir.z/flat
    zone.half=Math.max(b.w,b.d)*.5
    zone.reach=clamp(height,8,95)+zone.half+4
    zone.leanUntil=this.crowd.time+seconds
    this.next=0
  }
  collapse(p,size,dir,obj){
    const b=obj?.tower??this.towerAt(p),zone=this.site(b,p),flat=dir?Math.sqrt(sq(dir.x,dir.z)):0
    zone.closedUntil=this.crowd.time+CLOSED
    zone.radius=Math.max(zone.radius,clamp(24+(b?b.w:size*1.8)*.7,34,52))
    this.crowd.smoke.dust(p,p.y+(obj?.s?.y??16)*.4,24)
    if(!b||flat<.3)return
    zone.section=obj?.p?obj:null
    this.lean(zone,b,dir,flat,obj?.s?.y??b.top-p.y,6)
  }
  // The section came down here. The closed area grows to cover both ends.
  strike(p,obj){
    const zone=this.site(obj.tower??null,p)
    const x=p.x-zone.x,z=p.z-zone.z,far=Math.min(70,Math.sqrt(x*x+z*z))
    zone.p.set(zone.x+x*.5,0,zone.z+z*.5)
    zone.radius=clamp(34+far*.5,zone.radius,62)
    zone.closedUntil=this.crowd.time+CLOSED
    zone.leanUntil=Math.min(zone.leanUntil,this.crowd.time+.8)
    this.billow(zone,p,obj.materialVolume??900)
  }
  billow(zone,p,volume){
    const {time}=this.crowd
    if(!zone.source){
      zone.dustFrom=time
      zone.spread=zone.front=0
      zone.source=p.clone()
    }
    zone.spread=Math.max(zone.spread,clamp(16+4.6*Math.cbrt(volume),20,70))
    zone.dustUntil=Math.max(zone.dustUntil,time+10+zone.spread*.18)
    this.dusty=true
    this.crowd.smoke.dust(p,p.y+8+zone.spread*.35,zone.spread)
  }
  // The building that is coming down over this spot, if any.
  strip(x,z){
    for(const zone of this.zones)if(zone.leanUntil>this.crowd.time&&zone.contains(x,z))return zone
    return null
  }

  step(dt){
    if((this.next-=dt)>0||!this.zones.length&&!this.heaps.length)return
    this.next=SCAN
    const {crowd,zones}=this,{time}=crowd
    this.dusty=false
    scan.crowd=crowd
    if(this.heaps.length)this.clearAway(time)
    for(let i=zones.length-1;i>=0;i--){
      const zone=scan.zone=zones[i]
      this.follow(zone,time)
      if(zone.leanUntil>time){
        const mid=zone.reach*.5
        at.set(zone.x+zone.dx*mid,0,zone.z+zone.dz*mid)
        crowd.nearby(at,mid+zone.half+6,standsBelow)
      }
      if(zone.source)this.roll(zone,time)
      if(zone.closedUntil>time)this.guard(zone)
      else if(zone.leanUntil<=time&&!zone.source)this.pool.push(zones.splice(i,1)[0].clear())
    }
    // The record outlives the run. It must not keep a finished city alive.
    scan.crowd=scan.zone=scan.heap=null
  }
  // A section may hang on a neighbour for a long time before it lets go.
  follow(zone,time){
    if(!zone.section)return
    if(this.crowd.arena.falling?.includes(zone.section))zone.leanUntil=Math.max(zone.leanUntil,time+1)
    else if(zone.leanUntil<time)zone.section=null
  }
  roll(zone,time){
    if(time>=zone.dustUntil+FADE){
      zone.source=null
      return
    }
    this.dusty=true
    const age=time-zone.dustFrom,thin=clamp((time-zone.dustUntil)/FADE,0,1)
    zone.front=zone.spread*(1-Math.exp(-age*FRONT/zone.spread))*(1-thin)
    scan.fresh=age<6
    this.crowd.nearby(zone.source,zone.front+14,breathes)
  }
  // Responders who have parked at the edge hold the cordon. The curious come
  // up to it once the dust has settled.
  guard(zone){
    const {arena}=this.crowd,near=zone.radius+46
    zone.cordon=null
    for(const u of arena.response?.units||[]){
      if(!u.stopped||u.kind==='helicopter'||!(u.hp>0)||sq(u.p.x-zone.p.x,u.p.z-zone.p.z)>near*near)continue
      zone.cordon=u
      break
    }
  }

  // The closed area that this unit is guarding.
  cordonAt(unit,range){
    for(const zone of this.zones)
      if(zone.closedUntil>this.crowd.time&&sq(unit.p.x-zone.p.x,unit.p.z-zone.p.z)<range*range)return zone
    return null
  }

  // Extra cost of walking from one corner to the next: closed streets repel,
  // and a cordon attracts whoever likes to look.
  toll(a,from,to){
    let cost=this.nearHeap(to.p.x,to.p.z)?4:0
    for(const zone of this.zones){
      if(zone.closedUntil<=this.crowd.time)continue
      const here=zone.away(from.p),there=zone.away(to.p)
      if(there<zone.radius)cost+=there<here+1?6:1
      else if(zone.cordon&&curious(a)&&here>zone.radius&&here<zone.radius+DRAW)cost+=there<here?-.9:.4
    }
    return cost
  }
  // Someone at a corner of the closed area may stop and join the others.
  linger(a,node){
    const {time}=this.crowd
    if(!curious(a)||a.show||time<a.bored||time<a.shaken-22||node.sx===undefined||this.crowd.smoke.exposure(node))return false
    for(const zone of this.zones){
      if(!zone.cordon||zone.closedUntil<=time||zone.watchers>=AUDIENCE||zone.dustUntil>time)continue
      const d=zone.away(node.p)
      if(d<zone.radius||d>zone.radius+38)continue
      const spot=this.standing(zone,a,node)
      if(!spot)continue
      a.show=zone
      zone.watchers++
      goTo(a,spot,MOOD.WATCHING,24+a.trait*38,zone.p)
      return true
    }
    return false
  }
  // A place beside the curb, on the side of this corner that faces the ruin.
  standing(zone,a,node){
    const {p,sx,sz}=node,towardX=Math.abs(zone.p.x-p.x)<Math.abs(zone.p.z-p.z)
    for(let i=0;i<3;i++){
      const t=1.1+((a.trait*(5+i*3))%1)*8.5,out=.4+((a.trait*11)%1)*1.7
      const spot=towardX?vec(p.x-sx*t,p.y,p.z+sz*out):vec(p.x+sx*out,p.y,p.z-sz*t)
      if(zone.away(spot)>zone.radius*.95&&!this.crowd.occupied(spot,.3))return spot
    }
    return null
  }
}
const curious=a=>a.trait>.36&&a.trait<.8

// Visitors for the live grid. They read the zone of the current scan.
const scan={crowd:null,zone:null,heap:null,fresh:false}
const at=vec()
function standsBelow(a){
  const {crowd,zone}=scan,{p}=a
  if(a.role!=='civilian'||a.indoor||!zone.contains(p.x,p.z))return
  if(!a.panic){
    if(!a.heardAt)crowd.warn(a,zone.p,.1+.25*a.trait,false)
    return
  }
  if(a.act)interrupt(a)
  if(a.strip===zone)return
  a.strip=zone
  // Head for whichever end of this pavement leads out sooner.
  if(!a.from||a.exit||a.crossing)return
  if(zone.escape(a.from.p,p)>zone.escape(a.dest.p,p)+2)[a.from,a.dest]=[a.dest,a.from]
}
// Whoever has caught their breath beside fresh rubble moves on again, and
// whoever walks up to it turns round.
function keepsAway(a){
  const {heap,crowd}=scan
  if(a.panic>0||a.wait>0||a.act||a.partner||a.down>0||a.role!=='civilian'||a.indoor||a.airborne)return
  if(Math.abs(a.p.x-heap.x)<heap.rx&&Math.abs(a.p.z-heap.z)<heap.rz)crowd.alarm(a,heap.p,false)
}
function breathes(a){
  const {crowd,zone}=scan,{time}=crowd
  if(a.role!=='civilian'||a.indoor||a.airborne||above(a.p)>9)return
  const d=Math.sqrt(sq(a.p.x-zone.source.x,a.p.z-zone.source.z))
  if(d>zone.front){
    if(scan.fresh&&a.panic>0)seekDoor(crowd,zone,a)
    return
  }
  const caught=a.dusted<time
  a.dusted=time+SCAN*1.6
  if(!caught)return
  if(a.act&&a.act!==MOOD.SHELTERING)interrupt(a)
  a.threat.copy(zone.source)
  a.panic=Math.max(a.panic,5)
  // The front carries enough grit and air to push a few people over.
  if(scan.fresh&&d<24&&!a.act&&a.trait*13%1<.12)trip(crowd,a,1.6+a.trait)
}
// Some duck into the nearest doorway instead of outrunning the cloud.
function seekDoor(crowd,zone,a){
  if(a.trait<.5||a.trait>.68||a.spot||a.act||a.exit||a.crossing||a.strip||a.partner||a.down>0)return
  let best=81,spot=null
  for(const b of crowd.blocks.get(cell(a.p.x,a.p.z))?.towers||[]){
    if(b===zone.tower||b.failure||!b.rows.length)continue
    for(const axis of ['x','z']){
      const side=Math.sign(a.p[axis]-b[axis])||1,p=doorway(b,axis,side,(a.trait-.59)*6)
      const d2=p?sq(p.x-a.p.x,p.z-a.p.z):Infinity
      if(d2<best){best=d2;spot=p}
    }
  }
  if(spot)goTo(a,spot,MOOD.SHELTERING,7+a.trait*9,null)
}
