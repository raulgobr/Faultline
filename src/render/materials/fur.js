import {STROKES} from '../../game/wildlife-coats.js'
import {KIND} from '../glsl.js'

// The coat of an animal. Its colours are strokes of a brush on the body at rest,
// see src/game/wildlife-coats.js, so that one shader paints a deer and a bear.
// Hair lies along `lay`. Up close it is made of layers with gaps.
export const furGLSL=`
struct Hide{vec3 colour,tip;float wet,ticks,streak;};
vec4 row(int i){return texelFetch(coats,ivec2(i,kind),0);}
Hide hideAt(vec3 p){
  vec4 a=row(0),b=row(1),c=row(2);
  Hide h=Hide(a.rgb,b.rgb,0.,a.a,b.a);
  // No two animals have quite the same marks.
  vec4 wave=grain3(p*c.y+seed*7.);
  vec3 at=vec3(abs(p.x),p.yz)+(wave.yzw)*c.z;
  int count=int(c.x);
  for(int i=0;i<count;i++){
    vec4 o=row(3+i*3),r=row(4+i*3),paint=row(5+i*3);
    vec3 d=at-o.xyz;
    float s=sin(o.w),k=cos(o.w);
    d.yz=vec2(k*d.y+s*d.z,k*d.z-s*d.y);
    float m=1.-smoothstep(1.-r.w,1.+r.w,length(d/r.xyz));
    if(m<=0.)continue;
    float wet=step(1.5,paint.a),amount=m*(paint.a-wet);
    h.colour=mix(h.colour,paint.rgb,amount);
    h.tip=mix(h.tip,paint.rgb*1.25,amount);
    h.wet=mix(h.wet,wet,amount);
    h.ticks*=1.-amount*.6;
  }
  return h;
}
// Noise drawn out along the hair: streaks that follow the body around every bend.
vec4 streaks(vec3 p,float size,float long_){
  vec4 sum=vec4(0.);
  for(int i=0;i<4;i++)sum+=grain3((p+lay*long_*(float(i)-1.5)/3.)/size);
  return vec4((sum.x*.25-.5)*1.75+.5,sum.yzw*.42);
}
bool furSurface(inout Surface s,float px){
  Hide h=hideAt(local);
  float near=resolved(.0065,px),mid=resolved(.018,px);
  if(layer>0.){
    // The gaps between the hairs grow towards their tips.
    if(h.wet>.5)return false;
    vec3 root=local-lay*hairs*layer*.35;
    float hair=grain3(root*420.+seed).x*.62*near+grain3(root*150.+seed*3.).x*(1.-.62*near);
    float bald=layer*.92+.06;
    if(hair<.24+.5*bald+(ign(gl_FragCoord.xy,frameIndex)-.5)*.12)return false;
  }
  // Short hair lies smooth, long hair falls in locks.
  float lock=mix(.0052,.0115,smoothstep(.014,.045,hairs));
  vec4 tuft=streaks(local+seed,lock,lock*3.4),cloud=grain3(local*9.+seed*5.);
  float fine=near>.02?streaks(local*1.7-seed,.0032,.018).x-.5:0.,t=tuft.x-.5;
  vec3 c=mix(h.colour,h.tip,clamp(.25+.6*layer+t*.5*mid+fine*.5*near,0.,1.));
  // Single hairs with dark and light rings make a grizzled coat.
  float tick=grain3(local*vec3(210.)+seed).x-.5;
  c*=1.+h.ticks*(tick*1.5*resolved(.013,px)+t*.7*mid);
  c*=.88+.24*cloud.x;
  c*=1.+h.streak*(t*1.1*mid+fine*1.1*near);
  float facing=clamp(dot(s.normal,V),0.,1.);
  s.albedo=clamp(c,vec3(.006),vec3(.8));
  s.ao=mix(open,1.,.25+.5*layer)*(1.-.35*max(-t,0.)*mid)*(hairs>.004?mix(.72,1.,max(layer,1.-near)):1.);
  s.rough=.78-.1*h.streak;
  s.f0=.034;
  relief(s,(tuft.yzw*.30*mid*h.streak-lay*.22*resolved(.05,px))*(1.-h.wet));
  // The outline glows a little where the light comes through the tips.
  s.albedo+=s.albedo*.55*pow(1.-facing,3.)*(1.-h.wet);
  if(h.wet>0.){
    vec4 pore=grain3(local*900.);
    s.rough=mix(s.rough,.2+.12*pore.x,h.wet);
    s.f0=.034;
    relief(s,pore.yzw*.10*h.wet*resolved(.0022,px));
  }
  return true;
}
// Large and dark, with a pupil that lies across in a deer and stands in a fox.
void eyeOf(inout Surface s){
  vec4 iris=row(2+${STROKES}*3+1),shape=row(2+${STROKES}*3+2);
  vec3 d=normalize(localN);
  float side=sign(d.x);
  vec2 at=vec2(d.z*sqrt(1.-shape.w*shape.w)+abs(d.x)*shape.w,d.y-.05);
  float r=length(at),pupil=length(at/shape.xy);
  vec3 c=mix(iris.rgb*(.65+.7*grain3(vec3(at*46.,seed)).x),vec3(.004),1.-smoothstep(.9,1.08,pupil));
  c=mix(c,vec3(.012,.009,.008),smoothstep(shape.z,shape.z+.08,r));
  // The lid shades it and falls shut now and then.
  float lid=at.y-(1.-blink*1.9);
  if(lid>0.||at.y<-1.02+blink*.5){Hide h=hideAt(local);s.albedo=h.colour*.7;return;}
  s.albedo=c*mix(1.,.45,smoothstep(.1,.75,at.y));
  s.rough=.045;
  s.f0=.04;
  // At night the back of the eye sends the light back to whoever it looks at.
  float shine=hour.x*smoothstep(.2,.7,dot(s.normal,V))*(1.-smoothstep(.85,1.1,r));
  if(shine>.02){s.emit=mix(vec3(.30,.62,.34),iris.rgb*2.5,.4)*shine*1.4;s.kind=${KIND.MOVING};}
}
void earOf(inout Surface s,float px){
  vec4 inner=row(2+${STROKES}*3+3);
  vec4 hair=streaks(local+seed,.006,.03);
  s.albedo=inner.rgb*(.62+.5*open)*(1.+(hair.x-.5)*.9*resolved(.012,px));
  relief(s,hair.yzw*.3*resolved(.012,px));
}
// Antlers are brown and furrowed with pale tips, hooves and claws dark and smooth.
void hornOf(inout Surface s,float px){
  vec4 dark=row(2+${STROKES}*3+4),pale=row(2+${STROKES}*3+5);
  vec4 g=grain3(local*vec3(95.,26.,95.)+seed),fine=grain3(local*430.);
  float high=smoothstep(dark.a,dark.a+.5,local.y+g.x*.12),beam=step(dark.a,local.y);
  s.albedo=mix(dark.rgb,pale.rgb,high*beam*(.35+.65*smoothstep(.45,.75,g.x)));
  if(beam<.5)s.albedo=mix(dark.rgb,pale.rgb,pale.a*smoothstep(.02,.0,local.y)*.5);
  s.albedo*=.82+.36*fine.x;
  s.rough=mix(.42,.62,beam);
  s.f0=.045;
  s.ao=open;
  relief(s,(g.yzw*vec3(1.,.3,1.)*.45*beam+fine.yzw*.1)*resolved(.012,px));
}
`
