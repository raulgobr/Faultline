import {frameBlock,mathGLSL,surfaceGLSL} from './glsl.js'
import {materialUniforms,materialCommon,PBR_LAYERS} from './materials/common.js'
import {materialSource,materialMain} from './materials/index.js'
import {powerGLSL} from './power-bits.js'
import {Tremor,tremorGLSL} from './tremor.js'
import {leafSway} from './materials/foliage.js'
import {boatSail} from './materials/wakes.js'
import {wetGLSL} from './rain-wet.js'
import {Shoreline} from './materials/shoreline.js'
import {FloodPass} from './flood-pass.js'
import {indexed} from './indexed.js'
import {geometry} from '../game/geometry.js'
import {TAG} from '../game/tracks.js'

const varyings=way=>['vec3 w','vec3 n','vec3 local','vec3 face','vec2 uv'].map(v=>`${way} ${v};`).join('\n')+
  ['vec4 tint','float id','float seed','float track','vec3 paneAxis','vec3 size','vec4 spin'].map(v=>`\nflat ${way} ${v};`).join('')

// One vertex stage for colour and depth. `pass` is the matrix of the view
// being drawn; the camera pass, every shadow view and the device differ
// only in that matrix, so shadows always match what is seen.
export const instanceVertex=frameBlock+`
uniform mat4 pass;
uniform float device;
uniform float flooded;   // the flood brings its own sea, see flood-pass.js
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec4 center;
layout(location=4) in vec4 dimensions;
layout(location=5) in vec4 rotation;
layout(location=6) in vec4 pigment;
${varyings('out')}
vec3 turn(vec3 p){return p+2.*cross(rotation.xyz,cross(rotation.xyz,p)+rotation.w*p);}
${leafSway}${boatSail}${tremorGLSL}
void main(){
  track=floor(dimensions.w/${TAG}.);
  id=dimensions.w-track*${TAG}.;
  seed=center.w;
  tint=pigment;
  size=dimensions.xyz;
  spin=rotation;
  local=position*dimensions.xyz;
  if(pigment.a< -30000.){
    // Fade the thin dimensions of distant rails, keeping both ends attached.
    float stop=(pigment.a< -30001.5?111.+quality*40.:64.+quality*28.)*1.6;
    float fade=smoothstep(stop*.708,stop,length(center.xyz-eye));
    float longest=max(max(dimensions.x,dimensions.y),dimensions.z);
    vec3 axis=dimensions.x==longest?vec3(1.,0.,0.):dimensions.y==longest?vec3(0.,1.,0.):vec3(0.,0.,1.);
    local*=mix(vec3(1.),axis,fade);
    tint.a=1.;
  }
  w=center.xyz+turn(local);
  // Lumps squashed into flat shards of glass must not shine like cut stones.
  n=turn(id==8.?normalize(normal/max(dimensions.xyz,vec3(1e-3))):normal);
  face=normal;
  uv=st;
  paneAxis=vec3(0.);
  if(id==20.&&seed>0.){
    // Two signed six-bit corner offsets per end, in units of 1/32 m.
    uint pair=uint(seed);
    if(position.z>0.)pair>>=12u;
    float left=(float(pair&63u)-32.)/32.,right=(float((pair>>6u)&63u)-32.)/32.;
    float x=clamp(position.x*2.35,-1.,1.),u=clamp((abs(position.z)-.145)/.355,0.,1.);
    float weight=u*u*(3.-2.*u),curve=.5*(left+right),tilt=.5*(right-left),shift=x*(tilt+x*curve);
    local.z+=weight*shift;
    w=center.xyz+turn(local);
    float slope=weight*(tilt+2.*x*curve)*2.35/dimensions.x;
    float stretch=max(.27,1.+shift*sign(position.z)*6.*u*(1.-u)/(.355*dimensions.z));
    n=turn(vec3(normal.x*stretch-normal.z*slope,normal.y*stretch,normal.z));
  }
  if(id==39.){
    local=dimensions.xyz*position.x+rotation.xyz*position.z;
    w=center.xyz+local;
    n=normalize(cross(dimensions.xyz,rotation.xyz));
    face=n;
    float pair=position.x>.5?pigment.g:position.z>.5?pigment.b:pigment.r;
    vec2 slope=(vec2(floor(pair/256.),mod(pair,256.))-128.)/32.;
    n=mix(n,normalize(vec3(slope.x,1.,slope.y)),.83);
    tint.rgb=vec3(.515,.418,.32);
    uv.x=dot(vec3(1.-position.x-position.z,position.x,position.z),vec3(center.w,rotation.w,pigment.a));
  }
  if(id>=10.&&id<=15.){
    uv*=max(vec2(1.),floor(dimensions.xy/vec2(5.2,4.)+.5));
    paneAxis=turn(vec3(1.,0.,0.));
  }
  if(id==9.)swayLeaf();
  if(id==5.&&pigment.a<-999.)sail();
  gl_Position=pass*vec4(quake.x>0.?swayed(w,center.xyz):w,1.);
  if(device>.5)gl_Position.z=mix(-gl_Position.w,gl_Position.z,.032);
  if(flooded>.5&&id==4.&&dimensions.x>3000.)gl_Position=vec4(0.,0.,2.,1.);
}
`
// Fixed in screen space, so overlapping layers of a fading person leave the
// same holes without a transparency pass.
const coverage=`
  if(tint.a>0.&&tint.a<1.&&(id==37.||id==0.||id==6.||id==8.)&&ign(gl_FragCoord.xy,0.)>tint.a)discard;
`
const depthFragment=frameBlock+mathGLSL+varyings('in')+`
uniform sampler2D leaves;
void main(){
  ${coverage}
  if(id==9.&&texture(leaves,uv).a<.45)discard;
  if(id==4.||id==5.||id==18.||id==7.||id==47.||id==48.)discard;
}
`
const surfaceFragment=frameBlock+mathGLSL+powerGLSL+surfaceGLSL+varyings('in')+materialUniforms+`
vec3 N,V,base;
vec2 plane;
float dist;
bool torn;
`+materialCommon+materialSource+wetGLSL+`
void main(){
  ${coverage}
  if(dugOut())discard;
  N=normalize(n);
  if(!gl_FrontFacing&&id!=9.)N=-N;
  // The device lives in camera space. Everything else is in the world.
  vec3 toEye=device>.5?-w:eye-w;
  dist=length(toEye);
  V=toEye/max(dist,1e-4);
  base=toLinear(tint.rgb);
  torn=id==17.||((id==1.||id==16.)&&seed>=1024.);
  vec3 at=torn||device>.5?local:w;
  plane=abs(face.y)>.5?at.xz:abs(face.z)>.5?at.xy:at.zy;
  if(torn)plane+=vec2(dot(tint.rgb,vec3(19.,11.,7.)),dot(tint.rgb,vec3(5.,3.,41.)));
  Surface s=Surface(base,.8,0.,.04,N,vec3(0.),1.,mover>.5?4:0);
  ${materialMain}
  weather(s);
  charParts(s);
  rainOn(s);
  // Curvature inside a pixel becomes roughness, so highlights never sparkle.
  vec3 dx=dFdx(s.normal),dy=dFdy(s.normal);
  float a=s.rough*s.rough;
  s.rough=sqrt(sqrt(min(1.,a*a+min(.5*(dot(dx,dx)+dot(dy,dy)),.18))));
  if(device>.5){
    s.kind=3;
    s.normal=rightDir*s.normal.x+upDir*s.normal.y+cross(rightDir,upDir)*s.normal.z;
  }
  writeSurface(s);
  gTrack=track/255.;
}
`
// Room occupants behind the facades. RGB555 leaves 17 bits for a unique room
// number and its fade. The facade shader reads this image inside its rooms.
const roomFragment=frameBlock+varyings('in')+`
out vec4 color;
void main(){
  vec3 normal=normalize(n),toEye=normalize(eye-w);
  float l=.56+.47*max(dot(normal,normalize(vec3(.32,.85,.37))),0.);
  float rim=pow(1.-abs(dot(normal,toEye)),3.);
  vec3 c=tint.rgb*(l*vec3(1.,.945,.902))+.106*rim*vec3(1.,.823,.653);
  c*=.81+.19*smoothstep(0.,.52,mod(w.y-.219,4.));
  uint room=uint(tint.a+.5);
  uvec3 low=uvec3((room>>8u)&7u,(room>>11u)&7u,uint(seed*7.+.5));
  uvec3 rgb=uvec3(clamp(c,0.,1.)*31.+.5)*8u+low;
  color=vec4(vec3(rgb),float(room&255u))/255.;
}
`

const stillWater=new Float32Array(32)
const dryStreets=new Float32Array(64)
function attribute(gl,index,size,stride,offset,divisor){
  gl.enableVertexAttribArray(index)
  gl.vertexAttribPointer(index,size,gl.FLOAT,false,stride*4,offset*4)
  gl.vertexAttribDivisor(index,divisor)
}

export class GeometryPass{
  constructor(ctx,textures){
    this.ctx=ctx
    this.textures=textures
    this.surface=ctx.program(instanceVertex,surfaceFragment,'surface')
    this.depth=ctx.program(instanceVertex,depthFragment,'depth')
    this.rooms=ctx.program(instanceVertex,roomFragment,'rooms')
    this.tremor=new Tremor()
    this.shoreline=new Shoreline(ctx)
    this.flood=new FloodPass(ctx,textures,this.shoreline)
    this.lists=new Map()
    this.shapes={}
    this.target=ctx.target({colors:['srgb8a8','rgba16f','r11g11b10f','r8'],depth:'depth24',filter:'nearest',label:'geometry'})
    this.roomTarget=ctx.target({colors:['rgba8'],depth:'depth24',filter:'nearest',label:'rooms'})
  }
  // Uploads the shape library, one mesh per step.
  *fill(){
    const {gl}=this.ctx
    for(const [name,array] of Object.entries(geometry())){
      const {index,corners}=indexed(array),buffer=gl.createBuffer(),elements=gl.createBuffer()
      // The index buffer binding belongs to the bound vertex array.
      gl.bindVertexArray(null)
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      gl.bufferData(gl.ARRAY_BUFFER,corners,gl.STATIC_DRAW)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
      this.shapes[name]={buffer,elements,vertices:index.length}
      yield
    }
  }
  resize(width,height){
    this.target.resize(width,height)
    this.roomTarget.resize(width,height)
  }
  get buffers(){
    const [albedo,normal,emit,track]=this.target.textures
    return {width:this.target.width,height:this.target.height,albedo,normal,emit,track,depth:this.target.depth}
  }
  release(){
    for(const d of this.lists.values()){this.ctx.gl.deleteBuffer(d.buffer);this.ctx.gl.deleteVertexArray(d.vao)}
    this.lists.clear()
    this.tremor.loose=this.tremor.sway=null
    this.shoreline.city=null
    this.flood.release()
  }
  // Instance lists may name the changed range. Without one, all is sent.
  upload(list,d){
    const gl=this.ctx.gl,size=list.count*16,from=list.dirtyFrom,partial=from>=0
    gl.bindBuffer(gl.ARRAY_BUFFER,d.buffer)
    if(partial&&d.size>=size){
      // The range may lie behind the end of a list that shrank. WebGL reads
      // a length of zero as "everything", so an empty range sends nothing.
      const to=Math.min(list.dirtyTo,list.count)
      if(to>from)gl.bufferSubData(gl.ARRAY_BUFFER,from*64,list.array,from*16,(to-from)*16)
    }else{
      // A list that grows by ranges gets its spare rows at once.
      d.size=partial?list.array.length:size
      gl.bufferData(gl.ARRAY_BUFFER,list.array,gl.DYNAMIC_DRAW,0,d.size)
    }
    list.dirty=false
    if(from!==undefined)list.dirtyFrom=list.dirtyTo=-1
  }
  draw(batch){
    if(!batch)return
    const gl=this.ctx.gl
    for(const [name,list] of batch.shapes){
      if(!list.count)continue
      const shape=this.shapes[name]
      let d=this.lists.get(list)
      if(!d){
        d={vao:gl.createVertexArray(),buffer:gl.createBuffer(),size:0}
        this.lists.set(list,d)
        list.dirty=true
        gl.bindVertexArray(d.vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,shape.buffer)
        attribute(gl,0,3,8,0,0);attribute(gl,1,3,8,3,0);attribute(gl,2,2,8,6,0)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,shape.elements)
        gl.bindBuffer(gl.ARRAY_BUFFER,d.buffer)
        for(let i=0;i<4;i++)attribute(gl,3+i,4,16,i*4,1)
        list.dirtyFrom!==undefined&&(list.dirtyFrom=list.dirtyTo=-1)
      }else gl.bindVertexArray(d.vao)
      if(list.dirty)this.upload(list,d)
      const open=name==='leaf'
      if(open)gl.disable(gl.CULL_FACE)
      gl.drawElementsInstanced(gl.TRIANGLES,shape.vertices,gl.UNSIGNED_SHORT,0,list.count)
      if(open)gl.enable(gl.CULL_FACE)
    }
  }
  drawDepth(batch,matrix){
    this.depth.use().set('pass',matrix.elements).set('device',0).tex('leaves',this.textures.leaves)
    this.tremor.set(this.depth,batch!==this.tremor.loose)
    this.draw(batch)
  }
  renderRooms(frame,rooms){
    const gl=this.ctx.gl
    this.roomTarget.bind()
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    this.rooms.use().set('pass',frame.viewProj.elements).set('device',0)
    this.tremor.set(this.rooms,true)
    this.draw(rooms)
  }
  render(frame,scene,terrain,fx,weapon,history,cut){
    const gl=this.ctx.gl,t=this.textures
    this.shoreline.update(frame.arena.city)
    const flooded=this.flood.prepare(frame.arena)
    this.target.bind()
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const p=this.surface.use()
    p.set('pass',frame.viewProj.elements).set('device',0).set('mover',0).set('excavation',0).set('flooded',flooded?1:0)
      .set('silt',Math.min(1,(frame.arena.flood?.mud??0)*5))
    for(const name of ['turbulence','labels','leaves','interiors','stores','glassMap'])p.tex(name,t[name])
    p.tex('pbrColor',t.pbrColor,gl.TEXTURE_2D_ARRAY).tex('pbrDetail',t.pbrDetail,gl.TEXTURE_2D_ARRAY).set('pbrMean',t.pbrMean)
    this.shoreline.bind(p,frame)
    this.rain?.wet(p)
    p.set('ripples',fx.ripples??stillWater)
    p.set('soaked',fx.soaked??dryStreets)
    if(this.openStoreys)p.set('openStorey',this.openStoreys)
    this.blaze?.set(p)
    const {dents}=scene
    p.set('dentCount',dents?.count??0)
    if(dents?.count)p.set('dentAt',dents.at).set('dentWay',dents.way)
    p.tex('officeView',this.roomTarget.texture).tex('historyMap',history).tex('excavationMap',cut)
    this.tremor.set(p,true)
    this.draw(scene.world)
    if(terrain.active)p.set('excavation',1)
    this.draw(scene.terrain)
    if(terrain.active){
      p.set('excavation',0)
      this.draw(terrain.surface)
      this.draw(terrain.stones)
    }
    for(const sector of scene.far)if(sector.visible)this.draw(sector.batch)
    p.set('mover',1)
    this.tremor.set(p,false)
    this.draw(scene.moving)
    this.draw(fx.opaque)
    if(flooded){
      this.flood.draw(frame,fx,stillWater)
      p.use()
    }
    if(weapon){
      p.set('device',1).set('pass',frame.deviceProj.elements)
      this.draw(weapon)
      p.set('device',0)
    }
  }
}
export {PBR_LAYERS}
