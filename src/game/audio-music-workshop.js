import {Score} from './audio-music-score.js'
import {Band} from './audio-music-band.js'
import {RATE,STEP} from './audio-music-theme.js'

// A thread of its own for the composer and the band. The first message sets
// them up, every further one asks for a bar or for a cue, or brings back the
// sheets of the last one. See audio-music.js.
let score=null,band=null
globalThis.onmessage=({data:{seed,ticket,mood,cue,sheets}})=>{
  if(sheets){
    band?.keep(sheets)
    return
  }
  if(seed){
    score=new Score(seed)
    band=new Band(RATE,seed)
    return
  }
  const bar=cue?score.cue(cue):score.next(mood)
  if(!bar)return
  const data=band.play(bar)
  globalThis.postMessage({ticket,cue:!!cue,seconds:bar.steps*STEP,length:band.size,data},data.map(samples=>samples.buffer))
}
