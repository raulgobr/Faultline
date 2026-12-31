import {UP,vec,quat,part,rot,TAU,MAT as M} from '../common.js'
import {paint} from './refinery-parts.js'
import {burntTank} from './refinery-tanks.js'
import {giveWay} from '../steelwork-fall.js'
import {tell} from '../steelwork-damage.js'

// How a vessel comes apart when it goes up. Only a few pieces fly, and they are
// the ones that people remember: the roof in one sheet, a wall plate or two, a
// bullet that leaves like a rocket. The rest is gone in the flash, and what was
// a tank stands in its bund as a ring of torn plates.
const dir=vec(),spin=vec(),at=vec()

export function tearOpen(arena,v){
  const {structures}=arena
  if(!structures)return
  if(v.kind==='oil')openTank(arena,structures,v)
  else if(v.kind==='gas')openSphere(arena,structures,v)
  else if(v.kind==='bell')openBell(structures,v)
  else if(v.kind==='ship')sink(arena,v)
  else{
    throwOff(arena,v.m,push(arena,v))
    char(arena,v.m,v.kind==='column'||v.kind==='reactor'?.4:1)   // tall ones burn at the foot
  }
  tell(structures,v.s)
}
// A member comes loose in one piece, without the splinters of a hit, and gets a
// speed. One that fell before gets it as well.
function throwOff(arena,m,speed,turn=null){
  if(m.standing)giveWay(arena.structures,m.structure,{p:m.p.clone(),dir:dir.copy(speed).normalize().clone()},m)
  const body=(m.wreck??m).body
  if(!body||speed.lengthSq()<1)return
  body.setLinvel(speed,true)
  if(turn)body.setAngvel(turn,true)
}
// What flew out of the fire is black, and its lamps are out. A falling piece has
// copies of its parts, so nothing that still stands changes with it. What fell before
// has been drawn already, and only a new list is a new shape there, see movers.js.
export const sooty=(color,k)=>[16,8,0].reduce((sum,bit)=>sum|Math.round((color>>bit&255)*(1-k)+26*k)<<bit,0)
function char(arena,m,k=1){
  const {wreck}=m
  if(wreck)wreck.parts=wreck.parts.map(a=>({...a,color:sooty(a.color,arena.range(.62,.9)*k),mat:a.mat===M.GLOW?M.METAL:a.mat}))
}
// Bullets and wagons fly, a column only gives way at its foot.
function push(arena,v){
  if(v.kind==='bullet'){
    const side=arena.random()<.5?-1:1
    return vec(side,0,0).applyQuaternion(v.q).multiplyScalar(arena.range(20,31)).setY(arena.range(13,19))
  }
  const a=arena.range(0,TAU),out=v.kind==='wagon'?6:v.kind==='column'?.6:2
  return vec(Math.cos(a)*out,v.kind==='wagon'?arena.range(8,12):.2,Math.sin(a)*out)
}

function openTank(arena,structures,v){
  const walls=v.skin.filter(m=>m.id.includes('wall')),roof=v.skin.find(m=>m.id.endsWith('roof')),count=v.r>13?2:1
  const first=Math.floor(arena.random()*walls.length),flying=[],gone=[]
  walls.forEach((m,i)=>{
    // The plates that fly leave on opposite sides.
    const k=(i-first+walls.length)%walls.length
    if(m.standing&&(k===0||count>1&&k===Math.ceil(walls.length/2)))flying.push(m)
    else if(m.standing)structures.dismount(m)
    if(k===0||k===Math.ceil(walls.length/2))gone.push(i)
  })
  for(const m of v.skin)if(m.standing&&!flying.includes(m)&&m!==roof)structures.dismount(m)
  // The roof first: with the next plate that leaves it would just drop.
  if(roof&&(roof.standing||roof.wreck)){
    // It rolls over in the air and comes down beside its tank, leaning on the rim
    // or flat on its back.
    const a=arena.range(0,TAU),high=Math.max(14,25-v.r*.45),far=(v.r*arena.range(1.15,1.9)+4)/(high*.2)
    throwOff(arena,roof,vec(Math.cos(a)*far,high,Math.sin(a)*far),vec(Math.sin(a),.12,-Math.cos(a)).multiplyScalar(-arena.range(.75,1.7)))
    char(arena,roof)
  }
  for(const m of flying){
    dir.copy(m.p).sub(v.p).setY(0).normalize()
    throwOff(arena,m,dir.clone().multiplyScalar(arena.range(9,14)).setY(arena.range(4,8)),spin.crossVectors(UP,dir).multiplyScalar(arena.range(.9,1.8)).clone())
    char(arena,m)
  }
  v.gaps=v.r>8?gone:gone.slice(0,1)
}
// What is left of a tank stands there once its own blast is over.
export function leaveRuin(arena,v){
  if(v.kind==='oil'&&v.r>5)arena.structures?.add({name:'Burnt tank',category:'structure',area:'refinery',x:v.p.x,y:0,z:v.p.z,yaw:0,members:burntTank(v.r*2,v.top,v.gaps)})
}

// The ball bursts in petals. Two pairs of legs go with it, the others stay.
function openSphere(arena,structures,v){
  const {m,s}=v,middle=m.standing?m.p.clone():(m.wreck?.p??m.p).clone()
  if(m.standing)structures.dismount(m)
  else if(m.wreck?.body)structures.discard(m.wreck)
  for(let i=0;i<3;i++){
    const a=TAU*i/3+arena.range(0,1),q=rot(0,a),speed=vec(Math.sin(a),0,Math.cos(a)).multiplyScalar(arena.range(10,17)).setY(arena.range(9,16))
    arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p:middle.clone().addScaledVector(speed,.08),q,s:vec(v.r,v.r*1.5,1.2),mass:4,
      parts:[part(0,0,-v.r*.55,v.r*1.9,v.r*1.9,v.r*1.9,i?paint.char:paint.dull,M.METAL,quat(),'worksPetal')],originTower:s,breakUntil:arena.time+.6},speed,arena.scatter(2.4))
  }
  const legs=s.members.filter(o=>o.standing&&o.id.startsWith('legs')),skip=Math.floor(arena.random()*4)
  legs.forEach((o,i)=>{
    if((i+skip)%2)return
    dir.copy(o.p).sub(v.p).setY(0).normalize()
    throwOff(arena,o,dir.clone().multiplyScalar(arena.range(5,9)).setY(3),spin.crossVectors(UP,dir).multiplyScalar(1.6).clone())
  })
}
// She goes down slowly, with a list, and burns until the water closes over her.
function sink(arena,{m,q}){
  const side=arena.random()<.5?-1:1
  throwOff(arena,m,vec(side*.3,1.1,0).applyQuaternion(q),vec(.012*side,0,.05*side).applyQuaternion(q))
  const body=m.wreck?.body
  if(!body)return
  body.setGravityScale(.02,true)
  body.setLinearDamping(.32)
  body.setAngularDamping(.25)
}
// The bell is gone. Its frame stays, as far as the blast leaves it.
function openBell(structures,{m}){
  if(m.standing)structures.dismount(m)
}
