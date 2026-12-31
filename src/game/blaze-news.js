// A fire takes minutes, and by then the player is somewhere else. So he hears of
// it twice: when a building burns in earnest, and when it is about to fall.
const EARNEST=9           // bays
const PAUSE=50,SHORT=9    // seconds until the next fire is news, or the next fall
const TALL=9              // storeys that make a tower of a house

export function tell(blaze,fire){
  const {arena}=blaze,stage=fire.doomed?2:fire.count>=EARNEST?1:0
  if(stage<=fire.told||arena.time<blaze.newsAt)return
  fire.told=stage
  blaze.newsAt=arena.time+(stage===2?SHORT:PAUSE)
  const name=fire.b.levels>=TALL?'Tower':'House'
  arena.emit('notice',fire.eye.clone(),1,null,stage===2?
    {text:name+' about to fall',sub:'Its frame is burnt out. Keep your distance',tone:'bad'}:
    {text:name+' on fire',sub:'It climbs from floor to floor',tone:'warn'})
}
