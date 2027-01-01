import {ID,MAT as M,TAU,clamp,placed,quat,rot,vec} from '../common.js'
import {pine} from './pinewood-models.js'
import {FLOOR} from './pinewood-plan.js'

// Piles of trunks between stakes. As long as nobody touches it a pile is one
// thing with a few boxes for a collider, so a full yard costs nothing. Once a
// stake is gone or something heavy hits it, the trunks above the slope that is
// left come loose, up to FREE of them at a time. Each is a body of its own, a
// cylinder, and rolls into whatever is in the way. What stays is a smaller pile,
// for the next blow.
const R=.25,LONG=6,STEP=R*2*.866     // metres: radius, length, height of one row on the next
const FREE=16                        // trunks that one blow sets loose
const MOST=56,LEAST=4                // loose ones in all, and how many a new blow gets at least
const HOLD=30                        // kilojoules that a pile takes without a sign
const DENSE=.62                      // tonnes a cubic metre, half dry
const POSTS=[-1.9,1.9],SLIM=vec(.17,3.1,.17) // where the two stakes of a side stand, and their size
const BARK=[0x7a5a42,0x6d5240,0x84634a,0x735640,0x8a6a50]
const lie=rot(0,0,TAU/4)
const trunkHulls=long=>[{p:vec(),s:vec(R*2,long,R*2),q:ID,barrel:true}]

// The trunks of a pile in its own frame: x along them, z across, y=0 the ground.
function layers(wide,rows,rng){
  const logs=[]
  for(let k=0;k<rows;k++){
    const n=wide-k%2-(k>rows-3?k-rows+3:0)
    for(let i=0;i<n;i++)logs.push({p:vec((rng()-.5)*.5,R+k*STEP,(i-(n-1)/2)*R*2),row:k,
      long:LONG*(.93+.1*rng()),color:BARK[Math.floor(rng()*5)],turn:rng()*TAU,name:rng()<.5?'pineLogA':'pineLogB',thick:.94+.06*rng()})
  }
  return logs
}
const drawn=a=>pine(a.name,0,0,0,a.color,M.BARK,ID,[a.thick,a.long/LONG,a.thick])
// One thing out of these trunks, around its own middle.
function heap(logs,p,q){
  const low=vec(Infinity,Infinity,Infinity),high=vec(-Infinity,-Infinity,-Infinity),rows=new Map()
  for(const a of logs){
    low.min(a.p.clone().sub(vec(a.long/2,R,R)))
    high.max(a.p.clone().add(vec(a.long/2,R,R)))
    const row=rows.get(a.row)??{from:Infinity,to:-Infinity,y:a.p.y}
    row.from=Math.min(row.from,a.p.z-R)
    row.to=Math.max(row.to,a.p.z+R)
    rows.set(a.row,row)
  }
  const c=low.clone().add(high).multiplyScalar(.5)
  const parts=logs.flatMap(a=>placed([drawn(a)],a.p.clone().sub(c),lie.clone().multiply(rot(0,a.turn))))
  const hulls=[...rows.values()].map(({from,to,y})=>({p:vec(0,y,(from+to)/2).sub(c).setX(0),s:vec(LONG*.97,R*2,to-from),q:ID}))
  return {kind:'logs',logs,base:p,p:c.clone().applyQuaternion(q).add(p),q:q.clone(),s:high.sub(low),parts,hulls,hold:HOLD,mass:logs.length*.75,
    middle:c,spill:(arena,obj)=>spill(arena,obj)}
}
// Two `stakes` at each side keep it together. Each pair is a prop of its own.
export function pile(kit,x,z,{turn=0,wide=8,rows=6,floor=FLOOR,stakes=true}={}){
  const q=rot(0,turn),o=heap(layers(wide,rows,kit.rng),vec(x,floor,z),q)
  kit.city.props.push(o)
  o.stakes=[]
  if(stakes)for(const s of [-1,1]){
    const at=vec(0,0,s*(wide*R+.12)).applyQuaternion(q)
    const post=kit.prop('stake',x+at.x,z+at.z,vec(3.97,3.1,.17),POSTS.map(u=>pine('pineStake',u,0,0,0xb08a5c)),q,null,floor-.02)
    post.hulls=POSTS.map(u=>({p:vec(u,0,0),s:SLIM,q:ID}))
    post.mass=.11
    post.side=s
    post.pile=o
    post.spill=stakeGone
    o.stakes.push(post)
  }
  ;(kit.city.logs??=[]).push(o)
  return o
}

// ---- the yard while the game runs ----
const loose=arena=>arena.trunks??=[]
export function trunk(arena,a,p,q,o={}){
  return Object.assign(o,{kind:'log',p,q,s:vec(R*2,a.long,R*2),parts:[drawn(a)],hulls:trunkHulls(a.long),mass:Math.PI*R*R*a.long*DENSE*a.thick,
    logs:null,spill:null,hold:undefined,stakes:null,rooted:false,trunk:true})
}
// Room for `n` more: those that lie still furthest away go first. One that is
// still rolling has to go only if there would be none left for the new ones.
function room(arena,n){
  const list=loose(arena).filter(o=>o.body),eye=arena.viewer
  arena.trunks=list
  let space=MOST-list.length
  if(space>=n)return n
  const far=o=>(eye?o.p.distanceToSquared(eye):0)+(o.body.isSleeping()?1e6:0)
  for(const o of list.slice().sort((a,b)=>far(b)-far(a))){
    if(space>=n||space>=LEAST&&!o.body.isSleeping())break
    arena.remove(o)
    list.splice(list.indexOf(o),1)
    space++
  }
  return Math.min(n,space)
}
const way=vec(),roll=vec()
// Takes the trunks off the pile that nothing holds any more. `o` itself becomes
// one of them: whoever hit it can push it. `lean` is the side that gave way, in
// the frame of the pile, 0 for a blow from above.
export function spill(arena,o,lean=o.lean??0,most=FREE){
  const {logs,base,q,collider}=o,ph=arena.physics,yard=arena.city.logs
  o.spill=null
  if(collider){ph.release(collider);o.collider=null}
  const count=room(arena,Math.min(most,logs.length)),rank=a=>a.p.y+lean*a.p.z*.95
  const order=logs.slice().sort((a,b)=>rank(b)-rank(a)),rest=order.slice(count),free=order.slice(0,count)
  if(yard?.includes(o))yard.splice(yard.indexOf(o),1)
  if(rest.length){
    const next=heap(rest,base,q)
    next.stakes=o.stakes?.filter(a=>!a.active)??[]
    for(const a of next.stakes)a.pile=next
    yard?.push(next)
    arena.objects.push(next)
    ph.mount(next)
  }else if(o.stakes)for(const a of o.stakes)a.pile=null
  const list=loose(arena)
  free.forEach((a,i)=>{
    const p=a.p.clone().applyQuaternion(q).add(base),turn=q.clone().multiply(lie).multiply(rot(0,a.turn))
    const one=trunk(arena,a,p,turn,i?{}:o)
    if(i)arena.objects.push(one)
    ph.mount(one)
    list.push(one)
    if(!i)return
    one.unpaid=!!arena.unpaid
    arena.activate(one)
    setOff(one,q,lean||Math.sign(a.p.z)||1,arena)
  })
  arena.emit('logsRoll',o.p.clone(),clamp(free.length*.4,2,7),null,o)
  return free.length
}
// It starts to roll down the side.
function setOff(one,q,lean,arena){
  const {body}=one
  if(!body)return
  way.set(0,.3,lean*arena.range(1.1,3)).applyQuaternion(q)
  roll.set(lean*arena.range(3,8),0,0).applyQuaternion(q)
  body.setLinvel(way,true)
  body.setAngvel(roll,true)
  body.setAngularDamping(.34)
  body.setLinearDamping(.03)
}
// The two of a pair fall each for itself. `post` stays the first of them.
function apart(arena,post){
  const {parts,p,q,collider}=post,ph=arena.physics
  if(collider){ph.release(collider);post.collider=null}
  const [,other]=POSTS.map((u,i)=>{
    const a=parts[i],o=Object.assign(i?{kind:'stake',unpaid:!!arena.unpaid}:post,{p:vec(u,0,0).applyQuaternion(q).add(p),q:q.clone(),s:SLIM.clone(),
      parts:[{...a,p:a.p.clone().setX(a.p.x-u)}],hulls:[{p:vec(),s:SLIM,q:ID}],mass:.055,spill:null,pile:null})
    if(i)arena.objects.push(o)
    ph.mount(o)
    return o
  })
  arena.activate(other)
}
// A pair of stakes has broken: its side of the pile is open.
function stakeGone(arena,post){
  const o=post.pile
  apart(arena,post)
  if(!o?.logs||!o.spill)return
  o.lean=post.side
  o.stakes.splice(o.stakes.indexOf(post),1)
  arena.activate(o)
}
// The pressure of a blast comes before the push that shock() gives to all that
// is loose, so the trunks have to be free by then.
export function blastYard(arena,p,reach){
  const yard=arena.city.logs
  if(!yard?.length)return
  const far=reach*.83
  for(let i=yard.length-1;i>=0;i--){
    const o=yard[i]
    if(!o?.spill)continue
    way.copy(p).sub(o.p).applyQuaternion(quat().copy(o.q).conjugate())
    const dx=Math.max(0,Math.abs(way.x)-o.s.x*.5),dy=Math.max(0,Math.abs(way.y)-o.s.y*.5),dz=Math.max(0,Math.abs(way.z)-o.s.z*.5)
    if(dx*dx+dy*dy+dz*dz>=far*far)continue
    o.lean=clamp(Math.sign(way.z)*Math.min(1,Math.abs(way.z)/(o.s.z*.5)),-1,1)
    arena.activate(o)
  }
}
