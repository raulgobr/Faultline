import {vec,FORWARD,UP,clamp,TAU} from './common.js'
import {crewHeight,hostileCrew} from './crowd.js'

const NAMES={patrol:'PATROL',helicopter:'HELICOPTER',apc:'APC',tank:'TANK',officer:'OFFICER',troop:'TROOPER',truck:'ARMY TRUCK',
  fighter:'F-16',missile:'MISSILE'}
const FALLING={helicopter:'HELI · FALLING',fighter:'F-16 · FALLING'}
const RATED={patrol:75,helicopter:125,apc:160,tank:240,fighter:110,truck:130}
const REACH={officer:111,troop:111,fighter:950,missile:950},NEARBY=315
// X chooses firepower first, then remaining health. A powerless falling
// aircraft stays trackable when no active enemy remains in sight.
const POWER={missile:8,fighter:7,tank:6,helicopter:5,apc:4,truck:3.5,troop:3,officer:2,patrol:1}
// Jets and missiles come first once they are close enough to be hit. Further
// away they must not pull the aim off everything else.
const IN_RANGE={missile:380,fighter:430}
function powerOf(m){
  if(m.obj.failing)return 0
  return m.dist>(IN_RANGE[m.kind]??Infinity)?.5:POWER[m.kind]
}
const INK='#130d16df', RED='#ff5451', ORANGE='#ff7746', LOCK='#ffbd48'
const byPriority=(a,b)=>a.score-b.score
const byThreat=(a,b)=>b.power-a.power||(b.obj.hp??1)-(a.obj.hp??1)||
  Number(b.locked)-Number(a.locked)||byPriority(a,b)
const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
const square=(x,y,r)=>({left:x-r,top:y-r,right:x+r,bottom:y+r})
const axis=vec()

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
    this.lock=null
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
    this.lock=null
    this.candidates.length=this.visible.length=this.arrows.length=this.boxes.length=0
    this.cache=new WeakMap()
  }

  collect(arena,eye,dir,now,tracking=false){
    if(!this.cache.has(arena)){
      this.lock=null
      this.cache=new WeakMap()
      this.cache.set(arena,true)
    }
    if(now>this.lockUntil)this.lock=null
    const list=this.candidates
    list.length=0
    const response=arena.response
    if(!response?.level)return
    const consider=(obj,kind,person)=>{
      if(!obj.p||obj.hp<=0||obj.wrecked)return
      let m=this.cache.get(obj)
      if(!m){
        m={obj,kind,person,point:vec(),delta:vec(),from:vec(),nextCheck:0,clear:false}
        this.cache.set(obj,m)
      }
      m.point.copy(obj.p)
      if(person)m.point.y+=crewHeight(obj)
      m.delta.subVectors(m.point,eye)
      m.dist=m.delta.length()
      if(m.dist<.43 || m.dist>(REACH[kind]??NEARBY))return
      m.cos=m.delta.dot(dir)/m.dist
      m.power=powerOf(m)
      m.locked=this.lock===obj
      m.score=1-m.cos+Math.min(.112,m.dist*.00067)-(m.locked?.165:0)
      m.pulse=clamp(1-((arena.time??0)-(obj.lastShot??-Infinity))/.67,0,1)
      if(!tracking&&!m.locked)m.score-=.12*m.pulse
      if(kind==='missile'){m.score-=2;m.pulse=1}
      m.tint=m.locked?LOCK:person?ORANGE:RED
      list.push(m)
    }
    for(const unit of response.units){
      if(NAMES[unit.kind]&&unit.hp>0)consider(unit,unit.kind,false)
    }
    for(const missile of response.missiles||[])if(!missile.struck)consider(missile,'missile',false)
    for(const person of arena.crowd?.armed??arena.crowd?.people??[]){
      if(!hostileCrew(person,response))continue
      consider(person,person.role==='patrol'?'officer':'troop',true)
    }
    list.sort(tracking?byThreat:byPriority)
  }

  // Cache line of sight briefly and stagger the probes. Never promote an
  // untested target, even on a frame crowded with new arrivals.
  check(arena,eye,m,now,tracking=false){
    if(!tracking&&now<m.nextCheck&&m.from.distanceToSquared(eye)<12.25)return m.clear
    if(this.probes<=0)return m.clear&&now-m.nextCheck<105&&m.from.distanceToSquared(eye)<25
    this.probes--
    const ray=axis.copy(m.delta).multiplyScalar(1/m.dist)
    const hit=arena.physics.ray(eye,ray,Math.max(.05,m.dist-.12),null,true)
    m.clear=!hit||hit.obj===m.obj
    m.obstructed=false
    if(m.clear){
      const person=arena.crowd?.personRay?.(eye,ray,hit?.dist??m.dist)?.person
      m.obstructed=!!person&&person!==m.obj
    }
    m.nextCheck=now+(tracking||m.locked?58:m.cos>.35?118:245)
    m.from.copy(eye)
    // Keep an obstructed enemy visible as a dim ring while excluding the
    // unsafe line from focus. A solid obstruction still hides the ring.
    return m.clear&&(!tracking||!m.obstructed)
  }

  focus(arena,player){
    const now=performance.now()
    this.collect(arena,player.eye,player.dir,now,true)
    // Include clear targets behind the camera. Stop on the first valid
    // one. Recheck cover immediately when a target dies or a wall falls.
    this.probes=this.candidates.length
    for(const m of this.candidates){
      if(!this.check(arena,player.eye,m,now,true))continue
      this.lock=m.obj
      this.lockUntil=now+145
      // A moving helicopter can cross an entire cockpit width during a
      // round's flight. Track ahead only for projectile weapons.
      const speed=player.weapon===4?371:player.weapon===0?156:0
      if(speed&&m.obj.v){
        const flight=this.meet(m,player.eye,speed)
        const point=this.lead.copy(m.point).addScaledVector(m.obj.v,flight+.042)
        if(player.weapon===4)point.y+=4.905*flight*flight
        return point
      }
      return m.point
    }
    this.lock=null
    return null
  }

  // Seconds until a round and its target are at the same place. A jet covers
  // more than its own distance in that time, so close in on the answer.
  meet(m,eye,speed){
    const fast=m.kind==='fighter'||m.kind==='missile',most=fast?2:.93
    let flight=Math.min(most,m.dist/speed)
    if(fast)for(let i=0;i<4;i++){
      flight=Math.min(most,this.lead.copy(m.point).addScaledVector(m.obj.v,flight).distanceTo(eye)/speed)
    }
    return flight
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

  draw(arena,view,player){
    this.clear()
    if(!arena.response?.level||player.cleanView)return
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
    this.collect(arena,view.eye,forward,now)
    this.probes=arena.detail===0?2:4
    visible.length=arrows.length=boxes.length=0
    for(const m of this.candidates){
      const inside=this.project(m,w,h,f,k)
      if(!inside&&m.person)continue
      if(!this.check(arena,view.eye,m,now))continue
      if(inside){
        if(visible.some(b=>Math.hypot(m.x-b.x,m.y-b.y)<(b.person&&m.person?1.42:.82)*Math.min(m.r,b.r)))continue
        visible.push(m)
        boxes.push(square(m.x,m.y,m.r*.87))
      }else if(arrows.length<5&&!arrows.some(b=>Math.hypot(m.ax-b.ax,m.ay-b.ay)<39*k))arrows.push(m)
    }
    if(!visible.length&&!arrows.length)return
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
    let labels=w<650?3:5
    for(const m of visible){
      if(this.label(m,w,h,k)&&--labels===0)break
    }
  }
}
