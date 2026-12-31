import {screenVertex} from './gl.js'
import {gridShape,flatTexture,framebuffer,LayeredTexture} from './dust-grid.js'
import * as shaders from './dust-shaders.js'
import {DustSolids} from './dust-solids.js'
import {detailNoise,noiseProgram,NOISE_SPAN} from './dust-noise.js'
import {CLEARED} from './visor.js'

// Smoke solver on the graphics card for the dust of falling buildings. The
// grid sleeps, at no cost, until something raises dust. It then sits around
// the event, leans towards the player and scrolls in whole cells.
export const MAX_STEP=1/30,MAX_STEPS=4
const SOURCES=160,QUADS=3072,FLOATS=16
const SETTLE=.32,WEIGHT=14,LIFT=7.5,SWIRL=.75
const WIND=[1.7,-.9]
const DRIVEN=.62              // share of a storm that moves a thick cloud
// Dust is opaque while young and turns old within YOUTH seconds, sooner once
// the collapse is over (HURRY). Then the shares it loses per second when young
// and when old, and how much faster thick old dust clears. A street that was
// buried is back in view to 25 m after 15 s, 65 m after 25 s, 150 m after 40 s.
const YOUTH=11,HURRY=3.2,FADING=[.012,.004,2.2]
// Once nothing new was raised for LULL seconds the rest goes too. After REST
// seconds the simulation sleeps.
const LULL=38,REST=80
const PHASE=1.6 // seconds before detail noise is laid out afresh, or shear smears it
const LEAN=.34,LEAN_MAX=46 // how far the grid moves towards the player

// What the cloud does to the light around it. Cheap: one texture. The vision
// mask sees the city as if most of the cloud were not there. Needs frameBlock.
export const dustShadeGLSL=`
uniform sampler3D dustVolume;
uniform vec4 dustCorner; // world corner of the grid, 1 while there is dust
uniform vec3 dustSpan;   // size of the grid in metres
// The lowest cells repeat what is just above them, so the cloud stands on
// the street instead of hovering over it.
vec3 dustPlace(vec3 p){p.y=max(p.y,2.4);return ((p-dustCorner.xyz)/dustSpan).xzy;}
// Shares of sunlight and of skylight that reach a point through the cloud.
vec2 dustShade(vec3 p){
  if(dustCorner.w<.5)return vec2(1.);
  vec2 s=textureLod(dustVolume,dustPlace(p),0.).ba;
  return mix(vec2(s.x*s.x*s.x*s.x,s.y),vec2(1.),${CLEARED}*visor);
}
// Share of light that crosses the cloud between two points, for flames,
// sparks and glass inside it. Eight steps, so call it per vertex.
float throughDust(vec3 from,vec3 to){
  if(dustCorner.w<.5)return 1.;
  float sum=0.;
  for(int i=0;i<8;i++){
    float r=textureLod(dustVolume,dustPlace(mix(from,to,(float(i)+.5)/8.)),0.).r;
    sum+=min(r*r*${shaders.DENSITY_RANGE.toFixed(1)},.6);
  }
  return exp(-sum*distance(from,to)*(1.-${CLEARED}*visor)/8.);
}
`
export const dustGLSL=dustShadeGLSL+`
uniform sampler3D dustFlowA,dustFlowB,dustNoise,dustNear;
uniform vec2 dustMix;    // weights of the two layouts of the detail noise
// Lumps carried by the flow: 0 in a crease, 1 on the crown of a lump.
// fine, 0 to 1, adds smaller ones for dust close to the eye. bend is a
// small offset for the density lookup that hides the cells of the grid.
float dustLumps(vec3 p,vec3 place,float blur,float fine,out vec3 bend){
  vec3 qa=(p-textureLod(dustFlowA,place,0.).xyz)/${NOISE_SPAN}.,qb=(p-textureLod(dustFlowB,place,0.).xyz)/${NOISE_SPAN}.+.37;
  vec4 lumps=textureLod(dustNoise,qa,blur)*dustMix.x+textureLod(dustNoise,qb,blur)*dustMix.y;
  bend=(lumps.yxz-.53)*vec3(6.5,5.,5.)/dustSpan.xzy;
  float n=dot(lumps,vec4(.44,.29,.18,.09));
  if(fine>.01){
    lumps=textureLod(dustNoise,qa*3.7,0.)*dustMix.x+textureLod(dustNoise,qb*3.7,0.)*dustMix.y;
    n+=(dot(lumps,vec4(.4,.3,.18,.12))-.53)*.42*fine;
  }
  return clamp(.5+(n-.53)*2.1/length(dustMix),0.,1.);
}
// Cuts creases into the edge of the simulated cloud. The edge is measured
// against the densest dust nearby, so a fresh cloud gets firm lumps. Thin
// dust hangs in veils instead. Arguments are stored values: root of density.
float dustCarve(float r,float near,float lumps){
  float raw=r*r*${shaders.DENSITY_RANGE.toFixed(1)},core=near*near*${shaders.DENSITY_RANGE.toFixed(1)};
  float body=min(r/(near*.9+.012),1.);
  float kept=smoothstep(0.,1.,(body-(1.-lumps)*.9)/.2);
  return mix(raw*(.12+2.5*lumps*lumps),kept*max(raw,min(core*.55,1.)),smoothstep(.04,.4,core));
}
// Extinction per metre and share of soot at a point.
vec2 dustAt(vec3 p){
  if(dustCorner.w<.5)return vec2(0.);
  vec3 q=dustPlace(p);
  float near=textureLod(dustNear,q,0.).r;
  if(near<.012)return vec2(0.);
  vec3 bend;
  float lumps=dustLumps(p,q,0.,0.,bend);
  vec2 c=textureLod(dustVolume,q+bend,0.).rg;
  return vec2(dustCarve(c.x,near,lumps),c.y);
}
`

// Chebyshev weights: plain iterations move pressure one cell each, these
// reach much farther. Large and small weights alternate to keep rounding small.
// `high` must cover the whole spectrum, which ends at 2, or the pressure that
// is carried over from step to step grows without bound.
export function relaxation(count,low=.4/count,high=2){
  let order=[1]
  while(order.length<count)order=order.flatMap(v=>[v,order.length*2+1-v])
  return order.filter(k=>k<=count).map(k=>1/((high+low)/2+(high-low)/2*Math.cos(Math.PI*(2*k-1)/(2*count))))
}

// Chipped plaster alone does not start the simulation or keep it running.
const amountOf=e=>.857*(e.density||0)*(e.size?e.size[0]*e.size[1]*e.size[2]:e.radius**3)
const worthwhile=e=>amountOf(e)>25

const SHADERS=['mask','curl','carry','force','divergence','pressure','project','scroll','flow','bake','near','source']

export class Dust{
  constructor(ctx){
    this.ctx=ctx
    this.quality=0
    this.awake=false
    this.pending=[]
    this.clock=0
    this.corner=[0,0]
    this.data=new Float32Array(QUADS*FLOATS)
    const gl=ctx.gl
    this.blank=new LayeredTexture(gl,gl.RGBA8,1,1,1)
    this.noiseProgram=noiseProgram(ctx,this.blank.batch)
    this.sets=[]
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.blank.targets[0].fbo)
    gl.clearBufferfv(gl.COLOR,0,[0,0,1,1])
  }
  // e: {p, radius, velocity:[x,y,z], density, heat, dark, size, push, force}
  //   p, radius  world position and reach in metres. size [x,y,z] replaces radius
  //   density    extinction per metre added at the centre by this call
  //   heat       1 is a fireball, .1 a warm building, 0 cold dust
  //   dark       share of soot
  //   push       air blown out, in cubic metres per second
  //   force      how firmly the air takes on the velocity, 0 to 1
  emit(e){if(this.pending.length<4096)this.pending.push(e)}

  allocate(quality){
    this.release()
    this.quality=quality
    const s=this.shape=gridShape(quality)
    if(!s)return
    const {ctx}=this,gl=ctx.gl
    const field=()=>flatTexture(gl,gl.RGBA16F,s.width,s.height,gl.LINEAR)
    const packed=format=>flatTexture(gl,format,s.packedWidth,s.packedHeight)
    this.velocity=[field(),field(),field()]
    this.density=[field(),field(),field()]
    this.curl=field()
    this.pressure=[packed(gl.RGBA32F),packed(gl.RGBA32F)]
    this.divergence=packed(gl.RGBA16F)
    this.mask=packed(gl.RGBA8UI)
    this.roofs=flatTexture(gl,gl.R32F,s.nx,s.nz)
    const volume=(...size)=>new LayeredTexture(gl,...size)
    this.volume=[volume(gl.RGBA8,s.nx,s.nz,s.ny),volume(gl.RGBA8,s.nx,s.nz,s.ny)]
    this.near=volume(gl.R8,s.nx/4,s.nz/4,s.ny/4)
    this.flow=[0,1].map(()=>[0,1].map(()=>volume(gl.RGBA16F,s.nx/2,s.nz/2,s.ny/2)))
    this.noise??=detailNoise(ctx,this.noiseProgram)
    this.weights=relaxation(s.iterations)
    this.solids=new DustSolids(s)
    this.frames=new Map()
    for(const _ of this.shadersFor(quality));
    this.programs=this.sets[quality]
    this.buffers()
    this.clear()
  }
  // The shaders contain the numbers of the grid, so each quality has its own
  // set. It is made once and kept. One shader per step.
  *shadersFor(quality){
    const s=gridShape(quality)
    if(!s)return
    const {batch}=this.blank,set=this.sets[quality]??={}
    const special={near:()=>[screenVertex,shaders.nearShader(batch)],source:()=>[shaders.sourceVertex(s),shaders.sourceShader(s)]}
    for(const name of SHADERS){
      if(set[name])continue
      const [vertex,fragment]=special[name]?.()??[screenVertex,shaders[name+'Shader'](s,batch)]
      set[name]=this.ctx.program(vertex,fragment,'dust '+name)
      yield
    }
  }
  buffers(){
    if(this.vao)return
    const gl=this.ctx.gl
    this.vao=gl.createVertexArray()
    this.buffer=gl.createBuffer()
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER,this.data.byteLength,gl.DYNAMIC_DRAW)
    for(let i=0;i<4;i++){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,FLOATS*4,i*16)
      gl.vertexAttribDivisor(i,1)
    }
    gl.bindVertexArray(null)
  }
  frame(...textures){
    let fbo
    for(const [key,value] of this.frames)if(key.length===textures.length&&key.every((t,i)=>t===textures[i]))fbo=value
    if(!fbo)this.frames.set(textures,fbo=framebuffer(this.ctx.gl,...textures))
    return fbo
  }
  into(width,height,...textures){
    const gl=this.ctx.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame(...textures))
    gl.viewport(0,0,width,height)
  }
  // Forget all dust. Costs nothing until the next emission.
  clear(){
    this.awake=false
    this.pending.length=0
    this.quiet=0
    this.pull=null
    // On low quality the grid may never have been allocated.
    if(this.solids)this.solids.arena=null
  }
  // Called once per frame. The feed in src/game/dust-feed.js keeps its own
  // clock on the simulation's ticks, so pauses and slow motion just work.
  update(frame){
    const feed=frame.arena?.dust,quality=frame.quality,weather=frame.arena?.weather
    this.wind=weather?.storm>0?[0,1].map(i=>WIND[i]+(weather.wind[i?'z':'x']*DRIVEN-WIND[i])*weather.storm):WIND
    // A cloud in the air keeps its grid until it has settled.
    if(quality!==this.quality&&!(this.awake&&quality&&this.quality))this.allocate(quality)
    if(!quality||!feed)return
    if(feed!==this.feed){this.clear();this.feed=feed;this.clock=feed.clock}
    if(!this.awake){
      // Nothing to move. Skip straight to the first real source, if any.
      const first=feed.queue.find(worthwhile)
      this.clock=first?Math.min(first.at,feed.clock)-1e-4:feed.clock
      feed.take(this.clock)
      if(!first)return
      // After a time without a grid the old sources come at once. Catching up
      // step by step would freeze the picture.
      this.clock=Math.max(this.clock,feed.clock-MAX_STEPS*MAX_STEP)
    }
    const ahead=feed.clock-this.clock
    if(ahead<1e-5)return
    this.view=frame
    this.ctx.mark('dust')
    this.begin()
    const steps=Math.ceil(ahead/MAX_STEP-1e-6),h=ahead/steps
    for(let i=0;i<steps;i++){
      this.clock+=h
      for(const e of feed.take(this.clock+1e-6))this.emit(e)
      this.advance(h)
    }
    this.bake()
    this.end()
  }
  // Direct use without a feed.
  step(dt){
    if(!this.quality||!(dt>0)||!this.awake&&!this.pending.length)return
    this.begin()
    this.advance(dt)
    this.bake()
    this.end()
  }
  begin(){
    const gl=this.ctx.gl
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.BLEND)
  }
  end(){
    const gl=this.ctx.gl
    gl.bindVertexArray(null)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
  }
  wake(){
    const gl=this.ctx.gl,s=this.shape
    this.awake=true
    this.quiet=this.time=0
    this.corner=this.place()
    gl.clearColor(0,0,0,0)
    this.into(s.width,s.height,this.velocity[0],this.density[0])
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.into(s.packedWidth,s.packedHeight,this.pressure[0])
    gl.clear(gl.COLOR_BUFFER_BIT)
    for(const v of [...this.volume,...this.flow.flat()])for(const {fbo} of v.targets){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      gl.viewport(0,0,v.width,v.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    this.bakedAt=this.corner
    this.phase=[0,PHASE/2]
    this.solids.version=''
  }
  // Corner of the grid that best covers recent sources and the player.
  place(){
    const s=this.shape,a=this.pull,eye=this.view?.eye
    const lean=(target,at)=>target+Math.max(-LEAN_MAX,Math.min(LEAN_MAX,((at??target)-target)*LEAN))
    const snap=(v,span)=>Math.round((v-span/2)/(4*s.cell))*4*s.cell
    return [snap(lean(a?.x??0,eye?.x),s.span[0]),snap(lean(a?.z??0,eye?.z),s.span[2])]
  }
  // Centre of attention: sources weighted by amount, forgotten in seconds.
  track(sources,dt){
    const a=this.pull??={x:0,z:0,w:0,rate:0,peak:0}
    a.w*=Math.exp(-dt*.16)
    a.rate*=Math.exp(-dt*1.1)
    a.peak*=Math.exp(-dt*.05)
    for(const e of sources){
      const w=amountOf(e)
      if(!(w>0))continue
      a.w+=w
      a.rate+=w
      a.x+=(e.p.x-a.x)*w/a.w
      a.z+=(e.p.z-a.z)*w/a.w
      if(worthwhile(e))this.quiet=0
    }
    a.peak=Math.max(a.peak,a.rate)
  }
  // 0 while a building comes down, 1 when only bits and pieces still fall.
  calm(){
    const {rate,peak}=this.pull
    return Math.min(1,Math.max(0,1.35-3.5*rate/(peak||1)))
  }
  follow(){
    const s=this.shape,want=this.place(),by=[0,1].map(i=>Math.round((want[i]-this.corner[i])/s.cell))
    if(Math.max(Math.abs(by[0]),Math.abs(by[1]))<12)return [0,0]
    const p=this.programs.scroll.use()
    this.into(s.width,s.height,this.velocity[1],this.density[1])
    p.tex('velocity',this.velocity[0]).tex('density',this.density[0]).set('by',by)
    this.ctx.quad()
    this.swap(this.velocity,0,1)
    this.swap(this.density,0,1)
    // Pressure settles again within a few steps.
    const gl=this.ctx.gl
    this.into(s.packedWidth,s.packedHeight,this.pressure[0])
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.corner=[this.corner[0]+by[0]*s.cell,this.corner[1]+by[1]*s.cell]
    return by
  }
  swap(list,i,j){[list[i],list[j]]=[list[j],list[i]]}

  advance(dt){
    const sources=this.pending.splice(0),s=this.shape
    this.track(sources,dt)
    if(!this.awake){
      if(!sources.length)return
      this.wake()
    }
    this.quiet+=dt
    this.time+=dt
    if(this.quiet>REST){this.clear();return}
    const by=this.follow(),{programs:p,velocity:v,density:d}=this,ctx=this.ctx
    this.obstacles()
    this.into(s.width,s.height,this.curl)
    p.curl.use().tex('velocity',v[0])
    ctx.quad()
    this.into(s.width,s.height,v[1],d[1])
    p.carry.use().tex('velocity',v[0]).tex('density',d[0]).tex('roofs',this.roofs).set('dt',dt).set('fall',SETTLE)
    ctx.quad()
    const age=Math.max(0,(this.quiet-LULL)/(REST-LULL))
    this.into(s.width,s.height,v[2],d[2])
    p.force.use().tex('velocity',v[0]).tex('density',d[0]).tex('carriedVelocity',v[1]).tex('carriedDensity',d[1])
      .tex('curl',this.curl).tex('roofs',this.roofs).set('dt',dt).set('fall',SETTLE).set('weight',WEIGHT).set('lift',LIFT)
      .set('swirl',SWIRL).set('fading',[(1+(HURRY-1)*this.calm())/YOUTH,...FADING]).set('age',age).set('wind',this.wind??WIND)
    ctx.quad()
    this.inject(sources)
    this.solve()
    this.into(s.width,s.height,v[0])
    p.project.use().tex('velocity',v[2]).tex('pressure',this.pressure[0]).tex('mask',this.mask)
    ctx.quad()
    this.swap(d,0,2)
    this.drift(dt,by)
  }
  obstacles(){
    const {arena}=this.view??{},s=this.shape,gl=this.ctx.gl
    const changed=arena?this.solids.update(arena,this.corner):this.solids.version!=='none'
    if(!changed)return
    if(!arena)this.solids.version='none'
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.roofs)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,s.nx,s.nz,gl.RED,gl.FLOAT,this.solids.heights)
    this.into(s.packedWidth,s.packedHeight,this.mask)
    this.programs.mask.use().tex('roofs',this.roofs)
    this.ctx.quad()
  }
  // One instance per source and grid layer. Returns the number written.
  pack(sources){
    const s=this.shape,out=this.data
    let n=0
    for(const e of sources.slice(-SOURCES)){
      const size=(e.size??[e.radius,e.radius,e.radius]).map(r=>Math.max(1.05,r/s.cell))
      const c=[(e.p.x-this.corner[0])/s.cell,e.p.y/s.cell,(e.p.z-this.corner[1])/s.cell]
      if(c[0]+size[0]<1||c[2]+size[2]<1||c[0]-size[0]>s.nx-1||c[2]-size[2]>s.nz-1)continue
      const volume=.957*size[0]*size[1]*size[2]*s.cell**3,dark=e.dark??0,density=e.density??0
      const [x,y,z]=e.velocity??[0,0,0],seed=(e.p.x*7.3+e.p.z*3.1+this.time*13)%97
      const last=Math.min(s.ny-1,Math.floor(c[1]+size[1]))
      for(let layer=Math.max(0,Math.floor(c[1]-size[1]));layer<=last&&n<QUADS;layer++){
        out.set([c[0],c[1],c[2],layer, ...size,seed, x,y,z,e.force??(e.velocity?.6:0),
          density*(1-dark),density*dark,e.heat??0,(e.push??0)/volume],n++*FLOATS)
      }
    }
    return n
  }
  inject(sources){
    const count=sources.length?this.pack(sources):0
    if(!count)return
    const gl=this.ctx.gl,s=this.shape
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER,0,this.data,0,count*FLOATS)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    const p=this.programs.source.use().set('time',this.time).set('moving',0)
    gl.blendFunc(gl.ONE,gl.ONE)
    // The second target adds to the fresh dust in velocity.w.
    this.into(s.width,s.height,this.density[2],this.velocity[2])
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
    p.set('moving',1)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    gl.colorMask(true,true,true,false)
    this.into(s.width,s.height,this.velocity[2])
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
    gl.colorMask(true,true,true,true)
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
  }
  solve(){
    const s=this.shape,{programs:p,pressure}=this,ctx=this.ctx,gl=ctx.gl
    this.into(s.packedWidth,s.packedHeight,this.divergence)
    p.divergence.use().tex('velocity',this.velocity[2]).tex('density',this.density[2]).tex('mask',this.mask)
    ctx.quad()
    p.pressure.use().tex('divergence',this.divergence).tex('mask',this.mask)
    for(const omega of this.weights){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame(pressure[1]))
      p.pressure.tex('pressure',pressure[0]).set('omega',omega)
      ctx.quad()
      this.swap(pressure,0,1)
    }
  }
  drift(dt,by){
    const p=this.programs.flow.use()
    p.tex('velocity',this.velocity[0]).set('dt',dt).set('by',by)
    for(let i=0;i<2;i++){
      this.phase[i]+=dt
      const fresh=this.phase[i]>=PHASE
      if(fresh)this.phase[i]-=PHASE
      const flow=this.flow[i]
      p.tex('flow',flow[0].texture,this.ctx.gl.TEXTURE_3D).set('keep',fresh?0:1)
      flow[1].fill(this.ctx,p)
      this.swap(flow,0,1)
    }
  }
  bake(){
    if(!this.awake)return
    const {gl}=this.ctx,s=this.shape,sun=this.view?.sun??{x:0,y:1,z:0},volume=this.volume
    const p=this.programs.bake.use()
    p.tex('density',this.density[0]).tex('before',volume[0].texture,gl.TEXTURE_3D).set('sunStep',sun.x,sun.y,sun.z)
      .set('by',[(this.corner[0]-this.bakedAt[0])/s.cell,(this.corner[1]-this.bakedAt[1])/s.cell])
    volume[1].fill(this.ctx,p)
    this.swap(volume,0,1)
    this.bakedAt=this.corner
    this.programs.near.use().tex('volume',volume[0].texture,gl.TEXTURE_3D).set('blocks',[s.nx/4,s.nz/4,s.ny/4])
    this.near.fill(this.ctx,this.programs.near)
  }
  bind(program){
    const t=this.ctx.gl.TEXTURE_3D,on=this.awake&&this.quality>0,blank=this.blank.texture
    program.tex('dustVolume',on?this.volume[0].texture:blank,t).tex('dustNear',on?this.near.texture:blank,t)
      .tex('dustNoise',on?this.noise.texture:blank,t)
      .tex('dustFlowA',on?this.flow[0][0].texture:blank,t).tex('dustFlowB',on?this.flow[1][0].texture:blank,t)
    program.set('dustCorner',this.corner[0],0,this.corner[1],on?1:0).set('dustSpan',on?this.shape.span:[1,1,1])
    const [a,b]=on?this.phase.map(t=>1-Math.abs(2*t/PHASE-1)):[1,0]
    program.set('dustMix',a/(a+b||1),b/(a+b||1))
    return program
  }
  release(){
    const gl=this.ctx.gl
    if(this.frames)for(const fbo of this.frames.values())gl.deleteFramebuffer(fbo)
    for(const list of [this.velocity,this.density,this.pressure,[this.curl,this.divergence,this.mask,this.roofs]])
      for(const t of list??[])if(t)gl.deleteTexture(t)
    for(const v of [...this.volume??[],...this.flow?.flat()??[],this.near])v?.release()
    this.velocity=this.density=this.pressure=this.volume=this.flow=this.near=this.frames=this.programs=null
    this.curl=this.divergence=this.mask=this.roofs=null
    this.awake=false
  }
}
