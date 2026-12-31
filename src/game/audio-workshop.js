import {recordings} from './audio-textures.js'

// A thread of its own for painting the recordings. It takes an order for all of
// them or for one pack, hands over one recording after the other and says when
// it is done. See audio.js and audio-later.js.
globalThis.onmessage=({data:{rate,seed,pack}})=>{
  for(const recording of recordings(rate,seed,pack))globalThis.postMessage(recording,recording.data.map(samples=>samples.buffer))
  globalThis.postMessage(null)
}
