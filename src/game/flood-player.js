import {vec,clamp} from './common.js'
import {crestLeft} from './flood-wave.js'

// The player in the water: carried along, held up, never hurt. Whoever flies
// low is pushed as well. The way out is up, or into a boat.
const TALL=1.7            // from the feet to the eye
const AFLOAT=1.1          // metres of water in which nobody stands
// How far the eye of a swimmer is above the surface, and how much more on the
// broken water of the front.
const OVER=.42,TOSSED=1.3
const RISES=13            // m/s, faster than the crest climbs
const flow=vec(),way=vec()

export class Bather{
  constructor(flood){
    this.flood=flood
    // How much of them is in the water, 0 to 1, for sounds and the screen.
    this.wet=0
  }
  begin(){this.wet=0}
  end(){this.wet=0}
  step(dt){
    const {flood}=this,{player,arena}=flood
    this.wet=0
    if(!player?.eye||player.craft||player.vanished||arena.indoors?.ride?.holding)return
    const {eye,velocity:v}=player,level=flood.levelAt(eye.x,eye.z),deep=level-eye.y+TALL
    if(!(deep>.3)||!arena.physics?.move)return
    const share=this.wet=clamp((deep-.3)/1.3,0,1)
    const top=level+OVER+TOSSED*crestLeft(flood.time-flood.field.arrival(eye.x,eye.z))
    flood.flowAt(eye.x,eye.z,flow)
    way.set(flow.x*share*.85*dt,0,flow.z*share*.85*dt)
    if(!player.flying){
      // Wading is hard work, swimming is slower still.
      v.x*=1-.45*share
      v.z*=1-.45*share
      if(deep>AFLOAT){
        v.y=Math.max(v.y,-.4)
        way.y=clamp(top-eye.y,0,RISES*dt)
        player.grounded=false
      }
    }else if(eye.y<top)way.y=Math.min(top-eye.y,RISES*dt)
    arena.physics.move(eye,way)
  }
}
