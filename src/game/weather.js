import {UP,clamp,vec} from './common.js'
import {lightOf} from './looks.js'
import {Strikes} from './weather-strike.js'
import {drift} from './weather-drift.js'

// The weather that belongs to the look: calm by day, a drizzle now and then
// after rain, a downpour with gusts and lightning in the storm. It is one small
// set of numbers. Sound, smoke, fires, water, people and shaders read it:
//   wind   metres per second over the roofs
//   air    what is left of the wind around the player
//   rain   0 dry, .3 a drizzle, 1 a downpour
//   gust   0..1, how hard it blows at this moment
//   storm  0..1, how much of a thunderstorm there is
//   flash  0..1, light of the last lightning, see weather-strike.js
// `drifted` and `fallen` are the metres that air and rain have moved so far.
// The drops on the graphics card take their places from them.
const CHANGE=3.6              // seconds until another look has brought its weather
const DRIZZLE=.3
const HEAD=Math.atan2(-.76,2.7) // the calm wind blows this way, a storm around it
const STREETS=.42             // share of the wind that finds its way between houses
const LAP=65536               // the paths start anew before they get coarse
const ROOFS=90                // metres up to the last thing that can keep the rain off
const above=vec()

const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const towards=(value,aim,step)=>value+clamp(aim-value,-step,step)
const mix=(a,b,t)=>a+(b-a)*t

// Waves whose lengths have no common measure never repeat a gust.
export const gustAt=t=>ease(.08,.92,.5+.25*Math.sin(t*.43)+.21*Math.sin(t*1.13+1.7)+.12*Math.sin(t*2.39+.4))
// About forty wet seconds in every hundred.
const drizzleAt=t=>DRIZZLE*ease(.05,.6,Math.sin(t*.061+.5)+.35*Math.sin(t*.147+2))
// Large drops fall twice as fast as fine ones.
export const fallSpeed=rain=>4.2+4.6*rain
// The wind is weak at the foot of the houses and whole above the roofs.
const share=y=>STREETS+(1-STREETS)*ease(5,75,y)

export function createWeather(arena,player){
  const strikes=new Strikes(arena,player)
  let light,wet=0,storm=0,since=0,fresh=true
  const weather={
    name:'weather',wind:vec(),air:vec(),rain:0,gust:0,storm:0,flash:0,bolt:strikes.bolt,drifted:vec(),fallen:0,
    // The wind at one height, into `out`.
    at(y,out){return out.copy(weather.wind).multiplyScalar(share(y))},
    // A bolt from the clouds on the highest thing near this place.
    strike:(x,z)=>strikes.at(x,z),
    // Whether rain gets to this place: nothing but the sky is above it.
    reaches(p){return !arena.physics?.ray(above.copy(p).setY(p.y+1.2),UP,ROOFS)},
    step(dt){
      const now=lightOf(arena)
      if(now!==light){
        light=now
        // One that moves in by itself closes the sky first, then the rain begins. It
        // goes the same way: the rain stops before the clouds open.
        storm=light.to?ease(.5,1,light.storm):light.storm
        // The street is wet, but nothing falls before a cloud covers the sky.
        const damp=!storm&&light.climate[1]>.9&&light.climate[2]>.9?1:0
        if(damp>wet)since=0
        wet=damp
      }
      // A city that begins in a storm has had it for a while.
      const change=fresh?1:dt/CHANGE
      fresh=false
      since+=dt
      weather.storm=towards(weather.storm,storm,change)
      blow(weather,arena.time)
      const rain=Math.max(storm*(.74+.26*weather.gust),wet*drizzleAt(since))
      weather.rain=towards(weather.rain,rain,change)
      weather.at(player?.eye.y??0,weather.air)
      if(weather.rain>0)fall(weather,dt)
      weather.flash=strikes.step(dt,weather)
      if(weather.storm>0)drift(arena,weather,dt)
    }
  }
  blow(weather,arena.time)
  return weather
}

// A light breeze that everybody knows from the smoke over the city. The storm
// turns it slowly from side to side and lets it come in gusts.
function blow(weather,t){
  const {wind,storm}=weather,breeze=2.7+Math.sin(t*.69)*.76
  weather.gust=storm*gustAt(t)
  if(!storm)return wind.set(breeze,0,-.76)
  const speed=9.5+10*weather.gust,way=HEAD+.42*Math.sin(t*.043)+.2*Math.sin(t*.137+1)
  return wind.set(mix(breeze,Math.cos(way)*speed,storm),0,mix(-.76,Math.sin(way)*speed,storm))
}
function fall(weather,dt){
  const {drifted}=weather
  drifted.addScaledVector(weather.air,dt)
  weather.fallen+=fallSpeed(weather.rain)*dt
  if(Math.max(weather.fallen,Math.abs(drifted.x),Math.abs(drifted.z))>LAP){weather.fallen=0;drifted.set(0,0,0)}
}
