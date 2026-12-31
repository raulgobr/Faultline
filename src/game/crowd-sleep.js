import {vec} from './common.js'
import {settle} from './crowd-folk.js'
import {UNSET} from './crowd-person.js'
import {lighting} from './looks.js'
import {inView} from './spawn-sight.js'

// The world is much larger than what anybody sees of it. People far from the
// player sleep: they are in no list that is worked through every tick, in no
// bin, and are not drawn. They keep who they are and where they stand, and go
// on from there when the player comes back. Nobody falls asleep while something
// is happening to them, and noise wakes everybody it reaches, so the numbers of
// the injured, rescued and evacuated are the same as if all had stayed awake.
// All of this is far beyond the last person who is drawn, which is at 158 m.
// Whoever sleeps wakes up at WAKE metres and dozes off EDGE metres further out.
// Where many people live close together, both move in, down to LEAST.
const WAKE=330,LEAST=210,EDGE=30
// From here on a district that nobody has been to yet gets its people.
const SETTLE=420,BATCH=4
// Ticks between two looks at the sleepers, and until everybody awake has been
// asked. Whoever moves faster than that looks more often.
const LOOK=10,ROUND=60,STRIDE=12,JUMP=60,NEVER=1e9
// At night this share of the people is at home. Within OUT metres they only
// leave the street or come back to it where the player is not looking.
const HOME=.56,OUT=175,CLOSE=60
// Room for those who cannot sleep yet, far away, because something is happening
// to them.
const SPARE=24
const FIELDS=3
// After a jump the closest people wake up first.
const RINGS=[OUT,250,WAKE]

const calm=(a,time)=>a.role==='civilian'&&!(a.panic>0||a.heardAt>0||a.crossing||a.exit||a.evacuating||a.resident||
  a.indoor||a.airborne||a.dead||a.injury||a.down>0||a.limp>0||a.friend||a.partner||a.escort||a.show||a.strip||
  a.carried||a.goal||a.unit||a.tenant||a.recover>0||a.dusted>time||a.transient!==undefined)
// Who goes home early. Two who are out together go together.
const early=a=>a.mate?Math.min(a.trait,a.mate.trait):a.trait

export class Sleep{
  constructor(crowd){
    this.crowd=crowd
    this.list=[]
    // x, z and early() of everybody in the list, side by side. A look at a
    // thousand of them takes about two microseconds.
    this.places=new Float32Array(1024*FIELDS)
    this.eye=vec(NEVER,0,0)
    this.next=0
    this.cursor=0
    this.home=0
    this.reach=WAKE
    // About as many people as the island alone has are awake at a time, and more
    // where the switch of the sandbox asks for it.
    this.usual=crowd.people.length
    this.most=this.usual+SPARE
  }
  step(eye){
    const {crowd}=this
    // Without any districts everybody is close enough to stay awake.
    if(!crowd.districts.length)return
    // Without anybody in the streets, a switch of the sandbox, they sleep on, and new
    // districts wait for their people. Afterwards all is as if the player landed here.
    const {share}=this
    if(!share){
      this.eye.set(NEVER,0,0)
      return
    }
    this.most=Math.round(this.usual*Math.max(1,share))+SPARE
    const moved=eye.distanceTo(this.eye),jump=moved>JUMP,due=moved>STRIDE||crowd.tick>=this.next
    if(due){
      this.next=crowd.tick+LOOK
      this.eye.copy(eye)
      this.home=HOME*(lighting(crowd.arena.look).night??0)
      this.fit()
    }
    this.arrive(eye)
    if(!jump){
      if(due)this.around(eye,this.reach,false)
      this.goodnight(eye,this.reach+EDGE,false)
      return
    }
    // Whoever is left behind makes room for the people of the next place, and
    // where not everybody fits, the closest ones stay up.
    this.reach=WAKE
    this.goodnight(eye,WAKE+EDGE,true)
    if(crowd.people.length+this.within(eye,WAKE)>this.most)this.goodnight(eye,OUT,true)
    for(const reach of RINGS)this.around(eye,reach,true)
  }
  // Share of the ordinary number, see rules-town.js.
  get share(){return this.crowd.arena.rules?.people??1}
  // How many sleep closer than this?
  within({x,z},reach){
    const {places}=this
    let n=0
    for(let i=this.list.length*FIELDS-FIELDS;i>=0;i-=FIELDS)if((places[i]-x)**2+(places[i+1]-z)**2<reach*reach)n++
    return n
  }
  fit(){
    const {length}=this.crowd.people,{most}=this
    if(length>most-SPARE*.5)this.reach=Math.max(LEAST,this.reach-12)
    else if(length<most-SPARE*2)this.reach=Math.min(WAKE,this.reach+6)
  }
  // The first visit to a district. Its people are placed a few at a time, long
  // before anybody could see them.
  arrive(eye){
    for(const d of this.crowd.districts){
      if(d.settled)continue
      const x=Math.max(d.left-eye.x,0,eye.x-d.right),z=Math.max(d.top-eye.z,0,eye.z-d.bottom),far=Math.hypot(x,z)
      if(far<SETTLE)settle(this.crowd,d,far<WAKE?Infinity:BATCH)
    }
  }
  // Is the player unable to see that somebody comes or goes here? `d2` is the
  // square of the distance.
  unseen(p,d2){return d2>OUT*OUT||d2>CLOSE*CLOSE&&!inView(this.crowd.arena,p,p.y+1)}
  goodnight(eye,edge,jump){
    const {crowd,home}=this,{people,time}=crowd
    let looks=1
    for(let n=jump?people.length:Math.ceil(people.length/ROUND);n>0;n--){
      if(this.cursor<=0||this.cursor>people.length)this.cursor=people.length
      if(!this.cursor)return
      const a=people[--this.cursor],d2=a.p.distanceToSquared(eye)
      if(d2<=edge*edge){
        if(early(a)>=home||!calm(a,time))continue
        if(!jump&&(d2<OUT*OUT&&--looks<0||!this.unseen(a.p,d2)))continue
      }else if(!calm(a,time))continue
      this.put(this.cursor)
    }
  }
  put(index){
    const {crowd,list}=this,a=crowd.people[index],o=list.length*FIELDS
    // Those on top of the ordinary number come and go with the player, see rules-town.js.
    if(a.extra){
      crowd.remove(index)
      return
    }
    crowd.people.splice(index,1)
    crowd.unindex(a)
    a.lo=a.hi=UNSET
    if(o>=this.places.length){
      const places=new Float32Array(2*o)
      places.set(this.places)
      this.places=places
    }
    this.places[o]=a.p.x
    this.places[o+1]=a.p.z
    this.places[o+2]=early(a)
    list.push(a)
  }
  // The player is close: everybody around gets up, as long as there is room.
  around({x,y,z},reach,jump){
    const {list,crowd,home}=this,r2=reach*reach-y*y
    let looks=1
    for(let i=list.length-1;i>=0;i--){
      const {places}=this,dx=places[i*FIELDS]-x,dz=places[i*FIELDS+1]-z,d2=dx*dx+dz*dz
      if(d2>=r2||places[i*FIELDS+2]<home)continue
      if(crowd.people.length>=this.most)return
      if(jump||d2>OUT*OUT||--looks>=0&&this.unseen(list[i].p,d2))this.wake(i)
    }
  }
  // Something loud or dangerous happens over there. Whoever is at home does not
  // stand in the street.
  rouse({x,z},reach){
    const {list,places,crowd,home}=this
    if(!this.share)return
    for(let i=list.length-1;i>=0;i--){
      const dx=places[i*FIELDS]-x,dz=places[i*FIELDS+1]-z
      if(dx*dx+dz*dz<reach*reach&&places[i*FIELDS+2]>=home&&crowd.people.length<crowd.maxPeople)this.wake(i)
    }
  }
  wake(i){
    const {crowd,list,places}=this,a=list[i],last=list.pop(),n=list.length
    if(i<n){
      list[i]=last
      for(let k=0;k<FIELDS;k++)places[i*FIELDS+k]=places[n*FIELDS+k]
    }
    a.pending=0
    a.due=a.stall=0
    if(a.motion)a.motion.span=0
    crowd.people.push(a)
    this.look(a)
    crowd.index(a)
  }
  // A ruin may have closed the way in the meantime.
  look(a){
    const {crowd}=this
    if(!crowd.pileCount||!a.from)return
    const {open}=a.from
    if(!crowd.buried(a.p)&&a.dest.open?.length&&open?.includes(a.dest))return
    a.from=null
    a.dest=crowd.nearest(a.p)
    if(crowd.buried(a.p))a.p.copy(a.dest.p)
  }
  get size(){return this.list.length}
}
