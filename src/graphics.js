import {Renderer} from './render/renderer.js'
import {loadArt,releaseArt} from './render/art.js'
import {SoftwareRenderer} from './game/software.js'
import {roomShapes} from './game/furniture-shapes.js'
import {CardClock,drained} from './game/card.js'
import {renderSize} from './game/viewport.js'
import {mark} from './game/progress.js'
import {clearCloseUps} from './game/close-ups.js'

const options={alpha:false,depth:false,antialias:false,powerPreference:'high-performance'}
const patience=6000        // milliseconds for the browser to give the context back
const quarrel=120000       // three losses within this time end in the simple renderer
const steady=180           // a window being dragged keeps its image until it rests

// The simple renderer draws no baked models, but whoever furnishes a storey
// asks for their sizes. Baking them would stop the game at the first door.
async function furniture(pause){
  roomShapes()
  await pause('model')
}
// Owns the canvas, its WebGL context and whichever renderer is in use. When
// the driver resets, the renderer is built again on the same canvas. When
// WebGL cannot be used, a canvas renderer takes over. The run goes on.
export class Graphics{
  // `replaced(canvas)` after the canvas element had to be exchanged,
  // `interrupted()` when drawing stops, `simple(reason)` when WebGL is given up.
  // `opening()` tells the look and quality of the first frame.
  constructor(canvas,{replaced=()=>{},interrupted=()=>{},simple=()=>{},opening=()=>({look:'day',quality:2}),base='/'}={}){
    this.canvas=canvas
    this.events={replaced,interrupted,simple,opening}
    this.base=base
    this.losses=[]
    this.renderer=this.next=null
    this.practised=null      // the renderer that has drawn everything once
    this.reason=''
    this.largest=4096
    this.gl=this.open()
  }
  get software(){return !this.gl}
  get ready(){return !!this.renderer}
  // The models for people as smooth bodies, or null while there are none.
  get people(){return this.renderer?.people?.library??null}
  // Loading has begun, so there is something to bring back.
  get started(){return !!(this.renderer||this.next||this.losses.length||this.reason)}
  open(){
    const {canvas}=this
    let gl=null
    try{gl=canvas.getContext('webgl2',options)}catch(error){console.warn('WebGL 2 unavailable',error)}
    if(!gl){
      this.reason='This browser has no WebGL 2'
      return null
    }
    if(!gl.getExtension('EXT_color_buffer_float')){
      this.reason='This graphics card has no float images'
      this.exchange()
      return null
    }
    this.listen(gl)
    this.largest=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE))
    this.card=new CardClock(gl)
    return gl
  }
  listen(gl){
    const {canvas}=this
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault()          // asks the browser to restore it
      if(this.gl!==gl)return
      this.lose()
    })
    canvas.addEventListener('webglcontextrestored',()=>{
      if(this.gl!==gl)return
      clearTimeout(this.deadline)
      this.waiting?.()
      this.events.interrupted()
    })
  }
  lose(){
    const now=performance.now()
    this.losses=[...this.losses.filter(t=>now-t<quarrel),now]
    this.renderer=this.next=null
    this.card=new CardClock(this.gl)
    clearTimeout(this.deadline)
    if(this.losses.length>=3)this.abandon('The graphics driver keeps resetting')
    else this.deadline=setTimeout(()=>this.abandon('The graphics driver did not recover'),patience)
    this.events.interrupted()
  }
  // Resolves once a lost context is back, or has been given up.
  async restored(){
    while(this.gl?.isContextLost())await new Promise(done=>{this.waiting=done})
  }
  // A canvas with a WebGL context cannot provide a 2D context.
  exchange(){
    const next=this.canvas.cloneNode(false)
    next.width=next.height=2
    this.canvas.replaceWith(next)
    this.canvas=next
    this.events.replaced(next)
  }
  abandon(reason,error){
    if(!this.gl)return
    if(error)console.warn('Using simple graphics',error)
    clearTimeout(this.deadline)
    const old=this.gl
    this.gl=null
    this.renderer=this.next=null
    clearCloseUps()       // the simple renderer has no baked models
    this.reason=reason
    this.exchange()
    try{
      if(!old.isContextLost())old.getExtension('WEBGL_lose_context')?.loseContext()
    }catch{}  // Driver cleanup is optional once the new surface is live.
    this.waiting?.()
    this.events.interrupted()
  }
  // Loads the pictures and creates the renderer in small pieces. `pause(kind)`
  // gives the page a turn and counts finished work. Afterwards the shaders
  // still compile in the background, while the city is being generated.
  prepare(pause){
    return this.preparing??=this.load(pause).finally(()=>{this.preparing=null})
  }
  // Resolves when there is a renderer that can draw.
  complete(pause){
    return this.completing??=this.finish(pause).finally(()=>{this.completing=null})
  }
  async load(pause){
    if(this.gl?.isContextLost())await this.restored()
    const {gl}=this
    let renderer
    try{renderer=gl&&Renderer.open(gl,this.events.opening().quality)}
    catch(error){return this.refuse(gl,'The graphics driver rejected this renderer',error)}
    mark('passes')
    const [images]=await Promise.all([loadArt({base:this.base,upright:!gl,done:()=>pause('picture')}),renderer?renderer.model(pause):furniture(pause)])
    if(this.gl!==gl||gl?.isContextLost())return
    mark('pictures')
    if(!gl){
      renderer=new SoftwareRenderer(this.canvas,images)
      if(!renderer.ctx)throw Error('No canvas is available for drawing')
      this.renderer=renderer
      return
    }
    try{
      await renderer.furnish(images,pause)
      releaseArt(images)
      this.next=renderer
      mark('textures')
    }catch(error){this.refuse(gl,'The graphics driver rejected a picture',error)}
  }
  // A context that is lost on the way starts over. A driver that refuses
  // gets the simple renderer.
  async finish(pause){
    for(let attempt=0;!this.renderer;attempt++){
      if(attempt>6)throw Error('No renderer could be started')
      if(!this.next)await this.prepare(pause)
      const {next,gl}=this
      if(!next)continue
      this.next=null
      try{
        const opening=this.events.opening()
        for(const _ of next.shadersFor(opening.quality));
        await next.ctx.compiled(pause)
        mark('programs')
        for(const step of next.settle(opening)){await drained(gl);mark(step)}
        mark('renderer')
        if(gl===this.gl&&!gl.isContextLost())this.renderer=next
      }catch(error){this.refuse(gl,'The graphics driver rejected a shader',error)}
    }
  }
  // Everything that the look and quality of the moment need.
  async provide(pause){
    await this.complete(pause)
    if(!this.gl)return
    for(const _ of this.renderer.shadersFor(this.events.opening().quality));
    await this.renderer.ctx.compiled(pause)
  }
  // Shaders of the other qualities, one after the other for as long as nobody
  // plays. A quality that is needed earlier compiles its own at once.
  async spare(idle){
    const {renderer}=this
    if(this.sparing||!renderer?.shadersFor)return
    this.sparing=true
    try{
      for(const quality of [1,2])for(const _ of renderer.shadersFor(quality)){
        await renderer.ctx.compiled(()=>new Promise(done=>setTimeout(done,6)))
        if(renderer!==this.renderer||!idle())return
      }
    }catch(error){console.warn('A shader for another quality failed',error)}
    finally{this.sparing=false}
  }
  // Errors after a lost context say nothing about the driver.
  refuse(gl,reason,error){
    if(gl===this.gl&&!gl.isContextLost())this.abandon(reason,error)
  }
  // Every new size reallocates all render targets.
  resize(choice,now=performance.now()){
    const window=innerWidth+'x'+innerHeight+'@'+devicePixelRatio
    if(window!==this.window){
      this.movedAt=this.window?now:0
      this.window=window
    }
    if(this.movedAt&&now-this.movedAt<steady)return false
    const {width,height}=renderSize(innerWidth,innerHeight,devicePixelRatio,
      {...choice,compatible:this.software,maxDimension:this.largest})
    return this.setSize(width,height)
  }
  setSize(width,height){
    const {canvas}=this
    if(canvas.width===width&&canvas.height===height)return false
    // Shrink before growing, to avoid an intermediate full-width portrait
    // buffer when the window changes its orientation.
    if(width<canvas.width)canvas.width=width
    if(height!==canvas.height)canvas.height=height
    if(width>canvas.width)canvas.width=width
    return true
  }
  // Returns false when nothing could be drawn. The caller holds the run and
  // builds again.
  draw(arena,view,effects,weapon){
    if(!this.renderer)return false
    try{
      this.renderer.render(arena,view,effects,weapon)
      if(this.gl)this.card.submitted()
      return true
    }catch(error){
      if(!this.gl)throw error
      this.refuse(this.gl,'The graphics driver stopped working',error)
      return false
    }
  }
  releaseRun(){this.renderer?.releaseRun?.()}
}
