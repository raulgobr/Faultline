import {quat,vec} from './common.js'
import {NATURE} from './world.js'
import {heightAt} from './terrain.js'
import {Batch} from './batches.js'
import {Carpet} from './country-cover-carpet.js'
import {Things} from './country-cover-things.js'
import {Stones} from './country-cover-solid.js'
import {Tread} from './country-cover-tread.js'
import {Wear} from './country-cover-wear.js'
import {RINGS} from './country-cover-kinds.js'

// What lies and grows on the ground of the open country. A system of systems.js:
// arena.cover. The plants follow from the place (country-cover-field.js), so only
// what the player can see is ever worked out: tiles of grass, flowers, forest floor
// and crops (-carpet.js), and ferns, shrubs, sticks and loose rocks between them
// (-things.js). Boulders, trunks and bales are solid (-solid.js). What feet,
// wheels, blasts, rotors and fire do to the plants is in -wear.js and -tread.js.
// In the city none of it exists, and nothing here takes time.
const HIGH=70                  // metres over the ground from which no plant is drawn
const STEP=.5,TURN=.055        // metres and radians before the lists are written again
const SAME=Math.cos(TURN/2)    // of two quaternions that lie closer than that

export function createCover(arena,player){
  return arena.city.expanded?new Cover(arena,player):null
}

class Cover{
  name='cover'
  constructor(arena,player){
    this.arena=arena
    this.player=player
    this.batch=null
    this.stones=new Stones(arena,player)
    this.tread=new Tread()
    this.wear=new Wear(arena,player,this.tread)
    this.downwash=this.wear.downwash
    this.plants={batch:null,center:vec(),radius:1,hidden:true}
    this.rocks={batch:null,center:vec(),radius:1,hidden:true,shadow:null}
    this.list=[this.plants,this.rocks]
    this.eye=vec(0,1e6,0)
    this.facing=quat(0,0,0,0)
    this.wide=0
    this.detail=-1
    this.missing=false
  }
  sectors(){return this.list}
  // Whether the eye is where any of this could be seen.
  near(eye,reach){
    return eye.z<NATURE.bottom+reach&&eye.x>NATURE.left-reach&&eye.x<NATURE.right+reach&&eye.z>NATURE.top-reach
  }
  step(dt){
    this.stones.step()
    const eye=this.player?.eye??this.arena.viewer
    if(eye&&!this.plants.hidden)this.wear.step(eye,dt)
    else this.wear.rustle=0
  }
  event(kind,p,size){
    if(kind==='excavate')this.stones.dug(p,size)
    if(kind!=='blast')return
    this.stones.blast(p,size)
    if(this.tread.data)this.wear.blast(p,size)
  }
  begin(){
    this.batch=this.plants.batch=new Batch()
    this.carpet=new Carpet(this.batch)
    this.carpet.burnt=this.wear.burnt
    this.things=new Things(this.batch,this.wear.burnt)
  }
  draw(scene){
    const {eye}=scene,detail=scene.close>20?2:scene.close>12?1:0
    this.rocks.hidden=!this.near(eye,250)||eye.y>520
    if(!this.rocks.hidden){
      this.stones.write(eye,detail,this.wear.since&&this.wear.burnt)
      this.rocks.batch=this.stones.batch
      this.rocks.shadow=this.stones.cast
      this.rocks.center.copy(eye)
    }
    this.plants.hidden=!this.near(eye,RINGS[2][2])||eye.y>heightAt(eye.x,eye.z)+HIGH
    if(this.plants.hidden)return
    if(!this.batch)this.begin()
    this.plants.center.copy(eye)
    this.wear.wind(eye)
    const burning=this.wear.stale()
    if(burning){
      this.carpet.scorch()
      this.things.scorch()
      this.stones.changed=true
    }
    if(!burning&&!this.missing&&detail===this.detail&&scene.sx===this.wide&&this.eye.distanceToSquared(eye)<STEP*STEP&&
      Math.abs(this.facing.dot(scene.facing))>SAME)return
    this.eye.copy(eye)
    this.facing.copy(scene.facing)
    this.wide=scene.sx
    this.detail=detail
    this.batch.reset()
    const carpet=this.carpet.write(scene,eye,detail,TURN),things=this.things.write(scene,eye,detail,TURN)
    this.missing=carpet||things
  }
  dispose(){
    this.stones.dispose()
  }
}
