import {rouse,leave} from './birds-flock.js'
import {tile,TILE} from './crowd-grid.js'

// What drives birds up. A noise reaches as far as it is loud, people and cars only
// when they come close.
const {sqrt,min,max,abs,sin,cos}=Math
const FEELS=45            // metres ahead of a fire
// Reach in metres, how it grows with the size of the event, and how loud it is.
const noises={
  collapse:[190,1.2,1],bossFall:[260,0,1],bossStep:[90,0,.7],bossArrive:[200,0,1],slabLand:[45,2,.6],
  // A tower groans before it goes, and the birds know before anybody else.
  creak:[80,2,.8],steelGroan:[70,2,.7],steelBreak:[90,2,.8],
  blast:[95,5,1],impact:[40,5,.7],meteor:[240,0,1],petrolBlast:[260,0,1],gasBurst:[130,6,1],tankRupture:[260,0,1],transformerBlow:[120,0,.9],
  chargeBlow:[170,0,1],quarryBlast:[300,0,1],shoot:[62,0,.6],auto:[62,0,.6],rifle:[62,0,.6],shotgun:[80,0,.8],tankShot:[130,0,1],cannon:[110,0,1],
  rocketFire:[80,0,.8],missileLaunch:[90,0,.8],shatter:[30,1,.5],facadeBurst:[70,2,.8],crumple:[30,2,.5],horn:[14,0,.2],trainHorn:[60,0,.5],
  thunder:[200,0,.6],lightning:[160,0,.9],sonicBoom:[400,0,1],jetPass:[150,0,.9],planeCrash:[320,0,1],takeoff:[130,0,.8],touchdown:[110,0,.6],
  treeFall:[60,0,.7],damBreak:[400,0,1],quakeStart:[900,0,1],reactorAlarm:[400,0,.6],cableSnap:[120,0,.8]
}
// How close a vehicle of the forces may come. Those with a siren are heard before.
const nears={tank:34,apc:26,truck:18,patrol:17,engine:20,ambulance:17,helicopter:46}
const ENOUGH=3.2
const DEAD=1100,HUSH=240   // of the reactor blast: metres without a bird, seconds of silence

export function alarm(birds,x,z,reach,loud,sound=true){
  const {pool}=birds
  let up=0
  for(const f of pool.flocks){
    if(!f.alive||f.leaving)continue
    const dx=f.x-x,dz=f.z-z,d=sqrt(dx*dx+dz*dz),r=reach+(f.place?.r??0)
    if(d>r)continue
    up+=raise(birds,f,x,z,loud*(1-.55*d/r),sound)
  }
  return up
}
// One flock goes up, and whoever listens hears its wings.
// After a few frights in a short time it has had enough and looks for another place.
export function raise(birds,f,x,z,loud,sound=false){
  const up=rouse(birds.pool,f,x,z,loud,sound)
  f.nerves+=loud
  if(f.nerves>ENOUGH&&f.place&&!f.follow&&!f.leaving)flee(birds,f,x,z,80+birds.pool.dice()*80)
  if(up>2&&birds.arena.time-birds.called>.25){
    birds.called=birds.arena.time
    birds.spotted.set(f.x,f.y+1,f.z)
    birds.arena.emit?.('birdsRise',birds.spotted,up)
  }
  return up
}
export function hear(birds,kind,p,size){
  if(kind==='reactorBlast'){hush(birds,p);return}
  const n=noises[kind]
  if(!n||!p)return
  const now=birds.arena.time
  // A burst of fire is one noise: the same one is heard four times a second at most.
  if(kind===birds.heard&&now-birds.heardAt<.25)return
  birds.heard=kind;birds.heardAt=now
  alarm(birds,p.x,p.z,n[0]+n[1]*min(40,size||0),n[2])
}
// Nothing lives near the reactor any more, and everywhere else it is quiet for minutes.
function hush(birds,p){
  const {pool}=birds
  birds.silentUntil=birds.arena.time+HUSH
  birds.dead={x:p.x,z:p.z,r:DEAD}
  for(const f of pool.flocks)if(f.alive)Math.hypot(f.x-p.x,f.z-p.z)<DEAD?pool.disperse(f):leave(pool,f,p.x,p.z)
}
function threat(f,x,z,reach,speed){
  if(f.threatCount>=8)return
  const o=f.threatCount++*4
  f.threats[o]=x;f.threats[o+1]=z;f.threats[o+2]=reach;f.threats[o+3]=speed
}
// The smoke that hangs over a place or right beside it, or null.
export function smoky(arena,{x,z}){
  const plumes=arena.crowd?.smoke?.plumes
  if(plumes)for(let n=0;n<plumes.length;n++){
    const s=plumes[n],dx=s.x-x,dz=s.z-z,reach=(s.wide??6)+20
    if(dx*dx+dz*dz<reach*reach)return s
  }
  return null
}
// Nobody keeps to a place that is gone, lies in smoke or is about to burn, not even
// those that only circle over it.
function unfit(birds,f){
  const {arena}=birds,{place}=f
  if(!place.stands()){flee(birds,f,f.x,f.z+1,60);return true}
  const smoke=smoky(arena,f)
  if(smoke){flee(birds,f,smoke.x,smoke.z,70);return true}
  // They feel a forest fire before it is there: every look goes another way.
  const fire=arena.wildfire
  if(fire?.heat){
    const a=birds.tick*2.4,x=f.x+cos(a)*FEELS,z=f.z+sin(a)*FEELS
    if(fire.heat(x,z)>.05||fire.heat(f.x,f.z)>.05){flee(birds,f,x,z,300);return true}
  }
  return false
}
// Who is near this flock, asked a few times a second for one flock after the other.
export function watch(birds,f){
  const {arena,player}=birds,r=(f.place?.r??3)+2
  f.threatCount=0
  if(f.place&&!f.leaving&&unfit(birds,f)||f.mode!=='rest')return
  const eye=player?.eye??arena.viewer
  if(eye){
    const craft=player?.craft,wings=craft?.wings,v=craft?.v??player?.velocity,speed=v?sqrt(v.x*v.x+v.z*v.z):0
    const dx=eye.x-f.x,dy=eye.y-f.y,dz=eye.z-f.z,d=sqrt(dx*dx+dz*dz)
    // A jet is heard from far off, rotors even when they stand still in the air.
    const reach=wings==='jet'?70+speed*.5:wings?46+speed*.5:player?.flying&&speed>9?10+speed*.5:0
    if(reach&&abs(dy)<70&&d<reach&&(wings!=='jet'||speed>9)){raise(birds,f,eye.x,eye.z,.9);return}
    if(d<r+9&&abs(dy)<6)threat(f,eye.x,eye.z,1.5+speed*.55,speed)
  }
  const bins=arena.crowd?.bins
  if(bins&&f.place?.ground)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const list=bins.get(tile(f.x+i*TILE,f.z+j*TILE))
    if(list)for(let n=0;n<list.length;n++){
      const a=list[n],dx=a.p.x-f.x,dz=a.p.z-f.z
      if(a.dead||a.indoor||dx*dx+dz*dz>r*r)continue
      const speed=a.speed??0
      threat(f,a.p.x,a.p.z,speed>2.4?3.2:.85,speed)
    }
  }
  const cars=arena.cars
  if(cars&&f.place?.ground)for(let n=0;n<cars.length;n++){
    const c=cars[n],dx=c.p.x-f.x,dz=c.p.z-f.z,d=dx*dx+dz*dz
    if(d>900)continue
    const speed=abs(c.velocity??0)
    if(speed>1&&d<(r+3)*(r+3))threat(f,c.p.x,c.p.z,2.4+speed*.22,speed)
  }
  const units=arena.response?.units
  if(units)for(let n=0;n<units.length;n++){
    const u=units[n],reach=nears[u.kind]
    if(!reach||u.hp<=0||u.stopped)continue
    const dx=u.p.x-f.x,dz=u.p.z-f.z
    if(dx*dx+dz*dz<reach*reach&&u.p.y-f.y<45){raise(birds,f,u.p.x,u.p.z,.55);return}
  }
}
// The flock gives up its place for so many seconds.
export function flee(birds,f,x,z,seconds){
  if(f.place){f.place.quiet=max(f.place.quiet,birds.arena.time+seconds);f.place.flock=null}
  leave(birds.pool,f,x,z)
  f.place=null
}
