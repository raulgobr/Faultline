// The smallest city, camera, effects and pictures that the renderer accepts.
import {Renderer} from '../../src/render/renderer.js'
import {Batch} from '../../src/game/geometry.js'
import {MAT,part,quat,seeded,vec} from '../../src/game/common.js'
import {makeTower} from '../../src/game/district.js'
import {fakeGL} from './webgl.js'

const picture=(width=4,height=4)=>({data:new Uint8Array(width*height*4),width,height})
export const images=()=>({...Object.fromEntries(['sky','glassMap','smoke','interiors','stores','leaves','asphalt','concrete','brick']
  .map(name=>[name,picture()])),pbr:null,skies:{day:picture(64,32),gold:picture(64,32),rain:null}})

// One tower, one far building for the shore shadow, a piece of road.
export function smallArena(more={}){
  const tower=makeTower(28,-28,5,5,6,0,seeded(3),7)
  tower.shapeCache=new Map()
  return {time:1,revision:0,ruinRevision:0,objects:[],falling:[],ruins:[],bridges:[],craters:null,response:{units:[],shots:[]},
    projectiles:[],wells:[],physics:{ray:()=>null},
    city:{towers:[tower],props:[],fixed:[part(0,0,0,40,.1,40,0x444444,MAT.ROAD),part(900,60,900,40,120,40,0x888888,MAT.FAR)]},...more}
}
export const emptyArena=()=>smallArena({city:{towers:[],props:[],fixed:[]}})
// A pit of one square metre in the middle of the road.
export const pit=(revision=1)=>({revision,patches:new Map([[0,{x:0,z:0,version:revision,vertices:new Float32Array(289*3)
  .map((_,i)=>{const k=i/3|0,x=k%17,z=k/17|0;return i%3===0?x:i%3===2?z:x===8&&z===8?-2:0}),
  mask:new Float32Array(289).fill(0).map((_,i)=>i===8*17+8?1:0),indices:[8*17+8,8*17+9,9*17+8]}]])})

export const smallView=(more={})=>({eye:vec(0,6,20),q:quat(),fov:70,quality:'high',look:'day',...more})
export function boxes(n,mat=0){
  const batch=new Batch()
  for(let i=0;i<n;i++)batch.add('box',vec(i*2,1,-6),vec(1,1,1),undefined,0xffffff,mat)
  return batch
}
// Something in every list: a tracer, smoke, a flash and a crate in the air.
export function smallEffects(){
  const alpha=new Batch(),glow=new Batch()
  alpha.add('billboard',vec(0,2,0),vec(1,1,1),undefined,0xffffff,40)
  glow.add('rod',vec(0,2,-3),vec(.1,4,.1),undefined,0xffffff,31)
  return {alpha,glow,opaque:boxes(2),flashes:new Float32Array([0,3,-5,40,0,0,0,0,0,0,0,0,0,0,0,0])}
}

export function smallRenderer(options){
  const gl=fakeGL(options)
  return {gl,renderer:new Renderer(gl,images())}
}
