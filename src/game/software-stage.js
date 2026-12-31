import {ID,MAT,vec} from './common.js'
import {SceneBatches} from './render-scene.js'
import {TAG} from './tracks.js'

// What the systems draw themselves (systems.js), for the canvas fallback:
// trains, rides, charges, gates and cracks. They fill the lists of the
// WebGL renderer, so they get such a scene here, and whatever is in it
// afterwards is painted box by box like the rest of the city.
export function drawSystems(renderer,arena,view){
  if(!arena.systems)return
  const stage=renderer.stage??=new SceneBatches()
  stage.camera({position:view.eye,quaternion:view.q,fov:view.fov,aspect:renderer.w/renderer.h})
  stage.moving.reset()
  stage.tracks.begin(false)
  for(const system of arena.systems)system.draw?.(stage,view,false)
  // Above its material a body carries a number for the temporal filter. The wires
  // of a span are one mesh, nearly all of it air: not a thing for a box.
  const paint=(p,s,q,color,mat,param,alpha,name)=>{
    if(!name.startsWith('wires'))renderer.box(p,s,q,color,mat%TAG,Math.floor(param),name)
  }
  renderer.instances(stage.moving,paint)
  renderer.instances(stage.world,paint)
}

// The water of a flood, in square blocks as high as it stands in their middle.
const BLOCK=16,AWAY=9
const at=vec(),size=vec()
export function drawFlood(renderer,{flood},{eye}){
  if(!flood?.active)return
  const x=Math.round(eye.x/BLOCK)*BLOCK,z=Math.round(eye.z/BLOCK)*BLOCK
  for(let i=-AWAY;i<=AWAY;i++)for(let j=-AWAY;j<=AWAY;j++){
    at.set(x+i*BLOCK,0,z+j*BLOCK)
    const level=flood.levelAt(at.x,at.z)
    if(!(level>.05))continue
    at.y=level*.5
    renderer.box(at,size.set(BLOCK,level,BLOCK),ID,0x4d6670,MAT.WATER)
  }
}
