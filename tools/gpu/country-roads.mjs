// Traffic in the new districts and on the roads between them: first everybody who is
// new on the road, drawn up on the open stage of the showroom, then one place in each
// district a few seconds after the player has come there. See run.mjs.
const stage=[224,0,40]
// Kind, number, paint, and where it stands: metres to the right and back.
const ROW=[['bus',900,0x1f6c78,-9,0],['tipper',900,0xd69a1e,-4.6,1],['logger',901,0x35593c,-.4,0],['straw',902,0x7d2f26,3.8,1],
  ['tractor',903,0x2f6f36,7.4,-1.5],['camper',904,0xf0ede4,10.6,-1.5]]
const draw=`(async()=>{
  const {arena}=run,{streetCar,updateCar}=await import('/src/game/traffic.js')
  const here=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})<75
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||!here(o))
  arena.cars=arena.cars.filter(o=>!here(o))
  for(const [kind,serial,paint,x,z] of ${JSON.stringify(ROW)}){
    const car=streetCar(serial,0,()=>.5,kind)
    car.p.set(${stage[0]}+x,car.s.y*.5+.035,${stage[2]}+z)
    car.paint=paint
    for(const a of car.full)if(/^(truck(Cab|Bumper|Spoiler)|busBody|tractorBody|tipperTub)$/.test(a.shape))a.color=paint
    car.q=run.camera.q.clone().identity()
    arena.objects.push(car)
    arena.cars.push(car)
  }
  return ${ROW.length}
})()`
const from=(name,x,y,z,at=[0,1.5,0],fov=55)=>({shot:name,eye:[stage[0]+x,y,stage[2]+z],target:[stage[0]+at[0],at[1],stage[2]+at[2]],fov})
const still=(name,eye,target,fov=63,ticks=90)=>[{aim:[eye,target]},{tick:ticks},{shot:name,eye,target,fov}]
// A tractor on the main street of Goldfield, and everybody who has to stay behind it.
const QUEUE=[['tractor',722,4.4,0x2f6f36],['straw',737,4.4,0x7d2f26],['suv',749,4.4,0x8d969b],['camper',758,4.4,0xf0ede4],['tipper',772,4.4,0xd69a1e],['car',786,4.4,0x28425e]]
const column=`(async()=>{
  const {arena}=run,{carOf}=await import('/src/game/traffic.js'),{join}=await import('/src/game/newcomers.js')
  const {streetAt}=await import('/src/game/street-net.js'),{laneCentre}=await import('/src/game/road-course.js')
  const way={axis:1,sign:-1,street:streetAt(1,-18)}
  for(const c of [...arena.cars])if(c.speed&&Math.abs(c.p.z+1008)<8&&c.p.x>680&&c.p.x<830)arena.remove(c)
  const queue=${JSON.stringify(QUEUE)}
  queue.forEach(([kind,x,speed,paint],n)=>{
    const plan={...way,kind,paint,serial:9300+n,speed,x,z:0}
    plan.z=laneCentre(plan)
    join(arena,carOf(plan,arena.trafficGrid))
  })
})()`
export const countryRoads=Object.assign([
  {tick:1},{eval:draw},
  from('new-front',3,3.4,-17,[0,1.3,0]),from('new-rear',-3,3.6,18,[0,1.3,0]),
  from('bus-front',-12.5,1.8,-10.5,[-9,1.6,-1],50),from('farm-rear',11,1.8,8,[6.4,1.3,0],50),
  ...still('meridian',[1169.5,2.2,112],[1181,2,-60]),
  ...still('terminal',[700,2.4,608.5],[560,1.5,621]),
  ...still('ring',[1000.5,2.4,1010],[1012,1.5,880]),
  ...still('causeway',[884,7,-180],[960,0,-160]),
  ...still('pinewood',[-776.5,2.2,-1010],[-789,1.5,-1120]),
  ...still('highmoor',[161,2.2,-1385],[173,1.5,-1500]),
  ...still('goldfield',[690,2.2,-1001],[810,1.5,-1014]),
  ...still('farmroad',[790,2.4,-900],[776,1.5,-760]),
  ...still('quarry',[833,2.4,-1215],[845,1.5,-1350]),
  {aim:[[701,1.9,-1003],[740,1.7,-1011]]},{tick:60},{eval:column},...still('queue',[701,1.9,-1003],[740,1.7,-1011],56,70)
],{areas:true})
