import {vec} from './common.js'
import {waterPoint} from './world.js'
import {resolveContact} from './outcomes.js'
import {breakTile} from './structure.js'

// The arc cutter burns for three seconds and then has to cool for two. Its own job is
// whatever stands on a single leg: a crane, a pylon, a mast, a bridge, Goliath. One beam
// is enough for any of them, but it ends after 120 metres.
//   arena.cutterHeat   0 to 1
//   arena.cutterHot    true from the moment it is too hot until it is cold again
export const SLOT=1
export const REACH=120
export const BURN=3,COOL=2    // seconds
const REST=.25                // seconds without a beam before it begins to cool
const PULSE=.066              // seconds from one pulse to the next
const DONE=1e-6

export function fireCutter(arena,origin,dir){
  if(arena.cutterHot)return
  const hit=arena.physics.ray(origin,dir,REACH,null,true),far=hit?.dist??REACH
  const surface=waterPoint(origin,dir,far),contact=arena.crowd?.personRay?.(origin,dir,far)
  arena.beam=contact?.p||surface||hit?.p||origin.clone().addScaledVector(dir,REACH)
  // Nothing glows where the beam only ends in the air.
  arena.beamFree=!(contact||surface||hit)
  if(arena.beamFree||arena.cutDelay>0)return
  arena.cutDelay=PULSE
  arena.response?.event('cutterPulse',origin,1)
  if(contact){
    resolveContact(arena.crowd,contact,dir,1.45,'cutter')
    arena.emit('contact',contact.p)
  }
  else if(surface)arena.emit('splash',surface,.57)
  else arena.cut(hit,dir)
}

// Every step, whatever is in hand.
export function coolCutter(arena,dt){
  if(arena.rules?.endless){
    arena.cutterHeat=0
    arena.cutterHot=false
    return
  }
  // The pause behind a pulse counts as well. So tapping brings no more beam than holding.
  if(!arena.cutterHot&&(arena.beam||arena.cutDelay>0))return heatUp(arena,dt)
  if(!arena.cutterHeat||!arena.cutterHot&&arena.time-arena.cutterAt<REST)return
  const left=arena.cutterHeat-dt/COOL
  arena.cutterHeat=left>DONE?left:0
  if(!arena.cutterHeat)arena.cutterHot=false
}
function heatUp(arena,dt){
  arena.cutterAt=arena.time
  arena.cutterHeat=Math.min(1,(arena.cutterHeat||0)+dt/BURN)
  if(arena.cutterHeat<1-DONE)return
  arena.cutterHeat=1
  arena.cutterHot=true
  arena.emit('cutterHiss',(arena.viewer??arena.beam??vec()).clone(),1)
  arena.beam=null
}

// --- what one pulse does --------------------------------------------------------------
// Any single leg is through before the beam is too hot, also the one of a harbor crane
// with its 46 tonnes. Chimneys, silos and halls are no legs: they take as long as they take.
const STEEL=14                // strength of a pulse, see steelwork-damage.js
const LEG=2.2                 // tonnes a metre, the heaviest one that counts as a leg
const PULSES=36
export const onSteel=m=>m.standing&&m.mass<=LEG*(m.long||0)?Math.max(STEEL,m.maxHp/PULSES):STEEL

// Goliath hardly notices a hit of less than 60, see boss-armor.js. On its legs the beam
// bites twice, so that one of three seconds cuts through a knee.
const ARMOR=30,BITE=60,LIMB={thigh:true,shin:true}
export function onArmor(arena,u,p,dir){
  if(!LIMB[u.zone])return arena.response?.damage(u,p,ARMOR*(arena.perks?.cutter??1)**.5,dir)
  for(let i=0;i<2;i++)arena.response?.damage(u,p,BITE,dir)
}

// The last upgrade: a pulse takes all the bays beside the one that it hit, from one corner
// of the house to the other. Returns them. `n` is the normal of the wall.
export function sweep(arena,b,first,{p,normal:n},dir){
  const row=b.rows.find(r=>r.tiles.includes(first)),taken=[]
  if(!row)return taken
  const face=Math.abs(n.x)+Math.abs(n.z)>.5?n:dir,turned=Math.abs(face.x)>Math.abs(face.z)
  const out=(turned?b.dx*Math.sign(n.x):b.dz*Math.sign(n.z))*.5
  const at=tile=>turned?vec(tile.p.x+out,p.y,tile.p.z):vec(tile.p.x,p.y,tile.p.z+out)
  let a=at(first),c=a
  for(const tile of row.tiles){
    if((turned?tile.i!==first.i:tile.j!==first.j)||tile!==first&&!breakTile(row,tile))continue
    const q=at(tile)
    if(tile!==first){
      taken.push(tile)
      arena.emit('spark',q,.9,n)
    }
    if(turned?q.z<a.z:q.x<a.x)a=q
    if(turned?q.z>c.z:q.x>c.x)c=q
  }
  // Where the beam went along, for the picture. See effects-tools.js.
  if(taken.length)arena.cutterRow={a,b:c,at:arena.time}
  return taken
}
