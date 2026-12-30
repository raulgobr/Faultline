// Fixed-camera, seeded renders. Use the same GLES adapter as the 0.7.3
// audit on Linux. Only this verification program needs the local adapter.
const {default:native}=await import(process.env.FAULTLINE_GL||'/tmp/faultline-gl/index.cjs')
const local=path=>import(process.cwd()+'/src/game/'+path+'.js')
const {Renderer}=await local('renderer'),{Arena}=await local('arena'),{Physics}=await local('physics')
const {Player}=await local('player'),{Crowd}=await local('crowd'),{Effects}=await local('effects')
const {Response}=await local('response'),{Device}=await local('device')
const {CrowdRig}=await local('crowd-model')
const {vec,seeded}=await local('common'),{updateCar}=await local('traffic')
const {createGL, readImage, savePNG}=native
const w=Number(process.env.W||1024),h=w*9/16
const gl=createGL(w,h)
const images=Object.fromEntries(Object.entries({sky:'harbor',asphalt:'asphalt',glassMap:'glass',smoke:'smoke',leaves:'canopy',concrete:'concrete',brick:'brick',stores:'stores',interiors:'interiors'}).map(([k,v])=>[k,readImage('public/art/'+v+'.webp')]))
const r=new Renderer(gl,images),result=[]
await Physics.ready()
Math.random=seeded(10987)
const player=new Player(),fx=new Effects(),camera=new Player(),weapon=new Device()
const events={}
let lastStep=0
const arena=new Arena('free',(kind,pos,size,dir,obj)=>{
   if(['shoot','splash','casualty','blast','collapse','creak','contact'].includes(kind)){
     const e=events[kind]??={first:lastStep,last:0,count:0}
     e.count++
     e.last=lastStep
   }
   fx.emit(kind,pos,size,player.eye,dir,obj)
   arena.crowd?.event(kind,pos,size,dir,obj)
   arena.response?.event(kind,pos,size)
})
arena.fx=fx
arena.crowd=new Crowd(arena)
arena.response=new Response(arena,player)
arena.detail=2
const preset=process.env.LOOK||'day', out=process.env.OUT||'audit/realism-075/frames'
const scene=process.argv[2]
let tris=0,calls=0
const draw=gl.drawArraysInstanced
gl.drawArraysInstanced=(...a)=>{tris+=a[2]*a[3]/3;calls++;return draw(...a)}
function show(name,pos,target,fov=63,gun=false){

 const d=target.clone().sub(pos).normalize()
 camera.eye.copy(pos)
 camera.yaw=Math.atan2(-d.x,-d.z)
 camera.pitch=Math.asin(d.y)
 camera.orient()
 const view=camera.view({fov,quality:'high'})
 view.look=preset
 view.aspect=w/h
 view.resetMotion=true
 for(const car of arena.cars)updateCar(car,pos,0)
 arena.crowd.build(view)
 tris=calls=0
 const hand=gun?weapon.update(1/60,arena.time,w/h,camera,arena):null
 const effects=fx.build(arena,view,camera)
 r.render(arena,view,effects,hand)
 gl.finish()
 const error=gl.getError()
 if(error)throw Error('GL '+error)
 savePNG(gl,out+'/'+preset+'-'+name+'.png')
 return {name,preset,w,h,eye:pos.toArray(),target:target.toArray(),fov,step:Math.round(arena.time*60),calls}
}
const round=n=>Math.round(n*1000)/1000, dt=1/60
function tick(fire=false,index=0){
  arena.step(dt,{origin:player.eye,dir:player.dir,weapon:index,fire})
  arena.crowd.step(dt,player.eye,player)
  fx.step(dt,arena)
  arena.score.tick(dt)
}
const frames=[], rig=new CrowdRig()
function sample(n,eye,aim,fov,values){
  const shot=show(scene+'-'+n,eye,aim,fov)
  frames.push({...shot,n,t:round(n/60),...values,points:arena.score.total,civilian:arena.score.fatalities.civilian,
    evacuated:arena.score.evacuated,traffic:arena.score.counts.traffic,stars:arena.response.level})
}
let method, individual, target, transition=[]
if(scene==='bridge'){
  method='16 settling ticks. Fire Impulse for ticks 1–74 toward the near pier of Northbank Bridge. Camera stays fixed.'
  for(let n=0;n<16;n++)tick()
  const b=arena.bridges.find(o=>o.k===0)
  player.eye.set(100,21,-344)
  target=vec(64,12,-292)
  player.dir.copy(target).sub(player.eye).normalize()
  let prev=''
  for(let n=0;n<=480;n++){
    lastStep=n
    if(n)tick(n<=74)
    const lost=b.deck.filter(u=>!u.standing).map(u=>u.index)
    const pending=b.deck.filter(u=>u.standing&&u.failure).map(u=>u.index)
    const values={road:b.roadOpen?'open':'closed',lost:lost.length,pending:pending.length,stays:b.stays.filter(u=>!u.standing).length,falling:b.drops.size,
      pier:b.pylons[0].legs.map(l=>round(l.top)),pieces:arena.rubble.size,bridgeCount:arena.score.counts.bridge}
    const key=[lost,pending,values.road,values.stays,values.falling].join('/')
    if(prev!==key){transition.push({n,lost,pending,...values,indices:lost,marked:pending});prev=key}
    if([0,31,60,78,99,128,154,200,300,480].includes(n))sample(n,vec(134,32,-329),vec(56,15,-292),48,values)
  }
}else if(scene==='shoulder'){
  method='Full city with traffic. Four downward Arc cutter taps at the adjoining asphalt cells and a horizontal tap at the stay. Scripted aim and flight positions, normal game weapon and collision code.'
  const b=arena.bridges.find(o=>o.k===0), u=b.deck[12], stay=u.stays[0]
  const order=[[11,1],[12,2],[12,3],[13,0]]
  const points=order.map(([i,j])=>b.deck[i].cells[j])
  const eye=vec(35,12,-333),aim=vec(52,0,-330)
  target=aim
  const actions=[1,21,41,61,181]
  for(let n=0;n<=661;n++){
    lastStep=n
    const index=actions.indexOf(n)
    if(index>=0){
      const o=index<4?points[index]:stay
      player.eye.copy(o.p).add(index<4?vec(0,5,0):vec(-4))
      player.dir.copy(o.p).sub(player.eye).normalize()
      const hit=arena.physics.ray(player.eye,player.dir,12,null,true)
      transition.push({n,from:player.eye.toArray(),hit:hit?.obj?.role||hit?.obj?.kind,where:hit?.p.toArray()})
    }
    if(n)tick(index>=0,1)
    if([0,31,75,180,185,240,360,661].includes(n)){
      const down=vec(0,-1), a=u.cells[0].p.clone().setY(3),c=u.cells[1].p.clone().setY(3)
      const collision=[a,c].filter(p=>arena.physics.ray(p,down,7)?.obj===u).length
      sample(n,eye,aim,43,{standing:u.standing,cable:stay.standing,neighbors:points.filter(c=>c.alive).length,collisions:collision,
        pending:!!u.failure,sag:round(u.sag),road:b.roadOpen?'open':'closed',surface:[a,c].map(p=>b.surfaceAt(p,.8))})
    }
  }
}else if(scene==='recovery'){
  method='Northbank at street level. A single cold round directed at the lower silhouette, then no input. The witness camera tracks the walk from the same offset.'
  for(let n=0;n<16;n++)tick()
  const at=vec(66.74,0,-538.55), a=arena.crowd.people.reduce((a,b)=>a.p.distanceTo(at)<b.p.distanceTo(at)?a:b)
  individual={id:a.id,start:a.p.toArray(),size:a.style.size}
  player.eye.copy(a.p).add(vec(-.8,1.66,3))
  let hit
  for(const x of [0,.07,-.07,.13,-.13,.18,-.18,.24,-.24]){
    target=a.p.clone().add(vec(x,.32,0))
    player.dir.copy(target).sub(player.eye).normalize()
    hit=arena.crowd.personRay(player.eye,player.dir,4)
    if(hit?.person===a&&hit.bodyPart==='leg')break
  }
  if(hit?.person!==a||hit.bodyPart!=='leg')throw Error('No lower silhouette visible')
  for(let n=0;n<=440;n++){
    lastStep=n
    if(n)tick(n===1,4)
    if(n===1&&!a.injury?.down)throw Error('Expected recoverable contact')
    if(n%30===0||n===1||n===440){
      const values={dead:a.dead,injured:arena.score.injured,down:a.injury?.pause>0,speed:round(a.speed),root:a.p.toArray().map(round)}
      transition.push({n,...values})
      if([0,30,120,270,330,440].includes(n)){
        const eye=a.p.clone().add(vec(-3.13,1.64,.77)),aim=a.p.clone().add(vec(0,.78,-.16))
        sample(n,eye,aim,47,values)
      }
    }
  }
}else if(scene==='pedestrian'){
  method='Northbank at street level. A single Arc cutter pulse at tick 1 after 16 settling steps. The camera, NPC and player are not repositioned after contact.'
  for(let n=0;n<16;n++)tick()
  const at=vec(66.74,0,-538.55), a=arena.crowd.people.reduce((a,b)=>a.p.distanceTo(at)<b.p.distanceTo(at)?a:b)
  individual={id:a.id,start:a.p.toArray(),size:a.style.size}
  player.eye.copy(a.p).add(vec(-.8,1.66,3))
  target=a.p.clone().add(vec(0,1.02,0))
  player.dir.copy(target).sub(player.eye).normalize()
  const eye=a.p.clone().add(vec(-3.13,1.64,.77)),aim=a.p.clone().add(vec(0,.78,-.16))
  const status=()=>{
    rig.begin()
    const present=arena.crowd.people.includes(a)
    if(present)rig.draw(a,0)
    const maxSide=rig.parts.reduce((n,t)=>Math.max(n,t.s.x,t.s.y,t.s.z),0)
    return {present,dead:a.dead,settled:!!a.settled,age:round(a.deathAge||0),parts:rig.parts.length,
      maxSide:round(maxSide),root:a.p.toArray().map(round)}
  }
  for(let n=0;n<=735;n++){
    lastStep=n
    if(n)tick(n===1,1)
    if(n===1&&!a.dead) throw Error('Cutter did not reach expected subject')
    if(n%30===0||n===1||n===721)transition.push({n,...status()})
    if([0,1,16,30,65,240,600,660,690,735].includes(n))sample(n,eye,aim,47,status())
  }
}else if(scene==='tower'){
  method='From the opening position with pitch −0.35 and yaw −0.335. Hold Impulse for the first 36 ticks and release.'
  player.eye.set(3,66,96)
  player.pitch=-.35
  player.yaw=-.335
  player.orient()
  target=player.eye.clone().addScaledVector(player.dir,65)
  const eye=vec(3,66,96),aim=target.clone().add(vec(0,-7,0))
  for(let n=0;n<=540;n++){
    lastStep=n
    if(n)tick(n<=36)
    const values={towers:arena.score.counts.tower,floors:arena.score.counts.floors,falling:arena.falling.length,
      pieces:arena.rubble.size,piles:arena.ruins.length,visibleCasualtyModels:arena.crowd.people.filter(a=>a.dead).length}
    if(n%30===0)transition.push({n,...values,fatalities:arena.score.fatalities.civilian})
    if([0,36,63,100,154,240,360,540].includes(n))sample(n,eye,aim,72,values)
  }
}else throw Error('Supply bridge, shoulder, pedestrian or tower')
console.log(JSON.stringify({scene,method,seed:10987,gl:gl.version,inputOrigin:player.eye.toArray(),target:target.toArray(),individual,events,frames,transition},null,1))
r.releaseRun();arena.dispose();gl.close()
