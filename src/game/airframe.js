import {ID,vec,part} from './common.js'
import {buildUnit} from './fleet.js'
import {fighterPieces} from './fighter-mesh.js'
import {SIDE,skinned} from './fighter-paint.js'

// The aircraft that wait for the player: the machines of the city's forces in other
// colours. The jet gets a landing gear, which it draws in after the start, and its
// seat stays empty until somebody sits in it.
// What replaces the colours of the forces, see helicopter() and fighter-model.js.
const paints={
  captured:new Map([[0x505c5c,0x2b4a60],[0x626c66,0x3d6076],[0x323d40,0x1d2830],[0xb9a777,0xe39a2d],
    [0x5b6165,0x37505f],[0x82888b,0x5a7486],[0x989da0,0xa3b0b6],[0x6f7579,0x262d33],[0x17617a,0xe0862b]]),
  civil:new Map([[0x505c5c,0xdfe2df],[0x626c66,0xbf3d2a],[0x323d40,0x3a444b],[0xb9a777,0xf3efe4],
    [0x5b6165,0xe2e4e1],[0x82888b,0xd5d9d7],[0x989da0,0xbfc6c8],[0x6f7579,0x2c3338],[0x17617a,0xc23b2b]])
}
function repaint(u,name){
  const paint=paints[name]??paints.captured
  for(const list of [u.full,u.distant,u.plain??[]])for(const a of list){
    a.color=paint.get(a.color)??a.color
    if(name==='civil')skinned(a,false)
  }
}

// Nose wheel and main wheels, each with its strut and door in one shape. In the
// space of the model, with the ground at y=0.
const legs=[['jetLegNose',0,-2.15],['jetLegMain',1.17,2.55],['jetLegMainL',-1.17,2.55]]
const HIDDEN=.05,TRAVEL=.95   // the gear slides this far up into the belly
const NONE=vec()
function addGear(u){
  const lift=-u.s.y*.5,parts=[]
  for(const [name,x,z] of legs){
    const {p,s}=fighterPieces()[name].box
    parts.push(skinned(part(p[0],p[1],p[2],...s,SIDE,0,ID,name)))
    u.hulls.push({p:vec(x,.5+lift,z),q:ID,s:vec(.3,1,.5),weight:.8})
  }
  u.gear={out:1,parts:parts.map(a=>{
    a.p.y+=lift
    return {a,y:a.p.y,s:a.s.clone()}
  })}
  u.full.push(...parts)
  u.distant.push(...parts)
}
// 1 is down and locked, 0 is inside with the doors closed.
export function poseGear(u,out){
  if(!u.gear||u.gear.out===out)return
  u.gear.out=out
  for(const {a,y,s} of u.gear.parts){
    a.p.y=y+(1-out)*TRAVEL
    a.s.copy(out>HIDDEN?s:NONE)
  }
}

// The pilot is a part of its own. The seat behind it stays.
function findPilot(u){
  u.pilot=u.full.filter(a=>a.shape==='jetPilot').map(a=>({a,s:a.s.clone()}))
}
export function seatPilot(u,on){
  for(const {a,s} of u.pilot??[])a.s.copy(on?s:NONE)
}

// `kind` is that of the stands: helicopter or jet.
export function buildAircraft(kind,paint){
  const jet=kind==='jet',u=buildUnit(jet?'fighter':'helicopter')
  if(jet){
    findPilot(u)
    addGear(u)
    Object.assign(u,{burner:0,load:1,stores:4,stick:{pitch:0,roll:0},top:vec(0,1,0)})
  }else{
    u.rotorPower=0
    // The crews never land, so their machine has nothing under its tail to stand on.
    u.hulls.push({p:vec(0,.32-u.s.y*.5,5.42),q:ID,s:vec(.4,.62,.6),weight:.6})
  }
  seatPilot(u,false)
  repaint(u,paint)
  return u
}
