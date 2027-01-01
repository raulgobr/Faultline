import {clamp} from './common.js'

// What an operation was worth. Bronze: it is done. Silver: with few attacks. Gold: most
// people got out as well. An attack is what a player would call one: a shot, a salvo of
// meteors, a burst, a set of charges. Only what reaches the targets of the operation counts,
// and only who dies close to them, so whoever fights the police meanwhile loses nothing.
export const MEDALS=['','Bronze','Silver','Gold']
const FEW=3                  // attacks for silver, if the operation has no `few` of its own
const DEAD=2                 // people who may die for gold, even if fewer got out

// A longer pause than this, in seconds, and the next hit is an attack of its own. One bolt
// may blow up on both sides of a wall, and the last of six charges goes off two seconds
// after the first.
const PAUSE={shot:.12,rocks:.8,well:.6,charges:.6,burst:1,beam:1,blades:1.5,shell:.15}
const HAND=2.5               // metres that whatever has no blast of its own may be off the target
const WELL=21                // metres around a gravity well that one of its pulses takes along
const CLOSE=80               // metres from a target at which somebody has died of this operation

// What is at work, or null for whatever follows from an attack: a car that blows up, a fire.
// A blast with a direction is a hit, one without comes from something that was hit.
function toolOf(kind,dir,deed){
  if(kind==='blast')return deed?.cause==='meteor'?'rocks':deed?.cause==='well'?'well':dir?'shot':null
  if(kind==='wellPulse')return 'well'
  if(kind==='chargeBlow')return 'charges'
  if(kind==='bladeHit')return 'blades'
  if(kind==='pierce')return deed?.begins==='auto'?'burst':'shell'
  return kind==='spark'&&deed?.begins==='cutter'?'beam':null
}

// What an operation has cost so far: attacks, and people.
export class Toll{
  constructor(arena,targets){
    this.arena=arena
    this.targets=targets
    this.attacks=0
    this.died=0
    this.last=new Map()      // when each tool has hit last
    this.known=arena.score.fatalities.civilian
    this.evacuated=arena.score.evacuated
  }
  get escaped(){return this.arena.score.evacuated-this.evacuated}
  hear(kind,p,size,dir){
    const {arena,last,targets}=this
    if(!p||!targets.length||arena.unpaid)return
    const tool=toolOf(kind,dir,arena.deed)
    if(!tool)return
    const reach=kind==='blast'?size:tool==='well'?WELL:HAND
    if(!targets.some(t=>t.near?.(p,reach)))return
    const before=last.get(tool)??-Infinity
    last.set(tool,arena.time)
    if(arena.time-before>PAUSE[tool])this.attacks++
  }
  // Somebody has died at `p`. The score knows whether the player answers for it.
  mourn(p){
    const {arena,targets,known}=this
    this.known=arena.score.fatalities.civilian
    if(!targets.length||targets.some(t=>t.near?.(p,CLOSE)))this.died+=this.known-known
  }
}

const NUMBER=['no','one','two','three','four','five','six','seven','eight'],word=n=>NUMBER[n]??n
const attacks=n=>`${word(n)} ${n===1?'attack':'attacks'}`
// How many are left for silver, for the card. Nothing once it is out of reach.
export function allowance({mission,toll}){
  const left=(mission.few??FEW)-toll.attacks
  return mission.medal||left<0?'':left?`Silver: ${attacks(left)} left`:'Silver: no more attacks'
}

// The medal, 1 to 3. An operation may judge for itself, see missions-list.js.
export function medalOf(run,arena){
  const {mission}=run
  if(mission.medal)return clamp(Math.round(mission.medal(run,arena))||1,1,3)
  if(run.causes>(mission.few??FEW))return 1
  // Of those whom it has driven out or killed, more have to be out.
  return run.died<=(mission.dead??DEAD)||run.escaped>run.died?3:2
}
// What the next medal asks for, for the news. Nothing after gold.
export function wanting({mission},medal){
  if(medal===1)return mission.silver??(mission.medal?'':`Silver: ${attacks(mission.few??FEW)} at most`)
  if(medal===2)return mission.gold??(mission.medal?'':mission.dead?`Gold: at most ${word(mission.dead)} people may die`:'Gold: let most people out first')
  return ''
}
