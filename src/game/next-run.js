// The city that is played next. It is generated once behind the menu or the
// results, and drawn out of sight again whenever the look or the size of the
// image changes. `make()` returns a run, `show(run)` rehearses it.
export class NextRun{
  constructor({make,show}){
    this.make=make
    this.show=show
    this.run=this.making=this.last=null
    this.ready=false
  }
  prepare(){
    if(this.run)return Promise.resolve(this.run)
    return this.making??=this.make().then(run=>this.run=run).finally(()=>{this.making=null})
  }
  // The picture will look different, so the last rehearsal does not count.
  stale(){
    this.ready=false
    this.last=this.last&&{turn:this.last.turn}
  }
  // A rehearsal borrows the tool and the effects of the run, so the next one
  // waits for its end. Only the latest makes the run ready.
  rehearse(){
    const {run,last}=this,entry=this.last={current:true}
    this.ready=false
    return entry.turn=(async()=>{
      await last?.turn.catch(()=>{})
      if(entry!==this.last)return
      try{
        await this.show(run)
        this.ready=entry===this.last
      }finally{if(entry===this.last)this.last=null}
    })()
  }
  // Resolves with a run that is ready to play, and lets go of it.
  async finish(){
    await this.prepare()
    while(!this.ready)await (this.last?.current?this.last.turn:this.rehearse())
    const {run}=this
    this.drop()
    return run
  }
  drop(){
    this.run=null
    this.stale()
  }
}
