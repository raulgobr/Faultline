import {clamp} from './common.js'
import {heatLight} from '../render/particles-heat.js'

// The great explosion as a function of the seconds since it began. Everything
// that is drawn of it follows from these curves: the fireball that swells and
// rises, the ring that it rolls up into, the stem, the dust, its heat and its
// light. So the picture of any moment can be made without the moments before.
//
// A cloud that rises through still air slows down as it grows: height and size
// run towards their last values, fast at first.
export const FIREBALL=160        // metres, the largest radius of the fireball
export const FRONT=170           // metres per second of the shock wave
export const REACH=2600          // metres after which nothing is left of it
export const LAST=420            // seconds until the last haze has gone
export const DRIFT=.8            // share of the wind that carries the cloud

const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const near=(t,seconds)=>1-Math.exp(-Math.max(t,0)/seconds)
const mix=(a,b,t)=>a+(b-a)*t

// Heat of the core in kelvin. It shines white, then yellow, then dark red.
export const kelvinAt=t=>900-260*smooth(45,150,t)+3800/(1+(Math.max(t,0)/2.6)**.85)
// The light that it sends out: what a white wall one metre away would shine
// with. Compare: noon sun gives a wall 4 at any distance, so this outshines the
// sun up to a kilometre away in the first second.
export const lightAt=t=>t<0?0:near(t,.03)*(1.5e7*Math.exp(-t/.45)+5.5e6*Math.exp(-t/2.4)+9e5*Math.exp(-t/9)+9e4*Math.exp(-t/42))
// Its colour turns with the heat. The brightest part is always 1.
export function hueAt(t,out=[1,1,1]){
  const [r,g,b]=heatLight(kelvinAt(t)),young=Math.exp(-Math.max(t,0)/1.1)
  out[0]=1
  out[1]=mix(Math.max(g/r,.3),.96,young)
  out[2]=mix(Math.max(b/r,.07),.9,young)
  return out
}
// The white of the first moment lies over the whole picture. It comes up
// within a few pictures and fades once: one swell, never a flicker.
export const flashAt=t=>t<0?0:near(t,.045)*Math.exp(-Math.max(t-.12,0)/.27)
// The eye has closed for the fireball and opens again: the land around it looks
// dark for some seconds, as in the films of such tests.
export const gainAt=t=>t<0?1:1-.70*near(t,.25)*Math.exp(-Math.max(t-.8,0)/4)

// {high, ring, tube, kelvin, ...} in metres. `out` is filled and returned.
export function cloudAt(t,out={}){
  const rise=1-Math.exp(-(((Math.max(t,0))/24)**1.2)),rolled=smooth(3,17,t)
  const ball=FIREBALL*near(t,.75)**.55
  out.age=t
  out.high=12+Math.min(t,1)*14+548*rise                  // middle of the ring
  out.ring=rolled*(100+122*near(t-10,70))                // its radius, 0 for a ball
  out.tube=mix(ball,88+46*near(t-14,80),rolled)          // its thickness
  out.kelvin=kelvinAt(t)
  out.crust=smooth(1.2,13,t)                             // how much soot covers the fire
  out.torn=smooth(80,LAST*.86,t)                         // how far the cloud is torn
  out.left=1-smooth(LAST*.62,LAST-4,t)                   // what is still there of it
  out.stem=smooth(2.4,7.5,t)*(1-.75*smooth(110,250,t))
  out.stemTop=Math.min(out.high,30*Math.max(0,t-1.5))    // the dust climbs after the fire
  out.climb=t<2?0:46*24*near(t-2,24)+7*(t-2)             // metres that it has been drawn up
  out.base=130+390*near(t,16)                            // the wall of dust at the foot
  out.baseHigh=(20+34*near(t,3))*(1-.35*near(t-20,60))
  out.dust=smooth(.4,2.6,t)*(1-.6*smooth(26,90,t)-.34*smooth(80,220,t))
  // A thin white dome in the damp air behind the shock wave.
  out.dome=smooth(.75,1.5,t)*(1-smooth(2.6,4.7,t))
  // Fog that freezes to a smooth cap over the head while it climbs quickly.
  out.veil=smooth(6,10,t)*(1-smooth(17,29,t))
  out.scale=Math.max(40,(out.ring+out.tube)**.72*5.1)    // size of the noise that shapes it
  out.boil=near(t,3)*2.4+.017*t                          // new folds come up from within
  // How fast the ring turns in upon itself.
  out.turn=(.30*Math.exp(-t/22)+.045)*smooth(.3,4,t)
  out.embers=t<0?0:smooth(.5,4,t)*Math.exp(-t/95)
  out.haze=.85*smooth(8,95,t)*(1-smooth(170,LAST,t))
  return out
}
// How strong the front still is after so many metres.
export const frontAt=metres=>clamp(1-metres/REACH,0,1)**.8
