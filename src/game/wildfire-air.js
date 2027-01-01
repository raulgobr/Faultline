import {clamp} from './common.js'
import {heightAt} from './terrain.js'
import {Firecopter} from './firecopter.js'
import {Waterbomber} from './waterbomber.js'

// Who flies against a forest fire, when, and where the water shall go.
const FIRST=70,SECOND=170      // seconds from the first news to the first flying boat, squares for a second one
const EARLY=45,CLOSE=900         // seconds to the helicopter, metres from the player where it appears
const HURRY=3                  // times faster if a village is in danger
const AGAIN=95                 // seconds until another one comes for one that was lost
const STORM=15                 // m/s of wind in which nobody flies
const FAR=1450                 // metres from the player where it appears
const HALF=72,WIDE=11          // half the length of a curtain, half its width
const TRIES=20                 // squares that are looked at for the best line
const AXES=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)])
const RISE=80                  // metres of hill in the way that make a line half as good
// Open water with low ground at both ends: bay, and lake from shore to shore. Hills stand
// around the lake, so what is left of it after the way down has to fill the tanks.
const WATERS=[[-548,-1370,1,0,236,45],[-312,-1370,-1,0,236,45],[350,-150,0,-1,300],[350,-450,0,1,300],[-350,-150,0,-1,300],[-350,-450,0,1,300]]
  .map(([x,z,dx,dz,long,fill])=>({x,z,dx,dz,long,fill}))
// Behind Stillwater Dam there is one way in: up the valley, low over the crest and
// down at once. The lake is short, so it has to fill its tanks within `fill` metres.
const STILLWATER={x:506,z:-1362,dx:0,dz:-1,long:168,fill:64,clear:41}

export class Air{
  constructor(fire){
    this.fire=fire
    this.fleet=[new Waterbomber(fire,0),new Waterbomber(fire,1)]
    this.copter=new Firecopter(fire)
    this.all=[...this.fleet,this.copter]
    this.wait=FIRST
    this.rest=EARLY
    this.quiet=0
    this.losses=0
  }
  get busy(){return this.all.some(a=>a.out||a.gushes.length)}
  // Twice a second for as long as there is a fire or a machine in the air.
  look(seconds,known){
    const {fire}=this,{arena,front}=fire,wind=arena.weather?.wind
    this.quiet=front.count>5?0:this.quiet+seconds
    if(!known||this.quiet>8||Math.hypot(wind?.x??0,wind?.z??0)>STORM)return
    const eye=arena.viewer??{x:0,z:0},b=fire.plumes.list[0]
    if(!b)return
    if(fire.town.threat)seconds*=HURRY
    if((this.rest-=seconds)<=0&&!this.copter.out){
      this.rest=40
      this.copter.start(eye.x+(b.p.x<eye.x?-.8:.8)*CLOSE,clamp(eye.z+.6*CLOSE,-1500,200))
    }
    if((this.wait-=seconds)>0)return
    const free=this.fleet.find(a=>!a.out&&!a.gushes.length)
    if(!free||free!==this.fleet[0]&&front.count<SECOND)return
    this.wait=30
    // From the open sea in the west or the east, out of sight.
    const side=b.p.x<eye.x?-1:1,x=eye.x+side*FAR,z=clamp(eye.z-120,-1500,-300)
    free.start(x,z,this.water(x,z,b.p))
    if(free===this.fleet[0]&&!this.losses)arena.emit('notice',b.p.clone(),1,null,{text:'Water bomber on its way',sub:'It scoops water and drops it on the forest fire',tone:'info'})
  }
  // With the lake behind Stillwater Dam as long as it is one.
  waters(){
    const {reservoir}=this.fire.arena
    return reservoir?.state==='whole'?[...WATERS,{...STILLWATER,y:reservoir.level}]:WATERS
  }
  // The shortest way there and on to the flames.
  water(x,z,to){
    let best=WATERS[0],least=Infinity
    for(const w of this.waters()){
      const ex=w.x+w.dx*w.long,ez=w.z+w.dz*w.long
      // It turns around once more if it leaves the water in the wrong direction.
      const turn=300*(1-((to.x-ex)*w.dx+(to.z-ez)*w.dz)/(Math.hypot(to.x-ex,to.z-ez)||1))
      const way=Math.hypot(w.x-w.dx*400-x,w.z-w.dz*400-z)+Math.hypot(to.x-ex,to.z-ez)+turn
      if(way<least){least=way;best=w}
    }
    return best
  }
  // A machine has filled its tanks or emptied them: where to now?
  send(craft){
    const {fire}=this,line=this.quiet>4?null:this.line()
    if(!line)return craft.home()
    if(craft.load>.2)craft.follow('drop',line)
    else craft.follow('scoop',this.water(craft.craft.p.x,craft.craft.p.z,fire.plumes.list[0]?.p??craft.craft.p))
  }
  lost(craft){
    this.losses++
    if(craft===this.copter)this.rest=AGAIN*this.losses
    else this.wait=AGAIN*this.losses
    const {arena}=this.fire
    if(!(craft.craft.unpaid??arena.disasters?.upsets))arena.response?.report?.(180)
  }
  // The line across the flames that has most of them under it, not too steep, and
  // where a village is in danger rather on that side of the fire.
  line(){
    const {fire}=this,{front,land,arena,town}=fire,n=front.count
    if(!n)return null
    const step=Math.max(1,Math.floor(n/140)),v=town.threat?.land
    let best=null,most=0
    for(let t=0;t<TRIES;t++){
      const i=Math.floor(arena.random()*n),k=front.k[i]
      if(front.power[i]<.2)continue
      const x=land.x(k),z=land.z(k)
      const near=v?1+1.6*clamp(1-Math.hypot(x-(v.left+v.right)*.5,z-(v.top+v.bottom)*.5)/500,0,1):1
      for(const [dx,dz] of AXES){
        let hits=0
        for(let j=0;j<n;j+=step){
          const a=land.x(front.k[j])-x,b=land.z(front.k[j])-z
          if(Math.abs(a*dx+b*dz)<HALF&&Math.abs(b*dx-a*dz)<WIDE)hits+=front.power[j]
        }
        if(hits*near<=most)continue
        for(const way of [1,-1]){
          const worth=hits*near/(1+this.hills(x,z,dx*way,dz*way)/RISE)
          if(worth>most){most=worth;best={x,z,dx:dx*way,dz:dz*way}}
        }
      }
    }
    return best&&{x:best.x-best.dx*HALF,z:best.z-best.dz*HALF,dx:best.dx,dz:best.dz,long:HALF*2}
  }
  // Metres of hill that stand in the way of a flight over this place: before it on
  // the way down, below it, and behind it on the way out.
  hills(x,z,dx,dz){
    const here=heightAt(x,z)
    let before=0,below=0,after=0
    for(let d=120;d<=560;d+=110)before=Math.max(before,heightAt(x-dx*d,z-dz*d)-here-d*.16)
    for(let d=-90;d<=90;d+=45)below=Math.max(below,Math.abs(heightAt(x+dx*d,z+dz*d)-here))
    for(let d=120;d<=450;d+=110)after=Math.max(after,heightAt(x+dx*d,z+dz*d)-here-d*.2)
    return before+below*1.5+after*1.5
  }
  step(dt){for(const a of this.all)if(a.out||a.gushes.length)a.step(dt)}
  dispose(){for(const a of this.all){if(a.out)a.leave();a.gushes.length=0}}
}
