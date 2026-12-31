import {vec,MAT as M} from '../common.js'
import {nearParts} from '../close-ups.js'
import {model,withCloseUp} from './pier-models.js'

// The boardwalk under the feet: real planks with gaps and nails around the eye, laid
// over the plain ground, which goes on beyond them. The darker strip in the middle is
// that of boardwalk() in pier-shore.js.
const FLOOR=.42,LONG=4,WALKS=[[175.5,331.5],[340.5,496.5]]
const LANES=[[486.2,4.4,0xa58a68],[490,3.2,0x8d7252],[493.8,4.4,0xa58a68]]
const lanes=LANES.map(([x,w,color])=>({x,parts:withCloseUp([],[model('boardPlanks',color,M.WOOD,{sx:w/4.4})])}))
const at=vec(),still={x:0,y:0,z:0,w:1}

export function drawPlanks(scene){
  const {eye}=scene,close=scene.close*.6
  if(!nearParts(lanes[0].parts).length||eye.x<484-close||eye.x>496+close||eye.y>FLOOR+close)return
  for(const [from,to] of WALKS){
    const last=Math.round((to-from)/LONG)-1
    for(let i=Math.max(0,Math.floor((eye.z-close-from)/LONG));i<=last&&from+i*LONG<eye.z+close;i++){
      const z=from+(i+.5)*LONG
      for(const {x,parts} of lanes)if(scene.visible(x-eye.x,FLOOR-eye.y,z-eye.z,3))scene.moving.close.parts(parts,at.set(x,FLOOR,z),still)
    }
  }
}
