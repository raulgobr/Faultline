import {Animal,advance} from './livestock-animal.js'

// The dog of the shepherd. It lies where it sees the flock, fetches the sheep that
// have strayed from the others, runs half circles behind them, and barks at whoever
// comes too close to the fence. When it thunders and bangs it runs away barking.
const {hypot,atan2,sin,PI,min,max}=Math
const WIDE=.62           // of its flock that is close enough together
export class SheepDog{
  constructor(system,herd){
    const {luck}=system,f=herd.pasture
    this.system=system
    this.herd=herd
    this.a=new Animal('collie',{luck,x:f.right-6,z:f.bottom-8,yaw:1})
    this.a.pasture=f
    this.a.p.y=system.ground(this.a.p.x,this.a.p.z)
    this.a.sit=1
    this.job='watch'
    this.until=0
    this.target=null
    this.side=1
    this.bark=0
  }
  step(dt,time){
    const {a,system}=this
    if(a.loose||a.dead)return
    a.tick++
    if(a.tick%8===0)this.think(time,8/60)
    this.bark=max(0,this.bark-dt)
    // A bark throws the head up and opens the jaw.
    a.nod=this.bark>.18?.28:0
    a.stance.chew=this.bark>.15?.9:a.stance.chew
    advance(a,dt,time,system.ground)
  }
  think(time,dt){
    const {a,system}=this,{visitor,luck}=system
    if(a.fear>0){
      a.fear=max(0,a.fear-dt/7)
      a.sit=a.lie=0
      a.heading=atan2(a.sx-a.p.x,a.sz-a.p.z)+luck.range(-.3,.3)
      a.want=a.nature.run*(.6+.4*min(1,a.fear))
      system.avoid(a)
      if(luck.roll()<.18)this.woof()
      if(a.fear===0)this.job='back'
      return
    }
    const d=a.away(visitor.x,visitor.z)
    if(visitor.low&&d<17&&this.job!=='fetch')return this.warn(d,luck)
    if(this.job==='warn'){this.job='back';this.until=time+3}
    if(this.job==='fetch')return this.fetch(time,luck)
    if(this.job==='back')return this.rest(time,luck)
    a.look=sin(time*.4)*.5
    if(time>this.until)this.begin(time,luck)
  }
  warn(d,luck){
    const {a,system:{visitor}}=this
    this.job='warn'
    a.sit=a.lie=0
    a.joy=0
    a.turnTo(visitor.x,visitor.z)
    a.look=a.bearing(visitor.x,visitor.z)*.6
    // It comes to meet a stranger, but keeps its distance.
    a.want=d>8?a.nature.trot:d<4?0:.4
    if(d<3.4){a.heading+=PI;a.want=a.nature.trot}
    if(luck.roll()<.3)this.woof()
  }
  woof(){
    if(this.bark>.05)return
    this.bark=.34
    this.system.arena.emit('animalCall',this.a.p.clone(),1,null,this.a)
  }
  begin(time,luck){
    this.job='fetch'
    this.until=time+luck.range(16,30)
    this.target=null
    this.a.sit=this.a.lie=0
  }
  // Behind the one that is farthest from the others, and towards them.
  fetch(time){
    const {a,herd}=this,list=herd.members
    let x=0,z=0,n=0
    for(const b of list)if(!b.out&&!b.loose&&!b.dead){x+=b.p.x;z+=b.p.z;n++}
    if(!n||time>this.until){this.job='back';return}
    x/=n
    z/=n
    let far=0,stray=null
    for(const b of list)if(!b.out&&!b.loose&&!b.dead){
      const d=hypot(b.p.x-x,b.p.z-z)
      if(d>far){far=d;stray=b}
    }
    if(far<Math.sqrt(n)*WIDE*4.2){this.job='back';return}
    if(stray!==this.target){this.target=stray;this.side=(a.p.x-x)*(stray.p.z-z)-(a.p.z-z)*(stray.p.x-x)>0?1:-1}
    const u=(stray.p.x-x)/far,w=(stray.p.z-z)/far,bx=stray.p.x+u*5.5,bz=stray.p.z+w*5.5,d=a.away(bx,bz)
    // In a bow around them, so that they are not driven the wrong way.
    const wide=min(7,d*.35)*this.side
    a.go(bx+w*wide,bz-u*wide,d>5?a.nature.run*.62:a.nature.trot)
    a.down=d<9?.35:0
    herd.driven(a,x,z,time)
    if(this.system.luck.roll()<.03)this.woof()
  }
  rest(time,luck){
    const {a,herd}=this,f=herd.pasture,x=f.right-6,z=f.bottom-8
    if(a.away(x,z)<1.6){
      a.stop()
      a.turnTo(f.x,f.z)
      a.v<.1&&(luck.roll()<.5?a.lie=1:a.sit=1)
      a.chew=1
      this.job='watch'
      this.until=time+luck.range(22,55)
      return
    }
    a.sit=a.lie=a.down=0
    a.go(x,z,a.nature.trot)
  }
}
