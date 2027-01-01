import {MAT as M,ID,TAU,part,placed,rot,vec} from '../common.js'
import {pine} from './pinewood-models.js'
import {FLOOR} from './pinewood-plan.js'

// Packs of sawn boards, one on the other. A stack is one prop until something
// hits it. Then each pack is on its own, and the one that was hit bursts: its
// straps are gone and the boards fly.
const PACK={w:4.2,h:1.26,d:1.2}
const PALE=[0xd9b37c,0xcfa66d,0xe0bd8a,0xc79c66,0xb98d5a]
const LOOSE=12                     // boards that a burst pack throws
export function boardStack(kit,x,z,n,turn=0,floor=FLOOR+.01){
  const {rng}=kit,packs=Array.from({length:n},()=>({color:PALE[Math.floor(rng()*PALE.length)],turn:(rng()-.5)*.05}))
  const parts=packs.map((a,i)=>pine('pineBoards',(rng()-.5)*.1,i*PACK.h,(rng()-.5)*.08,a.color,M.WOOD,rot(0,a.turn)))
  const o=kit.prop('boards',x,z,vec(PACK.w,n*PACK.h,PACK.d),parts,rot(0,TAU/4+turn),null,floor)
  o.packs=packs
  o.mass=n*2.7
  o.hold=14
  o.spill=openStack
  return o
}
const packParts=a=>placed([pine('pineBoards',0,0,0,a.color)],vec(0,-PACK.h/2,0))
function openStack(arena,o){
  const {packs,p,q}=o,foot=p.y-o.s.y/2,ph=arena.physics
  o.spill=null
  if(o.collider){ph.release(o.collider);o.collider=null}
  // The others stand free of each other from now on.
  packs.forEach((a,i)=>{
    if(!i)return
    const one={kind:'boards',p:vec(p.x,foot+(i+.5)*PACK.h,p.z),q:q.clone(),s:vec(PACK.w,PACK.h,PACK.d),parts:packParts(a),mass:2.7,hold:8,spill:openStack,packs:[a]}
    arena.objects.push(one)
    ph.mount(one)
    one.spill=null
    arena.activate(one)
  })
  Object.assign(o,{p:vec(p.x,foot+PACK.h/2,p.z),s:vec(PACK.w,PACK.h,PACK.d),parts:packParts(packs[0]),mass:2.7,packs:null})
  ph.mount(o)
  scatterBoards(arena,o)
}
// A dozen boards that come off a pack. They are rubble: they lie and stay.
function scatterBoards(arena,o,n=LOOSE){
  const side=vec(0,0,1).applyQuaternion(o.q)
  for(let i=0;i<n;i++){
    const s=vec(3+arena.random()*1.1,.05,.2),at=vec((arena.random()-.5)*.6,PACK.h*(.1+.5*arena.random()),(i%2?1:-1)*(PACK.d*.5+.14+.1*arena.random())).applyQuaternion(o.q).add(o.p)
    const color=PALE[i%PALE.length],one={kind:'rubble',active:true,rubble:true,crushed:true,p:at,q:o.q.clone().multiply(rot(0,(arena.random()-.5)*.6)),s,
      parts:[part(0,0,0,s.x,s.y,s.z,color,M.WOOD,ID.clone())],mass:.025,breakUntil:arena.time+.5}
    arena.addRubble(one,side.clone().multiplyScalar((i%2?1:-1)*(1.5+2*arena.random())).add(vec(0,1.6*arena.random(),0)))
  }
}
