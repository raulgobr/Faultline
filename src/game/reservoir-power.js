import {vec} from './common.js'
import {landAt} from './world.js'
import {GRID,cellMiddle} from './power.js'

// The power house at the foot of Stillwater Dam. Its turbines light the villages in the
// mountains and the farms: they go dark when the house is lost, when the line over the
// ridge is cut, and when there is no lake any more.
const SERVED=new Set(['highmoor','goldfield','quarry'])
const LOOK=.5,RUNNING=2         // seconds between two looks, and turbines that it takes

export class PowerHouse{
  constructor(reservoir){
    const {arena}=reservoir,find=role=>arena.structures.list.find(s=>s.def.area==='reservoir'&&s.def.role===role)
    Object.assign(this,{reservoir,arena,clock:0,hall:find('powerhouse'),line:find('pylon'),source:null})
    if(!this.hall)return
    this.turbines=this.hall.members.filter(m=>m.id.startsWith('turbine'))
    const cells=[],p=vec()
    for(let c=0;c<GRID*GRID;c++){
      cellMiddle(c,p)
      if(SERVED.has(landAt(p.x,p.z)?.id))cells.push(c)
    }
    this.source=arena.power?.feed('dam',this.hall.p.clone().setY(6),cells,this.hall)??null
    if(this.source)this.source.name='Stillwater Dam'
  }
  // Share of the turbines that still turn.
  get running(){
    if(!this.source?.alive)return 0
    return this.turbines.filter(m=>m.standing).length/this.turbines.length
  }
  step(dt){
    if(!this.source?.alive||(this.clock-=dt)>0)return
    this.clock=LOOK
    const {reservoir,line,turbines,arena}=this,up=turbines.filter(m=>m.standing).length
    const whole=!line||line.revision===this.seen||line.members.every(m=>m.standing)
    this.seen=line?.revision
    if(up>=RUNNING&&whole&&!reservoir.broken)return
    arena.power.lose(this.source,Infinity)
    if(reservoir.near&&!reservoir.broken&&reservoir.state==='whole')
      arena.emit('notice',this.source.p.clone(),1,null,{text:'Stillwater is off the grid',sub:'Highmoor, Goldfield and the quarry stay dark',tone:'warn'})
  }
  dispose(){this.arena=this.reservoir=this.hall=this.line=this.source=null}
}
