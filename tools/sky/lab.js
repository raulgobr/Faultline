// Checks src/render/environment.js on its own. Loaded by run.mjs.
import {RenderContext} from '/src/render/gl.js'
import {mathGLSL,brdfGLSL} from '/src/render/glsl.js'
import {Environment,environmentGLSL,skyIrradianceAt} from '/src/render/environment.js'
import {roughnessAt} from '/src/render/environment-filter.js'
import {loadArt} from '/src/render/art.js'
import {skies} from '/src/render/environment-data.js'

const canvas=document.getElementById('view')
const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,preserveDrawingBuffer:true,
  powerPreference:'high-performance'})
const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
const {PI}=Math
let ctx,environment,images,scene,probe,startup

// Six spheres in front of the sky: mirror, three rough metals, white paper,
// dark glass. Lit like the game lights them, with its stand-in tone curve.
const sceneShader=mathGLSL+brdfGLSL+environmentGLSL+`
in vec2 uv;
out vec4 color;
uniform vec3 right,up,forward,sun,sunColor;
uniform vec2 lens;
uniform float exposure,spheres;
vec3 shade(vec3 n,vec3 v,vec3 albedo,vec3 f0,float rough){
  float nv=clamp(dot(n,v),.02,1.),nl=max(dot(n,sun),0.),a=max(rough*rough,.002);
  vec3 r=reflect(-v,n),h=normalize(v+sun);
  vec3 c=albedo*(sunColor*nl+skyIrradiance(n))+envSpecular(r,rough)*envBRDF(f0,rough,nv);
  if(rough<.02)return c+sunDisc(r,sun,sunColor);
  return c+fresnel(f0,dot(v,h))*ggxD(max(dot(n,h),0.),a)*ggxV(nv,nl,a)*PI*nl*sunColor;
}
void main(){
  vec2 p=(uv*2.-1.)*lens;
  vec3 d=normalize(forward+right*p.x+up*p.y);
  vec3 c=skyRadiance(d)+sunDisc(d,sun,sunColor);
  for(int i=0;i<6&&spheres>.5;i++){
    vec3 at=forward*7.+right*(float(i)-2.5)*1.55*lens.x/1.1-up*2.75*lens.y/.62;
    float b=dot(d,at),s=b*b-dot(at,at)+.42;
    if(s<0.)continue;
    vec3 n=normalize(d*(b-sqrt(s))-at);
    if(i==4)c=shade(n,-d,vec3(1.),vec3(0.),1.);
    else if(i==5)c=shade(n,-d,vec3(.02),vec3(.08),.05);
    else c=shade(n,-d,vec3(0.),vec3(.95,.93,.9),float[4](0.,.15,.35,.7)[i]);
  }
  c*=exposure;
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  c=toDisplay(c);
  color=vec4(c+(ign(gl_FragCoord.xy,0.)-.5)/255.,1.);
}
`
const probeShader=environmentGLSL+`
in vec2 uv;out vec4 color;
uniform sampler2D normals;uniform float mode,rough;
void main(){
  vec3 n=texelFetch(normals,ivec2(gl_FragCoord.xy),0).xyz;
  color=vec4(mode<.5?skyIrradiance(n):envSpecular(n,rough),1.);
}
`
async function load(){
  const t0=performance.now()
  images=(await loadArt()).skies
  ctx=new RenderContext(gl,{skies:images})
  const t1=performance.now()
  environment=new Environment(ctx)
  const t2=performance.now()
  // The driver compiles in the background. In the game this wait falls into the loading screen.
  for(const name of ['unpack','halve','blur'])environment.filter[name].use()
  startup={loadMs:t1-t0,bitmaps:Object.values(images).every(i=>i instanceof ImageBitmap),constructorMs:t2-t1,
    compileWaitMs:performance.now()-t2}
  scene=ctx.screen(sceneShader,'scene')
  probe=ctx.screen(probeShader,'probe')
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  return {renderer:gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER),looks:Object.keys(skies),timer:!!timer,...startup}
}
const pause=ms=>new Promise(done=>setTimeout(done,ms))
async function time(id){
  gl.finish()
  const query=timer&&gl.createQuery()
  if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
  const t0=performance.now()
  environment.setLook(id,images[id])
  const cpu=performance.now()-t0
  if(query)gl.endQuery(timer.TIME_ELAPSED_EXT)
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  const total=performance.now()-t0
  let gpu=null
  if(query){
    for(let i=0;i<100&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE);i++)await pause(4)
    gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
  }
  return {mainThreadMs:cpu,gpuMs:gpu,untilDoneMs:total}
}
function readLevel(level){
  const width=2048>>level,height=width/2,data=new Float32Array(width*height*4)
  const fbo=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,environment.texture,level)
  gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,data)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.deleteFramebuffer(fbo)
  return {width,height,data}
}
// Texels of a small copy as directions with their share of the sphere.
function texels({width,height,data},step){
  const list=[]
  for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
    const sum=[0,0,0]
    for(let j=0;j<step;j++)for(let i=0;i<step;i++)for(let c=0;c<3;c++)sum[c]+=data[((y+j)*width+x+i)*4+c]
    const a=((x+step/2)/width-.5)*2*PI,p=(y+step/2)/height*PI,s=Math.sin(p)
    list.push([s*Math.sin(a),Math.cos(p),-s*Math.cos(a),s*(2*PI*step/width)*(PI*step/height),...sum.map(v=>v/step**2)])
  }
  return list
}
const fibonacci=count=>Array.from({length:count},(_,i)=>{
  const y=1-2*(i+.5)/count,a=(i+.5)*PI*(3-5**.5),r=Math.sqrt(1-y*y)
  return [r*Math.cos(a),y,r*Math.sin(a)]
})
// Asks the shader functions themselves for a list of directions.
function ask(directions,mode,rough=0){
  const data=new Float32Array(directions.length*4),t=gl.createTexture()
  directions.forEach((d,i)=>data.set(d,i*4))
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D,t)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,directions.length,1,0,gl.RGBA,gl.FLOAT,data)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  const target=ctx.target({colors:['rgba32f'],filter:'nearest'})
  target.resize(directions.length,1)
  target.bind()
  probe.use().tex('normals',t).set('mode',mode).set('rough',rough)
  environment.bind(probe)
  ctx.quad()
  const out=new Float32Array(directions.length*4)
  gl.readPixels(0,0,directions.length,1,gl.RGBA,gl.FLOAT,out)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  target.release()
  gl.deleteTexture(t)
  return directions.map((_,i)=>[...out.subarray(i*4,i*4+3)])
}
const luma=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722
const worst=(a,b)=>Math.max(...a.map((v,i)=>Math.max(...v.map((x,c)=>Math.abs(x/b[i][c]-1)))))

// Every number the task asks for, measured on the texture the game will read.
function check(id){
  environment.setLook(id,images[id])
  const top=readLevel(0),small=texels(top,8),{sun,sunColor,sh}=environment
  const normals=[...fibonacci(600),[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],sun]
  const brute=normals.map(n=>{
    const e=[0,0,0]
    for(const t of small){
      const f=(t[0]*n[0]+t[1]*n[1]+t[2]*n[2])*t[3]
      if(f>0)for(let c=0;c<3;c++)e[c]+=t[4+c]*f/PI
    }
    return e
  })
  const shader=ask(normals,0),script=normals.map(n=>skyIrradianceAt(sh,...n))
  const lit=brute.at(-1).map((v,c)=>v+sunColor[c])
  // The blurred copies against the full integral of the same lobe.
  const views=fibonacci(60),blur={}
  for(const rough of [roughnessAt(3),roughnessAt(4),roughnessAt(5),1]){
    const a2=rough**4,wanted=views.map(r=>{
      const sum=[0,0,0]
      let total=0
      for(const t of small){
        const nl=t[0]*r[0]+t[1]*r[1]+t[2]*r[2]
        if(nl<=0)continue
        const d=(1+nl)/2*(a2-1)+1,w=nl*t[3]/(d*d)
        total+=w
        for(let c=0;c<3;c++)sum[c]+=t[4+c]*w
      }
      return sum.map(v=>v/total)
    })
    const seen=ask(views,1,rough),errors=seen.map((v,i)=>Math.abs(luma(v)/luma(wanted[i])-1)).sort((a,b)=>a-b)
    blur['rough '+rough.toFixed(2)]={median:errors[30],worst:errors.at(-1)}
  }
  // Steps across the wrap-around and the start of the haze, next to the steps beside them.
  const at=(x,y)=>luma([0,1,2].map(c=>top.data[(y*2048+(x+2048)%2048)*4+c]))
  const column=x=>{let s=0;for(let y=40;y<1000;y++)s+=Math.abs(Math.log(at(x,y)/at(x+1,y)));return s/960}
  const row=y=>{let s=0;for(let x=0;x<2048;x++)s+=Math.abs(Math.log(at(x,y)/at(x,y+1)));return s/2048}
  const {skyRows}=skies[id].encoding
  let peak=0,low=Infinity
  for(let i=0;i<top.data.length;i+=4){const l=luma(top.data.subarray(i,i+3));peak=Math.max(peak,l);low=Math.min(low,l)}
  return {harmonics:{shaderWorst:worst(shader,brute),scriptWorst:worst(script,brute)},
    whiteFacingSun:luma(lit),sunShare:luma(sunColor)/luma(lit),blur,range:[low,peak],
    seam:{wrap:column(2047),beside:(column(2040)+column(8))/2,horizon:Math.max(row(skyRows-2),row(skyRows-1),row(skyRows)),
      above:Math.max(...Array.from({length:20},(_,i)=>row(skyRows-30+i)))},
    glError:gl.getError()}
}
function draw(id,{yaw=0,pitch=0,fov=63,w=1600,h=900,exposure=.42,spheres=1}={}){
  canvas.width=w;canvas.height=h
  environment.setLook(id,images[id])
  const a=yaw*PI/180,b=pitch*PI/180,t=Math.tan(fov*PI/360)
  const forward=[Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)],right=[Math.cos(a),0,Math.sin(a)]
  const up=[-Math.sin(a)*Math.sin(b),Math.cos(b),Math.cos(a)*Math.sin(b)]
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.viewport(0,0,w,h)
  gl.disable(gl.DEPTH_TEST)
  scene.use().set('right',right).set('up',up).set('forward',forward).set('sun',environment.sun)
    .set('sunColor',environment.sunColor).set('lens',[t*w/h,t]).set('exposure',exposure).set('spheres',spheres)
  environment.bind(scene)
  ctx.quad()
  return {right,up,forward,lens:[t*w/h,t]}
}
function shot(id,options){
  draw(id,options)
  return canvas.toDataURL('image/png').split(',')[1]
}
// A mirror ball seen from far away, filling the picture. Finds the sun in it
// and turns that spot back into a reflected direction, which must be the
// published one. Then the same for the photographed glow alone.
const ballShader=environmentGLSL+`
in vec2 uv;out vec4 color;
uniform vec3 right,up,view,sun,sunColor;uniform float disc;
void main(){
  vec2 p=uv*2.-1.;
  float r=dot(p,p);
  color=vec4(0.);
  if(r>=1.)return;
  vec3 d=reflect(view,right*p.x+up*p.y-view*sqrt(1.-r));
  color=vec4(envSpecular(d,0.)+disc*sunDisc(d,sun,sunColor),1.);
}
`
function mirror(id){
  environment.setLook(id,images[id])
  const {sun,sunColor}=environment,side=2400,ball=ctx.screen(ballShader,'ball')
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  // Look at the ball from the side, 60 degrees off the sun.
  const a=Math.atan2(sun[0],-sun[2])+PI/3,view=[-Math.sin(a),0,Math.cos(a)],right=unit(cross(view,[0,1,0])),up=cross(right,view)
  const target=ctx.target({colors:['rgba32f'],filter:'nearest'}),px=new Float32Array(side*side*4)
  target.resize(side,side)
  const find=(disc,share)=>{
    target.bind()
    gl.disable(gl.DEPTH_TEST)
    ball.use().set('right',right).set('up',up).set('view',view).set('sun',sun).set('sunColor',sunColor).set('disc',disc)
    environment.bind(ball)
    ctx.quad()
    gl.readPixels(0,0,side,side,gl.RGBA,gl.FLOAT,px)
    let top=0
    const sum=[0,0,0]
    for(let i=1;i<px.length;i+=4)top=Math.max(top,px[i])
    for(let y=0,i=1;y<side;y++)for(let x=0;x<side;x++,i+=4){
      if(px[i]<top*share)continue
      const u=(x+.5)/side*2-1,v=(y+.5)/side*2-1,w=Math.sqrt(1-u*u-v*v),n=right.map((_,k)=>right[k]*u+up[k]*v-view[k]*w)
      const f=2*dot(view,n)
      view.forEach((c,k)=>sum[k]+=(c-f*n[k])*px[i])
    }
    const seen=unit(sum)
    return {brightest:top,seen,degreesOff:Math.hypot(...seen.map((c,k)=>c-sun[k]))*180/PI}
  }
  const result={published:sun,highlight:find(1,.5),photographedGlow:find(0,.8)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  target.release()
  return result
}
const encode=array=>{
  let text='';const bytes=new Uint8Array(array.buffer)
  for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return btoa(text)
}
// The unpacked upper half as raw floats, for comparison with the original photograph.
function dump(id){
  environment.setLook(id,images[id])
  const {data}=readLevel(0),out=new Float32Array(2048*512*3)
  for(let i=0,o=0;o<out.length;i+=4,o+=3)out.set(data.subarray(i,i+3),o)
  return encode(out)
}
window.lab={ready:load(),time,check,shot,mirror,dump}
