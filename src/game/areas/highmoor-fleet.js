import {MAT as M,rot} from '../common.js'
import {boxOf} from './highmoor-models.js'

// The machine that smooths the ski runs, as fleet.js builds it: y=0 is the road, -z the
// front. The body is a baked model that looks along +z. It runs on wheels that nobody
// sees, two on each track, like the bulldozer of the quarry.
const RED=0xb4322a,LAMP=0xffefcb,STOP=0xe4271b
export const GROOMER_SIZE=[4,3,6.4]
export function groomer({u,box,hull,joint,muzzle,flash}){
  const {p:[x,y,z],s:[w,h,d]}=boxOf('moorGroomer')
  box(x,y,-z,w,h,d,RED,M.METAL,rot(0,Math.PI),'moorGroomer')
  for(const s of [-1,1]){
    for(const at of [-1.5,1.5]){
      const j=joint(s*1.35,.5,at,()=>{})
      j.radius=.5
      u.wheels.push(j)
    }
    flash(s*.7,2.98,-1.12,.2,.12,.04,LAMP)
    flash(s*1.5,1.2,2.6,.22,.14,.04,STOP)
  }
  hull(0,1,0,3.7,1.4,4.9,7)
  hull(0,2.2,-.7,2.1,1.4,2,1.5)
  hull(0,.65,-2.95,3.9,1,.4,1)
  muzzle(0,2.3,-2)
}
