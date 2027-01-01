// Everything the player can drive: a parked tank, an enemy tank, a boat, a car.
import {Wheel,getIn} from './tour-wheel.mjs'
import {quarterAt} from '../../src/game/navigation.js'

const flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
const drivable=()=>'craft' in __tour.run().player
const garage=kind=>(__tour.run().arena.garage??[]).filter(a=>!kind||a.kind===kind)
  .map(a=>({...(a.obj?__tour.thing(a.obj):{}),kind:a.kind,name:a.name,p:[a.p.x,a.p.y,a.p.z]}))
// The nearest building that the gun of this vehicle can see, and a point on it.
const mark=()=>{
  const {arena,player}=__tour.run(),{obj}=player.craft,from=[obj.p.x,obj.p.y+1.6,obj.p.z],list=[]
  for(const b of arena.city.towers){
    const d=Math.hypot(b.x-obj.p.x,b.z-obj.p.z)
    if(!b.rows.length||d<26||d>120)continue
    const to=[b.x,Math.min(b.top*.6,obj.p.y+1.6+(d-20)*.38),b.z],hit=arena.physics.ray(player.eye.clone().set(...from),
      player.eye.clone().set(...to).sub(player.eye.clone().set(...from)).normalize(),d+20,obj,false)
    if(hit?.obj===b)list.push({p:[hit.p.x,hit.p.y,hit.p.z],d,name:b.name??''})
  }
  return list.sort((a,b)=>a.d-b.d)[0]??null
}

async function leave(stage){
  const {hands}=stage,before=await stage.state()
  await hands.press('KeyE')
  const state=await hands.reach(s=>!s.craft,1500,'E did not let the player out')
  await stage.wait(.4)
  const now=await stage.state(),gap=flat(now.eye,before.craft.p)
  stage.check(gap<14,'out beside it at '+gap.toFixed(1)+' m',now.eye.map(Math.round))
  const room=await stage.ask(()=>{
    const {arena,player}=__tour.run(),{eye}=player,down=eye.clone().set(0,-1,0)
    return arena.physics.ray(eye,down,40,null,true)?.dist??99
  })
  stage.check(now.flying||room>1.2,'standing free')
  return state
}
// Put the crosshair on a building and fire the main gun at it.
async function shell(stage){
  const {hands}=stage,target=await stage.ask(mark)
  if(!stage.check(target,'a building in sight of the gun'))return
  const before=await stage.state()
  for(let round=0;round<3;round++){
    // The crosshair is the middle of the picture, and the camera stands behind.
    const eye=await stage.ask(()=>{const e=__tour.run().player.craft.eye;return [e.x,e.y,e.z]})
    await hands.face(...towards(eye,target.p),round?60:250).catch(()=>{})
    await stage.wait(.25)
  }
  await hands.fire(120)
  const shot=await stage.until(list=>list.length,6,'',([t])=>__tour.since(t,'tankShot'),[before.time])
  if(!stage.check(shot,'main gun fired'))return
  await stage.wait(.35)
  await stage.shoot('shot')
  const hit=await stage.until(s=>s.score>before.score,3,'')
  stage.check(hit,'hit a building '+Math.round(target.d)+' m away')
}
const towards=(eye,p)=>{
  const x=p[0]-eye[0],y=p[1]-eye[1],z=p[2]-eye[2]
  return [Math.atan2(-x,-z),Math.atan2(y,Math.hypot(x,z))]
}

export async function tank(stage){
  const {hands}=stage
  stage.need(await stage.ask(drivable),'nothing can be driven yet')
  const parked=await stage.ask(garage,'tank')
  stage.need(parked.length,'no parked tank in arena.garage')
  // The centre tank on the parade ground looks straight down the avenue to the gate.
  const centre=[-680,0,-252],near=parked.sort((a,b)=>flat(a.p,centre)-flat(b.p,centre))[0]
  stage.check(parked.every(({p})=>quarterAt(p[0],p[2])?.id==='fort'),parked.length+' parked tanks at Fort Calder')
  await hands.jumpTo(near.p[0]+6,near.p[2])
  await stage.wait(1.6)
  await stage.shoot('parked')
  const craft=await getIn(stage,([kind,p])=>{
    const best=__tour.run().arena.garage.filter(a=>a.kind===kind&&a.obj).sort((a,b)=>Math.hypot(a.p.x-p[0],a.p.z-p[2])-Math.hypot(b.p.x-p[0],b.p.z-p[2]))[0]
    return best&&__tour.thing(best.obj)
  },['tank',near.p])
  stage.must(craft,'got in with E',near.p.map(Math.round))
  stage.check(craft.kind==='tank','in a '+craft.name,craft.kind)
  const wheel=new Wheel(stage),metres=await wheel.wander(60,{seconds:30})
  stage.check(metres>=60,'drove '+metres+' m at up to '+wheel.fastest.toFixed(0)+' m/s')
  await stage.shoot('driving')
  await stage.until(s=>Math.abs(s.craft?.speed)<.5,4,'The tank did not stop')
  await shell(stage)
  await leave(stage)
}

const enemyTank=()=>{
  const {arena,player}=__tour.run()
  const u=arena.response.units.filter(u=>u.kind==='tank'&&u.hp>0&&!u.aboard)
    .sort((a,b)=>a.p.distanceToSquared(player.eye)-b.p.distanceToSquared(player.eye))[0]
  return u?{...__tour.unit(u),name:u.kind}:null
}
const whereTanks=()=>{
  const {units}=__tour.run().arena.response,at=v=>Math.round(v)
  return units.map(u=>u.kind+(u.kind==='tank'?' at '+at(u.p.x)+' '+at(u.p.z)+', '+at(u.speed??0)+' m/s':'')).join(', ')||'no unit at all'
}
export async function hijack(stage){
  const {hands}=stage
  stage.need(await stage.ask(drivable),'nothing can be driven yet')
  // From the ground, in a wide street, so that tanks come close.
  await hands.jumpTo(0,60)
  await stage.stars(4)
  // On a free road it takes 25 seconds from the tunnel over the bridge to here,
  // behind other cars a good deal longer.
  const came=await stage.until(u=>u&&Math.hypot(u.p[0],u.p[2]-60)<110,60,'',enemyTank)
  stage.must(came,'an enemy tank came',await stage.ask(whereTanks))
  // It rolls on for a while. Nobody climbs onto a tank that is moving.
  const there=await stage.until(u=>u&&Math.abs(u.speed??0)<.4,14,'',enemyTank)??await stage.ask(enemyTank)??came
  await hands.aim(there.p,150)
  await stage.shoot('enemy')
  await hands.jumpTo(there.p[0]-(there.forward[1]*6),there.p[2]+there.forward[0]*6)
  const craft=await getIn(stage,enemyTank)
  stage.must(craft,'took it with E',JSON.stringify(await stage.ask(enemyTank))?.slice(0,160))
  const enemies=await stage.ask(()=>__tour.run().arena.response.units.includes(__tour.run().player.craft.obj))
  stage.check(!enemies,'it no longer fights for them')
  const wheel=new Wheel(stage),metres=await wheel.wander(35,{seconds:14})
  stage.check(metres>=25,'drove '+metres+' m under fire')
  await stage.shoot('mine')
  const {craft:now}=await stage.state()
  stage.note(now?'armour '+Math.round(now.hp)+' of '+Math.round(now.maxHp):'it was lost')
  if(now)await leave(stage)
}

// --- car ------------------------------------------------------------------------------
// The nearest sound car that stands or crawls, with a free line to it.
export const standingCar=()=>{
  const {arena,player:{eye}}=__tour.run()
  let best=null
  for(const c of arena.cars){
    if(c.wrecked||!c.body||c.kind==='tanker'||c.damage>.1||Math.abs(Number(c.velocity)||0)>1.5)continue
    const d=c.p.distanceTo(eye)
    if(d<60&&(!best||d<best.d)&&__tour.clear([eye.x,eye.y,eye.z],[c.p.x,c.p.y+.2,c.p.z],3))best={...__tour.thing(c),d}
  }
  return best
}
// Something solid ahead that does not give way, with a run-up to it.
const wallAhead=()=>{
  const {arena,player}=__tour.run(),{obj}=player.craft,[fx,fz]=__tour.forward(obj),from=player.eye.clone().set(obj.p.x,obj.p.y+.3,obj.p.z)
  let best=null
  for(let i=-12;i<=12;i++){
    const a=Math.atan2(fx,fz)+i*Math.PI/12,dir=player.eye.clone().set(Math.sin(a),0,Math.cos(a))
    const hit=arena.physics.ray(from,dir,60,obj,false)
    if(!hit||hit.dist<12||hit.obj?.kind!=='tower')continue
    const worth=Math.abs(hit.dist-26)+Math.abs(i)*7
    if(!best||worth<best.worth)best={worth,dist:hit.dist,p:[hit.p.x+dir.x*6,hit.p.y,hit.p.z+dir.z*6]}
  }
  return best
}
export async function car(stage){
  const {hands}=stage
  stage.need(await stage.ask(drivable),'nothing can be driven yet')
  await hands.jumpTo(8,57)
  await stage.wait(1.3)
  const craft=await getIn(stage,standingCar)
  stage.need(craft,'Z next to a car did nothing')
  stage.check(craft.kind!=='tank','got into a '+craft.name+' with E')
  await stage.shoot('in')
  const wheel=new Wheel(stage),metres=await wheel.wander(80,{seconds:16,half:1.2})
  stage.check(metres>=60&&wheel.fastest>8,'drove '+metres+' m at up to '+Math.round(wheel.fastest*3.6)+' km/h')
  await stage.shoot('driving')
  const before=await stage.state()
  if(!stage.check(before.craft,'still at the wheel'))return
  // Whoever hurries through this traffic has dents by now. If not, a wall helps.
  const dented=c=>!c||c.hp<craft.hp*.985
  let hit=dented(before.craft)&&{now:before.craft}
  const tries=[]
  for(let round=0;round<4&&!hit;round++){
    const wall=await stage.ask(wallAhead)
    if(!wall){tries.push('no wall');await wheel.wander(20,{seconds:4,half:1.2});continue}
    const how=await wheel.to(wall.p,{near:3,seconds:7,stop:dented})
    const {craft:now}=await stage.state()
    tries.push(Math.round(wall.dist)+' m: '+how)
    if(dented(now))hit={now}
    else await wheel.back()
  }
  if(stage.check(hit,'crashes leave dents',tries.join(', '))){
    await stage.shoot('crash')
    stage.note(hit.now?'car at '+Math.round(100*hit.now.hp/hit.now.maxHp)+' %':'car lost')
  }
  if((await stage.state()).craft)await leave(stage)
}
