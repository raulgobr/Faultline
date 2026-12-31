import {structureEffects} from './effects-structure.js'
import {chargeEffects} from './effects-charges.js'
import {blazeEffects} from './effects-blaze.js'
import {utilityEffects} from './effects-utilities.js'
import {disasterEffects} from './effects-disasters.js'
import {floodEffects} from './effects-flood.js'
import {flightEffects} from './effects-flight.js'
import {trainEffects} from './effects-train.js'
import {bossEffects} from './effects-boss.js'
import {weatherEffects} from './effects-weather.js'
import {nightEffects} from './effects-night.js'
import {refineryEffects} from './areas/refinery-effects.js'
import {plantEffects} from './areas/power-effects.js'
import {glassEffects} from './helicopter-glass.js'

// Effects of the systems. Each record may hold
//   cues:{kind(fx,p,size,dir,obj)}      what an event looks like
//   step(fx,dt,arena)                   60 times a second
//   draw(fx,arena,view,camera)          once per picture, for beams and flames
const all=[structureEffects,chargeEffects,blazeEffects,utilityEffects,disasterEffects,floodEffects,flightEffects,
  trainEffects,bossEffects,weatherEffects,nightEffects,refineryEffects,plantEffects,glassEffects]
export const moreCues=Object.assign({},...all.map(a=>a.cues))
const steps=all.filter(a=>a.step),draws=all.filter(a=>a.draw)
export function stepMore(fx,dt,arena){for(let i=0;i<steps.length;i++)steps[i].step(fx,dt,arena)}
export function drawMore(fx,arena,view,camera){for(let i=0;i<draws.length;i++)draws[i].draw(fx,arena,view,camera)}
