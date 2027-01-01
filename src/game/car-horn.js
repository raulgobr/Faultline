// The horn of whatever the player drives on wheels, on the right mouse button. Everybody
// ahead makes room for a moment. Police cars, fire engines and ambulances have a siren
// instead: one press switches it on, the next one off, and the road stays free for as long.
// It belongs to the craft, so it ends when he gets out.
const AGAIN=.6            // seconds between two blasts while the button is held
const HEEDED=4            // seconds that the drivers ahead make room after a blast
export const SIRENS={patrol:true,engine:true,ambulance:true,crashtender:true}

export function useHorn(arena,craft,held){
  const pressed=held&&!craft.honking
  craft.honking=held
  if(SIRENS[craft.obj.kind]){
    if(pressed)craft.siren=!craft.siren
  }else if(held&&!(arena.time<craft.honkAgain)){
    craft.honkAgain=arena.time+AGAIN
    craft.heeded=arena.time+HEEDED
    arena.emit('horn',craft.obj.p.clone(),1,null,craft.obj)
  }
}
// The vehicle for which the player wants the road to be free, or null.
export function calling(arena){
  const craft=arena.trafficGrid?.player?.craft
  return craft?.siren||arena.time<craft?.heeded?craft.obj:null
}
