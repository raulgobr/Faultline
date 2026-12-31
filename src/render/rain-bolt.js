import {lightAt} from '../game/weather-strike.js'
import {frameBlock,mathGLSL} from './glsl.js'
import {environmentGLSL,hazeGLSL} from './modules.js'

// Lightning: the channel itself, and its light on city, clouds and wet streets.
// The simulation knows two ends, a number and an age. Everything between them
// is worked out by the graphics card, piece by piece, and only while it glows.
const MAIN=110,TWIGS=16,TWIG=20 // pieces of the channel, branches, pieces of each
const PIECES=MAIN+TWIGS*TWIG
const GROW=.034               // seconds from the clouds to the ground: two pictures
const GONE=.75                // seconds until the channel has faded
const HEIGHT=.45              // the light comes from this far up the channel
const NOWHERE={x:0,y:-900,z:0}

// For the lighting pass. Needs cityLightGLSL and the light of a lamp, litBy().
export const flashGLSL=`
uniform vec4 boltPlace;       // where the light of the flash comes from, and how much
const vec3 FLASH_TINT=vec3(.80,.88,1.08);
// The clouds shine from inside, most of all around the channel.
vec3 flashSky(vec3 d,vec3 clouds){
  float near=max(dot(d,normalize(boltPlace.xyz+vec3(0.,60.,0.)-eye)),0.),up=smoothstep(-.12,.12,d.y);
  float glow=.5+1.4*pow(near,3.)+5.*pow(near,22.);
  return (clouds*1.6+FLASH_TINT*.045)*(boltPlace.w*glow*up);
}
// Whether houses stand between a place in the street and the channel.
float flashFree(vec3 p,vec3 way,float reach){
  if(quality<.5)return .5;
  vec3 o=vec3(p.x-CITY_ORIGIN.x,p.y+.05,p.z-CITY_ORIGIN.y);
  return cityTrace(o,way,reach,40,true).side==0?1.:0.;
}
`

const channel=`
uniform vec3 boltFrom,boltTo;
uniform vec4 boltLook;        // seed, share that has grown, light, length
// Kinks in the way of the current: straight pieces between random points.
vec3 kink(float x,float seed){
  float i=floor(x);
  vec3 a=vec3(hash12(vec2(i,seed)),hash12(vec2(i+.37,seed+5.1)),hash12(vec2(seed+9.7,i)));
  vec3 b=vec3(hash12(vec2(i+1.,seed)),hash12(vec2(i+1.37,seed+5.1)),hash12(vec2(seed+9.7,i+1.)));
  return mix(a,b,x-i)*2.-1.;
}
vec3 jag(float t,float len,float seed){
  vec3 sum=vec3(0.);
  float size=len*.085,often=3.7;
  for(int i=0;i<5;i++){
    sum+=kink(t*often+seed*.013,seed+float(i)*17.)*size;
    size*=.5;often*=2.35;
  }
  return sum*vec3(1.,.4,1.);
}
// The channel leaves the clouds anywhere, but it ends where it struck.
vec3 mainAt(float t){return mix(boltFrom,boltTo,t)+jag(t,boltLook.w,boltLook.x)*min(1.,(1.-t)*4.5);}
vec3 twigAt(int k,float s){
  float n=float(k),h=hash12(vec2(n,boltLook.x)),g=hash12(vec2(boltLook.x+3.,n)),t=.1+.72*(n+h)/${TWIGS}.;
  float len=boltLook.w*(1.-t*.6)*(.12+.3*g*g),turn=6.2831853*hash12(vec2(n+31.,boltLook.x));
  vec3 way=normalize(normalize(boltTo-boltFrom)+vec3(cos(turn),.1,sin(turn))*(.55+.6*h));
  return mainAt(t)+way*len*s+jag(s,len*1.3,boltLook.x+n*7.)*sqrt(s);
}
`
const vertex=frameBlock+mathGLSL+environmentGLSL+hazeGLSL+channel+`
flat out vec4 piece;          // length, core, halo, strength
flat out vec2 screenA,screenAlong;
out float deep;
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  piece=vec4(1.);screenA=screenAlong=vec2(0.);deep=1.;
  int id=gl_InstanceID;
  vec3 a,b;
  float strong=1.,t;
  if(id<${MAIN}){
    t=float(id)/${MAIN}.;
    a=mainAt(t);b=mainAt(t+1./${MAIN}.);
  }else{
    int k=(id-${MAIN})/${TWIG};
    float s=float(id-${MAIN}-k*${TWIG})/${TWIG}.;
    t=.1+.72*(float(k)+hash12(vec2(float(k),boltLook.x)))/${TWIGS}.+s*.2;
    a=twigAt(k,s);b=twigAt(k,s+1./${TWIG}.);
    strong=mix(.42,.05,s)*(.4+.6*hash12(vec2(float(k)+77.,boltLook.x)));
  }
  if(t>boltLook.y)return;
  vec3 ahead=cross(upDir,rightDir);
  float za=dot(a-eye,ahead),zb=dot(b-eye,ahead);
  if(min(za,zb)<1.)return;
  // Pixels: ends of the piece, and how wide its light spreads.
  vec2 lens=vec2(tanX,tanY),size=screen.xy*.5;
  vec2 pa=vec2(dot(a-eye,rightDir),dot(a-eye,upDir))/(za*lens)*size,pb=vec2(dot(b-eye,rightDir),dot(b-eye,upDir))/(zb*lens)*size;
  float metre=size.y/(tanY*za),core=max(.2*metre*mix(.55,1.,strong),.8),halo=max(2.4*metre,3.);
  vec2 way=pb-pa;
  float len=max(length(way),1e-3);
  way/=len;
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 q=pa+way*mix(-2.6*halo,len+2.6*halo,corner.x)+vec2(-way.y,way.x)*(corner.y*2.-1.)*2.6*halo;
  float clear=exp(-hazeDepth(eye,a)*.55);
  piece=vec4(len,core,halo,strong*clear*boltLook.z*min(1.,.2*metre*4./core+.35));
  screenA=pa+size;
  screenAlong=way;
  deep=mix(za,zb,corner.x);
  gl_Position=vec4(q/size,0.,1.);
}`
const fragment=frameBlock+`
flat in vec4 piece;
flat in vec2 screenA,screenAlong;
in float deep;
uniform sampler2D gDepthMap;
out vec4 color;
float bell(float x){return tanh(1.19*clamp(x,-3.5,3.5));}
// Light of a straight piece spread by a soft lens. Neighbours add up without a
// bead at the joint.
float spread(vec2 q,float wide){
  float across=dot(q,vec2(-screenAlong.y,screenAlong.x))/wide,u=dot(q,screenAlong);
  return exp(-across*across)*.5*(bell(u/wide)-bell((u-piece.x)/wide));
}
void main(){
  float d=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r;
  if(d<1.&&proj[3][2]/(proj[2][2]+d*2.-1.)<deep)discard;
  vec2 q=gl_FragCoord.xy-screenA;
  float core=spread(q,piece.y),halo=spread(q,piece.z);
  color=vec4((vec3(26.,29.,34.)*core+vec3(.34,.42,.74)*halo)*piece.w,0.);
}`

export class Lightning{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.program(vertex,fragment,'lightning')
    this.place=new Float32Array(4)
    this.look=new Float32Array(4)
    this.tried=false
  }
  // Light on the city, bound by the lighting pass.
  bind(p){return p.set('boltPlace',this.place)}
  update(weather){
    const {place}=this,light=weather?.flash??0
    if(!(light>0)){place[3]=0;return}
    const {from,to}=weather.bolt
    place[0]=to.x+(from.x-to.x)*HEIGHT;place[1]=to.y+(from.y-to.y)*HEIGHT;place[2]=to.z+(from.z-to.z)*HEIGHT
    place[3]=light
  }
  // Blended into the lit image, so that the lens glow and the wet street of the
  // next picture have it as well. The particles know how to draw into that image
  // alone, without the depth that the shader reads.
  render(g,weather,particles,image){
    const bolt=weather?.bolt
    if(!(bolt?.struck&&bolt.age<GONE)){
      if(this.tried)return
      this.tried=true // once in the first picture, see Rain.rehearse()
      particles.attach(image)
      return this.draw(g,NOWHERE,NOWHERE,[0,-1,0,1],1)
    }
    const {from,to,age,seed,power}=bolt,{look}=this
    look[0]=seed
    look[1]=age/GROW
    look[2]=Math.max(lightAt(age),.8*Math.exp(-age/.16))*(.5+.5*power)
    look[3]=from.distanceTo(to)
    particles.attach(image)
    this.draw(g,from,to,look,PIECES)
  }
  draw(g,from,to,look,count){
    const {ctx}=this,gl=ctx.gl
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE)
    gl.bindVertexArray(ctx.empty)
    this.program.use().tex('gDepthMap',g.depth).set('boltFrom',from.x,from.y,from.z).set('boltTo',to.x,to.y,to.z).set('boltLook',look)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
}
