// Draws people from the final files: people.json, people.bin, six pictures.
// tools/people/view.mjs opens this page and calls show() with a list of shots.
import {Matrix4,Vector3} from 'three'
import {bones} from '/tools/people/view-pose.js'
import {unpackPeople} from '/src/render/people-file.js'

const canvas=document.getElementById('view')
const gl=canvas.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true})
const head=`#version 300 es
precision highp float;precision highp int;`
const skin=`
layout(location=0) in vec3 position;layout(location=1) in float finish_;layout(location=2) in vec4 normal;
layout(location=3) in vec2 uv;layout(location=4) in uvec4 bone;layout(location=5) in vec4 weight;
uniform mat4 bones[17];uniform mat4 place;
mat4 bend(){return place*(bones[bone.x]*weight.x+bones[bone.y]*weight.y+bones[bone.z]*weight.z+bones[bone.w]*weight.w);}`
const vertex=head+skin+`
uniform mat4 camera;uniform mat4 sun;
out vec3 n,world,rest;out vec2 st;out vec4 shade;flat out int finish,kind;
void main(){
  mat4 m=bend();vec4 p=m*vec4(position*2.2,1.);
  world=p.xyz;rest=position*2.2;n=mat3(m)*normal.xyz;st=uv;finish=int(position_.w*32767.+.5);kind=int(normal.w*127.+.5);
  shade=sun*p;gl_Position=camera*p;
}`.replace('position_.w','finish_')
// A forward light with the same surfaces as src/render/materials/people*.js,
// made simple: sun with shadow, sky, relief, cards with holes.
const fragment=head+`
in vec3 n,world,rest;in vec2 st;in vec4 shade;flat in int finish,kind;out vec4 color;
uniform sampler2D art,bumps;uniform highp sampler2DShadow depth;uniform vec3 tint[8];uniform vec3 eye,light;uniform int plain;uniform float power;
vec3 linear(vec3 c){return pow(c,vec3(2.2));}
float shadow(){
  vec3 p=shade.xyz/shade.w*.5+.5;float s=0.;
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++)s+=texture(depth,vec3(p.xy+vec2(i,j)*.7/2048.,p.z-.0007));
  return s/25.;
}
// The normal of the relief without tangents in the file (Mikkelsen, 2010).
vec3 raised(vec3 N,vec2 slope){
  vec3 px=dFdx(world),py=dFdy(world);vec2 ux=dFdx(st),uy=dFdy(st);
  vec3 a=cross(py,N),b=cross(N,px),t=a*ux.x+b*uy.x,s=a*ux.y+b*uy.y;
  float k=inversesqrt(max(max(dot(t,t),dot(s,s)),1e-20));
  return normalize(N+(t*slope.x+s*slope.y)*k);
}
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
void main(){
  vec3 V=normalize(eye-world),N=normalize(n);
  if(!gl_FrontFacing)N=-N;
  vec3 b=texture(bumps,st).rgb,t=texture(art,st).rgb;
  bool cards=finish==2&&kind==20;
  if(cards&&b.b*(1.+.25*max(0.,textureQueryLod_()))<.42)discard;
  if(plain!=2&&plain!=3)N=raised(N,(b.xy*255./127.5-1.004)*1.);
  if(plain==2||plain==3){color=vec4(N*.5+.5,1.);return;}
  if(plain==1)t=vec3(.5);
  vec3 c=finish>0&&finish<6?linear(clamp(tint[finish]*t*2.,0.,1.)):linear(t);
  if(finish==1)c=vec3(.03,.022,.018)+c*vec3(.62,.6,.6);
  float d=dot(N,light),wrap=finish==1?.22:.06,lit=clamp((d+wrap)/(1.+wrap),0.,1.)*mix(1.,shadow(),step(0.,d))*power;
  vec3 sky=mix(vec3(.34,.31,.28),vec3(.62,.72,.9),N.y*.5+.5)*mix(.95,.62,power),H=normalize(light+V);
  float rough=finish==6?.09:finish==1?.48:finish==2?.5:finish==5?.45:finish==7?.55:.88;
  if(kind==3||kind==1||kind==2||kind==4)rough=.88;else if(kind==5)rough=.55;else if(kind==6)rough=.42;else if(kind==8)rough=.7;else if(kind==9)rough=.45;
  else if(kind==10||kind==24)rough=.28;else if(kind==11||kind==16)rough=.08;else if(kind==12)rough=.35;
  if(!cards)rough=clamp(rough+b.b-.5,.05,1.);
  bool metal=kind==10||kind==24;
  float nv=max(dot(N,V),0.),f=pow(1.-max(dot(V,H),0.),5.);
  vec3 f0=metal?c:vec3(.04),F=f0+(1.-f0)*f;
  vec3 shine=F*ggx(max(dot(N,H),0.),rough*rough)*.25/max(.25,nv+.2);
  vec3 warm=finish==1?vec3(1.05,.98,.94):vec3(1.);
  c=(metal?c*.15:c)*(sky+vec3(2.6,2.42,2.15)*lit*warm)+shine*lit*vec3(8.)+(f0+(1.-rough)*pow(1.-nv,5.))*sky*(1.-rough*.7);
  c=c*(c*2.51+.03)/(c*(c*2.43+.59)+.14);
  color=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`.replace('textureQueryLod_()','(.5*log2(max(dot(dFdx(st*vec2(5120.,2048.)),dFdx(st*vec2(5120.,2048.))),dot(dFdy(st*vec2(5120.,2048.)),dFdy(st*vec2(5120.,2048.))))))')
const floor=head+`
in vec4 shade;out vec4 color;in vec3 world;uniform highp sampler2DShadow depth;uniform float power;
void main(){
  vec3 p=shade.xyz/shade.w*.5+.5;float s=0.;
  for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++)s+=texture(depth,vec3(p.xy+vec2(i,j)*1.3/2048.,p.z-.0004));
  color=vec4(vec3(.52,.52,.51)*mix(.45,1.,s/49.*power),1.);
}`
function program(...source){
  const p=gl.createProgram()
  source.forEach((text,i)=>{
    const s=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER)
    gl.shaderSource(s,text);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(p,s)
  })
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  return new Proxy({},{get:(_,name)=>name==='id'?p:gl.getUniformLocation(p,name)})
}
const people=program(vertex,fragment)
const dark=program(head+skin+'uniform mat4 sun;void main(){gl_Position=sun*bend()*vec4(position*2.2,1.);}',head+'void main(){}')
const ground=program(head+`uniform mat4 camera,sun;out vec4 shade;out vec3 world;void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 p=vec4(q.x*60.,0.,q.y*60.,1.);world=p.xyz;shade=sun*p;gl_Position=camera*p;}`,floor)

const shadowMap=gl.createTexture()
gl.bindTexture(gl.TEXTURE_2D,shadowMap)
gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048)
for(const [k,v] of [[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
  [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
const target=gl.createFramebuffer()
gl.bindFramebuffer(gl.FRAMEBUFFER,target)
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowMap,0)

let cast,file,art,bumps
async function load(folder){
  cast=await (await fetch(folder+'/people.json')).json()
  file=await unpackPeople(cast,await (await fetch(folder+'/people.bin')).arrayBuffer())
  const more=gl.getExtension('EXT_texture_filter_anisotropic')
  const sheets=async names=>{
    const t=gl.createTexture(),{size,widths}=cast.atlas,wide=widths.reduce((a,b)=>a+b)
    let x=0
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(wide)),gl.RGBA8,wide,size)
    for(const [i,name] of names.entries()){
      const image=await createImageBitmap(await (await fetch(folder+'/'+name)).blob(),{colorSpaceConversion:'none'})
      gl.texSubImage2D(gl.TEXTURE_2D,0,x,0,gl.RGBA,gl.UNSIGNED_BYTE,image)
      x+=widths[i]
    }
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    if(more)gl.texParameterf(gl.TEXTURE_2D,more.TEXTURE_MAX_ANISOTROPY_EXT,8)
    return t
  }
  art=await sheets(cast.textures)
  bumps=await sheets(cast.relief)
  for(const model of cast.models)model.arrays=[model.close,...model.lods].map(({vertices:[at,n],indices:[from,count]})=>{
    const array=gl.createVertexArray(),bytes=gl.createBuffer(),index=gl.createBuffer()
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER,bytes);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(file,at,n*24),gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(file,from,count*2),gl.STATIC_DRAW)
    const give=(i,size,type,norm,o)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,type,norm,24,o)}
    give(0,3,gl.SHORT,true,0);give(1,1,gl.SHORT,true,6);give(2,4,gl.BYTE,true,8);give(3,2,gl.UNSIGNED_SHORT,true,12)
    gl.enableVertexAttribArray(4);gl.vertexAttribIPointer(4,4,gl.UNSIGNED_BYTE,24,16)
    give(5,4,gl.UNSIGNED_BYTE,true,20)
    return {array,count}
  })
  return cast.models.map(m=>m.name)
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
// shot: {people:[{name,pose,level,x,z,yaw}], eye, look, fov, w, h, plain}
function draw(shot){
  const {w,h}=shot
  canvas.width=w;canvas.height=h
  const light=new Vector3(...(shot.light||[.45,.75,.62])).normalize()
  const center=new Vector3(...(shot.look||[0,.9,0])),reach=shot.reach||2
  const camera=new Matrix4().makePerspective(-1,1,1,-1,.05,100)
  const f=Math.tan((shot.fov||40)*Math.PI/360)*.05
  camera.makePerspective(-f*w/h,f*w/h,f,-f,.05,100)
  const view=new Matrix4().lookAt(new Vector3(...shot.eye),center,new Vector3(0,1,0)).setPosition(...shot.eye).invert()
  camera.multiply(view)
  const from=center.clone().addScaledVector(light,reach+2)
  const sun=new Matrix4().makeOrthographic(-reach,reach,reach,-reach,.1,reach*2+4)
    .multiply(new Matrix4().lookAt(from,center,new Vector3(0,1,0)).setPosition(from).invert())
  const list=shot.people.map(p=>{
    const model=cast.models.find(m=>m.name===p.name)
    const c=Math.cos(p.yaw||0),s=Math.sin(p.yaw||0)
    const place=new Matrix4().set(c,0,s,p.x||0,0,1,0,0,-s,0,c,p.z||0,0,0,0,1)
    return {...p,model,place,matrices:new Float32Array(bones(p.pose||'rest',model.joints,model.width).flatMap(m=>m.elements))}
  })
  const run=use=>{
    for(const p of list){
      gl.uniformMatrix4fv(use.bones,false,p.matrices);gl.uniformMatrix4fv(use.place,false,p.place.elements)
      if(use===people){
        const c={...p.model.colors,...p.colors},one=[.5,.5,.5]
        gl.uniform3fv(use.tint,[one,rgb(c.skin),rgb(c.hair),rgb(c.coat),rgb(c.trousers),rgb(c.shoes),one,one].flat())
      }
      const {array,count}=p.model.arrays[p.level||0]
      gl.bindVertexArray(array);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0)
    }
  }
  gl.enable(gl.DEPTH_TEST)
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.useProgram(dark.id);gl.uniformMatrix4fv(dark.sun,false,sun.elements);run(dark)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h)
  gl.clearColor(.62,.68,.74,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadowMap)
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,art)
  gl.disable(gl.CULL_FACE)
  gl.useProgram(ground.id);gl.uniform1i(ground.depth,1);gl.uniform1f(ground.power,shot.shade?0:1)
  gl.uniformMatrix4fv(ground.camera,false,camera.elements);gl.uniformMatrix4fv(ground.sun,false,sun.elements)
  gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,bumps)
  gl.useProgram(people.id);gl.uniform1i(people.bumps,2)
  gl.uniform1i(people.art,0);gl.uniform1i(people.depth,1);gl.uniform1i(people.plain,shot.plain||0);gl.uniform1f(people.power,shot.shade?0:1)
  gl.uniformMatrix4fv(people.camera,false,camera.elements);gl.uniformMatrix4fv(people.sun,false,sun.elements)
  gl.uniform3fv(people.eye,shot.eye);gl.uniform3fv(people.light,[light.x,light.y,light.z])
  run(people)
  const error=gl.getError()
  if(error)throw Error('WebGL error '+error)
}
// All shots beside each other on one sheet, as a data address.
window.viewer={load,sheet(shots,columns){
  const {w,h}=shots[0],page=document.createElement('canvas'),rows=Math.ceil(shots.length/columns)
  page.width=w*columns;page.height=h*rows
  const pen=page.getContext('2d')
  shots.forEach((shot,i)=>{
    draw({...shots[0],...shot})
    pen.drawImage(canvas,i%columns*w,Math.floor(i/columns)*h)
  })
  return page.toDataURL('image/jpeg',.92)
}}
