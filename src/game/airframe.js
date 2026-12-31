import {MAT as M,ID,vec,link,part,rot} from './common.js'
import {buildUnit} from './fleet.js'

// The aircraft that wait for the player: the machines of the city's forces in other
// colours. The jet gets a landing gear, which it draws in after the start, and its
// seat stays empty until somebody sits in it.
const RUBBER=0x15181c,STEEL=0x9ea5a8,LEG=0xc9cdca
const ACROSS=rot(0,0,Math.PI*.5)
// What replaces the colours of the forces, see helicopter() and fighter-model.js.
const paints={
  captured:new Map([[0x505c5c,0x2b4a60],[0x626c66,0x3d6076],[0x323d40,0x1d2830],[0xb9a777,0xe39a2d],
    [0x5b6165,0x37505f],[0x82888b,0x5a7486],[0x989da0,0xa3b0b6],[0x6f7579,0x262d33],[0x17617a,0xe0862b]]),
  civil:new Map([[0x505c5c,0xdfe2df],[0x626c66,0xbf3d2a],[0x323d40,0x3a444b],[0xb9a777,0xf3efe4],
    [0x5b6165,0xe2e4e1],[0x82888b,0xd5d9d7],[0x989da0,0xbfc6c8],[0x6f7579,0x2c3338],[0x17617a,0xc23b2b]])
}
function repaint(u,name){
  const paint=paints[name]??paints.captured
  for(const list of [u.full,u.distant,u.plain??[]])for(const a of list)a.color=paint.get(a.color)??a.color
}

// Nose wheel and main wheels: place, radius and width of the wheel, and where the leg
// leaves the belly. In the space of the model, with the ground at y=0.
const legs=[
  {x:0,z:-2.15,r:.24,w:.17,top:[0,1.35,-1.8],plate:[.34,.5]},
  {x:-1.17,z:2.55,r:.35,w:.25,top:[-.55,1.35,2.3],plate:[.12,.8]},
  {x:1.17,z:2.55,r:.35,w:.25,top:[.55,1.35,2.3],plate:[.12,.8]}
]
const HIDDEN=.05,TRAVEL=.95   // the gear slides this far up into the belly
const NONE=vec()
function addGear(u){
  const lift=-u.s.y*.5,parts=[]
  for(const {x,z,r,w,top,plate} of legs){
    parts.push(
      link(vec(...top),vec(x,r,z),.13,LEG,M.METAL),
      part(x,r,z,2*r,w,2*r,RUBBER,M.TIRE,ACROSS,'tyre'),
      part(x,r,z,1.35*r,w+.012,1.35*r,STEEL,M.METAL,ACROSS,'drum'),
      part(x+Math.sign(x)*.22,.92,z+.1,plate[0],.42,plate[1],0x82888b,M.PLAIN)
    )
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

// Helmet, visor and shoulders. The seat behind them stays.
const PILOT=new Set([0xb9beb9,0x15191c,0x59614c])
function findPilot(u){
  u.pilot=u.full.filter(a=>a.near&&PILOT.has(a.color)&&a.p.z<-1&&a.p.y>0).map(a=>({a,s:a.s.clone()}))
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
    seatPilot(u,false)
    Object.assign(u,{burner:0,load:1,stores:4,stick:{pitch:0,roll:0},top:vec(0,1,0)})
  }else{
    u.rotorPower=0
    // The crews never land, so their machine has nothing under its tail to stand on.
    u.hulls.push({p:vec(0,.32-u.s.y*.5,5.42),q:ID,s:vec(.4,.62,.6),weight:.6})
  }
  repaint(u,paint)
  return u
}
