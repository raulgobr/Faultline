import {facadeLayoutGLSL} from './facade-layout.js'
import {facadeRoomsGLSL} from './facade-rooms.js'
import {facadeWeatherGLSL} from './facade-weather.js'
import {facadeTrimGLSL} from './facade-trim.js'
import {facadeWallsGLSL} from './facade-walls.js'
import {facadeDamageGLSL} from './facade-damage.js'
import {facadeStreetGLSL} from './facade-street.js'
import {facadeOpenGLSL} from './facade-open.js'
import {facadeFireGLSL} from './facade-fire.js'
import {facadeCloseGLSL,facadePiecesGLSL} from './facade-close.js'

// Building facades, material ids 10 to 15. One flat panel is resolved into
// layers along the line of sight: the wall, the sides of the window recess,
// frames and bars, the pane, blinds and a room. Every layer knows the exact
// share of the pixel it fills, so the sum stays right at any distance.
const compose=`
vec3 sumAlbedo,sumNormal;
float sumF0,sumGloss,sumWeight,sumGrazing,sumOpen,sumShade,sumLost;
// How strongly a surface mirrors at a shallow angle, beyond its f0. This is
// the second term of envBRDF in glsl.js.
float grazing(float rough,float nv){
  vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
  return 1.04*(min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y)+r.w;
}
void put(float part,Surface m,float shade,float nv){
  sumAlbedo+=part*m.albedo;
  sumNormal+=part*m.normal;
  sumF0+=part*m.f0;
  float weight=part*m.f0*m.f0;
  sumWeight+=weight;
  sumGloss+=weight*m.rough;
  sumGrazing+=part*grazing(m.rough,nv);
  sumOpen+=part*m.ao;
  sumShade+=part*shade;
}
void begin(){
  sumAlbedo=sumNormal=vec3(0.);
  sumF0=sumGloss=sumWeight=sumGrazing=sumOpen=sumShade=sumLost=0.;
}
void finish(inout Surface s,Site a,float nv){
  if(sumLost>0.){
    // Clear glass has left the sums. What stays stands for the whole pixel.
    float k=1./max(1.-sumLost,.02);
    sumAlbedo*=k;sumF0*=k;sumWeight*=k;sumGloss*=k;sumGrazing*=k;sumOpen*=k;sumShade*=k;
  }
  s.albedo=sumAlbedo;
  s.normal=normalize(sumNormal);
  s.f0=sumF0;
  s.ao=sumOpen;
  // The glossiest part decides how sharp the reflection is. Where masonry
  // fills most of the pixel, roughness rises until the shallow-angle
  // reflection carries no more light than the parts did.
  s.rough=sumGloss/max(sumWeight,1e-6);
  if(grazing(s.rough,nv)>sumGrazing*1.02){
    float lo=s.rough,hi=1.;
    for(int i=0;i<3;i++){float r=.5*(lo+hi);if(grazing(r,nv)>sumGrazing)lo=r;else hi=r;}
    // A straight line through the last interval. Steps would show as rings.
    float from=grazing(lo,nv),to=grazing(hi,nv);
    s.rough=mix(lo,hi,clamp((from-sumGrazing)/max(from-to,1e-5),0.,1.));
  }
  if(a.light.z>.02&&sumShade>.01){
    if(sumShade>.5&&s.kind==0)s.kind=6;
    else s.albedo*=1.-.7*sumShade;
  }
}
`
const storey=`
// Paint or bronze of the window frames, one kind per building.
vec3 frameColour(Site a){
  float dice=a.luck.w,other=a.luck.z;
  if(a.family==BRICKWORK)return dice<.42?vec3(.60,.58,.52):dice<.62?vec3(.045,.05,.05):dice<.82?vec3(.05,.085,.065):vec3(.16,.05,.035);
  if(a.family==CURTAIN)return dice>.5?vec3(.33):vec3(.045,.05,.055);
  if(a.family==STONE||a.family==DECO)return other<.35?vec3(.075,.058,.042):other<.62?vec3(.17,.20,.18):vec3(.44,.41,.34);
  return vec3(.06,.055,.05)+.12*step(.6,other);
}
void facadeStorey(inout Surface s,Site a){
  Layout l=facadeLayout(a);
  // Clearer panes than daylight behind them needs, and none quite plumb, so
  // that blinds and mirror images tell the windows apart from the street.
  l.pass*=a.family==CURTAIN?1.1:1.24;
  l.tilt*=1.3;
  vec2 span=vec2(a.width/l.count,4.),cell=vec2(uv.x*l.count,uv.y),spot=fract(cell)*span;
  vec2 h=a.h*vec2(l.count,1.),hm=h*span;
  vec2 size=vec2(span.x-2.*l.pier,l.head-l.sill),mid=vec2(.5*span.x,.5*(l.head+l.sill));
  // A close-up has real reveals. Its panes lie where they are, and nothing is
  // drawn into the depth once more.
  float recess=closeUp()?0.:l.recess;
  vec2 p=spot-mid,slope=a.ray.xy/a.ray.z,shift=slope*recess,rear=p+shift;
  // Turned normals next to a pane make the pane look rough in the pixels
  // around it, so the sides of a recess are flat once they are that thin.
  float pixel=2.*max(h.x,h.y),near=1.-smoothstep(.12,.45,pixel),turned=1.-smoothstep(.03,.1,pixel);
  float nv=clamp(dot(N,V),.02,1.);

  // Interval of the wall plane through which the glass plane is visible.
  vec2 edge=.5*size-l.frame;
  vec2 lo=max(-.5*size,-.5*size-shift),hi=min(.5*size,.5*size-shift);
  vec2 lo2=max(-.5*size,-edge-shift),hi2=min(.5*size,edge-shift);
  vec2 open,seen,clear;
  open.x=share(p.x/span.x,size.x/span.x,h.x);
  seen.x=share((p.x-.5*(lo.x+hi.x))/span.x,max(hi.x-lo.x,0.)/span.x,h.x);
  clear.x=share((p.x-.5*(lo2.x+hi2.x))/span.x,max(hi2.x-lo2.x,0.)/span.x,h.x);
  float windows;
  if(l.strip){
    open.y=seen.y=1.;
    windows=share(rear.y/span.y,size.y/span.y,h.y);
    clear.y=share(rear.y/span.y,2.*edge.y/span.y,h.y);
  }else{
    open.y=share(p.y/span.y,size.y/span.y,h.y);
    seen.y=share((p.y-.5*(lo.y+hi.y))/span.y,max(hi.y-lo.y,0.)/span.y,h.y);
    clear.y=share((p.y-.5*(lo2.y+hi2.y))/span.y,max(hi2.y-lo2.y,0.)/span.y,h.y);
    windows=1.;
  }
  float bars=1.,lights=l.panes/(2.*edge.x);
  if(l.panes>1.5)bars*=share((rear.x+edge.x)*lights-.5,1.-2.*l.bar*lights,hm.x*lights);
  if(l.rail>0.)bars*=1.-band(rear.y+mid.y-l.rail,.034,hm.y);
  float mouth=open.x*open.y,back=seen.x*seen.y,glass=min(clear.x*clear.y*bars,back);
  float panel=l.strip?back*(1.-windows):0.,trim=max(back-glass-panel,0.),side=max(mouth-back,0.),wall=1.-mouth;

  // Where the sun reaches inside the recess.
  // The caps of a glass wall stand out from it and shade the panes as well.
  vec2 slant=a.light.xy/max(a.light.z,.05),beam=rear+slant*(recess+(l.strip&&recess>0.?.07:0.));
  float sunny=over(.5*size.x-abs(beam.x),hm.x)*(l.strip?1.:over(.5*size.y-abs(beam.y),hm.y));
  vec2 gap=.5*size-abs(rear);
  float cavity=mix(.5,1.,smoothstep(0.,1.5*l.recess,l.strip?gap.x:min(gap.x,gap.y)));
  if(recess==0.)cavity=1.;
  cavity=mix(.85,cavity,near);

  begin();
  vec3 emit=vec3(0.);
  Surface m=s;
  if(wall+side>.002){
    facadeWall(m,a,l,spot,span,hm);
    put(wall,m,0.,nv);
    if(side>.002){
      // The ray met the side of the recess before it reached the glass.
      vec2 to=(.5*size-sign(slope)*p)/max(abs(slope),1e-4);
      bool jamb=l.strip||to.x<to.y;
      float deep=clamp(jamb?to.x:to.y,0.,recess);
      vec2 q=p+slope*deep+slant*deep;
      float lit=over(.5*size.x+.002-abs(q.x),hm.x)*(l.strip?1.:over(.5*size.y+.002-abs(q.y),hm.y));
      vec3 inward=jamb?-sign(slope.x)*a.along:-sign(slope.y)*a.up;
      m.normal=normalize(mix(N,inward,turned*.96)+(m.normal-N)*.5);
      m.ao=mix(.9,.5,deep/l.recess);
      m.albedo*=mix(.62,1.,turned);
      // The sill is a slab of its own, wet and grey where it meets the frame.
      if(!jamb&&slope.y<0.)m.albedo=mix(m.albedo,a.brick?vec3(.56,.47,.34):m.albedo*1.25,turned)*(1.-.35*deep/l.recess);
      put(side,m,1.-lit,nv);
    }
  }
  float pane=floor((rear.x+edge.x)*lights),column=floor(cell.x);
  vec2 own=vec2(a.bay*4.+floor(fract(uv.x)*l.count)+dot(a.along.xz,vec2(.31,.57)),a.level);
  if(panel>.002){
    m=s;
    spandrel(m,a,l,vec2(rear.x,spot.y+shift.y),size,hm,own.x);
    if(a.family==CURTAIN){
      vec2 t=(hash22(own+.5)-.5)*2.*l.tilt*near;
      m.normal=normalize(N+a.along*t.x+a.up*t.y);
    }
    m.ao=cavity;
    put(panel,m,1.-sunny,nv);
  }
  if(trim>.002){
    m=s;
    m.albedo=frameColour(a);
    m.rough=.45;
    m.f0=.05;
    m.ao=cavity*.9;
    // Rounded edges, and the shadow line where the sash lies in its frame.
    vec2 e=.5*size-abs(rear);
    float in_=min(e.x,e.y)/l.frame;
    if(in_<1.1)m.normal=normalize(N+(a.along*sign(rear.x)*step(e.x,e.y)+a.up*sign(rear.y)*step(e.y,e.x))*(.5-in_)*.8*turned);
    m.albedo*=1.-.45*band((in_-.55)*l.frame,.006,max(hm.x,hm.y));
    put(trim,m,1.-sunny,nv);
  }
  if(glass>.002&&plantStorey(a)){
    m=s;
    louvres(m,a,l,spot.y+shift.y,hm);
    m.ao=cavity;
    put(glass,m,1.-sunny,nv);
    glass=0.;
  }
  if(glass>.002){
    m=s;
    vec2 at=vec2(fract(uv.x)*a.width+shift.x,spot.y+shift.y);
    float fres=l.f0+(1.-l.f0)*pow(1.-nv,5.),resolve=1.-smoothstep(.3,.9,2.*max(h.x,h.y));
    Room r=roomOf(a,l);
    vec3 inside=vec3(0.),usual=r.lamp*.03*r.lit+streetShade()*l.pass*.012;
    if(resolve>0.){
      inside=roomView(a,l,r,at);
      if(tint.a>1.5&&face.z>.8){
        vec4 person=occupantHere();
        inside=mix(inside,person.rgb*(streetShade()*l.pass*.4+r.lamp*r.lit*.07),person.a);
      }
    }
    inside=mix(usual,inside,resolve);
    Cover c=windowCover(a,l,r,at+slope*.09,rear/(.5*size),own,hm);
    float wildness=hash12(own+6.1),light_=hash12(own+vec2(pane*.37,9.));
    c.amount=mix(a.brick?.42:.32,c.amount,resolve);
    c.albedo=mix(vec3(.56,.54,.50),c.albedo,resolve);
    // The bars stand in front of the pane and shade what hangs behind it. Half
    // a sash lies deeper than the other half.
    float putty=min(edge.x-abs(rear.x),edge.y-abs(rear.y));
    c.albedo*=mix(1.,mix(.5,1.,smoothstep(-.01,.10,putty)),turned);
    if(l.rail>0.)c.albedo*=1.-.45*strip(rear.y+mid.y,l.rail-.13,l.rail-.03,hm.y);
    // Each pane sits at its own angle, and the air between its two sheets bends
    // it a little. All panes of a building bend the same way.
    vec2 turn=((hash22(own+vec2(pane*.37,3.))-.5)*2.+rear/size*mix(1.2,3.4,wildness)*(a.luck.y<.6?1.:-1.))*l.tilt;
    // Rollers in the oven leave faint waves in some of them.
    turn.y+=sin(at.y*7.+wildness*6.)*l.tilt*.13*step(.4,light_)*resolved(.9,2.*hm.y);
    m.normal=normalize(N+(a.along*turn.x+a.up*turn.y)*near);
    // Panes too small to see still scatter the reflection by their angles.
    m.rough=sqrt(sqrt(sq(.0016)+1.4*sq(l.tilt)*(1.-near)));
    m.f0=l.f0*(.80+.40*light_);
    m.albedo=.010+.012*soil.fine+c.albedo*c.amount*l.pass*l.pass*.92;
    m.ao=cavity;
    Crack k=Crack(0.,0.,vec2(0.));
    // Some people have pushed their lower sash up.
    if(a.close)k.hole=float(facadePiece==OPENING);
    else if(a.brick&&wildness>.86)k.hole=over(l.sill+l.frame+1.6*(wildness-.8)-at.y,hm.y)*resolve;
    if(a.damage>.5||a.released){
      vec2 light_=vec2(2.*edge.x/l.panes,2.*edge.y),g=vec2(rear.x+edge.x-(pane+.5)*light_.x,rear.y);
      float gap=breachDistance(a,vec2(fract(uv.x)*a.width,spot.y));
      k=crackedPane(g,light_,own+vec2(0.,pane*.7),a.released?.7:1.15-.24*gap,max(hm.x,hm.y));
      m.albedo+=.25*k.line;
      m.normal=normalize(m.normal+a.along*k.bend.x+a.up*k.bend.y);
    }
    float real=openOutside(a);
    if(real>0.){
      // An open storey: leave clear glass out and let the room show.
      float stay=paneMirror(fres),through=glass*real*(1.-c.amount)*((1.-k.hole)*(1.-stay)+k.hole);
      if(ign(gl_FragCoord.xy,quality>.5?frameIndex:0.)<through)discard;
      sumLost=through;
      m.f0=mix(l.f0,min(1.,fres/mix(stay,1.,c.amount)),real);
      inside*=1.-real;
      glass-=through;
    }
    put(glass*(1.-k.hole),m,(1.-sunny)*c.amount,nv);
    emit+=glass*(1.-k.hole)*(1.-fres)*l.pass*(inside*(1.-c.amount)+c.albedo*c.amount*r.lamp*r.lit*.03+c.glow*resolve);
    if(k.hole>0.){
      // Nothing left in the frame: the dark room, and a torn blind in it.
      c.amount*=.35;
      m.albedo=.015+c.albedo*c.amount*.6;
      m.f0=.02;
      m.rough=.9;
      m.normal=N;
      put(glass*k.hole,m,1.-sunny,nv);
      emit+=glass*k.hole*inside*(1.-c.amount);
    }
  }
  finish(s,a,nv);
  s.emit=emit/max(1.-sumLost,.02);
}
`
const inside=`
// The room side of the outer wall, seen through a breach: plaster, and
// windows full of daylight.
void facadeInside(inout Surface s,Site a){
  float real=openness(a);
  if(real>0.){
    s.albedo=roomPaint[int(mod(a.lot,3.)<1.?0.:mod(a.lot,3.)<2.?1.:15.)];
    pbr(s,PLASTER,a.metres*.5,a.along,a.up,.35);
    s.rough=.82;
    if(a.level<.5&&!a.plain)openStreetInside(s,a,real);
    else openStoreyInside(s,a,real);
    if(a.damage>.5)tearEdge(s,s.emit,a,vec2(fract(uv.x)*a.width,fract(uv.y)*4.),a.h*vec2(a.width,4.));
    return;
  }
  Layout l=facadeLayout(a);
  vec2 span=vec2(a.width/l.count,4.),spot=fract(vec2(uv.x*l.count,uv.y))*span,hm=a.h*vec2(a.width,4.);
  vec2 size=vec2(span.x-2.*l.pier,l.head-l.sill),p=spot-vec2(.5*span.x,.5*(l.head+l.sill));
  float glass=share(p.x/span.x,(size.x-2.*l.frame)/span.x,hm.x/span.x)*share(p.y/span.y,(size.y-2.*l.frame)/span.y,a.h.y);
  s.albedo=mix(vec3(.5,.48,.44),vec3(.03),glass);
  pbr(s,PLASTER,a.metres*.5,a.along,a.up,1.-glass);
  s.rough=mix(s.rough,.06,glass);
  s.f0=mix(.04,l.f0,glass);
  s.emit=glass*acrossStreet(a,hm)*l.pass*.8;
  if(a.damage>.5)tearEdge(s,s.emit,a,vec2(fract(uv.x)*a.width,fract(uv.y)*4.),hm);
}
`
const entry=`
void facadeSurface(inout Surface s){
  Site a=facadeSite();
  // The real hall takes over within half a second, seen from either side.
  if(a.hall&&ign(gl_FragCoord.xy,quality>.5?frameIndex:0.)<openness(a))discard;
  if(a.close){facadeClose(s,a);return;}
  if(abs(face.z)<.8){
    s.albedo=vec3(.24,.225,.205);
    pbr(s,CONCRETE_ROUGH,plane*1.25,basisAround(N)[0],basisAround(N)[1],1.);
    return;
  }
  readSoil(a);
  if(face.z<-.8){facadeInside(s,a);return;}
  if(a.level<.5&&!a.plain)facadeStreet(s,a);
  else facadeStorey(s,a);
  burnFacade(s,a);
  if(a.damage>.5)tearEdge(s,s.emit,a,vec2(fract(uv.x)*a.width,fract(uv.y)*4.),a.h*vec2(a.width,4.));
  settleDust(s,s.emit,a);
}
`
export const facadesGLSL=facadePiecesGLSL+facadeLayoutGLSL+facadeRoomsGLSL+facadeWeatherGLSL+facadeTrimGLSL+facadeWallsGLSL+facadeDamageGLSL+facadeOpenGLSL+facadeFireGLSL+compose+facadeStreetGLSL+storey+inside+facadeCloseGLSL+entry
