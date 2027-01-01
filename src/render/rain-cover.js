import {Matrix4} from 'three'
import {vec} from '../game/common.js'
import {fallSpeed} from '../game/weather.js'
import {WATER} from '../game/world.js'
import {BIOME,biomeAt,heightAt,normalAt} from '../game/terrain.js'

// What keeps the rain off. The city around the player is drawn once more, seen
// from high above, a few times a second and only while it rains. A drop
// that lies behind this picture is under a roof, in a room, in a tunnel or below
// a bridge, and the first thing behind each point is where the drops burst.
const HALF=48                 // metres to each side of the player
const UPSTREAM=330,DOWNSTREAM=70
const SIZE=[384,768,1024]     // low, medium, high
const EVERY=[.5,.3,.22]       // seconds
const STRAY=5                 // metres
// Seconds between two views at least, however much falls or however fast one flies.
const PAUSE=.08
// Between houses the air swirls. A tower keeps the street behind it dry for a
// few metres and not for as far as the slant of the drops would have it.
const SLANT=.1

export const coverGLSL=`
uniform sampler2D coverMap;
uniform mat4 coverVP;
uniform vec4 coverWay;        // way of the drops, metres between the two planes
uniform vec4 coverGround;     // the ground as a plane over x and z, metres from it down to water
// Metres that p lies behind the first thing in the way of the drops there.
float underCover(vec3 p){
  vec3 c=(coverVP*vec4(p,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(c-.5),vec3(.499))))return -1.;
  return (c.z-texelFetch(coverMap,ivec2(c.xy*vec2(textureSize(coverMap,0))),0).r)*coverWay.w;
}
// The place where the drops end that would fall on this point of the street.
// Without ground below they reach the water, in the hills the slope itself, which is
// not in the map. a tells whether there was a map.
vec4 landing(vec2 street){
  vec3 p=vec3(street.x,dot(coverGround.xyz,vec3(street,1.)),street.y),c=(coverVP*vec4(p,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(c.xy-.5),vec2(.499))))return vec4(p,0.);
  float d=texelFetch(coverMap,ivec2(c.xy*vec2(textureSize(coverMap,0))),0).r;
  float way=d>=1.?coverGround.w/-coverWay.y:(d-c.z)*coverWay.w;
  return vec4(p+coverWay.xyz*way,1.);
}
`

const side=vec(),up=vec(),north=vec(0,0,-1),slope=vec()

export class RainCover{
  constructor(ctx){
    this.ctx=ctx
    this.map=ctx.target({colors:[],depth:'depth24',label:'rain cover'})
    this.matrix=new Matrix4()
    this.way=vec(0,-1,0)
    this.packed=new Float32Array(4)
    this.ground=new Float32Array([0,0,0,-WATER])
    this.at=vec(Infinity,0,0)
    this.last=-Infinity
  }
  resize(quality){
    if(this.quality===quality)return
    this.quality=quality
    this.map.resize(SIZE[quality],SIZE[quality])
    this.last=-Infinity
  }
  release(){this.last=-Infinity}
  isFresh({eye,time,arena}){
    const age=time-this.last
    if(age<0||age>=EVERY[this.quality])return false
    return age<PAUSE||this.revision===arena.revision&&this.at.distanceToSquared(eye)<STRAY*STRAY
  }
  // `draw(batch,matrix)` renders depth only.
  update(frame,scene,terrain,weather,draw){
    if(this.isFresh(frame))return
    const {eye}=frame
    this.last=frame.time
    this.revision=frame.arena.revision
    this.at.copy(eye)
    this.aim(eye,weather)
    const gl=this.ctx.gl,{matrix}=this
    this.map.bind()
    gl.clear(gl.DEPTH_BUFFER_BIT)
    // The street first: it hides nothing, but it stops the drops.
    draw(scene.terrain,matrix,true)
    if(terrain.active)draw(terrain.surface,matrix)
    draw(scene.shadowCity,matrix,true)
    draw(scene.shadowObjects,matrix,true)
    draw(scene.mounted,matrix,true)
    // Tunnels and the shores further out are kept apart from the city.
    for(const {batch,center,radius} of scene.far)if(Math.hypot(center.x-eye.x,center.z-eye.z)<radius+HALF)draw(batch,matrix,true)
    for(const sector of scene.sectors?.close??[])draw(sector.batch,matrix,true)
  }
  aim(eye,{air,rain}){
    const {way,matrix,map}=this
    way.set(air.x*SLANT,-fallSpeed(rain),air.z*SLANT).normalize()
    side.crossVectors(way,north).normalize()
    up.crossVectors(side,way)
    const range=UPSTREAM+DOWNSTREAM+Math.max(0,eye.y)/-way.y,step=2*HALF/map.width
    // Whole texels, or every edge would shimmer with the steps of the player.
    const u=Math.round(eye.dot(side)/step)*step,v=Math.round(eye.dot(up)/step)*step,w=eye.dot(way)-UPSTREAM
    matrix.set(side.x/HALF,side.y/HALF,side.z/HALF,-u/HALF, up.x/HALF,up.y/HALF,up.z/HALF,-v/HALF,
      2*way.x/range,2*way.y/range,2*way.z/range,-2*w/range-1, 0,0,0,1)
    this.packed.set([way.x,way.y,way.z,range])
    this.level(eye)
  }
  // The streets lie at zero. A hillside is taken for a plane through the place of the player.
  level({x,z}){
    const height=heightAt(x,z)
    if(height<1||biomeAt(x,z)===BIOME.FLAT)return this.ground.set([0,0,0,-WATER])
    normalAt(x,z,slope)
    const east=-slope.x/slope.y,south=-slope.z/slope.y
    this.ground.set([east,south,height-east*x-south*z,0])
  }
  bind(p){return p.tex('coverMap',this.map.depth).set('coverVP',this.matrix.elements).set('coverWay',this.packed).set('coverGround',this.ground)}
}
