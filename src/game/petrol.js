import {vec,UP,MAT,seeded} from './common.js'
import {blame} from './score.js'
import {breakTile} from './structure.js'
import {explodeCar} from './car-wreck.js'

// What happens to a petrol station. An intact one is scenery: nobody looks at
// it from step to step. Whatever knocks one of its pieces loose goes through
// Arena.activate, so that is where a leak starts, no matter what the cause was.
//
// A sheared pump is a burning jet. The fire follows the pipe down to the tanks
// and reaches them after a few seconds. A strong hit does not wait for that.
const FUSE=[3,8],HURRY=[1.2,2.6]
// Blasts from this radius on break the slab above the tanks.
const STRONG=12
// Metres from the middle of the explosion.
export const REACH={people:23,cars:40,towers:47,chain:62}
const PUDDLES=5,SPREAD=.62
const out=vec(),arm=vec(),low=vec(),centre=vec()

export function openStations(arena){
  arena.petrol=arena.city.petrol??[]
  arena.leaks=new Set()
  for(const station of arena.petrol){
    Object.assign(station,{alive:true,jets:[],puddles:0,spill:Infinity,due:Infinity,since:0,stage:0,unpaid:null,pushed:new Set()})
    arena.objects.push(...station.pieces)
    for(const customer of station.customers??[])park(arena,station,customer.p)
  }
}
// The pump that a customer uses, and which way the car would have to be shoved
// to lean on it.
function park(arena,station,p){
  const car=arena.cars.find(c=>!c.speed&&Math.hypot(c.p.x-p.x,c.p.z-p.z)<.1)
  const pump=station.pieces.find(o=>o.role==='pump'&&Math.hypot(o.p.x-p.x,o.p.z-p.z)<3.2)
  if(!car||!pump)return
  car.station=station
  car.refuel=car.axis?{pump,x:p.x,z:p.z,nx:0,nz:Math.sign(pump.p.z-p.z)}:{pump,x:p.x,z:p.z,nx:Math.sign(pump.p.x-p.x),nz:0}
}

// The drivers stand beside their cars until something scares them.
export function refuelling(crowd){
  const rng=seeded(5113)
  for(const {drivers} of crowd.arena.petrol??[])for(const {p,turn} of drivers){
    const a=crowd.add(p.clone(),'civilian',null,rng)
    a.face.set(Math.sin(turn),0,Math.cos(turn))
    a.wait=1e6
  }
}

// Arena.activate calls this for each piece that comes loose, and for the cars
// of the customers.
export function loosen(arena,obj){
  const {station}=obj
  if(obj.vehicle){
    if(!station.alive||obj.refuel.pump.active)return
    station.pushed.add(obj)
    arena.leaks.add(station)
    return
  }
  // Close fittings were only drawn from nearby. Now they fly along.
  if(obj.streetDetail){
    obj.parts=obj.parts.concat(obj.streetDetail)
    obj.streetDetail=null
  }
  obj.wrecked=true                    // walkers go around it like any wreck
  // Without current the lamps are grey. The letters keep the colour they have.
  if(obj.role==='canopy')for(const a of obj.parts)if(a.mat===MAT.GLOW){
    a.mat=MAT.PLAIN
    if(a.shape==='box')a.color=0x77736a
  }
  if(obj.role==='pump')shear(arena,station,obj)
  else if(obj.role==='column')unload(arena,station,obj)
  else if(obj.role==='wall'||obj.role==='glazing')unroof(arena,station,obj)
}

// Two trays of the canopy rest on each column. With half of the columns gone
// the rest cannot hold it either.
function unload(arena,station,obj){
  const columns=station.pieces.filter(o=>o.role==='column'),gone=columns.filter(o=>o.active||!o.body&&!o.collider)
  for(const o of station.pieces)if(o.role==='canopy'&&!o.active&&o.collider){
    if(gone.length>1||o.bay[0]===obj.bay[0]&&o.bay[1]===obj.bay[1])arena.activate(o)
  }
}
// A slab of the shop roof comes down when half of what carries it is gone.
function unroof(arena,station,obj){
  for(const bay of obj.bay){
    const walls=station.pieces.filter(o=>o.bay?.[0]===bay&&(o.role==='wall'||o.role==='glazing'))
    if(walls.filter(o=>o.active||!o.collider).length*2<walls.length)continue
    for(const o of station.pieces)if(o.role==='roof'&&o.bay[0]===bay&&!o.active&&o.collider)arena.activate(o)
  }
}

function blameFor(arena,station){
  // Anything the player does to it makes it the player's station.
  station.unpaid=!!arena.unpaid&&station.unpaid!==false
}
function shear(arena,station,pump){
  if(!station.alive||pump.jet)return
  blameFor(arena,station)
  const foot=pump.p.clone().addScaledVector(UP,-pump.s.y*.5)
  // What is left in the pipe burns. Nothing below it could blow up, see lifelines.js.
  if(station.dry){
    pump.jet={p:foot,out:true}
    arena.emit('fire',foot,1.7)
    return
  }
  const jet=pump.jet={p:foot,dir:arena.scatter(.16).add(UP).normalize(),station,since:arena.time,out:false}
  station.jets.push(jet)
  if(station.jets.length===1)station.since=arena.time
  arena.leaks.add(station)
  // The first jet lights the fuse. Further ones shorten it, never below three
  // seconds from the first: long enough to see it coming and run.
  const due=arena.time+arena.range(...station.jets.length===1?FUSE:HURRY)
  station.due=Math.min(station.due,Math.max(station.since+FUSE[0],due))
  station.spill=Math.min(station.spill,arena.time+.5)
  arena.emit('petrolBurn',foot,6,jet.dir,jet)
  arena.emit('fire',foot.clone(),1.7)
}

// Whoever rams a customer shoves the car at its pump. The kerb of the island
// catches the wheels a hand's breadth away, but not the doors and mirrors. One
// that is driven off, lifted or pushed along the island misses the pump.
const LEAN=.85,PASSED=1.5
function press(arena,station){
  for(const car of station.pushed){
    const {pump,x,z,nx,nz}=car.refuel,dx=car.p.x-x,dz=car.p.z-z
    const over=!car.body||pump.active||!pump.collider||Math.abs(dx*nz)+Math.abs(dz*nx)>PASSED||car.p.y>pump.p.y+PASSED
    if(!over&&dx*nx+dz*nz<LEAN)continue
    station.pushed.delete(car)
    if(over)continue
    blame(arena,car.unpaid,()=>arena.activate(pump))
    arena.kick(pump,vec(nx,.35,nz).multiplyScalar(pump.mass*3.4),pump.p.clone().addScaledVector(UP,.5))
  }
  if(!station.pushed.size&&station.due===Infinity)arena.leaks.delete(station)
}

// The tanks go up within a moment.
export function rupture(arena,station,delay=.05){
  if(!station.alive||station.dry)return
  blameFor(arena,station)
  station.due=Math.min(station.due,arena.time+delay)
  arena.leaks.add(station)
}
// Arena.blast asks for every explosion in the city whether it was one too many.
export function shaken(arena,p,radius){
  for(const station of arena.petrol??[]){
    if(!station.alive)continue
    const fill=Math.hypot(p.x-station.fill.x,p.z-station.fill.z)
    if(p.y<3.2&&fill<3.6||radius>=STRONG&&near(station,p)<radius*.9)rupture(arena,station,arena.range(.05,.28))
  }
}
function near(station,p){
  let best=p.distanceTo(station.tank)
  for(const o of station.pieces)if(o.role==='pump'&&!o.active)best=Math.min(best,p.distanceTo(o.p))
  return best
}

// Runs only while something burns or a customer's car was moved, see Arena.step.
export function advanceStations(arena){
  for(const station of arena.leaks){
    if(station.pushed.size)press(arena,station)
    if(arena.time<station.due){
      if(arena.time>=station.spill&&station.puddles<PUDDLES)spill(arena,station)
      continue
    }
    const [stage,pause]=STAGES[station.stage++]
    station.due=arena.time+pause
    if(station.stage===STAGES.length)arena.leaks.delete(station)
    blame(arena,station.unpaid,()=>stage(arena,station,centre.copy(station.tank).setY(station.p.y+1.1)))
  }
}
// Burning petrol runs away from the pumps, and sets cars alight that it reaches.
function spill(arena,station){
  const jet=station.jets[station.puddles%station.jets.length],turn=station.puddles++*2.4+jet.since
  station.spill=arena.time+SPREAD
  const reach=1.5+station.puddles*.62,at=vec(jet.p.x+Math.cos(turn)*reach,station.p.y+.1,jet.p.z+Math.sin(turn)*reach)
  arena.emit('fire',at,1.5+station.puddles*.16)
  for(const car of arena.cars)if(!car.wrecked&&car.fuse===undefined&&Math.hypot(car.p.x-at.x,car.p.z-at.z)<2.7){
    arena.ignite(car,arena.range(1.8,3.6))
    // Its explosion belongs to whoever is to blame for the fire.
    car.unpaid=station.unpaid
  }
}

// The explosion in the order in which it happens, each with the seconds until
// the next. The wave needs a moment to reach the cars, and one more to reach
// the houses. That also spreads the work over several pictures.
const FRAME=1/60
const STAGES=[[burst,FRAME],[dig,FRAME],[shove,2*FRAME],[batter,FRAME],[batter,2*FRAME],[batter,0]]

function burst(arena,station,p){
  station.alive=false
  station.pushed.clear()
  for(const jet of station.jets)jet.out=true
  if(!arena.unpaid)arena.score.destroy(station)
  arena.award(station.p,3500,'structure')
  arena.emit('petrolBlast',p.clone(),22,UP,station)
  arena.crowd?.impact?.(p,REACH.people,15,station)
  // First of all what shatters, while it still belongs to the standing shop.
  // The blast would give it a body that is gone again within the same step.
  for(const o of station.pieces)if(o.collider&&o!==arena.held&&SCRAPS.has(o.role))shatter(arena,o,p)
  // A tanker over the fillers goes with the tanks.
  for(const car of arena.cars.filter(c=>c.kind==='tanker'&&c.p.distanceTo(p)<15)){
    car.unpaid??=!!arena.unpaid
    explodeCar(arena,car)
  }
  arena.blast(p.clone(),13)
  launch(arena,station,p)
  for(const other of arena.petrol){
    if(other.alive&&other.tank.distanceTo(p)<REACH.chain)rupture(arena,other,arena.range(.45,1.1))
  }
}
function dig(arena,station){
  const bowl=arena.craters?.hit(station.tank,16,true)
  if(bowl)arena.excavate(bowl,station.tank)
}

// Too small or too brittle to be seen again after the burst.
const SCRAPS=new Set(['glazing','goods','guard','bin','air'])
// The burst of the tanks carries the whole station. The canopy leaves as one
// sheet: first up on the side of the tanks, then over, and every tray soon
// goes its own way. The shop flies apart from its middle.
function launch(arena,station,p){
  const roof=vec(station.p.x,station.p.y+5,station.p.z),shop=station.shop
  const away=out.subVectors(roof,p).setY(0).normalize().clone()
  const tip=vec().crossVectors(UP,away).multiplyScalar(arena.range(.75,1.05)),lift=arena.range(12.5,15)
  for(const o of station.pieces){
    if(!o.collider||o===arena.held)continue
    arena.activate(o)
    const v=vec(),w=arena.scatter(1)
    if(o.role==='canopy'){
      arm.subVectors(o.p,roof)
      v.crossVectors(tip,arm).addScaledVector(away,4.2).add(arena.scatter(1.7)).y+=lift
      w.multiplyScalar(.75).add(tip)
    }else if(o.role==='wall'||o.role==='roof'){
      v.subVectors(o.p,shop).setY(0).setLength(arena.range(7,12)).addScaledVector(low.subVectors(shop,p).setY(0).normalize(),5)
      v.y=o.role==='roof'?arena.range(10,14):arena.range(3.5,7)
      w.multiplyScalar(o.role==='roof'?1.6:3.2)
    }else if(o.role==='board'){
      v.copy(away).multiplyScalar(2.2).y=1.5
      w.multiplyScalar(.3).addScaledVector(tip,-1.9)
    }else{
      const heavy=o.role==='column'
      v.subVectors(o.p,p).setY(0).setLength(arena.range(heavy?6:9,heavy?10:17)).y=o.role==='pump'?arena.range(13,19):arena.range(4,9)
      w.multiplyScalar(heavy?3:7)
    }
    o.unpaid=!!arena.unpaid
    o.hit=true
    o.body.setLinvel(v,true)
    o.body.setAngvel(w,true)
  }
}
function shatter(arena,o,p){
  arena.emit('shatter',o.p.clone(),5,vec().subVectors(o.p,p).setY(1).normalize(),{glazing:o.role==='glazing'?1:.4})
  arena.remove(o)
  o.active=true                       // nothing that walkers would go around
}

// Cars further out than the blast itself reaches are pushed along by the
// pressure. Close ones catch fire and explode one after another, tankers first.
function shove(arena,station,p){
  const cars=arena.cars.filter(c=>c.body&&!c.wrecked&&c.p.distanceTo(p)<REACH.cars).sort((a,b)=>a.p.distanceTo(p)-b.p.distanceTo(p))
  let n=0
  for(const car of cars){
    const distance=car.p.distanceTo(p),force=1-distance/REACH.cars
    if(car.kind==='tanker')arena.ignite(car,arena.range(.35,.8))
    else if(distance<20&&n<5)arena.ignite(car,.5+n++*.55+arena.range(0,.4))
    else if(force<.1)continue
    car.unpaid??=!!arena.unpaid
    arena.activate(car)
    const push=out.subVectors(car.p,p).setY(0).normalize().multiplyScalar(2+14*force).setY(1+5*force)
    arena.kick(car,push.multiplyScalar(car.mass*(car.kind==='tanker'?.5:1)),low.copy(car.p).addScaledVector(UP,-car.s.y*.2))
  }
}

// The front of the wave reaches the houses across the street, one after the
// other, and blows in bays of the lower storeys that look at the fire.
const gap=(b,p)=>Math.hypot(Math.max(0,Math.abs(p.x-b.x)-b.w*.5),Math.max(0,Math.abs(p.z-b.z)-b.d*.5))
const facing=(b,tile,p)=>Math.abs(tile.p.x-b.x)/b.w>Math.abs(tile.p.z-b.z)/b.d?(p.x-tile.p.x)*(tile.p.x-b.x)>0:(p.z-tile.p.z)*(tile.p.z-b.z)>0
function batter(arena,station,p){
  station.houses??=arena.city.towers.filter(b=>b.rows.length&&gap(b,p)<REACH.towers).sort((a,b)=>gap(a,p)-gap(b,p))
  const b=station.houses.shift()
  if(!b?.rows.length)return
  const bays=[]
  for(const row of b.rows.slice(0,7))for(const tile of row.tiles){
    if(!tile.alive||!tile.wall||!row.f&&arena.random()<.7||!facing(b,tile,p))continue
    bays.push({row,tile,at:tile.p.distanceTo(p)*(.8+arena.random()*.5)})
  }
  bays.sort((a,b)=>a.at-b.at)
  const broken=bays.slice(0,Math.round(2+9*(1-gap(b,p)/REACH.towers))).filter(a=>breakTile(a.row,a.tile)).map(a=>a.tile)
  // Few loose pieces: what falls out here is glass and frames.
  if(broken.length)arena.wound(b,broken,broken[0].p.clone(),'cut')
}
