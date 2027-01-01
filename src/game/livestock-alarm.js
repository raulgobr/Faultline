import {vec} from './common.js'

// What the animals hear, see and smell. Each kind of event frightens within so many
// metres: a fixed reach and one more for every metre of its size.
const LOUD={blast:[36,9],petrolBlast:[90,0],gasBurst:[70,0],chargeBlow:[70,0],tankRupture:[60,0],reactorBlast:[600,0],reactorFront:[600,0],planeCrash:[260,0],damBreak:[260,0],quarryBlast:[110,6],meteor:[120,0],
  shoot:[42,0],shotgun:[60,0],auto:[46,0],rifle:[40,0],tankShot:[90,0],rocketFire:[70,0],missileLaunch:[60,0],fire:[30,2],forestFire:[70,0],
  thunder:[70,0],lightning:[120,0],treeFall:[22,1],steelBreak:[40,2],trainDerail:[150,0],impact:[9,3.2],crumple:[14,2],snap:[8,1],horn:[18,0],trainHorn:[40,0],quarryHorn:[60,0],
  sonicBoom:[160,0],jetPass:[90,0],bossStep:[60,0],floodWave:[200,0],reactorAlarm:[6000,0],reactorCritical:[6000,0]}
const STRONG=new Set(['blast','petrolBlast','gasBurst','chargeBlow','reactorBlast','planeCrash','damBreak','lightning','trainDerail','meteor'])
const AGAIN=.2           // seconds in which the same noise counts once
const LOW=85,OVER=75     // metres of height, and to the side, of an aircraft that scares
const at=vec()

export class Alarm{
  constructor(system){
    this.system=system
    this.next=0
    this.last=new Map()
  }
  hear(kind,p,size,dir,obj){
    const reach=LOUD[kind]
    if(!reach||!p||obj?.kind==='animal')return
    const {system}=this,far=reach[0]+reach[1]*(size||1)
    if(!system.anyone(p,far))return
    if(kind==='blast')system.blast(p,size)
    else if(kind==='shotgun')system.contact.pellets(p,dir)
    if(system.time-(this.last.get(kind)??-1)<AGAIN)return
    this.last.set(kind,system.time)
    system.scare(p,far,STRONG.has(kind)?1.2:.85)
  }
  step(time){
    if(time<this.next)return
    this.next=time+.4
    const {system}=this
    const storm=system.arena.disasters?.run
    for(const f of system.awake){
      this.sky(f)
      this.fire(f)
      if(storm?.kind==='tornado'&&f.distance(storm.p)<90)this.storm(f,storm)
    }
  }
  // A tornado frightens from afar. Whoever it reaches has no weight any more: as a
  // loose body it is taken up like all the rest, see tornado-catch.js.
  storm(f,{p,r,power}){
    const {system}=this
    system.scare(p,120,.9)
    for(const h of f.herds)for(const a of h.members){
      if(a.loose||a.dead||a.away(p.x,p.z)>r+5*(power||1))continue
      const d=Math.max(1,a.away(p.x,p.z))
      system.harm.knock(a,vec((p.z-a.p.z)/d*5,4.5,(a.p.x-p.x)/d*5),2)
    }
  }
  // Helicopters and jets low over a pasture, and the player in one.
  sky(f){
    const {arena,visitor}=this.system
    if(visitor.wheels&&!visitor.low&&visitor.speed>12)this.over(f,visitor.x,visitor.y,visitor.z)
    for(const u of arena.response?.units??[])if(u.kind==='helicopter'||u.kind==='fighter')this.over(f,u.p.x,u.p.y,u.p.z)
    for(const u of arena.airtraffic?.planes??[])if(u.p&&u.state!=='parked')this.over(f,u.p.x,u.p.y,u.p.z)
  }
  over(f,x,y,z){
    if(f.distance(at.set(x,0,z))>OVER||y-this.system.ground(x,z)>LOW||y-this.system.ground(x,z)<4)return
    this.system.scare(at,OVER+20,.6)
  }
  // The heat of a forest fire, wherever it comes from.
  fire(f){
    const {arena}=this.system,fire=arena.wildfire
    if(!fire?.heat||!(fire.burning>0))return
    for(let i=0;i<8;i++){
      const w=i*Math.PI/4,x=f.x+Math.sin(w)*(f.reach+18),z=f.z+Math.cos(w)*(f.reach+18)
      if(fire.heat(x,z)<.05)continue
      this.system.scare(at.set(x,0,z),f.reach+45,.8)
      return
    }
  }
}
