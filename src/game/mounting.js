import {MAT,PITCH} from './common.js'
import {AREAS,CENTRAL,NORTH,landAt} from './world.js'
import {spare} from './spare.js'

// The solver takes longer to learn about a city than the city takes to build.
// So only the old island, Northbank and the bridges are solid when the game
// begins. The colliders of the far shores follow in small slices while it runs,
// the nearest shore first. Nobody can tell: whoever sends a ray there, sets
// something loose there, blows it up or comes close asks here first, and what he
// could meet is made at once.
//
// What waits is a part of the ground, a building, a member of a structure (see
// steelwork.js) or a prop. All of them come through take(): it keeps what stands
// on a far shore and returns true. False means that the caller mounts it now.
const BUDGET=1             // milliseconds a step while the game goes its way, if spare.js has them
const BUSY=.3              // while a building comes down
const HURRY=4              // for a shore that the player heads for or has hit
const COMING=260           // metres from which he heads for a shore
const CLOSE=90             // metres around him where nothing may be missing
export const LOOSE=24      // metres around a body that has been set loose
const SCAN=12              // steps between two looks at the loose bodies
// Rays ask newcomers one by one until the next step, see late-colliders.js.
const MOST=160
// Piers, jetties and quay walls stand up to so many metres outside of the streets.
const OUTSIDE=110

const low=a=>a.mat===MAT.PAVING||a.solid&&a.s.y<.8||
  a.mat===MAT.CONCRETE&&a.s.x>=1&&a.p.y>.25&&a.p.y<1&&a.s.z>1
// Raised walkways, the low plinth in the open plaza, walls at the edge of the land.
export const isGround=a=>low(a)||!!a.solid

function areaOf(x,z){
  const land=landAt(x,z)
  if(land===CENTRAL||land===NORTH)return null
  for(const a of AREAS){
    if(x>a.left*PITCH-OUTSIDE&&x<a.right*PITCH+OUTSIDE&&z>a.top*PITCH-OUTSIDE&&z<a.bottom*PITCH+OUTSIDE)return a
  }
  return null
}

const at={x:0,y:0,z:0,r:0}
const ball=(x,y,z,r)=>{
  at.x=x;at.y=y;at.z=z;at.r=r
  return at
}
// How the colliders of a thing are made, and a ball that it fits into. In this
// order a shore becomes solid.
const kinds={
  // Low ground gives way to craters. What is marked `solid` and taller is a wall.
  ground:{
    make:(ph,a,street)=>low(a)?ph.craters.mount(a,street,true):ph.solid(a.p,a.s,street,a.q),
    ball:a=>ball(a.p.x,a.p.y,a.p.z,a.s.length()*.5)
  },
  // One that has been damaged meanwhile has been meshed already.
  tower:{
    make:(ph,b)=>b.colliders.length||ph.rebuild(b),
    ball:b=>ball(b.x,b.top*.5,b.z,Math.hypot(b.w*.5+2,b.d*.5+2,b.top*.5+8))
  },
  member:{
    make:(ph,m)=>m.collider||!m.standing||ph.mountBridge(m),
    ball:m=>ball(m.p.x,m.p.y,m.p.z,m.s.length()*.5+1)
  },
  prop:{
    make:(ph,o)=>o.collider||o.body||ph.mount(o),
    ball:o=>ball(o.p.x,o.p.y,o.p.z,o.s.length()*.5+2)
  }
}
const order=Object.keys(kinds)
const PROPS=order.indexOf('prop')     // somebody may move them while they wait

// Does a ray of this length come into the box?
function crosses(o,d,max,{low,high},wide){
  let from=0,to=max
  for(let i=0;i<3;i++){
    const p=i?i>1?o.z:o.y:o.x,v=i?i>1?d.z:d.y:d.x,lo=low[i]-wide,hi=high[i]+wide
    if(Math.abs(v)<1e-9){
      if(p<lo||p>hi)return false
      continue
    }
    const t=(lo-p)/v,u=(hi-p)/v
    from=Math.max(from,Math.min(t,u))
    to=Math.min(to,Math.max(t,u))
    if(from>to)return false
  }
  return true
}

// One far shore with everything on it that has no colliders yet.
class Shore{
  constructor(){
    this.lists=order.map(()=>[])
    this.balls=order.map(()=>[])     // four numbers for each of these: a ray asks thousands
    this.low=[Infinity,Infinity,Infinity]
    this.high=[-Infinity,-Infinity,-Infinity]
    this.touched=false
  }
  add(kind,item){
    const {x,y,z,r}=kinds[kind].ball(item),{low,high}=this,i=order.indexOf(kind)
    this.lists[i].push(item)
    this.balls[i].push(x,y,z,r)
    low[0]=Math.min(low[0],x-r);low[1]=Math.min(low[1],y-r);low[2]=Math.min(low[2],z-r)
    high[0]=Math.max(high[0],x+r);high[1]=Math.max(high[1],y+r);high[2]=Math.max(high[2],z+r)
  }
  get empty(){return this.lists.every(a=>!a.length)}
  // Takes one out. The last one gets its place.
  remove(i,k){
    const list=this.lists[i],balls=this.balls[i],item=list[k],end=list.length-1
    list[k]=list[end]
    list.pop()
    for(let n=0;n<4;n++)balls[k*4+n]=balls[end*4+n]
    balls.length=end*4
    return item
  }
  distance({x,y,z}){
    const {low,high}=this
    const u=Math.max(low[0]-x,0,x-high[0]),v=Math.max(low[1]-y,0,y-high[1]),w=Math.max(low[2]-z,0,z-high[2])
    return Math.sqrt(u*u+v*v+w*w)
  }
}

export class Mounting{
  constructor(physics){
    this.physics=physics
    this.street={kind:'ground'}
    this.shores=new Map()
    this.gone=new Set()
    this.open=true     // until the first step. What comes later is solid at once
    this.working=false
    this.ticks=0
  }
  take(kind,item){
    if(!this.open||this.working)return false
    const p=item.p??item,area=areaOf(p.x,p.z)
    if(!area)return false
    let shore=this.shores.get(area)
    if(!shore)this.shores.set(area,shore=new Shore())
    shore.add(kind,item)
    // Whoever walks there needs the height of the boards from the start.
    if(kind==='ground'&&low(item))this.physics.craters.lay(item)
    return true
  }
  // Mounts it now or later. True if it was now.
  add(kind,item){
    if(this.take(kind,item))return false
    if(kind==='ground'&&low(item))this.physics.craters.lay(item)
    this.make(kind,item)
    return true
  }
  // Left the game before its turn came.
  drop(item){this.gone.add(item)}
  make(kind,item){
    if(this.gone.delete(item))return
    this.working=true
    kinds[kind].make(this.physics,item,this.street)
    this.working=false
  }
  // Makes everything on a shore that passes a test now.
  pick(shore,test){
    for(let i=0;i<order.length;i++){
      const list=shore.lists[i],balls=shore.balls[i],kind=order[i]
      // The one that takes a free place comes from the end and has had its test.
      for(let k=list.length-1;k>=0;k--){
        if(i===PROPS){
          const a=kinds.prop.ball(list[k])
          if(!test(a.x,a.y,a.z,a.r))continue
        }else if(!test(balls[k*4],balls[k*4+1],balls[k*4+2],balls[k*4+3]))continue
        this.make(kind,shore.remove(i,k))
      }
    }
  }
  // Something goes on around this place. It has to be complete. After a `hit`
  // the rest of the shore follows soon.
  reach(p,r,hit=false){
    for(const shore of this.shores.values())if(shore.distance(p)<r){
      shore.touched||=hit
      this.pick(shore,(x,y,z,own)=>(x-p.x)**2+(y-p.y)**2+(z-p.z)**2<(r+own)**2)
    }
  }
  // What a ray could meet has to be there before it is cast. `wide` is the half
  // size of a thing that flies along it.
  ray(o,d,max,wide=0){
    for(const shore of this.shores.values())if(crosses(o,d,max,shore,wide)){
      this.pick(shore,(x,y,z,r)=>{
        const u=x-o.x,v=y-o.y,w=z-o.z,along=Math.min(max,Math.max(0,u*d.x+v*d.y+w*d.z))
        return (u-along*d.x)**2+(v-along*d.y)**2+(w-along*d.z)**2<(r+wide)**2
      })
    }
  }
  // Anything that tumbles gets a floor and walls before it is there.
  watch({active,falling}){
    for(const a of active)if(!a.resting)this.reach(a.p,LOOSE+a.s.length()*.5+(a.speedBefore||0)*.3)
    for(const a of falling)this.reach(a.p,LOOSE*2)
  }
  step(arena){
    const eye=arena.viewer
    this.open=false
    if(this.ticks++%SCAN===0)this.watch(arena)
    this.reach(eye,CLOSE)
    let next=null,least=Infinity
    for(const [area,shore] of this.shores){
      if(shore.empty){this.shores.delete(area);continue}
      const d=shore.touched?0:shore.distance(eye)
      if(d<least){least=d;next=shore}
    }
    if(!next)return this.close()
    if(least<COMING)return this.work(next,performance.now()+HURRY)
    const end=spare.open(arena.falling.length?BUSY:BUDGET)
    if(end>spare.from)this.work(next,end)
    spare.close()
  }
  work(shore,end){
    let count=0
    for(const [i,list] of shore.lists.entries())while(list.length){
      this.make(order[i],shore.remove(i,list.length-1))
      if(++count>=MOST||performance.now()>=end)return
    }
  }
  finish(){
    for(const shore of this.shores.values())for(const [i,list] of shore.lists.entries()){
      while(list.length)this.make(order[i],shore.remove(i,list.length-1))
    }
    this.close()
  }
  close(){
    this.shores.clear()
    this.gone.clear()
    this.physics.mounting=null
  }
}
