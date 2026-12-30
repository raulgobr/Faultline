// One bad frame must not end a run. The rest of that frame is skipped, the
// error goes to the console, and the game carries on. An error that keeps
// coming back means that the state is broken, and then the run has to end.
const WINDOW=4000,PATIENCE=12      // milliseconds, errors within them

export class Faults{
  constructor(report=error=>console.error(error)){
    this.report=report
    this.reset()
  }
  reset(){
    this.times=[]
    this.seen=new Set()
  }
  // Notes an error of the frame that began at `now`. Returns whether the run
  // can go on.
  tolerate(error,now){
    const what=String(error?.message??error)
    if(!this.seen.has(what)){
      this.seen.add(what)
      this.report(error)
    }
    this.times=this.times.filter(t=>now-t<WINDOW).concat(now)
    return this.times.length<=PATIENCE
  }
}
