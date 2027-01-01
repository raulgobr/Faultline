import {createRules} from './rules.js'
import {createHaul} from './haul.js'
import {createCloak} from './cloak.js'
import {createFirstTarget} from './first-target.js'
import {createUpgrades} from './upgrades.js'
import {createStructures} from './steelwork.js'
import {createPower} from './power.js'
import {createUtilities} from './utilities.js'
import {createBlaze} from './blaze.js'
import {createCharges} from './charges.js'
import {createTrain} from './train.js'
import {createDaytime} from './daytime.js'
import {createWeather} from './weather.js'
import {createFlood} from './flood.js'
import {createDisasters} from './disasters.js'
import {createHangar} from './hangar.js'
import {createBoss} from './boss.js'
import {createMissions} from './missions.js'
import {createRefinery} from './areas/refinery-fire.js'
import {createFuelFarm} from './areas/cargo-fire.js'
import {createCargoWorks} from './areas/cargo-works.js'
import {createRides} from './areas/pier-rides.js'
import {createBerths} from './areas/docks-ship.js'
import {createPlant} from './areas/power-plant.js'
import {createFlights} from './areas/airport-flights.js'
import {createFarms} from './areas/goldfield-farms.js'
import {createHighmoor} from './areas/highmoor-life.js'
import {createConcourse} from './areas/concourse-life.js'
import {createForest} from './forest.js'
import {createWildfire} from './wildfire.js'
import {createWildlife} from './wildlife.js'
import {createLivestock} from './livestock.js'
import {createBirds} from './birds.js'
import {createSealife} from './sealife.js'
import {createReactor} from './reactor.js'
import {createAirfield} from './airfield.js'
import {createAirTraffic} from './airtraffic.js'
import {createRamp} from './ramp.js'
import {createCableway} from './cableway.js'
import {createReservoir} from './reservoir.js'
import {createHalls} from './areas/meridian-halls-fall.js'
import {createQuarry} from './areas/quarry-works.js'
import {createBaggage} from './crowd-baggage.js'
import {createCover} from './country-cover.js'
import {createPinewood} from './areas/pinewood-life.js'
import {createTimberFire} from './timber-fire.js'
import {createMeridian} from './areas/meridian-life.js'
import {createRockfall} from './footing-rocks.js'
import {createDistricts} from './districts.js'
import {createRepairs} from './repairs.js'
import {createGifts} from './gifts.js'
import {createDeeds} from './deeds.js'
import {createEnding} from './ending.js'
import {createGoal} from './goal.js'

// Everything that goes on in the city beside its forces and its crowd. A
// system is one object with a `name`, under which the arena knows it
// (`arena.train`), and with any of these methods:
//   step(dt)                      60 times a second, after the solver
//   event(kind,p,size,dir,obj)    whatever the city emits
//   action(key,player,ui,audio)   a key was pressed, true if it was for this one
//   draw(scene,view,castShadows)  its own moving parts, once per picture
//   hud()                         a card for the screen or null, see hud-cards.js
//   marks(add)                    add(p,text,tone) for places on screen and map
//   dispose()
// A maker may return null while there is nothing to do in this city.
const makers=[createRules,createUpgrades,createHaul,createCloak,createFirstTarget,createStructures,createPower,createUtilities,createBlaze,createCharges,
  createTrain,createDaytime,createWeather,createFlood,createDisasters,createHangar,createBoss,createMissions,
  createRefinery,createFuelFarm,createCargoWorks,createRides,createBerths,createPlant,createFlights,createFarms,createHighmoor,createConcourse,
  createReservoir,createForest,createWildfire,createWildlife,createLivestock,createBirds,createSealife,createReactor,
  createAirfield,createAirTraffic,createRamp,createCableway,createHalls,createBaggage,createCover,createQuarry,
  createTimberFire,createPinewood,createMeridian,
  createRockfall,createDistricts,createRepairs,createGifts,createDeeds,createEnding,createGoal]

export function createSystems(arena,player){
  const list=arena.systems=[]
  for(const make of makers){
    const system=make(arena,player)
    if(!system)continue
    arena[system.name]=system
    list.push(system)
  }
  arena.listeners=list.filter(a=>a.event)
  return list
}
export function hearSystems(arena,kind,p,size,dir,obj){
  const list=arena.listeners
  for(let i=0;i<list.length;i++)list[i].event(kind,p,size,dir,obj)
}
export function pressSystems(arena,key,player,ui,audio){
  for(const a of arena.systems??[])if(a.action?.(key,player,ui,audio))return true
  return false
}
export function closeSystems(arena){
  for(const a of arena.systems??[]){
    a.dispose?.()
    arena[a.name]=null
  }
  arena.systems=arena.listeners=null
}
