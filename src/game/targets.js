import {vec,FORWARD,UP,clamp,TAU} from './common.js'
import {crewHeight,hostileCrew} from './crowd.js'
import {COVER} from './spawn-sight.js'
import {gravity} from './gravity.js'
import {THREAT,dangerOf,flownPast,incoming,nearness} from './threat.js'
import {drawMarks} from '../hud-marks.js'

const NAMES={patrol:'PATROL',helicopter:'HELICOPTER',apc:'APC',tank:'TANK',officer:'OFFICER',troop:'TROOPER',truck:'ARMY TRUCK',
  fighter:'F-16',missile:'MISSILE',boss:'GOLIATH'}
const FALLING={helicopter:'HELI · FALLING',fighter:'F-16 · FALLING'}
const RATED={patrol:75,helicopter:125,apc:160,tank:240,fighter:110,truck:130}
const REACH={officer:111,troop:111,fighter:950,missile:950,boss:950},NEARBY=315
// X stays on its target until that is gone. Only then the next one gets its turn.
// Seconds for which something may hide it: a column, a lamp post, a passing car.
const PATIENCE=1.5
// A tap goes on for these seconds in a vehicle. The camera behind it sinks and rises
// with the view, so the crosshair needs a few steps to come to rest on the target.
const COMES_ROUND=.15
// Nobody moves this far between two pictures. The player has come here over the
// map or was put back to the start.
const JUMP=20
// Metres per second of what the tools in hand fire, by slot. All others hit at once.
const ROUNDS={0:156,4:371}
const LONGEST=2
// From the middle of a target up to what still shows over a parked car.
const above=({obj,person})=>person?(obj.style?.size||1)*(.5-.1*(obj.crouch||0)-.3*(obj.prone||0)):(obj.s?.y??0)*.36
const INK='#130d16df', RED='#ff5451', ORANGE='#ff7746', LOCK='#ffbd48'
const byPriority=(a,b)=>a.score-b.score
const byDanger=(a,b)=>b.danger-a.danger||a.near-b.near
const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
const square=(x,y,r)=>({left:x-r,top:y-r,right:x+r,bottom:y+r})
const axis=vec(),none=[]
// A last incoming round can outlive the wanted level that launched it.
export const huntedByEnemies=({response,boss})=>!!(response?.level||boss?.target||response?.missiles?.length)

function stroke(ctx,color,width){
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.stroke()
}
function ring(ctx,m,k){
  const {x,y,r,locked,tint,obstructed,pulse}=m
  // Leave the silhouette and gunsight clear. The outline keeps the ring
  // visible against both a sunlit facade and deep shadow.
  ctx.beginPath()
  ctx.arc(x,y,r,0,TAU)
  if(obstructed)ctx.globalAlpha=.36
  const flare=obstructed?0:pulse
  stroke(ctx,INK,((locked?4.7:3.55)+flare*2.35)*k)
  stroke(ctx,tint,((locked?2.45:1.82)+flare*2.35)*k)
  if(flare>0){
    ctx.globalAlpha=flare
    stroke(ctx,'#fff2c2',3.65*k)
    ctx.globalAlpha=1
  }
  if(locked){
    ctx.beginPath()
    for(let i=0;i<4;i++){
      const a=i*TAU/4
      const dx=Math.cos(a),dy=Math.sin(a)
      ctx.moveTo(x+dx*(r-3*k),y+dy*(r-3*k))
      ctx.lineTo(x+dx*(r+5*k),y+dy*(r+5*k))
    }
    stroke(ctx,INK,4*k)
    stroke(ctx,'#fff0c2',2*k)
  }
  if(obstructed)ctx.globalAlpha=1
}
function pointer(ctx,m,k){
  ctx.save()
  ctx.translate(m.ax,m.ay)
  ctx.rotate(m.angle)
  ctx.scale(k,k)
  ctx.beginPath()
  ctx.moveTo(9,0)
  ctx.lineTo(-5,-6)
  ctx.lineTo(-2,0)
  ctx.lineTo(-5,6)
  ctx.closePath()
  stroke(ctx,INK,3)
  ctx.fillStyle=m.tint
  ctx.fill()
  ctx.restore()
}

// Projection uses the same camera pose and vertical FOV as the world pass.
// The canvas itself remains at HUD resolution during adaptive downscaling.
export class Targets{
  // `panels` are the elements of the HUD that labels must not cover.
  constructor(canvas,panels=[]){
    this.canvas=canvas
    this.panels=panels
    this.reserved=[]
    this.measureAt=0
    this.ctx=canvas.getContext('2d')
    this.forward=vec()
    this.right=vec()
    this.up=vec()
    this.candidates=[]
    this.visible=[]
    this.arrows=[]
    this.boxes=[]
    this.cache=new WeakMap()
    // What the ring of X is around right now, what X holds on to, and whether
    // that is the same as a moment ago.
    this.lock=null
    this.held=null
    this.steady=false
    // Until then a tap goes on, in seconds of the city.
    this.settles=0
    this.lead=vec()
    this.ink=false
  }

  clear(){
    if(!this.ink)return
    this.ctx.setTransform(1,0,0,1,0,0)
    this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height)
    this.ink=false
  }

  releaseRun(){
    this.clear()
    this.lock=this.held=null
    this.settles=0
    this.candidates.length=this.visible.length=this.arrows.length=this.boxes.length=0
    this.cache=new WeakMap()
  }

  // `player` is there when X asks. The rings do without the danger.
  collect(arena,eye,dir,now,player=null){
    if(!this.cache.has(arena)){
      this.lock=this.held=null
      this.cache=new WeakMap()
      this.cache.set(arena,true)
    }
    if(now>this.lockUntil)this.lock=null
    const list=this.candidates
    list.length=0
    const response=arena.response,boss=arena.boss?.target
    if(!response||!huntedByEnemies(arena))return
    const consider=(obj,kind,person)=>{
      if(!obj.p||obj.hp<=0||obj.wrecked||obj.friendly||obj.driven||obj.offDuty)return
      if(player&&(obj===player.craft?.obj||obj.leaving||obj.boss?.state==='leaving'||kind==='fighter'&&obj.phase==='home'))return
      let m=this.cache.get(obj)
      if(!m){
        m={obj,kind,person,point:vec(),delta:vec(),from:vec(),nextCheck:0,clear:false,raised:false}
        this.cache.set(obj,m)
      }
      m.point.copy(obj.p)
      if(person)m.point.y+=crewHeight(obj)
      if(m.raised)m.point.y+=above(m)
      m.delta.subVectors(m.point,eye)
      m.dist=m.delta.length()
      if(m.dist<.43 || m.dist>(REACH[kind]??NEARBY))return
      m.cos=m.delta.dot(dir)/m.dist
      if(player){
        m.danger=dangerOf(kind,obj,m.dist,!!player.craft)
        m.near=kind==='missile'?incoming(m,player.velocity):nearness(m,arena.time??0)
        if(m.near===Infinity)return
      }
      m.locked=this.lock===obj
      m.score=1-m.cos+Math.min(.112,m.dist*.00067)-(m.locked?.165:0)
      m.pulse=clamp(1-((arena.time??0)-(obj.lastShot??-Infinity))/.67,0,1)
      if(!player&&!m.locked)m.score-=.12*m.pulse
      if(kind==='missile'){m.score-=2;m.pulse=1}
      m.tint=m.locked?LOCK:person?ORANGE:RED
      list.push(m)
    }
    if(boss)consider(boss,'boss',false)
    if(response.level)for(const unit of response.units){
      if(NAMES[unit.kind]&&unit.hp>0)consider(unit,unit.kind,false)
    }
    for(const missile of response.missiles||[])if(!missile.struck&&!missile.craft)consider(missile,'missile',false)
    for(const person of arena.crowd?.armed??arena.crowd?.people??[]){
      if(!hostileCrew(person,response))continue
      consider(person,person.role==='patrol'?'officer':'troop',true)
    }
    list.sort(player?byDanger:byPriority)
  }

  // Cache line of sight briefly and stagger the probes. Never promote an
  // untested target, even on a frame crowded with new arrivals.
  check(arena,eye,m,now,tracking=false){
    if(!tracking){
      if(now<m.nextCheck&&m.from.distanceToSquared(eye)<12.25)return m.clear
      if(this.probes<=0)return m.clear&&now-m.nextCheck<105&&m.from.distanceToSquared(eye)<25
      this.probes--
    }
    const blocked=this.trace(arena,eye,m)
    // A parked car or a mailbox hides the middle of somebody, not all of them.
    // Then the upper part is the target, until that is out of sight as well.
    if(blocked&&!COVER[blocked.kind]&&above(m)>0){
      this.shift(m,eye)
      if(this.trace(arena,eye,m))this.shift(m,eye)
    }
    if(!m.clear&&m.obj.boss)this.hull(arena,eye,m)
    m.obstructed=false
    if(m.clear){
      const person=arena.crowd?.personRay?.(eye,axis.copy(m.delta).multiplyScalar(1/m.dist),m.reach)?.person
      m.obstructed=!!person&&person!==m.obj
    }
    m.nextCheck=now+(tracking||m.locked?58:m.cos>.35?118:245)
    m.from.copy(eye)
    // Keep an obstructed enemy visible as a dim ring while excluding the
    // unsafe line from focus. A solid obstruction still hides the ring.
    return m.clear&&(!tracking||!m.obstructed)
  }
  // What stands between the eye and the point of a target, or null.
  trace(arena,eye,m){
    const hit=arena.physics.ray(eye,axis.copy(m.delta).multiplyScalar(1/m.dist),Math.max(.05,m.dist-.12),null,true)
    m.reach=hit?.dist??m.dist
    // A ray that ends in the air above a vehicle has not found it.
    m.clear=hit?hit.obj===m.obj||!!hit.obj.boss&&hit.obj.boss===m.obj.boss:!m.raised||m.person
    return m.clear?null:hit?.obj??m
  }
  shift(m,eye){
    m.raised=!m.raised
    m.point.y+=(m.raised?1:-1)*above(m)
    this.measure(m,eye)
  }
  measure(m,eye){
    m.delta.subVectors(m.point,eye)
    m.dist=m.delta.length()
  }
  // The knees of Goliath are behind the next house all the time, while its hull
  // stands above the roofs. As long as that is in sight, X holds on to it.
  hull(arena,eye,m){
    const {x,y,z}=m.point
    m.point.copy(m.obj.boss.p)
    this.measure(m,eye)
    if(!this.trace(arena,eye,m))return
    m.point.set(x,y,z)
    this.measure(m,eye)
  }

  // The answer of X: the point to aim at, or null. `pressed` is the moment when
  // the key goes down, every other call means that it is still held.
  // Does X turn the view in this step? `down`: the key is held.
  follows(arena,down){
    return down||arena.time<this.settles
  }
  focus(arena,player,pressed=false){
    const now=performance.now(),time=arena.time??0,{eye}=player
    this.collect(arena,eye,player.dir,now,player)
    const {held}=this
    if(held?.from.distanceToSquared(eye)>JUMP*JUMP)pressed=true
    // Every fresh press chooses again. During a hold, only a target picked
    // for lack of a threat gives way to a new one.
    const rival=!pressed&&held?.worth<THREAT?this.first(arena,eye,now,THREAT):null
    const kept=pressed||rival?null:this.keep(arena,eye,now,time)
    const m=rival??kept??this.first(arena,eye,now)
    this.steady=!!m&&this.lock===m.obj
    this.lock=m?.obj??null
    if(!m){
      this.held=null
      return null
    }
    if(!kept)this.held={obj:m.obj,worth:0,seenAt:time,from:vec()}
    this.held.from.copy(eye)
    this.held.worth=Math.max(this.held.worth,m.danger)
    if(pressed&&player.craft)this.settles=time+COMES_ROUND
    this.lockUntil=now+145
    return this.aimPoint(m,player)
  }
  // The most dangerous enemy with a clear line, behind the camera as well.
  first(arena,eye,now,least=0){
    for(const m of this.candidates){
      if(m.danger<least)return null
      if(this.check(arena,eye,m,now,true))return m
    }
    return null
  }
  // The target of the last time, unless it is gone: destroyed, falling, out of
  // reach, or out of sight for too long.
  keep(arena,eye,now,time){
    const {held}=this,m=held&&this.candidates.find(c=>c.obj===held.obj)
    if(!m||m.obj.failing||held.worth>=THREAT&&flownPast(m.kind,m.dist))return null
    if(this.check(arena,eye,m,now,true))held.seenAt=time
    else if(time-held.seenAt>PATIENCE)return null
    return m
  }
  // A moving helicopter can cross an entire cockpit width during a round's
  // flight. Aim at where it will be, with the speed of the gun that fires.
  aimPoint(m,{eye,weapon,craft}){
    const speed=craft?.armed?craft.muzzleSpeed:ROUNDS[weapon]
    if(!speed||!m.obj.v)return m.point
    let flight=0
    if(m.kind==='missile'){
      // The missile can be faster than our bolt. Match its sideways speed
      // first, then divide the distance by how fast they close head-on.
      const {v}=m.obj,closing=-v.dot(m.delta)/m.dist
      const forward=speed*speed-v.lengthSq()+closing*closing
      const speedTogether=forward>=0?closing+Math.sqrt(forward):0
      if(speedTogether<=0)return m.point
      flight=Math.min(LONGEST,m.dist/speedTogether)
    }else{
      // Close in on the time of flight, including the turn of a jet.
      for(let i=0;i<5;i++)flight=Math.min(LONGEST,this.ahead(m,flight).distanceTo(eye)/speed)
    }
    const point=this.ahead(m,flight)
    // The guns of a vehicle allow for the drop themselves.
    if(weapon===4&&!craft?.armed)point.y+=.5*gravity*flight*flight
    return point
  }
  // Where a target will be in `t` seconds. The wings of a jet pull it out of its
  // straight way, in a hard turn by more than its own length.
  ahead({point,obj:{v,top,load}},t){
    const ahead=this.lead.copy(point).addScaledVector(v,t),bend=.5*gravity*t*t
    return top?ahead.addScaledVector(top,load*bend).addScaledVector(UP,-bend):ahead
  }

  project(m,w,h,f,k){
    const dx=m.delta.dot(this.right),dy=-m.delta.dot(this.up)
    const z=m.delta.dot(this.forward)
    const cx=w*.5,cy=h*.5
    if(z>.14){
      m.x=cx+dx*f/z
      m.y=cy+dy*f/z
      if(m.x>=3&&m.x<w-3&&m.y>=3&&m.y<h-3){
        let radius=.882
        if(!m.person){
          const {s,q}=m.obj
          radius=s?Math.max(s.x,s.y)*.65:2.5
          if(s&&q){
            const along=Math.abs(axis.copy(FORWARD).applyQuaternion(q).dot(m.delta)/m.dist)
            const width=s.z*Math.sqrt(Math.max(0,1-along*along))+s.x*along
            radius=Math.hypot(width,s.y)*.535
          }
        }
        m.r=clamp(radius*f/z+(m.person?2.5:4)*k,(m.person?10:15)*k,Math.min(cx,cy)*.53)
        return true
      }
    }
    const a=m.angle=Math.atan2(dy+Math.max(0,-z)*.6,dx)
    m.ax=cx+Math.cos(a)*cx*.87
    m.ay=cy+Math.sin(a)*cy*.69
    return false
  }

  label(m,w,h,k){
    const c=this.ctx
    const title=m.obj.failing?FALLING[m.kind]:NAMES[m.kind],range=Math.round(m.dist)+' m'
    const titleWidth=c.measureText(title).width
    const width=Math.ceil(titleWidth+c.measureText(range).width+25*k)
    const height=21*k,r=m.r+(m.locked?10:6)*k
    const positions=[[m.x,m.y-r-height],[m.x,m.y+r],[m.x+r+width*.5,m.y-height*.5],[m.x-r-width*.5,m.y-height*.5]]
    if(m.locked)positions.push([m.x,m.y-r-height-16*k],[m.x,m.y+r+16*k],
      [m.x+width*.45,m.y-r-height],[m.x-width*.45,m.y-r-height])
    for(const [x,y] of positions){
      const left=Math.round(x-width*.5),top=Math.round(y)
      const box={left:left-3,top:top-3,right:left+width+3,bottom:top+height+3}
      if(box.left<3||box.right>w-3||box.top<4||box.bottom>h-4)continue
      if(this.boxes.some(b=>overlaps(box,b)))continue
      this.boxes.push(box)
      c.fillStyle='#0b131fed'
      c.fillRect(left,top,width,height)
      c.fillStyle=m.tint
      c.fillRect(left,top,2*k,height)
      const baseline=top+height*.48
      c.fillStyle='#fff9f3'
      c.fillText(title,left+7*k,baseline)
      c.fillStyle=m.tint
      c.fillText(range,left+titleWidth+17*k,baseline)
      const max=m.obj.maxHp||RATED[m.kind]
      if(max&&Number.isFinite(m.obj.hp)){
        c.fillStyle='#583738'
        c.fillRect(left,top+height-2*k,width,2*k)
        c.fillStyle=m.tint
        c.fillRect(left,top+height-2*k,width*clamp(m.obj.hp/max,0,1),2*k)
      }
      return true
    }
    return false
  }

  // The HUD hardly ever moves. Asking once a second where it is costs nothing.
  reserve(now){
    if(now>=this.measureAt){
      this.measureAt=now+1000
      this.reserved=this.panels.map(e=>e.getBoundingClientRect()).filter(b=>b.width>0)
    }
    this.boxes.push(...this.reserved)
  }

  // `marks` are places in the city, see hud-marks.js. They are there without any
  // enemies, and also for a player who does not want those marked.
  draw(arena,view,player,marks=none,enemies=true){
    this.clear()
    const hunted=enemies&&huntedByEnemies(arena)
    if(!hunted&&!marks.length||player.cleanView)return
    const now=performance.now()
    const {canvas,ctx:c,right,forward,up,visible,arrows,boxes}=this
    const w=canvas.clientWidth||globalThis.innerWidth||canvas.width
    const h=canvas.clientHeight||globalThis.innerHeight||canvas.height
    if(!w||!h)return
    const dpr=Math.min(globalThis.devicePixelRatio||1,1.65,Math.sqrt(2350000/(w*h)))
    const width=Math.round(w*dpr),height=Math.round(h*dpr)
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width
      canvas.height=height
    }
    const k=clamp(Math.min(h/760,w/1260),.84,1.52)
    const f=h*.5/Math.tan(view.fov*Math.PI/360)
    right.set(1,0,0).applyQuaternion(view.q)
    up.copy(UP).applyQuaternion(view.q)
    forward.copy(FORWARD).applyQuaternion(view.q)
    if(hunted)this.collect(arena,view.eye,forward,now)
    this.probes=arena.detail===0?2:4
    visible.length=arrows.length=boxes.length=0
    if(hunted)for(const m of this.candidates){
      const inside=this.project(m,w,h,f,k)
      if(!inside&&m.person)continue
      if(!this.check(arena,view.eye,m,now))continue
      if(inside){
        if(visible.some(b=>Math.hypot(m.x-b.x,m.y-b.y)<(b.person&&m.person?1.42:.82)*Math.min(m.r,b.r)))continue
        visible.push(m)
        boxes.push(square(m.x,m.y,m.r*.87))
      }else if(arrows.length<5&&!arrows.some(b=>Math.hypot(m.ax-b.ax,m.ay-b.ay)<39*k))arrows.push(m)
    }
    if(!visible.length&&!arrows.length&&!marks.length)return
    this.ink=true
    c.setTransform(width/w,0,0,height/h,0,0)
    c.lineJoin='round'
    c.textAlign='left'
    c.textBaseline='middle'
    c.font='800 '+(12*k)+'px Ubuntu, sans-serif'
    boxes.push(square(w*.5,h*.5,19*k))
    this.reserve(now)
    for(const m of arrows){
      pointer(c,m,k)
      boxes.push(square(m.ax,m.ay,11*k))
    }
    for(let i=visible.length-1;i>=0;i--)ring(c,visible[i],k)
    // Goliath wears the ring on its weak spot. The mark on its middle would name it twice.
    const named=visible.some(m=>m.kind==='boss')?arena.boss.title:null
    const others=named?marks.filter(m=>m.text!==named):marks
    if(others.length)drawMarks(this,others,view.eye,w,h,f,k)
    let labels=w<650?3:5
    for(const m of visible){
      if(this.label(m,w,h,k)&&--labels===0)break
    }
  }
}
