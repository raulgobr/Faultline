import {vec,clamp} from './common.js'
import {BAY,HILLS,groundAt,onLand} from './world.js'
import {FloodField,COURSES,ROWS} from './flood-field.js'
import {APPEARS,CREST,DRAIN,EBB,FAR,NEAR,RISE,STAND,arrivalAlong,currentAt,drained,fallenBack,smooth,surfaceAt} from './flood-wave.js'
import {Floats} from './flood-float.js'
import {Swimmers} from './flood-people.js'
import {Bather} from './flood-player.js'
import {Afloat} from './flood-boats.js'
import {Breach} from './flood-damage.js'

// The flood wave: sirens, the sea draws back, a wall of water runs over the
// land, the streets stand under water for a while and run dry again. Started
// by arena.disasters.start('flood') or directly with start({from:'south'}).
//
// The water itself is a function of place and time (flood-wave.js) over a map
// of arrival times (flood-field.js), so asking for its height costs next to
// nothing and an idle flood costs nothing at all.

// From here on, seen from the middle of the island, it rises out of the water.
const OPEN=BAY.bottom+62
const FROM={south:'the south',east:'the east',west:'the west'}
// Mud and puddles dry within this many seconds after the water has gone.
const DRIES=150

export class Flood{
  constructor(arena,player){
    Object.assign(this,{name:'flood',arena,player})
    this.origin=vec()
    // What the water does to things, houses, boats, people and the player.
    this.floats=new Floats(this)
    this.boats=new Afloat(this)
    this.parts=[this.floats,new Breach(this),this.boats,new Swimmers(this),new Bather(this)]
    this.reset()
  }
  reset(){
    // `phase` is null, warning, wave, standing or draining.
    this.active=false
    this.phase=null
    this.from=null
    this.field=null
    this.time=0
    this.ebb=Infinity
    // For cards and sounds: metres until the front reaches the viewer (below
    // zero once it has passed), seconds until then, the depth at the viewer.
    this.front=Infinity
    this.due=Infinity
    this.here=0
    // What stays behind, from 1 to 0.
    this.mud=0
  }

  start({from,origin}={}){
    if(this.active)return false
    const {arena}=this,at=origin??this.player?.eye??arena.viewer
    this.reset()
    this.origin.copy(at??vec()).setY(0)
    this.from=COURSES[from]?from:this.choose(this.origin)
    this.field=new FloodField(arena.city,this.from,this.origin)
    this.revision=arena.revision
    this.active=true
    this.phase='warning'
    this.ebb=arrivalAlong(0)+4+STAND
    for(const part of this.parts)part.begin?.()
    arena.emit('floodWarning',this.origin.clone().setY(2),1)
    arena.emit('notice',this.origin.clone(),1,null,{text:'FLOOD WAVE',sub:`It comes from ${FROM[this.from]}: get off the ground`,tone:'bad'})
    return true
  }
  stop(){
    if(!this.active)return
    for(const part of this.parts)part.end?.(DRIES)
    const mud=this.mud
    this.reset()
    this.mud=mud
  }
  dispose(){
    this.stop()
    for(const part of this.parts)part.dispose?.()
    this.parts.length=0
    this.mud=0
  }
  // From the open side. What lies behind the start of the wave would stay dry,
  // so that counts first, then what the player is looking at.
  choose(p){
    // Behind the hills the only way for it is up from the strait.
    const {player}=this,edges={south:p.z<HILLS.top?FAR:OPEN-p.z,east:OPEN-p.x,west:OPEN+p.x}
    let best='south',low=Infinity
    for(const from in COURSES){
      const [dx,dz]=COURSES[from],dir=player?.dir
      const view=dir?-(dir.x*dx+dir.z*dz)/(Math.hypot(dir.x,dir.z)||1):0
      const toll=Math.max(0,edges[from]-FAR)*2+edges[from]*.1-55*view-(from==='south'?6:0)
      if(toll<low){low=toll;best=from}
    }
    return best
  }

  // Height of the surface above the street. Below zero there is no water on
  // dry land. Everything else follows from it.
  levelAt(x,z){
    const {field,time}=this
    if(!field)return -Infinity
    const tau=time-field.arrival(x,z)
    return surfaceAt(tau,field.strength(x,z),time,field.along(x,z),this.ebb,tau<RISE?field.ashore(x,z):1)
  }
  depthAt(x,z){return this.active?Math.max(0,this.levelAt(x,z)-Math.max(0,groundAt(x,z))):0}
  // Metres per second at the surface.
  flowAt(x,z,out){
    return this.depthAt(x,z)>0?this.current(x,z,out):out.set(0,0,0)
  }
  // Whatever moves now, the water has set going, and nobody calls the police for
  // that. Only what the player has pushed (`unpaid` is false then) or drives counts.
  carries(o){
    return this.active&&o.unpaid!==false&&o!==this.arena.physics.driven
  }
  // The same for whoever knows already that there is water.
  current(x,z,out){
    const {field,time}=this
    return field.heading(x,z,out).multiplyScalar(currentAt(time-field.arrival(x,z),time,field.along(x,z),this.ebb))
  }

  step(dt){
    if(!this.active)return this.after(dt)
    const {arena,field}=this
    this.time+=dt
    if(!field.ready&&field.advance(ROWS))this.ebb=clamp(field.arrival(this.origin.x,this.origin.z),arrivalAlong(0),60)+STAND
    if(arena.revision!==this.revision)this.reopen()
    this.watch()
    for(let i=0;i<this.parts.length;i++)this.parts[i].step(dt)
    if(this.time>this.ebb+DRAIN+EBB)this.stop()
  }
  // Cars that wait to be towed.
  get lost(){return this.floats.tow.lost.length}
  // Mud dries, boats lie on land, lost cars are towed away, see flood-tow.js.
  after(dt){
    if(this.boats.ashore.length)this.boats.hold()
    if(this.mud>0)this.mud=Math.max(0,this.mud-dt/DRIES)
    this.floats.tow.step(dt)
  }
  // Rectangles that stop a boat over flooded land, null for the usual shore.
  banks(boat){return this.boats.banks(boat)}
  // The ground of a fallen building is a street like any other.
  reopen(){
    this.revision=this.arena.revision
    for(const b of this.field.towers)if(!b.rows.length){
      this.field.collapse(b)
      this.boats.reopen()
    }
  }
  watch(){
    const {arena,time,field}=this,eye=arena.viewer??this.origin
    const due=field.arrival(eye.x,eye.z)-time,was=this.phase
    this.due=due
    // It covers the last stretch at walking-out-of-the-way speed only.
    const near=(NEAR)/14
    this.front=due>near?NEAR+(due-near)*48:due*14
    this.here=this.depthAt(eye.x,eye.z)
    const dry=drained(time,this.ebb)
    this.phase=dry>0?'draining':due>0?time<APPEARS+4?'warning':'wave':'standing'
    if(this.phase==='wave'&&was==='warning')arena.emit('floodWave',eye.clone(),CREST)
    this.mud=Math.max(this.mud,smooth(0,1,dry)*(due<0?1:0))
  }
  // 0 to 1, how much of the harbour colour is back.
  get cleared(){return fallenBack(this.time,this.ebb)}

  hud(){
    if(!this.active)return null
    const {due,here,phase,time,ebb}=this
    const card={id:'flood',title:'FLOOD WAVE',tone:'bad'}
    if(phase==='draining')return {...card,tone:'good',text:here>.15?`${here.toFixed(1)} m, running off`:'The water is going down',
      bar:1-drained(time,ebb),timer:Math.max(0,Math.ceil(ebb+DRAIN-time))}
    if(due>0)return {...card,tone:due<9?'bad':'warn',text:`${Math.round(this.front/10)*10} m away, from ${FROM[this.from]}`,
      bar:clamp(1-due/(due+time),0,1),timer:Math.ceil(due)}
    return {...card,tone:'warn',text:here>.15?`${here.toFixed(1)} m deep. Fly or take a boat`:'The streets are under water',
      bar:clamp((ebb-time)/STAND,0,1),timer:Math.max(0,Math.ceil(ebb-time))}
  }
  marks(add){
    if(!this.active||!(this.due>1.5))return
    const {dx,dz}=this.field,eye=this.arena.viewer??this.origin,d=Math.min(this.front,400)
    add(mark.set(eye.x-dx*d,6,eye.z-dz*d),'Wave','bad')
  }
}
const mark=vec()

export function createFlood(arena,player){
  return new Flood(arena,player)
}
// For whoever wants to know whether something can be reached dry.
export const isWet=(flood,p,low=0)=>!!flood?.active&&(onLand(p.x,p.z)?flood.levelAt(p.x,p.z)>p.y+low:true)
