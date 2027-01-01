import {ID,MAT as M,part,rot,vec} from '../common.js'
import {MIDDLE,SPACING,carHulls,carShell} from '../train-model.js'
import {stand} from '../station-shapes.js'
import {piece} from './meridian-halls-models.js'
import {DARK,FLOOR,SIDES,STEEL,WHITE,ground,hull,lamp,member} from './meridian-halls-tools.js'

// Meridian Central, the end of a line that comes out of a tunnel in the east: ten great
// umbrellas of white concrete over two platforms. Every umbrella stands on its own stem,
// so the roof goes one square at a time.
const PITCH=14.4,DECK=1.02,HALF=Math.PI/2
const fine=a=>Object.assign(a,{fine:true})
const UX=i=>(i-2)*PITCH-4,UZ=[-PITCH/2,PITCH/2],TRACKS=[-14.2,0,14.2]
function umbrella(i,s){
  const x=UX(i),z=UZ[s],id=`${i}${s}`
  return [member('stem'+id,38,210,[piece('mhStem',WHITE,{at:vec(x,0,z),mat:M.CONCRETE})],[],{brittle:true,burst:'dust',hulls:[hull(x,3.6,z,1.5,7.2,1.5)]}),
    member('roof'+id,44,170,[piece('mhCanopy',WHITE,{at:vec(x,0,z),mat:M.CONCRETE}),...SIDES.map(e=>lamp(x+e*3.4,8.9,z,.25,.12,3.2))],['stem'+id],{joint:0,brittle:true,burst:'dust',glass:7,
      hulls:[hull(x,10.1,z,14.2,.6,14.2),hull(x,9.1,z,8.4,1.5,8.4)]})]
}
// The portal in the east, its hill, and the buffers in the west
function portal(kit,x,z){
  const px=x+41.5
  for(const s of [-21.5,-7.1,7.1,21.5]){const w=s*s>100?3.6:7.4,a=part(px,FLOOR+3.1,z+s+(Math.abs(s)>10?Math.sign(s)*-.5:0),2.4,6.2,w,0xb9b4aa,M.CONCRETE);kit.fixed(a);kit.solid(a)}
  const beam=part(px,FLOOR+7.1,z,2.8,2,47,0xc7c1b4,M.CONCRETE);kit.fixed(beam);kit.solid(beam)
  for(const t of TRACKS)kit.fixed(part(px+.6,FLOOR+3.1,z+t,.1,6.2,6.9,0x050607,M.PLAIN))
  kit.fixed(part(px+4,FLOOR+2.6,z,5.2,10.8,49,0x5d7c3f,M.GRASS,ID,'ball'))
  kit.solid(part(px+3,FLOOR+3.5,z,2,7,46,0x5d7c3f,M.GRASS))
}
function tracks(kit,x,z){
  ground(kit,x,z,48,TRACKS.flatMap(t=>[0,1,2,3,4,5,6].map(i=>piece('mhTrack',0xffffff,{at:vec(x-35.5+i*12,FLOOR,z+t)}))))
  for(const t of TRACKS){
    // Buffers of steel, painted like a warning.
    const o=kit.prop('buffer',x-41.2,z+t,vec(1.5,1.35,2.3),[part(.2,1,0,.22,.34,2.3,0xe9e4d6,M.STRIPE),part(-.45,.16,0,1.1,.24,2,0x3c4043,M.METAL),
      ...SIDES.flatMap(s=>[part(.1,.62,s*.72,.2,1.2,.2,0x8f2f26,M.METAL),part(-.38,.58,s*.72,.16,1.32,.16,0x8f2f26,M.METAL,rot(0,0,-.72)),part(.42,1,s*.72,.34,.24,.34,0x24282b,M.METAL,rot(0,0,HALF),'drum')])],ID,null,FLOOR)
    o.mass=2.4
  }
}
function platforms(kit,x,z){
  for(const s of SIDES){
    const pz=z+s*PITCH/2,long=72,px=x-3.5,a=part(px,FLOOR+DECK/2,pz,long,DECK,8.4,0xb5aea0,M.CONCRETE)
    kit.fixed(a,part(px,FLOOR+DECK+.012,pz,long-.6,.025,7.2,0xcabfa9,M.PAVING));kit.solid(a)
    for(const e of SIDES)kit.fixed(Object.assign(part(px,FLOOR+DECK+.03,pz+e*3.72,long,.02,.42,0xe2b23a,M.PLAIN),{cosmetic:true}))
    // Three steps and a ramp at the head of the platform
    for(let i=0;i<3;i++){const b=part(px-long/2-.25-i*.42,FLOOR+(DECK-(i+1)*.255)/2,pz,.5,DECK-(i+1)*.255,6.4,0xa9a294,M.CONCRETE);kit.fixed(b);kit.solid(b)}
    furnish(kit,px,pz,s)
  }
}
function furnish(kit,px,pz,s){
  const y=FLOOR+DECK+.02,put=(kind,dx,dz,size,parts,turn,mass)=>{const o=kit.prop(kind,px+dx,pz+dz,size,parts.map(fine),rot(0,turn),null,y);o.mass=mass}
  // Benches back to back. The stems of the roof stand at -29.3, -14.9, -.5, 13.9 and 28.3.
  for(const dx of [-25,-11,4,18,33])put('bench',dx,0,vec(2.16,.92,1.5),SIDES.map(e=>stand('staBench',0,0,e*.4,0x6b4a33,{mat:M.WOOD,q:rot(0,HALF*e)})),0,.18)
  for(const dx of [-22,-4.5,21,24.5])put('bin',dx,.2,vec(.52,.92,.52),[stand('staBin',0,0,0,0x3b5961)],0,.03)
  for(const dx of [-18.6,10.2])put('gate',dx,0,vec(1.24,2.62,1.9),[stand('staBooth',0,0,0,s>0?0x8c2f28:0x23657a)],HALF,.35)
}
// Two trains wait with their doors to the platforms. They are wrecks like any other.
function train(kit,name,x,z,livery,count){
  const shell=carShell(livery,false),members=[]
  for(let k=0;k<count;k++){
    const at=vec(k*SPACING,MIDDLE+.36,0),q=rot(0,HALF)
    const parts=[...shell.shell,...(k===0?shell.rear:[]),...(k===count-1?shell.front:[])].map(a=>({...a,p:a.p.clone().applyQuaternion(q).add(at),q:q.clone().multiply(a.q)}))
    members.push(member('car'+k,14,120,parts,[],{joint:0,whole:true,hulls:carHulls().map(h=>({p:h.p.clone().applyQuaternion(q).add(at),s:h.s.clone(),q}))}))
  }
  kit.structure({name,category:'structure',halls:true,x,z,y:FLOOR,yaw:0,members})
}
export function station(kit,{x,z}){
  const members=[]
  for(let i=0;i<5;i++)for(const s of [0,1])members.push(...umbrella(i,s))
  // Boards with the next trains hang under the roof, the clock at the head.
  for(const [i,s] of [[1,0],[3,1]]){const ux=UX(i),uz=UZ[s];members.push(member('board'+i,.3,25,[part(ux+3.6,5.6,uz,.2,1.15,4.2,DARK,M.METAL),part(ux+3.49,5.6,uz,.03,.95,4,0x1b2f3c,M.PLAIN),...SIDES.map(e=>part(ux+3.6,7.3,uz+e*1.5,.05,2.4,.05,STEEL,M.METAL)),...[0,1,2].map(n=>lamp(ux+3.46,5.9-n*.28,uz-.3+.2*n,.02,.1,2.6-.5*n,0xffb44a))],[`roof${i}${s}`],{joint:0,hulls:[hull(ux+3.6,5.6,uz,.2,1.15,4.2)]}))}
  members.push(member('name',1.1,45,[part(UX(0)-7.25,9.15,0,.24,1.5,13.5,DARK,M.METAL),kit.sign('MERIDIAN CENTRAL',UX(0)-7.39,9.15,0,12.6,1.05,0xfff0cf,rot(0,-HALF)),lamp(UX(0)-7.25,8.34,0,.1,.06,13)],['roof00','roof01'],{needs:1,joint:0,hulls:[hull(UX(0)-7.25,9.15,0,.24,1.5,13.5)]}))
  tracks(kit,x,z);platforms(kit,x,z);portal(kit,x,z)
  kit.structure({name:'Meridian Central',category:'structure',halls:true,x,z,y:FLOOR,yaw:0,members})
  train(kit,'Loop Line, track 2',x-26,z+TRACKS[1],0,4)
  train(kit,'Loop Line, track 3',x-12,z+TRACKS[2],1,3)
  for(const s of SIDES)for(let i=0;i<4;i++)kit.tree(x-34+i*20,z+s*27,1.05+.1*(i%3))
  kit.place('Meridian Central',x-46,z,'crowd')
}
