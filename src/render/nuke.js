import {farShader,marchShader,steadyShader,behindShader,LEVELS} from './nuke-march.js'
import {lightShader} from './nuke-light.js'
import {packCloud,SLOTS,SPIN,BOIL} from './nuke-shape.js'
import {GroundMap} from './nuke-ground.js'
import {Ash} from './nuke-ash.js'
import {Beam} from './nuke-beam.js'

// The explosion of the nuclear power station. While the station runs nothing of
// this exists: no shader, no image, no work. `fx.nuke` appears with the alarm.
// Its core glows blue then, see nuke-beam.js. The time until the blast is enough
// to compile the shaders and to try each of them once in a corner of an image
// that nobody sees, one step per picture.
//
//   1  distance of the scene at half size
//   2  march through the cloud at half size, see nuke-march.js
//   3  blend with the pictures before
//   4  light, shadows, shock wave, air and cloud over the finished picture of the
//      city, into an image of its own that the next passes go on with
//   5  ash around the player, see nuke-ash.js
//   6  depth of the scene with the cloud in it, so that smoke and fires which
//      burn behind the cloud are hidden by it
const LIGHT=[{rays:8,near:false},{rays:16,near:false},{rays:22,near:true}]
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}

export class Nuke{
  constructor(ctx,renderer){
    this.ctx=ctx
    this.renderer=renderer
    this.ground=new GroundMap(ctx)
    this.data=new Float32Array(SLOTS*4)
    this.earlier=new Float32Array(4)
    this.moved=new Float32Array(4)
    this.last={beat:0,boil:0,climb:0}
    this.programs=new Map()
    this.images=null
    this.tried=-1
    this.level=-1     // the quality whose shaders are all there
    this.fresh=true
  }
  // One step towards the first picture. True once everything is there. A blast
  // without any warning cannot wait for the map.
  ready(quality,hurry){
    const {ctx,programs}=this
    for(const [name,make] of this.recipes(quality)){
      const p=programs.get(name)
      if(!p){
        programs.set(name,make())
        ctx.gl.flush()
        return false
      }
      if(p.shaders&&!p.built(ctx.parallel))return false
    }
    return this.ground.grow(hurry?Infinity:undefined)
  }
  recipes(quality){
    const {ctx}=this
    return [['beam',()=>(this.beam=new Beam(ctx)).program],
      ['far',()=>ctx.screen(farShader(),'cloud distance')],
      ['march'+quality,()=>ctx.screen(marchShader(LEVELS[quality]),'great cloud')],
      ['steady',()=>ctx.screen(steadyShader(),'great cloud steady')],
      ['light'+quality,()=>ctx.screen(lightShader(LIGHT[quality]),'great light')],
      ['behind',()=>ctx.screen(behindShader(),'great cloud depth')],
      ['ash',()=>(this.ash=new Ash(ctx)).program]]
  }
  allocate(width,height){
    const {ctx}=this
    this.images??={
      far:ctx.target({colors:['r32f'],filter:'nearest',label:'cloud distance'}),
      raw:ctx.target({colors:['rgba16f','r32f'],filter:'nearest',label:'great cloud'}),
      past:[0,1].map(()=>ctx.target({colors:['rgba16f'],label:'great cloud before'})),
      out:ctx.target({colors:['rgba16f'],label:'great light'}),
      depth:ctx.target({colors:['r32f'],filter:'nearest',label:'great cloud depth'})
    }
    const {far,raw,past,out,depth}=this.images,w=Math.ceil(width/2),h=Math.ceil(height/2)
    if(!out.resize(width,height))return
    depth.resize(width,height)
    for(const t of [far,raw,...past])t.resize(w,h)
    this.fresh=true
  }
  // Takes the lit picture and returns the one to go on with.
  render(frame,g,lit,nuke){
    this.shown=false
    if(!nuke){
      if(this.images)this.release()
      return lit
    }
    const {quality}=frame
    const ready=this.ready(quality,nuke.on),trial=!nuke.on,beam=this.programs.get('beam')
    if(!nuke.on&&nuke.glow>.01&&(!beam.shaders||beam.built(this.ctx.parallel)))this.shine(g,lit,nuke)
    if(ready)this.level=quality
    // After a change of the graphics level the old shaders go on until the new ones are there.
    if(trial&&!ready||this.level<0)return lit
    this.allocate(lit.width,lit.height)
    if(trial&&this.tried===quality)return lit
    const {ctx}=this,gl=ctx.gl
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.BLEND)
    if(trial){gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,2,2)}
    this.draw(frame,g,lit,nuke)
    if(trial)gl.disable(gl.SCISSOR_TEST)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
    this.tried=this.level
    this.shown=!trial
    return trial?lit:this.images.out
  }
  // The geometry buffers for whatever is blended over the picture afterwards.
  behind(g){
    if(!this.shown)return g
    if(this.scene!==g){this.scene=g;this.covered=Object.create(g,{depth:{value:null,writable:true}})}
    this.covered.depth=this.images.depth.texture
    return this.covered
  }
  shine(g,lit,nuke){
    const gl=this.ctx.gl
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    this.beam.render(g,lit,nuke,this.renderer.environment)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  draw(frame,g,lit,nuke){
    const {ctx,renderer,programs,images,data}=this,{quality}=frame,{environment,shade,cityLight,particles}=renderer
    const noise=particles.noise.texture,volume=ctx.gl.TEXTURE_3D,{cloud,drift}=nuke,{age}=cloud
    const {earlier,moved,last,level}=this,cut=this.fresh||frame.cut||!quality
    packCloud(data,cloud,nuke)
    earlier[3]=(nuke.beat-last.beat)*SPIN
    moved[2]=(cloud.boil-last.boil)*cloud.scale*BOIL
    moved[3]=cloud.climb-last.climb
    ctx.mark('great cloud')
    images.far.bind()
    programs.get('far').use().tex('gDepthMap',g.depth)
    ctx.quad()
    images.raw.bind()
    let p=programs.get('march'+level).use()
    environment.bind(p)
    this.ground.bind(p).tex('noise',noise,volume).tex('farMap',images.far.texture).set('nuke',data)
    ctx.quad()
    const [now,before]=images.past
    now.bind()
    programs.get('steady').use().tex('current',images.raw.texture).tex('currentReach',images.raw.textures[1]).tex('history',before.texture)
      .set('keep',.36-.26*smooth(.6,6,age),cut?1:0).set('nuke',data).set('earlier',earlier).set('moved',moved)
    ctx.quad()
    earlier[0]=cloud.high;earlier[1]=cloud.ring+cloud.tube;earlier[2]=cloud.base
    moved[0]=drift.x;moved[1]=drift.z
    last.beat=nuke.beat;last.boil=cloud.boil;last.climb=cloud.climb
    images.past.reverse()
    this.fresh=false
    ctx.mark('great light')
    images.out.bind()
    p=programs.get('light'+level).use()
    environment.bind(p);cityLight.bind(p);shade.bind(p)
    this.ground.bind(p).tex('noise',noise,volume).tex('farMap',images.far.texture).tex('cloudMap',now.texture).tex('lit',lit.texture)
      .tex('gAlbedoMap',g.albedo).tex('gNormalMap',g.normal).tex('gEmitMap',g.emit).tex('gDepthMap',g.depth).set('nuke',data)
    ctx.quad()
    images.depth.bind()
    programs.get('behind').use().tex('gDepthMap',g.depth).tex('cloudMap',now.texture).tex('reachMap',images.raw.textures[1])
    ctx.quad()
    if(nuke.ash>0||!nuke.on){
      ctx.mark('ash')
      this.ash.render(frame,g,images.out,nuke,environment)
    }
  }
  // The images are large. The shaders stay for the next time.
  release(){
    if(this.images)for(const t of [this.images.far,this.images.raw,...this.images.past,this.images.out,this.images.depth])t.release()
    this.shown=false
    this.scene=this.covered=null
    this.fresh=true
  }
}
