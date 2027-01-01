import {limit,finite,carry,afar} from './audio-space.js'
import {Weather} from './audio-storm.js'
import {Havoc} from './audio-havoc.js'
import {Railway} from './audio-rails.js'
import {Giant} from './audio-giant.js'
import {Mains} from './audio-mains.js'
import {Wings,Apron} from './audio-wings.js'
import {Ambience} from './audio-ambience.js'
import {Fair} from './audio-fair.js'
import {CargoCity} from './audio-cargo.js'
import {Airfield} from './audio-airliners.js'
import {Country} from './audio-country.js'
import {Animals,fauna} from './audio-animals.js'
import {Fellings,Woodfire} from './audio-wildfire.js'
import {Works} from './audio-mountain.js'
import {Meltdown} from './audio-blast.js'

// Whole houses and oil tanks on fire. All that burns adds to one deep roar,
// which comes from where most of the heat is. Single flames are in
// audio-scape.js.
const BLAZE=['blaze','blaze draught','blaze crackle']
export class Blazes{
  constructor(){
    this.at={x:0,y:0,z:0}
    this.from={level:1,high:1,rate:1,pan:0,distance:0,cut:20000}
    this.heat=0
  }
  // `bays` rooms burn around p. What is far away counts as little as it is heard.
  add(eye,p,bays){
    if(!p||!(bays>0))return
    const {at}=this,near=bays*carry(Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z))**2
    this.heat+=near
    at.x+=p.x*near
    at.y+=p.y*near
    at.z+=p.z*near
  }
  step(ear,loops,arena,t){
    const {at,from}=this,houses=arena?.blaze?.fires,tanks=arena?.refinery?.alight
    this.heat=at.x=at.y=at.z=0
    if(houses)for(const fire of houses)this.add(ear.eye,fire.eye,finite(fire.count))
    if(tanks)for(const tank of tanks)this.add(ear.eye,tank.fire,finite(tank.r)*4)
    const {heat}=this
    if(!heat)return loops.hush(BLAZE,.6)
    at.x/=heat
    at.y/=heat
    at.z/=heat
    afar(ear,at,8,from)
    // The sum above has lost its share to the distance already.
    const {high}=from,force=limit((heat/26)**.5,0,1.25),lick=.86+.14*Math.sin(t*3.1+2*Math.sin(t*1.3))
    from.level=ear.home&&from.cut<1000?.6:1
    loops.set('blaze',{texture:'roar',hz:125,q:.14,level:.95*force*lick,pitch:.92-.16*force,smooth:.3,from,solid:true,send:.12})
    loops.set('blaze draught',{texture:'air',hz:430,q:.5,level:.3*force*high*lick,smooth:.3,from})
    loops.set('blaze crackle',{texture:'crackle',hz:1500,q:.3,level:.95*force*high,smooth:.2,from})
  }
}

// Everything that versions 0.11 and 0.14 added to the city and the land, as far
// as it goes on for longer than one event. None of it has to exist. The parts
// take turns, so that no mixer tick pays for all of them.
export class World{
  constructor(){
    Object.assign(this,{weather:new Weather(),havoc:new Havoc(),railway:new Railway(),giant:new Giant(),mains:new Mains(),
      wings:new Wings(),apron:new Apron(),blazes:new Blazes(),ambience:new Ambience(),fair:new Fair(),cargo:new CargoCity(),
      airfield:new Airfield(),country:new Country(),animals:new Animals(),woodfire:new Woodfire(),fellings:new Fellings(),works:new Works(),meltdown:new Meltdown()})
  }
  reset(){for(const part of Object.values(this))part.reset?.()}
  // `loud` is the level of the event at one metre.
  notice(ear,kind,p,size,obj,loud,t){
    this.mains.notice(kind,p,size,obj,t)
    // No bird falls silent because of a cow or a woodpecker.
    if(!fauna[kind])this.ambience.notice(ear,kind,p,loud,t)
    this.airfield.notice(kind,t)
    this.works.notice(kind,t)
    this.meltdown.notice(ear,kind,p,t)
  }
  // The machine that the player flies answers on every tick, and so does
  // whatever flies past.
  hands(ear,loops,arena,player,t){
    this.wings.step(ear,loops,player,t)
    this.airfield.step(ear,loops,arena,player,t)
  }
  sky(ear,loops,arena,player,t){
    this.weather.step(ear,loops,arena,player,t)
    this.ambience.step(ear,loops,arena,player,t)
    this.blazes.step(ear,loops,arena,t)
    this.woodfire.step(ear,loops,arena,this.ambience,t)
    this.meltdown.step(ear,loops,arena,t)
  }
  ground(ear,loops,arena,player,t){
    this.havoc.step(ear,loops,arena,player,t)
    this.railway.step(ear,loops,arena,t)
    this.giant.step(ear,loops,arena,t)
    this.mains.step(ear,loops,arena,t)
    this.apron.step(ear,loops,arena,player)
    this.fair.step(ear,loops,arena,t)
    this.cargo.step(ear,loops,arena)
    this.country.step(ear,loops,arena,this.ambience.state,player,t)
    this.animals.step(ear,arena,this.ambience.state,t)
    this.works.step(ear,loops,arena,t)
    this.fellings.step(ear,arena)
  }
}
