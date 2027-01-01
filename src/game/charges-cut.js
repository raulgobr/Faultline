import {MAT,SHOT_OUT,clamp,vec} from './common.js'
import {breakMix} from './debris.js'
import {design} from './crush-front.js'
import {bridgeShot} from './bridge-damage.js'
import {boatShot} from './boat-damage.js'
import {shaken} from './petrol.js'
import {cutRow,isLevel} from './charges-plan.js'
import {normalOf,pieceOf} from './charges-hold.js'
import {blame} from './score.js'

// What a charge does when it goes off. It cuts what it sits on. The blast
// around it is small: panes, people and cars close by feel it, and the city
// hears it, but it digs no crater and tears no second hole.
const PRESSURE=4.2,PUSH=.62       // m and strength of the pressure wave
const SPLINTERS=3.4,HARM=5.5      // m and strength for people
const PANES=6.5                   // m within which windows burst
const LOUD=3                      // as large a blast as the city hears
const DENT=.95                    // damage to the car it sits on
const PLATE=170                   // hit points of an armoured vehicle
const HULL=15                     // times the beam of the cutter, on a ship
const DECK=2.2                    // times the beam of the cutter, on a bridge
const STEEL=340                   // strength that it takes from any part of a structure, see steelwork-damage.js
const BEAM=2.2                    // tonnes a metre, the heaviest leg or beam that one charge cuts through
const SHAFT=.35                   // share of anything thicker: three do for the foot of a chimney
const LEAVE=3.4                   // m/s that throw a railway car off its track, see train-wreck.js
const normal=vec(),into=vec()

// `later` is when the last charge of the same sequence goes off in this house,
// `chain` the incident that all of them belong to.
export function blow(arena,c,later,chain){
  blame(arena,false,()=>goOff(arena,c,later,chain),chain)
}
function goOff(arena,c,later,chain){
  const {hold}=c,p=c.p.clone(),n=normalOf(c,normal).clone(),dir=into.copy(n).negate().clone()
  arena.emit('chargeBlow',p.clone(),1,n.clone(),hold?.obj??null)
  arena.crowd?.impact?.(p,SPLINTERS,HARM,null)
  if(hold)strike(arena,hold,p,n,dir,later,chain)
  arena.shock(p.clone().addScaledVector(n,.3),PRESSURE,PUSH)
  arena.indoors?.blast(p.clone().addScaledVector(n,.4),2.1)
  burstPanes(arena,p)
  shaken(arena,p,3)
  arena.rebuild()
  // Everybody who listens for a blast hears a small one. The picture and the
  // sound of a charge are its own.
  arena.alarm?.hear('blast',p,LOUD)
  arena.crowd?.event?.('blast',p,LOUD,null,null)
  arena.response?.event?.('blast',p,LOUD)
}

function strike(arena,{obj,house,row,tile,block},p,n,dir,later,chain){
  if(house)return block?block.damage?.(p,2.6,dir):cutHouse(arena,house,row,tile,p,later,chain)
  const hit={obj,p,normal:n,tile}
  if(obj.kind==='ground')return scorch(arena,p,n)
  if(obj.kind==='bridge')return bridgeShot(arena,hit,'cut',dir,DECK)
  if(obj.kind==='boat')return boatShot(arena,hit,'cut',dir,HULL)
  if(obj.kind==='structure')return cutMember(arena,hit,dir)
  if(obj.kind==='falling')return obj.damage?.(p,2.6,dir)
  if(obj.kind==='ruin')return arena.emit('dust',p.clone(),2.4,n)
  if(obj.military)return arena.response?.damage(obj,p,PLATE,dir)
  if(obj.rail)return obj.rail.push(obj,dir.clone().setY(.25).normalize().multiplyScalar(obj.mass*LEAVE),p)
  if(!obj.body&&!obj.collider)return
  if(obj.kind==='section'&&obj.body){
    obj.unpaid=!!arena.unpaid
    return arena.split(obj,p,n)
  }
  arena.activate(obj)
  if(obj.vehicle){
    arena.damageVehicle(obj,p,n,DENT)
    arena.ignite(obj,.05)
  }else if(!obj.hit){
    arena.award(p,60)
    obj.hit=true
  }
  if(obj.body)arena.kick(obj,dir.clone().setY(Math.max(.25,dir.y)).normalize().multiplyScalar(Math.min(12,obj.mass*14)),p)
}

// The bay goes, its neighbours are weakened, and the ordinary rules decide what
// becomes of the house. It waits for the rest of the sequence: only together
// the charges say which way it falls.
function cutHouse(arena,b,row,tile,p,later,chain){
  if(!tile.alive||b.rows[row.f]!==row)return
  design(b)
  cutRow(b,row,tile)
  arena.wound(b,[tile],p,'cut',chain)
  if(!b.failure)return
  if(later>b.failure.at)b.failure.at=later
  straighten(b,b.failure.joint)
}
// A house that falls by chance always leans a little, see collapse.js. One whose
// columns were cut evenly does not, and lands closer to where it stood. The next
// charge may still change that.
function straighten(b,joint){
  if(b.leaning&&!b.leaning.planned)return
  b.leaning=isLevel(b,joint)?{dir:joint.dir.clone(),amount:0,planned:true}:null
}

// The leg of a harbour crane withstands fifteen bolts, but it is slender, and a
// charge is made to cut such a thing in two.
function cutMember(arena,hit,dir){
  const m=hit.obj,piece=pieceOf(m)
  const share=clamp(BEAM*(m.long??0)/m.mass,SHAFT,1)
  return arena.structures?.shot?.({...hit,obj:piece??m},piece?STEEL:Math.max(STEEL,share*(m.maxHp??0)),dir)
}

function scorch(arena,p,n){
  const bowl=arena.craters?.hit(p,3.2)
  if(bowl)arena.excavate(bowl,p)
  arena.emit('dust',p.clone(),2.2,n)
}

// Windows close by burst, in this house and across the lane.
function burstPanes(arena,p){
  for(const b of arena.city.towers){
    if(Math.abs(b.x-p.x)>b.w/2+PANES||Math.abs(b.z-p.z)>b.d/2+PANES||p.y>b.top+PANES)continue
    let panes=0,last=null
    const from=Math.max(0,Math.floor((p.y-PANES-b.base)/4)),to=Math.min(b.rows.length-1,Math.floor((p.y+PANES-b.base)/4))
    for(let f=from;f<=to;f++){
      const before=panes
      for(const t of b.rows[f].tiles)if(t.alive&&t.wall)for(const a of t.parts)
        if(a.mat>=MAT.FACADE&&a.mat<MAT.ROOF&&!a.glassEdge&&a.p.distanceToSquared(p)<PANES*PANES){
          a.glassEdge=SHOT_OUT
          panes++
          last=a
        }
      if(panes>before)b.rows[f].pitted=true
    }
    if(!panes)continue
    b.boreRevision=(b.boreRevision||0)+1
    arena.changed.add(b)
    const out=vec(last.p.x-b.x,0,last.p.z-b.z).normalize()
    arena.emit('shatter',last.p.clone(),clamp(1+panes*.3,1.2,3.4),out,breakMix(b.rows[from].tiles.slice(0,1),b))
  }
}
