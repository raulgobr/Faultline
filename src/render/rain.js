import {vec} from '../game/common.js'
import {fallSpeed} from '../game/weather.js'
import {RainCover} from './rain-cover.js'
import {Litter} from './rain-litter.js'
import {Spray} from './rain-spray.js'
import {DROPS,LATTICES,SPLASHES,dropFragment,dropVertex,splashFragment,splashVertex,veilFragment} from './rain-shaders.js'

// Rain between the camera and the city: drops, the places where they burst, and
// the veil of all that falls further away. See rain-shaders.js for how it looks
// and rain-cover.js for what stays dry. While nothing falls this pass does
// nothing at all and the finished picture reads one black texel instead.
const SHARE=[.4,.75,1]        // of the drops at low, medium and high quality
const BLUR=.05                // seconds that smooth the speed of the camera
const BULLET=.3               // exposure in slow motion: streaks become beads
const NEARBY=LATTICES[0][1]**2 // splashes that low quality draws: those at the feet

const way=vec()
const fill=(list,x,y,z=0,w=0)=>{list[0]=x;list[1]=y;if(list.length>2)list[2]=z;if(list.length>3)list[3]=w}

export class Rain{
  constructor(ctx){
    this.ctx=ctx
    this.layer=ctx.target({colors:['rgba16f'],filter:'nearest',label:'rain'})
    this.cover=new RainCover(ctx)
    this.veil=ctx.screen(veilFragment,'rain veil')
    this.drops=ctx.program(dropVertex,dropFragment,'rain drops')
    this.splashes=ctx.program(splashVertex,splashFragment,'rain splashes')
    this.spray=new Spray(ctx)
    this.litter=new Litter(ctx)
    this.eyeWay=vec()
    this.rainfall=new Float32Array(4)
    this.fallen=new Float32Array(3)
    this.rainWay=new Float32Array(3)
    this.foot=new Float32Array(2)
    this.camera=new Float32Array(3)
    this.on=false
    this.tried=false
  }
  // The layer over the picture, or null in dry weather.
  get texture(){return this.on?this.layer.texture:null}
  resize(width,height,quality){
    this.width=width;this.height=height;this.quality=quality
  }
  release(){
    this.cover.release()
    this.eyeWay.set(0,0,0)
    this.on=false
  }
  // What keeps the rain off, drawn together with the shadows.
  shelter(frame,scene,terrain,draw){
    const weather=frame.arena.weather
    this.follow(frame)
    this.on=weather?.rain>0
    if(!this.on)return this.rainfall.fill(0)
    this.measure(frame,weather)
    this.cover.resize(this.quality)
    this.cover.update(frame,scene,terrain,weather,draw)
  }
  // Loose things in the wind, into the geometry buffers that are bound now.
  geometry(frame,map){this.litter.render(frame.arena.weather,map,this.now??0)}
  // Rings, film and trickles on the surfaces, see rain-wet.js.
  wet(p){
    const {cover,rainfall}=this
    p.set('rainfall',rainfall)
    if(rainfall[0]>0)cover.bind(p);else p.tex('coverMap',this.ctx.black)
  }
  follow(frame){
    const {eyeWay}=this
    if(frame.cut)return eyeWay.set(0,0,0)
    if(!(frame.dt>0))return eyeWay
    way.subVectors(frame.eye,frame.lastEye).multiplyScalar(1/frame.dt)
    return eyeWay.lerp(way,1-Math.exp(-frame.dt/BLUR))
  }
  // `light` are the modules whose light the drops show.
  render(frame,g,light){
    if(!this.on)return this.tried||this.rehearse(g,light)
    this.ctx.mark('rain')
    this.layer.resize(this.width,this.height)
    this.land(frame)
    this.spray.gather(frame)
    this.air=frame.arena.weather.air
    this.paint(g,light,this.rainfall[0],this.quality)
  }
  // Drivers finish a shader when it draws for the first time. That happens in
  // the first picture of the city, not when the rain sets in.
  rehearse(g,light){
    this.tried=true
    this.layer.resize(1,1)
    this.cover.resize(this.quality)
    this.paint(g,light,0,this.quality)
  }
  measure(frame,weather){
    const {air,drifted,rain,gust,storm,flash}=weather,alpha=frame.viewState?.alpha
    const late=alpha==null||frame.viewState.resetMotion?0:(alpha-1)/60,speed=fallSpeed(rain),blur=frame.slow?BULLET:1
    this.now=frame.time+late
    fill(this.rainfall,rain,gust,storm,flash)
    fill(this.fallen,drifted.x+air.x*late,-weather.fallen-speed*late,drifted.z+air.z*late)
    fill(this.rainWay,air.x*blur,-speed*blur,air.z*blur)
    fill(this.camera,this.eyeWay.x*blur,this.eyeWay.y*blur,this.eyeWay.z*blur)
  }
  // The street under the camera, along the fall that the cover was drawn with.
  land(frame){
    const down=this.cover.way,run=frame.eye.y/-down.y
    fill(this.foot,frame.eye.x+down.x*run,frame.eye.z+down.z*run)
  }
  paint(g,light,rain,quality){
    const {ctx}=this,gl=ctx.gl,share=SHARE[quality]
    this.layer.bind()
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    if(quality>0||!rain){this.bind(this.veil.use(),g,light);ctx.quad()}
    gl.bindVertexArray(ctx.empty)
    this.bind(this.splashes.use(),g,light).set('foot',this.foot).set('now',this.now??0)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,!rain?1:quality?SPLASHES:NEARBY)
    const {program,count}=this.spray
    if(count||!rain)this.spray.draw(this.bind(program.use(),g,light),this.now??0,this.air,rain?count:0)
    this.bind(this.drops.use(),g,light).set('rainWay',this.rainWay).set('eyeWay',this.camera)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,rain?Math.ceil(DROPS*share):1)
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  bind(p,g,light){
    for(const part of light)part.bind(p)
    this.cover.bind(p)
    return p.tex('gDepthMap',g.depth).set('rainfall',this.rainfall).set('fallen',this.fallen)
  }
}
