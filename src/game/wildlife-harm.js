import {vec} from './common.js'
import {NATURE} from './world.js'
import {MEASURES} from './wildlife-pose.js'
import {knock} from './wildlife-fall.js'

// What the animals hear, and what hits them: blasts, pellets, vehicles, things
// that fall. Also the way that a car sees one of them on the road.
// Metres at which a noise makes them run, and how much further for a big one.
const LOUD={blast:[95,9],collapse:[150,2],impact:[24,7],shatter:[26,3],shoot:[62,0],throw:[20,0],auto:[80,0],shotgun:[92,0],rifle:[70,4],tankShot:[130,0],missileLaunch:[90,0],
  petrolBlast:[150,3],gasBurst:[90,0],chargeBlow:[120,0],meteor:[160,0],sonicBoom:[320,0],jetPass:[120,0],lightning:[110,0],thunder:[60,0],treeFall:[44,0],treeBurn:[30,0],
  sawStart:[42,0],bossStep:[110,0],horn:[34,0],crumple:[34,0],trainHorn:[90,0],planeCrash:[420,0],quarryBlast:[330,0],damBreak:[300,0],reactorBlast:[4000,0],reactorFront:[600,0],
  birdsRise:[26,0],waterDrop:[36,0],cableSnap:[80,0]}
const PELLETS=38,CONE=.085
const HEAVY=.35          // tons from which a thing that falls strikes an animal down
const spot=vec()

export class Harm{
  constructor(wild){
    Object.assign(this,{wild,turn:0,noted:-60})
  }
  event(kind,p,size,dir,obj){
    if(!p)return
    if(kind==='blast'||kind==='petrolBlast'||kind==='planeCrash')this.blast(p,kind==='planeCrash'?22:size)
    else if(kind==='shotgun')this.pellets(p,dir)
    const loud=LOUD[kind]
    if(loud&&(kind!=='impact'||size>1.6))this.wild.scare(p,loud[0]+loud[1]*size,kind)
  }
  // Thrown away from the middle of the blast, the light ones farther.
  blast(p,radius){
    const {wild}=this,reach=radius*1.25+1.5
    for(const g of wild.awake)for(const a of g.members){
      const dx=a.x-p.x,dy=a.y+.5-p.y,dz=a.z-p.z,d=Math.hypot(dx,dy,dz)
      if(d>reach)continue
      const alive=!a.dead,m=MEASURES[a.kind],push=(1-d/reach)*Math.min(17,radius*2.2)*Math.min(1.5,(60/m.mass)**.22)+1.5
      knock(a,dx/(d||1)*push,Math.max(1.6,push*.55),dz/(d||1)*push)
      a.soot=Math.min(1,a.soot+.75*(1-d/reach))
      if(alive)this.fell(a)
    }
  }
  pellets(p,dir){
    if(!dir)return
    for(const g of this.wild.awake)for(const a of g.members){
      const m=MEASURES[a.kind],dx=a.x-p.x,dy=a.y+m.tall*.5-p.y,dz=a.z-p.z,along=dx*dir.x+dy*dir.y+dz*dir.z
      if(a.dead||along<.3||along>PELLETS)continue
      const off=Math.hypot(dx-dir.x*along,dy-dir.y*along,dz-dir.z*along)
      if(off>m.tall*.34+along*CONE*.5)continue
      const push=3.4*Math.min(1.6,(70/m.mass)**.4)*(1-along/PELLETS*.6)
      // A bear takes more than one shell from afar.
      if(m.mass>150&&along>14&&++a.hurt<2)continue
      knock(a,dir.x*push,.9,dir.z*push)
      this.fell(a)
    }
  }
  // Quietly noted, and never more than once in a while.
  fell(a){
    const {wild}=this
    wild.cry('animalFall',a.x,a.y,a.z,MEASURES[a.kind].tall,{species:a.species})
    if(wild.time-this.noted<60)return
    this.noted=wild.time
    wild.arena.emit('notice',vec(a.x,a.y,a.z),1,null,{text:'Wildlife hurt',sub:'No points for that.',tone:'info'})
  }
  step(dt){
    const {wild}=this,{arena,player}=wild,{craft}=player
    if(craft?.obj)this.run(craft.obj,craft.v)
    // Whatever moves fast: cars, wrecks, stones, logs. A few of them each step.
    this.turn++
    let i=0
    for(const o of arena.active){
      if((i+++this.turn)%4||o===craft?.obj)continue
      if((o.speedBefore??0)<3.2||!(o.mass>HEAVY||o.vehicle))continue
      this.run(o,o.beforeV)
    }
    if((this.turn&7)===0)for(const car of arena.cars)if(car.velocity>4&&car.p.z<NATURE.bottom)this.pass(car)
  }
  // Does this body meet an animal? `v` is how fast it moves.
  run(o,v){
    if(!v)return
    const speed=Math.hypot(v.x,v.y,v.z)
    if(speed<2.6)return
    const flat=Math.hypot(v.x,v.z),{x,y,z,w}=o.q,fx=-2*(x*z+w*y),fz=2*(x*x+y*y)-1
    // The way that it goes, and how long and wide it is along that way: a car that
    // slides sideways is wide. What falls from above goes nowhere.
    const ux=flat>1?v.x/flat:fx,uz=flat>1?v.z/flat:fz,c=Math.abs(fx*ux+fz*uz)*.5,s=Math.abs(fx*uz-fz*ux)*.5
    const long=c*o.s.z+s*o.s.x,half=s*o.s.z+c*o.s.x+.3,reach=Math.hypot(long,half)+.6
    for(const g of this.wild.awake){
      if(Math.hypot(g.x-o.p.x,g.z-o.p.z)>reach+90)continue
      for(const a of g.members){
        const dx=a.x-o.p.x,dz=a.z-o.p.z
        if(a.dead&&a.rests||dx*dx+dz*dz>reach*reach||o.p.y-o.s.y*.5>a.y+MEASURES[a.kind].tall||o.p.y+o.s.y*.5<a.y)continue
        // Nobody is hit beside it or behind its tail.
        const along=dx*ux+dz*uz
        if(Math.abs(dx*uz-dz*ux)>half||along>long+.55||along<-long)continue
        // One that flies along with it already is not hit again.
        if(a.dead&&a.vx*v.x+a.vz*v.z>flat*flat*.5)continue
        const alive=!a.dead,k=Math.min(1.1,.75+speed*.01)
        knock(a,v.x*k+dx*.6,1.4+speed*.16,v.z*k+dz*.6)
        if(alive)this.fell(a)
      }
    }
  }
  // A car of the traffic, which follows its lane and is no loose body.
  pass(car){
    for(const g of this.wild.awake){
      if(Math.hypot(g.x-car.p.x,g.z-car.p.z)>110)continue
      const f=spot.set(0,0,-1).applyQuaternion(car.q)
      for(const a of g.members){
        const dx=a.x-car.p.x,dz=a.z-car.p.z,along=dx*f.x+dz*f.z,side=Math.abs(dx*f.z-dz*f.x)
        if(a.dead||along<-1||along>car.s.z*.5+1.2||side>car.s.x*.5+.2||Math.abs(car.p.y-a.y)>2.5)continue
        knock(a,f.x*car.velocity,1.5+car.velocity*.14,f.z*car.velocity)
        this.fell(a)
      }
    }
  }
  // Free road ahead of a car, see playerRoom() in player-traffic.js.
  room(car,fx,fz){
    let least=Infinity
    for(const g of this.wild.awake){
      const gx=g.x-car.p.x,gz=g.z-car.p.z
      if(gx*gx+gz*gz>95*95)continue
      for(const a of g.members){
        // Nobody waits behind one that will not get up again.
        if(a.dead&&a.rests)continue
        const x=a.x-car.p.x,z=a.z-car.p.z,along=x*fx+z*fz
        if(along<0||along>46||Math.abs(a.y-car.p.y)>3)continue
        const vx=a.dead?0:-Math.sin(a.yaw)*a.speed,vz=a.dead?0:-Math.cos(a.yaw)*a.speed,side=x*fz-z*fx,later=side+(vx*fz-vz*fx)*.9
        // On the lane now, or a moment later.
        if(Math.min(Math.abs(side),Math.abs(later))>car.s.x*.5+.7&&side*later>0)continue
        least=Math.min(least,Math.max(0,along-car.s.z*.5-1.9))
      }
    }
    return least
  }
  // The bear throws the player over. It costs a little and happens once.
  paw(a){
    const {wild}=this,{player,arena}=wild,dx=player.eye.x-a.x,dz=player.eye.z-a.z,d=Math.hypot(dx,dz)||1
    a.hover=Math.max(a.hover,.01);a.vy=2
    player.velocity.x=dx/d*9;player.velocity.z=dz/d*9;player.velocity.y=4.6
    player.grounded=false
    arena.response?.hurt?.({power:7,v:vec(dx/d,0,dz/d)})
    wild.cry('animalCall',a.x,a.y+1,a.z,2,{species:'bear',tribe:'bear',voice:'roar',pitch:1})
  }
}
