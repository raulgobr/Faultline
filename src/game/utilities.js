import {ID,MAT as M,clamp,part,seeded,vec} from './common.js'
import {onLand} from './world.js'
import {blame} from './score.js'
import {PipeNet} from './utilities-net.js'
import {Water} from './utilities-water.js'
import {Gas} from './utilities-gas.js'

// Hydrants, water mains and gas lines under the streets. Whoever breaks the
// ground or knocks a hydrant over lets them out. The rest of the game reads
// `jets`, `pools` and `leaks` (hissing, or in flames when `lit`). Where a district has
// lost its water, see districts.js, hydrants and mains stay dry.
//
// How likely each blow is to open the gas line. An ordinary rampage of five
// minutes should see two or three leaks, so that they stay a surprise. After
// each of them there is a pause, and then the odds grow back to these: whoever
// wrecks the city at twice the pace gets hardly more of them.
export const ODDS={crater:.08,tower:.03,quake:.5}
const PAUSE=55,RIPE=60            // seconds
const GAS_DEPTH=-1.2              // craters above this leave the line alone
const HEAVY=9,UNDERFOOT=7.5       // a falling block this heavy, this near to it
const SEEN=130                    // from here nobody makes out a stump
const AFAR=420                    // and from here no longer the water in a crater
const RIM=0x55585a,MURKY=0x3f5a58
const at=vec(),flat=vec()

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
  get flames(){return this.gas.flames}
  depthAt(x,z){return this.water.depthAt(x,z)}

  // A hydrant comes off its pipe, once.
  shear(o){
    o.uprooted=null
    const {arena}=this,{x,z}=o.p
    if(!arena.districts?.dry?.(o.p))this.water.burst(o.p)
    this.stumps.push({p:vec(x,arena.streetHeight(o.p)+.12,z),parts:[part(0,-.02,0,.36,.16,.36,RIM,M.METAL,ID,'drum'),part(0,.05,0,.2,.06,.2,0x17191a,M.PLAIN,ID,'drum')],x,z})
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
    else if(kind==='quakeStart')this.shake(p,obj?.echo?3:7)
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
    const {arena,gas}=this,due=clamp((arena.time-this.quietUntil)/RIPE,0,1)
    if(gas.chain||this.random()>=odds*due)return null
    const leak=gas.open(pipe,{runs:this.random()<runs})
    if(leak)this.quietUntil=arena.time+PAUSE
    return leak
  }
  // An earthquake breaks lines around the place for half a minute, and an
  // aftershock (`echo`) some more.
  shake(p,tries){
    for(let i=0;i<tries;i++){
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
    for(const a of this.pools){
      const dx=a.x-eye.x,dz=a.z-eye.z,far=dx*dx+dz*dz
      // The ground around the crater hides the rim of the disc.
      if(far<AFAR*AFAR&&scene.visible(dx,a.level-eye.y,dz,a.radius))scene.moving.add('drum',at.set(a.x,a.level-.03,a.z),flat.set(a.radius*2,.06,a.radius*2),ID,MURKY,M.GLASS)
    }
    for(const a of this.stumps){
      if((a.x-eye.x)**2+(a.z-eye.z)**2<SEEN*SEEN&&scene.visible(a.p.x-eye.x,a.p.y-eye.y,a.p.z-eye.z,.5))scene.moving.parts(a.parts,a.p)
    }
  }
  dispose(){
    for(const o of this.arena.objects)if(o.kind==='hydrant')o.uprooted=null
  }
}
export function createUtilities(arena,player){return new Utilities(arena)}
