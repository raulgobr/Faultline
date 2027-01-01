import {TREES,TWINS,treeMeshes,treeName} from '../game/forest-mesh.js'
import {spare} from '../game/spare.js'

// The near shapes of the forest trees are no file: they would be two megabytes.
// They grow while the game runs, a little in every picture, and take about a
// quarter of a second in all. Nobody stands in the wood that early, and whoever does
// sees the middle shape under the name of the near one until then.
const SLICE=.8       // milliseconds a picture, on average: a long step is paid for by a pause
export class Nursery{
  constructor(geometry){
    this.geometry=geometry
    this.steps=null
    this.done=false
    this.debt=0
  }
  // The middle shapes have come: they stand in for the near ones.
  sow(){
    const {shapes}=this.geometry
    for(const name of TREES)for(let twin=0;twin<TWINS;twin++)for(const burnt of [false,true]){
      const near=treeName(name,twin,2,burnt),middle=shapes[treeName(name,twin,1,burnt)]
      if(middle&&!shapes[near])shapes[near]=middle
    }
    this.sown=true
  }
  step(ms=SLICE){
    if(this.done||!this.sown||spare.left<=0||(this.debt-=ms)>0)return
    this.steps??=treeMeshes([2])
    const start=performance.now(),stop=start+ms
    do{
      const {done,value}=this.steps.next()
      if(done){
        this.done=true
        this.steps=null
        return
      }
      if(value)this.plant(value)
    }while(performance.now()<stop)
    this.debt=performance.now()-start
    spare.left-=this.debt
  }
  plant({name,corners,index,range,open}){
    this.geometry.addModels({shapes:[{name,at:0,first:0,length:index.length,range,open}],corners,indices:index},false)
    this.geometry.forget(name)
  }
}
