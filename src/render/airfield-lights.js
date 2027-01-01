import {LIGHT} from '../game/areas/airfield-lights.js'
import {RUNWAYS} from '../game/airfield-plan.js'
import {environmentGLSL,dustShadeGLSL} from './modules.js'
import {frameBlock,mathGLSL} from './glsl.js'
import {hazeGLSL} from './volume-haze.js'

// The lights of the airport: three thousand points in one draw call. Each has a place
// and a kind, and the shader finds its colour for the place of the eye, as the lenses
// of the real ones do: a runway is white, and red towards its end, a threshold green
// for him who lands and red for him who leaves, and the four beside the touchdown
// zone turn from red to white with the angle at which they are seen. In the rain each
// has a second place in the list for its reflection on the wet ground.
const ROW=2048,ROWS=2,ROOM=ROW*ROWS
const FAR=2280,CHECKS=48                    // metres of view; lights looked at again in one picture
const [north,south]=RUNWAYS,f=v=>Number.isInteger(v)?v+'.':String(v)
const reach='const float HALO=2.6; // metres of glow in the air around a light\n'
const vertex=frameBlock+mathGLSL+environmentGLSL+hazeGLSL+dustShadeGLSL+reach+`
uniform sampler2D fieldLamps;
uniform vec2 fieldPower; // of the runways, of the lanes
uniform int fieldCount;
out vec2 at;
flat out vec4 shine; // colour, strength of the halo
flat out vec3 core;  // width of the hot point, its strength, 1 for a reflection
const vec3 WARM=vec3(1.,.87,.66),AMBERED=vec3(1.,.50,.09),RED=vec3(1.,.055,.025),GREEN=vec3(.05,1.,.36),BLUE=vec3(.06,.19,1.);
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  int i=gl_InstanceID;
  bool wet=i>=fieldCount;
  if(wet)i-=fieldCount;
  vec4 lamp=texelFetch(fieldLamps,ivec2(i%${ROW},i/${ROW}),0);
  int kind=int(lamp.w);
  float order=floor(fract(lamp.w)*8.+.5);
  if(kind==0)return;
  float power=kind<${LIGHT.LANE}?fieldPower.x:fieldPower.y;
  vec3 to=lamp.xyz-eye;
  float far=length(to),out_=sign(lamp.x)*(eye.x-lamp.x)/max(far,.1);
  if(power<=0.||far>${FAR}.)return;
  float rest=${f(north.x1)}-sign(to.x)*lamp.x,day=0.,strong=1.,halo=.006;
  vec3 tone=WARM;
  if(kind==${LIGHT.EDGE}){if(rest<600.)tone=AMBERED;strong=1.2;}
  else if(kind==${LIGHT.CENTRE}){if(rest<300.||rest<900.&&order>.5)tone=RED;strong=.7;}
  else if(kind==${LIGHT.THRESHOLD}){tone=out_>0.?GREEN:RED;strong=1.15;}
  else if(kind==${LIGHT.APPROACH}||kind==${LIGHT.ROW}){
    if(kind==${LIGHT.ROW})tone=RED;
    strong=mix(.05,1.9,smoothstep(.0,.35,out_));
    day=.5;halo=.011;
  }else if(kind==${LIGHT.FLASH}){
    // One after the other, from the sea towards the runway, twice a second.
    float phase=fract(time*1.6+abs(lamp.x)*.00125);
    strong=9.*exp(-sq((phase-.5)*22.))*smoothstep(.0,.3,out_);
    tone=vec3(.86,.93,1.);day=1.;halo=.03;
    if(strong<.02)return;
  }else if(kind==${LIGHT.PAPI}){
    float angle=degrees(atan(eye.y-lamp.y,max(1.,out_*far))),set=3.5-order*.3333;
    tone=mix(RED,vec3(1.,.93,.80),smoothstep(set-.045,set+.045,angle));
    strong=5.*smoothstep(.55,.9,out_);
    day=1.;halo=.02;
  }else if(kind==${LIGHT.STOP}){
    float runway=lamp.z<${f((north.z+south.z)/2)}?${f(north.z)}:${f(south.z)};
    tone=RED;strong=(lamp.z-runway)*(eye.z-lamp.z)>0.?1.3:.0;day=.35;
    if(strong<=0.)return;
  }else if(kind==${LIGHT.GUARD}){
    strong=2.2*smoothstep(-.25,.25,sin(time*4.4+order*PI));tone=AMBERED;day=.7;halo=.016;
  }else if(kind==${LIGHT.LANE}){tone=GREEN;strong=.55;}
  else{tone=BLUE;strong=.8;}
  // By day only those that warn or guide, all of them when it is dark under the clouds.
  float gloom=smoothstep(.35,.9,climate.y)*.6,lit=max(hour.x,max(day*(1.-hour.x)*.9,gloom*(1.-hour.x)));
  if(lit<=.01)return;
  // The eye is wide open at night, by day a lamp has to stand up to the sun.
  lit*=mix(9.,1.,hour.x);
  float pixel=2.*tanY*screen.w*far,wide=max(.13,pixel*1.05);
  float clear=exp(-hazeDepth(eye,lamp.xyz)*.7)*throughDust(eye,lamp.xyz);
  shine=vec4(tone*clear*lit*strong*power,halo*(1.+3.5*climate.z));
  core=vec3(wide,6.*min(1.,.045/(wide*wide)+.20),0.);
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  if(wet){
    // A streak on the wet ground, below the light and towards the eye.
    vec2 way=normalize(-to.xz+1e-4),side=vec2(-way.y,way.x);
    float flat_=length(to.xz),high=max(.4,eye.y-.26),low=max(.12,lamp.y-.26);
    float middle=flat_*low/(low+high),reach=min(flat_*.45,.8+flat_*.16);
    float broad=max(.16,pixel*1.6)+.0022*flat_;
    at=corner*vec2(2.5,1.);
    core=vec3(1.,.22*min(1.,.05/(broad*broad)+.16)*climate.z*smoothstep(60.,8.,eye.y),1.);
    vec2 p=lamp.xz+way*(middle+corner.y*reach)+side*corner.x*broad*2.5;
    gl_Position=viewProj*vec4(p.x,.275,p.y,1.);
    return;
  }
  float size=max(HALO,wide*3.);
  at=corner*size;
  gl_Position=viewProj*vec4(lamp.xyz+(rightDir*corner.x+upDir*corner.y)*size,1.);
}
`
const fragment=frameBlock+reach+`
uniform sampler2D gDepthMap;
in vec2 at;
flat in vec4 shine;
flat in vec3 core;
out vec4 color;
void main(){
  float d=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r,own=1./gl_FragCoord.w;
  float gap=d>=1.?9.:proj[3][2]/(proj[2][2]+d*2.-1.)-own;
  if(core.z>.5){
    float on=step(abs(gap),.12+own*.02);
    color=vec4(shine.rgb*core.y*on*exp(-at.x*at.x)*exp(-3.*at.y*at.y),0.);
    return;
  }
  float r=length(at),point=exp(-r*r/(core.x*core.x))*core.y*step(-.35-own*.002,gap);
  float window=max(0.,1.-r/HALO),halo=shine.a*window*window/(r+.12)*smoothstep(-2.5,2.,gap);
  color=vec4(shine.rgb*(point+halo),0.);
}
`

export class FieldLights{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.program(vertex,fragment,'airfield lights')
    this.data=new Float32Array(ROOM*4)
    this.release()
  }
  // The lights know the boxes and masts that carry them, and with them their whole city.
  release(){
    this.city=null
    this.lights=[]
    this.holders=[]
    this.next=0
  }
  enter(arena){
    this.city=arena.city
    this.lights=(arena.city.fieldLights??[]).slice(0,ROOM)
    this.next=0
    this.data.fill(0)
    if(!this.lights.length)return
    this.holders=this.lights.map(({owner})=>owner&&arena.structures?.list.find(s=>s.name===owner.name)?.ids.get(owner.id)||null)
    this.lights.forEach((_,i)=>this.set(i,true))
    const gl=this.ctx.gl
    gl.activeTexture(gl.TEXTURE0)
    if(!this.places){
      gl.bindTexture(gl.TEXTURE_2D,this.places=gl.createTexture())
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,ROW,ROWS)
      for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],
        [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
    }
    gl.bindTexture(gl.TEXTURE_2D,this.places)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,ROW,ROWS,gl.RGBA,gl.FLOAT,this.data)
  }
  set(i,shines){
    const {x,y,z,kind,order}=this.lights[i],o=i*4
    this.data[o]=x;this.data[o+1]=y;this.data[o+2]=z
    this.data[o+3]=shines?kind+order/8:0
  }
  // One goes out when what holds it falls or a crater opens below it.
  works(i,arena){
    const holder=this.holders[i],{prop}=this.lights[i]
    return prop?!prop.active:holder?holder.standing!==false:!(arena.streetHeight?.(this.lights[i])<-.1)
  }
  look(arena){
    const {gl}=this.ctx,n=this.lights.length
    for(let k=0;k<CHECKS;k++){
      const i=this.next=(this.next+1)%n,on=this.works(i,arena)
      if(on===this.data[i*4+3]>0)continue
      this.set(i,on)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D,this.places)
      gl.texSubImage2D(gl.TEXTURE_2D,0,i%ROW,Math.floor(i/ROW),1,1,gl.RGBA,gl.FLOAT,this.data,i*4)
    }
  }
  render(frame,g,target,parts){
    const {arena,look}=frame
    if(this.city!==arena.city)this.enter(arena)
    const n=this.lights.length
    if(!n)return
    const {eye}=frame,away=Math.hypot(Math.max(0,Math.abs(eye.x)-1900),Math.max(0,740-eye.z,eye.z-1400),eye.y)
    if(away>FAR)return
    const [runways,lanes]=arena.airfield?.power??[1,1]
    if(runways+lanes<=0)return
    this.look(arena)
    const {ctx}=this,{gl,empty}=ctx,wet=look.climate[2]>.05&&eye.y<60
    ctx.mark('airfield lights')
    target.bind()
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE)
    const p=this.program.use()
    for(const part of parts)part.bind(p)
    p.tex('fieldLamps',this.places).tex('gDepthMap',g.depth)
    p.set('fieldPower',runways,lanes)
    p.set('fieldCount',n)
    gl.bindVertexArray(empty)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,wet?n*2:n)
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
}
