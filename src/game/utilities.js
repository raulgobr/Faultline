import {ID,MAT as M,part,seeded} from './common.js'
import {onLand} from './world.js'
import {blame} from './score.js'
import {PipeNet} from './utilities-net.js'
import {Water} from './utilities-water.js'
import {Gas} from './utilities-gas.js'

// Hydrants, water mains and gas lines under the streets. Whoever breaks the
// ground or knocks a hydrant over lets them out. The rest of the game reads
// `jets`, `pools`, `leaks` (hissing, or in flames when `lit`) and `chain`.
//
// How likely each blow is to open the gas line. An ordinary rampage of five
// minutes should see two or three leaks, so that they stay a surprise.
export const ODDS={crater:.2,tower:.075,quake:.5}
const GAS_DEPTH=-1.2              // craters above this leave the line alone
const HEAVY=9,UNDERFOOT=7.5       // a falling block this heavy, this near to it
const PAUSE=38                    // seconds of peace after a leak
const SEEN=130                    // from here nobody makes out a stump
const RIM=0x55585a

export class Utilities{
  constructor(arena){
    this.name='utilities'
    this.arena=arena
    // A dice of its own: the city takes the same course with it as without.
    this.random=seeded(0x9a5)
    this.net=new PipeNet(arena.areas,arena.city.expanded)
    this.water=new Water(arena,this.net,this.random)
    this.gas=new Gas(arena,this.net,this.random)
    this.stumps=[]
    this.quietUntil=0
    this.shaken=[]                // when and where an earthquake breaks a line
    for(const o of arena.objects)if(o.kind==='hydrant')o.uprooted=()=>this.shear(o)
  }
  get jets(){return this.water.jets}
  get pools(){return this.water.pools}
  get leaks(){return this.gas.leaks}
  get chain(){return this.gas.chain}
  get flames(){return this.gas.flames}
  depthAt(x,z){return this.water.depthAt(x,z)}

  // A hydrant comes off its pipe, once.
  shear(o){
    o.uprooted=null
    const {x,z}=o.p,jet=this.water.burst(o.p)
    this.stumps.push({p:jet.p,parts:[part(0,-.02,0,.36,.16,.36,RIM,M.METAL,ID,'drum'),part(0,.05,0,.2,.06,.2,0x17191a,M.PLAIN,ID,'drum')],x,z})
  }
  step(dt){
    if(this.water.busy)this.water.step(dt)
    if(this.gas.busy)this.gas.step(dt)
    if(this.shaken.length&&this.shaken[0].at<=this.arena.time)this.quake(this.shaken.shift())
  }
  event(kind,p,size,dir,obj){
    if(!p)return
    if(kind==='excavate')this.dig(p,size)
    else if(kind==='impact'&&obj?.kind==='falling'){if(size>=HEAVY&&p.y<4)this.crush(p,size)}
    else if(kind==='quakeStart')this.shake(p)
    if(this.gas.leaks.length)this.gas.hear(kind,p,size)
  }
  dig(p,radius){
    this.water.open(p,radius)
    const pipe=this.net.near('gas',p.x,p.z,radius*.62)
    if(pipe&&(this.arena.craters.heightAt(pipe.x,pipe.z)??0)<GAS_DEPTH)this.rupture(pipe,ODDS.crater,.45)
  }
  crush(p,size){
    const pipe=onLand(p.x,p.z)&&this.net.near('gas',p.x,p.z,UNDERFOOT)
    if(pipe)this.rupture(pipe,ODDS.tower*size/HEAVY,.8)
  }
  // `runs`: how often the fire then follows the line.
  rupture(pipe,odds,runs){
    const {arena,gas}=this
    if(gas.chain||arena.time<this.quietUntil||this.random()>=odds)return null
    const leak=gas.open(pipe,{runs:this.random()<runs})
    if(leak)this.quietUntil=arena.time+PAUSE
    return leak
  }
  // An earthquake breaks lines around the place for half a minute.
  shake(p){
    for(let i=0;i<7;i++){
      const a=this.random()*6.283,d=30+190*Math.sqrt(this.random())
      if(this.random()<ODDS.quake)this.shaken.push({at:this.arena.time+2+26*this.random(),x:p.x+Math.cos(a)*d,z:p.z+Math.sin(a)*d,unpaid:!!this.arena.unpaid})
    }
    this.shaken.sort((a,b)=>a.at-b.at)
  }
  quake({x,z,unpaid}){
    const pipe=this.net.near('gas',x,z,28)
    if(pipe)blame(this.arena,unpaid,()=>this.gas.open(pipe,{runs:this.random()<.5}))
  }

  draw(scene,view){
    const {eye}=view
    for(const a of this.stumps){
      if((a.x-eye.x)**2+(a.z-eye.z)**2<SEEN*SEEN&&scene.visible(a.p.x-eye.x,a.p.y-eye.y,a.p.z-eye.z,.5))scene.moving.parts(a.parts,a.p)
    }
  }
  dispose(){
    for(const o of this.arena.objects)if(o.kind==='hydrant')o.uprooted=null
  }
}
export function createUtilities(arena,player){return new Utilities(arena)}
