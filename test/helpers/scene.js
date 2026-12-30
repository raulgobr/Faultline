// The smallest city, camera and pictures that the renderer accepts.
import {Renderer} from '../../src/render/renderer.js'
import {MAT,part,quat,seeded,vec} from '../../src/game/common.js'
import {makeTower} from '../../src/game/district.js'
import {fakeGL} from './webgl.js'

const picture=(width=4,height=4)=>({data:new Uint8Array(width*height*4),width,height})
export const images=()=>({...Object.fromEntries(['sky','glassMap','smoke','interiors','stores','leaves','asphalt','concrete','brick']
  .map(name=>[name,picture()])),pbr:null})

// One tower, one far building for the shore shadow, a piece of road.
export function smallArena(more={}){
  const tower=makeTower(28,-28,5,5,6,0,seeded(3),7)
  tower.shapeCache=new Map()
  return {time:1,revision:0,ruinRevision:0,objects:[],falling:[],ruins:[],bridges:[],craters:null,response:{units:[]},
    city:{towers:[tower],props:[],fixed:[part(0,0,0,40,.1,40,0x444444,MAT.ROAD),part(900,60,900,40,120,40,0x888888,MAT.FAR)]},...more}
}
export const emptyArena=()=>({...smallArena(),city:{towers:[],props:[],fixed:[]}})
export const smallView=(more={})=>({eye:vec(0,6,20),q:quat(),fov:70,quality:'high',look:'day',...more})

export function smallRenderer(options){
  const gl=fakeGL(options)
  return {gl,renderer:new Renderer(gl,images())}
}
