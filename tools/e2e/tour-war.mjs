// The army: trucks with riflemen at five stars, landing craft once the bridges
// are gone, and what it takes to destroy a tank, a boat and a landing craft.
const flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
const LAND=['patrol','engine','apc','tank','truck','ambulance']
const RISE=30             // metres above a roof that show the street behind its edge
const places=ps=>ps.map(p=>p.map(Math.round).join(' ')).join(' | ')

// --- five stars ------------------------------------------------------------------
const soldiers=()=>{
  const {arena,player:{eye}}=__tour.run()
  return arena.crowd.people.filter(a=>!a.dead&&a.role==='truck').map(a=>({...__tour.person(a),d:a.p.distanceTo(eye),
    seen:__tour.clear([eye.x,eye.y,eye.z],[a.p.x,a.p.y+1.2,a.p.z],.4)})).sort((a,b)=>(b.seen-a.seen)*200+a.d-b.d)
}
const trucks=()=>[...__tour.run().arena.response.units,...__tour.run().arena.response.parked].filter(u=>u.kind==='truck').map(__tour.unit)
// Where a truck stands, or where somebody got off one that was held up in a queue.
const landed=()=>{
  const {arena:{crowd,response:{units,parked}}}=__tour.run()
  return [...units,...parked].filter(u=>u.kind==='truck'&&u.stopped).concat(crowd.people.filter(a=>!a.dead&&a.role==='truck'))
    .map(({p})=>[p.x,p.y,p.z])
}
export async function army(stage){
  const {hands}=stage
  // Close to where the road from the western bridge comes in.
  await hands.jumpTo(-140,57)
  await stage.stars(5)
  const {time,armor}=await stage.state()
  const truck=await stage.until(list=>list.length,30,'',trucks)
  stage.must(truck,'an army truck came')
  const [p]=await stage.until(list=>list.length,50,'',landed)??[]
  // Go and meet them, no closer than a street's width.
  if(p&&flat((await stage.state()).eye,p)>70)await hands.jumpTo(p[0]+24,p[2]+4)
  const out=await stage.until(list=>list.length>=6,22,'',soldiers)
  stage.check(out,'soldiers got out of it',(await stage.ask(soldiers)).length+' came')
  const fought=await stage.until(list=>list.length>=6,16,'',time=>__tour.since(time,'rifle'),time)
  await hands.follow(()=>{
    const {arena,player:{eye}}=__tour.run(),list=arena.crowd.people.filter(a=>!a.dead&&a.role==='truck')
      .sort((a,b)=>a.p.distanceTo(eye)-b.p.distanceTo(eye))
    const a=list.find(a=>__tour.clear([eye.x,eye.y,eye.z],[a.p.x,a.p.y+1.2,a.p.z],.4))??list[0]
    return a?[a.p.x,a.p.y+1.2,a.p.z]:null
  },null,200)
  await stage.shoot('soldiers')
  stage.check(fought,'they fire their rifles',(await stage.events(time,'rifle')).length+' shots')
  const [first]=await stage.ask(soldiers)
  if(first)stage.note(first.d<60?'nearest '+Math.round(first.d)+' m away':'')
  await stage.wait(5)
  await stage.shoot('fight')
  const end=await stage.state(),kinds=await stage.ask(()=>__tour.run().arena.response.units.map(u=>u.kind).sort().join(' '))
  stage.note('on duty: '+kinds)
  stage.check(end.armor>armor*.25,'the player holds out, armour '+Math.round(100*end.armor/armor)+' %')
}

// --- bridges ----------------------------------------------------------------------------
const roads=()=>__tour.run().arena.bridges.map(b=>({k:b.k,open:!!b.roadOpen}))
// A standing piece of the deck near its middle that can be hit from here.
const deck=k=>{
  const {arena,player:{eye}}=__tour.run(),b=arena.bridges.find(b=>b.k===k)
  const units=b.units.filter(u=>u.role==='deck'&&u.standing).map(u=>({p:[u.p.x,u.p.y+(u.s?.y??1)*.5,u.p.z],d:u.p.distanceTo(eye)}))
    .sort((a,b)=>a.d-b.d)
  return units.find(u=>u.d>24&&__tour.clear([eye.x,eye.y,eye.z],u.p,2.5))??units[0]??null
}
export async function breakBridge(stage,k){
  const {hands}=stage,open=async()=>(await stage.ask(roads)).find(b=>b.k===k)?.open
  await hands.jumpToBridge(k)
  await hands.equip(4)
  for(let round=0;round<4&&await open();round++){
    const target=await stage.ask(deck,k)
    if(!target)break
    await hands.aim(target.p,round?0:120)
    // A meteor needs its time to come down and to cool off again.
    await stage.until(()=>true,8,'',()=>__tour.run().arena.cooldowns[3]<=0)
    await hands.fire(70)
    await stage.until(o=>!o,3.2,'',k=>__tour.run().arena.bridges.find(b=>b.k===k).roadOpen?0:{},k).catch(()=>{})
  }
  return !await open()
}
const landings=()=>(__tour.run().arena.landings??[]).map(o=>({...__tour.thing(o),kind:'landing',ramp:o.ramp,cargo:o.cargo.length,
  aboard:o.cargo.map(u=>u.kind),slip:o.slip&&[o.slip.x,o.slip.z],afloat:o.afloat}))

export async function bridges(stage){
  const {hands}=stage
  stage.need(await stage.ask(()=>Array.isArray(__tour.run().arena.landings)),'no landing craft')
  // The south bridge joined the other three with version 0.11.
  const spans=(await stage.ask(roads)).filter(b=>b.open).map(b=>b.k)
  let down=0
  for(const k of spans)if(await breakBridge(stage,k))down++
  stage.must(down===spans.length,'all '+down+' bridges are broken',down+' of '+spans.length)
  await hands.jumpTo(0,60)
  const {time}=await stage.state()
  await stage.stars(5)
  const boat=await stage.until(list=>list.length,20,'',landings)
  stage.must(boat,'a landing craft is on its way')
  const {slip,aboard}=boat[0]
  stage.note('with '+aboard.join(' and '))
  // Wait for it on the quay, well to the side of the ramp.
  await hands.jumpTo(...beside(slip),'roof')
  await hands.follow(()=>{const o=__tour.run().arena.landings[0];return o?[o.p.x,o.p.y+2,o.p.z]:null},null,150)
  await stage.shoot('craft')
  const ramp=await stage.until(list=>list.length,24,'',time=>__tour.since(time,'rampDown'),time)
  stage.check(ramp,'its ramp came down on the quay')
  const ashore=await stage.until(u=>u,12,'',()=>{
    const u=__tour.run().arena.response.units.find(u=>!u.aboard&&['patrol','engine','apc','tank','truck'].includes(u.kind)&&!__tour.overWater(u.p.x,u.p.z))
    return u&&__tour.unit(u)
  })
  if(stage.check(ashore,'the vehicle drives ashore')){
    // From above, or the edge of the roof hides it. So many see him by now that a second
    // jump would take longer than flying up there.
    const {eye:[,roof]}=await stage.state()
    await hands.hold(['ShiftLeft','Space'],0,()=>stage.until(s=>s.eye[1]>roof+RISE,6,''))
    await hands.follow(()=>{
      const {arena,player:{eye}}=__tour.run(),u=arena.response.units.filter(u=>!u.aboard&&!['helicopter','fighter'].includes(u.kind))
        .sort((a,b)=>a.p.distanceTo(eye)-b.p.distanceTo(eye))[0]
      return u?[u.p.x,u.p.y,u.p.z]:null
    },null,150)
    await stage.shoot('ashore')
  }
  const firsts=(await stage.ask(()=>__tour.firsts)).filter(u=>u.t>=time&&LAND.includes(u.kind)),wild=firsts.filter(u=>!u.aboard&&!u.water)
  stage.check(!wild.length,firsts.length+' land vehicles, every one first seen on a craft',wild.length+' appeared on land: '+
    wild.map(u=>u.kind).join(' ')+' at '+places(wild.map(u=>u.p)))
  // By now the dust over the first bridge has come down. Nobody hunts him any more, so he
  // may jump at once.
  await stage.stars(0)
  await hands.jumpToBridge(1)
  await hands.aim((await stage.ask(gap,1))??[-350,2,56],150)
  await stage.shoot('broken')
}
// The middle of what is missing from a bridge.
const gap=k=>{
  const down=__tour.run().arena.bridges.find(b=>b.k===k).units.filter(u=>u.role==='deck'&&!u.standing)
  const middle=axis=>down.reduce((sum,u)=>sum+(u.home??u.p)[axis],0)/down.length
  return down.length?[middle('x'),1,middle('z')]:null
}
// A little inland of a slip and off its axis.
const beside=([x,z])=>[Math.max(-222,Math.min(222,x+(Math.abs(x)>Math.abs(z)?-Math.sign(x)*14:22))),
  Math.max(-222,Math.min(222,z+(Math.abs(x)>Math.abs(z)?22:-Math.sign(z)*14)))]

// --- destroyed from outside ----------------------------------------------------------------
// Shoot at something until it is gone. `where` says where it is, in the page,
// and returns null once it is destroyed.
async function wreck(stage,where,arg,slot,seconds=14){
  const {hands}=stage,{time}=await stage.state()
  await hands.equip(slot)
  for(;;){
    const target=await hands.follow(where,arg)
    if(!target)return true
    if((await stage.state()).time>time+seconds)return false
    await hands.fire(slot===5?700:70)
    await stage.wait(slot===5?.1:.45)
  }
}
// The centre tank of the parade ground. Approach from the avenue between the barracks.
const parkedTank=()=>{
  const {arena}=__tour.run(),centre=__tour.eye(-680,0,-252),u=(arena.garage??[]).filter(a=>a.kind==='tank'&&a.obj?.hp>0).map(a=>a.obj)
    .sort((a,b)=>a.p.distanceTo(centre)-b.p.distanceTo(centre))[0]
  if(!u)return null
  for(const reach of [16,12,20,9])for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=u.p.x+Math.cos(a)*reach,z=u.p.z+Math.sin(a)*reach
    if(__tour.clear([x,1.9,z],[u.p.x,u.p.y+.2,u.p.z],4.2))return {order:u.order,p:[u.p.x,u.p.y,u.p.z],spot:[x,z]}
  }
  return {order:u.order,p:[u.p.x,u.p.y,u.p.z],spot:[u.p.x+7,u.p.z+7]}
}
const parkedAt=order=>{
  const u=__tour.run().arena.garage.find(a=>a.obj?.order===order)?.obj
  return u&&u.hp>0?[u.p.x,u.p.y+.3,u.p.z]:null
}
const boatAt=index=>{
  const b=__tour.run().arena.boats[index]
  return b&&b.hp>0&&b.afloat!==false?[b.p.x,b.p.y+1.2,b.p.z]:null
}
// Up to four landing craft are on their way. This one, until it goes down.
export const craftAt=turn=>{
  const o=(__tour.run().arena.landings??[]).find(o=>o.turn===turn)
  return o&&o.hp>0&&o.afloat?[o.p.x+o.v.x*.15,o.p.y+1.4,o.p.z+o.v.z*.15]:null
}
export const nearestCraft=()=>{
  const {arena,player:{eye}}=__tour.run(),o=(arena.landings??[]).filter(o=>o.hp>0&&o.afloat).sort((a,b)=>a.p.distanceTo(eye)-b.p.distanceTo(eye))[0]
  return o?{turn:o.turn,p:[o.p.x,o.p.y,o.p.z]}:null
}
export async function destroy(stage){
  const {hands}=stage,parked=await stage.ask(parkedTank)
  let before,now
  // A parked tank, from the ground.
  if(!parked)stage.note('no parked tank in this build')
  else{
    before=(await stage.state()).counts
    await hands.jumpTo(...parked.spot)
    await hands.aim(parked.p,150)
    const gone=await wreck(stage,parkedAt,parked.order,1,14)
    await stage.shoot('tank')
    now=(await stage.state()).counts
    stage.check(gone&&now.tank>(before.tank??0),'destroyed a tank',gone?'not counted':'still whole')
  }
  // A boat, from above.
  const boat=await stage.ask(()=>{
    const {arena}=__tour.run()
    return arena.boats.map((b,index)=>({index,p:[b.p.x,b.p.y,b.p.z],d:Math.max(0,Math.abs(b.p.x)-225)+Math.max(0,Math.abs(b.p.z)-225)}))
      .sort((a,b)=>a.d-b.d)[0]
  })
  const shore=v=>Math.max(-225,Math.min(225,v))
  await hands.jumpTo(shore(boat.p[0]),shore(boat.p[2]),'air')
  before=(await stage.state()).counts
  const sunk=await wreck(stage,boatAt,boat.index,1,16)
  await stage.shoot('boat')
  now=(await stage.state()).counts
  stage.check(sunk&&now.boat>(before.boat??0),'sank a boat',sunk?'not counted':'still afloat')
  if(!await stage.ask(()=>Array.isArray(__tour.run().arena.landings))){stage.note('no landing craft in this build');return}
  // The bridges chapter breaks them by hand. Here a few explosions do.
  await stage.ask(()=>{
    const {arena}=__tour.run()
    for(const b of arena.bridges)for(let i=0;i<6&&b.roadOpen;i++){
      const decks=b.units.filter(u=>u.role==='deck'&&u.standing),u=decks[(decks.length>>1)+i]
      if(u)arena.blast(u.p.clone().setY(u.p.y+1),21)
    }
  })
  const {time}=await stage.state()
  await stage.stars(4)
  const craft=await stage.until(o=>o,18,'',nearestCraft)
  if(!stage.check(craft,'a landing craft came'))return
  await hands.jumpTo(shore(craft.p[0]),shore(craft.p[2]),'air')
  const cargo=await stage.ask(turn=>__tour.run().arena.landings.find(o=>o.turn===turn)?.cargo.map(u=>u.order)??[],craft.turn)
  before=(await stage.state()).counts
  const down=await wreck(stage,craftAt,craft.turn,1,14)
  await stage.shoot('landing')
  now=(await stage.state()).counts
  stage.check(down&&now.landing>(before.landing??0),'sank a landing craft',down?'not counted':'still afloat')
  // The deck tips first. What stood on it is lost when the water has closed over the craft.
  const lost=await stage.until(({left})=>!left,16,'',orders=>
    ({left:__tour.run().arena.response.units.filter(u=>orders.includes(u.order)&&u.hp>0&&u.aboard).length}),cargo)
  stage.check(lost,'its cargo went down with it')
  stage.note(Math.round((await stage.state()).time-time)+' s for the craft')
}
