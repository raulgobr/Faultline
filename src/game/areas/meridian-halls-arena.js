import {ID,MAT as M,TAU,part,rot,vec} from '../common.js'
import {BAND,BOWL,domePoint,domeAt,rowOf} from './meridian-halls-dome.js'
import {piece} from './meridian-halls-models.js'
import {CHAMPAGNE,DARK,FLOOR,SIDES,STONE,WARM,WHITE,hull,lamp,member,rod,slabHull,trim} from './meridian-halls-tools.js'

// The Meridian Arena: five thousand seats in twenty bays under a dome of steel lattice.
// The dome stands on a ring that holds it together like the hoop of a barrel. While the
// ring is whole the shell only presses down on its columns. When it breaks anywhere, it
// springs open all around within two seconds, and the shell folds inwards over the court,
// bay after bay: see meridian-halls-fall.js, which looks after everything with `ring`.
export const ARENA={x:1008,z:112,yaw:0}
const {bays:N,step:STEP,low,high,ring:RING,spring:SPRING,cuts:CUTS,wall:WALL}=BOWL
const angle=i=>i*STEP,edge=i=>(i-.5)*STEP,wrap=i=>(i+N)%N
const out=(a,r,y=0)=>vec(Math.sin(a)*r,y,Math.cos(a)*r)
const SEATS=[0x1f6f8b,0x1f6f8b,0xe8a33d,0x1f6f8b,0x23506e]
const GATE=i=>i%5===0                 // four ways in, one of them to the water

function frame(i){
  const a=edge(i),q=rot(0,a),[r0,y0]=rowOf(high,0),[r1,y1]=rowOf(high,high.rows-1),beam=slabHull(vec(-.32,y0-1,r0-.9),vec(-.32,y1-.8,r1+1.2),vec(.32,y0-1,r0-.9),vec(.32,y1-.8,r1+1.2),1.2)
  const at=h=>({p:h.p.applyQuaternion(q),s:h.s,q:q.clone().multiply(h.q)})
  return member('frame'+i,26,240,[piece('mhFrame',STONE,{q,mat:M.CONCRETE})],[],{brittle:true,
    hulls:[beam,hull(0,(y0-1)/2,29.5,.64,y0-1,1),hull(0,(y1-2)/2,37.6,.64,y1-2,1.2),hull(0,SPRING/2-.3,41.5,.64,SPRING-.8,1.3),hull(0,4,35.8,.64,.6,12.8)].map(at)})
}
function tier(i,t,name,id,on,mass,last){
  const a=angle(i),q=rot(0,a),[r0,y0]=rowOf(t,0),[r1,y1]=rowOf(t,t.rows-1),half=Math.tan(STEP/2),mid=(r0+r1)/2,ym=(y0+y1)/2
  // Two slopes to walk on, the outer one wider, and the wall before the first row.
  const slope=(z0,h0,z1,h1)=>{const w=half*(z0+z1)*.5,h=slabHull(vec(-w,h0,z0),vec(-w,h1,z1),vec(w,h0,z0),vec(w,h1,z1),.7);return {p:h.p.applyQuaternion(q),s:h.s,q:q.clone().multiply(h.q)}}
  const front=t.first-.68,wall=vec(0,t.foot,front).applyQuaternion(q)
  return member(id+i,mass,170,[piece(name,SEATS[(i*3+(t===high?1:0))%SEATS.length],{q})],on,{needs:on.length,
    hulls:[slope(r0-.43,y0+.05,mid,ym+.05),slope(mid,ym+.05,r1+.43+last,y1+.1),{p:wall,s:vec(2*half*front,1.9,.2),q}]})
}
function facade(i){
  const a=angle(i),q=rot(0,a),w=Math.tan(STEP/2)*WALL*2,at=(x,y,z,...s)=>hull(...vec(x,y,z).applyQuaternion(q).toArray(),...s,q),gate=GATE(i)
  const high=[at(0,(4.2+SPRING)/2,WALL+.1,w,SPRING-4.4,1.6)],glow=vec(0,(BAND[0]+BAND[1])/2,WALL-1.03).applyQuaternion(q),parts=[piece(gate?'mhBladesDoor':'mhBlades',CHAMPAGNE,{q})]
  // The milky wall behind the blades is a lamp, so that it goes out with the lights.
  parts.push(lamp(...glow.toArray(),w,BAND[1]-BAND[0],.04,0xf2d09a,q))
  if(gate)parts.push(trim(part(...vec(0,3.45,WALL+1.45).applyQuaternion(q).toArray(),4.6,.5,.1,DARK,M.METAL,q)))
  return member('blades'+i,4.6,75,parts,['frame'+i,'frame'+wrap(i+1)],{needs:2,glass:9,joint:0,
    hulls:[...high,...gate?[at(-w*.34,1.9,WALL,w*.32,3.8,.2),at(w*.34,1.9,WALL,w*.32,3.8,.2)]:[at(0,1.9,WALL,w,3.8,.2)]]})
}
// The hoop. `ring` marks what the fall of the dome begins with.
function ring(i){
  const a=angle(i),q=rot(0,a),p=out(a,RING*Math.cos(STEP/2)+.2,SPRING-.12)
  return member('ring'+i,3.6,130,[piece('mhRing',WHITE,{q,mat:M.METAL})],['frame'+i,'frame'+wrap(i+1)],{needs:2,ring:i,whole:true,joint:0,hulls:[hull(p.x,p.y,p.z,2*RING*Math.sin(STEP/2),1,1,q)]})
}
function plate(from,to,a,half){
  const c=[[from,-1],[to,-1],[from,1],[to,1]].map(([r,s])=>domePoint(r,a+s*half*.9))
  return slabHull(...c,.35)
}
function dome(){
  const list=[]
  for(let i=0;i<N;i++){
    const a=angle(i)
    list.push(member('shell'+i,3.4,60,[piece('mhDomeA',WHITE,{q:rot(0,a),mat:M.METAL})],['ring'+i],{shell:1,glass:46,joint:.6,hulls:[plate(CUTS[0],34.4,a,STEP/2),plate(34.4,CUTS[1],a,STEP/2)]}))
  }
  // Ten wider fields above them, each on two of the lower ones.
  for(let i=0;i<N/2;i++){
    const a=(2*i+.5)*STEP
    list.push(member('crown'+i,3.8,60,[piece('mhDomeB',WHITE,{q:rot(0,a),mat:M.METAL})],['shell'+2*i,'shell'+wrap(2*i+1)],{needs:2,shell:2,glass:52,joint:.6,hulls:[plate(CUTS[1],20,a,STEP),plate(20,CUTS[2],a,STEP)]}))
  }
  const y=domeAt(8)
  const hub=[];for(let i=0;i<4;i++)hub.push(hull(0,y+.4,0,CUTS[2]*1.9,.5,CUTS[2]*.72,rot(0,i*TAU/8)))
  list.push(member('hub',9,110,[piece('mhDomeHub',WHITE,{mat:M.METAL}),lamp(0,domeAt(3)+.7,0,5.6,1,5.6,0xfff0cf,ID,'drum')],Array.from({length:N/2},(_,i)=>'crown'+i),{needs:6,shell:3,glass:80,joint:0,hulls:hub}))
  const top=domeAt(3)-1.4,parts=[piece('mhBoard',DARK,{at:vec(0,top,0)})]
  for(let i=0;i<4;i++){
    const q=rot(0,i*TAU/4),p=vec(0,top-4.6,3.36).applyQuaternion(q),t=q.clone().multiply(rot(.16))
    const row=(x,y,w,h,color)=>{const o=vec(x,y,.03).applyQuaternion(t).add(p);parts.push(trim(lamp(o.x,o.y,o.z,w,h,.02,color,t)))}
    row(-1.75,.62,1.9,.95,0xff9a3c);row(1.75,.62,1.9,.95,0x55d0ff);row(0,-.75,4.8,.34,0xf4f1e4);row(0,.7,.7,.4,0xff4a34)
  }
  list.push(member('board',2.4,55,parts,['hub'],{joint:0,glass:12,hulls:[hull(0,top-4.6,0,6.4,3.8,6.4),hull(0,top-7.4,0,5.6,1,5.6)]}))
  return list
}

// The court: boards, lines and two baskets. A handful of chairs and tables stand beside it.
function court(kit){
  const {x,z}=ARENA,flat=(px,pz,w,d,y,color,mat,q=ID,shape='box')=>kit.box(x+px,FLOOR+y,z+pz,w,.02,d,color,mat,q,shape)
  flat(0,0,WALL*2+3,WALL*2+3,-.012,0x8f8b83,M.CONCRETE,ID,'barrel')
  flat(0,0,33,33,.004,0x24303a,M.PLAIN,ID,'barrel')
  flat(0,0,17,30,.012,0xc08a52,M.WOOD)
  for(const s of SIDES)flat(0,s*11.4,4.9,5.8,.018,0x1f6f8b,M.PLAIN)
  const line=(px,pz,w,d,q)=>flat(px,pz,w,d,.024,0xf4f1e6,M.PLAIN,q)
  for(const s of SIDES){
    line(s*7.5,0,.06,28);line(0,s*14,15,.06);line(s*2.45,11.4,.06,5.8);line(s*2.45,-11.4,.06,5.8);line(0,s*8.5,4.9,.06)
    for(let i=0;i<=14;i++){const a=(i/14-.5)*Math.PI*.86;line(Math.sin(a)*6.7,s*(12.4-Math.cos(a)*6.7),.86*1.75,.06,rot(0,s>0?-a:a))}
  }
  line(0,0,15,.06)
  for(let i=0;i<20;i++){const a=i/20*TAU;line(Math.sin(a)*1.8,Math.cos(a)*1.8,.58,.06,rot(0,a))}
  for(const s of SIDES)kit.prop('basket',x,z+s*13.4,vec(1.5,3.9,1.2),[piece('mhBasket',0x1f6f8b)],rot(0,s>0?Math.PI:0),null,FLOOR).mass=.5
  for(const s of SIDES)for(let i=0;i<6;i++)kit.prop('chair',x+s*9.6,z+(i-2.5)*.8+s*5,vec(.5,.85,.5),[part(0,.44,0,.46,.05,.44,0xe8a33d,M.PLAIN),part(s*.21,.66,0,.05,.42,.44,0xe8a33d,M.PLAIN),part(0,.21,0,.4,.42,.38,0x2a2e31,M.WIRE)],ID,null,FLOOR).mass=.01
  for(const s of SIDES)kit.prop('table',x-9.8,z+s*2.4,vec(.8,.78,3.4),[part(0,.75,0,.8,.05,3.4,0xe9e5da,M.PLAIN),part(-.36,.38,0,.05,.72,3.3,0x1f6f8b,M.PLAIN)],ID,null,FLOOR).mass=.05
}

export function arena(kit){
  const members=[]
  for(let i=0;i<N;i++)members.push(frame(i),facade(i),ring(i))
  for(let i=0;i<N;i++){
    const next=wrap(i+1)
    if(!GATE(i))members.push(tier(i,low,'mhLower','low',[],15,.5))
    members.push(tier(i,high,'mhUpper','high',['frame'+i,'frame'+next],17,.9))
  }
  members.push(...dome())
  court(kit)
  return kit.structure({name:'Meridian Arena',category:'structure',halls:true,role:'arena',...ARENA,y:FLOOR,members})
}
