import {frameBlock,mathGLSL,brdfGLSL,readGLSL} from './glsl.js'
import {environmentGLSL} from './modules.js'
import {hazeGLSL} from './volume-haze.js'
import {cityMapGLSL} from './city-light-glsl.js'
import {waterLightGLSL} from './water-light.js'
import {heatGLSL} from './particles-heat.js'
import {visorGLSL} from './visor.js'
import {nukeGLSL} from './nuke-shape.js'
import {rayGLSL} from './nuke-march.js'

// The finished picture of the city becomes the picture of a city below a great
// explosion: its light with hard, moving shadows on everything solid, the bay
// that mirrors it, the shell of dense air that bends what lies behind it, the
// shade and the brown air under the cloud, the cloud itself and the flash.
export const lightShader=({rays,near})=>frameBlock+mathGLSL+brdfGLSL+readGLSL+environmentGLSL+hazeGLSL+cityMapGLSL+waterLightGLSL+heatGLSL+visorGLSL+nukeGLSL+rayGLSL+`
in vec2 uv;
out vec4 color;
uniform sampler2D lit,cloudMap,farMap,shadeMap;
uniform sampler3D noise;

// The shock wave. Its limb bends the light most, because one looks along it.
vec2 shell(vec3 dir,float far,out float glint){
  glint=0.;
  vec3 o=eye-site;
  float b=dot(o,dir),h=b*b-dot(o,o)+frontR*frontR;
  if(frontMass<=0.||h<=0.)return vec2(0.);
  h=sqrt(h);
  vec2 sum=vec2(0.);
  for(int i=0;i<2;i++){
    float t=i==0?-b-h:-b+h;
    if(t<1.||t>far)continue;
    vec3 p=o+dir*t,n=p/frontR;
    if(p.y<-4.)continue;
    float graze=abs(dot(n,dir)),k=.0019/(graze+.085)*frontMass*smoothstep(1.,40.,t);
    sum+=vec2(dot(n,rightDir)/tanX,dot(n,upDir)/tanY)*k;
    glint+=exp(-graze*11.)*smoothstep(0.,.05,graze)*frontMass*(.12+.88*exp(-frontR/330.));
  }
  return sum;
}
// Whether the fire can be seen from a point: hills, houses, and then whatever
// stands close by on the screen. Every pixel asks for another spot of the fire,
// and the temporal filter makes a soft shadow of the answers.
float fireFree(vec3 p,vec3 N,vec3 L,float far,float wide,vec2 dice){
  mat3 m=basisAround(L);
  float a=dice.x*6.2831853,r=sqrt(dice.y)*wide*.42;
  vec3 way=normalize(L+(m[0]*cos(a)+m[1]*sin(a))*r);
  way.y=max(way.y,.012);
  float until=max(far-fireR,1.),free=1.;
  if(until>80.)for(int i=0;i<${rays};i++){
    float k=(float(i)+dice.y)/${rays}.,t=until*k*k+8.;
    float over=p.y+way.y*t-groundAt(p.xz+way.xz*t);
    free=min(free,smoothstep(-1.2,.6,over+.02*t));
    if(free<=0.)return 0.;
  }
  vec3 q=p+N*.45,o=vec3(q.x-CITY_ORIGIN.x,q.y+.05,q.z-CITY_ORIGIN.y);
  if(cityTrace(o,way,until,${near?52:34},true).side!=0)return 0.;
  ${near?`// People, cars, trees and posts are not on the map of the houses.
  float away=distance(p,eye);
  if(away<220.){
    vec3 ahead=cross(upDir,rightDir),from=p+N*(.02+away*.0012);
    float reach=min(18.,1.2+away*.16);
    for(int i=0;i<14;i++){
      float k=(float(i)+dice.x)/14.,t=reach*k*k+.03;
      vec4 c=viewProj*vec4(from+way*t,1.);
      vec2 st=c.xy/c.w*.5+.5;
      if(any(lessThan(st,vec2(0.)))||any(greaterThan(st,vec2(1.))))break;
      float d=textureLod(gDepthMap,st,0.).r;
      if(d<.0325||d>=1.)continue;
      float gap=c.w-viewDistance(d);
      if(gap>.03+t*.02&&gap<.5+t*.35)return 0.;
    }
  }`:''}
  return free;
}
// Share of sunlight that finds its way past the cloud, as a shadow that lies on
// the land and drifts away with it.
float sunLeft(vec3 p){
  if(sun.y<.05||torn>=1.)return 1.;
  float lump=textureLod(noise,vec3(p.x+sun.x*600.,age*.6,p.z+sun.z*600.)/310.,1.).r-.6;
  vec2 s=normalize(sun.xz+1e-5),o=p.xz-site.xz;
  float along=-dot(o,s),aside=abs(o.x*s.y-o.y*s.x),y=along*sun.y/max(length(sun.xz),.05);
  float stem=along>0.&&y<coreY?smoothstep(62.,30.,aside+lump*40.)*stemMass:0.;
  return 1.-.93*max(headShade(p,lump),stem*(1.-torn));
}
// Mirror image of the cloud in the bay: where the mirrored ray reaches it, look
// the place up in the finished image of it.
vec4 mirrored(vec3 p,vec3 R,vec2 dice,float rough){
  vec2 axis=site.xz+leanAt(coreY)*.8-p.xz;
  float s=length(axis)/max(length(R.xz),.15);
  vec4 c=cleanViewProj*vec4(p+R*s,1.);
  if(c.w<=0.||dot(axis,R.xz)<0.)return vec4(0.,0.,0.,1.);
  vec2 st=c.xy/c.w*.5+.5+(dice-.5)*vec2(.25,1.)*rough*.5;
  float over=max(st.y-.995,0.);
  st.y=min(st.y,.995);
  if(st.x<0.||st.x>1.||st.y<0.)return vec4(0.,0.,0.,1.);
  return mix(vec4(0.,0.,0.,1.),textureLod(cloudMap,st,0.),smoothstep(.5,.0,over));
}
// Land close by hides the cloud and the sky from the water below the quay.
float mirrorOpen(vec3 p,vec3 R){
  float open=1.,t=4.;
  for(int i=0;i<4;i++){
    open=min(open,smoothstep(-1.5,-.2,p.y+R.y*t-groundAt(p.xz+R.xz*t)));
    t*=2.5;
  }
  return open;
}
// The path of light on the water, as wide as the fire is.
float glitter(vec3 p,vec3 V,vec3 N,vec3 L,float a,float wide){
  vec3 H=normalize(V+L);
  float zh=max(dot(H,N),.02),zv=max(dot(V,N),.02),a2=a*a+wide*wide*.18+6e-5,off=(1.-zh*zh)/(zh*zh*a2);
  if(off>12.)return 0.;
  float mirror=.02+.98*pow(1.-max(dot(V,H),0.),5.),mean=mirror*exp(-off)/(4.*a2*zv*zh*zh*zh*zh);
  mean/=1.+waterHidden(zv,a)+waterHidden(max(dot(L,N),.02),a);
  return min(mean*mix(1.,glints(p.xz,length(eye-p)*2.*tanY*screen.w*inversesqrt(max(V.y,.02)),60.),.4),60.);
}
vec3 onSolid(Pixel p,bool hand,vec3 V,vec2 dice,vec3 before){
  vec3 sum=vec3(0.),d=firePlace-p.world;
  float far=max(length(d),1.),wide=clamp(fireR/far,0.,.96),nv=clamp(abs(dot(p.normal,V)),.02,1.),a=max(p.rough*p.rough,.0025);
  vec3 L=d/far,power=fireLight/(far*far+fireR*fireR*.35);
  bool water=p.kind==5;
  if(max(power.r,power.g)>.002){
    float nl=dot(p.normal,L),face=p.kind==1?.35+.65*abs(nl):clamp((nl+wide*.7)/(1.+wide*.7),0.,1.);
    if(face>0.||water){
      // Dots of noise would show on the glitter of water, so it gets a plain edge.
      float free=hand?1.:fireFree(p.world,p.kind==1?L:p.normal,L,far,wide,water?vec2(.5,.2):dice);
      vec3 light=power*free;
      sum+=p.albedo*light*face;
      if(water)sum+=light*glitter(p.world,V,p.normal,L,a,wide)*p.f0.g*50.;
      else if(nl>0.){
        float alpha=clamp(a+wide*.5,0.,1.);
        vec3 H=normalize(V+L);
        sum+=light*fresnel(p.f0,max(dot(V,H),0.))*min(ggxD(max(dot(p.normal,H),0.),alpha)*ggxV(nv,nl,alpha)*PI*nl,40.);
      }
    }
    // The glowing sky above fills the shadows a little.
    sum+=p.albedo*power*.075*p.ao*(.6+.4*p.normal.y);
  }
  if(water){
    vec3 R=waterRay(V,p.normal,a);
    vec4 seen=mirrored(p.world,R,dice,p.rough);
    float share=seen.a<1.?mirrorOpen(p.world,R)*waterMirror(nv,a)*p.f0.g*50.:0.;
    if(share>0.){
      // Of the sky in the water no more can go than there is, and all its colours alike.
      vec3 sky=max(envSpecular(R,p.rough)*(1.-seen.a)*share,1e-5),left=before/sky;
      sum+=seen.rgb*share-sky*min(1.,.85*min(left.r,min(left.g,left.b)));
    }
  }
  // Glass that melted out of the ground, and embers.
  float r=distance(p.world.xz,site.xz);
  if(embers>0.&&r<250.&&p.world.y<26.&&!water){
    vec3 s=vec3(p.world.x,p.world.y*1.4,p.world.z);
    vec4 n=textureLod(noise,s*.021,0.),k=textureLod(noise,s*.083+n.a*.2,0.);
    float vein=smoothstep(.20,.02,abs(n.b-.5))*.55+smoothstep(.46,.2,k.g)*.6,close=1.-smoothstep(28.,250.,r+(n.r-.5)*90.);
    sum+=heatLight((680.+1050.*close)*(.62+.45*vein)*mix(.75,1.,embers))*close*embers*(.35+.65*vein)*smoothstep(.3,.8,p.normal.y);
  }
  // The cloud stands in front of the sun.
  float gone=1.-(hand?1.:sunLeft(p.world));
  if(gone>.003){
    float share=texelFetch(shadeMap,ivec2(gl_FragCoord.xy),0).r*max(dot(p.normal,sun),0.);
    vec3 less=p.albedo*sunColor*share*gone+before*gone*.16;
    sum-=min(less,before*.88);
  }
  return sum;
}
// Smoke that spreads over the land: a low, wide bank and a layer high up. Both
// are soft bodies whose sum along a straight path has a closed form.
float bank(vec3 from,vec3 to,vec3 middle,vec3 size){
  vec3 a=(from-middle)/size,b=(to-from)/size;
  float bb=max(dot(b,b),1e-8),k=sqrt(bb),x=dot(a,b)/k;
  return exp(x*x-dot(a,a))*.8862*(errorCurve(k+x)-errorCurve(x))/k*distance(from,to);
}
void main(){
  readNuke();
  ivec2 px=ivec2(gl_FragCoord.xy);
  vec3 ray=viewRay(uv);
  float depth=texelFetch(gDepthMap,px,0).r,stretch=length(ray),glint;
  vec3 dir=ray/stretch;
  bool sky=depth>=1.,hand=depth<.0325;
  float far=sky?6e3:hand?.6:viewDistance(depth)*stretch;
  vec2 bend=shell(dir,far,glint);
  if(hand){bend=vec2(0.);glint=0.;}
  vec4 base=dot(bend,bend)>0.?textureLod(lit,clamp(uv+bend,.001,.999),0.):texelFetch(lit,px,0);
  vec3 c=base.rgb,end=eye+dir*far;
  vec2 dice=vec2(ign(gl_FragCoord.xy,frameIndex),ign(gl_FragCoord.yx+31.7,frameIndex*1.7+5.));
  float cold=airLeft(uv);
  if(!sky){
    Pixel p=readPixel(px);
    if(hand)p.world=eye+dir*.5;
    c+=onSolid(p,hand,-dir,dice,base.rgb)*exp(-hazeDepth(eye,p.world))*base.a;
  }
  // The rim of the shell: compressed, damp air.
  c+=(c*.35+(skyIrradiance(vec3(0.,1.,0.))*.35+sunColor*.10)*mix(.5,1.,climate.z))*min(glint,1.4)*cold;
  // Brown air under and around the cloud.
  if(smog>0.){
    float wide=520.+age*1.6;
    vec3 low=site+vec3(drift.x*.12,34.,drift.y*.12),top=site+vec3(drift.x*.9,560.,drift.y*.9);
    float a=bank(eye,end,low,vec3(wide,95.,wide))*.00135,b=bank(eye,end,top,vec3(1150.,190.,1150.))*.00135;
    vec3 around=skyIrradiance(vec3(0.,1.,0.))*.55+sunColor*sunOn*.17;
    vec3 left=exp(-(a+b)*smog*cold*vec3(.72,1.,1.42));
    vec3 glow=warmth*exp(-distance(eye+dir*min(far,length(site-eye)),site)/420.)*.30;
    c=c*left+(around*vec3(.74,.53,.31)+glow+warmth*.020)*(1.-left);
  }
  // Light of the fire on the air itself.
  vec3 o=firePlace-eye;
  float b=dot(o,dir),h=sqrt(max(dot(o,o)-b*b,0.)+fireR*fireR*.25+400.);
  float air=(atan((far-b)/h)+atan(b/h))/h*(hazeAt(60.)*.5+.000035)*.25*exp(-h/420.)*(.25+.75*smoothstep(-.1,1.,b*inversesqrt(dot(o,o)+1.)));
  vec3 shine=fireLight*air*cold;
  // No star can be seen through air that glows.
  if(sky&&hour.x>0.)c=mix(c,min(c,envSpecular(dir,.4)*1.3),hour.x*smoothstep(.004,.06,luma(shine)));
  c+=shine;
  // The cloud. At an edge of the scene only samples from the same side count.
  vec2 q=(uv-jitter.xy*.5)*vec2(textureSize(cloudMap,0))-.5,f=fract(q);
  ivec2 corner=ivec2(floor(q)),last=textureSize(cloudMap,0)-1;
  vec4 body=vec4(0.);
  float total=0.,z=min(sky?1e5:viewDistance(depth),1e5);
  for(int i=0;i<4;i++){
    ivec2 at=clamp(corner+ivec2(i&1,i>>1),ivec2(0),last);
    vec2 side=mix(1.-f,f,vec2(i&1,i>>1));
    float s=texelFetch(farMap,at,0).r,w=(side.x*side.y+.002)/(.02+abs(s-z)/min(s,z));
    body+=texelFetch(cloudMap,at,0)*w;total+=w;
  }
  body=hand?vec4(0.,0.,0.,1.):body/total;
  c=c*body.a+body.rgb;
  c=c*gain+vec3(1.,.985,.95)*flash;
  color=vec4(min(max(c,0.),vec3(6e4)),base.a*body.a);
}
`
