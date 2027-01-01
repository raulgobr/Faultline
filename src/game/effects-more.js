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
import {cargoEffects} from './areas/cargo-effects.js'
import {glassEffects} from './helicopter-glass.js'
import {wildfireEffects} from './effects-wildfire.js'
import {reactorEffects} from './effects-reactor.js'
import {meltdownEffects} from './effects-meltdown.js'
import {airportEffects} from './effects-airport.js'
import {reservoirEffects} from './effects-reservoir.js'
import {wildlifeEffects} from './effects-wildlife.js'
import {avalancheEffects} from './effects-avalanche.js'
import {hallEffects} from './effects-halls.js'
import {highmoorEffects} from './areas/highmoor-effects.js'
import {quarryEffects} from './areas/quarry-effects.js'
import {pinewoodEffects} from './areas/pinewood-effects.js'
import {farmEffects} from './areas/goldfield-effects.js'
import {forestEffects} from './effects-forest.js'
import {seaEffects} from './effects-sealife.js'

// Effects of the systems. Each record may hold
//   cues:{kind(fx,p,size,dir,obj)}      what an event looks like
//   step(fx,dt,arena)                   60 times a second
//   draw(fx,arena,view,camera)          once per picture, for beams and flames
//   behind(fx,arena,view,camera)        the same for far smoke, before all other clouds
const all=[structureEffects,chargeEffects,blazeEffects,utilityEffects,disasterEffects,floodEffects,flightEffects,
  trainEffects,bossEffects,weatherEffects,nightEffects,refineryEffects,cargoEffects,plantEffects,glassEffects,
  wildfireEffects,reactorEffects,airportEffects,reservoirEffects,wildlifeEffects,hallEffects,quarryEffects,
  pinewoodEffects,farmEffects,
  forestEffects,meltdownEffects,avalancheEffects,highmoorEffects,seaEffects]
export const moreCues=Object.assign({},...all.map(a=>a.cues))
const steps=all.filter(a=>a.step),draws=all.filter(a=>a.draw),behinds=all.filter(a=>a.behind)
export function stepMore(fx,dt,arena){for(let i=0;i<steps.length;i++)steps[i].step(fx,dt,arena)}
export function drawMore(fx,arena,view,camera){for(let i=0;i<draws.length;i++)draws[i].draw(fx,arena,view,camera)}
export function drawBehind(fx,arena,view,camera){for(let i=0;i<behinds.length;i++)behinds[i].behind(fx,arena,view,camera)}
