// How a soldier makes himself small: on one knee, flat on the belly, or leaning
// out from behind a corner. crowd-pose.js calls lower() for soldiers only, so
// the picture, the hit test and the muzzle always agree.
const LEAN=.24
// On one knee he sits upright, and lying down he rests on his elbows. Both
// take something off the bend that anybody else has in the back.
const UPRIGHT=.22,PROPPED=.13
export function lower(a,g){
  const {prone}=a,low=a.crouch*(1-prone)
  // Someone who runs bent over keeps his legs free.
  g.kneel=Math.max(g.kneel,low*(1-g.stride))
  g.squat=Math.max(g.squat*(1-prone),low)
  g.floor=Math.max(g.floor,prone)
  g.bend=-UPRIGHT*low*(1-g.stride)-PROPPED*prone
  g.aside=a.lean
}

// The hands hold the weapon in front of the chest, wherever that is. A soldier
// lifts his rifle to the eye, all others shoot from the chest.
const CHEST=1.29,EYE=1.42
export function nozzle(a){
  const scale=a.style.size,prone=a.prone||0
  a.nozzle.copy(a.p).addScaledVector(a.face,(.426+.132*Math.min(1,a.speed/4)+.52*prone)*scale)
  a.nozzle.y+=((a.soldier?EYE:CHEST)-.44*(a.crouch||0)*(1-prone)-.95*prone)*scale+a.aim.y*.29
  if(!a.lean)return
  const aside=LEAN*a.lean*scale
  a.nozzle.x+=a.face.z*aside
  a.nozzle.z-=a.face.x*aside
}
// How high the eyes are above the feet.
export const eyeLevel=a=>(1.56-.5*a.crouch*(1-a.prone)-1.14*a.prone)*a.style.size
