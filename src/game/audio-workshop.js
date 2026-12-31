import {recordings} from './audio-textures.js'

// A thread of its own for painting the recordings. It takes the order, hands
// over one recording after the other and says when it is done. See audio.js.
globalThis.onmessage=({data:{rate,seed}})=>{
  for(const recording of recordings(rate,seed))globalThis.postMessage(recording,recording.data.map(samples=>samples.buffer))
  globalThis.postMessage(null)
}
