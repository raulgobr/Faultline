import {frameBlock,mathGLSL,surfaceGLSL} from './glsl.js'
import {materialUniforms,materialCommon,PBR_LAYERS} from './materials/common.js'
import {materialSource,materialMain} from './materials/index.js'
import {powerGLSL} from './power-bits.js'
import {Tremor,tremorGLSL} from './tremor.js'
import {frontWind} from './nuke-wind.js'
import {leafSway} from './materials/foliage.js'
import {forestCut} from './materials/forest.js'
import {greenSway} from './materials/greens.js'
import {coverCut,coverSway} from './materials/country-cover.js'
import {CoverMap} from './cover-map.js'
import {boatSail} from './materials/wakes.js'
import {isHide,livingGLSL} from './materials/sealife.js'
import {isBird,wingBeat} from './materials/plumage.js'
import {wetGLSL} from './rain-wet.js'
import {Shoreline} from './materials/shoreline.js'
import {FloodPass} from './flood-pass.js'
import {ReservoirPass} from './reservoir-pass.js'
import {Country} from './country.js'
import {Nursery} from './nursery.js'
import {indexed} from './indexed.js'
import {roomFragment} from './cabin-glsl.js'
import {geometry} from '../game/geometry.js'
import {floraSet} from '../game/flora.js'
import {CORNER} from '../game/model-file.js'
import {FINISH} from '../game/finishes.js'
import {clearCloseUps,offerCloseUps,triangles} from '../game/close-ups.js'
import {TAG} from '../game/tracks.js'
import {BOAT_CODE} from '../game/boats.js'

const varyings=way=>['vec3 w','vec3 n','vec3 local','vec3 face','vec2 uv'].map(v=>`${way} ${v};`).join('\n')+
  ['vec4 tint','float id','float seed','float track','vec3 paneAxis','vec3 size','vec4 spin','float finishId'].map(v=>`\nflat ${way} ${v};`).join('')+
  `\n${way} float cavity;`

// One vertex stage for colour and depth. `pass` is the matrix of the view
// being drawn; the camera pass, every shadow view and the device differ
// only in that matrix, so shadows always match what is seen.
export const instanceVertex=frameBlock+`
uniform mat4 pass;
uniform float device;
uniform float flooded;   // the flood brings its own sea, see flood-pass.js
layout(location=0) in vec3 mould;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec4 center;
layout(location=4) in vec4 dimensions;
layout(location=5) in vec4 rotation;
layout(location=6) in vec4 pigment;
// Only baked models bring these, see bakedCorners(). Others are OWN and open.
layout(location=7) in vec2 made;
layout(location=8) in float range;
vec3 position;
${varyings('out')}
vec3 turn(vec3 p){return p+2.*cross(rotation.xyz,cross(rotation.xyz,p)+rotation.w*p);}
${leafSway}${greenSway}${coverSway}${boatSail}${wingBeat}${livingGLSL}${tremorGLSL}
void main(){
  position=mould*range;
  finishId=made.x;
  cavity=made.y/255.;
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
    // Damage in x. In the hills y is 100 plus the metres below the old slope.
    vec3 told=vec3(center.w,rotation.w,pigment.a),steps=floor(told),part=vec3(1.-position.x-position.z,position.x,position.z);
    uv=vec2(dot(part,told-steps),steps.x>0.?100.+dot(part,(steps-1.)/16.-4.):0.);
  }
  if(id>=10.&&id<=15.){
    uv*=max(vec2(1.),floor(dimensions.xy/vec2(5.2,4.)+.5));
    paneAxis=turn(vec3(1.,0.,0.));
    // The right window of a close-up bay, see RIGHT_HALF in close-bays.js.
    if(mod(floor(seed/128.),8.)==7.)uv.x+=.5;
  }
  if(id==9.)swayLeaf(false);
  else if(id==27.&&dimensions.x>1.2&&dimensions.y>3.5)swayLeaf(true);
  if(id==33.&&seed>2.5)swayGreen();
  if(id==45.){if(seed<64.)layCover();else standThing();}
  if(id==5.&&pigment.a<-999.)sail();
  if(${isBird})moveBird();
  else if(${isHide})living();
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
uniform sampler2DArray pbrColor;
${forestCut}
void main(){
  ${coverage}
  if(id==9.&&seed>=8.){
    if(finishId>.5?brokenOff():texture(pbrColor,vec3(uv,${PBR_LAYERS.indexOf('needles')}.)).a<.38)discard;
  }else if(id==9.&&texture(leaves,uv).a<.45)discard;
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
  ${coverCut}
  N=normalize(n);
  if(!gl_FrontFacing&&id!=9.)N=-N;
  // The device lives in camera space. Everything else is in the world.
  vec3 toEye=device>.5?-w:eye-w;
  dist=length(toEye);
  V=toEye/max(dist,1e-4);
  base=${isBird}?plumage():toLinear(tint.rgb);
  if(${isHide})base*=hideColour();
  if(ofTheForest()){
    if(brokenOff())discard;
    forestWood();
  }
  torn=id==17.||((id==1.||id==16.)&&seed>=1024.);
  vec3 at=torn||device>.5?local:w;
  plane=abs(face.y)>.5?at.xz:abs(face.z)>.5?at.xy:at.zy;
  if(torn)plane+=vec2(dot(tint.rgb,vec3(19.,11.,7.)),dot(tint.rgb,vec3(5.,3.,41.)));
  Surface s=Surface(base,.8,0.,.04,N,vec3(0.),1.,mover>.5?4:0);
  // A corner of a baked model may name a finish of its own.
  if(finishId>.5&&(finishId<${FINISH.PANE-.5}||finishId>${FINISH.OPENING+.5}))finishSurface(s,int((ofTheForest()?woodFinish:finishId)+.5));
  else{${materialMain}}
  if(armoured())fieldDirt(s);
  s.ao*=cavity;
  if(id==52.)shopLight(s);
  if(onGoliath())goliathWear(s);
  if(armyPart())scorch(s);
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
const roomSource=roomFragment(frameBlock,mathGLSL,varyings('in'))

const none=[]
const stillWater=new Float32Array(32)
const dryStreets=new Float32Array(64)
function attribute(gl,index,size,stride,offset,divisor){
  gl.enableVertexAttribArray(index)
  gl.vertexAttribPointer(index,size,gl.FLOAT,false,stride*4,offset*4)
  gl.vertexAttribDivisor(index,divisor)
}

// The corners of a baked model: see model-file.js for the layout.
function bakedCorners(gl,at){
  for(const [i,size,type,whole,offset] of [[0,3,gl.SHORT,true,0],[1,4,gl.INT_2_10_10_10_REV,true,8],
    [2,2,gl.HALF_FLOAT,false,12],[7,2,gl.UNSIGNED_BYTE,false,6]]){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,size,type,whole,CORNER,at*CORNER+offset)
  }
}

// Many shapes stand in one place only: a petrol station, a ferry landing, the
// roof of one hall. A list whose rows all lie beside the picture needs no call.
// A short list is measured anew with every change, the box of a longer one only
// grows until all of it is sent. So a list that the player has left behind, with
// nothing but spare rows, has an empty box and costs nothing.
// Null stands for everywhere: long lists, boats that sail in the vertex stage and
// the triangles of the ground, whose rows hold two edges in place of a size.
const SPREAD=4000,SHORT=256,MARGIN=4 // rows, rows, and metres for sway and tremors
function enclose(box,rows,from,to,reach){
  for(let i=from*16;i<to*16;i+=16){
    // The depth of a tree crown is relative to its width.
    const w=rows[i+4],h=rows[i+5],d=rows[i+6]
    if(!w&&!h&&!d)continue         // a spare row
    const id=rows[i+7]%TAG
    if(id===39||id===5&&rows[i+15]<-999)return null
    const r=reach*Math.hypot(w,h,Math.max(Math.abs(d),Math.abs(d*w)))+MARGIN
    for(let k=0;k<3;k++){
      const v=rows[i+k]
      if(!(v-r>=box[k]))box[k]=v-r
      if(!(v+r<=box[k+3]))box[k+3]=v+r
    }
  }
  return box
}
// The boats that a list belongs to, one bit for each, see boatParts(). Their rows
// do not say where they are. None for a list that holds anything else as well.
function boatsOf({array,count}){
  let boats=0
  for(let i=0;i<count*16;i+=16){
    if(array[i+7]%TAG!==5||array[i+15]>-BOAT_CODE)return 0
    boats|=1<<-BOAT_CODE-array[i+15]
  }
  return boats
}
// The boats that the card carries and the picture shows. `fleet` knows where they
// are, and has no attitude for one that the processor places itself.
export function boatsIn(view,{places,turns,heights},boats=[]){
  let seen=0
  for(let i=0,k=0;i<heights.length;i++,k+=4){
    if(!turns[k]&&!turns[k+1]&&!turns[k+2]&&!turns[k+3])continue
    const r=(boats[i]?.radius??Infinity)+MARGIN,x=places[k],y=heights[i],z=places[k+1]
    if(!beside(view,[x-r,y-r,z-r,x+r,y+r,z+r]))seen|=1<<i
  }
  return seen
}
// True when the box is empty or lies beyond one of the four sides of a projection.
export function beside(m,b){
  if(b[0]>b[3])return true
  for(let k=0;k<2;k++)for(let sign=-1;sign<2;sign+=2){
    const x=m[3]+sign*m[k],y=m[7]+sign*m[4+k],z=m[11]+sign*m[8+k],w=m[15]+sign*m[12+k]
    if(x*b[x>0?3:0]+y*b[y>0?4:1]+z*b[z>0?5:2]+w<0)return true
  }
  return false
}

export class GeometryPass{
  constructor(ctx,textures){
    this.ctx=ctx
    this.textures=textures
    this.surface=ctx.program(instanceVertex,surfaceFragment,'surface')
    this.depth=ctx.program(instanceVertex,depthFragment,'depth')
    this.rooms=ctx.program(instanceVertex,roomSource,'rooms')
    this.tremor=new Tremor()
    this.shoreline=new Shoreline(ctx)
    this.flood=new FloodPass(ctx,textures,this.shoreline)
    this.reservoir=new ReservoirPass(ctx,textures,this.shoreline)
    this.country=new Country(ctx)
    this.nursery=new Nursery(this)
    this.cover=new CoverMap(ctx)
    this.lists=new Map()
    this.shapes={}
    this.range=1
    this.marked=false
    ctx.gl.vertexAttrib2f(7,0,255)
    ctx.gl.vertexAttrib1f(8,1)
    this.target=ctx.target({colors:['srgb8a8','rgba16f','r11g11b10f','r8'],depth:'depth24',filter:'nearest',label:'geometry'})
    this.roomTarget=ctx.target({colors:['rgba8','rgba8'],depth:'depth24',filter:'nearest',label:'rooms'})
  }
  // Uploads the shape library, one mesh per step.
  *fill(){
    const {gl}=this.ctx
    for(const [name,array] of Object.entries(geometry({flora:false}))){
      const {index,corners}=indexed(array),buffer=gl.createBuffer(),elements=gl.createBuffer()
      let reach=0
      for(let i=0;i<corners.length;i+=8)reach=Math.max(reach,Math.abs(corners[i]),Math.abs(corners[i+1]),Math.abs(corners[i+2]))
      // The index buffer binding belongs to the bound vertex array.
      gl.bindVertexArray(null)
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      gl.bufferData(gl.ARRAY_BUFFER,corners,gl.STATIC_DRAW)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
      this.shapes[name]={buffer,elements,vertices:index.length,reach}
      triangles.set(name,index.length/3)
      yield
    }
  }
  // Baked models, one set per file. They replace plain shapes of the same name.
  furnish(sets){
    if(this.baked?.length){
      this.release()       // the lists point into the buffers that go
      for(const buffer of this.baked)this.ctx.gl.deleteBuffer(buffer)
    }
    this.baked=[]
    clearCloseUps()
    // The trees come in the same form, but they are grown and not read.
    for(const set of [...sets??[],floraSet()])if(set)this.baked.push(...this.addModels(set))
    this.nursery.sow()
  }
  // `offer`: whoever asks for close-ups hears of them.
  addModels({shapes,corners,indices},offer=true){
    const {gl}=this.ctx,buffer=gl.createBuffer(),elements=gl.createBuffer()
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,corners,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    for(const {name,at,first,length,range,open} of shapes){
      this.shapes[name]={buffer,elements,at,first,vertices:length,range,open:!!open,baked:true,short:indices.BYTES_PER_ELEMENT===2}
      triangles.set(name,length/3)
    }
    if(offer)offerCloseUps(shapes.map(s=>s.name))
    return [buffer,elements]
  }
  // A shape has changed: whoever draws it binds its new corners.
  forget(name){
    const {gl}=this.ctx
    for(const [list,d] of this.lists)if(list.shape===name){
      gl.deleteBuffer(d.buffer)
      gl.deleteVertexArray(d.vao)
      this.lists.delete(list)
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
    this.reservoir.release()
    this.country.release()
    this.cover.release()
  }
  // Instance lists may name the changed range. Without one, all is sent.
  upload(list,d,still=false){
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
    if(!still||list.count>SPREAD)d.box=null
    else if(partial&&d.box&&list.count>SHORT)d.box=enclose(d.box,list.array,from,Math.min(list.dirtyTo,list.count),d.reach)
    else d.box=enclose([1/0,1/0,1/0,-1/0,-1/0,-1/0],list.array,0,list.count,d.reach)
    d.boats=still&&!d.box?boatsOf(list):0
    list.dirty=false
    if(from!==undefined)list.dirtyFrom=list.dirtyTo=-1
  }
  // With the projection of the pass, lists that lie beside it are left out. That
  // is for batches that change seldom: the boxes of moving things would cost more.
  // `afloat` has a bit for each boat in the picture.
  draw(batch,view=null,afloat=-1){
    if(!batch)return
    const gl=this.ctx.gl
    for(const [name,list] of batch.shapes){
      if(!list.count)continue
      const shape=this.shapes[name]??this.shapes.box
      if(!shape.vertices)continue
      let d=this.lists.get(list)
      if(!d){
        d={vao:gl.createVertexArray(),buffer:gl.createBuffer(),size:0,box:null,boats:0,reach:shape.range??shape.reach}
        this.lists.set(list,d)
        list.dirty=true
        gl.bindVertexArray(d.vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,shape.buffer)
        if(shape.baked)bakedCorners(gl,shape.at)
        else{attribute(gl,0,3,8,0,0);attribute(gl,1,3,8,3,0);attribute(gl,2,2,8,6,0)}
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,shape.elements)
        gl.bindBuffer(gl.ARRAY_BUFFER,d.buffer)
        for(let i=0;i<4;i++)attribute(gl,3+i,4,16,i*4,1)
        list.dirtyFrom!==undefined&&(list.dirtyFrom=list.dirtyTo=-1)
      }
      if(list.dirty)this.upload(list,d,!!view)
      if(view&&(d.box?beside(view,d.box):d.boats&&!(d.boats&afloat)))continue
      gl.bindVertexArray(d.vao)
      const open=name==='leaf'||shape.open,range=shape.range??1
      // Without an array of its own an attribute keeps the last value.
      if(range!==this.range)gl.vertexAttrib1f(8,this.range=range)
      if(!shape.baked&&this.marked)gl.vertexAttrib2f(7,0,255)
      this.marked=!!shape.baked
      if(open)gl.disable(gl.CULL_FACE)
      if(shape.baked&&!shape.short)gl.drawElementsInstanced(gl.TRIANGLES,shape.vertices,gl.UNSIGNED_INT,shape.first*4,list.count)
      else gl.drawElementsInstanced(gl.TRIANGLES,shape.vertices,gl.UNSIGNED_SHORT,(shape.first??0)*2,list.count)
      if(open)gl.enable(gl.CULL_FACE)
    }
  }
  drawDepth(batch,matrix,sorted=false){
    this.depth.use().set('pass',matrix.elements).set('device',0).tex('leaves',this.textures.leaves).tex('turbulence',this.textures.turbulence)
      .tex('pbrColor',this.textures.pbrColor,this.ctx.gl.TEXTURE_2D_ARRAY).tex('treadMap',this.cover.texture)
    this.tremor.set(this.depth,batch!==this.tremor.loose)
    this.draw(batch,sorted?matrix.elements:null)
  }
  renderRooms(frame,rooms){
    const gl=this.ctx.gl
    this.roomTarget.bind()
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    this.rooms.use().set('pass',frame.viewProj.elements).set('device',0).tex('drivers',this.textures.drivers).tex('turbulence',this.textures.turbulence).tex('treadMap',this.cover.texture)
    this.tremor.set(this.rooms,true)
    this.draw(rooms)
  }
  render(frame,scene,terrain,fx,weapon,history,cut){
    const gl=this.ctx.gl,t=this.textures
    this.shoreline.update(frame.arena.city)
    const flooded=this.flood.prepare(frame.arena)
    this.country.prepare(frame,scene)
    this.nursery.step()
    const lake=this.reservoir.prepare(frame,scene)
    this.target.bind()
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const p=this.surface.use().fresh()
    p.set('pass',frame.viewProj.elements).set('device',0).set('mover',0).set('excavation',0).set('flooded',flooded?1:0)
      .set('silt',Math.min(1,(frame.arena.flood?.mud??0)*5))
    for(const name of ['turbulence','labels','leaves','interiors','stores','glassMap'])p.tex(name,t[name])
    p.tex('pbrColor',t.pbrColor,gl.TEXTURE_2D_ARRAY).tex('pbrDetail',t.pbrDetail,gl.TEXTURE_2D_ARRAY).set('pbrMean',t.pbrMean)
    this.shoreline.bind(p,frame)
    this.rain?.wet(p)
    p.set('ripples',fx.ripples??stillWater)
    p.set('shock',frontWind(fx.nuke))
    p.set('soaked',fx.soaked??dryStreets)
    if(this.openStoreys)p.set('openStorey',this.openStoreys)
    this.blaze?.set(p)
    this.cover.bind(p,frame.arena.cover)
    const {dents}=scene
    p.set('dentCount',dents?.count??0)
    if(dents?.count)p.set('dentAt',dents.at).set('dentWay',dents.way)
    p.tex('officeView',this.roomTarget.texture).tex('cabinFine',this.roomTarget.textures[1]).tex('historyMap',history).tex('excavationMap',cut)
    this.tremor.set(p,true)
    const view=frame.viewProj.elements
    const sectors=scene.sectors?.seen??none
    this.draw(scene.world,view)
    for(const sector of sectors)if(!sector.ground)this.draw(sector.batch,view)
    if(terrain.active)p.set('excavation',1)
    for(const sector of sectors)if(sector.ground)this.draw(sector.batch,view)
    this.draw(scene.terrain,view)
    if(terrain.active){
      p.set('excavation',0)
      this.draw(terrain.surface)
      this.draw(terrain.stones)
    }
    const afloat=boatsIn(view,this.shoreline.fleet,frame.arena.boats)
    for(const sector of scene.far)if(sector.visible)this.draw(sector.batch,view,afloat)
    this.country.draw(frame,t,cut,terrain.active)
    p.again().set('mover',1)
    this.tremor.set(p,false)
    this.draw(scene.moving)
    this.draw(fx.opaque)
    if(flooded)this.flood.draw(frame,fx,stillWater)
    if(lake)this.reservoir.draw(frame,fx,stillWater)
    if(flooded||lake)p.again()
    if(weapon){
      p.set('device',1).set('pass',frame.deviceProj.elements)
      this.draw(weapon)
      p.set('device',0)
    }
  }
}
export {PBR_LAYERS}
