import {vec} from '../common.js'

// Whoever drives the harvester of the mill clears the wood with it: a tree that its
// head reaches is sawn off at the foot and falls to the side, away from the cab.
const HEAD=[0,0,-6.3]             // metres from the middle of the machine to its head
const REACH=2.1,EVERY=.3          // metres around the head, seconds for one tree
const STUMP=.3,PUSH=.35           // metres that stay, and how hard the arm pushes
const at=vec(),way=vec()

export class Harvester{
  constructor(arena,player){
    this.arena=arena
    this.player=player
    this.wait=0
    this.told=false
    this.best=-1
    this.least=0
    this.pick=i=>{
      const {trees}=this.arena.forest,d=(trees.x[i]-at.x)**2+(trees.z[i]-at.z)**2
      if(d<this.least&&trees.size[i]>2&&!this.arena.forest.poses.has(i)){this.least=d;this.best=i}
    }
  }
  get machine(){const o=this.player?.craft?.obj;return o?.kind==='harvester'?o:null}
  step(dt){
    const {machine}=this
    if(!machine||(this.wait-=dt)>0)return
    this.wait=EVERY
    const {arena}=this,{forest}=arena
    if(!forest)return
    if(!this.told){
      this.told=true
      arena.emit('notice',machine.p.clone(),1,null,{text:'Timber harvester',sub:'Its saw fells every tree you drive up to',tone:'info'})
    }
    at.fromArray(HEAD).applyQuaternion(machine.q).add(machine.p)
    this.best=-1
    this.least=REACH*REACH
    forest.near(at.x,at.z,REACH,this.pick)
    if(this.best>=0)this.saw(this.best,machine)
  }
  saw(i,machine){
    const {arena}=this,{forest}=arena,{trees}=forest
    way.set(1,0,-.7).applyQuaternion(machine.q)
    at.set(trees.x[i],trees.y[i]+STUMP,trees.z[i])
    // A clean cut, see loosen() in forest-fall.js.
    forest.trunks.owner(i).kerf=1
    forest.falls.fell(i,way.x,way.z,PUSH,0,STUMP/trees.size[i])
    arena.emit('woodCut',at.clone(),1.4,way.clone().normalize())
  }
}
