import {Matrix4} from 'three'
import {vec,clamp,damp,UP,FORWARD} from './common.js'
import {NATURE,WATER,onLand,waterPoint} from './world.js'
import {heightAt} from './terrain.js'
import {inCountry} from './terrain-contact.js'
import {updateUnit} from './fleet.js'
import {cover,inView} from './spawn-sight.js'
import {approach,launchMissile} from './missiles.js'
import {blame} from './score.js'
import {wreckFighter} from './fighter-wreck.js'

// The F-16s of the sixth star. Each runs in from far away, fires on the way,
// roars past the target, pulls up into a hard turn and comes back from another
// side. The flight is a coordinated turn: lift only ever points out of the top
// of the aircraft, so it has to roll before it can turn. Once there is no runway or no
// tower for them, see command.js, the last of them come in over the sea from a field
// far in the south, for a single pass.
const GRAVITY=9.81
const CRUISE=150,DASH=188    // m/s
const PULL=7.4*GRAVITY
const ROLL=3.7               // rad/s
const FAR=1250               // where they come from and vanish
const ABROAD=2200,SEAWARD=.8 // and the last ones: metres, and radians to both sides of south
const EXTEND=640             // a pass ends this far behind the target
const PASS=520               // turning away further out than this is no pass
const OVER=26,SPAN=15        // clearance above and beside the roofs
const REACH=700,CLOSE=250    // launch distances
const LOOK=.12               // seconds between two looks at the roofs ahead
const AHEAD=12,STRIDE=.33    // places looked at, and seconds between them
const RANGE=1300,RIDGE=70    // metres that it looks ahead for mountains, and between two looks
export const STORES=4
const course=vec(),f=vec(),want=vec(),axis=vec(),right=vec(),nose=vec(),top=vec(),basis=new Matrix4()
const heading=(x,z)=>Math.atan2(-x,-z)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))

// Each newcomer joins the back of the formation. A late replacement starts
// a fresh run out of sight instead of appearing over the target.
export function enter(response,u,target,n){
  const {arena}=response,side=n%2?1:-1,last=!!response.command?.launch()
  const jets=response.units.filter(a=>a.kind==='fighter'&&a.hp>0&&!a.leaving&&!a.failing)
  let band=0,lead
  while(jets.some(a=>a.band===band))band+=19
  for(const a of jets)if(a.phase==='run'&&!a.passes&&a.p.distanceToSquared(target)>REACH*REACH)lead=a
  if(lead){
    course.set(lead.v.x,0,lead.v.z).normalize()
    u.p.copy(lead.p).addScaledVector(course,jets.length>1?-180:-90)
    u.p.x-=course.z*48*side
    u.p.z+=course.x*48*side
    u.p.y+=14
  }else{
    const first=response.rng()*Math.PI*2,far=last?ABROAD:FAR
    for(let i=0;i<9;i++){
      const turn=first+i*2.4,angle=last?Math.PI+Math.sin(turn)*SEAWARD:turn
      u.p.set(target.x+Math.sin(angle)*far,target.y+150,target.z-Math.cos(angle)*far)
      if(!inView(arena,u.p,u.p.y))break
    }
    course.set(target.x-u.p.x,0,target.z-u.p.z).normalize()
  }
  u.v.copy(course).multiplyScalar(CRUISE)
  u.top=vec(0,1,0)
  u.stick={pitch:0,roll:0}
  Object.assign(u,{phase:'run',side,last,passes:0,stores:STORES,nextShot:0,nextLook:0,nearest:Infinity,climb:-Infinity,
    speed:CRUISE,burner:.35,load:1,rate:0,lane:side*(14+response.rng()*24),band,failing:false})
  pose(u,1)
  return u
}

function roofAt(arena,x,z){
  let height=0
  for(const b of arena.city.towers){
    if(!b.rows.length||Math.abs(x-b.x)>b.w*.5+SPAN||Math.abs(z-b.z)>b.d*.5+SPAN)continue
    height=Math.max(height,b.top)
    for(const {p,s,cosmetic} of b.crown||[])if(!cosmetic)height=Math.max(height,p.y+s.y*.5)
  }
  return z<NATURE.bottom&&inCountry(x,z)?Math.max(height,heightAt(x,z)+RIDGE*.4):height
}
// A mountain is higher than any tower and takes longer to climb.
function ridgeNeeded(u,angle,V){
  const dx=-Math.sin(angle),dz=-Math.cos(angle)
  if(u.p.z+dz*RANGE>=NATURE.bottom&&u.p.z>=NATURE.bottom)return -Infinity
  let need=-Infinity
  for(let d=RIDGE;d<=RANGE;d+=RIDGE){
    const x=u.p.x+dx*d,z=u.p.z+dz*d
    if(inCountry(x,z))need=Math.max(need,(heightAt(x,z)+RIDGE*.6+u.band*.5-u.p.y)*V/d)
  }
  return need
}
// How fast it has to climb to clear every roof along the turn that it is in.
function climbNeeded(arena,u,to,rate){
  const V=Math.max(80,Math.hypot(u.v.x,u.v.z))
  let angle=heading(u.v.x,u.v.z),{x,z}=u.p,left=Math.abs(to),need=-Infinity
  for(let i=1;i<=AHEAD;i++){
    const turn=Math.min(left,rate*STRIDE)
    left-=turn
    angle+=turn*Math.sign(to)
    x-=Math.sin(angle)*V*STRIDE
    z-=Math.cos(angle)*V*STRIDE
    const roof=roofAt(arena,x,z)
    if(roof)need=Math.max(need,(roof+OVER+u.band*.5-u.p.y)/(i*STRIDE))
  }
  return Math.max(need,ridgeNeeded(u,angle,V))
}

// Turns the path toward the course and height within the limits of roll rate
// and load. Staying clear of the ground comes first, the turn gets the rest.
function steer(u,dt,to,height,speed,limit=PULL){
  const V=Math.max(60,u.v.length()),flat=Math.max(1,Math.hypot(u.v.x,u.v.z))
  const vy=Math.max(clamp((height-u.p.y)*.55,-38,62),Math.min(u.climb,95))
  const rise=clamp((vy-u.v.y)*1.7,-.8*GRAVITY,4.6*GRAVITY)+GRAVITY
  const room=Math.sqrt(Math.max(0,limit*limit-rise*rise))
  const turn=clamp(to*1.7*V,-room,room)
  f.copy(u.v).divideScalar(V)
  // A positive turn goes to the left, seen from above.
  want.set(u.v.z/flat*turn,rise,-u.v.x/flat*turn)
  want.addScaledVector(f,-want.dot(f))
  const lift=want.length()
  want.divideScalar(Math.max(.1,lift))
  u.top.addScaledVector(f,-u.top.dot(f)).normalize()
  const angle=Math.atan2(axis.crossVectors(u.top,want).dot(f),u.top.dot(want))
  const rate=lift>2?clamp(angle*5,-ROLL,ROLL):0
  u.top.applyAxisAngle(f,rate*dt)
  const held=lift*Math.max(0,u.top.dot(want))
  u.v.addScaledVector(u.top,held*dt)
  u.v.y-=GRAVITY*dt
  u.v.setLength(damp(V,speed,.6,dt))
  u.load=held/GRAVITY
  u.stick.pitch=damp(u.stick.pitch,clamp((u.load-1)/5,-1,1),7,dt)
  u.stick.roll=damp(u.stick.roll,rate/ROLL,9,dt)
}

// The nose points slightly above the path, more so under load.
function pose(u,load){
  f.copy(u.v).normalize()
  u.top.addScaledVector(f,-u.top.dot(f)).normalize()
  const lift=.02+.017*clamp(load,0,8)
  nose.copy(f).multiplyScalar(Math.cos(lift)).addScaledVector(u.top,Math.sin(lift))
  top.copy(u.top).multiplyScalar(Math.cos(lift)).addScaledVector(f,-Math.sin(lift))
  right.crossVectors(nose,top)
  u.q.setFromRotationMatrix(basis.makeBasis(right,top,nose.negate()))
}

function pass(response,u){
  const {arena,player}=response,now=heading(u.v.x,u.v.z),angle=1.25
  u.phase='break'
  u.passes++
  // Break to the side with the lower roofs.
  const left=climbNeeded(arena,u,angle,.42),other=climbNeeded(arena,u,-angle,.42)
  if(Math.abs(left-other)>6)u.side=left<other?1:-1
  u.out=now+angle*u.side
  arena.emit('jetPass',u.p.clone(),u.p.distanceTo(player.eye),u.v.clone().normalize(),u)
}
function plan(response,u,target,away){
  const dx=target.x-u.p.x,dz=target.z-u.p.z,d=Math.max(1,away)
  if(u.phase==='break'){
    if(away<EXTEND)return u.out
    u.phase=u.stores>0&&!u.last&&response.level>=6?'run':'home'
    u.side*=-1
    u.nearest=Infinity
  }
  if(u.phase==='home')return heading(-dx,-dz)
  u.nearest=Math.min(u.nearest,away)
  if(away>u.nearest+6&&u.nearest<PASS){
    pass(response,u)
    return u.out
  }
  // Aim past the target on one side. A pass is louder and safer than a crash.
  const lane=Math.min(1,away/120)*u.lane
  return heading(dx/d+dz/d*lane/d,dz/d-dx/d*lane/d)
}

const heights={run:0,break:74,home:130}
// Returns true once the aircraft has left the scene.
export function flySortie(response,u,dt){
  const {arena,player}=response,target=response.lastKnown,t=arena.time
  u.viewDistance=u.p.distanceTo(player.eye)
  if(u.failing)return plunge(response,u,dt)
  if(response.level<6&&u.age>4&&u.phase==='run')u.phase='home'
  const away=Math.hypot(target.x-u.p.x,target.z-u.p.z)
  let to=wrap(plan(response,u,target,away)-heading(u.v.x,u.v.z))
  // Halfway round it must not change its mind about the direction.
  if(Math.abs(to)>2.3)to=Math.abs(to)*u.side
  if(t>=u.nextLook){
    u.nextLook=t+LOOK
    u.climb=climbNeeded(arena,u,to,PULL*.9/CRUISE)
  }
  const dash=u.phase!=='run'
  steer(u,dt,to,target.y+(target.y>60?46:90)+u.band+heights[u.phase],dash?DASH:CRUISE)
  u.burner=damp(u.burner,dash?1:.3,2.2,dt)
  f.copy(u.v).normalize()
  const wall=cover(arena,u.p,f,u.v.length()*dt+8,u)
  if(wall)return crash(response,u,wall)
  advance(u,dt,t,u.load)
  if(u.phase==='run')engage(response,u,target,away,t)
  if(u.phase!=='home'||away<FAR)return false
  if(!u.stores)response.reserve.fighter=t+9
  return away>FAR+500||!inView(arena,u.p,u.p.y,u)
}
function advance(u,dt,t,load){
  u.p.addScaledVector(u.v,dt)
  u.speed=u.v.length()
  pose(u,load)
  updateUnit(u,dt,t,FORWARD)
  u.body.setNextKinematicTranslation(u.p)
  u.body.setNextKinematicRotation(u.q)
}

// Two missiles on every pass, if one of them has a way to the target.
const MEMORY=5
function engage(response,u,target,away,t){
  const {arena,player,seenAt}=response
  if(u.stores<=0||t<u.nextShot||t<response.nextMissile||away>REACH||away<CLOSE)return
  if(response.hidden||response.level<6||player.arrival>0||t<response.reactAt||!(t-seenAt<MEMORY))return
  // Extra aircraft sustain the attack without doubling the original pair's
  // four-missile salvo. Goliath has its own launch schedule.
  let inbound=0
  for(const m of response.missiles)if(m.unit?.kind==='fighter'&&++inbound===4)return
  const x=(target.x-u.p.x)/away,z=(target.z-u.p.z)/away
  if(f.set(u.v.x,0,u.v.z).normalize().x*x+f.z*z<.9)return
  const via=approach(arena,u,target)
  if(!via){
    u.nextShot=t+.2
    return
  }
  launchMissile(response,u,via)
  u.stores--
  u.nextShot=t+(u.stores%2?.6:6)
  response.nextMissile=t+.35
}

// A hit jet is out of the fight. It burns, rolls and comes down somewhere.
export function wound(response,u,p,amount,dir){
  const {arena}=response
  u.hp=Math.max(1,u.hp-amount)
  arena.emit('spark',p.clone(),Math.min(amount*.04,3),dir)
  if(u.failing||u.hp>u.maxHp*.45)return
  u.failing=true
  u.unpaid=!!arena.unpaid
  u.failureAt=arena.time
  u.burner=0
  u.spin=(u.stick.roll<0?-1:1)*(1.5+response.rng()*1.4)
  arena.emit('blast',u.p.clone(),4.5,dir)
}
export function plunge(response,u,dt){
  const {arena}=response,t=arena.time,age=t-u.failureAt
  f.copy(u.v).normalize()
  u.top.applyAxisAngle(f,u.spin*Math.min(1,age*1.5)*dt)
  // What is left of the lift turns with the wings and soon gives out.
  u.load=.55*Math.exp(-age*.7)
  u.v.addScaledVector(u.top,GRAVITY*u.load*dt)
  u.v.y-=GRAVITY*1.1*dt
  u.v.multiplyScalar(Math.exp(-.05*dt))
  f.copy(u.v).normalize()
  const step=u.v.length()*dt,wall=cover(arena,u.p,f,step+5,u)
  const sea=waterPoint(u.p,f,wall?.dist??step)
  if(wall||sea||age>14||u.p.y<WATER-4)return crash(response,u,wall,sea)
  advance(u,dt,t,.5)
  return false
}

// No jet stays in one piece at this speed. Its tail with the engine stops where
// it hit. The rest was torn off and goes on, along the surface more than away
// from it.
function breakUp(arena,u,dir,speed,out){
  const {pieces,...remains}=wreckFighter(u),{parts}=remains
  Object.assign(u,remains,{full:parts,distant:parts,mass:u.mass-pieces.reduce((sum,a)=>sum+a.mass,0)})
  const into=Math.max(0,-dir.dot(out)),along=dir.clone().addScaledVector(out,into)
  for(const {p,q,...piece} of pieces){
    const v=along.clone().multiplyScalar(speed*arena.range(.09,.34)).add(arena.scatter(7))
      .addScaledVector(out,into*speed*arena.range(.04,.13)).addScaledVector(UP,arena.range(2,8))
    arena.addRubble({...piece,kind:'panel',wreckOf:u,active:true,rubble:true,
      p:p.applyQuaternion(u.q).add(u.p),q:u.q.clone().multiply(q)},v)
  }
}

// Whoever brought it down answers for the damage where it lands. A healthy jet
// that flies into something has only itself to blame, unless the player holds
// or has thrown what it hit.
export function crash(response,u,wall,sea){
  const {arena}=response,dir=f.copy(u.v).normalize().clone(),p=(wall?.p??sea??u.p).clone()
  const speed=u.v.length(),out=wall?.normal?.lengthSq()>.1?wall.normal:UP
  const obstacle=wall?.obj,struck=obstacle&&(obstacle===arena.held||obstacle.thrown>0)
  blame(arena,u.failing?u.unpaid:!struck,()=>{
    if(sea)arena.emit('splash',p,11)
    arena.blast(p.clone(),wall?11:7,dir,obstacle?.kind==='tower'?arena.physics.ray(u.p,dir,wall.dist+3,u,true):null,u)
    const bowl=obstacle?.kind==='ground'&&onLand(p.x,p.z)&&arena.craters?.hit(p,14,false)
    if(bowl)arena.excavate(bowl,p)
    u.crashed=u.landed=true
    u.failing=false
    // The middle of the whole jet first, then of the part that is left.
    u.p.copy(p).addScaledVector(dir,-8)
    breakUp(arena,u,dir,speed,out)
    u.p.copy(p).addScaledVector(dir,-3)
    u.v.copy(dir).multiplyScalar(15).setY(Math.max(1.5,-dir.y*4))
    u.body.setTranslation(u.p,true)
    response.damage(u,p,u.hp,dir)
  })
  return false
}
