import {SOUND,limit,finite,spread,carry,detour,muffle,bearing,behind} from './audio-space.js'

// Jets and missiles fly at half the speed of sound. What reaches the ear now
// left them a moment ago, further back on their course. So every one of them
// leaves a trail of samples, and the mixer asks the trail for the moment that
// is heard now. The lag behind the picture, the Doppler shift and the side
// from which an engine is loud all follow from that one answer.
const SAMPLES=160,STEP=.04        // over six seconds, or two kilometres
const T=0,P=1,V=4,N=7,POWER=10,LIFE=11,SPOOL=12,WIDTH=13
const LOOK=.13                    // seconds between looks for a wall between
const DYING=3.4                   // seconds for which a jet that is hit still coughs
const ease=x=>{const a=limit(x,0,1);return a*a*(3-2*a)}

// Thrust of an engine that is going out. It comes back in shorter and rarer
// bursts while the shaft runs down.
export function cough(age){
  const left=1-age/DYING
  if(left<=0)return 0
  return left*(age*(6.6-.8*age)%1<.3+.45*left?1:.1)
}

export class Trail{
  constructor(){
    this.data=new Float64Array(SAMPLES*WIDTH)
    this.now=new Float64Array(WIDTH)
    // Where the sound of this moment comes from, as Loops.set() expects it.
    this.from={level:1,rate:1,pan:0,distance:0,cut:20000}
    this.at={x:0,y:0,z:0}
    this.begin(null)
  }
  begin(source){
    this.source=source
    this.count=this.mark=0
    this.over=this.audible=false
    this.hurt=-1
    this.last=0
    this.loud=this.gain=0
    this.look=-1
    return this
  }
  // Add what the source does at this moment. The newest sample moves along
  // until it is a full step away from the one before it.
  add(clock,past,power,life,spool){
    const {data,source}=this,{p,v}=source
    if(!Number.isFinite(p.x+p.y+p.z))return
    const x=finite(v?.x),y=finite(v?.y),z=finite(v?.z)
    // Whatever was in the air before the mixer looked came in on this course.
    if(!this.count&&past>0){
      this.count=1
      this.write(0,clock-past,p.x-x*past,p.y-y*past,p.z-z*past,x,y,z,power,life,spool)
    }
    const newest=(this.count-1)%SAMPLES*WIDTH,before=(this.count-2+SAMPLES)%SAMPLES*WIDTH
    if(this.count<2||data[newest]-data[before]>=STEP)this.count++
    this.write((this.count-1)%SAMPLES*WIDTH,clock,p.x,p.y,p.z,x,y,z,power,life,spool)
  }
  write(k,clock,x,y,z,vx,vy,vz,power,life,spool){
    const {data}=this,q=this.source.q
    data[k+T]=clock
    data[k+P]=x;data[k+P+1]=y;data[k+P+2]=z
    data[k+V]=vx;data[k+V+1]=vy;data[k+V+2]=vz
    // The nose points along -Z of the airframe. Without one it leads the way.
    const whole=q&&Number.isFinite(q.x+q.y+q.z+q.w),speed=Math.sqrt(vx*vx+vy*vy+vz*vz)||1
    data[k+N]=whole?-2*(q.x*q.z+q.w*q.y):vx/speed
    data[k+N+1]=whole?-2*(q.y*q.z-q.w*q.x):vy/speed
    data[k+N+2]=whole?2*(q.x*q.x+q.y*q.y)-1:vz/speed
    data[k+POWER]=power;data[k+LIFE]=life;data[k+SPOOL]=spool
  }
  // True once the sound of one sample has reached the ear.
  due(i,eye,clock){
    const {data}=this,k=i%SAMPLES*WIDTH,way=SOUND*(clock-data[k])
    const x=data[k+P]-eye.x,y=data[k+P+1]-eye.y,z=data[k+P+2]-eye.z
    return way>=0&&x*x+y*y+z*z<=way*way
  }
  // Fill `now` with the moment that is heard. Sound overtakes everything that
  // flies here, so moments arrive in order and the search resumes where it
  // stopped. Only a listener who jumps across the city sends it back.
  hear(eye,clock){
    const oldest=Math.max(0,this.count-SAMPLES)
    let i=Math.max(oldest,Math.min(this.mark,this.count-1))
    while(i>=oldest&&!this.due(i,eye,clock))i--
    if(i<oldest){this.mark=oldest;return false}
    while(i+1<this.count&&this.due(i+1,eye,clock))i++
    this.mark=i
    const {data,now}=this,a=i%SAMPLES*WIDTH
    if(i+1===this.count){
      // Nothing newer is on its way: right at the ear, or after the end.
      for(let j=0;j<WIDTH;j++)now[j]=data[a+j]
      return !this.over
    }
    const b=(i+1)%SAMPLES*WIDTH,u=this.between(a,b,eye,clock)
    for(let j=0;j<WIDTH;j++)now[j]=data[a+j]+(data[b+j]-data[a+j])*u
    return true
  }
  // The share of the way from one sample to the next at which the distance to
  // the ear equals the distance that sound has covered since. Exact for a
  // straight piece of the course, however long it is.
  between(a,b,eye,clock){
    const {data}=this
    const x=eye.x-data[a+P],y=eye.y-data[a+P+1],z=eye.z-data[a+P+2]
    const dx=data[b+P]-data[a+P],dy=data[b+P+1]-data[a+P+1],dz=data[b+P+2]-data[a+P+2]
    const h=SOUND*(data[b]-data[a]),w=SOUND*(clock-data[a])
    const A=dx*dx+dy*dy+dz*dz-h*h,B=x*dx+y*dy+z*dz-w*h,C=x*x+y*y+z*z-w*w
    return limit(finite(C/(B-Math.sqrt(Math.max(0,B*B-A*C)))),0,1)
  }
  // Direction, pitch and loss for the moment in `now`.
  locate(ear,t){
    const {now,from,at}=this,{eye}=ear
    at.x=now[P];at.y=now[P+1];at.z=now[P+2]
    const x=eye.x-at.x,y=eye.y-at.y,z=eye.z-at.z,d=Math.max(1,Math.sqrt(x*x+y*y+z*z))
    const closing=(now[V]*x+now[V+1]*y+now[V+2]*z)/d
    const leaving=(finite(ear.dx)*x+finite(ear.dy)*y+finite(ear.dz)*z)/d
    // 1 when the nose points at the ear, -1 when the exhaust does.
    this.facing=(now[N]*x+now[N+1]*y+now[N+2]*z)/d
    if(t>=this.look){
      const wall=muffle(detour(ear.towers,eye,at))
      this.look=t+LOOK
      this.gain=wall.gain
      this.cut=wall.cut
    }
    from.rate=limit((SOUND-leaving)/(SOUND-closing),.4,4.4)
    from.distance=d
    from.cut=this.cut*(1-.3*behind(ear,at))
    // Something overhead crosses from one side to the other gradually.
    from.pan=bearing(ear,at,Math.max(3,Math.abs(y)))
  }
}

// One continuous source out of several trails. The layers follow whichever is
// loudest at the ear. When another takes the lead, the old layers fade under
// it instead of gliding across the sky to a new place and pitch.
class Lead{
  constructor(trails,layers){
    this.trails=Array.from({length:trails},()=>new Trail())
    this.layers=layers
    this.lead=null
    this.idle=true
  }
  reset(){
    for(const trail of this.trails)trail.begin(null)
    this.lead=null
    this.idle=true
  }
  // The trail of a source, or a free one. The oldest finished trail gives way.
  trail(source){
    let free=null
    for(const trail of this.trails){
      if(trail.source===source)return trail
      if(!trail.source)free=trail
    }
    return free&&free.begin(source)
  }
  choose(ear,clock,t,measure){
    let best=null
    for(const trail of this.trails){
      if(!trail.source)continue
      trail.audible=trail.hear(ear.eye,clock)
      trail.loud=0
      if(!trail.audible){
        if(trail.over&&trail.mark>=trail.count-1)trail.begin(null)
        continue
      }
      trail.locate(ear,t)
      measure(trail)
      if(!best||trail.loud>best.loud)best=trail
    }
    const {lead}=this
    if(best&&lead?.audible&&best!==lead&&best.loud<lead.loud*KEEP)best=lead
    return best
  }
}
const KEEP=1.3

// Levels at the ear. The roar spreads along the ground like other low sounds.
const ROAR=1.5,TEAR=2.9,WHINE=.62
function engine(trail){
  const {now,from,facing,gain}=trail,burner=now[POWER],life=now[LIFE]
  const rear=ease((.3-facing)/1.1),front=ease((facing+.25)/1.15)
  const near=spread(from.distance)*gain*life,low=carry(from.distance)*Math.sqrt(gain)*life
  trail.roar=ROAR*low*(.4+.6*rear)*(.45+.55*burner)
  trail.tear=TEAR*near*(.08+.92*rear)*(.4+.6*burner)
  trail.whine=WHINE*near*(.07+.93*front)
  trail.loud=trail.roar+trail.tear+trail.whine
}
const MOTOR=1.7,HISS=1.15
function rocket(trail){
  const {now,from,gain}=trail,burn=now[POWER],near=spread(from.distance)*gain
  trail.motor=MOTOR*near*burn
  trail.hiss=HISS*near*(.45+.55*burn)
  trail.loud=trail.motor+trail.hiss
}

// One specification per layer, reused on every tick.
const layer=spec=>({level:0,hz:0,pitch:1,smooth:.06,from:null,solid:true,...spec})

export class Flight{
  constructor(){
    this.jets=new Lead(3,{
      'jet roar':layer({texture:'roar',q:.2,send:.15}),
      'jet tear':layer({texture:'tear',q:.15,send:.2}),
      'jet whine':layer({texture:'whine',q:.5,send:.1})})
    this.missiles=new Lead(6,{
      'missile motor':layer({texture:'tear',q:.5,send:.15,smooth:.025}),
      'missile hiss':layer({texture:'air',q:1.6,send:.1,smooth:.025})})
    this.reset()
  }
  reset(){
    this.clock=0
    this.time=null
    this.loud=0
    this.jets.reset()
    this.missiles.reset()
  }
  // `rate` is the speed of world sounds. The clock slows down with them, so
  // that slow motion stretches a delay smoothly instead of skipping back.
  step(ear,loops,response,t,rate){
    this.clock+=limit(t-(this.time??t),0,.25)*rate
    this.time=t
    this.loud=0
    this.engines(ear,loops,response,t)
    this.rockets(ear,loops,response?.missiles,t)
  }
  engines(ear,loops,response,t){
    const {jets,clock}=this,units=response?.units
    if(units)for(const u of units)if(u.kind==='fighter'&&u.hp>0&&u.p&&!u.wrecked)jets.trail(u)
    for(const trail of jets.trails){
      const u=trail.source
      if(!u||trail.over)continue
      // A wreck leaves the list of units, and its engine still has to die.
      const hit=u.failing||u.wrecked||!(u.hp>0)
      if(!hit&&!units?.includes(u)){trail.over=true;continue}
      if(hit&&trail.hurt<0)trail.hurt=clock
      const age=hit||trail.hurt>=0?clock-trail.hurt:0,life=trail.hurt<0?1:cough(age)
      trail.add(clock,6,limit(finite(u.burner,.5),0,1),life,1-.5*limit(age/DYING,0,1))
      if(trail.hurt>=0&&age>DYING)trail.over=true
    }
    const lead=this.follow(jets,loops,jets.choose(ear,clock,t,engine))
    if(!lead)return
    const {'jet roar':roar,'jet tear':tear,'jet whine':whine}=jets.layers
    const {now,from}=lead,burner=now[POWER],spool=now[SPOOL],bend=from.rate
    const smooth=now[LIFE]<1?.022:.07
    roar.level=lead.roar
    roar.hz=(150-60*burner)*bend
    roar.pitch=(1.05-.25*burner)*spool
    tear.level=lead.tear
    tear.hz=(1050-250*burner)*bend
    tear.pitch=(1.05-.12*burner)*spool
    whine.level=lead.whine
    whine.hz=1700*bend
    whine.pitch=spool
    roar.smooth=tear.smooth=whine.smooth=smooth
    this.sound(jets,loops,from)
  }
  rockets(ear,loops,list,t){
    const {missiles,clock}=this
    if(list)for(const m of list)if(m?.p)missiles.trail(m)
    for(const trail of missiles.trails){
      const m=trail.source
      if(!m||trail.over)continue
      if(!list?.includes(m)){trail.over=true;continue}
      trail.add(clock,limit(finite(m.age),0,6),m.burning?1:0,1,1)
    }
    const lead=this.follow(missiles,loops,missiles.choose(ear,clock,t,rocket))
    if(!lead)return
    const {'missile motor':motor,'missile hiss':hiss}=missiles.layers
    const {now,from}=lead,burn=now[POWER],bend=from.rate
    motor.level=lead.motor
    motor.hz=900*bend
    motor.pitch=1.25
    hiss.level=lead.hiss
    hiss.hz=(2900-900*burn)*bend
    this.sound(missiles,loops,from)
  }
  // Hand the layers to a new leader, or let them fade when nothing is heard.
  follow(group,loops,best){
    const {layers,lead}=group
    if(best!==lead){
      if(best&&lead)for(const name in layers)loops.leave(name)
      group.lead=best
    }
    if(best){group.idle=false;return best}
    if(!group.idle){
      group.idle=true
      for(const name in layers){
        layers[name].level=0
        loops.set(name,layers[name])
        if(loops.live.has(name))group.idle=false
      }
    }
    return null
  }
  sound(group,loops,from){
    for(const name in group.layers){
      const spec=group.layers[name]
      spec.from=from
      loops.set(name,spec)
    }
    this.loud=Math.max(this.loud,Math.min(1,group.lead.loud))
  }
}
