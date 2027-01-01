import {UP,clamp,quat,vec} from '../common.js'

// The bell of the chapel on its yoke. It swings when somebody tolls it, when a shot hits
// it and when an explosion leans on it, and it sounds wherever it turns back. While it
// hangs it is drawn here. Once the belfry breaks its member has it, tilted as it hung,
// and it clangs on everything that it meets on the way down.
const PULL=13,DRAG=.3                 // a bell of this size swings once in 1.7 seconds
const TOLL=.95,ROPE=2.3               // radians that the rope swings it, and how hard it pulls
const RIM=.34                         // radians from which the clapper reaches the rim
const APART=.09                       // seconds between two blows
const REACH=90                        // metres from which an explosion moves it
const BUMP=3.2                        // metres per second lost at once when it strikes something
const FAR=420
const X=vec(1,0,0),spin=quat(),way=vec()

export class Bell{
  constructor(s,{id,at}){
    const m=s.ids.get(id),[bell,...yoke]=m.parts
    Object.assign(this,{s,m,at,angle:0,speed:0,rope:false,hp:m.hp,quiet:0,clangs:0,fell:0})
    this.p=at.clone().applyQuaternion(s.q).add(s.p)
    this.q=quat()
    this.side=vec(0,0,1).applyQuaternion(s.q)      // the way that it swings
    this.model=[{...bell,p:bell.p.clone().sub(at)}]
    let parts=yoke,whole=null
    Object.defineProperty(m,'parts',{enumerable:true,get:()=>m.standing?parts:whole??=[...parts,...this.still()],set(list){if(m.standing)parts=list;else whole=list}})
  }
  get hangs(){return this.m.standing}
  still(){
    const q=quat().setFromAxisAngle(X,this.angle)
    return this.model.map(a=>({...a,p:a.p.clone().applyQuaternion(q).add(this.at),q:q.clone().multiply(a.q)}))
  }
  step(dt,arena){
    if(!this.m.standing){
      if(this.clangs<4)this.tumble(arena)
      return
    }
    if(this.m.hp<this.hp){
      this.hit(arena,clamp((this.hp-this.m.hp)/30,.35,1))
      this.hp=this.m.hp
    }
    if(!this.rope&&Math.abs(this.angle)<.003&&Math.abs(this.speed)<.01)return
    const before=this.speed,height=.5*this.speed**2+PULL*(1-Math.cos(this.angle))
    let pull=-PULL*Math.sin(this.angle)-DRAG*this.speed
    // Whoever holds the rope pulls with the bell until it swings far enough.
    if(this.rope&&height<PULL*(1-Math.cos(TOLL)))pull+=this.speed<0?-ROPE:ROPE
    this.speed+=pull*dt
    this.angle+=this.speed*dt
    if(before*this.speed<0&&Math.abs(this.angle)>RIM)this.sound(arena,clamp(Math.abs(this.angle)/TOLL,.4,1))
  }
  sound(arena,power,p=this.p){
    if(arena.time<this.quiet)return
    this.quiet=arena.time+APART
    arena.emit('churchBell',p.clone(),power,UP,this.m)
  }
  hit(arena,power){
    this.speed+=power*1.5*(this.speed<0?-1:1)
    this.sound(arena,power)
  }
  // The pressure of an explosion, `size` metres wide.
  push(arena,p,size){
    if(!this.m.standing)return
    const d=way.copy(this.p).sub(p).length()
    if(d>REACH)return
    const power=clamp(size*5/(d+5),0,3.4),along=way.dot(this.side)
    if(power<.12)return
    this.speed+=along<0?-power:power
    if(power>1.2)this.sound(arena,clamp(power/3,.4,1))
  }
  tumble(arena){
    const w=this.m.wreck
    if(!w?.body){
      if(!this.clangs++)this.sound(arena,1)
      return
    }
    const {x,y,z}=w.body.linvel(),v=Math.hypot(x,y,z)
    if(!this.clangs||this.fell-v>BUMP){
      this.clangs++
      this.sound(arena,clamp(.5+v/16,.5,1.2),w.p)
    }
    this.fell=v
  }
  draw(scene,castShadows){
    if(!this.m.standing)return
    // The view is asked about places as seen from the eye.
    const {eye}=scene,x=this.p.x-eye.x,y=this.p.y-eye.y,z=this.p.z-eye.z,d=x*x+y*y+z*z
    if(d>FAR*FAR||d>400&&!scene.visible(x,y,z,2.4))return
    this.q.copy(this.s.q).multiply(spin.setFromAxisAngle(X,this.angle))
    const model=scene.model(this.model)
    if(castShadows&&d<140*140)scene.shadowObjects.place(model,this.p,this.q)
    ;(scene.closeTo(d,1)?scene.moving.close??scene.moving:scene.moving).place(model,this.p,this.q)
  }
}
