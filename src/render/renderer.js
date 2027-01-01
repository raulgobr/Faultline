import {RenderContext} from './gl.js'
import {FrameState} from './frame.js'
import {createTextures,textureSteps} from './textures.js'
import {GeometryPass} from './geometry-pass.js'
import {People} from './people.js'
import {Beasts} from './beasts.js'
import {GroundPass} from './ground-pass.js'
import {Shadows} from './shadows.js'
import {Shade} from './shade.js'
import {RidgeShade} from './ridge-shade.js'
import {Lights} from './lights.js'
import {Lighting} from './lighting.js'
import {IndoorLight} from './indoor-light.js'
import {Rain} from './rain.js'
import {Lightning} from './rain-bolt.js'
import {LampField} from './lamp-field.js'
import {LampGlow} from './lamp-glow.js'
import {FieldLights} from './airfield-lights.js'
import {Environment,CityLight,Occlusion,Reflections,Volume,Dust,Particles,Post} from './modules.js'
import {BlazeMap} from './blaze-map.js'
import {Nuke} from './nuke.js'
import {SceneBatches} from '../game/render-scene.js'
import {CraterMesh} from '../game/crater-mesh.js'
import {PAGES} from '../game/crater-map.js'
import {buildModels} from '../game/geometry.js'
import {lighting} from '../game/looks.js'
import {between} from '../game/daytime.js'
import {vec} from '../game/common.js'

const none={shapes:new Map()}
const SOON=.02                  // share of a change that may pass between two pictures
const place=vec()

// A small data texture that is rewritten when the city changes. It starts as
// one black texel, so shaders may read it before there is any data.
export class DataMap{
  constructor(ctx,smooth){
    this.ctx=ctx
    this.smooth=smooth
    this.texture=ctx.gl.createTexture()
    this.write(1,1,new Uint8Array(4))
  }
  // Once it has its size, the first `rows` are enough if no others have changed.
  write(width,height,data,rows=height){
    const gl=this.ctx.gl,mode=this.smooth?gl.LINEAR:gl.NEAREST
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.texture)
    if(this.width===width&&this.height===height&&data)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,rows,gl.RGBA,gl.UNSIGNED_BYTE,data)
    else{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
      for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,mode],[gl.TEXTURE_MAG_FILTER,mode],
        [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
      this.width=width;this.height=height
    }
  }
  // The marks on the land come in banks of a megabyte, see history-map.js. Only
  // those that have changed are sent, and the table that tells where they lie.
  writeBanks({size,across,down,data,versions,table}){
    const gl=this.ctx.gl,bytes=size*size*4
    if(this.width!==size*across||this.height!==size*down+1)this.write(size*across,size*down+1,null)
    // Another run starts with an empty table: nobody finds what the last one left.
    if(this.run!==versions)this.sent=Array.from(versions,()=>0)
    this.run=versions
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.texture)
    for(let n=0;n<versions.length;n++){
      if(this.sent[n]===versions[n])continue
      this.sent[n]=versions[n]
      gl.texSubImage2D(gl.TEXTURE_2D,0,n%across*size,Math.floor(n/across)*size,size,size,gl.RGBA,gl.UNSIGNED_BYTE,
        data.subarray(n*bytes,(n+1)*bytes))
    }
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,size*down,table.length/4,1,gl.RGBA,gl.UNSIGNED_BYTE,table)
  }
}

// Draws one frame. See README.md in this folder for the order of passes.
export class Renderer{
  constructor(gl,images,ctx=null){
    const whole=!ctx
    ctx??=new RenderContext(gl,images)
    this.gl=gl
    this.ctx=ctx
    this.frame=new FrameState()
    this.textures=ctx.textures??=createTextures(ctx,images)
    this.geometry=new GeometryPass(ctx,this.textures)
    this.people=new People(ctx)
    this.beasts=new Beasts(ctx)
    this.ground=new GroundPass(ctx,this.geometry)
    this.shadows=new Shadows(ctx)
    this.ridge=new RidgeShade(ctx)
    this.ridgeDue=false            // it waits for the next picture
    this.shade=new Shade(ctx,this.ridge)
    this.lights=new Lights(ctx)
    this.lighting=new Lighting(ctx)
    this.indoor=new IndoorLight(ctx)
    this.lamps=new LampField(ctx)
    this.environment=new Environment(ctx)
    this.cityLight=new CityLight(ctx,this.environment,this.ridge)
    this.occlusion=new Occlusion(ctx)
    this.reflections=new Reflections(ctx)
    this.dust=new Dust(ctx)
    this.volume=new Volume(ctx,this)
    this.glow=new LampGlow(ctx)
    this.fieldLights=new FieldLights(ctx)
    this.particles=new Particles(ctx,this.geometry,this)
    this.rain=this.geometry.rain=new Rain(ctx)
    this.lightning=new Lightning(ctx)
    this.post=new Post(ctx)
    this.nuke=new Nuke(ctx,this)
    this.scene=new SceneBatches()
    this.terrain=new CraterMesh()
    this.historyMap=new DataMap(ctx,true)
    this.cutMap=new DataMap(ctx,false)
    this.blazeMap=this.geometry.blaze=new BlazeMap(ctx)
    this.depthDraw=(batch,matrix,sorted)=>this.geometry.drawDepth(batch,matrix,sorted)
    this.castPeople=(matrix,coarser)=>{this.people.cast(matrix,coarser);this.beasts.cast(matrix,coarser)}
    if(!whole)return
    for(const _ of this.geometry.fill());
    this.geometry.furnish(ctx.images.models)
    this.beasts.furnish(this.geometry.shapes)
    this.people.furnish(ctx.images.people)
  }
  // Loading in pieces. First all passes and their shaders, without a single
  // model or picture: the browser compiles while the page does other work.
  static open(gl,quality){
    const ctx=new RenderContext(gl)
    ctx.textures={}
    const renderer=new Renderer(gl,{},ctx)
    for(const _ of renderer.shadersFor(quality));
    // Once for the whole list. Firefox answers too many flushes in a row
    // with a wait for everything it was given.
    gl.flush()
    return renderer
  }
  // Then the models, while the pictures are being decoded.
  async model(pause){
    for(const _ of buildModels())await pause('model')
    for(const _ of this.geometry.fill())await pause('shape')
  }
  // Then the pictures.
  async furnish(images,pause){
    const steps=textureSteps(this.ctx,images)
    let step
    while(!(step=steps.next()).done)await pause('texture')
    Object.assign(this.textures,step.value)
    this.geometry.furnish(images.models)
    this.beasts.furnish(this.geometry.shapes)
    images.models=null      // on the card now, and loaded anew after a lost context
    this.people.furnish(images.people)
    this.ctx.images=images
  }
  // Last, once the shaders are there, what the first frame would otherwise
  // prepare all at once.
  *settle({look,quality}){
    this.resize(quality);yield 'images'
    this.dust.allocate(quality);yield 'dust'
    this.particles.noise?.texture;yield 'noise'
    yield* this.skies()
    this.setLook(look);yield 'sky'
    this.ctx.verify()
  }
  // Shaders that differ between qualities, one per step.
  *shadersFor(quality){
    yield* this.volume.shadersFor(quality)
    yield* this.dust.shadersFor(quality)
  }
  set profile(hook){this.ctx.profile=hook}
  get profile(){return this.ctx.profile}
  // The GPU lab sets this to force a fresh shadow pass.
  set nextShadow(v){this.shadows.invalidate()}
  // All pictures of the sky, and one change from a look to another: nothing of it happens
  // for the first time while somebody plays.
  *skies(){
    const {environment,ctx}=this
    for(const [id,image] of Object.entries(ctx.images.skies??{})){
      environment.keep(id,image)
      image?.close?.()
      yield 'sky picture'
    }
    ctx.images.skies=null
    environment.setLook('day')
    environment.turn(between(lighting('day'),lighting('night'),.5),true)
    yield 'sky change'
  }
  // A look that somebody has chosen is there at once. A change from one to another that
  // comes by itself, `light`, has no cut: everything slides, and the sun moves while it
  // is hidden, see game/daytime.js.
  setLook(id,light=null){
    const look=light??lighting(id),{look:was,environment}=this
    if(this.ridgeDue){this.ridgeDue=false;this.ridge.setSun(this.frame.sun)}
    if(was===look)return
    this.look=look
    // While the map is open there are no pictures. Then the sky has to catch up in one.
    if(look.to&&(was===look.from||was?.to===look.to&&was.from===look.from))environment.turn(look,look.share-(was.share??0)>SOON)
    else if(was?.to===look&&was.share>1-SOON)environment.arrive(look.id)
    else this.cut(look)
    const {sun}=this.frame,[x,y,z]=environment.sun
    this.frame.sunColor=environment.sunColor
    if(sun.equals(place.set(x,y,z).normalize()))return
    sun.copy(place)
    // Nobody misses the shadows of a hidden sun. So its new ones come one after the other.
    const hidden=look.sunny===0
    this.shadows.setSun(sun,hidden)
    if(hidden)this.ridgeDue=true
    else this.ridge.setSun(sun)
  }
  cut(look){
    const {id}=look.from??look
    this.environment.setLook(id,this.ctx.images.skies?.[id])
    if(look.to)this.environment.turn(look,true)
    this.post.reset?.()
    this.frame.index=0
  }
  resize(quality){
    const {drawingBufferWidth:w,drawingBufferHeight:h}=this.gl
    this.shadows.resize(quality)
    this.geometry.resize(w,h)
    this.shade.resize(w,h)
    this.lighting.resize(w,h)
    for(const m of [this.cityLight,this.occlusion,this.reflections,this.volume,this.particles,this.rain,this.post])m.resize(w,h,quality)
    this.width=w;this.height=h
  }
  // Lets go of everything that belongs to one city. The dust keeps its grid.
  releaseRun(){
    this.geometry.release()
    this.shadows.release()
    this.scene.release()
    this.scene=new SceneBatches()
    this.terrain=new CraterMesh()
    this.people.bodies=this.beasts.herd=null
    this.lamps.release()
    this.fieldLights.release()
    this.indoor.update(null,0)
    this.blazeMap.update(null)
    this.arena=null
    this.historyVersion=undefined
    this.dust.clear()
    this.dust.feed=null
    for(const m of [this.cityLight,this.occlusion,this.reflections,this.volume,this.particles,this.rain,this.post])m.release?.()
    this.nuke.release()
    this.frame.release()
  }
  enter(arena){
    if(this.arena)this.releaseRun()
    this.arena=arena
    this.scene.setup(arena)
    this.shadows.reset(arena,this.scene.sectors.lists)
    this.cityVersion=undefined
  }
  // Drops smoke, marks and image history, but keeps the city on the card.
  forget(){
    this.dust.clear()
    this.historyVersion=undefined
    this.post.reset?.()
    this.frame.index=0
  }
  prepare(arena,view,fx){
    this.shadows.follow(this.frame)
    if(this.cityVersion!==arena.revision){this.cityVersion=arena.revision;this.shadows.hurry()}
    // Craters first: they may call for a shadow pass, and the scene collects
    // fresh casters only when one is due.
    if(this.terrain.update(arena.craters)){
      const {data,rows}=this.terrain.map
      this.cutMap.write(PAGES.size,PAGES.size,data,rows)
      this.shadows.invalidate()
    }
    this.terrain.nearby(view.eye,view.quality)
    this.scene.update(arena,this.frame.camera,view.lod??view.quality,this.shadows.isDue(arena.time),view)
    this.blazeMap.update(arena.blaze?.soot??null)
    this.geometry.tremor.update(arena,this.scene,((view.alpha??1)-1)/60)
    const history=fx.history,version=history?.version??-2
    if(this.historyVersion!==version){
      if(history)this.historyMap.writeBanks(history)
      else this.historyMap.write(1,1,new Uint8Array(4))
      this.historyVersion=version
    }
  }
  defaults(){
    const gl=this.gl
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL)
    gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.disable(gl.BLEND)
  }
  render(arena,view,fx={},weapon=null){
    // Before anything else: this replaces the scene and starts a new history.
    if(arena!==this.arena)this.enter(arena)
    const {ctx,frame,scene}=this,gl=this.gl
    this.setLook(view.look,view.light)
    frame.begin(arena,view,this.look,gl.drawingBufferWidth,gl.drawingBufferHeight,this.post.temporal!==false)
    frame.hold(weapon?.pose??null)
    this.resize(frame.quality)
    this.defaults()
    fx.volumetric=frame.quality>0 // dust.js draws the large clouds
    this.prepare(arena,view,fx)

    ctx.upload(ctx.frameBuffer,frame.pack())
    ctx.upload(ctx.trackBuffer,scene.tracks.rows)
    this.people.upload(scene.bodies)
    this.beasts.upload(scene.beasts)
    ctx.mark('shadows')
    this.shadows.render(frame,scene,this.terrain,this.depthDraw,this.castPeople)
    const shadowed=this.shadows.renderFlash(fx.flashes,arena,scene,this.depthDraw)
    this.rain.shelter(frame,scene,this.terrain,this.depthDraw)
    this.lights.gather(fx,arena,shadowed)
    // The near sun view may have moved during the shadow pass.
    ctx.upload(ctx.frameBuffer,frame.pack())

    this.indoor.update(arena.indoors?.storeys,arena.time,frame.power)
    this.indoor.also(arena.meridian?.floors.open)
    this.lamps.update(frame)
    this.geometry.openStoreys=this.indoor.open
    ctx.mark('geometry')
    this.geometry.renderRooms(frame,scene.rooms)
    this.geometry.render(frame,scene,this.terrain,{opaque:fx.opaque??none,ripples:fx.ripples,soaked:fx.soaked,nuke:fx.nuke},weapon,this.historyMap.texture,this.cutMap.texture)
    this.people.render(frame,this.historyMap.texture)
    this.beasts.render(frame)
    this.particles.geometry?.(frame,fx)
    this.rain.geometry(frame,this.cityLight)
    const g=this.geometry.buffers
    ctx.mark('city light')
    this.cityLight.update(frame)
    ctx.mark('occlusion')
    this.occlusion.render(frame,g)
    ctx.mark('reflections')
    this.reflections.render(frame,g,this.post.history)
    ctx.mark('shade')
    this.shade.render(frame,g,this.shadows,scene.tracks.shaded)
    ctx.mark('lighting')
    this.lightning.update(arena.weather)
    this.lighting.render(frame,g,[this.shade,this.environment,this.cityLight,this.lamps,this.lightning,this.indoor,this.occlusion,this.reflections,this.dust])
    // Blended passes read scene depth, so they draw into the image alone.
    // WebGL refuses a draw that samples an attached depth buffer.
    ctx.mark('ground')
    this.ground.render(frame,g,this.lighting.target,scene.ground,this.shadows)
    ctx.mark('volume')
    this.dust.update(frame)
    this.volume.render(frame,g,this.lighting.target)
    this.glow.render(frame,g,this.lighting.target,this.lamps,[this.environment,this.dust])
    this.fieldLights.render(frame,g,this.lighting.target,[this.environment,this.dust])
    const seen=this.post.seen(frame,g,this.nuke.render(frame,g,this.lighting.target,fx.nuke))
    ctx.mark('particles')
    this.particles.render(frame,this.nuke.behind(g),seen,{alpha:fx.alpha??none,glow:fx.glow??none,source:fx})
    this.lightning.render(g,arena.weather,this.particles,seen)
    this.rain.render(frame,g,[this.environment,this.cityLight,this.lamps])
    ctx.mark('post')
    this.post.render(frame,g,seen.texture,this.rain.texture)
    this.defaults()
    gl.bindVertexArray(null)
  }
}
