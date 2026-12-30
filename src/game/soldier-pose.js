// How a soldier makes himself small: on one knee, flat on the belly, or leaning
// out from behind a corner. crowd-pose.js calls these for soldiers only, so the
// picture, the hit test and the muzzle always agree.
const KNEEL=.5,FLAT=.17,LEAN=.24
const mix=(a,b,t)=>a+(b-a)*t

// Everything above the hips follows from their height and the slant of the
// back. The numbers match stance() in crowd-pose.js.
export function lower(a,g){
  const {crouch,prone}=a
  if(a.lean)g.shift+=LEAN*a.lean
  if(crouch<=0&&prone<=0)return
  g.prone=prone
  g.kneel=Math.max(g.kneel,crouch*(1-g.stride))
  // A soldier who runs bent over keeps his legs free.
  const down=g.kneel,bent=Math.max(0,crouch-down)
  g.hip=mix(mix(g.hip-.12*bent,KNEEL,down),FLAT,prone)
  g.tilt=mix(mix(g.tilt+.34*bent,.17,down),1.33,prone)
  g.squat=Math.max(g.squat*(1-prone),down)
  g.still*=1-Math.max(down,prone)
  const s=Math.sin(g.tilt),c=Math.cos(g.tilt),bow=g.tilt*mix(.45,.2,prone)
  g.shoulderY=g.hip+.447*c
  g.shoulderZ=.447*s
  g.neckY=g.hip+.53*c
  g.neckZ=.53*s
  g.headY=g.neckY+.176*Math.cos(bow)
  g.headZ=g.neckZ+.026+.176*Math.sin(bow)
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
