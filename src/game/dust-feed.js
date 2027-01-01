import {clamp,seeded,TAU} from './common.js'
import {WATER,groundAt,onLand} from './world.js'

// Turns what happens in the city into sources for the dust simulation in
// src/render/dust.js. The amount follows the masonry that was destroyed:
// one cubic metre of crushed floor hides AREA square metres of view, however
// the collapse code slices the building.
const AREA=62
const FALL=.857       // total amount of one emission = FALL * density * r^3
const KEEP=20         // seconds of sources kept for a renderer that is not drawing
const REACH=320       // sources farther from the player are never seen as dust
const MAX_QUEUE=6000
const none=[]
const amountOf=(size,density)=>FALL*density*size[0]*size[1]*size[2]

export class DustFeed{
  constructor(){
    this.clock=0
    this.queue=[]    // emissions in time order, see Dust.emit for the fields
    this.running=[]  // sources that keep blowing for a moment
    this.piles=new WeakMap()
    this.random=seeded(90317)
    this.turn=0
    this.petrol=null // where the tanks of a petrol station went up
    this.total=0     // square metres raised so far, for tests and tuning
    this.viewer=null
    this.boats=none
    this.giant=null  // the bodies of Goliath while it is there
  }
  // The renderer takes everything up to its own point in time.
  take(until){
    let n=0
    while(n<this.queue.length&&this.queue[n].at<=until)n++
    return n?this.queue.splice(0,n):[]
  }
  far(p){
    const e=this.viewer
    return !!e&&(p.x-e.x)**2+(p.z-e.z)**2>REACH*REACH
  }
  // On a boat, and on the water itself, there is no masonry to crush.
  afloat(p){
    if(onLand(p.x,p.z))return false
    if(p.y<WATER+2)return true
    for(const b of this.boats)if(!b.gone&&p.y<WATER+20&&(p.x-b.p.x)**2+(p.z-b.p.z)**2<(b.radius+12)**2)return true
    return false
  }
  // Nor is there any in the plates of Goliath.
  onPlates(p){
    if(this.giant)for(const o of this.giant)if((p.x-o.p.x)**2+(p.y-o.p.y)**2+(p.z-o.p.z)**2<(o.s.length()*.5+1.5)**2)return true
    return false
  }
  add(p,size,o){
    if(!Number.isFinite(p.x+p.y+p.z)||this.queue.length>=MAX_QUEUE)return
    this.total+=amountOf(size,o.density??0)
    this.queue.push({at:this.clock,p:{x:p.x,y:Math.max(p.y,groundAt(p.x,p.z)+.4),z:p.z},size,...o})
  }
  // Blow for `time` seconds. `amount` is spread evenly over that time and
  // over the volume `size`. `air` is the cubic metres forced out with it.
  blow(p,size,time,{amount=0,air=0,...o}){
    this.running.push({p:{x:p.x,y:p.y,z:p.z},size,time,left:time,
      rate:amount/(FALL*size[0]*size[1]*size[2])/time,push:air/time,o})
  }
  // Lobes racing outwards from a base, so the front is never a clean ring.
  surge(p,reach,speed,amount,air,time){
    const count=7,turn=this.random()*TAU
    this.blow(p,[reach,Math.min(6,reach*.45),reach],time,{amount:amount*.5,air,velocity:[0,1.5,0],force:.12,heat:.05})
    for(let i=0;i<count;i++){
      const a=turn+TAU*(i+this.random()*.6)/count,x=Math.cos(a),z=Math.sin(a),v=speed*(.7+.6*this.random())
      const r=reach*(.42+.2*this.random())
      this.blow({x:p.x+x*reach*.72,y:p.y+r*.3,z:p.z+z*reach*.72},[r,r*.75,r],time*(.7+.5*this.random()),
        {amount:amount*.5/count,velocity:[x*v,v*.12,z*v],force:.34})
    }
  }
  event(kind,p,size=1,dir=null,obj=null){
    if(!p||this.far(p))return
    if(kind==='blast'&&this.onPlates(p))return smoke.blast(this,p,size)
    const handler=(obj?.kind!=='falling'&&this.afloat(p)?smoke:handlers)[kind]
    if(handler)handler(this,p,size,dir,obj)
  }
  step(dt,arena){
    this.clock+=dt
    this.viewer=arena.viewer??this.viewer
    this.boats=arena.boats??none
    this.giant=arena.boss?.alive?arena.boss.model.bodies:null
    let n=0
    for(const r of this.running){
      const share=Math.min(dt,r.left)
      this.add(r.p,r.size,{...r.o,density:r.rate*share,push:r.push})
      r.left-=dt
      if(r.left>1e-6)this.running[n++]=r
    }
    this.running.length=n
    this.fallingSections(dt,arena)
    this.rubble(dt,arena)
    this.deposits(arena)
    let old=0
    while(old<this.queue.length&&this.queue[old].at<this.clock-KEEP)old++
    if(old)this.queue.splice(0,old)
  }
  // Torn floors shed dust from their broken edge and drag the air along.
  fallingSections(dt,arena){
    for(const s of arena.falling??[]){
      if(s.hanging||!s.velocity||this.far(s.p))continue
      const speed=s.velocity.length()+Math.abs(s.spin??0)*s.s.y*.3
      if(speed<1.2)continue
      const at={x:0,y:-s.s.y*.5,z:0},q=s.q
      // Lower face of the section in world space.
      const ix=q.w*at.x+q.y*at.z-q.z*at.y,iy=q.w*at.y+q.z*at.x-q.x*at.z,iz=q.w*at.z+q.x*at.y-q.y*at.x,iw=-q.x*at.x-q.y*at.y-q.z*at.z
      const x=ix*q.w-iw*q.x-iy*q.z+iz*q.y,y=iy*q.w-iw*q.y-iz*q.x+ix*q.z,z=iz*q.w-iw*q.z-ix*q.y+iy*q.x
      const v=s.velocity,half=[s.s.x*.56,3.4,s.s.z*.56]
      this.add({x:s.p.x+x,y:s.p.y+y,z:s.p.z+z},half,
        {density:dt*Math.min(2.2,.5+speed*.14),velocity:[v.x*.5,v.y*.45,v.z*.5],force:.1,heat:.02*dt})
    }
  }
  // Slabs in free fall trail dust. A few per tick, in turn.
  rubble(dt,arena){
    const list=[]
    for(const o of arena.rubble??[])if(o.beforeV&&o.beforeV.y<-5&&(o.kind==='section'||o.mass>2))list.push(o)
    const count=Math.min(5,list.length)
    for(let i=0;i<count;i++){
      const o=list[(this.turn+i)%list.length],r=clamp(Math.max(o.s.x,o.s.z)*.6,1.6,4)
      if(this.far(o.p))continue
      this.add(o.p,[r,r*1.3,r],{density:dt*list.length/count*1.1,velocity:[o.beforeV.x*.4,o.beforeV.y*.4,o.beforeV.z*.4],force:.08})
    }
    this.turn+=count
  }
  // Whatever lands on the rubble heaps bursts into dust in proportion.
  deposits(arena){
    for(const r of arena.ruins??[]){
      const before=this.piles.get(r)??0,gain=r.volume-before
      if(gain<.8)continue
      this.piles.set(r,r.volume)
      if(this.far(r.p))continue
      const reach=clamp(Math.cbrt(gain)*2.1,4,15),speed=clamp(6+Math.sqrt(gain)*.7,7,19)
      const p={x:r.p.x,y:r.p.y+Math.min(r.s.y,3)+1.2,z:r.p.z}
      this.surge(p,reach,speed,gain*AREA,gain*26,clamp(.5+gain*.004,.5,1.6))
    }
  }
}

const burst=(feed,p,size,amount,o={})=>{
  const r=[size,size*.85,size]
  feed.add(p,r,{density:amount/(FALL*r[0]*r[1]*r[2]),...o})
}
// The tanks of a petrol station report before the blasts that they cause. What
// goes off around them burns petrol. Its flames bring their own black smoke,
// and pale dust in so hot a column would stand above the city like steam.
const burnsPetrol=({petrol,clock},p)=>!!petrol&&clock<petrol.until&&(p.x-petrol.x)**2+(p.z-petrol.z)**2<45*45
const handlers={
  // One storey of a standing tower is crushed: its air and powder leave
  // through all four sides within a fraction of a second.
  crushFront(feed,p,size,dir,obj){
    const w=obj?.width??size*2,d=obj?.depth??size*2,volume=obj?.volume??w*d*.32,speed=clamp(obj?.speed??9,3,40)
    const storeys=obj?.storeys??1,time=clamp(4*storeys/speed,.16,.7),half=[w*.5+3.4,3.2,d*.5+3.4]
    feed.blow(p,half,time,{amount:volume*AREA*.75,air:w*d*4*storeys*1.3,velocity:[0,-speed*.3,0],force:.1,heat:.05})
    for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const out=clamp(speed*1.1,8,24)*(.75+feed.random()*.5)
      feed.blow({x:p.x+x*w*.56,y:p.y-.5,z:p.z+z*d*.56},[x?2.6:w*.42,2.6,z?2.6:d*.42],time,
        {amount:volume*AREA*.06,velocity:[x*out,-1,z*out],force:.45})
    }
    // The last storeys drive everything above them out along the street.
    const street=groundAt(p.x,p.z)
    if(p.y<street+11)feed.surge({x:p.x,y:street+1,z:p.z},Math.max(w,d)*.55,clamp(speed*1.15,9,22),volume*AREA*.45,w*d*4,.75)
  },
  // Windows of a loaded storey give way just before it fails.
  facadeBurst(feed,p,size,dir){
    const v=clamp(9+size*1.6,9,22),x=dir?.x??0,z=dir?.z??0
    feed.blow({x:p.x+x*2,y:p.y,z:p.z+z*2},[2.2,1.9,2.2],.3,{amount:size*42,velocity:[x*v,1,z*v],force:.5})
  },
  // A free piece hits something hard. Dust follows its kinetic energy.
  chunkHit(feed,p,size,dir,obj){
    const mass=obj?.mass??size,speed=obj?.speed??8,crushed=mass/2.4*clamp((speed-3)/28,0,.7)
    if(crushed<.04)return
    const r=clamp(Math.cbrt(crushed)*2.4,1.6,8)
    burst(feed,p,r,crushed*AREA,{velocity:[(dir?.x??0)*speed*.25,1.2+speed*.08,(dir?.z??0)*speed*.25],force:.25,push:crushed*60})
  },
  // The sheared storey, then the break-up of a whole section.
  collapse(feed,p,size,dir,obj){
    const storey=(obj?.materialVolume??400)/Math.max(1,obj?.layers?.length??4)
    feed.surge(p,clamp(size*1.05,6,18),9,storey*AREA*.8,storey*22,.9)
  },
  impact(feed,p,size,dir,obj){
    if(obj?.kind==='falling'){
      const volume=obj.materialVolume??size*20,v=obj.velocity??{x:0,y:-6,z:0}
      if(size<9){burst(feed,p,size,size*size*3,{velocity:[v.x*.3,v.y*.3,v.z*.3],force:.2});return}
      // The section turns to pieces here: a third of its dust at once, all
      // along its body, the rest when the pieces land.
      const half=[obj.s.x*.6,Math.max(5,obj.s.y*.45),obj.s.z*.6]
      feed.blow(obj.p,half,.8,{amount:volume*AREA*.3,air:volume*18,velocity:[v.x*.55,v.y*.5,v.z*.55],force:.12,heat:.03})
      feed.surge(p,clamp(size*.6,6,15),12,volume*AREA*.12,volume*9,.7)
      return
    }
    burst(feed,p,clamp(size*.8,1.4,8),size*size*2.2,{velocity:[(dir?.x??0)*size*.5,1.4,(dir?.z??0)*size*.5],force:.2})
  },
  dust(feed,p,size,dir){
    const r=clamp(size*.75,1.5,11)
    burst(feed,p,r,size*size*2.6,{velocity:[(dir?.x??0)*size*.45,.8,(dir?.z??0)*size*.45],force:.2})
  },
  shatter(feed,p,size,dir,obj){
    const stone=1-(obj?.glazing??1)*.8
    burst(feed,p,clamp(size*.6,1.4,6),size*size*1.8*stone,{velocity:[(dir?.x??0)*5,0,(dir?.z??0)*5],force:.2})
  },
  creak(feed,p,size){burst(feed,p,clamp(size*.5,1.4,5),size*size,{})},
  // Fuel burns hot and dark, and lifts the dust off the street below it.
  blast(feed,p,size,dir){
    const ground=groundAt(p.x,p.z)
    if(burnsPetrol(feed,p)){
      feed.surge({x:p.x,y:ground+.8,z:p.z},size*.8,10,size*size*1.6,size**3,.3)
      return
    }
    feed.blow(p,[size*.7,size*.7,size*.7],.18,{amount:size*size*5,dark:.78,heat:1.6,air:size**3*2.4,velocity:[0,5,0],force:.1})
    if(p.y-ground<size*.9)feed.surge({x:p.x,y:ground+.8,z:p.z},size*.8,10,size*size*4,size**3,.3)
    else burst(feed,p,size*.6,size*size*3,{})
  },
  excavate(feed,p,size){
    const wet=burnsPetrol(feed,p)
    if(!wet)feed.blow({x:p.x,y:groundAt(p.x,p.z)+1.5,z:p.z},[size*.8,4,size*.8],.5,{amount:size*size*26,air:size**3*1.6,velocity:[0,17,0],force:.4,dark:.12})
    feed.surge({x:p.x,y:groundAt(p.x,p.z)+1,z:p.z},size,14,size*size*(wet?6:16),size**3,.5)
  },
  petrolBlast(feed,p){feed.petrol={x:p.x,z:p.z,until:feed.clock+4}}
}
// What goes up from steel and water is fuel smoke alone. Little of it: soot in
// full sun looks pale, and the flames bring dark smoke of their own.
const smoke={
  blast(feed,p,size){
    feed.blow(p,[size*.7,size*.7,size*.7],.18,{amount:size*size*1.2,dark:1,heat:1.6,air:size**3*1.6,velocity:[0,5,0],force:.1})
  }
}
