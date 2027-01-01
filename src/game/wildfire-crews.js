import {PITCH,vec} from './common.js'
import {stretches} from './street-net.js'
import {CELL} from './terrain.js'

// Fire engines come as near as the streets go. The brigade sees a forest fire as one
// to three fires in `fx.fires`, each on a square in flames that a hose reaches from a
// street. The hoses take strength from those records, and here that puts the square
// out and wets the ground around it. blaze-crews.js does the same for houses.
const MOST=3                // squares that are sprayed at a time
const REACH=33              // metres from the middle of a street, a hose carries 41
const FULL=9,WATER=24       // strength of a record, and what has to be taken until a square is out
const WETS=11               // metres around it that stay wet
const CALL=7,APART=26       // seconds between two calls to the brigade, metres between two squares
const at=vec()
const post=()=>({p:vec(),obj:null,attached:null,r:2.4,life:FULL,duration:FULL,fuel:1e9,next:0,smoke:0,steam:0,
  seen:FULL,check:false,support:0,seed:.37,fed:true,blaze:true,wild:true,k:-1,water:0})

export class Crews{
  constructor(fire){
    this.fire=fire
    this.posts=[]
    this.near=null            // 1 for every square beside a street
    this.calls=0
  }
  // Once, when the first fire burns.
  survey(){
    const {land}=this.fire,near=this.near=new Uint8Array(land.wide*land.deep),r=Math.ceil(REACH/CELL)
    for(const {axis,line,low,high} of stretches)for(let d=low;d<=high;d+=CELL){
      const k=axis?land.at(d,line*PITCH):land.at(line*PITCH,d)
      if(k<0)continue
      for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
        const n=k+j*land.wide+i
        if(n>=0&&n<near.length&&i*i+j*j<=r*r)near[n]=1
      }
    }
  }
  // Twice a second: which squares, and whether anybody has to be called. `seen`: somebody
  // has reported the fire.
  look(seconds,seen=true){
    const {fire,posts}=this,{front,arena}=fire,list=arena.fx?.fires
    if(!list)return
    if(!this.near&&front.count)this.survey()
    for(let i=posts.length-1;i>=0;i--)if(!(front.slot?.[posts[i].k]>=0)&&!(seen&&this.place(posts[i]))){
      const at=list.indexOf(posts[i])
      if(at>=0)list.splice(at,1)
      posts.splice(i,1)
    }
    if(seen&&posts.length<MOST&&front.count){
      const f=post()
      if(this.place(f)){posts.push(f);list.push(f)}
    }
    // Somebody may have cleared the list, when a new city was built for example.
    for(const f of posts)if(!list.includes(f))list.push(f)
    if(!seen||!posts.length||(this.calls-=seconds)>0)return
    this.calls=CALL
    arena.response?.event?.('fire',posts[0].p,6)
  }
  // The strongest square beside a street that is not next to another post.
  place(f){
    const {front,land}=this.fire
    let best=-1,most=.3
    for(let n=0;n<front.count;n++){
      const k=front.k[n]
      if(!this.near[k]||front.power[n]<=most)continue
      if(this.posts.some(o=>o!==f&&(o.p.x-land.x(k))**2+(o.p.z-land.z(k))**2<APART*APART))continue
      most=front.power[n]
      best=k
    }
    f.k=best
    f.water=0
    f.life=FULL
    if(best<0)return false
    land.place(best,f.p)
    f.p.y+=1
    return true
  }
  // Every step, while anybody may be holding a hose.
  step(){
    for(const f of this.posts){
      const took=FULL-f.life
      if(took<=0)continue
      f.life=FULL
      f.water+=took
      if(f.water<WATER)continue
      f.water=0
      this.fire.douse(at.copy(f.p),WETS)
      this.fire.hosed++
    }
  }
  dispose(){
    const list=this.fire.arena.fx?.fires
    for(const f of this.posts){const i=list?.indexOf(f)??-1;if(i>=0)list.splice(i,1)}
    this.posts.length=0
  }
}
