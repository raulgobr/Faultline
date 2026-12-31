import {frameBlock,mathGLSL,surfaceGLSL} from './glsl.js'
import {cityMapGLSL} from './city-light-glsl.js'

// What a storm blows through the street: leaves, sheets of paper and now and
// then an umbrella that somebody lost. The number of a thing and the metres
// that the wind has come give its place, so the processor has no part in it.
// They are drawn into the geometry buffers and get the light of everything else.
export const THINGS=46
const VERTICES=30             // of an umbrella. A leaf leaves most of them out
const BOX=46                  // metres of street that come round again and again

const vertex=frameBlock+mathGLSL+cityMapGLSL+`
uniform vec2 blown;           // metres that the wind has come so far
uniform vec3 gale;            // direction of the wind, share of a storm
uniform float now;
out vec3 w;
flat out vec4 tint;           // colour, kind: 0 leaf, 1 paper, 2 umbrella
out vec2 at;
mat3 turned(vec3 a,float r){
  float s=sin(r),c=cos(r);
  vec3 t=(1.-c)*a;
  return mat3(t.x*a+vec3(c,s*a.z,-s*a.y),t.y*a+vec3(-s*a.z,c,s*a.x),t.z*a+vec3(s*a.y,-s*a.x,c));
}
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  w=vec3(0.);tint=vec4(0.);at=vec2(0.);
  float n=float(gl_InstanceID);
  vec4 h=vec4(hash22(vec2(n*7.13,3.1)),hash22(vec2(5.7,n*3.77)));
  if(h.w>gale.z)return;
  bool brolly=gl_InstanceID==0,paper=!brolly&&h.z>.72;
  if(gl_VertexID>=(brolly?${VERTICES}:12))return;
  // Things lie still for a moment, slide, and are off again with the next gust.
  float pace=brolly?.5:mix(.42,.95,h.y),beat=now*mix(.5,1.1,h.x)+h.z*40.;
  float hop=max(0.,sin(beat)+.45*sin(beat*2.3+1.))*(brolly?.35:mix(.35,2.6,h.z*h.x));
  vec2 xz=eye.xz+mod(vec2(h.x,h.y)*${BOX}.+blown*pace+vec2(-gale.y,gale.x)*sin(beat*.7)*1.6-eye.xz+${BOX/2}.,${BOX}.)-${BOX/2}.;
  ivec2 cell=ivec2(floor(xz-CITY_ORIGIN));
  bool known=all(greaterThanEqual(cell,ivec2(0)))&&all(lessThan(cell,ivec2(CITY_SPAN_XZ)));
  float roof=known?texelFetch(cityHeight,cell,0).r:0.;
  // Neither through walls nor over the water.
  if(roof>1.5||roof<-1.)return;
  vec3 p=vec3(xz.x,roof+.05+hop,xz.y);
  float far=distance(p,eye);
  if(far<.8||far>${BOX/2}.)return;
  float size=(brolly?.52:paper?.14:mix(.035,.055,h.y))*smoothstep(${BOX/2}.,${BOX/2-5}.,far);
  if(size<far*tanY*screen.w*(brolly?1.:.7))return;
  vec3 q;
  if(brolly){
    // Eight panels of cloth around a point, and a stick.
    int panel=gl_VertexID/3,k=gl_VertexID%3;
    if(panel<8){
      float a=float(panel+(k==2?1:0))*.7853982;
      q=k==0?vec3(0.,.42,0.):vec3(cos(a),0.,sin(a));
      at=vec2(k==0?0.:1.,float(panel&1));
    }else{
      vec2 c=vec2(gl_VertexID==25||gl_VertexID==27||gl_VertexID==28,gl_VertexID>=26&&gl_VertexID!=27);
      q=vec3((c.x-.5)*.035,mix(.4,-1.05,c.y),0.);
      at=vec2(-1.,0.);
    }
  }else{
    // Two squares with a fold between them that opens and closes.
    int k=gl_VertexID%6,half_=gl_VertexID/6;
    vec2 c=vec2(k==1||k==2||k==4,k==2||k==4||k==5);
    float x=(float(half_)+c.x)-1.,fold=.55*sin(beat*3.1+h.x*9.);
    q=vec3(x*cos(fold),abs(x)*sin(fold),(c.y*2.-1.)*(paper?1.35:mix(.75,.35,abs(x))));
    at=vec2(x,c.y);
  }
  float airborne=min(hop*2.5,1.);
  vec3 axis=normalize(vec3(h.x-.5,.25,h.y-.5)+vec3(-gale.y,0.,gale.x)*.9);
  mat3 m=turned(axis,brolly?1.7+.5*sin(beat*1.3):beat*mix(1.,5.,airborne)*airborne+h.z*6.*airborne)*turned(vec3(0.,1.,0.),h.w*50.+beat*.4);
  w=p+m*(q*size)+vec3(0.,brolly?.32:.01,0.);
  vec3 leaf=mix(mix(vec3(.30,.20,.045),vec3(.34,.10,.03),h.y),vec3(.10,.15,.035),step(.6,h.x));
  tint=vec4(brolly?vec3(.022,.024,.032):paper?mix(vec3(.36,.345,.305),vec3(.25,.255,.25),h.x):leaf,brolly?2.:paper?1.:0.);
  gl_Position=viewProj*vec4(w,1.);
}`
const fragment=frameBlock+mathGLSL+surfaceGLSL+`
in vec3 w;
flat in vec4 tint;
in vec2 at;
void main(){
  vec3 N=normalize(cross(dFdx(w),dFdy(w)));
  if(dot(N,eye-w)<0.)N=-N;
  vec3 c=tint.rgb;
  if(tint.w==1.){
    // Four columns of small print under a headline, grey from a few steps away.
    vec2 q=vec2(at.x*.5+.5,at.y),column=vec2(fract(q.x*4.),floor(q.y*46.));
    float fine=fwidth(q.y*46.),line=step(.42,fract(q.y*46.))*step(column.x,.62+.3*hash12(column+floor(q.x*4.)*7.));
    line=mix(line,.45,smoothstep(.3,1.,fine))*step(.1,column.x);
    float ink=q.y>.88?step(.1,q.x)*step(q.x,.8)*step(.9,q.y)*step(q.y,.96):q.y>.05?line:0.;
    c*=1.-.5*ink;
  }
  else if(tint.w==0.)c*=.75+.5*smoothstep(.25,.05,abs(at.y-.5));
  else if(at.x<0.)c=vec3(.3);
  writeSurface(Surface(c,tint.w==2.?.5:.62,0.,.04,N,vec3(0.),1.,4));
}`

export class Litter{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.program(vertex,fragment,'litter')
    this.gale=new Float32Array(3)
    this.tried=false
  }
  // Into the geometry buffers that are bound now.
  render(weather,map,now){
    const storm=weather?.storm??0,gl=this.ctx.gl
    if(!storm&&this.tried)return
    this.tried=true
    const {gale}=this,wind=weather?.wind,speed=wind?Math.hypot(wind.x,wind.z)||1:1
    gale[0]=wind?wind.x/speed:1;gale[1]=wind?wind.z/speed:0;gale[2]=storm
    map.bind(this.program.use())
    this.program.set('gale',gale).set('blown',weather?.drifted.x??0,weather?.drifted.z??0).set('now',now)
    gl.disable(gl.CULL_FACE)
    gl.bindVertexArray(this.ctx.empty)
    gl.drawArraysInstanced(gl.TRIANGLES,0,VERTICES,storm?THINGS:1)
    gl.enable(gl.CULL_FACE)
  }
}
