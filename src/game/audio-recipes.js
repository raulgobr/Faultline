import {limit,random} from './audio-space.js'
import {destruction} from './audio-destruction.js'
import {arms} from './audio-arms.js'
import {engineroom} from './audio-engines.js'
import {folk} from './audio-people.js'
import {breathing} from './audio-mask.js'
import {doors} from './audio-indoors.js'
import {steelwork} from './audio-steel.js'
import {utility} from './audio-mains.js'
import {weathering} from './audio-storm.js'
import {calamity} from './audio-havoc.js'
import {railway} from './audio-rails.js'
import {flying} from './audio-wings.js'
import {titan} from './audio-giant.js'
import {residents} from './audio-places.js'
import {runways} from './audio-airfield.js'
import {fauna} from './audio-animals.js'
import {burning} from './audio-wildfire.js'
import {labour} from './audio-works.js'
import {timberwork} from './audio-timber.js'
import {fallout} from './audio-meltdown.js'
import {signals as messages} from './audio-signals.js'
import {calls} from './audio-village.js'
import {isTimber} from './timber.js'

// Tools, weapons and signals. `at` says where a sound lives. 'ear' stays with
// the player, 'ui' also ignores slow motion and echoes, and anything else has
// a place in the world. See audio-destruction.js for the other fields.
const cut={gate:.09,sources:3,fade:.08,send:.15,loud:()=>.4}
const signal={at:'ear',sources:3,fade:.25,weight:4,send:0,loud:()=>.4}
const own={at:'ear',sources:4,fade:.2,weight:1.5,send:.2,loud:()=>.6}
const menu={at:'ui',sources:3,fade:.2,weight:2,loud:()=>.4}

const melee={
  slash:{...cut,gate:.18,play(s){
    s.sweep('air',760,4920,.275,.109,0,.032)
    s.sweep('air',3190,605,.19,.15,.042,.019)
    s.sweep('triangle',1100,563,.027,.146,.039,.014)
  }},
  axeSwing:{...cut,gate:.3,play(s){
    s.sweep('air',193,1540,.44,.185,0,.058)
    s.sweep('air',2090,207,.31,.22,.076,.044)
    s.sweep('sine',96,45,.095,.154,.118,.024)
  }},
  sawStart:{...cut,gate:.24,sources:2,play(s){
    s.sweep('motor',130,750,.23,.29,0,.046)
    s.sweep('air',1680,4400,.145,.27,0,.048)
  }},
  personCut:{...cut,play(s){
    s.sweep('sine',119,48,.335,.125)
    s.sweep('air',610,142,.455,.154)
    s.sweep('air',3180,510,.125,.11,.015)
  }},
  metalCut:{...cut,play(s){
    s.sweep('air',5100,880,.33,.14)
    s.sweep('sine',2384,2016,.081,.204)
    s.sweep('triangle',767,589,.093,.166,.003)
  }},
  woodCut:{...cut,play(s){
    s.sweep('air',1560,395,.38,.134)
    s.sweep('triangle',223,66,.21,.091)
    s.sweep('crackle',4430,1290,.6,.144)
  }},
  glassCut:{...cut,sources:2,play(s){
    s.take('shards',{level:.5,rate:1.2})
    s.sweep('air',4110,434,.21,.11)
  }},
  concreteCut:{...cut,sources:2,play(s){
    s.sweep('air',2360,270,.31,.126)
    s.take('knock',{level:.62,rate:1.3})
  }}
}

const signals={
  hover:{...menu,gate:.065,sources:1,play(s){s.sweep('air',4100,1350,.12,.044)}},
  click:{...menu,gate:.038,sources:2,play:press},
  start:{...menu,play:swell},
  end:{...menu,play:swell},
  equip:{...signal,weight:1,gate:.055,play(s){
    press(s)
    s.sweep('air',900,2440,.18,.12,.052)
  }},
  slow:{...signal,weight:1,sources:2,play(s){
    s.sweep('air',4800,160,.28,.59,0,.025)
    s.sweep('sine',179,41,.093,.48)
  }},
  armor:{...signal,gate:.125,play(s){
    s.sweep('air',3780,820,.35,.138)
    s.sweep('sine',177,42,.35,.317)
    s.sweep('triangle',1230,813,.075,.172)
  }},
  alert:{...signal,gate:.32,play(s){
    s.sweep('air',2600,1240,.19,.316,.012,.07)
    s.sweep('triangle',577,1370,.084,.338,.064,.06)
    s.sweep('air',4700,1470,.117,.127,.234)
  }},
  // A quiet radio squelch. Each tick is scheduled by the simulation
  // independently, so it leaves no countdown running during a search.
  dispatchWarning:{...signal,gate:.45,sources:2,play(s){
    s.sweep('air',1750,790,.087,.094)
    s.sweep('sine',710+s.size*52,539,.048,.088,.011)
  }},
  reacquire:{...signal,gate:.35,sources:2,play(s){
    s.sweep('air',3450,1120,.156,.141)
    s.sweep('triangle',1230,525,.068,.168,.034)
  }},
  turretSettle:{...signal,at:'world',gate:.12,send:.2,play(s){
    s.sweep('motor',680,150,.36,.25,0,.026)
    s.take('knock',{level:.7,rate:1.35,at:.055})
    s.sweep('triangle',308,119,.165,.154,.082)
  }},
  hit:{...signal,weight:.6,gate:.15,sources:1,loud:()=>.1,play(s){s.sweep('air',2800,780,.16,.057)}},
  disabled:{...signal,play(s){
    s.take('groan',{level:.42,rate:.8})
    s.sweep('air',2930,150,.52,1.51,.01,.038)
    s.sweep('sine',118,28,.41,1.67)
    s.sweep('bass',0,0,.9,2.1,.01,.2)
  }},
  vanish:{...signal,play(s){
    s.sweep('air',135,7100,.46,.39,0,.24)
    s.sweep('sine',55,320,.192,.33,.06,.18)
  }},
  arrival:{...signal,play(s){
    s.sweep('air',5200,184,.524,.43)
    s.sweep('sine',222,46,.37,.57)
    s.sweep('bass',0,0,.8,.46,.04)
  }}
}
function press(s){
  s.sweep('air',3400,970,.19,.075)
  s.sweep('triangle',420,105,.085,.106,.007)
}
function swell(s){
  s.sweep('air',120,1450,.32,.56,0,.135)
  s.sweep('sine',126,37,.32,.89,.124)
  s.sweep('bass',0,0,.5,1.3,.142)
}
function launch(from){return s=>{
  s.sweep('air',620,4700,.34,.29,0,.055)
  s.sweep('triangle',from,49,.14,.29,.033)
  s.sweep('air',1780,120,.5,.5,.051)
}}

const weapons={
  grapple:{...own,gate:.145,play:launch(810)},
  throw:{...own,play:launch(240)},
  grab:{...own,sources:2,play(s){
    s.sweep('sine',58,344,.12,.28)
    s.sweep('air',270,2340,.29,.31,0,.05)
  }},
  shoot:{...own,sources:5,favour:{depth:.45,hold:.14},play(s){
    s.take('thump',{level:.46,rate:1.42})
    s.sweep('air',6100,380,.39,.167)
    s.sweep('triangle',710,68,.2,.186)
    s.sweep('air',1790,185,.34,.48,.018)
    s.sweep('bass',0,0,.5,.49,.032)
  }},
  // The beam of the cutter goes out, and the hot muzzle lets off steam.
  cutterHiss:{...own,fade:1.1,play(s){
    s.sweep('triangle',620,88,.13,.2)
    s.sweep('air',7400,4300,.3,.62,0,.012,.5)
    s.sweep('air',4200,2100,.36,1.55,.04,.05,.8)
  }},
  // Eight rounds a second need few sources each. The street supplies the
  // rest of the report.
  auto:{...own,gate:.081,sources:2,send:.45,favour:{depth:.55,hold:.05},play(s){
    s.take('round',{level:.7,rate:random(.95,1.06)})
    s.sweep('air',random(4600,7300),2400,.13,.05,.045)
  }},
  pierce:{gate:.081,sources:3,fade:.12,send:.2,loud:()=>.4,play(s){
    s.take('knock',{level:.85,rate:random(1,1.35)})
    s.sweep('air',4500,650,.35,.195)
    s.sweep('triangle',random(1600,2300),210,.044,.226,.016)
  }},
  // The cannons under the bow of Goliath are heavier than any gun on wheels.
  enemyShot:{gate:.078,sources:2,fade:.12,send:.5,loud:(size,unit)=>unit?.kind==='boss'?1.2:.6,play(s){
    if(s.obj?.kind==='boss'){
      s.take('round',{level:1.15,rate:random(.68,.76)})
      s.take('crack',{level:.4,rate:1.5})
      return
    }
    s.take('round',{level:.62,rate:random(1.18,1.42)})
  }},
  cannon:{gate:.23,sources:4,fade:.5,weight:1.3,deep:true,send:.6,loud:()=>1,play(s){
    s.take('crack',{level:.85,rate:.9})
    s.take('fireball',{level:.5,rate:1.35})
    s.take('thump',{level:.72,rate:1.16,deep:true})
    s.take('roll',{level:.2+.3*s.built,rate:1.2,deep:true,at:.04})
  }},
  meteor:{sources:3,fade:.8,deep:true,loud:()=>.6,play(s){
    s.sweep('air',227,1390,.63,1.48,0,.89)
    s.sweep('air',1420,316,.42,1.75,.39,.63,4)
    s.sweep('bass',0,0,.6,1.98,.15,.83)
  }},
  well:{sources:3,fade:1.2,deep:true,loud:()=>.6,play(s){
    s.sweep('sine',326,38,.22,.72)
    s.sweep('bass',0,0,.9,3.25,.04,1.87)
    s.sweep('air',215,1980,.52,3.16,0,2.52,1.6)
  }},
  wellPulse:{gate:.13,sources:3,fade:.12,loud:()=>.3,play(s){
    const last=s.size===2
    s.sweep('air',650,141,.22,.21)
    s.sweep('sine',last?350:141,50,last?.35:.18,.14)
    if(last)s.sweep('air',420,3650,.29,.135,.012)
  }},
  spark:{gate:.085,sources:1,fade:.05,send:.1,loud:()=>.13,play(s){
    s.sweep('air',random(4400,8200),1450,.13,.102)
  }}
}

// Seconds from the rail until the motor of a missile burns.
const IGNITION=.17
// Pitch of the missile warning, from far away to about to hit.
export const tone=close=>1750+520*close
// Jets and what they fire. The engines themselves are in audio-flight.js. They
// attack in pairs, so the gates are short: each of them has its own bang.
const aircraft={
  // `size` is the distance at the closest point, in metres.
  jetPass:{gate:.1,sources:4,most:2,fade:1.1,weight:1.5,deep:true,send:.45,loud:metres=>1.6+.6*limit(1-metres/200,0,1),
    play(s){
      const near=limit(1-s.size/200,0,1)
      s.take('rip',{level:2.4+.6*near,rate:1.02+.12*near})
      if(near>.1)s.take('crack',{level:1.6*near,rate:.82})
      s.take('thump',{level:.45+.5*near,rate:.72,deep:true})
      s.take('roll',{level:.5+.35*s.built,rate:.78,deep:true,at:.12})
    }},
  // The missile drops off the rail, then its motor lights with a bang and pulls
  // away. It is far off and must still be noticed, so its flame counts as large.
  missileLaunch:{gate:.05,sources:5,most:4,fade:.6,weight:2.4,deep:true,send:.4,radius:()=>120,loud:()=>1.5,play(s){
    s.take('crack',{level:2.1,rate:1.15,at:IGNITION})
    s.take('fireball',{level:1.9,rate:1.45,at:IGNITION})
    s.take('thump',{level:.85,rate:1.3,deep:true,at:IGNITION})
    s.sweep('air',4600,850,1.1,1.05,IGNITION+.02,.05,.9)
    s.sweep('air',1500,420,.85,1.6,IGNITION+.05,.12,.7)
  }},
  // One beep in the headset for each that the simulation sends. The pitch lies
  // where a collapse is thin and the ear is keen, and never varies by chance.
  missileWarning:{...menu,gate:.045,sources:2,most:4,fade:.06,weight:6,play(s){
    const close=limit(s.size,0,1),hz=tone(close),level=.085+.035*close
    s.sweep('triangle',hz,hz,level,.082,0,.004,0,.05)
    s.sweep('sine',hz*1.5,hz*1.5,level*.55,.078,.001,.004,0,.046)
  }}
}

const street={
  horn:{gate:.46,sources:2,fade:.5,send:.5,loud:()=>.16,play(s){
    const f=random(359,414),length=random(.59,1.29)
    s.sweep('sawtooth',f,f*.982,.085,length,0,.049)
    s.sweep('triangle',f*1.193,f*1.182,.13,length,.014,.044)
  }}
}

export const lists=[
  destruction,melee,signals,weapons,aircraft,street,arms,engineroom,folk,breathing,doors,steelwork,utility,
  weathering,calamity,railway,flying,titan,residents,runways,fauna,burning,labour,timberwork,fallout,messages,
  calls
]
export const recipes=Object.fromEntries(Object.entries(Object.assign({},...lists))
  .map(([kind,r])=>[kind,{family:kind,gate:.09,weight:1,fade:.3,sources:3,most:3,send:.3,at:'world',...r}]))

// A ship and a car both say `horn`. Their size could not be more different.
const HULLS={boat:true,ship:true,landing:true}
export const nameOf=(kind,obj)=>kind==='horn'&&HULLS[obj?.kind]?'shipHorn':kind==='steelBreak'&&isTimber(obj)?'timberBreak':kind==='quakeStart'&&obj?.echo?'aftershock':kind

// Level of an event at the listener. The louder of its two bands counts.
export const loudness=(recipe,size,obj,place)=>recipe.loud(size,obj)*
  (place?recipe.deep?Math.max(place.high,place.low*.7):place.high:1)
