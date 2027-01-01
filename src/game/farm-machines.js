import {ID,MAT as M,rot} from './common.js'

// The tractor and the harvester of Goldfield, for whoever wants to drive them. y=0 is
// the road and -z is the front, as in fleet.js. Their bodies are baked models, see
// tools/models/goldfield-machines.mjs. Wheels are joints, and so is the reel of the
// harvester, which goldfield-farms.js turns while it drives.
const TEAL=0x2f6f7a,OXIDE=0x9a3a2a,TURNED=rot(0,Math.PI),SIDES=[-1,1]
export const TRACTOR_SIZE=[2.4,3,4.7],COMBINE_SIZE=[3.4,4,9.2]
export const TABLE=3.85               // where the header is carried, metres before the middle

function tyre({u,box,joint},side,x,z,r,w){
  const j=joint(side*x,r,z,()=>box(side*x,r,z,w,r*2,r*2,0xe6dcc0,M.METAL,side>0?ID:TURNED,'farmTyre'))
  j.radius=r
  u.wheels.push(j)
}
// Panes around the cab. The seats and whoever works there are behind them, see
// serviceCabin() in cabin-parts.js.
const panes=({box},[w,h,l],shape)=>Object.assign(box(0,h/2,0,w,h,l,0x1b2a2e,M.GLASS,ID,shape),{param:2})

export function tractor(m){
  const {box,hull}=m
  hull(0,.95,-.2,.9,.6,4.2,30)
  hull(0,1.95,.45,1.5,1.9,1.8,10)
  hull(0,1.35,-1.25,.9,.8,2,12)
  hull(0,1.05,1.12,2.3,1.4,1.4,24)
  hull(0,.8,-1.35,2.1,.9,1,14)
  box(0,1.475,0,2.1,2.95,4.7,TEAL,M.METAL,ID,'farmTractor')
  panes(m,[2.1,2.95,4.7],'farmTractorGlass')
  for(const s of SIDES){
    tyre(m,s,.92,1.12,.92,.56)
    tyre(m,s,.84,-1.35,.62,.4)
  }
  m.muzzle(0,1.5,-2.4)
}
export function combine(m){
  const {u,box,hull,joint}=m
  hull(0,2.1,.9,2.9,1.9,5.4,40)
  hull(0,2.8,-1.8,1.8,1.9,1.5,7)
  hull(0,1.15,-1.45,3.3,1.6,1.7,22)
  hull(0,.85,2.3,2.8,1,1.1,12)
  hull(0,.9,-TABLE,6.4,1,1.6,8)
  box(0,2,0,3.3,4,7.4,OXIDE,M.METAL,ID,'farmCombine')
  panes(m,[3.3,4,7.4],'farmCombineGlass')
  box(0,.75,-TABLE,6.4,1.3,1.9,OXIDE,M.METAL,ID,'farmHeader')
  for(const s of SIDES){
    tyre(m,s,1.36,-1.45,.95,.68)
    tyre(m,s,1.15,2.3,.62,.42)
  }
  u.reel=joint(0,1.35,-TABLE-.55,()=>box(0,1.35,-TABLE-.55,6.1,1.2,1.2,0xd9b13b,M.METAL,ID,'farmReel'))
  m.muzzle(0,1.5,-4.8)
}
