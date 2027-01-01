import {clamp} from './common.js'
import {LEVEL,BAYS,ROWS,SILL,STEP,inWorldOf,innerRadius} from './reservoir-plan.js'
import {gateId,gateParts} from './reservoir-wall.js'

// Rain on Stillwater: the brooks of the mountains fill the lake, the three gates of the
// spillway open before it runs over the crest, and white water falls down the wall.
const FILLS=.011                // metres a second in a downpour
const FULL=1.1                  // metres above its level that the lake rises at the most
const OPEN=.35,SHUT=.08         // metres above its level at which the gates open and close
const SINKS=.009                // metres a second with the gates open
const MOVES=7                   // seconds that a gate takes
const NOTCH=.07                 // so much of its way is one picture

export class Gates{
  constructor(reservoir){
    Object.assign(this,{reservoir,lift:0,shown:0,open:false})
    this.gates=Array.from({length:2*BAYS+1},(_,n)=>reservoir.dam.ids.get(gateId(n)))
    this.falls=this.gates.map((m,n)=>({m,n,
      from:inWorldOf((n-BAYS)*STEP,innerRadius(SILL)-.4,SILL+.5),to:inWorldOf((n-BAYS)*STEP,innerRadius(0)-5,ROWS[1])}))
  }
  // How much water falls over the sill, from 0 to 1.
  get pouring(){return this.lift*clamp((this.reservoir.level-SILL)/1.2,0,1)}
  step(dt){
    const {reservoir}=this,rain=reservoir.arena.weather?.rain??0,over=reservoir.level-LEVEL
    if(!rain&&over<=0&&!this.lift)return
    const level=clamp(reservoir.level+(rain*FILLS*(1-over/FULL)-this.lift*SINKS*clamp(over/OPEN,0,1))*dt-(rain?0:.0004*dt),LEVEL,LEVEL+FULL)
    // In steps that can be seen: each of them lays the whole lake anew.
    this.goal=(this.goal??reservoir.level)+level-reservoir.level
    if(Math.abs(this.goal-reservoir.level)>.03||this.goal<LEVEL+.001)reservoir.field.rest(Math.max(LEVEL,this.goal))
    if(over>OPEN&&!this.open)this.turn(true)
    else if(over<SHUT&&this.open)this.turn(false)
    this.move(dt)
  }
  turn(open){
    const {reservoir}=this
    this.open=open
    if(!reservoir.near)return
    reservoir.arena.emit('steelGroan',this.falls[BAYS].from.clone(),6,null,null)
    if(open)reservoir.arena.emit('notice',this.falls[BAYS].from.clone(),1,null,{text:'Stillwater opens its gates',sub:'The lake is full after the rain',tone:'bad'})
  }
  move(dt){
    const goal=this.open?1:0
    if(this.lift===goal&&this.shown===goal)return
    this.lift=clamp(this.lift+Math.sign(goal-this.lift)*dt/MOVES,0,1)
    if(Math.abs(this.lift-this.shown)<NOTCH&&this.lift!==goal)return
    this.shown=this.lift
    this.gates.forEach((m,n)=>{if(m?.standing)m.parts=gateParts(n,this.lift)})
    this.reservoir.dam.revision++
  }
}
