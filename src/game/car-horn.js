// The horn of whatever the player drives on wheels, on key E. Police cars, fire
// engines and ambulances have a siren on that key: one press switches it on,
// the next one off. It belongs to the craft, so it ends when he gets out.
const AGAIN=.6            // seconds between two blasts while the key is held
export const SIRENS={patrol:true,engine:true,ambulance:true,crashtender:true}

export function useHorn(arena,craft,held){
  const pressed=held&&!craft.honking
  craft.honking=held
  if(SIRENS[craft.obj.kind]){
    if(pressed)craft.siren=!craft.siren
  }else if(held&&!(arena.time<craft.honkAgain)){
    craft.honkAgain=arena.time+AGAIN
    arena.emit('horn',craft.obj.p.clone(),1,null,craft.obj)
  }
}
// The vehicle for which the player wants the road to be free, or null.
export function calling(arena){
  const craft=arena.trafficGrid?.player?.craft
  return craft?.siren?craft.obj:null
}
