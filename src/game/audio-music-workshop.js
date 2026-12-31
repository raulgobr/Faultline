import {Score} from './audio-music-score.js'
import {Band} from './audio-music-band.js'
import {STEP} from './audio-music-theme.js'

// A thread of its own for the composer and the band. The first message sets
// them up, every further one asks for a bar or for a cue. See audio-music.js.
let score=null,band=null
globalThis.onmessage=({data:{rate,seed,ticket,mood,cue}})=>{
  if(rate){
    score=new Score(seed)
    band=new Band(rate,seed)
    return
  }
  const bar=cue?score.cue(cue):score.next(mood)
  if(!bar)return
  const data=band.play(bar)
  globalThis.postMessage({ticket,cue:!!cue,seconds:bar.steps*STEP,data},data.map(samples=>samples.buffer))
}
