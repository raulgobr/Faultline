import {vec,part,ID,MAT as M} from '../common.js'
import {QUARTER,STONE,WHITE,PINE,turned,wall,gable,slope,turnSlope} from './hills-carpentry.js'
import {FLOOR,letterBox,picket,hedge} from './hills-plots.js'

// The solid houses: storeys, stairs and rooms come from the building system, so
// that somebody can live there and the house breaks as every tower does. Only
// the roof is another one: two slopes of tiles instead of tar and machines. It
// lies in pieces of one bay, and each falls with the roof below it.
const BAY=5.2
// Bricks and tiles by name: walls, roof, woodwork.
export const bricks={
  red:[0xa4604a,0x4a4442],ochre:[0xc7a878,0x7c4030],grey:[0xa7a59c,0x474d52],white:[0xe2dccd,0x55504b],brown:[0x8d6a55,0x3f4041]
}
// A roof over nx by nz bays with its ridge along x.
export function pitched(b,[clad,roof],rise=3.1){
  const {w,d,nx}=b,look={clad,trim:WHITE,roof,ridge:roof,siding:M.BRICK,shingles:true,gable:'hillGableBrick'},out=.55,parts=[],pitch=rise/(d/2)
  for(let i=0;i<nx;i++){
    const x0=-w/2+i*BAY-(i?0:out),x1=-w/2+(i+1)*BAY+(i===nx-1?out:0)
    for(const back of [0,1]){
      const [p,q]=back?[-x1,-x0]:[x0,x1],ends=back?[i===nx-1,i===0]:[i===0,i===nx-1]
      const sheet=slope({x0:p,x1:q,eaveY:-.6*pitch,eaveZ:d/2+.6,ridgeY:rise,look,ends,cap:!back})
      parts.push(...(back?turnSlope(sheet,2):sheet).parts)
    }
  }
  // The gable has its round window with the ring of stone in the model.
  for(const s of [-1,1])parts.push(...turned(gable(d,rise,look,0),s>0?1:3,s*(w/2-.1)))
  const at=vec(b.x,b.top,b.z)
  for(const a of parts)if(a.fine)a.cosmetic=true
  // A stack at the end of the ridge.
  parts.push(part(-w*.24,rise-.1,-d*.12,.85,1.7,1.15,clad,M.BRICK),part(-w*.24,rise+1.35,-d*.12,.85,1.2,1.15,clad,M.BRICK,ID,'hillStack'))
  b.crown=parts.map(a=>({...a,p:a.p.clone().add(at)}))
  b.pitched=true
}

// `plot` faces south or north. The front door is in the bay on the right.
export function villa(plot,{color='red',nx=3,nz=2,levels=2,u=0,back=9,garage=1,fence='hedge',style=2}){
  const {kit,face,wide}=plot,w=nx*BAY,d=nz*BAY,v=back+d/2,[x,z]=plot.at(u,v),paint=bricks[color]
  const b=kit.tower(x,z,{nx,nz,levels,style,site:{kind:'home',name:'FERNHILL',color:paint[1],tint:paint[0]}})
  b.neighborhood='Fernhill'
  b.name='House'
  // The pattern of the ground floor is a shop window. People live here.
  for(const t of b.rows[0].tiles)for(const a of t.parts)if(a.mat>=M.FACADE&&a.mat<M.ROOF)a.param+=levels
  pitched(b,paint)
  const doorAt=(Math.min(2,nx-1)-(nx-1)/2)*BAY*(face?-1:1),gate=u+doorAt,edge=wide/2
  attach(plot,b,gate,back-1.1,back+BAY/2,portico())
  // Behind the house, at the end away from the drive.
  attach(plot,b,u-garage*(nx-1)/2*BAY,back+d+1.2,back+d-BAY/2,sunroom(paint[0]),2)
  plot.ground(u,v,w+.7,d+.7,.3,STONE,M.PLAIN,.08)
  // The drive ends at a carport of timber beside the house.
  const drive=u+garage*(w/2+2.6)
  plot.ground(drive,(back+5)/2,3.2,back+5,.262,0xb7b1a5,M.CONCRETE,.03)
  plot.ground(gate,(plot.walk+back-2.6)/2,1.5,Math.max(.4,back-2.6-plot.walk),.264,0xc2b7a2,M.CONCRETE,.034)
  letterBox(plot,drive-garage*2.2)
  const line=plot.walk+.35,gaps=[[gate-1,gate+1],[drive-1.9,drive+1.9]].sort((a,c)=>a[0]-c[0]),run=fence==='picket'?picket:hedge
  let start=-edge+.3
  if(fence)for(const [a,c] of [...gaps,[edge-.3,edge]]){run(plot,start,a,{v:line,gate:gate+1});start=c}
  return {b,x,z,u,v,W:w,D:d,drive,hand:garage,edge,gate}
}
// A portico with its balcony, or a glass room at the back, belongs to the bay
// behind it and goes when that wall goes. `v` is the middle of the piece, `bay`
// that of the bay, `k` turns it by quarters.
function attach(plot,b,u,v,bay,parts,k=0){
  const [x,z]=plot.at(u,v),[bx,bz]=plot.at(u,bay),q=plot.q.clone().multiply(QUARTER[k])
  const t=b.rows[0].tiles.find(a=>Math.abs(a.p.x-bx)<.1&&Math.abs(a.p.z-bz)<.1)
  t?.parts.push(...parts.map(a=>({...a,p:a.p.clone().applyQuaternion(q).add(vec(x,FLOOR,z)),q})))
}
const portico=()=>[part(0,1.55,0,3.7,3.1,2.2,WHITE,M.PLAIN,ID,'hillPortico')]
const sunroom=clad=>[part(0,1.3,0,3.6,2.6,2.4,clad,M.BRICK,ID,'hillSunroom')]

// The school: two buildings of the same brick with a covered way between them.
export function school(kit,x,z){
  const color=0x5a3b34,tint=0xb9795c
  const main=kit.tower(x,z,{nx:6,nz:3,levels:3,style:2,site:{kind:'civic',name:'FERNHILL SCHOOL',color,tint}})
  const wing=kit.tower(x+30.6,z-2.6,{nx:4,nz:4,levels:2,style:2,site:{kind:'home',name:'FERNHILL SCHOOL',color,tint}})
  for(const b of [main,wing])b.neighborhood='Fernhill'
  main.name='FERNHILL SCHOOL'
  wing.name='School wing'
  // A pole with a plain green pennant in front of the entrance.
  kit.prop('pole',x-19,z+13,vec(.3,9,.3),[part(0,4.5,0,.12,9,.12,0xd8dada,M.METAL,ID,'rod'),part(.85,8.2,0,1.6,.95,.03,0x2f6b4c),part(0,9.05,0,.22,.22,.22,0xd2ae55,M.METAL,ID,'ball')]).mass=.09
  return {main,wing}
}
export {wall,PINE}
