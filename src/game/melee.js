import {vec,UP,clamp,TOOLS,MAT} from './common.js'
import {resolveContact} from './outcomes.js'

const noBreak=new Set(['tower','ground','ruin','bridge','boat','falling','section','structure'])
const timber=new Set(['tree','bench','picnic','desk'])
const steel=new Set(['lamp','lantern','bin','rack','fence','shelter','basket','sign','bridge','boat','chair'])
const swingAxis=vec(),lateral=vec(),vertical=vec()

function material(hit){
  if(hit.person)return 'person'
  const {obj,part,fitting}=hit,mat=part?.mat
  if(fitting?.goods)return 'wood'
  if(mat===MAT.GLASS||mat>=MAT.FACADE&&mat<MAT.ROOF)return 'glass'
  if(mat===MAT.WOOD||mat===MAT.BARK||mat==null&&timber.has(obj.kind))return 'wood'
  if(obj.vehicle||obj.military||steel.has(obj.kind)||mat===MAT.METAL||
    mat===MAT.LOUVER||mat===MAT.VENT)return 'metal'
  return 'concrete'
}

// Metres in front of the eyes, longer with the upgrade.
export const reachOf=(arena,tool)=>tool.reach*(arena.perks?.reach??1)

// Both the reticle and the blade stop at the first solid. A downswing
// passes through a series of adjacent directions on the simulation clock,
// rather than picking everything in a circle around the player.
export function bladeRay(arena,eye,dir,range,solid=undefined){
  if(solid===undefined)solid=arena.physics.ray(eye,dir,range,null,true)
  const blocked=solid&&solid.dist<=range
  const person=arena.crowd?.personRay?.(eye,dir,blocked?solid.dist:range)
  // Somebody on a chair is not safe behind its back.
  if(person&&person.dist<=(blocked&&!person.tenant?solid.dist:range))return person
  return blocked?solid:null
}

function touch(arena,m,hit,dir){
  const saw=m.kind==='chainsaw',heavy=m.kind==='axe'
  const energy=heavy?4.1:saw?1.65:2.4
  m.material=material(hit)
  m.contact=1
  const {p,obj}=hit
  const force=dir.clone()
  if(heavy)force.addScaledVector(vertical,-.66)
  else if(!saw)force.addScaledVector(lateral,m.variant==='reverse'?.96:-.96)
  force.normalize()
  // A direct attack identifies a returning player before the incident is
  // counted. A missed swing or a cut into scenery leaves the search alone.
  if(hit.person||obj.military)arena.response?.event?.('melee',p,energy)
  if(hit.person){
    if(resolveContact(arena.crowd,hit,force,energy,m.kind,m.variant))arena.emit('contact',p.clone(),1)
  }else if(obj.military){
    if(obj.kind!=='tank'&&obj.kind!=='apc')arena.response?.damage?.(obj,p,saw?1.1:heavy?6:1,force)
  }else if(hit.fitting){
    arena.indoors.strike(hit,force,saw?.12:heavy?.6:.2)
  }else if(obj.kind==='structure'){
    arena.structures?.blade(hit,energy,force)
  }else if(!noBreak.has(obj.kind)){
    if(obj.vehicle){
      if(heavy&&!obj.wrecked)arena.damageVehicle(obj,p,hit.normal,.064)
    }else if(m.material==='wood'||obj.rubble||obj.kind==='chair'||obj.kind==='desk'||obj.kind==='bin'){
      // A sword skips off a tree. A saw needs several passes before
      // the trunk lets go. Move only objects supported by actual bodies.
      if(obj.kind==='tree'&&!obj.active){
        obj.kerf=(obj.kerf||0)+(saw?.13:heavy?.38:0)
      }
      if(obj.kind!=='tree'||obj.active||obj.kerf>=1){
        arena.activate(obj)
        if(obj.body){
          const push=Math.min(obj.body.mass()*3.6,.049*energy)
          arena.kick(obj,force.clone().multiplyScalar(push),p)
        }
      }
    }
  }
  const normal=hit.normal||force.clone().negate()
  arena.emit('bladeHit',p.clone(),energy,normal,{kind:m.kind,material:m.material,person:hit.person??null})
}

function cast(arena,m,eye,dir,range,yaw,pitch){
  swingAxis.copy(dir).addScaledVector(lateral,yaw).addScaledVector(vertical,pitch).normalize()
  const hit=bladeRay(arena,eye,swingAxis,range)
  // A sideways sweep often brushes a sleeve before crossing the torso.
  // Follow the same actor for the contiguous part of that stroke. Stop
  // at cover, air or another person. Resolve a glancing pass only once.
  if(m.graze&&hit?.person!==m.graze.hit.person){
    touch(arena,m,m.graze.hit,m.graze.dir)
    m.graze=null
    return true
  }
  if(!hit)return false
  // In a room there is always a wall or a screen at the edge of a stroke. What
  // the blade only brushes does not save somebody straight ahead.
  if(!hit.person&&bladeRay(arena,eye,dir,range)?.person)return false
  if(m.kind==='katana'&&(hit.bodyPart==='arm'||hit.bodyPart==='leg')){
    m.graze??={hit,dir:swingAxis.clone()}
    return false
  }
  m.graze=null
  touch(arena,m,hit,swingAxis)
  return true
}

function followSwing(arena,m,tool,eye,dir,previous){
  if(m.struck||m.phase<.35||previous>.61)return
  // At maximum reach, the swept gap between samples stays under 16 cm.
  const lo=clamp((previous-.35)/.26,0,1),hi=clamp((m.phase-.35)/.26,0,1)
  const n=Math.max(1,Math.ceil((hi-lo)*24))
  for(let i=0;i<=n;i++){
    const u=lo+(hi-lo)*i/n,t=(u-.5)*2
    const yaw=m.kind==='axe'?.064*t:(m.variant==='reverse'?1:-1)*t*.79
    const pitch=m.kind==='axe'?.043-t*.82:-.09-.097*t
    const reach=reachOf(arena,tool)*(1-.12*t*t)
    if(cast(arena,m,eye,dir,reach,yaw,pitch)){m.struck=true;return}
  }
  if(hi===1&&m.graze){
    touch(arena,m,m.graze.hit,m.graze.dir)
    m.graze=null
    m.struck=true
  }
}

function cut(arena,m,eye,dir,fire,tool,weapon,dt){
  if(fire&&!m.running){
    m.running=true
    m.struck=false
    m.variant='thrust'
    m.age=0
    arena.emit('sawStart',eye.clone(),1)
  }
  if(!m.running)return
  m.age+=dt
  if(!fire&&m.age>.32){
    m.running=false
    m.phase=null
    return
  }
  m.phase=Math.min(.56,m.age*2.83)
  // A tap finishes its first cut. Only sustained pressure cuts again.
  if(m.age<.162||arena.cooldowns[weapon]>0||!fire&&m.struck)return
  // A lead tooth and two teeth on the shallow bevel. The whole bar
  // shares one contact interval, even if a target lies on both traces.
  const reach=reachOf(arena,tool)
  if(cast(arena,m,eye,dir,reach,0,-.08)||cast(arena,m,eye,dir,reach,0,0)||
    cast(arena,m,eye,dir,reach*.97,0,-.17)){
    m.struck=true
    arena.cooldowns[weapon]=tool.cooldown
  }
}

export function advanceMelee(arena,eye,dir,weapon,fire,dt){
  const tool=TOOLS[weapon]
  if(!tool?.reach||arena.held){
    arena.melee=null
    return
  }
  let m=arena.melee
  if(m?.kind!==tool.icon){
    m=arena.melee={kind:tool.icon,phase:null,age:0,contact:0,material:null,running:false,reverse:false,variant:null}
  }
  m.contact=Math.max(0,m.contact-dt*3.6)
  if(!m.contact)m.material=null
  lateral.crossVectors(dir,UP)
  if(lateral.lengthSq()<1e-8)lateral.set(1,0,0)
  else lateral.normalize()
  vertical.crossVectors(lateral,dir).normalize()
  if(m.kind==='chainsaw'){
    cut(arena,m,eye,dir,fire,tool,weapon,dt)
    return
  }
  // Keep a fresh tap during the last few frames of recovery. Releasing a
  // held button cannot schedule another swing.
  if(m.phase!==null&&fire&&!m.pressed&&tool.cooldown-m.age<=.08)m.queued=true
  m.pressed=fire
  if(m.phase===null){
    if((!fire&&!m.queued)||arena.cooldowns[weapon]>0)return
    m.queued=false
    m.variant=m.kind==='axe'?'heavy':m.reverse?'reverse':'slash'
    m.reverse=!m.reverse
    m.phase=m.age=0
    m.struck=false
    arena.cooldowns[weapon]=tool.cooldown
  }
  const previous=m.phase
  m.age+=dt
  m.phase=Math.min(1,m.age/tool.cooldown)
  if(previous<.325&&m.phase>=.325)arena.emit(m.kind==='axe'?'axeSwing':'slash',eye.clone(),1)
  followSwing(arena,m,tool,eye,dir,previous)
  if(m.phase>=1)m.phase=null
}
