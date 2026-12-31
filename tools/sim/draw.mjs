// CPU cost of preparing a frame, with no browser and no graphics.
//   node --max-old-space-size=768 tools/sim/draw.mjs [route,route] [--against=dir] [--frames=N] [--areas] [--json]
// Routes: start street avenue tower (still camera), walk turn fly (moving
// camera), collapse (a tower coming down, one simulation tick per frame).
// With --areas the districts on the shores are there too, and more routes:
// plaza high docks oldtown over (still), shoreturn (on the spot) and cross
// (from the island over the water into a district).
// --against prepares every frame a second time with the scene code of another
// checkout (a folder that holds src/game). Both see the same city in the
// same process, so the ratio holds on a busy machine.
import {performance} from 'node:perf_hooks'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

const args=process.argv.slice(2)
const option=(name,fallback)=>args.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]??fallback
const names=args.filter(a=>!a.startsWith('--')).join(',').split(',').filter(Boolean)
const json=args.includes('--json'),areas=args.includes('--areas'),quality=option('quality','high')
const frames=Number(option('frames',360))
const load=(dir,...files)=>Promise.all(files.map(file=>import(new URL('src/game/'+file,pathToFileURL(resolve(dir)+'/')))))
const here=fileURLToPath(new URL('../..',import.meta.url))
const [{Arena},{Physics},{Player},{Crowd},{Effects},{Response},{updateCar},{closeSun},{vec,seeded}]=
  await load(here,'arena.js','physics.js','player.js','crowd.js','effects.js','response.js','traffic.js','shadow-projection.js','common.js')
const {Matrix4,OrthographicCamera}=await import('three')
const candidates=[]
for(const dir of [here,option('against')].filter(Boolean)){
  const [{SceneBatches},{nearCasters},{Crowd}]=await load(dir,'render-scene.js','shadow-projection.js','crowd.js')
  candidates.push({name:dir===here?'scene':'against',SceneBatches,nearCasters,Crowd})
}

const dt=1/60
await Physics.ready()
function city(){
  Math.random=seeded(10987)
  const player=new Player(),fx=new Effects()
  const arena=new Arena('free',(kind,p,s,dir,obj)=>{
    if(kind==='excavate')fx.craters=arena.craters
    if(kind==='slabLand')return
    fx.emit(kind,p,s,player.eye,dir,obj)
    arena.crowd?.event(kind,p,s,dir,obj)
    arena.response?.event(kind,p,s)
  },false,{areas})
  arena.fx=fx
  arena.detail=2
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  return {arena,player,fx}
}
function aim(player,eye,target){
  player.eye.set(...eye)
  const d=vec(...target).sub(player.eye).normalize()
  player.yaw=Math.atan2(-d.x,-d.z)
  player.pitch=Math.asin(d.y)
  player.orient()
}
function tick({arena,player,fx},fire=false,weapon=0){
  arena.step(dt,{origin:player.eye,dir:player.dir,weapon,fire})
  arena.crowd.step(dt,player.eye,player)
  fx.step(dt,arena)
}
const between=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const still=(eye,target,fov)=>()=>({eye,target,fov})
// Position of the camera at t in 0..1. Speeds hold for 360 frames at 60 Hz.
const routes={
  start:{at:still([3,66,96],[25.5,43.2,31.4],72)},
  street:{at:still([4.5,1.86,82],[-.8,3.8,40],60)},
  avenue:{at:still([-3.2,2.4,105],[3,4,43],58)},
  tower:{at:still([3,66,96],[25.5,43,31.4],72),collapsed:true},
  // Seven metres a second along the avenue, looking down the street.
  walk:{at:t=>{const eye=between([4.5,1.86,104],[4.5,1.86,62],t);return {eye,target:[eye[0]-2,3.8,eye[2]-40],fov:63}}},
  // Two full turns on the spot at a crossing.
  turn:{at:t=>({eye:[2,1.86,2],target:[2+40*Math.sin(t*12.57),6,2-40*Math.cos(t*12.57)],fov:63})},
  // Fifty metres a second over the roofs with a slow bank.
  fly:{at:t=>{const eye=between([-120,64,210],[70,72,-70],t);return {eye,target:[eye[0]+60*Math.sin(.6+t*2),42,eye[2]-60*Math.cos(.6+t*2)],fov:72}}},
  collapse:{at:still([3,66,96],[25.5,38,31.4],72),live:true,frames:600},
  ...areas&&{
    plaza:{at:still([28,2,112],[28,6,40],72)},
    high:{at:still([0,190,260],[0,20,-60],72)},
    docks:{at:still([-672,3,0],[-560,6,20],72)},
    oldtown:{at:still([616,3,30],[680,6,-60],72)},
    over:{at:still([-634,170,520],[-634,0,0],72)},
    shoreturn:{at:t=>({eye:[-672,3,0],target:[-672+40*Math.sin(t*12.57),6,-40*Math.cos(t*12.57)],fov:72})},
    // Ninety metres a second.
    cross:{at:t=>{const eye=between([-150,45,40],[-700,45,-20],t);return {eye,target:[eye[0]-60,40,eye[2]-8],fov:72}}}
  }
}
const sun=vec(.817,.376,-.571).normalize(),light=new OrthographicCamera(-261,261,223,-223,1,860)
light.position.copy(sun).multiplyScalar(400)
light.lookAt(0,39,0)
light.updateMatrixWorld()
const farSun=new Matrix4().multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse),nearSun=new Matrix4()
const forward=vec()

// What a renderer has to send for one frame, then mark the lists clean.
function submit(scene){
  const sent={bytes:0,calls:0,instances:0}
  const send=batch=>{
    for(const list of batch.shapes.values())if(list.count){
      sent.calls++
      sent.instances+=list.count
      if(!list.dirty)continue
      const part=list.dirtyFrom>=0
      sent.bytes+=64*(part?Math.max(0,Math.min(list.count,list.dirtyTo)-list.dirtyFrom):list.count)
      list.dirty=false
      if(part)list.dirtyFrom=list.dirtyTo=-1
    }
  }
  const {world,terrain,moving,rooms,mounted,ground,shadowCity,shadowPiles,shadowObjects,nearCity}=scene
  for(const batch of [world,terrain,moving,rooms,ground.shade,ground.spill])send(batch)
  const {calls,instances}=sent
  for(const batch of [mounted,shadowCity,shadowPiles,shadowObjects,nearCity])send(batch)
  return {bytes:sent.bytes,calls,instances}
}
const at=(list,p)=>list[Math.min(list.length-1,Math.floor(p*list.length))]
// `low` is the tenth percentile, the value least disturbed by other programs.
const stats=list=>{
  const sorted=Float64Array.from(list).sort(),mean=list.reduce((a,b)=>a+b,0)/list.length
  return {low:+at(sorted,.1).toFixed(3),median:+at(sorted,.5).toFixed(3),p95:+at(sorted,.95).toFixed(3),mean:+mean.toFixed(3)}
}
const timed=work=>{const start=performance.now();work();return performance.now()-start}
// Prepare one frame with one version of the scene code.
function prepare(c,arena,cam,view,cast){
  const spent=timed(()=>{
    c.scene.update(arena,cam,quality,cast,view)
    if(!cast)return
    forward.set(0,0,-1).applyQuaternion(view.q)
    closeSun(nearSun,farSun,view.eye,forward,38,2048)
    c.nearCasters(c.scene.nearCity,c.scene.shadowCity,nearSun)
  })
  return {spent,...submit(c.scene)}
}
function run(name,route,world){
  const {arena}=world,camera=new Player()
  const cam={position:camera.eye,quaternion:camera.q,fov:63,aspect:16/9}
  const cars=[],runs=candidates.map(c=>({...c,scene:new c.SceneBatches(),plain:[],cast:[],crowd:[],sent:[],last:null,
    // A second crowd cannot live in a running simulation.
    people:c.name==='scene'?arena.crowd:route.live?null:new c.Crowd(arena)}))
  for(const c of runs)c.scene.setup(arena)
  const count=route.frames??frames,warm=route.live?0:120
  for(let i=-warm;i<count;i++){
    const {eye,target,fov}=route.at(Math.max(0,i)/count)
    if(route.live)tick(world,i>=10&&i<46)
    // The city stands still, but its clock runs so that people keep moving.
    else{arena.time+=dt;for(const c of runs)c.people.time+=dt}
    aim(camera,eye,target)
    const view=camera.view({fov,quality})
    view.aspect=cam.aspect
    cam.position=view.eye;cam.quaternion=view.q;cam.fov=fov
    const traffic=timed(()=>{for(const car of arena.cars)updateCar(car,view.eye,0)})
    // The sun maps are redrawn in every other frame at 60 Hz.
    const cast=i%2===0
    const order=i%4<2?runs:[...runs].reverse()
    for(const c of order){
      const people=c.people?timed(()=>c.people.build(view)):0
      if(i>=0)c.crowd.push(people)
    }
    for(const c of order){
      c.last=prepare(c,arena,cam,view,cast)
      if(i<0)continue
      ;(cast?c.cast:c.plain).push(c.last.spent)
      c.sent.push(c.last.bytes/1024)
    }
    if(i>=0)cars.push(traffic)
  }
  const result={route:name,cars:stats(cars)}
  for(const c of runs)result[c.name]={plain:stats(c.plain),cast:stats(c.cast),crowd:stats(c.crowd),uploadKB:stats(c.sent),
    calls:c.last.calls,instances:c.last.instances}
  if(!json)print(result)
  return result
}
const show=({low,median,p95},digits=3)=>[low,median,p95].map(v=>v.toFixed(digits)).join('/')
function print({route,cars,scene,against}){
  const ratio=(get)=>against?'  '+(get(against)/get(scene)).toFixed(1)+'x':''
  console.log(route.padEnd(9)+'cars '+show(cars)+'  scene'+ratio(c=>c.plain.low+c.cast.low)+'  crowd'+(against?.crowd.low?ratio(c=>c.crowd.mean):''))
  for(const [label,c] of [['now',scene],['against',against]])if(c)console.log('  '+label.padEnd(8)+'scene '+show(c.plain)+
    '  with shadows '+show(c.cast)+'  crowd '+show(c.crowd)+' mean '+c.crowd.mean+'  upload KB '+show(c.uploadKB,0)+'  calls '+c.calls+'  instances '+c.instances)
}
const report=[],wanted=names.length?names:Object.keys(routes)
if(!json)console.log('Milliseconds as 10th percentile/median/95th percentile')
const fresh=city()
aim(fresh.player,[3,66,96],[25.5,37.5,31.4])
for(let i=0;i<16;i++)tick(fresh)
for(const name of wanted)if(!routes[name].live&&!routes[name].collapsed)report.push(run(name,routes[name],fresh))
for(const name of wanted)if(routes[name].live||routes[name].collapsed){
  const world=city(),route=routes[name]
  aim(world.player,[3,66,96],[25.5,37.5,31.4])
  for(let i=0;i<16;i++)tick(world)
  // The settled view is measured once the span has broken up in the street.
  if(route.collapsed)for(let i=0;i<270;i++)tick(world,i<36)
  report.push(run(name,route,world))
  world.arena.dispose()
}
if(json)console.log(JSON.stringify(report))
