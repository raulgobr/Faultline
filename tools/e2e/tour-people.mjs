// Hits people and things in the street from close by, as the owner does: with
// every kind of tool, and with the new shotgun.
import {bloody,share} from './tour-image.mjs'

// Living people on foot in the open, the nearest first, with a free line from
// the eye to the chest. Runs in the page, like all the questions below.
export const around=reach=>{
  const run=__tour.run(),{eye}=run.player,from=[eye.x,eye.y,eye.z],list=[]
  for(const a of run.arena.crowd.people){
    if(a.dead||a.indoor||a.airborne||a.injury||a.role!=='civilian')continue
    const d=Math.hypot(a.p.x-eye.x,a.p.y+1-eye.y,a.p.z-eye.z)
    if(d<reach&&__tour.clear(from,[a.p.x,a.p.y+1.1,a.p.z]))list.push({...__tour.person(a),d})
  }
  return list.sort((a,b)=>a.d-b.d).slice(0,12)
}
// Where the chest of a walker will be in a tenth of a second.
const chest=id=>{
  const a=__tour.run().arena.crowd.people.find(a=>a.id===id)
  return a&&!a.dead?[a.p.x+(a.v?.x??0)*.1,a.p.y+1.12*(a.style?.size??1),a.p.z+(a.v?.z??0)*.1]:null
}
// Where a shot hits somebody: at the chest, or lower once they lie there. Null
// when a wall, a tree or somebody else is in the way.
export const target=id=>{
  const {arena:{crowd},player:{eye}}=__tour.run(),a=crowd.people.find(a=>a.id===id)
  if(!a||a.dead||a.indoor)return null
  const size=a.style?.size??1,from=[eye.x,eye.y,eye.z]
  const y=[1.12,.75,.45,.2].map(y=>a.p.y+y*size).find(y=>{
    const dir=eye.clone().set(a.p.x-eye.x,y-eye.y,a.p.z-eye.z),far=dir.length()
    return crowd.personRay(eye,dir.normalize(),far+1)?.person===a&&__tour.clear(from,[a.p.x,y,a.p.z])
  })
  return y===undefined?null:[a.p.x+(a.v?.x??0)*.1,y,a.p.z+(a.v?.z??0)*.1]
}
const bodies=ids=>__tour.run().arena.crowd.people.filter(a=>a.dead&&ids.includes(a.id))
  .map(a=>({...__tour.person(a),coat:a.style?.coat}))
const alive=id=>!!__tour.run().arena.crowd.people.find(a=>a.id===id&&!a.dead)
const hurt=id=>!!__tour.run().arena.crowd.people.find(a=>a.id===id&&!a.dead&&a.injury)
// The busiest pavement of the middle island.
export const crowdSpot=()=>{
  const {people}=__tour.run().arena.crowd,open=people.filter(a=>!a.dead&&!a.indoor&&a.role==='civilian'&&a.p.y<1)
  let best=null,most=0
  for(const a of open){
    if(Math.abs(a.p.x)>170||Math.abs(a.p.z)>170)continue
    const near=open.filter(b=>Math.hypot(b.p.x-a.p.x,b.p.z-a.p.z)<20).length
    if(near>most){most=near;best=[a.p.x,a.p.z]}
  }
  return {spot:best,most}
}

export const tools={1:'impulse',2:'cutter',5:'50 mm gun',6:'katana',7:'chainsaw',8:'axe',9:'shotgun'}
const blades=[6,7,8]
const RED=0x94372c // a coat of the wardrobe that would pass for blood
const LASTING=16   // seconds
// Go for one person with one tool. Returns who died of it, with the place of the
// last blow, or what came of it instead.
async function attack(stage,slot){
  const {hands}=stage,blade=blades.includes(slot)
  await hands.equip(slot)
  let [who]=await stage.ask(around,40),tries=0
  if(!who)return {why:'nobody within 40 m'}
  const {time}=await stage.state(),end=time+(blade?13:9)
  const turnTo=async reach=>{
    const [next]=await stage.ask(around,reach)
    if(next)who=next
  }
  if(!blade&&who.d>20)await after(stage,who.id,16,4)
  while((await stage.ask(alive,who.id))&&(await stage.state()).time<end){
    if(blade){
      // They leap aside or run. Whoever is nearest now is next, unless this one
      // is wounded already.
      if(tries&&!await stage.ask(hurt,who.id))await turnTo(5)
      tries++
      await strike(stage,who.id,slot===7?1.2:.6)
      await stage.wait(.3)
      continue
    }
    const p=await hands.follow(target,who.id)
    if(!p){
      // Round a corner, or behind somebody. Whoever stands free now is next.
      if(await stage.ask(alive,who.id))await turnTo(40)
      await stage.wait(.1)
      continue
    }
    who={...who,p}
    tries++
    // Three rounds at somebody who runs need a gun that turns with them.
    await hands.fire(slot===2?260:70,slot===5?()=>trail(stage,who.id):undefined)
    await stage.wait(slot===1||slot===9?.35:.15)
  }
  return await stage.ask(alive,who.id)?{why:tries+' tries'}:who
}
// Whoever sprints up to somebody ends up behind them, so the last metres are run.
async function after(stage,id,near,seconds){
  const goal=()=>stage.ask(chest,id),{hands}=stage
  await hands.walkTo(goal,{near:Math.max(near,4),seconds,pitch:-.2,keys:['ShiftLeft','KeyW']})
  await hands.walkTo(goal,{near,seconds,pitch:-.2})
}
// One blow, once somebody is within reach. An axe needs half a second to come
// down. Until then stay on their heels and turn with them, or it comes down beside
// whoever leaps away. The wounded are struck where they lie.
async function strike(stage,id,seconds){
  const {hands}=stage,near=await stage.ask(hurt,id)?.8:1.2
  const turn=async()=>await hands.follow(target,id)??await hands.follow(chest,id)
  await after(stage,id,near,4)
  if(await turn())await hands.fire(0,async()=>{
    const {time}=await stage.state()
    while((await stage.state()).time<time+seconds&&await turn())await after(stage,id,near,.2)
  })
}
async function trail(stage,id){
  await stage.wait(.05)
  for(let i=0;i<4;i++)await stage.hands.follow(target,id)
}

// Blood on the ground between the place of the blow and the body: how many
// stains, and where most of it lies in plain sight. The pool is under the body at
// first, so what lies beside that counts more.
export const stains=([a,b])=>{
  const {arena,player:{eye}}=__tour.run(),x=b[0]-a[0],z=b[2]-a[2],l=x*x+z*z||1
  const near=(arena.crowd.blood?.marks??[]).filter(({w,p})=>{
    const k=Math.min(1,Math.max(0,((p.x-a[0])*x+(p.z-a[2])*z)/l))
    return w>0&&Math.hypot(p.x-a[0]-x*k,p.z-a[2]-z*k)<2.5
  })
  const area=m=>near.reduce((sum,n)=>sum+(n.p.distanceTo(m.p)<.8?n.w*n.l:0),0)
  const open=near.filter(({p})=>__tour.clear([eye.x,eye.y,eye.z],[p.x,p.y+.05,p.z])).sort((m,n)=>area(n)-area(m))
  const most=open.find(({p})=>Math.hypot(p.x-b[0],p.z-b[2])>.6)??open[0]
  return {count:near.length,most:most?[most.p.x,most.p.y,most.p.z]:null}
}
// How much of the middle of a picture is blood, in percent.
const redness=image=>share(image,bloody,[.33,.3,.34,.36])*100

export async function people(stage){
  const {hands}=stage,{spot,most}=await stage.ask(crowdSpot),red=[]
  const shoot=async label=>red.push(redness((await stage.shoot(label)).image))
  let first=null
  await hands.jumpTo(...spot)
  await stage.wait(1.2)
  stage.note(most+' people around')
  // The blades first, while nobody runs from the player yet.
  const slots=(await stage.ask(()=>__tour.run().arena.cooldowns.length))>8?[6,8,9,5]:[6,8,5]
  for(const slot of slots){
    let hit=await attack(stage,slot)
    if(hit.why){
      // They got away. Go where the others are.
      await hands.jumpTo(...(await stage.ask(crowdSpot)).spot)
      hit=await attack(stage,slot)
    }
    if(!stage.check(!hit.why,'killed with the '+tools[slot],hit.why)||first)continue
    const {time,eye}=await stage.state()
    first={...hit,time,eye}
    await stage.shoot('hit')
    await lying(stage,first,shoot)
  }
  stage.must(first,'somebody was hit')
  const body=await staying(stage,first,shoot)
  if(!body)return
  if(body.coat===RED)return stage.note('red clothes, blood not measured')
  // The drops show at once, the pool only once it is larger than the body on it.
  const {count}=await stage.ask(stains,[first.p,body.p]),best=Math.max(...red)
  stage.check(best>.1,count+' stains of blood, up to '+best.toFixed(2)+' % of a picture',red.map(v=>v.toFixed(2)).join(' '))
}
// Stand over the body, and see that it stays where it fell.
async function lying(stage,{id,p},shoot){
  const {hands}=stage
  await stage.wait(2.2)
  const [body]=await stage.ask(bodies,[id]),slot=(await stage.state()).weapon+1
  if(!stage.check(body,'the body lies there'))return
  // With a grey tool in hand: the head of the axe is red.
  await hands.equip(1)
  const {eye}=await stage.state()
  if(stage.distance(eye,body.p)>3.4)await hands.walkTo(body.p,{near:2.4,seconds:5})
  await hands.aim([body.p[0],body.p[1]+.12,body.p[2]],150)
  await stage.wait(.5)
  await shoot('body')
  await stage.wait(5)
  const [later]=await stage.ask(bodies,[id])
  stage.check(later&&!later.airborne&&stage.distance(later.p,body.p)<1,'still there 7 s later',later?'moved '+stage.distance(later.p,body.p)+' m':'gone')
  // Whoever is thrown, or staggers on, leaves some of the blood behind.
  const {most}=await stage.ask(stains,[p,body.p])
  if(most){
    await hands.walkTo(most,{near:2,seconds:3})
    await hands.aim(most,150)
    await stage.wait(.4)
    await shoot('blood')
  }
  await hands.equip(slot)
}
// Bodies used to vanish after twelve seconds. Far from the player they may.
async function staying(stage,{id,time,eye},shoot){
  const {hands}=stage
  await stage.until(s=>s.time>time+LASTING,LASTING,'')
  const [body]=await stage.ask(bodies,[id])
  if(stage.distance((await stage.state()).eye,eye)>40){
    stage.note('too far away to see whether the first body stayed')
    return body
  }
  if(!stage.check(body,'the first body is still there after '+LASTING+' s','gone'))return null
  await hands.equip(1)
  await hands.walkTo(body.p,{near:3,seconds:6})
  await hands.aim([body.p[0],body.p[1]+.12,body.p[2]],150)
  await shoot('later')
  return body
}

// --- shotgun ------------------------------------------------------------------
// The nearest wall at the height of the eye.
const wall=()=>{
  const {arena,player}=__tour.run(),{eye}=player
  let best=null
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,dir=eye.clone().set(Math.sin(a),.06,Math.cos(a)).normalize()
    const hit=arena.physics.ray(eye,dir,40,null,true)
    if(hit?.obj?.kind==='tower'&&(!best||hit.dist<best.d))best={d:hit.dist,p:[hit.p.x,hit.p.y,hit.p.z],n:[hit.normal.x,hit.normal.y,hit.normal.z]}
  }
  return best
}
// The nearest sound car, one that stands before any that drives. Pellets need a
// steady hand, and whoever drives on is gone before the sight is on it.
const car=reach=>{
  const {arena,player}=__tour.run(),{eye}=player
  let best=null
  for(const c of arena.cars){
    const d=c.p.distanceTo(eye),v=Math.abs(Number(c.velocity)||0),worth=d+(v>1?100:0)
    if(c.wrecked||d>reach||best&&worth>best.worth||!__tour.clear([eye.x,eye.y,eye.z],[c.p.x,c.p.y,c.p.z],3))continue
    best={...__tour.thing(c),d,worth,index:arena.cars.indexOf(c),v}
  }
  return best
}
// Where it will be once the shot is out.
const carSoon=i=>{
  const c=__tour.run().arena.cars[i],[x,z]=c?__tour.forward(c):[],lead=(Number(c?.velocity)||0)*.12
  return c?[c.p.x+x*lead,c.p.y+.2,c.p.z+z*lead]:null
}
// The nearest empty case on the ground.
const shellCase=()=>{
  const {arena,player:{eye}}=__tour.run(),{p}=(arena.shotgun?.shells?.list??[]).filter(s=>s.resting&&arena.time-s.bornAt<20)
    .sort((a,b)=>a.p.distanceTo(eye)-b.p.distanceTo(eye))[0]??{}
  return p?[p.x,p.y,p.z]:null
}
export async function shotgun(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>__tour.run().arena.cooldowns.length>8),'no ninth tool')
  await hands.jumpTo(3,40)
  await stage.wait(1.4)
  await hands.equip(9)
  stage.check(/shotgun/i.test((await hands.hud()).tool),'the display names it')
  // A wall, from six metres.
  let at=await stage.ask(wall)
  stage.must(at,'a wall in sight')
  await hands.walkTo([at.p[0]+at.n[0]*6,0,at.p[2]+at.n[2]*6],{near:1.2,seconds:7})
  at=await stage.ask(wall)
  await hands.aim(at.p)
  const before=await stage.state()
  await hands.fire(60)
  await stage.wait(.12)
  await stage.shoot('wall')
  await stage.wait(.9)
  await hands.fire(60)
  await stage.wait(1)
  const heard=await stage.events(before.time,'shotgun','pump','shellDrop'),count=kind=>heard.filter(e=>e.kind===kind).length
  stage.check(count('shotgun')===2,'two shots',count('shotgun'))
  stage.check(count('pump')>=2,'pumped after each',count('pump'))
  stage.check((await stage.state()).score>before.score,'the wall took damage at '+at.d.toFixed(0)+' m')
  await stage.shoot('hole')
  // Cases lie on the ground.
  await stage.wait(.7)
  stage.check((await stage.events(before.time,'shellDrop')).length,'cases dropped')
  const {yaw}=await stage.state()
  if(!await hands.follow(shellCase,null,150))await hands.face(yaw-.5,-1.1,150)
  await stage.shoot('cases')
  // Holding the trigger fires as fast as the pump allows.
  await hands.face(yaw,.1,150)
  const held=await stage.state()
  await hands.fire(0,()=>stage.wait(2.7))
  const rate=(await stage.events(held.time,'shotgun')).length
  stage.check(rate>=3&&rate<=5,rate+' shots in 2.7 s')
  // A car, from as close as it gets.
  const found=await stage.until(c=>c&&c.v<=1,12,'',car,24)??await stage.ask(car,30)
  if(!stage.check(found,'a car near by'))return
  const damage=()=>stage.ask(i=>__tour.run().arena.cars[i]?.damage??1,found.index)
  const was=await damage()
  for(let i=0;i<4;i++){
    await hands.follow(carSoon,found.index)
    await hands.fire(60)
    await stage.wait(.9)
    if(!i)await stage.shoot('car')
  }
  const now=await damage()
  stage.check(now>was+.02,'the car took '+((now-was)*100).toFixed(0)+' % damage from '+found.d.toFixed(0)+' m')
}
