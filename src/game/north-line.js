import {vec} from './common.js'
import {landAt} from './world.js'
import {blame} from './score.js'
import {GRID,cellMiddle} from './power.js'
import {pylonLine} from './pylon-line.js'
import {NORTH_LINE} from './north-plan.js'

// The power of the north hangs on one line through the wood. Whatever takes a pylon or a
// wire leaves Fernhill, Pinewood and Highmoor dark. Steel stands a passing flame, but not
// a forest that burns at its feet: that is how a fire cuts the line.
//   up      it still carries power
//   burnt   a fire has taken it
//   away    metres from the nearest flames to a pylon, Infinity without a fire
const NORTH=['hills','pinewood','highmoor']
const HOT=.3,STANDS=6           // heat of the ground at a foot, and seconds that the steel stands it
const COOLS=.5                  // share of that which it loses again in a second without fire
const DOWN=vec(0,-1)

export const northLine=()=>pylonLine({name:'North line',role:'northline',at:NORTH_LINE})
// The blocks of the grid that belong to these lands.
export function blocksOf(...ids){
  const cells=[],p=vec()
  for(let c=0;c<GRID*GRID;c++){
    cellMiddle(c,p)
    if(ids.includes(landAt(p.x,p.z)?.id))cells.push(c)
  }
  return cells
}

export class NorthLine{
  constructor(arena,structure){
    Object.assign(this,{arena,structure,up:true,burnt:false,away:Infinity,seen:structure.revision})
    this.feet=NORTH_LINE.map(([x,z],i)=>({m:structure.ids.get('foot'+i),x,z,heat:0}))
  }
  // Twice a second.
  look(seconds){
    const {arena,structure}=this
    this.away=Infinity
    if(!this.up)return
    if(arena.wildfire?.burning)this.roast(arena.wildfire,seconds)
    if(structure.revision===this.seen)return
    this.seen=structure.revision
    const lost=structure.members.find(m=>!m.standing)
    if(lost)this.fail(lost)
  }
  roast(fire,seconds){
    const {land,front}=fire
    for(const f of this.feet){
      for(let n=0;n<front.count;n++)this.away=Math.min(this.away,Math.hypot(land.x(front.k[n])-f.x,land.z(front.k[n])-f.z))
      f.heat=fire.heat(f.x,f.z)>HOT?f.heat+seconds:Math.max(0,f.heat-seconds*COOLS)
      if(f.heat>=STANDS&&f.m.standing)return this.melt(f,fire)
    }
  }
  melt({m,x,z},fire){
    const {structures}=this.arena
    this.burnt=true
    blame(this.arena,!fire.guilt(x,z),()=>structures.strike(m,1e5,vec(x,m.structure.p.y+3,z),DOWN))
  }
  // Each village is an outage of its own, so that one of them can have its power back.
  fail({p}){
    const {arena}=this
    this.up=false
    arena.emit('transformerBlow',p.clone(),2,null,this)
    for(const id of NORTH)arena.power?.fail(blocksOf(id),p,Infinity)
    arena.emit('notice',p.clone(),1,null,{text:this.burnt?'The fire took the power line':'The north line is down',
      sub:'Fernhill, Pinewood and Highmoor are dark',tone:'good'})
  }
}
