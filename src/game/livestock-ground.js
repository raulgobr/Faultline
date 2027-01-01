import {PITCH,clamp} from './common.js'
import {groundAt} from './world.js'
import {inCountry} from './terrain-contact.js'
import {roadAt} from './street-net.js'

// The ground that an animal stands on. In the country that is the land itself. In
// town the yards and lawns lie a kerb higher than the roads between them.
const ROAD=.02,YARD=.25,HALF=7.5,RISE=.9
const smooth=t=>t*t*(3-2*t)
const {abs,min,round,floor}=Math
function kerbAway(x,z){
  const i=round(x/PITCH),j=round(z/PITCH)
  let d=99
  if(roadAt(0,i,floor(z/PITCH)))d=abs(x-i*PITCH)
  if(roadAt(1,j,floor(x/PITCH)))d=min(d,abs(z-j*PITCH))
  return d-HALF
}
export function floorAt(arena,x,z){
  const dug=arena.craters?.heightAt(x,z)
  if(dug!=null)return dug
  if(inCountry(x,z))return groundAt(x,z)
  return ROAD+(YARD-ROAD)*smooth(clamp(kerbAway(x,z)/RISE+.5,0,1))
}
