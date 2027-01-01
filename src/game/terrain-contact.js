import {vec,clamp} from './common.js'
import {NATURE,WATER,flatAt,onLand} from './world.js'
import {BIOME,biomeAt,heightAt} from './terrain.js'

// The city is flat and lies at y=0, the open country in the north does not.
// Whatever touches the ground asks here instead of comparing its height with
// zero. In the city every answer costs one comparison.
export const inCountry=(x,z)=>z<NATURE.bottom&&z>NATURE.top&&x>NATURE.left&&x<NATURE.right&&!flatAt(x,z)
// Height of the ground with everything that has been dug out of it. Below the
// water of the country that is its bed.
export function groundUnder(arena,x,z){
  return arena?.craters?.heightAt(x,z)??(inCountry(x,z)?heightAt(x,z):0)
}
// How high a point is over the untouched ground: over the street, over a hillside.
export const above=p=>p.z<NATURE.bottom&&inCountry(p.x,p.z)?p.y-heightAt(p.x,p.z):p.y
// What a loose thing, a drop or a cloud meets from above: the ground or the water.
export function surfaceAt(craters,x,z){
  if(z<NATURE.bottom&&inCountry(x,z))return Math.max(WATER,craters?.heightAt(x,z)??heightAt(x,z))
  return onLand(x,z)?craters?.heightAt(x,z)??0:WATER
}
export const surfaceUnder=(arena,x,z)=>surfaceAt(arena?.craters,x,z)

// How fast the ground rises towards the east (x) and the south (z), in metres per
// metre. Measured over a stride, so that the edge of a triangle is no edge.
const STRIDE=.7
// With `arena` a crater counts as well.
export function gradient(x,z,out,reach=STRIDE,arena=null){
  if(z>=NATURE.bottom||!inCountry(x,z)){out.x=out.z=0;return out}
  if(arena?.craters?.list.length){
    out.x=(groundUnder(arena,x+reach,z)-groundUnder(arena,x-reach,z))/(2*reach)
    out.z=(groundUnder(arena,x,z+reach)-groundUnder(arena,x,z-reach))/(2*reach)
  }else{
    out.x=(heightAt(x+reach,z)-heightAt(x-reach,z))/(2*reach)
    out.z=(heightAt(x,z+reach)-heightAt(x,z-reach))/(2*reach)
  }
  return out
}
const grade={x:0,z:0}
export function normalUnder(x,z,out=vec(),reach=STRIDE,arena=null){
  gradient(x,z,grade,reach,arena)
  return out.set(-grade.x,1,-grade.z).normalize()
}

// What wheels, tracks, feet and blasts raise there.
const EARTH={[BIOME.WATER]:0xb4c4c8,[BIOME.BEACH]:0xcdb98f,[BIOME.MEADOW]:0x8d7a58,[BIOME.WOOD]:0x77664a,
  [BIOME.ROCK]:0x9b968c,[BIOME.SNOW]:0xe6ebf0,[BIOME.CROP]:0xa38d61}
export const earthAt=(x,z)=>EARTH[biomeAt(x,z)]??0x9d9384

// The highest ground within `reach` metres along a way, for everything that has to
// stay above it. `dx` and `dz` make a unit vector.
export function crestAhead(x,z,dx,dz,reach,step=45){
  let most=0
  for(let d=0;d<=reach;d+=step){
    const u=x+dx*d,w=z+dz*d
    if(w<NATURE.bottom&&inCountry(u,w))most=Math.max(most,heightAt(u,w))
  }
  return most
}
// The highest ground around a place, looked for along eight ways.
export function crestAround(x,z,r){
  if(z-r>=NATURE.bottom)return 0
  let most=inCountry(x,z)?heightAt(x,z):0
  for(let i=0;i<8;i++){
    const dx=Math.cos(i*Math.PI/4),dz=Math.sin(i*Math.PI/4)
    most=Math.max(most,crestAhead(x+dx*r*.5,z+dz*r*.5,dx,dz,r*.5,r*.5))
  }
  return most
}
// Metres that the sky is higher over the mountains than over the city: room to fly
// over the highest of them, 502 m. It rises over the shore, so that nobody meets a
// step in it.
const LIFT=340,SHORE=420
export function skyLift(z){
  if(z>=NATURE.bottom)return 0
  const t=clamp((NATURE.bottom-z)/SHORE,0,1)
  return LIFT*t*t*(3-2*t)
}
