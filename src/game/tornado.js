import {clamp,vec} from './common.js'
import {WATER,inWorld,onLand} from './world.js'
import {surfaceUnder} from './terrain-contact.js'
import {breakWindows,dropCornice,dropTank,giveWay,sideTowards,soundness,stripRoof,tearFacade,tumbling} from './disaster-harm.js'
import {Catch} from './tornado-catch.js'
import {axisAt,gale,radiusAt} from './tornado-wind.js'
import {unroof} from './timber.js'
import {inputLabel} from './input-names.js'

// A tornado. It forms far out, if possible over the water, walks towards the
// player at 10 to 16 metres a second, passes beside them after half a minute
// and goes on through the city until it breaks up. What lies loose goes with
// it (tornado-catch.js), people and the player are pulled along, and the
// buildings that it touches lose glass, front and roof.
const SECONDS=70
const FORMS=6,FADES=7             // seconds until it stands, and to break up
const PASSES=27                   // seconds until it goes by
const SLOW=10,FAST=16             // metres a second
const BESIDE=[24,40]              // metres between its middle and the player
const FALLS=6                     // buildings that it brings down at most
const LIGHT=6                     // storeys of a house that it takes apart
const LIFTED=16                   // people in the air at once
const HIGH=80                     // metres up to which it tears at a front
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const names=['north','northwest','west','southwest','south','southeast','east','northeast']
// The part of the city that somebody at `eye` sees it come from.
export function quarter(eye,p){
  const turn=Math.atan2(-(p.x-eye.x),-(p.z-eye.z))
  return names[(Math.round(turn/(Math.PI/4))+8)%8]
}

export class Tornado{
  constructor(arena,player,{seconds=SECONDS,force=1,at,passes=PASSES,wide}={}){
    this.kind='tornado'
    this.arena=arena
    this.player=player
    this.seconds=seconds
    this.force=force
    this.age=0
    this.time=0
    this.power=0
    this.full=(wide??arena.range(25,40))*.5
    this.r=this.full*.5
    this.wet=0
    this.lean=vec()
    this.v=vec()
    this.drift=vec()             // how the wind moves the player
    this.heart=0                 // seconds that the player has spent in the funnel
    this.free=0
    this.speed=13
    this.fallen=0
    this.lifted=0
    this.due={roofs:0,wall:0,units:0,crowd:0,cars:0,spray:0,near:0}
    this.near=[]
    this.touched=new Map()
    this.phase=arena.range(0,6)
    this.route(at,passes)
    this.catch=new Catch(arena,this)
    this.raise=a=>this.lift(a)
    this.warn=a=>this.scare(a)
    // Read by the renderer, see src/render/twister.js.
    this.funnel=this
  }
  get left(){return Math.max(0,this.seconds-this.age)}
  get eye(){return this.player?.eye??this.arena.viewer??middle}

  // Where it begins, where it goes by, and where it goes from there.
  route(at,passes){
    const {arena,eye}=this,look=this.player?.dir,far=this.speed*passes
    let best=null,most=-Infinity
    for(let i=0;i<16;i++){
      const turn=(i+arena.random()*.7)*Math.PI/8,x=eye.x+Math.sin(turn)*far,z=eye.z+Math.cos(turn)*far
      if(!inWorld(x,z,30))continue
      const seen=look?(look.x*Math.sin(turn)+look.z*Math.cos(turn)):0
      const worth=arena.random()*.5+(onLand(x,z)?0:.8)+seen*.7
      if(worth>most){most=worth;best={x,z}}
    }
    best=at??best??{x:clamp(eye.x+far,-700,700),z:clamp(eye.z,-600,600)}
    this.p=vec(best.x,surfaceUnder(null,best.x,best.z),best.z)
    const dx=eye.x-best.x,dz=eye.z-best.z,d=Math.hypot(dx,dz)||1
    this.side=(arena.random()<.5?-1:1)*(arena.range(...BESIDE)+Math.max(0,this.full-13))
    this.heading=Math.atan2(dx,dz)
    this.pass=vec(eye.x-dz/d*this.side,0,eye.z+dx/d*this.side)
    this.passed=false
    this.exit=vec()
  }
  // Where it wanders next: over land as long as there is any, for it would play
  // out over the harbour where nothing stands, and not across the player again.
  wander(){
    const {arena,p,eye,heading,r}=this
    let most=-Infinity
    for(let i=0;i<14;i++){
      const bend=arena.range(-1.6,1.6),far=arena.range(130,260),dx=Math.sin(heading+bend),dz=Math.cos(heading+bend)
      const along=clamp((eye.x-p.x)*dx+(eye.z-p.z)*dz,0,far),gap=Math.hypot(p.x+dx*along-eye.x,p.z+dz*along-eye.z)
      let worth=arena.random()-Math.abs(bend)*.35-Math.max(0,r+34-gap)*.2
      if(!inWorld(p.x+dx*far,p.z+dz*far,60))worth-=6
      for(let k=1;k<=4;k++)if(onLand(p.x+dx*far*k/4,p.z+dz*far*k/4))worth+=.8
      if(worth>most){most=worth;goal.set(p.x+dx*far,0,p.z+dz*far)}
    }
    this.exit.copy(goal)
  }
  begin(){
    const {arena,eye}=this
    arena.emit('tornadoStart',this.p.clone(),this.r)
    this.tell('TORNADO',`It comes from the ${quarter(eye,this.p)}: hold on with ${inputLabel('KeyQ')}`,'bad')
  }
  stop(){
    this.catch.letGo()
    this.touched.clear()
    this.near.length=0
    this.arena.emit('tornadoEnd',this.p.clone(),this.r)
    if(this.left<=0)this.tell('The tornado breaks up','Everything that it carried falls down now','good')
  }
  tell(text,sub,tone){this.arena.emit('notice',this.p.clone(),1,null,{text,sub,tone})}
  card(){
    const d=this.distance(),closing=(this.eye.x-this.p.x)*this.v.x+(this.eye.z-this.p.z)*this.v.z>0
    return {title:'TORNADO',text:d<12?'Right here. Hold on':`${Math.round(d/10)*10} m, ${closing?'coming closer':'moving away'}`,
      tone:closing||d<60?'bad':'warn'}
  }
  distance(){return Math.max(0,Math.hypot(this.eye.x-this.p.x,this.eye.z-this.p.z)-this.r)}
  marks(add){add(mark.copy(this.p).setY(this.p.y+34),'Tornado','bad')}

  step(dt){
    this.age+=dt
    this.time+=dt
    if(this.age>=this.seconds)return false
    this.power=this.force*smooth(0,FORMS,this.age)*smooth(0,FADES,this.left)
    this.r=this.full*(.42+.58*this.power)
    this.walk(dt)
    this.catch.step(dt)
    this.pull(dt)
    this.people()
    const turn=this.turn=((this.turn??0)+1)%5
    if(turn===0)this.wear()
    else if(turn===1)this.forces()
    else if(turn===2)this.alarm()
    else if(turn===3)this.water()
    else if(this.power>.35&&this.ready('roofs',.35))unroof(this.arena,this.p,this.r+4,this.power)
    return true
  }
  walk(dt){
    const {p,pass,eye,v,age}=this
    // It follows somebody who runs for a while, and then keeps its course, so
    // that there is time to get out of its way.
    if(age<PASSES*.5){
      const dx=pass.x-p.x,dz=pass.z-p.z,d=Math.hypot(dx,dz)||1,ease=1-Math.exp(-dt*.5)
      pass.x+=(eye.x-dz/d*this.side-pass.x)*ease
      pass.z+=(eye.z+dx/d*this.side-pass.z)*ease
    }
    const aim=this.passed?this.exit:pass
    let near=Math.hypot(aim.x-p.x,aim.z-p.z)
    if(near<20||!this.passed&&(pass.x-p.x)*Math.sin(this.heading)+(pass.z-p.z)*Math.cos(this.heading)<14){
      this.passed=true
      this.wander()
      near=130
    }
    const to=this.passed?this.exit:pass,want=Math.atan2(to.x-p.x,to.z-p.z)
    const sway=Math.sin(age*.61+this.phase)*.42*clamp(near/160-.2,0,1)
    this.heading=wrap(this.heading+clamp(wrap(want+sway-this.heading),-1,1)*dt*.85)
    this.speed=(SLOW+FAST)*.5+(FAST-SLOW)*.5*Math.sin(age*.33+this.phase*2)
    v.set(Math.sin(this.heading)*this.speed,0,Math.cos(this.heading)*this.speed)
    p.x+=v.x*dt
    p.z+=v.z*dt
    const wet=!onLand(p.x,p.z),ease=1-Math.exp(-dt*1.6)
    p.y+=((wet?WATER:surfaceUnder(null,p.x,p.z))-p.y)*ease
    this.wet+=(Number(wet)-this.wet)*ease
    // The upper end trails behind and swings round.
    const swing=age*.21+this.phase
    this.lean.x+=(-v.x*1.5+Math.sin(swing)*24-this.lean.x)*ease*.4
    this.lean.z+=(-v.z*1.5+Math.cos(swing)*24-this.lean.z)*ease*.4
  }
  ready(name,pause){
    if(this.age<this.due[name])return false
    this.due[name]=this.age+pause
    return true
  }

  // --- buildings ----------------------------------------------------------------
  wear(){
    const {arena,p,r,near,power}=this
    if(power<.35)return
    if(this.ready('near',.6)){
      near.length=0
      for(const b of arena.city.towers){
        if(b.rows.length&&!b.landmark&&Math.abs(b.x-p.x)<b.w*.5+r+9&&Math.abs(b.z-p.z)<b.d*.5+r+9)near.push(b)
      }
    }
    if(!near.length||!this.ready('wall',.22))return
    const b=near[Math.floor(arena.random()*near.length)]
    if(!b.rows.length||b.failure||b.crushing?.size)return
    const hits=(this.touched.get(b)??0)+1
    this.touched.set(b,hits)
    if(this.finish(b,hits))return
    const way=sideTowards(b,p,side),up=arena.range(3,Math.max(4,Math.min(HIGH,b.top*.96)))
    const at=vec(b.x+way.x*b.w*.5,b.base+up,b.z+way.z*b.d*.5)
    const along=way.x?'z':'x',half=(way.x?b.d:b.w)*.5
    at[along]=clamp(p[along]+arena.range(-r,r),b[along]-half,b[along]+half)
    // New collision shapes for a front that has lost bays are the dearest part
    // of all this, about one a second. Glass costs next to nothing.
    const chance=arena.random()
    if(chance<.56)breakWindows(arena,b,at,way,arena.range(6,11),9)
    else if(chance<.8)tearFacade(arena,b,at,way,b.residential?4:2+Math.floor(arena.random()*2))
    else if(b.top<150)(chance<.86?dropTank(arena,b,7):chance<.93?stripRoof(arena,b,4):dropCornice(arena,b,way,6.5))??breakWindows(arena,b,at,way,8,9)
  }
  // Weakened buildings fall, and light houses are taken apart.
  finish(b,hits){
    const {arena,p,r}=this
    if(this.fallen>=FALLS||tumbling(arena)>1||arena.inside?.tower===b)return false
    const light=b.residential&&b.rows.length<=LIGHT,sound=soundness(b)
    if(!(light?hits>2:hits>1&&sound<.8))return false
    if(Math.abs(b.x-p.x)>b.w*.5+r||Math.abs(b.z-p.z)>b.d*.5+r)return false
    let f=0
    if(light)f=Math.min(b.rows.length-1,Math.floor(arena.random()*2))
    else b.rows.forEach((row,i)=>{if(row.load/row.capacity<=sound+1e-6)f=i})
    if(!giveWay(arena,b,f,sideTowards(b,p,side)))return false
    this.fallen++
    return true
  }

  // --- people ---------------------------------------------------------------------
  alarm(){
    const {arena,p}=this,{crowd}=arena
    if(this.power<.2)return
    if(crowd?.nearby&&this.ready('crowd',.45))crowd.nearby(p,this.r+75,this.warn)
    // Drivers see it coming, and nobody turns into the streets around it.
    if(this.ready('cars',1.5)&&onLand(p.x,p.z))arena.alarm?.hear('blast',p,12)
  }
  scare(a){
    if(a.role==='civilian'&&!a.indoor&&!(a.panic>2))this.arena.crowd.alarm(a,this.p)
  }
  people(){
    const {crowd}=this.arena
    this.lifted=0
    if(crowd?.nearby&&this.power>.4)crowd.nearby(this.p,this.r+10,this.raise)
  }
  // They are swept off their feet and carried a few metres high, not more.
  lift(a){
    if(a.indoor||a.ragdoll||a.dead||this.lifted>=LIFTED)return
    const {arena,p,r,v,power}=this,dx=a.p.x-p.x,dz=a.p.z-p.z,d=Math.max(.5,Math.hypot(dx,dz)),blow=gale(d,r)*power
    if(d>r+9||a.p.y-p.y>26)return
    this.lifted++
    if(!(a.panic>0))arena.crowd.alarm(a,p)
    arena.score?.excuse?.(a)
    const x=dx/d,z=dz/d,high=p.y+2.4+4.4*(a.trait??.5),pull=clamp((r*.95-d)*1.3,-9,7)
    wish.set(v.x+z*15*blow+x*pull,clamp((high-a.p.y)*1.7,-5,7),v.z-x*15*blow+z*pull)
    a.airborne=true
    a.due=0
    a.v.lerp(wish,.055)
  }
  // The player is pulled in and thrown out again. The grapple holds, walls
  // give shelter, and nobody is hurt by the wind itself.
  pull(dt){
    const {player,arena,drift,p,r,v}=this,eye=player?.eye
    if(!eye||arena.indoors?.ride?.holding)return
    const craft=player.craft
    let blow=0
    axisAt(this,clamp(eye.y-p.y,0,HIGHEST),axis)
    const dx=eye.x-axis.x,dz=eye.z-axis.z,d=Math.max(.5,Math.hypot(dx,dz)),edge=Math.max(r,radiusAt(this,eye.y-p.y))
    this.free=Math.max(0,this.free-dt)
    if(!this.free&&eye.y-p.y<HIGHEST+30)blow=this.power*(1-smooth(edge*1.05,edge+32,d))
    if(player.tether)blow*=.14
    if(arena.inside)blow*=.12
    if(craft)return this.shove(craft,dx/d,dz/d,blow,dt)
    const x=dx/d,z=dz/d
    if(blow>.004){
      const swirl=15*blow,inward=clamp((d-edge*.7)*.8,-5,11)*blow,under=1-smooth(edge*1.1,edge*1.55,d)
      wish.set(z*swirl-x*inward+v.x*.55*blow,9*blow*under*clamp((46-eye.y+p.y)/14,0,1),-x*swirl-z*inward+v.z*.55*blow)
    }else wish.set(0,0,0)
    drift.lerp(wish,1-Math.exp(-dt*(blow>.004?2.6:1.1)))
    this.heart=d<edge*1.3?this.heart+dt*blow:Math.max(0,this.heart-dt)
    if(this.heart>1.9){
      // Out it goes, in a high arc, and it is over for a while.
      this.heart=0
      this.free=6
      drift.set(z*24+x*13,13,-x*24+z*13)
      arena.emit('thrown',eye.clone(),1)
    }
    if(drift.lengthSq()<.02)return
    arena.physics.move(eye,step.copy(drift).multiplyScalar(dt))
    // On foot the fall begins when the wind lets go, not before.
    if(drift.y>.8)player.velocity.y=Math.max(player.velocity.y,-1.2)
    if(drift.y>2)player.grounded=false
  }
  // Whoever sits in something heavy is pushed about.
  shove(craft,x,z,blow,dt){
    this.drift.set(0,0,0)
    const body=craft.obj?.body
    if(blow<.02||!body?.isDynamic?.())return
    const mass=craft.obj.mass||2,rate=dt*blow*clamp(9/Math.max(1,mass),.3,5)
    body.linvel(now)
    now.x+=(z*2.4-x)*rate
    now.z+=(-x*2.4-z)*rate
    body.setLinvel(now,true)
  }

  // --- forces ----------------------------------------------------------------------
  forces(){
    const {arena,p,r,power}=this,{response}=arena
    if(!response?.units||power<.4||!this.ready('units',.3))return
    for(const u of response.units){
      if(u.hp<=0||u.failing)continue
      const y=u.p.y-p.y
      axisAt(this,Math.max(0,y),axis)
      const d=Math.hypot(u.p.x-axis.x,u.p.z-axis.z)
      if(u.kind==='helicopter'){
        if(y<210&&d<radiusAt(this,y)+16)response.loseControl(u,step.set((u.p.z-axis.z)/d,0,-(u.p.x-axis.x)/d))
        continue
      }
      if(y>8||d>r+7)continue
      u.holdUntil=Math.max(u.holdUntil||0,arena.time+2)
      // A tank only rattles. What is lighter does not stay on its wheels, and
      // once it is a wreck the funnel takes it along.
      if(u.kind!=='tank')response.damage(u,u.p.clone(),(u.kind==='apc'?16:34)*power,step.set((u.p.z-p.z)/d,.2,-(u.p.x-p.x)/d).clone().normalize())
    }
  }
  water(){
    const {arena,p,r,wet}=this
    if(wet<.4||!this.ready('spray',.3))return
    const turn=arena.range(0,6.28),at=vec(p.x+Math.cos(turn)*r*.8,WATER,p.z+Math.sin(turn)*r*.8)
    if(!onLand(at.x,at.z))arena.emit('splash',at,arena.range(2,4.4)*this.power)
    for(const boat of arena.boats??[]){
      if(!boat.afloat||Math.hypot(boat.p.x-p.x,boat.p.z-p.z)>r+14+boat.s.x*.5)continue
      boat.loose=true
      boat.spin.x+=arena.range(-.12,.12)*(boat.make?.roll??1)
      boat.push.x+=(boat.p.z-p.z)*.03
      boat.push.z-=(boat.p.x-p.x)*.03
    }
  }
}
const HIGHEST=120
const middle=vec(),mark=vec(),goal=vec(),axis=vec(),wish=vec(),step=vec(),side=vec(),now=vec()
