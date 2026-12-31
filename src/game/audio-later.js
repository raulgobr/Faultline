import {packs,painter,shelve} from './audio-textures.js'

// Recordings that many games never need. Loading does not wait for them: they
// are made while somebody plays, one pack at a time, on a thread of their own.
// What was missed comes first, so a loop starts a moment after its source
// appears. The other packs follow at leisure, because a gas main or a flash of
// lightning gives no warning. Every recipe also uses some of the recordings that
// are always there, so no event is silent before its pack has come.
const FIRST=5                     // seconds of play before the first pack that nobody asked for
const PAUSE=1.5                   // seconds between two packs
const home=new Map(Object.entries(packs).flatMap(([pack,list])=>Object.keys(list).map(name=>[name,pack])))

export class Later{
  constructor(workshop){
    Object.assign(this,{workshop,left:Object.keys(packs),asked:[],worker:null,painting:null,busy:false,due:null})
  }
  // Somebody looked for a recording that is not there.
  want(name){
    const pack=home.get(name)
    if(pack&&this.left.includes(pack)&&!this.asked.includes(pack))this.asked.push(pack)
  }
  // Runs on every mixer tick, and does nothing once all of them are there.
  step(ctx,bank,t){
    if(this.painting)return this.paint()
    if(this.busy||!this.left.length)return
    this.due??=t+FIRST
    // Without another thread each recording holds a frame up. Then only those
    // that are needed are made.
    const pack=this.asked.shift()??(this.workshop&&t>=this.due?this.left[0]:null)
    if(!pack)return
    this.left=this.left.filter(name=>name!==pack)
    this.due=t+PAUSE
    this.order(ctx,bank,pack)
  }
  order(ctx,bank,pack){
    const here=()=>{
      this.close()
      this.workshop=null
      for(const name in packs[pack])delete bank[name]
      this.painting=painter(ctx,bank,undefined,pack)
    }
    if(!this.workshop)return here()
    try{
      const worker=this.worker??=this.workshop()
      if(!worker)return here()
      this.busy=true
      worker.onmessage=({data})=>{
        if(data)return shelve(ctx,bank,data)
        this.busy=false
        if(!this.left.length)this.close()
      }
      worker.onerror=here
      worker.postMessage({rate:ctx.sampleRate,pack})
    }catch{here()}
  }
  // One recording per tick.
  paint(){
    try{if(this.painting.next().done)this.painting=null}
    catch{this.painting=null}
  }
  close(){
    this.worker?.terminate()
    this.worker=null
    this.busy=false
  }
  // All that is left, at once. For the sound lab and for tests.
  complete(ctx,bank,wanted=this.left){
    for(const pack of wanted)for(const _ of painter(ctx,bank,undefined,pack));
    this.left=this.left.filter(pack=>!wanted.includes(pack))
  }
}
