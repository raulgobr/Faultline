import {vec,quat} from './common.js'
import {STATIONS,SPANS,LENGTH,PLATFORM,along,onLoop,spanAt} from './viaduct-route.js'
import {carHulls,carSize,carShell,carRiders,SPACING,BOGIE,LONG,WIDE,TALL,MIDDLE} from './train-model.js'
import {drive,makeRake,seat,sway,haltAt} from './train-run.js'
import {derail,throwOff,stepWrecks,push,blastTrain,hitTrain,pullTrain} from './train-wreck.js'
import {watchTrack} from './train-track.js'
import {CHASSIS} from './train-dents.js'
import {blame} from './score.js'
import {TAG} from './tracks.js'
import {lighting} from './looks.js'
import {displayed} from './motion.js'

// The elevated railway. While a car is on the rails its place follows from one
// number, and the solver only knows a box that moves along. A car that leaves
// the rails is an ordinary heavy body, see train-wreck.js.
//   trains   [{name,cars,p,v,derailed}] for sounds, missions and the map
//   rakes    rows of cars that are still on the rails, see train-run.js
//   broken   true as soon as a piece of the track is missing
//   derailed how many cars have left the rails so far
const MASS=26,HEALTH=100
// Where the first cars are when the city opens: one comes toward the start.
const STARTS=[{at:128,livery:0,name:'Red train'},{at:554.5,livery:1,name:'Blue train'}]
// The map marks the stops where their platforms are.
const stops=STATIONS.map(a=>{
  const {x,z}=along(a.s)
  return {...a,p:vec(x,PLATFORM,z)}
})
const NEAR=78,CAST=140,NONE=[]

function makeCar(train,index){
  const riders=carRiders(train.index*17+index*5+3)
  return {kind:'train',train,index,p:vec(),q:quat(),s:carSize(),hulls:carHulls(),mass:MASS,hp:HEALTH,
    roll:0,rail:null,active:false,riders:riders.parts,ridersLit:riders.lit,aboard:riders.count,lost:0,parts:CHASSIS,casters:NONE,mesh:null}
}
function makeTrain(start,index){
  const train={index,name:start.name,livery:start.livery,cars:[],p:null,v:0,derailed:false,horn:0,get speed(){return this.v}}
  for(let i=0;i<4;i++)train.cars.push(makeCar(train,i))
  train.p=train.cars[0].p
  return train
}

export function createTrain(arena,player){
  if(!arena.city.rail)return null
  const trains=STARTS.map(makeTrain),line={
    name:'train',arena,player,trains,rakes:[],wrecks:[],broken:false,derailed:0,held:false,nextHit:0,
    gone:new Uint8Array(SPANS.length),foreign:new Uint8Array(SPANS.length),stations:stops,length:LENGTH,at:along,aboard:null,
    // What arena.kick() and arena.activate() ask about a car on the rails.
    push:(car,impulse,point)=>push(line,car,impulse,point),
    // Something in the way of a train that does not give way, see boss-crush.js.
    derail:(train,car)=>{if(car.rail)throwOff(line,car)},
    step:dt=>step(line,dt),
    event:(kind,p,size,dir,obj)=>hear(line,kind,p,size,dir,obj),
    draw:(scene,view,cast)=>draw(line,scene,view,cast),
    hud:()=>card(line),
    dispose:()=>dispose(line)
  }
  trains.forEach((train,i)=>{
    const rake=makeRake(train.cars.slice(),onLoop(STARTS[i].at+1.5*SPACING),0,true)
    line.rakes.push(rake)
    train.cars.forEach((car,k)=>{
      car.rail=line
      seat(rake.s-k*SPACING,0,car.p,car.q)
      arena.physics.attach(car,true)
    })
  })
  return line
}

const before=vec(),turn=quat(),nextP=vec(),nextQ=quat()
function step(line,dt){
  const {arena,rakes}=line
  watchTrack(line)
  line.held=line.broken||!!arena.disasters?.active||!powered(line)
  for(let i=0;i<rakes.length;i++){
    const rake=rakes[i]
    if(!drive(line,rake,dt))continue
    advance(line,rake,dt)
  }
  if(line.broken)overEdge(line)
  if(line.wrecks.length)stepWrecks(line,dt)
  // The first cars that are still on the rails speak for their train.
  for(let i=0;i<line.trains.length;i++)line.trains[i].v=0
  for(let i=rakes.length-1;i>=0;i--){
    const {v,cars:[first]}=rakes[i]
    first.train.v=v
    first.train.p=first.p
  }
}
const powered=line=>{
  const {power}=line.arena
  if(!power?.lit)return true
  for(const rake of line.rakes){const {p}=rake.cars[0];if(!power.lit(p.x,p.z))return false}
  return true
}
function advance(line,rake,dt){
  const {player}=line
  if(player&&rake.v>1)shove(line,rake.cars[0],rake.v,dt)
  for(let k=0;k<rake.cars.length;k++){
    const car=rake.cars[k],s=rake.s-k*SPACING
    const curve=seat(s,car.roll,nextP,nextQ)
    sway(car,s,rake.v,dt,curve)
    if(player&&onRoof(car,player))carry(car,player,nextP,nextQ)
    car.p.copy(nextP)
    car.q.copy(nextQ)
    car.body.setNextKinematicTranslation(nextP)
    car.body.setNextKinematicRotation(nextQ)
  }
}

// Somebody who stands on a roof rides along: the car takes him with it by its
// own way in this step, turns included.
const FEET=1.67
const feet=vec()
export function onRoof(car,player){
  if(player.craft||player.flying&&!player.grounded)return false
  const {eye}=player,dx=eye.x-car.p.x,dz=eye.z-car.p.z
  if(dx*dx+dz*dz>64||Math.abs(eye.y-FEET-car.p.y-MIDDLE)>.5)return false
  feet.set(dx,0,dz).applyQuaternion(turn.copy(car.q).conjugate())
  return Math.abs(feet.x)<WIDE/2+.3&&Math.abs(feet.z)<LONG/2+.5
}
function carry(car,player,p,q){
  before.copy(player.eye).sub(car.p).applyQuaternion(turn.copy(car.q).conjugate())
  before.applyQuaternion(q).add(p)
  // Leaning and rocking stay out of the height, or the view would swim.
  player.eye.x=before.x
  player.eye.z=before.z
  const yaw=Math.atan2(q.y,q.w)-Math.atan2(car.q.y,car.q.w)
  player.yaw+=2*Math.atan2(Math.sin(yaw),Math.cos(yaw))
  player.orient()
}

// Whoever stands on the track is pushed along by the first car and slides off
// to the side of it. That hurts, but it does not stop somebody like him.
const ASIDE=7,HURTS=16,way=vec()
function shove(line,car,v,dt){
  const {player,arena}=line
  if(player.craft)return
  feet.copy(player.eye).sub(car.p)
  if(feet.lengthSq()>90)return
  feet.applyQuaternion(turn.copy(car.q).conjugate())
  if(Math.abs(feet.x)>WIDE/2+.35||Math.abs(feet.y)>MIDDLE+.3||feet.z>-LONG/2+2.5||feet.z<-LONG/2-.7)return
  way.set((feet.x<0?-1:1)*ASIDE,0,-v-.6).applyQuaternion(car.q)
  player.eye.addScaledVector(way,dt)
  if(arena.time<line.nextHit)return
  line.nextHit=arena.time+1.2
  arena.emit('impact',player.eye.clone(),2.4,way.clone().normalize())
  arena.response?.hurt({v:way.clone(),power:Math.min(HURTS,v*1.6)})
}

// A car needs sound track below both bogies.
function overEdge(line){
  const {gone,foreign}=line
  for(const rake of line.rakes.slice())for(let k=0;k<rake.cars.length;k++){
    const s=rake.s-k*SPACING,front=spanAt(s+BOGIE+.4).i,back=spanAt(s-BOGIE).i
    if(!gone[front]&&!gone[back])continue
    blame(line.arena,foreign[gone[front]?front:back],()=>derail(line,rake.cars[k],null))
    // The rest of this rake is a new one now. It is looked at in the next step.
    break
  }
}

function hear(line,kind,p,size,dir,obj){
  if(kind==='blast')blastTrain(line,p,size)
  else if(kind==='pierce')hitTrain(line,p,size*5,dir)
  else if(kind==='wellPulse')pullTrain(line,p)
}

const poseP=vec(),poseQ=quat()
function draw(line,scene,view,cast){
  const {eye,moving,shadowObjects,tracks}=scene
  const glow=lighting(view.look).night>.3,late=view.alpha==null||view.resetMotion?0:(1-view.alpha)/60
  for(const rake of line.rakes)for(let k=0;k<rake.cars.length;k++){
    const car=rake.cars[k],shell=carShell(car.train.livery,glow)
    let {p,q}=car
    if(late&&rake.v){
      seat(rake.s-k*SPACING-rake.v*late,car.roll,poseP,poseQ)
      p=poseP;q=poseQ
    }
    const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,d2=dx*dx+dy*dy+dz*dz
    if(cast&&d2<CAST*CAST)shadowObjects.place(scene.model(shell.plain),p,q)
    if(!scene.visible(dx,dy,dz,LONG*.55))continue
    const tag=tracks.follow(car,p,q)*TAG,into=scene.closeTo?.(d2,LONG*.5)?moving.close:moving,put=parts=>into.place(scene.model(parts),p,q,tag)
    if(d2>NEAR*NEAR)put(shell.plain)
    else{
      put(shell.shell)
      put(glow?car.ridersLit:car.riders)
      leaves(scene,into,shell,rake.doors,p,q,tag)
    }
    if(k===0&&car.index===0)put(shell.front)
    if(k===rake.cars.length-1)put(shell.rear)
  }
  if(line.wrecks.length)drawWrecks(line,scene,view,cast)
}
// Cars that lie about keep the dents they got, each in a model of its own.
function drawWrecks(line,scene,view,cast){
  const {eye,moving,shadowObjects,tracks}=scene
  for(const car of line.wrecks){
    const {p,q}=displayed(car,view),dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,d2=dx*dx+dy*dy+dz*dz
    if(cast&&d2<CAST*CAST)shadowObjects.place(scene.model(car.shade),p,q)
    const into=scene.closeTo?.(d2,LONG*.5)?moving.close:moving
    if(scene.visible(dx,dy,dz,LONG*.6))into.place(scene.model(car.mesh),p,q,tracks.follow(car,p,q)*TAG)
  }
}
const aside=vec()
function leaves(scene,into,shell,open,p,q,tag){
  for(let i=0;i<2;i++){
    aside.set(0,0,(i?1:-1)*open*.62).applyQuaternion(q).add(p)
    into.place(scene.model(shell.leaves[i]),aside,q,open>0&&open<1?0:tag)
  }
}

function card(line){
  const {player,rakes}=line
  if(!player)return null
  for(const rake of rakes)for(const car of rake.cars)if(onRoof(car,player)){
    if(line.held||!rake.whole)return {id:'train',title:'Loop Line',text:'Service suspended',tone:'warn'}
    const stop=STATIONS[rake.next].name.toLowerCase().replace(/\b./g,c=>c.toUpperCase())
    return {id:'train',title:'Loop Line',text:'Next stop: '+stop,tone:'info'}
  }
  return null
}
function dispose(line){
  line.trains.length=line.rakes.length=line.wrecks.length=0
  line.arena=line.player=null
}
