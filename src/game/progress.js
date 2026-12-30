const slice=9              // milliseconds of work before the page gets a turn

// A turn for input, painting and decoding. Timers sleep in hidden tabs,
// messages do not.
let channel
const queue=[]
export function turn(){
  if(!channel){
    channel=new MessageChannel()
    channel.port1.onmessage=()=>queue.shift()()
  }
  return new Promise(done=>{
    queue.push(done)
    channel.port2.postMessage(0)
  })
}

// Leaves a time stamp behind for tools/shell/load.mjs and browser profilers.
export const mark=(name,detail)=>performance.mark('load '+name,{detail})

// Compares finished work with all work, so a loading line never runs ahead
// and never waits at the end. `work` lists for each kind how many pieces
// there are and the typical milliseconds for one of them.
export class Progress{
  constructor(show,work={},rest=turn){
    this.show=show
    this.work=work
    this.rest=rest
    this.left=Object.fromEntries(Object.entries(work).map(([kind,[pieces]])=>[kind,pieces]))
    this.total=Object.values(work).reduce((sum,[pieces,price])=>sum+pieces*price,0)
    this.finished=this.shown=0
    this.spent={}            // milliseconds of script for each kind
    this.since=this.last=performance.now()
  }
  finish(kind,pieces){
    const n=Math.min(pieces,this.left[kind]||0)
    if(!n)return
    this.left[kind]-=n
    this.finished+=n*this.work[kind][1]
    const part=Math.min(1,this.finished/this.total)
    if(part-this.shown<.004&&part<1)return
    this.shown=part
    this.show(part)
  }
  count(kind){this.finish(kind,1)}
  // These stages are over, whatever the estimate said.
  close(...kinds){for(const kind of kinds)this.finish(kind,Infinity)}
  // Counts one piece of work and lets the page breathe when it is due.
  pause=async kind=>{
    const now=performance.now()
    this.spent[kind]=(this.spent[kind]||0)+now-this.last
    this.last=now
    if(kind==='driver')await new Promise(done=>setTimeout(done,6))
    else{
      this.count(kind)
      if(now-this.since<slice)return
      await this.rest()
    }
    this.since=this.last=performance.now()
  }
}
