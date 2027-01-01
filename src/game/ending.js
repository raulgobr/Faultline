// How a run ends, `arena.ending`:
//   .state       'city', 'act' from the ninth fallen district on, or 'over'
//   .goliath     he has fallen, .reactor the core has blown up
//   .factor      1, 2 for one of them, 3 for both. It counts for the whole haul
//   .result      null or what the last page shows: {how,factor,points,districts,buildings,
//                floors,chain,bridges,army,out,best,seconds,city}. `how` is 'goliath', 'reactor'
//                or 'both', `city` the number of the city in this tour
// At the end it sets score.ended, and main.js opens the page.
export function createEnding(arena,player){
  return null
}
