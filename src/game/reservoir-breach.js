import {vec,UP} from './common.js'
import {LEVEL,ROWS,STEP,round} from './reservoir-plan.js'
import {giveWay} from './steelwork-fall.js'
import {groundAt} from './world.js'

// How the wall goes: cracks run over the blocks around the worst one, water comes
// through them in jets, and after some seconds the middle bursts from there to both
// sides, block after block, thrown down the valley by the lake behind it. The ends
// in the rock stay, torn.
const WIDE=3                    // columns to both sides of the middle that go
const SHOULDER=3                // and from this lift on one more
const SPREAD=.5                 // seconds between two spells of cracking
const LASTS=2.6                 // seconds that the wall takes to go
const CLEAR=.95,LOWEST=4.6      // seconds until a block has left the gap, metres over the ground where it may not wait
const JETS=9
const HOLE=[1.9,1.5]            // jets through a hole where a block was

const down=vec(),axis=vec()
export class Breach{
  constructor(reservoir){
    this.reservoir=reservoir
    this.clock=0
    this.queue=[]
    this.flying=[]              // blocks on their way out of the gap
  }
  // A leak or two long before it is serious.
  leak(){
    const {jets,worst}=this.reservoir
    if(!jets.length&&ROWS[worst.row]<LEVEL-4)this.jet(worst,.35)
  }
  jet(b,size){
    const r=this.reservoir,{arena}=r,p=r.faceOf(b)
    p.y=Math.min(p.y+arena.range(-2,2),LEVEL-3)
    p.x+=arena.range(-2.5,2.5)
    const dir=round(b.k*STEP,-1).setY(arena.range(-.1,.18)).normalize()
    r.jets.push({p,dir,size,k:b.k,row:b.row,since:r.time})
  }
  begin(){
    this.clock=0
    for(let i=0;i<3;i++)this.widen()
  }
  // Through every hole comes as much as fits, and the wall does not last long then.
  pour(seconds){
    const r=this.reservoir
    r.left=Math.min(r.left,seconds)
    for(const b of r.blocks){
      if(b.m.standing||b.poured||ROWS[b.row]>=r.level-1)continue
      b.poured=true
      for(const size of HOLE)this.jet(b,size)
    }
  }
  // The crack grows from the worst place to all sides.
  widen(){
    const r=this.reservoir,{worst,arena,jets,blocks}=r
    const near=blocks.filter(b=>b.m.standing&&Math.abs(b.k-worst.k)<=3&&Math.abs(b.row-worst.row)<=2&&Math.abs(b.k)<=WIDE+1)
    if(!near.length)return
    const b=near[Math.floor(arena.random()*near.length)]
    b.m.hp=Math.max(b.m.maxHp*.12,b.m.hp-b.m.maxHp*.34)
    r.clock=1
    if(jets.length<JETS&&ROWS[b.row]<LEVEL-4)this.jet(b,.6+arena.random()*.6)
    arena.emit('steelGroan',r.faceOf(b),7,UP,null)
  }

  step(dt){
    const r=this.reservoir
    this.land()
    if(r.state==='running')return
    if(r.state==='breaking')return this.fall()
    r.left-=dt
    this.clock+=dt
    if(this.clock>SPREAD){
      this.clock=0
      this.widen()
    }
    if(r.left<=0)this.open()
  }
  open(){
    const r=this.reservoir,{arena,blocks}=r,first=Math.max(-2,Math.min(2,r.worst.k)),since=r.time
    this.queue=blocks.filter(b=>b.m.standing&&(b.row>0&&Math.abs(b.k)<=WIDE||b.row>=SHOULDER&&Math.abs(b.k)<=WIDE+1))
      .map(b=>({b,at:since+LASTS*Math.min(1,(Math.abs(b.k-first)*.62+Math.abs(b.row-r.worst.row)*.34+arena.random()*.7)/5)}))
      .sort((a,b)=>b.at-a.at)
    r.burst()
    r.jets.length=0
  }
  fall(){
    const r=this.reservoir,{queue}=this
    let changed=false
    while(queue.length&&queue[queue.length-1].at<=r.time){
      const {b}=queue.pop()
      if(b.m.standing){
        this.throwOut(b)
        changed=true
      }
    }
    if(changed){
      r.look()
      r.field.open(r.sill)
    }
    if(!queue.length)r.state='running'
  }
  // An arch holds its own stones: a block that is pushed out would wedge itself between
  // its neighbours. So it touches nothing until it is out in the valley.
  land(){
    const {arena}=this.reservoir
    this.flying=this.flying.filter(({w,at})=>{
      if(!w.body||!w.colliders)return false
      if(at>arena.time&&w.p.y>groundAt(w.p.x,w.p.z)+LOWEST)return true
      arena.physics.regroup(w)
      return false
    })
  }
  // One block, and what it carried, goes with the water.
  throwOut({m,k,row}){
    const {arena,dam}=this.reservoir,sys=arena.structures,p=m.p.clone()
    round(k*STEP,-1,0,down)
    sys.dismount(m)
    for(const w of giveWay(sys,dam,{p,dir:down.clone()},m)){
      if(!w.body)continue
      w.hinge=null
      w.body.setGravityScale(1,true)
      for(const c of w.colliders??[])c.setCollisionGroups(0)
      this.flying.push({w,at:arena.time+CLEAR})
      const push=w.members[0]===m?1:.55,v=arena.range(9,15)*push
      w.body.setLinvel({x:down.x*v+arena.range(-2,2),y:arena.range(.5,4)*push,z:down.z*v},true)
      w.body.setAngvel(axis.set(down.z,0,-down.x).multiplyScalar(arena.range(.2,1.3)).add(arena.scatter(.35)),true)
    }
    if(row%2===0||k%2===0)arena.emit('steelBreak',p,8,down.clone(),m)
  }
}
