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

function profile(label,extra,interval){
  const waves=easy.map((base,stars)=>{
    const counts={...base}
    // Keep the first call small and add backup only after a role unlocks.
    if(stars>=2)counts.patrol+=extra
    if(counts.tank)counts.tank+=extra
    if(counts.fighter)counts.fighter+=extra
    const slots=Object.entries(counts)
    return {counts,slots,total:slots.reduce((sum,[,n])=>sum+n,0)}
  })
  const {patrol,tank,fighter}=waves[6].counts
  return {label,patrol,tank,fighter,interval,waves}
}

export const DIFFICULTIES={
  easy:profile('Easy',0,1.04),
  medium:profile('Medium',1,.91),
  hard:profile('Hard',2,.8)
}

export function difficultyOf(id){
  return Object.hasOwn(DIFFICULTIES,id)?DIFFICULTIES[id]:DIFFICULTIES.easy
}
