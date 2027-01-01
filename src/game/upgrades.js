import {FREE_STEPS} from './career.js'
import {SHARE} from './pay.js'
import {watchVacancy} from './vacancy.js'

// What the player has bought, as numbers that weapons and armor read at the place
// where they are used: `arena.perks?.blast??1`. This is where everybody begins.
const START={
  blast:1,        // radius of the impulse bolts
  pierce:false,   // a bolt goes through one wall before it bursts
  cutter:1,       // bays that a pulse of the arc cutter takes in a row
  sweep:false,    // and a whole row of columns in one sweep
  well:1,         // radii and pull of the gravity well
  drag:0,         // what it drags along: 1 police cars and trucks, 2 also helicopters, and it holds tanks for three seconds
  charges:6,      // demolition charges that can be set at once
  order:false,    // they go off in the order that the player chose
  armor:1,        // a hit costs the player this many times less
  repair:1,       // speed at which the armor comes back
  hull:1,         // a hit costs the vehicle of the player this many times less
  speed:1,        // of flight
  slow:6,         // seconds of slow motion
  escape:1,       // share of the time until they have lost him
  disguise:0,     // seconds that a stolen vehicle fools them
  haven:false     // the haul is safe on reaching a fallen district
}
// Upgrades that are gone: everybody has their best from the start.
const FREE={meteor:1.3,heat:.5,pellets:18,reach:1.5,cooldown:.62,grapple:2}

export {SHARE} from './pay.js'
const TICK=1.5,SAVE=30    // seconds between two payments, and between two writes

// The space keeps a number and its unit on one line.
const metres=m=>m+'\u00a0m'
// Three towers pay for a first step. All 21 come to 595,000 points.
const PRICES=[5000,20000,60000]
// `steps` are the perks of step 1, 2 and 3, each with one sentence that says what it brings.
// The third one is a new ability and asks for `deed` as well, see deeds.js.
// Bolts stop at 1.3: with 1.4 twice as many towers came down in the same salvo, and a step
// took 40 percent longer than without the upgrade. With 1.3 it was 5 percent.
export const UPGRADES=[
  {id:'impulse',name:'Impulse',icon:'impulse',deed:'three buildings in one chain',steps:[
    [{blast:1.14},`A bolt breaks everything within ${metres(11)}.`],
    [{blast:1.3},`A bolt breaks everything within ${metres(12.5)}.`],
    [{pierce:true},'A bolt goes through one wall before it bursts.']]},
  {id:'cutter',name:'Arc cutter',icon:'cutter',deed:'a crane or a bridge cut down with the arc cutter',steps:[
    [{cutter:2},'The beam cuts twice as deep.'],
    [{cutter:3},'The beam cuts three times as deep.'],
    [{sweep:true},'One sweep cuts a whole row of columns.']]},
  {id:'well',name:'Gravity well',icon:'well',deed:'three enemies caught in one well',steps:[
    [{well:1.2},`It pulls from ${metres(44)} around.`],
    [{drag:1},'It drags trucks along too, not only police cars.'],
    [{drag:2},'It drags helicopters too, and holds tanks for three seconds.']]},
  {id:'charges',name:'Charges',icon:'charges',deed:'a demolition that hurt no other building',steps:[
    [{charges:9},'You can set 9 charges at once.'],
    [{charges:12},'You can set 12 charges at once.'],
    [{charges:15,order:true},'You can set 15, and they go off in the order that you choose.']]},
  {id:'armor',name:'Armor',icon:'armor',deed:'a knee of Goliath broken',steps:[
    [{armor:1.7},'Plates: every hit costs 41% less armor.'],
    [{repair:2},'Your armor comes back twice as fast.'],
    [{hull:1.8},'The vehicle that you drive gets plates as well.']]},
  {id:'flight',name:'Flight',icon:'flight',deed:'a stolen helicopter landed',steps:[
    [{speed:1.14},`You fly up to ${metres(65)} a second.`],
    [{speed:1.26},`You fly up to ${metres(72)} a second.`],
    [{speed:1.4,slow:12},`You fly up to ${metres(80)} a second, and slow motion lasts 12 seconds.`]]},
  {id:'getaway',name:'Getaway',icon:'vanish',deed:'six stars shaken off',steps:[
    [{escape:.8},'They lose you a fifth sooner.'],
    [{disguise:180},'A stolen vehicle fools them for three minutes.'],
    [{haven:true},'Your haul is safe as soon as you reach a fallen district.']]}
].map(({steps,...u})=>({...u,prices:PRICES,steps:steps.map(([perks,text])=>({perks,text}))}))

export const STEPS=PRICES.length
// Null when there is nothing left to buy.
export const priceAt=(upgrade,step)=>upgrade.prices[step]??null
export const needsDeed=step=>step>=FREE_STEPS&&step<STEPS
// The perks of somebody who has bought `stepOf(id)` steps of each.
export function perksOf(stepOf){
  const bought=UPGRADES.flatMap(u=>u.steps.slice(0,stepOf(u.id)).map(step=>step.perks))
  return Object.assign({...START,...FREE},...bought)
}

export function createUpgrades(arena,player){
  const unwatch=watchVacancy(arena)
  let career=null,stop=null,wait=0,paid=0,savedAt=0
  // The free sandbox has everything and pays nothing. It leaves the career alone.
  const isFree=()=>arena.score.mode==='sandbox'
  const perks={name:'perks',...perksOf(()=>0),
    // What was bought before the run or during it counts from now on.
    refresh(){
      if(arena.career!==career){
        stop?.()
        career=arena.career??null
        stop=career?.watch?.(perks.refresh)
      }
      Object.assign(perks,perksOf(id=>isFree()?STEPS:career?.level?.(id)??0))
    },
    // Pays what has become safe since the last time, see haul.js.
    settle(){
      if(isFree())return
      const {haul,score}=arena
      haul?.step()
      const due=(haul?haul.safe:Math.floor(score.total*SHARE))-paid
      if(!career||due<=0)return
      paid+=due
      career.credit(due)
    },
    step(dt){
      if((wait-=dt)>0)return
      wait=TICK
      if(arena.career!==career)perks.refresh()
      if(!career||isFree())return
      perks.settle()
      const now=performance.now()
      if(now-savedAt<SAVE*1000)return
      savedAt=now
      career.save()
    },
    // The city closes the systems in their order, so the haul is still there.
    dispose(){
      if(!isFree())arena.haul?.leave()
      perks.settle()
      career?.save()
      stop?.()
      unwatch()
      career=stop=null
    }
  }
  return perks
}
