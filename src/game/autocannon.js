import {resolveContact} from './outcomes.js'
import { MAT, TOOLS, clamp } from './common.js'
import { WATER,onLand,waterPoint } from './world.js'
import { breakTile, nearestTile } from './structure.js'
import { markColumn } from './column-impact.js'
import { bridgeShot } from './bridge-damage.js'
import { boatShot } from './boat-damage.js'
import { dispersion, markStrike } from './sighting.js'
import { intercept } from './missiles.js'
import { gravity } from './gravity.js'

const slot=4
const flightSpeed=371
const WARMTH=.01675     // of one round: sixty of them make the barrel too hot

export function coolBarrel(arena,dt) {
  if(arena.overheat>0) {
    arena.overheat=Math.max(0,arena.overheat-dt)
    arena.heat=Math.max(.12,arena.heat-dt*.42)
  } else if(arena.time-(arena.lastRound??-1)>.18) {
    arena.heat=Math.max(0,arena.heat-dt*.31)
  }
}

// Rounds have their own time of flight. The first shot of a cold burst is
// accurate. Recoil and sustained barrel heat then open the spread.
export function fireRound(arena,origin,dir){
  const spread=dispersion(arena)
  const v=dir.clone().add(arena.scatter(spread)).normalize().multiplyScalar(flightSpeed)
  arena.projectiles.push({kind:'auto',p:origin.clone(),v,life:1.26})
  arena.heat=Math.min(1,arena.heat+WARMTH)
  arena.lastRound=arena.time
  if(arena.heat===1)arena.overheat=2.12
  arena.cooldowns[slot]=arena.overheat||TOOLS[slot].cooldown
  arena.emit('auto',origin.clone(),1,dir)
}

export const facing=(hit,dir)=>hit.normal.lengthSq()>.1?hit.normal:dir.clone().negate()
export const bayAt=hit=>hit.tile?.alive && hit.row ? hit : nearestTile(hit.obj,hit.p)
// One round into a facade, or a share of one that leaves its own `mark`.
// Returns true once the bay behind it is gone.
export function bore(arena,hit,dir,amount=1,mark=markColumn){
  const {p,obj}=hit
  if(hit.fitting&&arena.indoors.strike(hit,dir,amount))return true
  const picked=bayAt(hit)
  if(!picked)return true
  const {row,tile}=picked
  const thickness=hit.part?.pillar||tile.strength>1?3:hit.part?.mat===MAT.CONCRETE?2:1
  tile.boreHits=(tile.boreHits||0)+amount
  if(tile.boreHits>=thickness){
    if(breakTile(row,tile))arena.wound(obj,[tile],p,'cut')
    arena.rebuild()
  }else{
    obj.paint=(obj.paint||0)+1
    if(mark(hit,tile,dir)){
      row.pitted=true
      obj.boreRevision=(obj.boreRevision||0)+1
      arena.changed.add(obj)
      arena.rebuild()
    }else arena.revision++
    arena.award(p,42,'hit',undefined,obj)
  }
  return !tile.alive
}
// The share of a storey's strength that shells may take, whoever caused the
// rest of the damage. A storey can give way once a third is gone, and that
// happens steps later, when nobody knows any more who fired. Responders scar a
// building, but only the player brings it down.
const SHELL_LOSS=.2
function withstands(tower,bay){
  return !tower.failure&&bay.row.load-bay.tile.strength>=bay.row.capacity*(1-SHELL_LOSS)
}
// A tank shell counts as two rounds: enough for a bay, half enough for a
// column. Cars are dented and shoved, but never set on fire. What responders
// break earns the player neither points nor stars. Returns whether anything
// took damage.
export function shellStrike(arena,hit,dir){
  const {p,obj}=hit
  const car=obj?.vehicle&&!obj.military
  if(!car&&obj?.kind!=='tower')return false
  arena.unpaid=true
  try{
    if(!car){
      if(hit.fitting&&arena.indoors.strike(hit,dir,2))return true
      const bay=bayAt(hit)
      if(!bay||!withstands(obj,bay))return false
      for(let i=0;i<2&&!bore(arena,hit,dir);i++);
      return true
    }
    arena.activate(obj)
    if(!obj.body)return false
    obj.body.applyImpulseAtPoint(dir.clone().multiplyScalar(Math.min(4.2,obj.mass*3)),p,true)
    if(!obj.wrecked&&obj.damage<.35)arena.damageVehicle(obj,p,facing(hit,dir),.315)
    return true
  }finally{arena.unpaid=false}
}

// Rounds of rifle calibre, from the gun beside that of a tank: this share of what
// a 50 mm round does, and next to nothing against armour.
const LIGHT=.25,ARMOUR={tank:.02,apc:.07}
function strike(arena,hit,dir,light=false){
  const {p,obj}=hit,share=light?LIGHT:1
  const normal=facing(hit,dir)
  arena.emit('pierce',p.clone(),hit.fitting?1:obj.kind==='tower'?2.8:1.8,normal)
  if(obj.kind==='ground'||obj.kind==='ruin')return
  if(obj.kind==='bridge')return bridgeShot(arena,hit,'round',dir)
  if(obj.kind==='boat')return boatShot(arena,hit,'round',dir)
  if(obj.kind==='structure')return arena.structures?.shot(hit,'round',dir,share)
  if(obj.kind==='tower')bore(arena,hit,dir,share)
  else if(obj.military){
    arena.response?.damage(obj,p,45*(light&&ARMOUR[obj.kind]||share),dir)
  }else if(obj.kind==='falling'){
    obj.damage?.(p,3.8,dir,true)
  }else if(!obj.nick||obj.nick(share*.55)){
    arena.activate(obj)
    if(!obj.body)return
    obj.unpaid=!!arena.unpaid
    const m=Math.max(.008,obj.body.mass())
    const impulse=dir.clone().multiplyScalar(clamp(1.46,0,m*26))
    obj.body.applyImpulseAtPoint(impulse,p,true)
    if(obj.vehicle&&!obj.wrecked){
      arena.damageVehicle(obj,p,normal,.315*share)
      obj.boreHits=(obj.boreHits||0)+share
      // One is enough with the gift of Cinder Point, see gifts.js.
      if(obj.boreHits>=(arena.gifts?.has('refinery')?1:obj.kind==='tanker'?2:3))arena.ignite(obj,.12)
    }else if(obj.kind==='section' && !obj.thrown){
      obj.breakAt=Math.min(obj.breakAt,arena.time+.12)
    }
    if(!obj.hit){arena.award(p,75);obj.hit=true}
  }
}

export function advanceRound(arena,shot,dt){
  shot.v.y-=gravity*dt
  const dir=shot.v.clone().normalize()
  // Swept segment catches thin columns between two consecutive solver steps.
  const reach=shot.v.length()*dt+.005
  if(intercept(arena,shot.p,dir,reach,dt))return false
  const hit=arena.physics.ray(shot.p,dir,reach,arena.held,true)
  const surface=waterPoint(shot.p,dir,hit?.dist??reach)
  const contact=arena.crowd?.personRay?.(shot.p,dir,hit?.dist??reach)
  if(contact){
    markStrike(arena,contact.p,{person:true})
    resolveContact(arena.crowd,contact,dir,3.8,'auto')
    arena.emit('contact',contact.p)
    return false
  }
  if(surface){
    arena.emit('splash',surface,1.35)
    return false
  }
  if(hit){
    markStrike(arena,hit.p,hit.obj)
    // The shell of a deck gun does the work of two rounds.
    for(let i=shot.heft??1;i>0;i--)strike(arena,hit,dir,shot.light)
    return false
  }
  shot.p.addScaledVector(shot.v,dt)
  shot.life-=dt
  return shot.life>0 && shot.p.y>(arena.city?.expanded?(onLand(shot.p.x,shot.p.z)?-17:WATER):0)
}
