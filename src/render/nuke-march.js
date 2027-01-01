import {frameBlock,mathGLSL} from './glsl.js'
import {environmentGLSL} from './modules.js'
import {hazeGLSL} from './volume-haze.js'
import {visorGLSL} from './visor.js'
import {nukeBodyGLSL,nukeGLSL} from './nuke-shape.js'

// Marches the great cloud at half size and steadies it over time. Sun and sky
// light it from outside, its own fire from within.
export const rayGLSL=`
vec3 viewRay(vec2 st){vec2 p=st*2.-1.;return cross(upDir,rightDir)+rightDir*(p.x*tanX)+upDir*(p.y*tanY);}
`
// Distance of the scene at half size, nearest and farthest of four in turn, so
// that both sides of an edge survive. The sky is far away.
export const farShader=()=>frameBlock+`
uniform sampler2D gDepthMap;out float far;
float metres(float d){return d>=1.?1e5:proj[3][2]/(proj[2][2]+d*2.-1.);}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),last=ivec2(screen.xy)-1;
  vec4 d;
  for(int i=0;i<4;i++)d[i]=texelFetch(gDepthMap,min(p*2+ivec2(i&1,i>>1),last),0).r;
  far=metres(((p.x+p.y)&1)==0?min(min(d.x,d.y),min(d.z,d.w)):max(max(d.x,d.y),max(d.z,d.w)));
}`

export const LEVELS=[{steps:46,coarse:2,fine:0},{steps:84,coarse:1.15,fine:1},{steps:150,coarse:.72,fine:1}]
export const marchShader=({steps,coarse,fine})=>frameBlock+mathGLSL+environmentGLSL+hazeGLSL+visorGLSL+nukeBodyGLSL+rayGLSL+`
in vec2 uv;
layout(location=0) out vec4 cloud;  // light, share of the scene that shows through
layout(location=1) out float reach; // distance that stands for this pixel
uniform sampler2D farMap;
const float COARSE=${coarse.toFixed(2)};
const float LEE=10.;         // metres to the neighbour that throws a shade
float inside;                // 1 for an eye in the middle of the dust: it thins out so that one can play

vec3 local(vec3 p){vec3 q=p-site;q.xz-=leanAt(q.y);return q;}
// Height of the dust at the foot: a mound in the middle and a wall that rolls out.
float footHigh(float r){
  float rim=(r-baseR*.88)/(baseR*.15);
  return baseY*(.42+.80*exp(-rim*rim))+44.*exp(-r*r/15000.);
}
// Metres of clear air at least, for long steps.
float clearance(vec3 p,vec3 q,float r,float ground){
  float up=p.y-ground,least=headAway(q,r)-(veil>0.?.60:.46)*tubeR;
  if(stemMass>0.)least=min(least,max(r-stemWide(q.y)*1.45,q.y-stemTop-14.));
  if(dustMass>0.)least=min(least,max(r-baseR*1.14,(up-footHigh(r)*1.85)*.8));
  if(frontMass>0.){
    float d=length(p.xz-site.xz);
    least=min(least,max(max(frontR-300.-d,d-frontR-6.),(up-60.)*.7));
  }
  if(domeMass>0.)least=min(least,abs(length(p-site)-frontR*.94)-17.);
  return least;
}
// Way to the stronger lamp of the two, the ball or the sun.
vec3 lampWay(vec3 p){
  vec3 way=firePlace-p;
  float far=dot(way,way);
  return normalize(way*inversesqrt(far)*(fireLight.g/(far+fireR*fireR)+.002)+sun*sunColor.g*sunOn);
}
void add(inout Air a,float dense,float hot,float crease,float lee,vec3 tone){
  float all=a.dense+dense;
  if(dense<=0.)return;
  float k=dense/all;
  a.tone=mix(a.tone,tone,k);a.crease=mix(a.crease,crease,k);a.lee=mix(a.lee,lee,k);a.hot=max(a.hot,hot);a.dense=all;
}
Air airAt(vec3 p,vec3 q,float r,float ground,float lod){
  Air a=Air(0.,0.,1.,0.,vec3(.5));
  float up=p.y-ground;
  float body=headAway(q,r)/tubeR;
  if(body<.5){
    vec4 n=rolled(q,r,lod,${fine.toFixed(1)});
    float lump=n.r*.57+n.g*.28+n.b*.15,rough=mix(.42,1.05,smoothstep(0.,.8,crust));
    float d=clamp((-body+(lump-.60-.42*torn)*rough)*tubeR/mix(8.,34.,torn),0.,1.);
    // The rind cools first. Where two folds meet one sees deeper, into the fire.
    float deep=-body,cool=smoothstep(.12,3.4,age),hot=kelvin*mix(1.,mix(.60,.38,crust)+.78*smoothstep(-.06,.85,deep)+.62*(.60-lump),cool);
    vec3 rind=mix(vec3(.17,.115,.08),vec3(.80,.775,.75),smoothstep(8.,48.,age));
    add(a,d*mix(.062,.010,torn)*mix(1.,.8,crust),hot,smoothstep(.30,.80,lump),0.,rind);
  }
  // Damp air that the head lifts freezes to a smooth cap above it.
  if(veil>0.&&body<.62&&q.y>coreY){
    // Two thin sheets, streaked along the hull.
    float bend=(textureLod(noise,q*.0021,1.).a-.5)*.10,away=crownAway(q,r)/tubeR-bend,over=(q.y-coreY)/tubeR;
    float one=(away-.17)/.030,two=(away-.29)/.022,thin=smoothstep(.25,.95,over)*(.55+.9*textureLod(noise,vec3(q.x,q.y*.3,q.z)*.006,1.).b);
    if(two<3.)add(a,.030*veil*thin*(exp(-one*one)+.45*exp(-two*two)*smoothstep(.6,1.1,over)),0.,1.,0.,vec3(.97));
  }
  float wide=stemWide(q.y);
  if(stemMass>0.&&r<wide*1.5&&q.y<stemTop+20.){
    float turn=q.y*.0035-climb*.0021,c=cos(turn),s=sin(turn);
    vec3 at=vec3(c*q.x-s*q.z,(q.y-climb)*.80,s*q.x+c*q.z)/112.,k=lampWay(p)*LEE;
    float lump=folds(at,lod);
    float d=clamp((1.-r/wide+(lump-.60-.3*torn)*1.6)*wide/mix(7.,12.,torn),0.,1.)*smoothstep(stemTop+16.,stemTop-34.,q.y+(lump-.5)*60.);
    float hot=kelvin*(.36+.42*exp(-q.y/70.)*embers+.30*smoothstep(.6,0.,r/wide)*(1.-crust*.6));
    // It ends in the head, without a lid.
    d*=smoothstep(-.42,.02,body+(lump-.6)*.5);
    add(a,d*.085*stemMass,hot,smoothstep(.28,.80,lump),d>0.?leeOf(at+vec3(c*k.x-s*k.z,k.y*.80,s*k.x+c*k.z)/112.,lump,lod):0.,mix(vec3(.36,.29,.22),vec3(.58,.53,.47),smoothstep(20.,90.,age)));
  }
  if(dustMass>0.&&r<baseR*1.16&&up<footHigh(r)*1.95){
    // The folds grow with the ring and turn over as they run out.
    float wet=wetAt(p.xz);
    float grow=430./baseR,high=footHigh(r);
    vec3 at=vec3(q.x*grow,up*1.15+r*.20-boil*30.,q.z*grow)/132.;
    float lump=folds(at,lod);
    // The large folds make its height. Small ones alone would float above it as crumbs.
    float d=clamp((1.-up/high+(mix(bulk,lump,.38)-.60)*2.7-.8*max(up/high-1.,0.))*high/4.,0.,1.)*smoothstep(baseR*1.06,baseR*.92,r+(lump-.5)*baseR*.20)*step(-2.,up);
    d*=mix(1.,smoothstep(.44,.66,lump),.75*smoothstep(baseR*.3,baseR*.8,r)*(1.-exp(-age/14.)));
    float flame=embers*exp(-r*r/26000.)*(1.-smoothstep(4.,46.,up))*smoothstep(.42,.74,textureLod(noise,at*4.3-vec3(0.,age*.35,0.),lod+.5).g);
    vec3 k=lampWay(p)*LEE;
    k=vec3(k.x*grow,k.y*1.15+dot(k.xz,q.xz)/max(r,1.)*.20,k.z*grow)/132.;
    add(a,d*mix(.155,.070,wet)*mix(1.,.30,inside)*dustMass,1950.*flame,smoothstep(.28,.80,lump),d>0.?leeOf(at+k,lump,lod):0.,mix(vec3(.54,.465,.375),vec3(.74,.745,.74),wet*.85));
  }
  if(frontMass>0.){
    vec2 from=p.xz-site.xz;
    float white,d=frontDense(p,from,length(from),ground,lod,white);
    add(a,d,0.,.8,0.,mix(vec3(.50,.43,.34),vec3(.92,.95,.97),white));
  }
  if(domeMass>0.&&up>0.){
    vec3 o=p-site;
    float far=length(o),off=(far-frontR*.94)/13.;
    if(abs(off)<1.4){
      // Layers of damp air lie flat, and there is little of it high up.
      vec4 n=textureLod(noise,vec3(o.x,o.y*4.5,o.z)*.0021,lod),m=textureLod(noise,vec3(o.x,o.y*2.6,o.z)*.0105+n.a*.12,lod+1.);
      float wave=n.a*.40+m.b*.28+m.r*.32,high=o.y/far;
      add(a,.026*domeMass*exp(-off*off*2.2)*(.22+.78*smoothstep(.33,.70,wave))*smoothstep(8.,75.,p.y+(n.r-.5)*110.)*mix(1.,.30,smoothstep(.45,.95,high)),0.,1.,0.,vec3(.96));
    }
  }
  return a;
}
// Optical depth towards the sun: the folds close by, then the bulk of the head,
// of the stem and of the dust as smooth bodies.
float towardsSun(vec3 p,vec3 at,float r0,float body,float up,float lod){
  float sum=0.,sigma=mix(.050,.009,torn);
  if(body<1.7){
    vec3 q=local(p+sun*.13*tubeR);
    float r=length(q.xz),b=headAway(q,r)/tubeR;
    if(b<.45){
      vec4 n=rolled(q,r,lod+1.,0.);
      sum+=clamp((-b+(n.r*.75+n.g*.25-.60-.42*torn)*1.)*4.,0.,1.)*.22*tubeR;
    }
    q=local(p+sun*.44*tubeR);
    sum+=clamp(.20-headAway(q,length(q.xz))/tubeR*1.8,0.,1.)*.42*tubeR;
    q=local(p+sun*1.10*tubeR);
    sum+=clamp(.15-headAway(q,length(q.xz))/tubeR*1.6,0.,1.)*.85*tubeR;
    q=local(p+sun*2.3*tubeR);
    sum+=clamp(.10-headAway(q,length(q.xz))/tubeR*1.4,0.,1.)*1.2*tubeR;
    sum*=sigma;
  }else sum=3.4*headShade(p,0.);
  if(body<.06)return sum;
  // Straight through the stem, as far as it is as high as the ray.
  if(stemMass>0.){
    float flat_=max(length(sun.xz),.2),w=stemWide(at.y)*1.04,b=dot(at.xz,sun.xz)/flat_,h=b*b-r0*r0+w*w;
    if(h>0.){
      h=sqrt(h);
      float near=max(-b-h,0.),far=max(-b+h,0.);
      sum+=(far-near)/flat_*.021*stemMass*smoothstep(stemTop,stemTop-40.,at.y+near/flat_*sun.y);
    }
  }
  if(dustMass>0.&&r0<baseR)sum+=max(footHigh(r0)*.9-up,0.)/max(sun.y,.2)*.017*dustMass;
  return sum;
}
bool span(vec3 dir,float limit,out float from,out float to){
  // Two upright cylinders in one: foot and front around the site, and the head.
  float wide=max(baseR*1.22,max(frontMass>0.?frontR+6.:0.,domeMass>0.?frontR:0.)),top=max(coreY+tubeR*1.5,domeMass>0.?frontR:0.);
  vec2 lean=leanAt(coreY+tubeR);
  wide=max(wide,(ringR+tubeR)*1.5+length(lean));
  vec2 o=eye.xz-site.xz;
  float a=max(dot(dir.xz,dir.xz),1e-7),b=dot(o,dir.xz),root=b*b-a*(dot(o,o)-wide*wide);
  if(root<=0.)return false;
  root=sqrt(root);
  float slope=abs(dir.y)<1e-5?1e-5:dir.y,low=(-6.-eye.y)/slope,high=(max(top,420.)-eye.y)/slope;
  from=max(max((-b-root)/a,min(low,high)),.3);
  to=min(min((-b+root)/a,max(low,high)),limit);
  return to>from;
}
void main(){
  readNuke();
  // Once the shell of damp air has passed the eye, its far side would be no more than a veil.
  domeMass*=smoothstep(frontR*.98,frontR*1.25,distance(eye,site));
  vec3 ray=viewRay(uv);
  float stretch=length(ray),limit=texelFetch(farMap,ivec2(gl_FragCoord.xy),0).r*stretch,from,to;
  vec3 dir=ray/stretch;
  cloud=vec4(0.,0.,0.,1.);reach=4e4;
  if(!span(dir,limit,from,to))return;
  float dither=ign(gl_FragCoord.xy,quality>.5?frameIndex:0.),pixel=tanY*screen.w*4.;
  pixel*=.42;
  float c=dot(dir,sun),phase=.62+.55*pow(max(c,0.),5.)+.16*c*c;
  vec3 skyUp=skyIrradiance(vec3(0.,1.,0.)),skyDown=skyIrradiance(vec3(0.,-1.,0.)),skyHere=skyIrradiance(normalize(vec3(-dir.x,.25,-dir.z))),beam=sunColor*sunOn;
  vec3 core=heatLight(kelvin*.86),sum=vec3(0.);
  inside=smoothstep(baseR*1.20,baseR*.95,length(eye.xz-site.xz))*smoothstep(75.,30.,eye.y);
  float fade=mix(60.,150.,inside);
  float clear=1.,t=from+dither*5.*COARSE,far=0.,weight=0.,shade=0.,shadeAt=-1e4,cold=airLeft(uv);
  for(int i=0;i<${steps}&&t<to&&clear>.012;i++){
    vec3 p=eye+dir*t,q=local(p);
    float r=length(q.xz),ground=groundAt(p.xz),gap=clearance(p,q,r,ground);
    float metres=COARSE*clamp(3.4+t*.0062,3.8,14.);
    if(gap>metres){t+=max(gap*.78,metres);continue;}
    float lod=clamp(log2(t*pixel),0.,4.);
    Air a=airAt(p,q,r,max(ground,-3.6),lod);
    // Whoever stands in the dust still sees the street around him.
    a.dense*=rest*mix(.08,1.,smoothstep(10.,fade,t));
    if(a.dense>.0004){
      float soft=clamp((to-t)*.12+.15,0.,1.),gone=1.-exp(-a.dense*metres*soft*mix(cold,1.,smoothstep(1300.,2000.,a.hot)));
      float body=headAway(q,r)/tubeR,up=p.y-ground;
      if(t-shadeAt>metres*1.6){shade=beam.g>.004?towardsSun(p,q,r,body,up,lod):0.;shadeAt=t;}
      float high=clamp((q.y-coreY)/tubeR*.5+.5,0.,1.);
      float direct=exp(-shade)*.86+.26*exp(-shade*.22)+.05,crease=mix(.34,1.08,a.crease);
      // Below the head one looks up into its shade.
      float under=smoothstep(.2,-.9,(q.y-coreY)/tubeR)*step(120.,coreY)*smoothstep(ringR+tubeR*1.1,ringR*.6,r);
      // One sees the side that faces the eye. Before a bright evening sky it is dark.
      vec3 sky=mix(skyDown*.9,mix(skyHere,skyUp,.15+.45*high),mix(.35,high,step(q.y,1e4)*smoothstep(60.,240.,coreY)))*mix(1.,.38,under)*crease;
      // Fire: from the core, and from what burns on the ground below.
      vec3 fire=core*exp(-clamp(1.+body,0.,3.)*2.7)*.55+warmth*mix(.35,1.1,a.crease)*(1.+.35*a.lee)*(exp(-max(q.y,0.)/210.)*exp(-r*r/90000.)*1.25+.32*under*exp(-coreY/900.));
      if(sparkle>0.)fire+=vec3(.62,.74,1.)*sparkle*1.7*exp(-distance(p,sparkPlace)/52.);
      // The ball itself is a lamp for all matter around it.
      vec3 way=firePlace-p;
      fire+=fireLight/(dot(way,way)+fireR*fireR)*smoothstep(-.05,.7,body)*.80*mix(.16,1.,a.crease*a.crease)*(1.-.72*a.lee);
      vec3 light=a.tone*(beam*phase*direct*crease*(1.-.80*a.lee)+sky*.95*(1.-.28*a.lee)+fire*(body<.3?mix(.55,1.,1.-a.crease):.8));
      light+=heatLight(a.hot);
      float part=clear*gone;
      sum+=part*light;far+=part*t;weight+=part;
      clear*=1.-gone;
      t+=metres;
    }else t+=max(metres,gap*.7);
  }
  if(weight<=.0005)return;
  if(clear<.014)clear=0.;
  float middle=far/weight,air=exp(-hazeDepth(eye,eye+dir*middle));
  sum=sum*air+(hazeSky(dir)+hazeSun(dir)*.55)*(1.-air)*(1.-clear);
  cloud=vec4(min(sum,vec3(4e3)),clear);
  reach=mix(min(limit,4e4),middle,smoothstep(0.,.2,weight));
}
`
// Blends with the pictures before. The cloud grows quickly at first: then the
// new picture counts for more.
export const steadyShader=()=>frameBlock+rayGLSL+nukeGLSL+`
in vec2 uv;
uniform sampler2D current,currentReach,history;
uniform vec2 keep;          // share of the new picture, 1 when there is no history
// Since the last picture:
uniform vec4 earlier;       // height and radius of the head and radius of the foot then, how far the ring has turned
uniform vec4 moved;         // drift then, metres that the folds have boiled up and the stem has climbed
out vec4 color;
// Where the matter at p was when the last picture was made: the ring turns, the
// head climbs and swells, the foot spreads, the wind takes all of it along.
vec3 cameFrom(vec3 p){
  vec3 q=p-site;
  float y=max(q.y,0.),head=earlier.y/max(ringR+tubeR,1.);
  q.xz-=leanAt(y);
  float r=length(q.xz);
  vec2 u=vec2(r-ringR,q.y-coreY),way=q.xz/max(r,.01);
  float far2=dot(u,u)/(tubeR*tubeR),inside=smoothstep(2.2,1.2,far2);
  if(inside>0.){
    float a=earlier.w*inside/(.8+.5*far2)*smoothstep(0.,.5*(ringR+tubeR),r),c=cos(a),s=sin(a);
    u=vec2(c*u.x-s*u.y,s*u.x+c*u.y-moved.z*inside);
    q=vec3(way.x*(ringR+u.x),coreY+u.y,way.y*(ringR+u.x));
  }else if(r<110.)q.y-=moved.w*smoothstep(110.,70.,r);
  y=max(q.y,0.);
  q.xz*=mix(earlier.z/max(baseR,1.),head,smoothstep(50.,170.,y));
  q.y=y<coreY?y*earlier.x/max(coreY,1.):earlier.x+(y-coreY)*head;
  float k=clamp(q.y/600.,0.,1.35);
  q.xz+=moved.xy*k*k;
  return q+site;
}
void main(){
  readNuke();
  ivec2 px=ivec2(gl_FragCoord.xy),last=textureSize(current,0)-1;
  vec4 now=texelFetch(current,px,0),low=now,high=now,mean=vec4(0.);
  for(int i=0;i<9;i++){
    vec4 c=texelFetch(current,clamp(px+ivec2(i%3-1,i/3-1),ivec2(0),last),0);
    low=min(low,c);high=max(high,c);mean+=c/9.;
  }
  if(keep.y>.5){color=mix(now,mean,.75);return;}
  vec3 p=eye+normalize(viewRay(uv))*texelFetch(currentReach,px,0).r;
  vec4 q=prevViewProj*vec4(now.a<.98?cameFrom(p):p,1.);
  vec2 st=q.xy/q.w*.5+.5;
  if(q.w<=0.||any(lessThan(st,vec2(0.)))||any(greaterThan(st,vec2(1.)))){color=mix(now,mean,.75);return;}
  vec4 old=clamp(textureLod(history,st,0.),low-.002,high+.002);
  color=mix(old,now,keep.x);
}
`
// Depth of the scene in which the dense part of the cloud counts as a surface.
// Where it is half clear, dots of it do, and the temporal filter mixes them.
export const behindShader=()=>frameBlock+mathGLSL+rayGLSL+`
in vec2 uv;
uniform sampler2D gDepthMap,cloudMap,reachMap;
out float depth;
void main(){
  depth=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r;
  float clear=textureLod(cloudMap,uv-jitter.xy*.5,0.).a;
  if(clear>.12+.8*ign(gl_FragCoord.xy,frameIndex))return;
  float z=max(texelFetch(reachMap,ivec2(uv*vec2(textureSize(reachMap,0))),0).r/length(viewRay(uv)),.5);
  depth=min(depth,(proj[3][2]/z-proj[2][2]+1.)*.5);
}
`
