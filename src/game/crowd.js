import {CrowdRig,FallPose} from './crowd-model.js'
import {drawCrowd,recordPose} from './crowd-figure.js'
import {wardrobe} from './wardrobe.js'
import {CrowdSim} from './crowd-sim.js'
import {lighting} from './looks.js'
export {crewHeight,hostileCrew} from './crowd-person.js'

// Outfits and the drawn pose. Everything that people decide and do is in
// CrowdSim, which knows nothing about cameras or limbs.
export class Crowd extends CrowdSim{
  constructor(arena){
    super(arena,{wardrobe})
    this.rig=new CrowdRig()
    this.rig.marking=true
    this.parts=this.rig.parts
    // Smooth bodies, while the renderer has models for them.
    this.bodies=null
    this.jets=[]
  }
  captureReaction(a){
    a.reactionPose=recordPose(this,a,new FallPose(a))
  }
  // Record the limb positions that are on screen right now.
  capturePose(a,sample){return recordPose(this,a,sample)}
  // How people look and move on screen lives in crowd-figure.js.
  build(view){
    // In the mist after rain nobody sees as far.
    this.smoke.clarity=1-.4*lighting(view.look).climate[1]
    return drawCrowd(this,view)
  }
}
