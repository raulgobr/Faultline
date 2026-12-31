// Through the windows of cars and trucks, from two to six metres:
//   CAR=suv node tools/gpu/run.mjs cabin --only=cabin-screen,cabin-side
// CAR is any vehicle of the street or a unit: patrol, ambulance, engine. TURN
// is the lock of the front wheels, HEAD turns the car against the sun.
const {CAR='car',TURN='0',HEAD='0',ID='0'}=process.env,stage=[224,0,40]
const put=`(async()=>{
  const {arena}=run,here=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})<75
  run.fleet??=arena.cars.slice()
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||!here(o))
  arena.cars=arena.cars.filter(o=>!here(o))
  let car
  if(${JSON.stringify(CAR)}.match(/patrol|ambulance|engine/)){
    const {buildUnit}=await import('/src/game/fleet.js')
    car=Object.assign(buildUnit(${JSON.stringify(CAR)}),{military:true,active:true,p:vec(),q:run.camera.q.clone()})
  }else{
    const all=run.fleet.filter(c=>c.kind===${JSON.stringify(CAR)}),busy=all.filter(c=>c.occupied),pool=busy.length?busy:all
    if(!pool.length)throw Error('No ${CAR} is on the road here')
    car=pool[${ID}%pool.length]
    const {updateCar}=await import('/src/game/traffic.js')
    car.p.set(${stage[0]},car.s.y*.5+.035,${stage[2]})
    updateCar(car,car.p,1/60)
    if(car.steering)for(const w of car.steering)w.angle=${TURN}
    arena.cars.push(car)
  }
  car.p.set(${stage[0]},car.s.y*.5+.035,${stage[2]})
  car.q.setFromAxisAngle(vec(0,1,0),${HEAD})
  car.velocity=0
  arena.objects.push(car)
  renderer.enter(arena)
  return [car.kind,car.parts.length]
})()`
const tall={van:1.62,ambulance:1.7,lorry:2.3,tanker:2.3,engine:2.26,suv:1.39}[CAR]??1.22
const nose={van:-.88,ambulance:-1.43,lorry:-3.47,tanker:-3.47,engine:-3.87}[CAR]??0
const at=(name,eye,target,fov=40)=>({shot:'cabin-'+name,eye:[stage[0]+eye[0],tall+eye[1],stage[2]+nose+eye[2]],target:[stage[0]+target[0],tall+target[1],stage[2]+nose+target[2]],fov})
export const cabin=[{tick:1},{eval:put},
  at('screen',[-.7,.35,-3.2],[-.1,-.14,-.2]),at('side',[-2.7,.3,-.7],[0,-.2,.1]),at('near',[-1.75,.22,-.95],[-.3,-.16,-.1],50),
  at('right',[2.4,.45,-1.5],[-.1,-.25,0]),at('rear',[1.6,.7,4.4],[0,-.2,.6]),at('six',[-2.6,.5,-5.4],[0,-.3,0],40)]
