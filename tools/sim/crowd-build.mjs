// CPU cost of drawing the crowd with 1,040 pedestrians and the residents.
//   node --max-old-space-size=512 tools/sim/crowd-build.mjs [--root=dir]
// --root points at another checkout, for a comparison run back to back.
import {performance} from 'node:perf_hooks'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const args=Object.fromEntries(process.argv.slice(2).map(a=>{const [k,v]=a.replace(/^--/,'').split('=');return [k,v??true]}))
const root=resolve(args.root||'.')
const load=file=>import(pathToFileURL(resolve(root,'src/game',file)).href)
const {Arena}=await load('arena.js'),{Physics}=await load('physics.js'),{Player}=await load('player.js')
const {Crowd}=await load('crowd.js'),{Batch,geometry}=await load('geometry.js'),{seeded,vec}=await load('common.js')
const {displayWalk}=await load('crowd-motion.js')

await Physics.ready()
Math.random=seeded(10987)
const player=new Player(),arena=new Arena('free',()=>{})
arena.detail=2
const crowd=arena.crowd=new Crowd(arena),people=crowd.people.slice(0,1040)
player.eye.set(4.5,1.86,82)
for(let i=0;i<90;i++)crowd.step(1/60,player.eye,player)
const vertices=Object.fromEntries(Object.entries(geometry()).map(([k,v])=>[k,v.length/24]))

function camera(eye,target,fov){
  player.eye.set(...eye)
  const d=vec(...target).sub(player.eye).normalize()
  player.yaw=Math.atan2(-d.x,-d.z);player.pitch=Math.asin(d.y);player.orient()
  return Object.assign(player.view({quality:'high',fov}),{aspect:16/9,alpha:.5})
}
// Other programs only ever add time, so a quiet sample is the fair one.
const quiet=list=>list.sort((a,b)=>a-b)[list.length/10|0]
function measure(work,repeat=240){
  const times=[]
  for(let i=0;i<repeat;i++){const t=performance.now();work(i);times.push(performance.now()-t)}
  return quiet(times.slice(repeat/4|0))
}
const count=parts=>({parts:parts.length,triangles:parts.reduce((n,p)=>n+vertices[p.shape],0),shapes:new Set(parts.map(p=>p.shape)).size})
console.log(root)
// The whole build in the city, with the residents behind the glass.
const batch=new Batch()
for(const [name,eye,target,fov] of [['start',[3,66,96],[25.5,43.2,31.4],72],['street',[4.5,1.86,82],[-.8,3.8,40],60],
  ['canyon',[0,1.8,20],[1,22,-60],74],['market',[97.1,4.2,-507],[83,3.51,-519],56]]){
  const view=camera(eye,target,fov)
  const total=measure(()=>crowd.build(view))
  const indoor=measure(()=>{
    // Repeat only the residents, using the camera axes of the last build.
    const f=vec(0,0,-1).applyQuaternion(view.q),r=vec(1,0,0).applyQuaternion(view.q),u=vec(0,1,0).applyQuaternion(view.q)
    const v=Math.tan(fov*Math.PI/360)
    crowd.occupants.build(view,2,crowd.time,f,r,u,v*16/9,v)
  })
  crowd.build(view)
  const pack=measure(()=>{batch.reset();batch.parts(crowd.parts)})
  console.log(name.padEnd(8),'build',total.toFixed(3),'ms  street',(total-indoor).toFixed(3),'residents',indoor.toFixed(3),
    ' pack',pack.toFixed(3),JSON.stringify({street:count(crowd.parts),indoor:count(crowd.occupants.rig.parts),rooms:crowd.occupants.visible.length}))
}
// Every one of the 1,040 people posed and drawn at one level of detail.
const view={alpha:.5}
for(let lod=0;lod<3;lod++){
  const draw=()=>{
    crowd.rig.begin()
    for(const a of people)crowd.rig.draw(a,lod,displayWalk(a,view,1/60,lod,null))
  }
  const ms=measure(draw,120)
  console.log('1040 people at detail',lod,ms.toFixed(3),'ms ',(ms/people.length*1000).toFixed(2),'us each',
    JSON.stringify(Object.fromEntries(Object.entries(count(crowd.rig.parts)).map(([k,v])=>[k,k==='shapes'?v:+(v/people.length).toFixed(1)]))))
}
arena.dispose?.()
