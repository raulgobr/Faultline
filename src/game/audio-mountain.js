import {limit,finite,random,afar} from './audio-space.js'
import {NATURE,groundAt} from './world.js'
import {RESERVOIR} from './terrain.js'
import {BROOKS} from './audio-country.js'

// The cable car, the snow that breaks loose above it, and the dam. All of them follow
// the state of their systems, and cost nothing while the listener is somewhere else.

const ROPE=['ropeway','rope hiss'],FLOOD=['torrent','torrent spray'],LEAK=['dam leak'],SNOW=['avalanche','avalanche spray']
const RIDE=420                    // metres at which a cabin is gone
const VALLEY=700                  // the same for the flood of the dam
const STRAIN=150                  // seconds for which a cracked wall complains
const LOOK=.4
const BELOW=BROOKS[1]
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})

export class Works{
  constructor(){
    this.rope=spot();this.wave=spot();this.drift=spot()
    this.flood={x:0,y:0,z:0}
    this.passed=new Map()
    this.strain=-Infinity
    this.reset()
  }
  reset(){this.next=0;this.groan=0;this.wet=0;this.live=false}
  notice(kind,t){if(kind==='damCrack')this.strain=t+STRAIN}
  step(ear,loops,arena,t){
    const north=arena&&ear.eye.z<NATURE.bottom+120
    if(!north){
      if(this.live){loops.hush(ROPE,.6);loops.hush(FLOOD,.6);loops.hush(LEAK,.6);loops.hush(SNOW,.6);this.live=false}
      return
    }
    this.live=true
    this.cabins(ear,loops,arena.cableway)
    this.slide(ear,loops,arena.cableway?.snow)
    this.dam(ear,loops,arena.reservoir,t)
  }
  // The rope sings where a cabin hangs on it, and most of all inside the cabin.
  cabins(ear,loops,line){
    const {rope,passed}=this
    let best=null,near=RIDE,pace=0
    for(const cabin of line?.cabins??[]){
      if(!cabin?.p)continue
      const d=Math.hypot(cabin.p.x-ear.eye.x,cabin.p.y-ear.eye.y,cabin.p.z-ear.eye.z),speed=Math.abs(finite(typeof cabin.v==='number'?cabin.v:cabin.speed,finite(cabin.velocity?.length?.())))
      this.towers(ear,cabin,passed,d)
      if(d<near){near=d;best=cabin;pace=speed}
    }
    if(!best)return loops.hush(ROPE,.5)
    afar(ear,best.p,5,rope)
    const run=limit(pace/7,0,1.2)
    loops.set('ropeway',{texture:'ropeway',hz:210,q:.12,level:.4*run**.6*(.35+.65*rope.high),pitch:.55+.5*run,smooth:.3,from:rope,send:.15})
    loops.set('rope hiss',{texture:'ropeway',hz:1500,q:.4,level:.2*run*rope.high,pitch:.6+.5*run,smooth:.3,from:rope})
  }
  // Snow that runs: one long roar from where its front is, on top of what it breaks.
  slide(ear,loops,snow){
    if(!(snow?.running>0&&snow.front>=0))return loops.hush(SNOW,1.4)
    const {drift}=this,many=limit(snow.running/60,.2,1)**.5
    afar(ear,snow.at(snow.front),38,drift)
    loops.set('avalanche',{texture:'torrent',hz:170,q:.12,level:1.1*many,pitch:.6,smooth:.5,from:drift,solid:true,send:.3})
    loops.set('avalanche spray',{texture:'cascade',hz:1300,q:.12,level:.3*many*drift.high,pitch:.62,smooth:.5,from:drift})
  }
  towers(ear,cabin,passed,far){
    const {way,towers}=cabin
    if(!Array.isArray(towers)||!Number.isFinite(way))return
    const was=passed.get(cabin)
    passed.set(cabin,way)
    if(was===undefined||far>RIDE||Math.abs(way-was)>30)return
    for(const tower of towers){
      const s=Number.isFinite(tower)?tower:tower?.s
      if((was-s)*(way-s)<0)return ear.play('cableTower',cabin.pivot??cabin.p,1)
    }
  }
  dam(ear,loops,lake,t){
    const {dam}=RESERVOIR,{eye}=ear
    if(!lake||Math.hypot(eye.x-dam.x,eye.z-dam.z)>VALLEY){loops.hush(FLOOD,.8);return loops.hush(LEAK,.8)}
    if(!lake.broken){
      loops.hush(FLOOD,.8)
      this.leaks(ear,loops,finite(lake.jets?.length))
      if(t>this.strain||t<this.groan)return
      if(this.groan)ear.play('damGroan',{x:dam.x+random(-34,34),y:finite(dam.high,30)*.5,z:dam.z},1)
      // It has seconds left once the lake shows through the cracks.
      this.groan=t+(lake.state==='cracked'?random(1.6,3.2):random(5,13))
      return
    }
    loops.hush(LEAK,1.5)
    if(t>=this.next)this.survey(eye,lake,t)
    const {wave,flood}=this
    if(!this.wet)return loops.hush(FLOOD,2.5)
    afar(ear,flood,18,wave)
    loops.set('torrent',{texture:'torrent',hz:190,q:.1,level:1.1*this.wet*(.4+.6*wave.level),pitch:.9,smooth:.4,from:wave,solid:true,send:.2})
    loops.set('torrent spray',{texture:'cascade',hz:2100,q:.16,level:.42*this.wet*wave.high,smooth:.4,from:wave})
  }
  // Water that shoots out of a wall under the weight of a lake.
  leaks(ear,loops,count){
    if(!count)return loops.hush(LEAK,.6)
    const {dam}=RESERVOIR,{wave,flood}=this
    flood.x=dam.x;flood.y=14;flood.z=dam.z+8
    afar(ear,flood,16,wave)
    loops.set('dam leak',{texture:'cascade',hz:2700,q:.18,level:.6*limit(count/10,.25,1)*(.3+.7*wave.high),pitch:1.35,smooth:.4,from:wave,send:.2})
  }
  // The nearest place of the valley below the wall where the water still runs.
  survey(eye,lake,t){
    this.next=t+LOOK
    const {flood}=this
    let near=Infinity,most=0
    for(let i=1;i<BELOW.length;i++)for(let k=0;k<4;k++){
      const u=k/4,x=BELOW[i-1][0]+(BELOW[i][0]-BELOW[i-1][0])*u,z=BELOW[i-1][1]+(BELOW[i][1]-BELOW[i-1][1])*u
      const deep=finite(lake.depthAt?.(x,z),1)
      if(deep<.35)continue
      most=Math.max(most,deep)
      const d=Math.hypot(x-eye.x,z-eye.z)
      if(d<near){near=d;flood.x=x;flood.z=z}
    }
    this.wet=limit(most/5,0,1)
    if(this.wet)flood.y=groundAt(flood.x,flood.z)+2
  }
}
