import {TOOLS} from './common.js'
import {SHARE} from './pay.js'

// What the player has bought, as numbers that weapons and armor read at the place
// where they are used: `arena.perks?.blast??1`. Without upgrades every one of them
// is neutral, and the game plays exactly as it does without this file.
const NEUTRAL={
  damage:1,     // for weapons without a number of their own, no upgrade changes it yet
  blast:1,      // radius of the impulse bolts
  cutter:1,     // bays that a pulse of the arc cutter takes in a row
  well:1,       // radii and pull of the gravity well
  meteor:1,     // radii of the meteors
  heat:1,       // what a round adds to the heat of the machine gun
  pellets:9,    // in a shell of the shotgun, nine of them do what they always did
  reach:1,      // of the blades
  armor:1,      // a hit costs the player this many times less
  repair:1,     // speed at which the armor comes back
  speed:1,      // of flight
  grapple:1,    // range of the grapple, its pull grows by the root of this
  charges:6,    // demolition charges that can be set at once
  hull:1,       // a hit costs the vehicle of the player this many times less
  cooldown:1    // seconds between two shots of a tank or of an aircraft
}

export {SHARE} from './pay.js'
const TICK=1.5,SAVE=30    // seconds between two payments, and between two writes

// The space keeps a number and its unit on one line.
const metres=(m,digits=1)=>+m.toFixed(digits)+'\u00a0m'
const [,,,,,KATANA,SAW,AXE]=TOOLS
const ROUND=.0335         // heat of one round of the machine gun

// What level 1, 2, 3... costs. Three towers pay for the first one. All of them come to 1.8
// million points: ten hours at one and a half towers a minute, or with missions between them.
// Somebody who does nothing but shoot is several times as fast.
const CHEAP=[6000,12000,25000,50000],FAIR=[8000,18000,38000,75000],DEAR=[10000,25000,55000,110000,200000]
// `values` are the numbers of level 1, 2, 3... for the perk of that name. `effect` says
// in a sentence what a value means, with the numbers that the weapon really has.
// Bolts stop at 1.3: with 1.4 twice as many towers came down in the same salvo, and a step
// took 40 percent longer than without the upgrade. With 1.3 it was 5 percent.
export const UPGRADES=[
  {id:'impulse',group:'Weapons',prices:DEAR,perk:'blast',name:'Impulse charge',icon:'impulse',values:[1.08,1.15,1.22,1.3],
    effect:k=>`Bolts break everything within ${metres(9.65*k)}.`},
  {id:'cutter',group:'Weapons',prices:FAIR,perk:'cutter',name:'Arc cutter depth',icon:'cutter',values:[2,3,4],
    effect:k=>`The beam takes ${k} ${k>1?'bays':'bay'} in a row with every pulse.`},
  {id:'well',group:'Weapons',prices:DEAR,perk:'well',name:'Gravity well',icon:'well',values:[1.1,1.2,1.3],
    effect:k=>`Pulls from ${metres(37*k,0)} around and ends in a blast of ${metres(21*k)}.`},
  {id:'meteor',group:'Weapons',prices:DEAR,perk:'meteor',name:'Meteor size',icon:'meteor',values:[1.1,1.2,1.3],
    effect:k=>`The first rock blasts ${metres(17*k)}, the other five ${metres(13*k)}.`},
  {id:'barrel',group:'Weapons',prices:CHEAP,perk:'heat',name:'Barrel cooling',icon:'auto',values:[.85,.7,.6,.5],
    effect:k=>`${Math.ceil(1/(ROUND*k))} rounds in one burst before the gun overheats.`},
  {id:'shells',group:'Weapons',prices:FAIR,perk:'pellets',name:'Shotgun shells',icon:'shotgun',values:[11,13,15,18],
    effect:n=>`${n} heavy pellets in every shell.`},
  {id:'blades',group:'Weapons',prices:CHEAP,perk:'reach',name:'Blade reach',icon:'katana',values:[1.15,1.3,1.5],
    effect:k=>`Katana ${metres(KATANA.reach*k,2)}, axe ${metres(AXE.reach*k,2)}, chainsaw ${metres(SAW.reach*k,2)}.`},
  {id:'armor',group:'You',prices:DEAR,perk:'armor',name:'Armor plates',icon:'armor',values:[1.2,1.4,1.7,2,2.5],
    effect:k=>k>1?`Every hit costs ${Math.round(100-100/k)}% less armor.`:'Hits cost their full share of armor.'},
  {id:'repair',group:'You',prices:CHEAP,perk:'repair',name:'Self repair',icon:'retry',values:[1.25,1.5,2,2.5],
    effect:k=>`Armor comes back at ${+(12*k).toFixed(1)}% a second.`},
  {id:'flight',group:'You',prices:FAIR,perk:'speed',name:'Flight speed',icon:'flight',values:[1.1,1.2,1.3,1.4],
    effect:k=>`${metres(22*k)}/s in flight, ${metres(57*k)}/s with Shift.`},
  {id:'grapple',group:'You',prices:CHEAP,perk:'grapple',name:'Grapple',icon:'grapple',values:[1.25,1.5,2],
    effect:k=>`Holds on to surfaces ${metres(290*k,0)} away and pulls at ${metres(57*k**.5,0)}/s.`},
  {id:'charges',group:'Weapons',prices:FAIR,perk:'charges',name:'Demolition charges',icon:'charges',values:[8,10,12,15],
    effect:n=>`${n} charges can be set at once.`},
  {id:'hull',group:'Vehicles',prices:FAIR,perk:'hull',name:'Vehicle armor',icon:'wheel',values:[1.25,1.5,1.8,2.2],
    effect:k=>`A tank you drive takes ${Math.round(960*k)} points of damage, other vehicles gain as much.`},
  {id:'loader',group:'Vehicles',prices:FAIR,perk:'cooldown',name:'Quick loader',icon:'timer',values:[.88,.78,.7,.62],
    effect:k=>`A tank fires every ${(2.8*k).toFixed(1)} s, aircraft weapons take ${k<1?Math.round(100*k)+'% of the usual time':'their usual time'}.`}
]
export const valueAt=(upgrade,level)=>level>0?upgrade.values[Math.min(level,upgrade.values.length)-1]:NEUTRAL[upgrade.perk]
// Null when there is nothing left to buy.
export const priceAt=(upgrade,level)=>level<upgrade.values.length?upgrade.prices[level]:null

export function createUpgrades(arena,player){
  let career=null,stop=null,wait=0,paid=0,savedAt=0
  const perks={name:'perks',...NEUTRAL,
    // What was bought before the run or during it counts from now on.
    refresh(){
      if(arena.career!==career){
        stop?.()
        career=arena.career??null
        stop=career?.watch?.(perks.refresh)
      }
      for(const u of UPGRADES)perks[u.perk]=valueAt(u,career?.active?.(u.id)??0)
    },
    // Pays what has become safe since the last time, see haul.js.
    settle(){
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
      if(!career)return
      perks.settle()
      const now=performance.now()
      if(now-savedAt<SAVE*1000)return
      savedAt=now
      career.save()
    },
    // The city closes the systems in their order, so the haul is still there.
    dispose(){
      arena.haul?.leave()
      perks.settle()
      career?.save()
      stop?.()
      career=stop=null
    }
  }
  return perks
}
