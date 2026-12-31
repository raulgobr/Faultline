// The lorries with each of their loads, the fuel tanker and a wreck, alone on
// the open stage of the showroom: node tools/gpu/run.mjs lorries --only=box-front5
const stage=[224,0,40]
// A tractor without its trailer load, as they stand at the docks.
const parked=[-484,0,14.6]
// Kind, number and paint. The number of a lorry decides what it carries.
const TRUCKS={box:['lorry',900,0x31566d],parcels:['lorry',901,0xa67a2e],timber:['lorry',902,0x45604a],tank:['tanker',903,0xc7482d]}
const put=([kind,serial,paint],wreck=false)=>`(async()=>{
  const {arena}=run,{streetCar,updateCar}=await import('/src/game/traffic.js')
  const here=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})<75
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||!here(o))
  arena.cars=arena.cars.filter(o=>!here(o))
  const car=streetCar(${serial},0,()=>.5,'${kind}')
  car.p.set(${stage[0]},car.s.y*.5+.035,${stage[2]})
  car.paint=${paint}
  for(const a of car.full)if(/^truck(Cab|Bumper|Spoiler)$/.test(a.shape))a.color=${paint}
  car.q=run.camera.q.clone().identity()
  arena.objects.push(car)
  arena.cars.push(car)
  if(${wreck}){
    arena.physics.attach(car)
    Object.assign(car,{active:true})
    arena.emit=()=>{}
    arena.wreck(car)
    delete arena.emit
    updateCar(car,car.p,1/60)
  }
  return [car.kind,car.parts.length,car.full.length]
})()`
const from=(name,x,y,z,at=[0,1.5,0],fov=50,o=stage)=>({shot:name,eye:[o[0]+x,y,o[2]+z],target:[o[0]+at[0],at[1],o[2]+at[2]],fov})
const views=name=>[
  from(name+'-front5',-3.1,1.65,-6.8,[0,1.2,-1]),
  from(name+'-rear5',-3.6,1.65,7.6,[0,1.3,1]),
  from(name+'-side5',-7.4,1.6,0),
  from(name+'-corner',4.6,2,8.6,[0,1.6,1]),
  from(name+'-front12',-6.4,1.7,-12.6,[0,1.6,0],38)
]
export const lorries=[{tick:1},...Object.entries(TRUCKS).flatMap(([name,truck])=>[{eval:put(truck)},...views(name)]),
  {eval:put(TRUCKS.box,true)},from('wreck-front5',-4.1,1.9,-7.4,[0,1.2,0]),
  from('docks-front5',-3.3,1.9,-5.9,[0,1.5,-.6],50,parked),from('docks-side5',-6.4,1.9,1,[0,1.5,.4],50,parked)]
