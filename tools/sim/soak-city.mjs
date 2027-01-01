// The whole game in Node: what main.js and startup.js do with a city, but with a
// pad of keys that a program presses, a silent sound card and a graphics card that
// draws nothing. Used by soak.mjs.
import {Arena} from '../../src/game/arena.js'
import {Physics,stepSize as dt} from '../../src/game/physics.js'
import {Player} from '../../src/game/player.js'
import {Crowd} from '../../src/game/crowd.js'
import {Response} from '../../src/game/response.js'
import {Effects} from '../../src/game/effects.js'
import {DustFeed} from '../../src/game/dust-feed.js'
import {Device} from '../../src/game/device.js'
import {CollapseMotion} from '../../src/game/motion.js'
import {Targets} from '../../src/game/targets.js'
import {Career} from '../../src/game/career.js'
import {stockGarage} from '../../src/game/garage.js'
import {createSystems,hearSystems,pressSystems} from '../../src/game/systems.js'
import {promptOf} from '../../src/game/prompt.js'
import {mindMask} from '../../src/game/mask.js'
import {drive,look,nearest} from '../../src/game/pilot.js'
import {Guide} from '../../src/guide.js'
import {collectMarks} from '../../src/hud-marks.js'
import {CityMap} from '../../src/map.js'
import {stage} from '../../test/helpers/sound-stage.js'
import {smallRenderer} from '../../test/helpers/scene.js'
import {openPage} from '../../test/helpers/page.js'

export {dt}
const PICTURE=10,PAINT=300    // steps between two pictures, and between two for the renderer
const WARM=48                 // steps behind the menu, see startup.js
const quiet={after(){}}

// What input.js offers, pressed by a program.
export class Keys{
  constructor(){
    this.down=new Set()
    this.tap=false
    this.lookX=this.lookY=this.stickX=this.stickY=0
  }
  held(key){return this.down.has(key)}
  consumeFire(){
    const fire=this.tap||this.down.has('Fire')
    this.tap=false
    return fire
  }
  hold(...keys){this.down=new Set(keys)}
}

export class Game{
  // `heard(kind,p,size,obj)` is told of every event of the city.
  constructor(heard=()=>{}){
    Object.assign(this,{heard,keys:new Keys(),look:'day',mapOpen:false,steps:0,settings:{sensitivity:1,fov:72,quality:'high'}})
    // Before there is a page: the letters of the signs would be drawn on its canvas.
    Object.assign(this,smallRenderer())
    const page=openPage(quiet)
    this.sound=stage(quiet)
    this.sound.audio.later.complete(this.sound.ctx,this.sound.audio.bank)
    this.targets=new Targets(page.createElement('canvas'))
    this.map=new CityMap({close(){},jump(){}})
    for(const id of ['island','radar'])Object.assign(page.getElementById(id),{width:600,height:600,clientWidth:600})
    Object.assign(this,{career:new Career(),guide:new Guide(nearest),motion:new CollapseMotion()})
    this.ui={notify(){},banner(){},settings:this.settings}
  }
  static ready(){return Physics.ready()}

  // `areas`: true for all districts, or a list of them, which is a lot faster. `mode` as in
  // main.js: the switches only work in the free sandbox.
  open(areas=true,mode='free'){
    const player=this.player=new Player(),fx=this.fx=new Effects()
    this.device=new Device()
    this.live=false
    const arena=this.arena=new Arena('free',(...event)=>this.emit(arena,...event),true,{areas})
    for(const _ of arena.colliders());
    arena.fx=fx
    arena.dust=new DustFeed()
    arena.crowd=new Crowd(arena)
    arena.response=new Response(arena,player)
    stockGarage(arena)
    createSystems(arena,player)
    arena.response.rehearse()
    for(let i=0;i<WARM;i++){
      arena.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
      arena.crowd.step(dt,player.eye,player)
      fx.step(dt,arena)
      arena.dust.step(dt,arena)
    }
    this.live=true
    arena.score.mode=mode
    arena.career=mode==='sandbox'?null:this.career
    arena.perks?.refresh()
    this.keys.hold()
    this.mapOpen=false
  }
  close(){
    const {arena}=this
    arena?.perks?.settle()
    this.career.save()
    this.motion.discard()
    this.targets.releaseRun()
    this.map.releaseRun()
    this.guide.start(null)
    this.renderer.releaseRun()
    this.sound.audio.releaseRun()
    arena?.dispose()
    this.arena=this.player=this.fx=this.device=null
  }
  emit(arena,kind,p,size=1,dir=null,obj=null){
    const {player,fx,device,sound:{audio}}=this
    this.heard(kind,p,size,obj)
    if(kind==='notice')return void audio.play('notice',null,1,obj)
    if(kind==='excavate')fx.craters=arena.craters
    if(kind==='collapse'&&this.live)player.fillSlow()
    if(kind==='slabLand'){
      device.landing(size,p,player)
      if(this.live)audio.landing(p,size,player.eye)
      return
    }
    if(kind==='impact'&&obj?.kind==='falling'){
      const speed=obj.contactSpeed||obj.velocity?.length()||size*.55
      device.landing(.5*(obj.mass||obj.liveVolume||8)*speed*speed,p,player)
    }
    fx.unpaid=!!arena?.unpaid
    fx.emit(kind,p,size,player.eye,dir,obj)
    arena?.dust?.event(kind,p,size,dir,obj)
    arena?.crowd?.event(kind,p,size,dir,obj)
    arena?.response?.event(kind,p,size)
    if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
    if(kind==='shoot'||kind==='throw'||kind==='meteor'||kind==='well'||kind==='auto')device.fire(kind)
    if(this.live)audio.play(kind==='bladeHit'?obj.material+'Cut':kind,p,size,obj,dir)
  }
  igniting(){return !!this.arena.charges?.inHand&&!this.arena.held}
  // One press of a key, as in main.js.
  press(key){
    const {arena,player,ui,sound:{audio}}=this
    if(key==='KeyX'){
      const target=this.targets.focus(arena,player,true)
      return target&&player.focus(target)
    }
    if(key==='KeyV'){
      if(arena.cloak?.readyIn>0)return
      player.dismount(arena)
      return this.vanish(!player.vanished)
    }
    if(player.vanished&&['Fire','Second','KeyE','KeyZ'].includes(key))this.vanish(false)
    if(key==='Second'&&this.igniting())key='KeyY'
    if(pressSystems(arena,key,player,ui,audio))return
    player.action(key,arena,ui,audio)
  }
  vanish(on){
    const {arena,player}=this
    if(on===player.vanished)return
    if(on)arena.cloak?.hide(()=>this.exposed())
    player.vanished=on
    if(on){
      arena.melee=null
      if(arena.held){
        arena.physics.hold(arena.held,false)
        arena.held.body.enableCcd(false)
        arena.held=null
      }
      player.flying=true
      player.velocity.set(0,0,0)
      this.keys.down.delete('Fire')
    }else player.arrival=Math.max(player.arrival,1.5)
    arena.emit(on?'vanish':'arrival',player.eye.clone(),3)
  }
  exposed(){
    const {player}=this
    this.vanish(false)
    if(this.mapOpen)player.resume({...this.stance,vanished:false,arrival:player.arrival})
  }
  openMap(on){
    if(on===this.mapOpen)return
    const {arena,player}=this
    if(on){
      this.stance=player.stance()
      if(!arena.cloak?.readyIn)this.vanish(true)
      arena.cloak?.open()
      this.map.show(arena,player)
    }else{
      this.map.hide()
      if(player.vanished){
        this.vanish(this.stance.vanished)
        player.resume(this.stance)
      }
    }
    this.mapOpen=on
  }

  step(){
    const {arena,player,keys,targets}=this,picture=this.steps%PICTURE===0
    this.steps++
    arena.look=this.look
    if(arena.charges)arena.charges.held=keys.held('KeyY')||keys.held('Second')&&this.igniting()
    player.runSlow(dt,arena)
    mindMask(player,arena,dt)
    player.look(dt,keys,this.settings)
    if(!this.mapOpen&&!player.craft)player.move(dt,keys,arena)
    if(!this.mapOpen&&targets.follows(arena,keys.held('KeyX')))player.focus(targets.focus(arena,player),dt,targets.steady)
    if(picture)this.motion.beforeStep(arena)
    arena.step(dt,player.craft?drive(arena,player,this.mapOpen?null:keys,dt):
      {origin:player.eye,dir:player.dir,weapon:player.weapon,fire:keys.consumeFire(),rate:player.rate})
    arena.crowd.step(dt,player.eye,player)
    this.fx.step(dt,arena)
    arena.dust.step(dt,arena)
    arena.score.tick(dt)
    this.sound.ctx.advance(dt)
    if(picture)this.picture()
  }
  picture(){
    const {arena,player,fx,sound:{audio}}=this,view=player.view(this.settings)
    Object.assign(view,{look:this.look,aspect:1879/922,lod:1})
    this.motion.frame(view,.5)
    this.map.draw(arena,player)
    if(this.mapOpen)return
    arena.indoors.ride.view(view)
    look(arena,player,view,dt*PICTURE)
    arena.crowd.build(view)
    promptOf(arena,player)
    const weapon=this.device.update(dt,arena.time,view.aspect,player,arena),effects=fx.build(arena,view,player)
    if(this.steps%PAINT<PICTURE)this.paint(view,effects,player.vanished||player.craft?null:weapon)
    audio.update(player.eye,player.dir,player.velocity.length(),player.slow,!!arena.beam,!!arena.held,arena,fx)
    this.targets.draw(arena,view,player,collectMarks(arena),true)
    for(const system of arena.systems)system.hud?.()
    this.guide.look(arena,player,arena.time)
  }
  paint(view,effects,weapon){
    const {gl,renderer,arena}=this
    renderer.render(arena,view,effects,weapon)
    gl.draws.length=gl.errors.length=gl.empty.length=0
  }
}
