import {Euler} from 'three'
import {MAT as M,TAU,link,part,quat,seeded,vec} from './common.js'
import {WATER,onLand} from './world.js'
import {FAR} from './far-shore.js'
import {inView} from './spawn-sight.js'
import {gravity} from './gravity.js'

// What a sunken boat leaves behind. People in orange vests jump while the hull
// goes down and swim to a life raft, and planks come up through the foam. All
// of it floats without a body in the physics world, and is cleared away long
// after, when nobody looks.
const LIFE=150,MOST=70
const ORANGE=0xd2581f,PALE=0xe0803c,SKIN=[0xc99a78,0x8a5a3e,0xe0b594],HAIR=[0x2a211c,0x5b3f2a,0x8d8478]
const crews={
  ferry:{rafts:2,swimmers:5,wreck:11},
  tug:{rafts:1,swimmers:2,wreck:7},
  launch:{rafts:1,swimmers:2,wreck:5},
  lander:{rafts:1,swimmers:4,wreck:8},
  barge:{rafts:0,swimmers:0,wreck:6},
  freighter:{rafts:2,swimmers:4,wreck:12,boxes:true},
  cutter:{rafts:1,swimmers:3,wreck:7},
  motorboat:{rafts:0,swimmers:0,wreck:4}
}
// Tonnes of a container, how deep it floats, and the most that fall at a time.
const CARGO={mass:4.5,deep:.5,most:10}
const angles=new Euler(0,0,0,'YXZ'),point=vec()

// --- models, water line at y 0 -----------------------------------------------

function ring(radius,width,sides,colors,y=0){
  return Array.from({length:sides},(_,i)=>{
    const corner=k=>vec(Math.cos(k*TAU/sides)*radius,y,Math.sin(k*TAU/sides)*radius)
    const a=link(corner(i),corner(i+1),width,colors[i%colors.length],M.PLAIN)
    a.s.y+=width*.4
    return a
  })
}
function person(kind,x=0,y=0,z=0,wave=false){
  const skin=SKIN[kind%3],at=(a,b,c)=>vec(x+a,y+b,z+c)
  return [
    part(x,y+.06,z,.34,.5,.50,ORANGE,M.PLAIN,undefined,'drum'),
    part(x,y+.47,z,.23,.27,.21,skin,M.PLAIN,undefined,'ball'),
    part(x-.02,y+.53,z,.25,.21,.23,HAIR[(kind*2+1)%3],M.PLAIN,undefined,'ball'),
    link(at(0,.24,.23),wave?at(.14,.82,.34):at(.36,.04,.46),.10,skin,M.PLAIN),
    link(at(0,.24,-.23),at(.38,.03,-.42),.10,skin,M.PLAIN)
  ]
}
const people=[person(0,0,0,0,true),person(1),person(2,0,0,0,true),person(3)]
const raft=[
  ...ring(1.55,.52,8,[ORANGE],.10),...ring(1.50,.40,8,[PALE],.44),
  part(0,.04,0,2.9,.10,2.9,0x26282b,M.PLAIN,undefined,'drum'),
  // The roof covers one half, the people sit in the other.
  part(-.55,1.02,0,1.7,.95,2.5,PALE,M.PLAIN,undefined,'cabin'),part(-.55,1.02,0,1.72,.10,2.52,0xd9d6cc,M.PLAIN),
  ...person(1,.72,.36,.55),...person(2,.80,.36,-.35,true),...person(3,.35,.40,-.95)
]
const wreckage=[
  [part(0,.02,0,2.7,.13,1.5,0xbab6aa,M.METAL,undefined,'slabA')],
  [part(0,.03,0,3.2,.10,.34,0x7d6a52,M.PLAIN),part(.3,.02,.46,2.5,.09,.30,0x6e5c47,M.PLAIN)],
  [part(0,.12,0,1.0,.62,.8,0x8a7657,M.PLAIN),part(0,.44,0,1.06,.07,.86,0x6e5c47,M.PLAIN)],
  ring(.36,.17,8,[ORANGE,0xe4e0d4],.04),
  [part(0,.02,0,1.9,.11,1.2,0x5f5b55,M.METAL,undefined,'slabB')],
  [part(0,.10,0,.62,.92,.62,0x2f5a78,M.PLAIN,quat().setFromAxisAngle(vec(0,0,1),Math.PI/2),'drum')]
]

// The alpha channel is that of the boats, see PLACED in fleet-motion.js.
const container=k=>({...part(0,0,0,12.1,2.56,2.44,0x8a8f90,M.FAR,undefined,'box',FAR.CRATE+.05+.9*(k*.618%1)),coverage:-950})
let boxes=null
const cargoAfloat=()=>boxes??=Array.from({length:6},(_,k)=>[{...container(k+1),p:vec(0,-CARGO.deep,0)}])

// --- launch --------------------------------------------------------------------

export function launchRafts(arena,boat){
  const list=arena.flotsam??=[],crew=crews[boat.craft],rng=seeded(907+131*boat.index)
  const hulls=boat.broken?arena.hulks.filter(o=>o.boat===boat):[boat],rafts=[]
  const add=(parts,radius,wait,fields)=>{
    const hull=hulls[list.length%hulls.length],side=rng()<.5?-1:1
    const o={kind:'flotsam',parts,radius,s:vec(radius,radius*.5,radius),p:vec(0,WATER-90,0),q:quat(),v:vec(),
      hull,side,along:(rng()-.5)*.72,wait:wait*hull.fall.sinks,waiting:true,age:0,lift:0,yaw:rng()*TAU,beat:rng()*TAU,
      turn:(rng()-.5)*.12,look:rng(),pull:0,raft:null,angle:rng()*TAU,...fields}
    list.push(o)
    return o
  }
  for(let i=0;i<crew.rafts;i++)rafts.push(add(raft,2.1,.10+.12*i,{jump:3.1}))
  for(let i=0;i<crew.swimmers;i++)
    add(people[(i+boat.index)%4],.75,.05+.5*(i+rng())/crew.swimmers,{jump:2.4,raft:rafts[i%rafts.length],angle:i*TAU*.38})
  const left=crew.boxes?cargoAfloat():wreckage
  for(let i=0;i<crew.wreck;i++)add(left[(i+boat.index)%left.length],crew.boxes?6.3:i%6===3?.5:1.6,.80+.35*rng(),{jump:0})
  if(list.length>MOST)list.splice(0,list.length-MOST)
}
// Containers that a blow has knocked off a deck. They fall like all debris, and
// those that end up in the water float on for a while.
export function spill(arena,ship,crates,at){
  const list=arena.flotsam??=[]
  for(const [i,a] of crates.slice(0,CARGO.most).entries()){
    const p=a.p.clone().applyQuaternion(ship.q).add(ship.p),out=a.p.clone().sub(at).setY(0)
    if(out.lengthSq()<.01)out.set(0,0,1)
    out.normalize().multiplyScalar(2.5+i%3).applyQuaternion(ship.q).setY(2+i%2).add(ship.v)
    const cargo={kind:'panel',active:true,rubble:true,wreckOf:ship,mass:CARGO.mass,s:a.s.clone(),p,q:ship.q.clone(),
      parts:[{...a,p:vec(),coverage:-950}]}
    arena.addRubble(cargo,out)
    list.push({kind:'flotsam',parts:[{...a,p:vec(0,-CARGO.deep,0),coverage:-950}],radius:6.3,s:vec(6,3,6),p:vec(0,WATER-90,0),q:quat(),v:vec(),
      cargo,waiting:true,age:0,lift:0,yaw:0,beat:i*1.7,turn:.03*(i%3-1),look:i,pull:0,raft:null,angle:0})
  }
}
// Whether a container that fell is in the water by now. It leaves the physics
// world there.
function surfaced(arena,o){
  const {cargo}=o,{p}=cargo
  if(p.y>WATER+.7||onLand(p.x,p.z))return false
  const {v}=o,axis=point.set(1,0,0).applyQuaternion(cargo.q)
  o.yaw=Math.atan2(-axis.z,axis.x)
  v.copy(cargo.body.linvel()).multiplyScalar(.35).y=0
  o.p.set(p.x,WATER,p.z)
  o.lift=-1.6
  o.age=0
  o.waiting=false
  o.cargo=null
  arena.remove(cargo)
  arena.emit('splash',o.p.clone(),5)
  return true
}
// Over the side, or up from the hull that has just gone under.
function release(o){
  const {hull,side,along,jump}=o,{s,make}=hull,cos=Math.cos(hull.yaw),sin=Math.sin(hull.yaw)
  o.waiting=false
  o.age=0
  // Away from the hull, but never towards a wall close by.
  let x=sin*side,z=cos*side
  if(onLand(hull.p.x+x*26,hull.p.z+z*26,-4)){x=-x;z=-z;o.side=-side}
  if(jump){
    point.set(along*s.x,make.deck+.2,o.side*(s.z*.5+.2)).applyQuaternion(hull.q).add(hull.p)
    o.v.set(x*jump+hull.v.x,1.4,z*jump+hull.v.z)
    o.lift=Math.max(.2,point.y-WATER)
  }else{
    point.set(hull.p.x+cos*along*s.x+x*s.z*.4,0,hull.p.z-sin*along*s.x+z*s.z*.4)
    o.v.set(x*.9+cos*along,0,z*.9-sin*along)
    o.lift=-2.4
  }
  o.p.set(point.x,WATER+o.lift,point.z)
}

// --- afloat ----------------------------------------------------------------------

export function advanceFlotsam(arena,dt){
  const list=arena.flotsam
  if(!list?.length)return
  for(let i=list.length-1;i>=0;i--){
    const o=list[i]
    o.age+=dt
    if(o.cargo){
      // It stays where it fell if that was not the water.
      if(!o.cargo.body||o.age>20){list.splice(i,1);continue}
      if(!surfaced(arena,o))continue
    }else if(o.waiting){
      if(o.age<o.wait)continue
      release(o)
    }
    if(o.lift>0)fall(arena,o,dt)
    else swim(arena,o,dt)
    if(o.age>LIFE+o.look){
      o.look+=2
      if(!inView(arena,o.p,o.p.y+.5))list.splice(i,1)
    }
  }
}
function pose(o,roll,pitch){
  angles.set(roll,o.yaw,pitch)
  o.q.setFromEuler(angles)
}
function fall(arena,o,dt){
  o.v.y-=gravity*dt
  o.lift+=o.v.y*dt
  o.p.x+=o.v.x*dt
  o.p.z+=o.v.z*dt
  o.p.y=WATER+o.lift
  pose(o,0,.25)
  if(o.lift>0)return
  arena.emit('splash',o.p.clone().setY(WATER),o.radius*.9)
  o.v.multiplyScalar(.45).y=0
  o.lift=-.5
}
function swim(arena,o,dt){
  const {raft}=o
  let calm=1-Math.min(1,dt*.35)
  if(raft&&!raft.waiting&&o.age>1.5){
    // Hold on to the raft, or make for it at a tired swimmer's speed.
    const dx=raft.p.x+Math.cos(o.angle)*2-o.p.x,dz=raft.p.z+Math.sin(o.angle)*2-o.p.z,d=Math.hypot(dx,dz)
    const speed=Math.min(.85,d*.8)/(d||1)
    o.v.x+=(dx*speed-o.v.x)*Math.min(1,dt*1.2)
    o.v.z+=(dz*speed-o.v.z)*Math.min(1,dt*1.2)
    calm=1
    if(d>.4){
      const turn=Math.atan2(-dz,dx)-o.yaw
      o.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt)
    }
  }else o.yaw+=o.turn*dt
  o.v.x*=calm
  o.v.z*=calm
  o.p.x+=o.v.x*dt
  o.p.z+=o.v.z*dt
  o.lift*=1-Math.min(1,dt*1.9)
  const beat=arena.time*1.5+o.beat
  o.p.y=WATER+o.lift+.06*Math.sin(beat)
  pose(o,.07*Math.sin(beat*.83+1),.06*Math.sin(beat*1.13+2))
}
