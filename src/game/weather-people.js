import {MAT,TAU,UP,quat,vec} from './common.js'
import {CLOTH} from './crowd-rig.js'
import {manner} from './crowd-manner.js'
import {MOOD} from './crowd-mood.js'

// People in the rain. All of them walk faster, and whoever has an umbrella puts
// it up as soon as it rains harder than they care for. Those who run, fall, make
// a call or work have no hand for it.
const HASTE=.22               // share of the pace that a downpour adds
const OWNERS=.55              // share of the people who have an umbrella with them
const SEEN=.02                // open less than this, it is not there
const FIST=[.1,.26,.2]        // metres from the middle of the hips: out, up, ahead
const STICK=.95               // metres from the fist to the tip
const LEAN=.012               // against each metre per second of wind
const CLOTHS=[0x14171c,0x14171c,0x1b2540,0x2b2d33,0x74191f,0x21463a,0x87661a,0x4e2a4c]
export const UMBRELLA_PARTS=2

const fist=vec(),tip=vec(0,1,0),tilt=quat()

export const haste=weather=>weather?.rain>0?1+HASTE*Math.min(1,weather.rain*1.5):1
export const sheltered=a=>a.figure?.brolly>SEEN

const isFree=a=>a.role==='civilian'&&!a.dead&&!a.indoor&&!a.seated&&!a.injury&&!a.airborne&&!(a.down>0)&&!(a.panic>0)&&
  !a.escort&&!a.tow&&!a.phone&&(!a.act||a.act===MOOD.TALKING||a.act===MOOD.WATCHING)
export function wantsUmbrella(a,rain){
  const mind=manner(a.style).seed/TAU
  return mind<OWNERS&&rain>.05+.3*mind&&isFree(a)
}
// How far the umbrella should be open now, and the wind that all of them lean on.
export function umbrellaFor(a,{rain,wind}){
  if(wind)tip.set(-wind.x*LEAN,1,-wind.z*LEAN).normalize()
  return rain>0&&wantsUmbrella(a,rain)?1:0
}
// It stands upright on the fist, however much its owner stoops. The fist moves
// with the chest as a bag does. That is why an umbrella can be drawn again while
// the pose of somebody far away serves once more.
export function umbrella(rig,chest,a){
  const {hand,seed}=manner(a.style),open=a.figure.brolly,k=chest.size,wide=(.1+.94*open)*k,deep=(.6-.35*open)*k,part=rig.bodyPart
  rig.bodyPart=null
  chest.at(fist,hand*FIST[0],FIST[1],FIST[2])
  tilt.setFromUnitVectors(UP,tip)
  const stick=rig.take('rod',0x3b3f45,.013*k,STICK*k,.013*k,0,MAT.PERSON)
  stick.p.copy(fist).addScaledVector(tip,STICK*k*.5)
  stick.q.copy(tilt)
  const cloth=rig.take('parasol',CLOTHS[Math.floor(seed*97)%CLOTHS.length],wide,deep,wide,CLOTH,MAT.PERSON)
  cloth.p.copy(fist).addScaledVector(tip,STICK*k-deep*.5)
  cloth.q.copy(tilt)
  rig.bodyPart=part
}
