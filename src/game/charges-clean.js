import {vec} from './common.js'
import {towerTarget} from './missions-targets.js'

// A demolition that brings its building down and hurts no other one is paid twice. It is
// judged once nothing of it has been falling for a moment. Every house with a charge in it
// was meant: several of them may come down together, and none of them is a neighbor.
const CALM=2.4            // seconds, as for the missions

export class Demolition{
  constructor(arena,chain){
    this.arena=arena
    this.chain=chain
    this.houses=new Map()
    this.calm=arena.time
  }
  // A charge goes off, in a house or somewhere else.
  add(house){
    this.calm=this.arena.time
    if(house&&!this.houses.has(house))this.houses.set(house,towerTarget(house))
  }
  // Returns true as soon as it is over.
  settled(){
    const {arena,chain}=this,{time,falling,city}=arena
    if(falling.some(s=>s.chain===chain&&!s.hanging)||
      city.towers.some(b=>b.failure?.chain===chain||b.front?.chain===chain))this.calm=time
    return time-this.calm>=CALM
  }
  get clean(){
    const houses=[...this.houses.values()],own=houses.filter(a=>this.arena.score.lost(this.chain,a.obj)).length
    return own===this.chain.buildings&&houses.some(a=>!a.left()&&this.arena.score.lost(this.chain,a.obj))
  }
  reward(){
    const {arena,chain}=this
    if(!this.clean||!arena.score.payAgain(chain))return
    const [b]=this.houses.keys()
    arena.emit('cleanCut',vec(b.x,b.base,b.z),1)
    arena.emit('notice',vec(b.x,b.base+9,b.z),1,null,{text:'Clean demolition',sub:'No other building hurt: double pay',tone:'good'})
  }
}
