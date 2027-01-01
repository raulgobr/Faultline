import {PITCH} from './common.js'
import {streetNear} from './street-net.js'

// Woods or crops that burn beside a road shut it. Whoever comes that way does what
// drivers do before a burning house, see driver-alarm.js: they stop, turn round in the
// road, or leave the car and run. Engines go through. A few seconds after the last
// flames at the roadside the road is open again.
//
// Metres from the middle of the road where flames count, the heat there that is enough,
// and the metres between two looks. The plumes of a fire are gathered from squares of
// 130 metres, so one reaches `REACH` along the road at the most.
const BESIDE=[-15,-7,7,15],HOT=.2,STEP=10,REACH=70
// Metres before the flames where everybody stops, the longest stretch in one piece, and
// seconds that it stays shut: longer than the time between two looks.
const KEEP=24,LONGEST=90,SECONDS=3
// So many stretches at once. The others that driver-alarm.js can remember stay free
// for what happens in the city. Nobody drives where the player is far away.
const MOST=4,FAR=800
// Whoever is this close takes fright.
const NOTICE=70

const place={x:0,z:0}
function burns(fire,axis,middle,at){
  for(const aside of BESIDE)if(fire.heat(axis?at:middle+aside,axis?middle+aside:at)>HOT)return true
  return false
}
// The burning stretch of this road beside a plume: its middle goes to `place`, half of
// its length is returned, or -1.
function stretch(fire,{line,low,high},axis,along){
  const middle=line*PITCH
  let from=Infinity,to=-Infinity
  for(let at=Math.max(low,along-REACH);at<=Math.min(high,along+REACH);at+=STEP)if(burns(fire,axis,middle,at)){
    from=Math.min(from,at)
    to=Math.max(to,at)
  }
  place[axis?'x':'z']=(from+to)*.5
  place[axis?'z':'x']=middle
  return from<=to?(to-from)*.5:-1
}
function frighten(alarm,half){
  for(const car of alarm.arena.cars){
    if(car.active||!car.speed||car.abandoned||car.nerve||car.quay)continue
    const d=Math.hypot(car.p.x-place.x,car.p.z-place.z)-half
    if(d<NOTICE)alarm.startle(car,place,Math.max(0,d)/NOTICE,Math.max(0,d))
  }
}
// Called by driver-alarm.js twice a second while something burns in the country.
export function shutBurning(alarm){
  const {arena}=alarm,{wildfire:fire,viewer}=arena
  let left=MOST
  for(const {p} of fire.plumes.list){
    if(viewer&&Math.hypot(p.x-viewer.x,p.z-viewer.z)>FAR)continue
    for(let axis=0;axis<2;axis++){
      const road=streetNear(axis,p.x,p.z,arena.areas)
      if(!road||Math.abs((axis?p.z:p.x)-road.line*PITCH)>REACH)continue
      const half=stretch(fire,road,axis,axis?p.x:p.z)
      if(half<0)continue
      const zone=alarm.shut(place,Math.min(LONGEST,half+KEEP),SECONDS)
      // A place that is shut for another reason keeps its own rules.
      if(zone.until<=arena.time+SECONDS)zone.smoke=true
      frighten(alarm,half)
      if(!--left)return
    }
  }
}
