const probes=[3,6,9,12,15]
const every=40

// Resolves when the card has finished everything it was given so far. The
// first frame of a new build includes the last part of compiling, which can
// take a slow driver a minute. A driver that hangs loses its context.
export async function drained(gl,limit=120000){
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),until=performance.now()+limit
  gl.flush()
  while(!gl.isContextLost()&&gl.getSyncParameter(fence,gl.SYNC_STATUS)!==gl.SIGNALED){
    if(performance.now()>until)throw Error('The graphics card did not answer')
    await new Promise(done=>setTimeout(done,6))
  }
  gl.deleteSync(fence)
}

// Tells whether the graphics card keeps up. Timer queries would say more,
// but Firefox does not offer them. A fence behind every frame answers the
// question that matters: is the card still drawing the last frame when the
// next one begins? Now and then timers also check how soon it was finished.
export class CardClock{
  constructor(gl){
    this.gl=gl
    this.fences=[]
    this.count=0
    this.ms=0               // typical time from the last draw call to completion
    this.times=[]
  }
  done(fence){
    const {gl}=this
    return gl.isContextLost()||gl.getSyncParameter(fence,gl.SYNC_STATUS)===gl.SIGNALED
  }
  // At the start of a frame. The status only updates between tasks.
  waiting(){
    while(this.fences.length&&this.done(this.fences[0]))this.gl.deleteSync(this.fences.shift())
    return this.fences.length>0
  }
  // After the last draw call of a frame.
  submitted(){
    const {gl}=this
    if(this.fences.length>3)return
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!fence)return
    this.fences.push(fence)
    if(++this.count%every===0&&this.fences.length===1)this.probe(fence)
  }
  probe(fence){
    const from=performance.now()
    let open=true
    const check=last=>{
      if(!open)return
      const gone=!this.fences.includes(fence)
      if(!gone&&!this.done(fence)&&!last)return
      open=false
      this.times.push(performance.now()-from)
      if(this.times.length>5)this.times.shift()
      this.ms=this.times.slice().sort((a,b)=>a-b)[this.times.length>>1]
    }
    probes.forEach((wait,i)=>setTimeout(check,wait,i===probes.length-1))
  }
  release(){
    for(const fence of this.fences)this.gl.deleteSync(fence)
    this.fences.length=0
  }
}
