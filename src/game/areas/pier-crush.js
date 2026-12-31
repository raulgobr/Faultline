import {vec,clamp,H} from '../common.js'
import {breakTile} from '../structure.js'
import {press} from '../tank-ram.js'

// What a hundred tonnes of rolling wheel do to whatever is in the way: cars go
// flat, posts and trees go over, people are caught, houses lose the bays that
// the rim cuts through, and each of those takes some of its energy. `roll` is
// the motion of the wheel (pier-roll.js), `wheel` the thing in the city.
const BAY=230                     // kJ to break one bay of a building
const CAR=140                     // kJ to press a car flat
const REACH=1.9                   // metres of rim, from the outer chord to the inner one
const TALL=2                      // metres above the street at which a rim meets a person
// Steps between two looks at each kind of thing.
const LOOK={cars:2,people:3,towers:4,props:5,steel:6}

const ahead=vec(),side=vec(),axle=vec(),at=vec(),push=vec(),gap=vec()
const broken=[]
// How far ahead of its foot the rim of a wheel of radius r has a given height.
const reachAt=(r,h)=>Math.sqrt(Math.max(0,h*(2*r-h)))

function aim(roll){
  const s=Math.sin(roll.heading),c=Math.cos(roll.heading)
  ahead.set(-s,0,-c)
  side.set(c,0,-s)
  axle.set(1,0,0).applyQuaternion(roll.frame)
}
// Where something is, seen from the foot of the wheel: x across, z ahead.
function seen(roll,p){
  const x=p.x-roll.foot.x,z=p.z-roll.foot.z
  return gap.set(x*side.x+z*side.z,p.y-roll.base,x*ahead.x+z*ahead.z)
}

function meetCars(arena,roll,list,craft){
  const {radius,half}=roll,near=radius+6
  for(let i=list.length-1;i>=0;i--){
    const o=list[i]
    if(o.squeeze||o.runOver||Math.abs(o.p.x-roll.foot.x)>near||Math.abs(o.p.z-roll.foot.z)>near||o.p.y-roll.base>5)continue
    const {x,z}=seen(roll,o.p),long=o.s.z*.5,wide=o.s.x*.5
    // Half of its size along the way of the wheel and across it.
    const turned=Math.abs(Math.sin(2*Math.atan2(o.q.y,o.q.w)-roll.heading)),l=long*(1-turned)+wide*turned,w=wide*(1-turned)+long*turned
    if(Math.abs(x)>half+w-.25||z<-l||z>reachAt(radius,Math.min(o.s.y,3))+l*.4)continue
    runOver(arena,roll,o,x,craft)
  }
}
function runOver(arena,roll,o,x,craft){
  o.runOver=true
  if(o.military&&o.hp>0){
    at.copy(o.p)
    arena.response?.damage(o,at.clone(),o.kind==='tank'?260:900,ahead)
  }
  // It climbs over a car with one rim, and is tipped away from it.
  roll.brake(CAR*clamp(o.mass/1.5,.3,6))
  if(Math.abs(x)>.7)roll.knock(-Math.sign(x),.012)
  if(o===craft?.obj||!press(arena,o)){
    if(!o.active)arena.activate(o)
    if(!o.body)return
    // Too big to go flat, or the player sits in it: thrown aside.
    push.copy(ahead).multiplyScalar(roll.speed*.7).addScaledVector(side,(Math.sign(x)||1)*4.2)
    push.y=2.6
    o.body.setLinvel(push,true)
    if(o.vehicle&&o!==craft?.obj)arena.damageVehicle(o,at.copy(o.p).clone(),ahead.clone(),1)
  }
  arena.emit('impact',o.p.clone(),4,ahead.clone(),o)
}

function meetPeople(arena,roll){
  const people=arena.crowd?.people
  if(!people)return
  const {radius,half}=roll,near=reachAt(radius,TALL)
  for(let i=people.length-1;i>=0;i--){
    const a=people[i]
    if(!a||a.dead||a.indoor||Math.abs(a.p.x-roll.foot.x)>near||Math.abs(a.p.z-roll.foot.z)>near)continue
    const {x,y,z}=seen(roll,a.p)
    // Between the two rims there is room for somebody who is quick.
    if(y>1.5||z<-1.2||z>near*.62||Math.abs(Math.abs(x)-half+.1)>.55)continue
    arena.crowd.kill(a,push.copy(ahead).setY(-.2).clone(),3.4,null)
  }
}

const fixed=o=>o.active||!o.collider||o.vehicle||o.military||o.kind==='ruin'||o.kind==='bridge'||o.kind==='boat'
function meetProps(arena,roll,extra){
  const {radius,half}=roll,{objects}=arena
  for(let i=objects.length-1;i>=0;i--){
    const o=objects[i]
    if(Math.abs(o.p.x-roll.foot.x)>radius||Math.abs(o.p.z-roll.foot.z)>radius||fixed(o))continue
    const {x,y,z}=seen(roll,o.p),top=y+o.s.y*.5,wide=Math.max(o.s.x,o.s.z)*.5
    if(y-o.s.y*.5>radius||Math.abs(x)>half+wide*.8||z<-1.5||z>reachAt(radius,Math.min(top,radius))+wide*.5)continue
    topple(arena,roll,o)
    extra?.(o)
  }
}
function topple(arena,roll,o){
  arena.activate(o)
  if(!o.body)return
  const pace=Math.max(2.5,roll.speed)
  push.copy(ahead).multiplyScalar(pace*.62).addScaledVector(side,(Math.sign(gap.x)||1)*pace*.3)
  push.y=-.8
  at.copy(o.p)
  at.y+=o.s.y*.28
  arena.kick(o,push.multiplyScalar(o.mass),at)
  if(!o.hit)arena.award(o.p,60)
  o.hit=true
  if(o.mass>.5)roll.brake(Math.min(90,o.mass*12))
  arena.emit('impact',o.p.clone(),clamp(o.mass*1.2,1.1,3.4),ahead.clone())
}

// Masts, tracks and frames of steelwork.js that the rims meet.
function meetSteel(arena,roll){
  const {structures}=arena
  if(!structures)return
  const {radius,half,p}=roll
  for(const s of structures.list){
    if(s.down||Math.abs(s.p.x-p.x)>s.radius+radius||Math.abs(s.p.z-p.z)>s.radius+radius)continue
    for(const m of s.members){
      if(!m.standing)continue
      const x=m.p.x-p.x,y=m.p.y-p.y,z=m.p.z-p.z,along=x*axle.x+y*axle.y+z*axle.z,wide=Math.min(m.s.x,m.s.z)*.5,long=Math.max(m.s.x,m.s.y,m.s.z)*.5
      if(Math.abs(along)>half+wide)continue
      const out=Math.sqrt(Math.max(0,x*x+y*y+z*z-along*along))
      if(out>radius+wide||out<radius-REACH-long)continue
      roll.brake(Math.min(900,60+m.mass*25))
      structures.strike(m,900,at.copy(m.p).clone(),ahead.clone())
    }
  }
}

// ---- Houses

const close=(b,roll,r)=>b.rows.length&&Math.abs(b.x-roll.p.x)<b.w*.5+r&&Math.abs(b.z-roll.p.z)<b.d*.5+r
// The bays of a tower that the rims go through right now. Fills `broken`.
function cut(b,roll,most){
  const {radius,half,p}=roll,{x:ax,y:ay,z:az}=axle
  const wide=half+2.2*(Math.abs(ax)+Math.abs(az))+1.7*Math.abs(ay),outer=radius+1.9,inner=radius-REACH-2.3
  broken.length=0
  for(const row of b.rows){
    const y=b.base+(row.f+.5)*H-p.y
    if(Math.abs(y)>outer+2)continue
    for(const tile of row.tiles){
      if(!tile.alive)continue
      const x=tile.p.x-p.x,z=tile.p.z-p.z,along=x*ax+y*ay+z*az
      if(Math.abs(along)>wide)continue
      const out=x*x+y*y+z*z-along*along
      if(out>outer*outer||out<inner*inner)continue
      if(broken.length>=most)return true
      broken.push(row,tile)
    }
  }
  return broken.length>0
}
// Whether a wall or a floor is in the way of the rims, without breaking it.
export function resting(arena,roll){
  aim(roll)
  for(const b of arena.city.towers)if(close(b,roll,roll.radius+3)&&cut(b,roll,2))return true
  return false
}
const MOST=16                     // bays times two that one look can break
function meetTowers(arena,roll){
  const falls=roll.phase==='topple'
  let stopped=false
  for(const b of arena.city.towers){
    if(!close(b,roll,roll.radius+3))continue
    const energy=falls?roll.toppling:roll.rolling,most=Math.min(MOST,2*Math.ceil(energy/BAY))
    if(!cut(b,roll,Math.max(2,most)))continue
    // Not even one bay gives way any more.
    if(energy<BAY*.6){stopped=true;continue}
    const tiles=[]
    let work=0
    at.set(0,0,0)
    for(let i=0;i<broken.length;i+=2){
      const [row,tile]=[broken[i],broken[i+1]]
      if(!breakTile(row,tile))continue
      tiles.push(tile)
      at.add(tile.p)
      work+=BAY*(.55+.45*tile.strength)
    }
    broken.length=0
    if(!tiles.length)continue
    at.multiplyScalar(1/tiles.length)
    arena.wound(b,tiles,at.clone(),'impact')
    arena.emit('impact',at.clone(),clamp(2.5+tiles.length,3,9),ahead.clone().negate(),b)
    if(falls)roll.resist(work)
    else{
      roll.brake(work)
      // It never meets a house quite straight, and leans away from it afterwards.
      const {x}=seen(roll,vec(b.x,0,b.z))
      roll.knock(x>0?-1:1,.02)
      roll.steady=0
    }
  }
  return stopped
}

// One step of a wheel that rolls or falls over. `count` numbers the steps.
// True when a building has brought its fall to a halt.
export function crush(arena,roll,count,craft,extra){
  aim(roll)
  // The higher it leans, the less of it is over the street.
  if(count%LOOK.cars===0){
    meetCars(arena,roll,arena.cars,craft)
    const {response}=arena
    if(response){
      meetCars(arena,roll,response.units,craft)
      meetCars(arena,roll,response.parked,craft)
    }
  }
  if(count%LOOK.people===1)meetPeople(arena,roll)
  if(count%LOOK.props===2)meetProps(arena,roll,extra)
  if(count%LOOK.steel===4)meetSteel(arena,roll)
  return count%LOOK.towers===3&&meetTowers(arena,roll)
}

// The rim comes down flat: everything under the ring is hit from above.
export function slam(arena,roll){
  const {radius,half}=roll,{x:cx,z:cz}=roll.p,inside=p=>{
    const d=Math.hypot(p.x-cx,p.z-cz)
    return Math.abs(d-radius+1)<2.2&&p.y<roll.base+half*2+1
  }
  for(let i=arena.cars.length-1;i>=0;i--){const o=arena.cars[i];if(!o.squeeze&&inside(o.p))press(arena,o)}
  for(const u of arena.response?.units??[])if(u.hp>0&&inside(u.p))arena.response.damage(u,u.p.clone(),500,vec(0,-1,0))
  for(const a of arena.crowd?.people?.slice()??[])if(!a.dead&&!a.indoor&&inside(a.p))arena.crowd.kill(a,vec(0,-1,0),2.4,null)
  for(const o of arena.objects.slice())if(!fixed(o)&&inside(o.p)){arena.activate(o);if(o.body)arena.kick(o,vec(0,-o.mass*2,0),o.p)}
}
