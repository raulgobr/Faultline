import {resolveContact} from './outcomes.js'

// What one shell does to somebody. It follows from how many pellets arrive,
// where, and how much of their strength is left, in close pellets.
//   head, trunk  LETHAL kills: two in the chest, one in the head. Far away a
//                single one knocks somebody about, and they get off with that.
//   arms, legs   one pellet spoils a stride, three bring somebody to a knee,
//                and most of a load takes both legs away for good.
//   up close     whoever takes the load in the body leaves the ground.
const LETHAL=1.3,HEAD=2
const THROWN=5,LOAD=3,HEAVY=5.6
const SWEPT=3.4
// Body armour keeps this much of what hits the trunk from its owner. The
// yellow waistcoats of other crews stop nothing.
const PLATES=.7,ARMOURED={patrol:true,apc:true,truck:true}

export const armoured=a=>ARMOURED[a.occupation]===true

// Counts one pellet with the part of the body that it meets.
export function addPellet(g,contact,energy,way){
  g.near=Math.min(g.near??Infinity,contact.dist)
  const hits=g.hits??={},part=hits[contact.bodyPart]
  if(part)part.energy+=energy
  else hits[contact.bodyPart]={energy,contact,way}
}

export function strikePerson(arena,g){
  const {hits,energy,near}=g,{person}=g.contact,vest=armoured(person)
  const head=hits.head?.energy??0,trunk=(hits.torso?.energy??0)*(vest?1-PLATES:1)
  const kills=HEAD*head+trunk>=LETHAL
  let worst=null
  for(const part of Object.values(hits)){
    const {bodyPart}=part.contact,vital=bodyPart==='head'||bodyPart==='torso'
    if(kills&&!vital)continue
    if(!worst||part.energy*(bodyPart==='head'?HEAD:1)>worst.energy*(worst.contact.bodyPart==='head'?HEAD:1))worst=part
  }
  const {contact,way}=worst,{bodyPart}=contact
  let power=.8+.68*energy
  if(kills){
    if(near<=THROWN&&energy>=LOAD)power=Math.max(power,HEAVY)
  }else if(bodyPart==='leg')contact.swept=worst.energy>=SWEPT
  else if(bodyPart!=='arm'){
    contact.spared=true
    contact.stopped=vest&&bodyPart==='torso'
    // One in the ribs from close by is no graze.
    if(worst.energy>=.8)power=Math.max(power,3.2)
  }
  resolveContact(arena.crowd,contact,way,power,'shotgun')
  arena.emit('contact',contact.p)
}
