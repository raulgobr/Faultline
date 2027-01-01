import {clamp,vec} from './common.js'
import {Quake} from './quake.js'
import {Tornado} from './tornado.js'

// Earthquake, tornado and flood wave, one at a time. They are started by the
// sandbox, by a mission, or by themselves while `arena.rules.disasters` is on.
// While the city is at peace nothing here runs and nothing is searched.
//
//   start(kind,options)  true if it has begun. `paid` lets the player score
//                        with it, `seconds` and `force` change its size,
//                        see quake.js and tornado.js for the rest
//   active               null or {kind,left,seconds,power,p}: seconds left,
//                        how hard it blows or shakes from 0 to 1, and where
//   stop()               ends it at once, and the aftershocks with it
const FIRST=[45,80],PAUSE=[150,260]     // seconds until the city is struck again
export const FLIGHT=25                  // seconds after it in which people still flee
const makers={
  quake:(arena,player,o)=>new Quake(arena,player,o),
  tornado:(arena,player,o)=>new Tornado(arena,player,o),
  flood:(arena,player,o)=>new Wave(arena,o)
}
export const DISASTERS=Object.keys(makers)

// The water has its own system (flood.js). This one only keeps the others
// from starting on top of it.
class Wave{
  constructor(arena,options){
    this.arena=arena
    this.kind='flood'
    this.p=vec()
    this.power=1
    this.seconds=options.seconds??90
    this.age=0
    this.begun=!!arena.flood?.start&&arena.flood.start(options)!==false
  }
  get left(){return Math.max(0,this.seconds-this.age)}
  step(dt){
    this.age+=dt
    if(this.arena.viewer)this.p.copy(this.arena.viewer)
    return !!this.arena.flood?.active
  }
  stop(){this.arena.flood?.stop?.()}
}

export class Disasters{
  constructor(arena,player){
    Object.assign(this,{name:'disasters',arena,player,active:null,run:null,paid:false,due:Infinity,last:null,shocks:null,calmAt:0})
  }
  start(kind,options={}){
    const {arena,player}=this
    if(this.run||!makers[kind]||arena.flood?.active)return false
    const run=makers[kind](arena,player,options)
    if(run.begun===false)return false
    this.run=run
    this.paid=!!options.paid
    if(!options.echo)this.shocks=null
    this.last=kind
    this.active={kind,left:run.left,seconds:run.seconds,power:run.power,p:run.p,echo:!!options.echo}
    this.work(()=>run.begin?.())
    return true
  }
  stop(){
    const {run}=this
    this.shocks=null
    if(!run)return
    this.finish()
    this.work(()=>run.stop())
  }
  // What a disaster destroys is nobody's doing: no points, and no stars.
  work(job){
    const {arena}=this,before=arena.unpaid
    arena.unpaid=!!before||!this.paid
    try{job()}finally{arena.unpaid=before}
  }
  step(dt){
    const {arena,run}=this
    if(!run){
      if(this.shocks||arena.rules?.disasters)this.wait()
      else this.due=Infinity
      return
    }
    const before=arena.unpaid
    let goes
    arena.unpaid=!!before||!this.paid
    try{goes=run.step(dt)}finally{arena.unpaid=before}
    const {active}=this
    active.left=run.left
    active.power=run.power
    if(goes)return
    this.finish()
    this.work(()=>run.stop())
    if(run.shocks)this.shocks={times:run.shocks,paid:this.paid}
  }
  finish(){
    if(!this.paid)this.calmAt=this.arena.time+FLIGHT
    this.run=this.active=null
    this.due=Infinity
  }
  // Whether something that nobody has touched, and that breaks now, is the doing
  // of a disaster without points. A core that the flood has melted goes up long after
  // the water has gone. Until the player has a first point, the unrest that it leaves in
  // the streets is not his either. See nobodys() in score.js.
  get upsets(){
    const {arena,calmAt}=this
    if(this.run&&this.paid)return false
    return !!(this.run||arena.reactor?.upsets||arena.time<calmAt||calmAt>0&&arena.score?.total===0)
  }
  // Between two disasters: the earth settles after a quake, and in a city
  // that is meant to suffer the next one follows after a few minutes.
  wait(){
    const {arena,shocks}=this
    if(arena.flood?.active)return
    if(shocks){
      if(arena.time<shocks.times[0])return
      shocks.times.shift()
      const {length}=shocks.times
      this.shocks=length?shocks:null
      this.start('quake',{echo:true,paid:shocks.paid,force:.34+.09*length})
      return
    }
    if(this.due===Infinity)this.due=arena.time+arena.range(...(this.last?PAUSE:FIRST))
    if(arena.time<this.due)return
    const kinds=DISASTERS.filter(kind=>kind!==this.last&&(kind!=='flood'||arena.flood?.start))
    if(!this.start(kinds[Math.floor(arena.random()*kinds.length)]))this.due=arena.time+20
  }
  hud(){
    const {run}=this
    if(!run?.card)return null
    const {title,text,tone}=run.card()
    return {id:'disaster',title,text,tone,bar:clamp(run.left/run.seconds,0,1),timer:Math.max(0,Math.ceil(run.left))}
  }
  marks(add){this.run?.marks?.(add)}
  draw(scene,view,castShadows){
    this.cracks?.draw(scene)
    this.run?.draw?.(scene,view,castShadows)
  }
  // How the ground moves right now, for the renderer. Null when it does not.
  get sway(){return this.run?.sway??null}
  dispose(){
    this.run=this.active=this.shocks=this.cracks=this.player=null
  }
}

export function createDisasters(arena,player){
  return new Disasters(arena,player)
}
