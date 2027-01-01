import {Fleet} from './ramp-fleet.js'
import {Turn} from './ramp-turn.js'
import {Bridge} from './ramp-bridge.js'
import {Solid} from './ramp-bridge-solid.js'
import {drawGear,drawUnits} from './ramp-view.js'
import {Brigade,FOAM} from './ramp-fire.js'
import {Errands} from './ramp-errands.js'
import {Seats} from './ramp-seats.js'
import {STANDS} from './airfield-plan.js'

// The life on the apron of Breakwater International: whoever fuels, loads, feeds, tows and
// guards the aircraft that arena.airtraffic has parked. Only what is near the player
// exists. arena.ramp, a system of systems.js:
//   fleet    everybody who drives, see ramp-fleet.js
//   turns    Map(id of the stand -> Turn), see ramp-turn.js
//   closed   null or why nobody works
const NEAR=330,LEFT=400            // metres: a stand comes to life, and is given up again
const MOST=6                       // stands at the same time
const NEARER=65                    // metres by which a stand has to be nearer to take the place of another
const CREWS=3,SEEN=170             // stands with people, and how far away these may be
const BEAT=.5
class Ramp{
  constructor(arena,player){
    Object.assign(this,{name:'ramp',arena,player,fleet:new Fleet(arena),turns:new Map(),bridges:new Map(),closed:null,next:0,awake:false})
    this.brigade=new Brigade(this)
    this.errands=new Errands(this)
    this.seats=new Seats(this)
    this.fleet.onLoss=unit=>this.seats.leave(unit)
  }
  // Nothing of it is there for somebody who cannot see the field.
  far(eye){return Math.abs(eye.x)>1500||Math.abs(eye.z-950)>800}
  // The reactor has sent everybody home, the fire brigade as well.
  get grounded(){return this.closed==='reactor'}
  step(dt){
    const {arena,fleet,turns}=this,eye=arena.viewer??this.player?.eye
    if(!eye)return
    if(!this.awake&&this.far(eye))return
    fleet.player=this.eye=eye
    fleet.stopped=!!this.closed
    if(arena.time>=this.next){
      this.next=arena.time+BEAT
      this.watch(eye)
    }
    if(!this.awake)return
    for(const t of turns.values())t.step(dt)
    for(const b of this.bridges.values())b.step(dt)
    fleet.step(dt)
    if(this.driven&&this.player.craft!==this.driven){this.driven=null;this.brigade.letGo()}
    this.brigade.step(dt)
    this.errands.step()
    for(const t of turns.values())t.hang()
  }
  // Which stands are close enough to be worth it.
  watch(eye){
    const {turns,arena}=this,entries=arena.airtraffic?.stands
    this.closed=arena.airtraffic?.closed??null
    if(!entries)return
    for(const [id,t] of turns){
      const {x,z}=t.stand
      if(Math.hypot(x-eye.x,z-eye.z)>LEFT){t.dispose();turns.delete(id)}
    }
    this.extend(entries,eye)
    let best=null,least=NEAR,last=null,most=0
    for(const [id,entry] of entries){
      const d=Math.hypot(entry.stand.x-eye.x,entry.stand.z-eye.z),turn=turns.get(id)
      if(turn){if(d>most&&turn.tug?.state!=='pushing'){most=d;last=id}}
      // The parked freighter at F3 never leaves and has its own loader and containers.
      else if(d<least&&!(entry.resident&&entry.stand.cargo)){least=d;best=[id,entry]}
    }
    // One at a time: the next one follows half a second later. Who walks on along the
    // pier takes the crews with him, if he can, from behind his back.
    if(best&&turns.size>=MOST&&last&&most>least+(this.seen(entries.get(last).stand,eye,most)?NEARER*2:NEARER)){turns.get(last).dispose();turns.delete(last)}
    if(best&&turns.size<MOST)turns.set(best[0],new Turn(this,best[1]))
    this.crews(eye)
    this.brigade.watch(eye)
    this.errands.watch(eye)
    this.fleet.forget()
    this.awake=turns.size>0||this.bridges.size>0&&!this.far(eye)||this.fleet.units.length>0||this.fleet.strays.length>0||!!this.driven
  }
  seen({x,z},eye,d){
    const dir=this.player?.dir
    return !!dir&&(x-eye.x)*dir.x+(z-eye.z)*dir.z>.3*d
  }
  // All bridges of the piers are there as soon as somebody can see them. Where nobody
  // works they stand at the door of whatever is parked.
  extend(entries,eye){
    const {bridges,turns,arena}=this
    if(!this.built){
      this.built=true
      for(const [id,{stand}] of entries)if(stand.pier&&stand.pier!=='T'){
        const bridge=new Bridge(stand)
        bridge.solid=new Solid(bridge,arena)
        bridges.set(id,bridge)
      }
    }
    for(const [id,bridge] of bridges){
      const {state,plane}=entries.get(id)
      bridge.solid.watch(eye)
      if(bridge.broken){
        bridges.delete(id)
        if(turns.has(id))turns.get(id).bridge=null
        continue
      }
      if(turns.has(id))continue
      if(state==='docked'&&plane&&!plane.dead){if(!bridge.wanted||bridge.type!==plane.type){bridge.type=plane.type;bridge.jump(1)}}
      else if(bridge.wanted)bridge.jump(0)
    }
  }
  crews(eye){
    const list=[...this.turns.values()].map(t=>({t,d:Math.hypot(t.stand.x-eye.x,t.stand.z-eye.z)})).sort((a,b)=>a.d-b.d)
    // A closed airport hires nobody, and nobody vanishes: see command() and Errands.fetch.
    for(const [i,{t,d}] of list.entries())if(t.gang?.scattered(this.arena.time))t.staff(false)
    else t.staff(this.closed?!!t.gang&&d<SEEN+80:i<CREWS&&d<SEEN+(t.gang?25:0))
  }
  draw(scene,view,castShadows){
    if(!this.awake)return
    drawUnits(view,this.fleet.units,scene,castShadows)
    drawUnits(view,this.fleet.strays,scene,castShadows)
    this.brigade.draw(scene)
    for(const b of this.bridges.values())b.draw(scene,castShadows)
    for(const t of this.turns.values())if(t.gear)drawGear(scene,t.gear,castShadows)
  }
  // Who sits on the open ones, for the crowd to draw.
  people(view,forward){return this.seats.people(view,forward)}
  // The player at the wheel of one of these. Only the tender does something more.
  drive(craft,controls,dt){
    if(craft.obj.kind!=='crashtender')return
    if(this.driven!==craft){
      this.driven=craft
      // The trigger belongs to the cannon.
      craft.armed=true
      craft.muzzleSpeed=FOAM
      this.arena.emit('notice',craft.obj.p,1,null,{text:'Foam cannon',sub:'Hold the fire button. Foam puts out fires on the field and in the city.',tone:'calm'})
    }
    this.brigade.cannon(craft.obj,craft.aim.p,controls.fire,dt)
    craft.obj.unit.siren=!!craft.siren
    craft.obj.unit.flash=this.arena.time*9|0
  }
  event(kind,p,size,dir,obj){
    if(kind==='blast'&&p&&size)for(const b of this.bridges.values()){
      b.solid.blast(p,size)
      // It does not wait for the next round.
      if(b.solid.health<=0)this.next=0
    }
    if(kind==='planeCrash')this.brigade.call(p??obj?.p,Math.max(10,size??10))
  }
  dispose(){
    for(const t of this.turns.values())t.dispose()
    this.turns.clear()
    this.errands.dispose()
    for(const b of this.bridges.values())b.solid.leave()
    this.fleet.strays.length=0
  }
}
export function createRamp(arena,player){
  if(!arena.areas?.some?.(a=>(a.id??a)==='airport')&&!arena.airtraffic)return null
  return new Ramp(arena,player)
}
export {STANDS}
