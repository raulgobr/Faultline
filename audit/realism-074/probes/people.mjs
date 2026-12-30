// Faultline 0.7.4. One production street actor at a time on clear, level road.
// The fixtures freeze the pre-hit gait to isolate contact. The pose samples
// below use the game's own geometry data without opening a graphics context.
import {Arena} from '../../../src/game/arena.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Physics} from '../../../src/game/physics.js'
import {Score} from '../../../src/game/score.js'
import {Response} from '../../../src/game/response.js'
import {geometry} from '../../../src/game/geometry.js'
import {vec,ID,TOOLS,seeded} from '../../../src/game/common.js'

await Physics.ready()
const shapes=geometry(),dt=1/60,eye=vec(0,1.67,24),root=vec(0,.02,20)
const round=n=>+n.toFixed(4)
const aim=(x,y)=>vec(x,y,20).sub(eye).normalize()
function run(mode,fn,barrierZ=null){
  const events=[]
  const arena=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),score:new Score(),city:{towers:[],props:[]},cars:[],ruins:[],fx:{fires:[]},
    time:0,random:seeded(835),projectiles:[],strikes:[],meteors:[],cooldowns:TOOLS.map(()=>0),
    cutDelay:0,heat:0,overheat:0,emit(kind,p,size=1){
      events.push(kind)
      this.crowd.event(kind,p,size)
      this.response.event(kind,p,size)
    }
  })
  try{
    if(barrierZ!==null)arena.physics.solid(vec(0,1.2,barrierZ),vec(4,2.4,.12),{kind:'ground'})
    arena.physics.sync()
    const c=arena.crowd=new Crowd(arena)
    while(c.people.length)c.remove(c.people.length-1)
    c.refreshBins()
    arena.response=new Response(arena,{eye})
    const a=c.add(root.clone())
    if(mode==='run'){
      a.face.set(1,0,0)
      a.v.set(4.6,0,0)
      Object.assign(a,{panic:2,speed:4.6,phase:0})
    }
    const parts=()=>c.build({q:ID,eye,quality:'high',fov:72,aspect:16/9})
    const outcome=()=>({dead:a.dead,points:arena.score.total,civilians:arena.score.fatalities.civilian,
      responseSeverity:arena.response.points,pending:arena.response.pending,dispatchAt:arena.response.advance,
      casualtyEvents:events.filter(k=>k==='casualty').length,contacts:events.filter(k=>k==='contact').length})
    return fn({arena,c,a,parts,outcome})
  }finally{arena.physics.dispose()}
}

// Test the actual pose against a 2 cm aim grid on the plane through the actor.
// Project both sides of each triangle so backface culling cannot create gaps.
const dx=.02,N=81,M=110,X=i=>(i-40)*dx,Y=j=>(j+.5)*dx
function mask(parts){
  const map=new Uint8Array(N*M)
  const pt=vec()
  for(const p of parts){
    const tri=shapes[p.shape]
    const uv=i=>{
      pt.fromArray(tri,i).multiply(p.s).applyQuaternion(p.q).add(p.p)
      const k=(eye.z-root.z)/(eye.z-pt.z)
      return [40+k*pt.x/dx,(eye.y+k*(pt.y-eye.y))/dx-.5]
    }
    for(let i=0;i<tri.length;i+=24){
      const [x,y]=uv(i),[u,v]=uv(i+8),[r,s]=uv(i+16)
      const area=(u-x)*(s-y)-(v-y)*(r-x)
      if(Math.abs(area)<1e-10)continue
      for(let ix=Math.max(0,Math.ceil(Math.min(x,u,r)));ix<=Math.min(N-1,Math.max(x,u,r));ix++)
      for(let iy=Math.max(0,Math.ceil(Math.min(y,v,s)));iy<=Math.min(M-1,Math.max(y,v,s));iy++){
        const a=((ix-x)*(s-y)-(iy-y)*(r-x))/area
        const b=((iy-y)*(u-x)-(ix-x)*(v-y))/area
        if(a>=0&&b>=0&&a+b<=1)map[iy*N+ix]=1
      }
    }
  }
  return map
}
const grids={}
function grid(mode){
  return run(mode,({a,c,parts})=>{
    const mesh=mask(parts())
    const dots=[]
    const tally={size:round(a.style.size),total:N*M,onMesh:0,hit:0,emptyHit:0,meshMiss:0}
    for(let j=0;j<M;j++)for(let i=0;i<N;i++){
      const visible=mesh[j*N+i]
      const contact=c.personRay(eye,aim(X(i),Y(j)),8)
      dots.push(visible+(contact?2:0))
      tally.onMesh+=visible
      if(contact)tally.hit++
      if(contact&&!visible)tally.emptyHit++
      if(!contact&&visible)tally.meshMiss++
    }
    grids[mode]=dots.join('')
    return tally
  })
}
function arc(mode,i,j){
  return run(mode,({arena,parts,outcome})=>{
    const mesh=mask(parts())
    const x=X(i),y=Y(j)
    let nearest=Infinity
    for(let n=0;n<mesh.length;n++)if(mesh[n])
      nearest=Math.min(nearest,Math.hypot(n%N-i,Math.floor(n/N)-j)*dx)
    arena.trigger(eye,aim(x,y),1,true,dt)
    return {aimAtZ20:[x,round(y)],onMesh:!!mesh[j*N+i],nearestMeshSampleM:round(nearest),...outcome()}
  })
}
function snapshot(parts){
  const result={}
  for(const name of ['boot','hand','face','coat'])result[name]=parts.filter(p=>p.shape===name).map(p=>p.p.clone())
  return result
}
function jumps(before,after){
  return Object.fromEntries(Object.keys(before).map(name=>[name,round(Math.max(...before[name].map((p,i)=>p.distanceTo(after[name][i]))))]))
}
// Compare the ordinary ranged fall to the melee solver at the same gait.
// The control enters at the impact method, without simulating a swing.
function moving(mode){
  return run('stand',({arena,c,a,parts})=>{
    a.exit=vec(6,.02,20)
    c.alarm(a,vec(-5,.02,20))
    for(let i=0;i<34;i++){
      c.step(dt,eye)
      parts()
    }
    const before=snapshot(parts()),speed=round(a.speed)
    if(mode==='ranged'){
      arena.trigger(eye,aim(a.p.x,1.05),4,true,dt)
      arena.advanceShots(dt)
    }
    if(mode==='melee')c.kill(a,aim(a.p.x,1.05),2.4,
      {weapon:'katana',variant:'slash',point:vec(a.p.x,1.05,20)})
    const atContact=jumps(before,snapshot(parts()))
    c.step(dt,eye)
    return {speed,dead:a.dead,impactBody:!!a.impactBody,atContact,afterOneTick:jumps(before,snapshot(parts()))}
  })
}
function coldShot(mode,barrierZ=null,long=false){
  return run(mode,({arena,c,a,parts,outcome})=>{
    const before=snapshot(parts()),d=aim(0,1.05)
    const solid=arena.physics.ray(eye,d,8,null,true)
    arena.trigger(eye,d,4,true,dt)
    arena.advanceShots(dt)
    const result={barrierZ,firstSolidM:solid?round(solid.dist):null,...outcome()}
    if(!a.dead)return result
    result.repeatedKill=c.kill(a,d)
    result.targetableAgain=!!c.personRay(eye,d,8)
    result.immediateJumpM=jumps(before,snapshot(parts()))
    result.samples=[]
    for(let i=1;i<=(long?721:90);i++){
      arena.time=i*dt
      c.step(dt,eye)
      if(i===1)result.firstTickJumpM=jumps(before,snapshot(parts()))
      if(![15,30,90,600,660,690,720,721].includes(i))continue
      const pose=parts(),coat=pose.find(p=>p.shape==='coat')
      result.samples.push({tick:i,listed:c.people.includes(a),settled:!!a.settled,
        rootZ:round(a.p.z),parts:pose.length,coatWidthM:coat?round(coat.s.x):null})
    }
    result.final=outcome()
    return result
  },barrierZ)
}
function tap(weapon,control){
  return run('stand',({arena,c,a,outcome})=>{
    const actorEye=eye.clone().setZ(21.33)
    const dir=vec(0,1.02,control?23:20).sub(actorEye).normalize()
    const marks=[]
    const previous=c.kill.bind(c)
    c.kill=(subject,...args)=>{
      marks.push({tick:Math.round(arena.time/dt),previous:subject.dead})
      return previous(subject,...args)
    }
    for(let n=1;n<=40;n++){
      arena.time=n*dt
      arena.cooldowns[weapon]=Math.max(0,arena.cooldowns[weapon]-dt)
      arena.cutDelay-=dt
      arena.trigger(actorEye,dir,weapon,n===1,dt)
      if(weapon===4)arena.advanceShots(dt)
      if(a.dead)break
    }
    return {name:TOOLS[weapon].name,control,marks,...outcome()}
  })
}
if(process.argv.includes('--outcomes')){
  console.log(JSON.stringify({method:'Single stationary actor, flat fixture, one input tick, up to 40 weapon ticks, first contact or timeout. Facing away is the control.',taps:[1,4,5,6,7].flatMap(id=>[tap(id,false),tap(id,true)])},null,2))
}else if(process.argv.includes('--grid')){
  grid('stand');grid('run')
  console.log(JSON.stringify({width:N,height:M,cell:dx,grids}))
}else console.log(JSON.stringify({
  units:'Metres at 60 simulation ticks per second. Fixed eye [0,1.67,24] and actor [0,0.02,20].',
  grid:{stepM:dx,standing:grid('stand'),running:grid('run')},
  arc:{center:arc('stand',40,52),besideHead:arc('stand',52,81),wideMiss:arc('stand',64,81),runningShoe:arc('run',65,4)},
  liveGait:{noHit:moving('none'),coldRound:moving('ranged'),meleeContact:moving('melee')},
  coldRound:{inFront:coldShot('stand',21),behind:coldShot('stand',19.35),open:coldShot('stand',null,true),running:coldShot('run')}
},null,2))
