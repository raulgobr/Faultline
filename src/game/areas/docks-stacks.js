// Containers. A column of them is one prop with one collision box as long as
// nobody touches it, so a full yard costs nothing. Whatever knocks it goes
// through Arena.activate: there the column falls apart into its containers. The
// one that was hit goes, those above lose their hold and come down, and those
// below stand on until it is their turn.
import {ID,MAT as M,clamp,placed,rot,vec} from '../common.js'
import {FAR} from '../far-shore.js'
import {gear} from './docks-models.js'

// Forty feet, in metres.
export const BOX={long:12.19,high:2.59,wide:2.44}
// What it takes to shift a standing one, in kilojoules. Boxes of ten tonnes rub
// against each other when one of them falls, and the yard must not go down like
// a row of dominoes.
const HOLD=26
const half=Math.PI/2,back=rot(0,Math.PI)

// Shipping lines that do not exist, and plain boxes of leasing firms. `share` is
// how often one is met, `ink` the colour of the letters.
const lines=[
  {name:'TERNWAY',color:0xb05c2c,ink:0x94907f,share:5},
  {name:'OSTERVIK',color:0x2c4a68,ink:0x92938c,share:5},
  {name:'VESPERLINE',color:0x7e3427,ink:0x94907f,share:4},
  {name:'MERROWLINE',color:0x2f6c6b,ink:0x929387,share:3},
  {name:'GREYHAVEN',color:0x868a86,ink:0x24394f,share:3},
  {name:'SALTMARSH',color:0xa9a591,ink:0x2c5341,share:2},
  {color:0x6a4231,share:4},{color:0x3d5c47,share:3},{color:0x9c7330,share:2},{color:0x4d6074,share:3},{color:0x6f6b63,share:2}
]
const shares=lines.flatMap((a,i)=>Array(a.share).fill(i))

// Sun and salt take the strength out of a paint, on every box a little more or less.
function faded(color,rng){
  const wash=.26+rng()*.26,light=.80+rng()*.26
  return [16,8,0].reduce((sum,bit)=>sum|clamp(Math.round(((color>>bit&255)*(1-wash)+118*wash)*light),0,255)<<bit,0)
}
// One container around its own middle, the doors at -X. `wanted` asks for a line.
export function container(kit,{rng=kit.rng,line=null,mass=0}={}){
  const n=line??shares[Math.floor(rng()*shares.length)],a=lines[n]
  const color=faded(a.color,rng),lot=rng()
  const parts=[gear('portBox',0,0,0,color,M.FAR,ID,FAR.BOX+.02+lot*.95)]
  if(a.name){
    const w=Math.min(8.4,a.name.length*.94),x=rng()<.5?0:1.3
    for(const s of [-1,1])parts.push(kit.sign(a.name,x*s,.22,s*(BOX.wide*.5+.012),w,1.12,a.ink,s<0?back:ID))
  }
  return {parts,mass:mass||5+rng()*13}
}

// `boxes` from the ground up. A turn is a quarter: 0 lies along X, 1 along Z.
export function stack(kit,x,z,boxes,turn=0,floor=.22){
  const parts=[]
  boxes.forEach((a,i)=>parts.push(...placed(a.parts,vec(0,(i+.5)*BOX.high,0))))
  const o=kit.prop('stack',x,z,vec(BOX.long,boxes.length*BOX.high,BOX.wide),parts,rot(0,turn*half),null,floor)
  o.tiers=boxes
  o.hold=HOLD
  ;(kit.city.stacks??=[]).push(o)
  return o
}

// One container that nothing holds together with its neighbours any more. Some hold a
// gift, see gifts-places.js.
function single(o,a,p,q){
  return Object.assign(o,{kind:'container',p,q,s:vec(BOX.long,BOX.high,BOX.wide),parts:a.parts,mass:a.mass,hold:HOLD,
    tiers:null,above:null,active:false,uprooted:a.gift??null})
}
// The column becomes its containers, from the ground up. `keep` is the tier that
// goes on as the object the column was, so that whoever has hit it can push it.
function open(arena,obj,keep=-1){
  const {tiers,p,s,q}=obj,ph=arena.physics,foot=p.y-s.y*.5,{x,z}=p,above=obj.above,{stacks}=arena.city
  stacks.splice(stacks.indexOf(obj),1)
  ph.release(obj.collider)
  obj.collider=null
  if(keep<0)arena.objects.splice(arena.objects.indexOf(obj),1)
  const list=tiers.map((a,i)=>single(i===keep?obj:{},a,vec(x,foot+(i+.5)*BOX.high,z),q.clone()))
  list.forEach((o,i)=>{
    o.above=list[i+1]??above??null
    if(o!==obj)arena.objects.push(o)
    ph.mount(o)
  })
  obj.opened=list[0]
}
export function unstack(arena,obj){
  const {tiers,p,s}=obj
  open(arena,obj,clamp(Math.floor(((obj.touch??p.y)-p.y+s.y*.5)/BOX.high),0,tiers.length-1))
}
// What stood on a thing that has been set loose has nothing under it any more. Of a
// column that has come apart since it was put there, that is the lowest container.
export function unload(arena,obj){
  const next=obj.above.opened??obj.above
  obj.above=null
  if(next.collider)arena.activate(next)
}

// A blast deals with every single container that it can reach. Beyond this share
// of its way the pressure moves nothing that stands still, see shock().
const PUSH=.83
export function openStacks(arena,p,reach){
  const {stacks}=arena.city,far=reach*PUSH
  for(let i=stacks.length-1;i>=0;i--){
    const o=stacks[i]
    // Columns stand along one of the two axes.
    const along=Math.abs(o.q.y)>.5,hx=(along?o.s.z:o.s.x)*.5,hz=(along?o.s.x:o.s.z)*.5
    const dx=Math.max(0,Math.abs(p.x-o.p.x)-hx),dz=Math.max(0,Math.abs(p.z-o.p.z)-hz),dy=Math.max(0,Math.abs(p.y-o.p.y)-o.s.y*.5)
    if(dx*dx+dy*dy+dz*dz<far*far)open(arena,o)
  }
}
