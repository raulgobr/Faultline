import {vec,rot,part,ID,MAT as M} from '../common.js'
import {box,steel,timber,turned,CONCRETE} from './goldfield-parts.js'

// Greenhouses. Every half bay is a member of its own that weighs next to nothing, so a
// shot goes through a whole row of them. Panes that break are the business of
// goldfield-farms.js: `glass` says how many square metres a member has.
export const HOUSE={W:9,bay:4,eave:2.4,ridge:4.3}
export function greenhouse({name='Greenhouse',bays=12,crop=true}={}){
  const {W,bay,eave,ridge}=HOUSE,L=bays*bay,members=[],slant=Math.atan2(ridge-eave,W/2),long=Math.hypot(W/2,ridge-eave)
  for(let i=0;i<bays;i++)for(const s of [1,-1]){
    const z=-L/2+(i+.5)*bay,parts=turned([part(W/4,2.2,0,W/2+.3,4.6,bay,0xe4ebe6,M.PLAIN,ID,'farmGlass')],s>0?0:2,0,z)
    members.push(steel((s>0?'e':'w')+i,parts,.24,[box(s*(W/2-.06),eave/2,z,.14,eave,bay-.02),{p:vec(s*W/4,(eave+ridge)/2,z),s:vec(long,.1,bay-.02),q:rot(0,0,-s*slant)}],[],
      {hp:13,joint:0,glass:22,burn:0}))
  }
  for(const s of [1,-1])members.push(steel(s>0?'front':'rear',turned([part(0,2.2,.05,W,4.6,.3,0xe4ebe6,M.PLAIN,ID,'farmGlassEnd')],s>0?0:2,0,s*L/2),.2,
    [box(0,eave/2,s*L/2,W,eave,.14),box(0,eave+.6,s*L/2,W*.6,1.2,.14)],[],{hp:12,joint:0,glass:14}))
  // Plants in four rows, on gutters that hang at knee height.
  if(crop)for(let i=0;i<bays/6;i++){
    const long=bay*6,z=-L/2+(i+.5)*long,parts=[]
    for(const x of [-3.1,-1.1,1.1,3.1])for(let k=0;k<6;k++){const dz=(k-2.5)*bay;parts.push(part(x,1.25,z+dz,1,2.5,bay,0x5f8a3c,M.PLAIN,ID,'farmVines'))}
    members.push(timber('crop'+i,parts,.5,[box(-2.1,1.1,z,2.6,2,long-.4),box(2.1,1.1,z,2.6,2,long-.4)],[],{hp:26,joint:0,brittle:false,burn:24,plants:true}))
  }
  return {name,category:'structure',members,role:'glass',floor:CONCRETE}
}
