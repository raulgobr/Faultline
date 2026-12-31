import {clamp} from './common.js'
import {WATER} from './world.js'

// The flood wave as a function of time, the same numbers for the simulation
// and for the picture (see render/materials/flood.js). Seconds count from the
// first siren, metres along the course of the wave from where the player stood
// then, negative while it is still on its way.
//
// It comes in fast over deep water, slows down on the last stretch, so that it
// can be watched in the streets, and leaves for the far districts fast again.
export const CREST=7,SPEED=14,FAST=48
export const NEAR=260,PAST=220,APPEARS=3,FAR=NEAR+FAST*12
const AT_NEAR=APPEARS+(FAR-NEAR)/FAST,AT_PAST=AT_NEAR+(NEAR+PAST)/SPEED
// The sea falls this far before it comes. A low tongue of foam, TOE high, runs
// ahead of the front over dry land, the wall behind it stands after RISE
// seconds, keeps its height until HOLD and has mostly run off after BACK more.
export const RETREAT=3,TOE=.9,STEEP=.24,RISE=.76,HOLD=1.2,BACK=4.2
// How long the streets stand under water, how long they take to run dry, and
// how much longer until the harbour is back at its old level.
export const STAND=70,DRAIN=22,EBB=11

export const smooth=(a,b,x)=>{
  const t=clamp((x-a)/(b-a),0,1)
  return t*t*(3-2*t)
}
// When a front that nothing holds up gets there.
export function arrivalAlong(s){
  if(s<-NEAR)return APPEARS+(s+FAR)/FAST
  return s<PAST?AT_NEAR+(s+NEAR)/SPEED:AT_PAST+(s-PAST)/FAST
}
export const speedAlong=s=>s<-NEAR||s>PAST?FAST:SPEED

// The three slow movements that every place shares: the sea before the front
// (metres above the street), how far the streets have drained and how far the
// harbour has fallen back, both from 0 to 1. `ebb` is when the water turns.
export const seaLevel=(t,ebb)=>WATER-RETREAT*smooth(1.5,9,t)*(1-smooth(ebb,ebb+12,t))
export const drained=(t,ebb)=>clamp((t-ebb)/DRAIN,0,1)
export const fallenBack=(t,ebb)=>smooth(ebb+DRAIN-2,ebb+DRAIN+EBB,t)
// It rises out of the open sea during the first seconds.
export const swell=t=>smooth(APPEARS-1,APPEARS+7,t)

// How deep a place stands behind the front, with two slow surges running
// through the streets. In the lee of a building there is less of everything.
export const standing=(gain,t,s)=>.85+.98*Math.min(gain,1.15)+
  .3*Math.sin(.21*t-.012*s)+.17*Math.sin(.47*t-.027*s+1.3)
export const crestLeft=tau=>{
  const x=Math.max(0,tau-HOLD)/BACK
  return Math.exp(-x*Math.sqrt(x+.25))
}
// The height of the surface above the street, `tau` seconds after the front
// got there. Before that it is the level of the sea, which lies below all dry
// land. `land` is 1 there and 0 out at sea.
export function surfaceAt(tau,gain,t,s,ebb,land=1){
  const sea=seaLevel(t,ebb)
  if(tau<=0)return sea
  const deep=standing(gain,t,s),top=(deep+(CREST*gain-deep)*crestLeft(tau))*swell(t)
  const base=sea-sea*land*smooth(0,.05,tau)+TOE*land*smooth(0,.16,tau)
  const wet=base+(top-base)*smooth(STEEP*land,RISE,tau)
  return wet*(1-drained(t,ebb))+WATER*fallenBack(t,ebb)
}
// Metres per second along the course: with the front, then a slow current that
// wanders, and back out to sea while it drains.
export function currentAt(tau,t,s,ebb){
  if(tau<=0)return 0
  const rush=9.5*crestLeft(tau*.8),lazy=1.75+.6*Math.sin(.16*t+.02*s)
  const back=smooth(ebb,ebb+6,t)
  return (rush+lazy)*(1-back)-2.9*back*(1-fallenBack(t,ebb))
}
