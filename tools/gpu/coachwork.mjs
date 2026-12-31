// Close looks at the coachwork of one car, from one to three metres:
//   CAR=suv PAINT=0x873230 node tools/gpu/run.mjs coachwork --only=coach-door,coach-mirror
// CAR is car, cab, suv, hatch or van, PAINT any colour. The last steps knock
// the panels off, hit a corner and lay the car on its roof.
const {CAR='car',PAINT=''}=process.env,stage=[224,0,40]
const put=`(async()=>{
  const {arena}=run,here=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})<75
  run.fleet??=arena.cars.slice()
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||!here(o))
  arena.cars=arena.cars.filter(o=>!here(o))
  const pool=run.fleet.filter(c=>c.kind===${JSON.stringify(CAR)}),car=pool.find(c=>c.occupied&&c.speed)||pool[0]
  const {updateCar,crumple,detachPanels}=await import('/src/game/traffic.js')
  Object.assign(run,{car,updateCar,crumple,detachPanels})
  car.p=vec(${stage[0]},car.s.y*.5+.035,${stage[2]})
  car.q=run.camera.q.clone().identity()
  car.velocity=0
  const old=car.paint,paint=${PAINT||'null'}
  updateCar(car,car.p,1/60)
  if(paint!==null){
    for(const list of [car.full,car.bodyParts,car.roadParts,car.parts])for(const a of list||[])if(a.color===old)a.color=paint
    car.paint=paint
  }
  arena.objects.push(car)
  arena.cars.push(car)
  return [car.kind,car.parts.length]
})()`
const at=(name,eye,target,fov=50)=>({shot:'coach-'+name,eye:[stage[0]+eye[0],eye[1],stage[2]+eye[2]],target:[stage[0]+target[0],target[1],stage[2]+target[2]],fov})
const k=CAR==='van'?1.16:CAR==='hatch'?.89:1,h=CAR==='van'?1.25:CAR==='suv'?1.12:1
export const coachwork=[
  {tick:1},{eval:put},
  at('door',[-2.3,1.25*h,-.6],[-.8,.78*h,.1],58),
  at('mirror',[-1.75,1.25*h,-1.5*k],[-.88,1*h,-.62*k],46),
  at('handle',[-1.6,1.05*h,-.35],[-.88,.8*h,.12],40),
  at('front',[-1.7,1.15*h,-3.3*k],[-.45,.62*h,-1.9*k],50),
  at('rear',[-1.8,1.2*h,3.4*k],[-.5,.7*h,1.95*k],52),
  at('arch',[-1.9,.72,-1.9*k],[-.8,.42,-1.35*k],50),
  at('high',[-2.1,2.5*h,-2.5*k],[-.1,.95*h,-.2],56),
  at('low',[-2.6,.32,-2.6*k],[-.4,.45,-.6*k],50),
  {eval:`(async()=>{const {openDoor}=await import('/src/game/car-door.js'),c=run.car;openDoor(c,-1);run.updateCar(c,c.p,1/60);return c.leaf.length})()`},
  at('open',[-3.1,1.45*h,.9],[-.9,.75*h,-.35*k],52),
  at('leaf',[-2.5,1.3*h,-2.1*k],[-1.05,.8*h,-.5*k],54),
  {eval:`(async()=>{const {closeDoor}=await import('/src/game/car-door.js'),c=run.car;closeDoor(c);run.updateCar(c,c.p,1/60);return c.leaf===null})()`},
  {eval:`(()=>{const c=run.car.p;run.crumple(run.car,c.clone().add(vec(run.car.s.x*-.4,-.1,-run.car.s.z*.5)),vec(0,0,1),.43);run.updateCar(run.car,c,1/60);return 1})()`},
  at('dented',[-2.7,1.5*h,-3.7*k],[0,.62*h,-.9*k],50),
  {eval:`(()=>{const c=run.car;const list=run.detachPanels(c);run.updateCar(c,c.p,1/60);return list?.length??0})()`},
  at('stripped',[-1.9,1.9*h,-3.5*k],[0,.68*h,-1.4*k],50),
  at('strippedrear',[-2.2,1.5*h,3.9*k],[0,.68*h,1.2*k],50),
  {eval:`(()=>{const c=run.car;c.q.set(0,0,1,0);c.p.y=c.s.y*.5+.1;run.updateCar(c,c.p,1/60);return 1})()`},
  at('under',[-2.8,2.1,-3],[0,.95,0],56)
]
