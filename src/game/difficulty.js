import {clamp} from './common.js'

// The original response, in dispatch order for equal-priority calls.
// The last wave makes room for Goliath.
const easy=[
  {},
  {patrol:1},
  {patrol:2},
  {patrol:2,helicopter:1,apc:1},
  {patrol:2,helicopter:1,apc:2,tank:1},
  {patrol:2,helicopter:2,apc:2,tank:2,truck:2},
  {fighter:2,patrol:2,helicopter:3,apc:2,tank:3,truck:2},
  {fighter:1,helicopter:2,patrol:1,apc:1,tank:2,truck:1}
]
// Every later city of a tour sends one unit more with every star, and this is which. Never
// a truck or a helicopter: soldiers and searchlights cost the most time. For the same
// reason it ends at so many more.
const MORE=['','patrol','patrol','apc','tank','tank','fighter','tank'],MOST=2
const LATER=.25           // that each later city pays more

function profile(label,pay,extra,interval,more){
  const waves=easy.map((base,stars)=>{
    const counts={...base}
    // Keep the first call small and add backup only after a role unlocks.
    if(stars>=2)counts.patrol+=extra
    if(counts.tank)counts.tank+=extra
    if(counts.fighter)counts.fighter+=extra
    if(stars)counts[MORE[stars]]+=more
    const slots=Object.entries(counts)
    return {counts,slots,total:slots.reduce((sum,[,n])=>sum+n,0)}
  })
  const most=kind=>Math.max(...waves.map(({counts})=>counts[kind]??0))
  return {label,pay,patrol:most('patrol'),tank:most('tank'),fighter:most('fighter'),interval,waves}
}

// One for the first city of a tour and one for each that sends more. A harder hunt pays more.
const cities=(...row)=>Array.from({length:MOST+1},(_,more)=>profile(...row,more))
const levels={
  easy:cities('Easy',1,0,1.04),
  medium:cities('Medium',1.5,1,.91),
  hard:cities('Hard',2,2,.8)
}
export const DIFFICULTIES=Object.fromEntries(Object.entries(levels).map(([id,[first]])=>[id,first]))

export function difficultyOf(id,tour=1){
  return levels[Object.hasOwn(levels,id)?id:'easy'][clamp(tour-1,0,MOST)]
}
// How many times everything counts that the player earns in this city.
export const payOf=(id,tour=1)=>difficultyOf(id).pay*(1+LATER*Math.max(0,tour-1))
