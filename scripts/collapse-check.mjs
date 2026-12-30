// Isolate the building solver from responders, crowd events and rendering.
// Each pair uses a fresh copy of the same block and the same aim.
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {seeded} from '../src/game/common.js'

const aims=[
  [-.335,-.28],[-.335,-.35],[-.335,-.43],[-.335,-.64],
  [-1.424,-.48],[-2.625,-.34],[.428,-.62],[1.201,-1],
  [1.434,-.12],[2.039,-.25],[-2.068,-.37],[.908,-.37]
]
const round=x=>Math.round(x*100)/100
const random=Math.random
await Physics.ready()
function run(yaw,pitch,hold){
  Math.random=seeded(10987)
  const player=new Player()
  player.yaw=yaw
  player.pitch=pitch
  player.orient()
  const arena=new Arena()
  const start=new WeakMap()
  const add=arena.addRubble
  let rise=0,up=0,pieces=0
  arena.addRubble=function(obj,...rest){
    if(obj.kind==='section')pieces++
    return add.call(this,obj,...rest)
  }
  try{
    for(let n=1;n<=890;n++){
      arena.step(stepSize,{origin:player.eye,dir:player.dir,weapon:0,fire:n<=hold})
      for(const obj of arena.rubble){
        if(obj.kind!=='section'||!obj.body)continue
        // A piece starts where it is first seen. Before that it may have been
        // set down on the rubble it would otherwise overlap.
        if(!start.has(obj))start.set(obj,obj.p.y)
        rise=Math.max(rise,obj.p.y-start.get(obj))
        up=Math.max(up,obj.body.linvel().y)
      }
    }
    if(!Number.isFinite(rise+up))throw Error('Invalid fragment motion')
    return {yaw,pitch,hold,pieces,rise:round(rise),up:round(up)}
  }finally{
    Math.random=random
    arena.dispose()
  }
}
for(const [yaw,pitch] of aims){
  for(const hold of [36,170])console.log(JSON.stringify(run(yaw,pitch,hold)))
}
