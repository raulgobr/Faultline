import {MAT as M} from '../common.js'
import {stone,piece} from './quarry-models.js'
import {RUBBLE} from './quarry-rock.js'

// The vehicles of the quarry as fleet.js builds them, y=0 is the road and -z the front.
// Their bodies are baked models. Only what turns, tips or shines is a part of its own.
const PAINT=0xc7962c,HUB=0xb98a2a,LAMP=0xffefcb,STOP=0xe4271b
export const DUMPER_SIZE=[5.7,5.4,10.6],DOZER_SIZE=[4.2,3.7,7.4]
const HINGE=[0,2.35,3.55],TYRE=1.42
// How they are called, what they stand in the hands of the player and how they drive.
export const quarryNames={dumper:'Haul truck',dozer:'Bulldozer'},quarryHealth={dumper:1400,dozer:1100}
export const quarryDrives=heavy=>({
  dumper:{...heavy,top:17,launch:2,back:5,brake:5.4,grip:.92,lock:.52,gears:5,sag:.16,lever:.3},
  dozer:{...heavy,top:9,launch:3.2,back:5,brake:7,grip:1.15,lock:.62,gears:3,sag:.05,lever:.2,pulls:0}
})
function shown(box,name,color=PAINT,at=[0,0,0]){
  const {p,s}=piece(name,color)
  return box(p.x+at[0],p.y+at[1],p.z+at[2],s.x,s.y,s.z,color,M.METAL,undefined,name)
}
export function dumper(m,wheel){
  const {u,box,hull,joint,muzzle,flash}=m
  shown(box,'qrDumper')
  for(const s of [-1,1]){
    wheel(m,s,2.12,-2.95,TYRE,1.05,HUB,{rim:.6})
    wheel(m,s,2.12,2.35,TYRE,1.05,HUB,{rim:.6})
    wheel(m,s,1.02,2.35,TYRE,1,HUB,{rim:.6})
    flash(s*1.7,2.35,4.98,.36,.16,.05,STOP)
    flash(s*2,1.72,-5.06,.26,.26,.04,LAMP)
  }
  u.tray=joint(...HINGE,()=>{
    shown(box,'qrTray',PAINT,HINGE)
    u.cargo=joint(0,HINGE[1]+.2,1.6,()=>{
      const [x,y,z]=[0,HINGE[1]+.05,1.7],a=stone('qrMuck',RUBBLE,{})
      box(x+a.p.x*.3,y+a.p.y*.62,z+a.p.z*.5,a.s.x*.3,a.s.y*.62,a.s.z*.5,RUBBLE,M.CONCRETE,undefined,'qrMuck').param=a.param
    })
  })
  hull(0,2,-.2,4.6,1.7,10,30)
  hull(0,3.9,-3.2,4.9,2.7,3,8)
  hull(0,3.5,1.6,5,2.2,6,22)
  muzzle(0,4,-5)
}
// The bulldozer runs on wheels that nobody sees: two on each track. Its blade is part of
// the hull, so whatever stands in front of it is pushed away.
export function dozer(m){
  const {u,box,hull,joint,muzzle,flash}=m
  shown(box,'qrDozer')
  for(const s of [-1,1]){
    for(const z of [-1.45,1.45]){
      const j=joint(s*1.35,.52,z,()=>{})
      j.radius=.52
      u.wheels.push(j)
    }
    flash(s*.62,3.5,-.36,.24,.16,.04,LAMP)
    flash(s*.6,3.4,1.68,.2,.14,.04,STOP)
  }
  hull(0,1.35,.2,3.3,1.7,4.8,30)
  hull(0,2.7,.65,1.8,1.6,1.8,3)
  hull(0,.95,-3.35,4.1,1.3,.5,5)
  muzzle(0,2.4,-3)
}
