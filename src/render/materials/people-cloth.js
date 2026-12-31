// What clothes, shoes and gear of the smooth bodies are made of. Colour, seams
// and folds come from their pictures, thread and grain from here, in metres of
// the body in its rest pose. Every pattern fades before it gets finer than a
// pixel.
export const stuffGLSL=`
// Two axes that lie on the cloth: around the body or limb, and down.
vec2 lengthwise(vec3 n){vec3 m=abs(inPart(n));return m.x>m.z*1.15?local.zy:local.xy;}
vec3 acrossWay(vec3 n){vec3 m=abs(inPart(n));return m.x>m.z*1.15?vec3(0.,0.,1.):vec3(1.,0.,0.);}
// Rows of loops, each a V that hooks into the one above. Height in x, slopes in yz.
vec3 loops(vec2 p,vec2 size){
  vec2 q=p/size;
  float x=fract(q.x)-.5,side=sign(x),y=q.y+abs(x)*1.1,a=6.2832*y,groove=smoothstep(.5,.34,abs(x))*smoothstep(.0,.1,abs(x));
  float h=(.5+.5*cos(a))*groove;
  return vec3(h,-side*sin(a)*3.4*groove,-sin(a)*3.1*groove);
}
struct Stuff{float rough,fuzz,wet;}; // how rough, how much the outline glows, how much it soaks up
Stuff cottonStuff(){return Stuff(.9,.5,1.);}
// Grain of leather: cells with narrow valleys between them.
vec4 hide(vec3 p){
  vec4 a=grain3(p),b=grain3(p*2.1+7.);
  float k=smoothstep(.34,.56,a.x*.65+b.x*.35);
  return vec4(k,(a.yzw*.65+b.yzw*.7)*k*(1.-k)*4.);
}
Stuff weave(inout Surface s,inout vec3 c,vec3 who,bool blue,float px){
  vec2 p=lengthwise(s.normal);
  vec3 side=acrossWay(s.normal);
  float thread=resolved(.0024,px);
  vec4 yarn=grain3(local*vec3(330.,480.,330.));
  int kind=stuff==0&&blue?OF_DENIM:stuff;
  if(kind==OF_KNIT){
    // Loops of four millimetres, coarse enough to be seen across a room.
    float near=resolved(.0052,px);
    vec3 v=loops(p,vec2(.0052,.0044));
    c*=1.+(v.x-.45)*.42*near+(yarn.x-.5)*.2*thread;
    relief(s,(side*v.y+vec3(0.,v.z,0.))*.11*near+yarn.yzw*.05*thread);
    s.ao*=1.-.3*(1.-v.x)*near;
    return Stuff(.95,1.,1.);
  }
  if(kind==OF_DENIM){
    // A diagonal twill of blue over white thread, worn pale where it stretches.
    float t=p.x+p.y*.8,line=.5+.5*sin(t*3140.),near=resolved(.002,px);
    vec4 slub=grain3(vec3(p.x*900.,p.y*60.,3.)),pale=grain3(local*vec3(13.,9.,13.)+who);
    c=mix(c,c*1.55+vec3(.012,.016,.022),smoothstep(.52,.85,pale.x)*.45);
    c*=1.+(line-.5)*.5*near+(slub.x-.5)*.34*resolved(.0024,px)+(yarn.x-.5)*.16*thread;
    relief(s,(side+vec3(0.,.8,0.))*cos(t*3140.)*.12*near);
    return Stuff(.86,.35,1.);
  }
  if(kind==OF_WOOL||kind==OF_FLEECE||kind==OF_FUR||kind==OF_SUEDE){
    float size=kind==OF_WOOL?520.:kind==OF_SUEDE?800.:260.,near=resolved(2.2/size,px);
    vec4 nap=grain3(local*size),fluff=grain3(local*vec3(70.,55.,70.)-who);
    c*=1.+(nap.x-.5)*(kind==OF_SUEDE?.2:.4)*near+(fluff.x-.5)*.16;
    relief(s,nap.yzw*.09*near+fluff.yzw*(kind==OF_WOOL?.03:.1));
    return Stuff(.97,kind==OF_WOOL?.9:1.4,.9);
  }
  if(kind==OF_NYLON&&finish==4.){
    // Leggings are matt and tight. With the sheen of a jacket every small dent
    // would mirror the sky, and dark ones would look speckled.
    c*=1.+(yarn.x-.5)*.1*thread;
    return Stuff(.86,.22,.7);
  }
  if(kind==OF_NYLON||kind==OF_SATIN){
    // Thin and smooth: many small hard creases, and a sheen along them.
    vec4 crease=grain3(vec3(local.x*46.+local.y*17.,local.y*38.,local.z*46.)+who),fine=grain3(local*vec3(120.,96.,120.)-who);
    relief(s,crease.yzw*(kind==OF_NYLON?.13:.05)*resolved(.02,px)+fine.yzw*.05*resolved(.009,px));
    c*=1.+(yarn.x-.5)*.08*thread;
    return Stuff(kind==OF_NYLON?.56+.12*(fine.x-.5):.36,.12,.25);
  }
  if(kind==OF_LEATHER){
    vec4 grain=hide(local*vec3(520.,460.,520.)),old=grain3(vec3(local.x*24.,local.y*48.+local.x*14.,local.z*24.)+who);
    // It fades early: a shiny grain of the size of a pixel glitters.
    float near=resolved(.0055,px);
    relief(s,grain.yzw*.055*near+old.yzw*.13*smoothstep(.4,.75,old.x));
    c*=1.-.22*(1.-grain.x)*near;
    c=mix(c,c*1.5+vec3(.012,.009,.007),smoothstep(.66,.86,old.x)*.5);
    s.f0=.04;
    return Stuff(mix(.52,.38,grain.x)+.1*(old.x-.5),.0,.12);
  }
  if(kind==OF_CANVAS){
    float near=resolved(.0026,px);
    vec2 q=p*2420.;
    float over=sin(q.x)*sin(q.y);
    c*=1.+over*.24*near+(yarn.x-.5)*.2*thread;
    relief(s,(side*cos(q.x)*sin(q.y)+vec3(0.,sin(q.x)*cos(q.y),0.))*.12*near);
    return Stuff(.9,.3,.8);
  }
  // Cotton scatters in fibres: slightly mottled, no highlight.
  c*=1.+(yarn.x-.5)*.26*thread+(grain3(local*vec3(23.,17.,23.)-who).x-.5)*.08;
  relief(s,yarn.yzw*.055*thread);
  return cottonStuff();
}
// Buckles, zips, soles, straps, lenses: whatever is no cloth.
void hardSurface(inout Surface s,vec3 bump,float px){
  float worn=grain3(local*vec3(95.,80.,95.)+seed).x,fine=resolved(.004,px);
  vec4 scratch=grain3(vec3(local.x*600.,local.y*90.,local.z*600.));
  float rough=stuff==OF_RUBBER?.78:stuff==OF_PLASTIC?.42:stuff==OF_METAL?.34:stuff==OF_POLISHED?.14:stuff==OF_PAINTED?.38:stuff==OF_GLASS||stuff==OF_SCREEN?.05:
    stuff==OF_WET?.1:stuff==OF_TAPE?.32:stuff==OF_LEATHER?.42:stuff==OF_FOAM?.95:stuff==OF_MESH?.8:stuff==OF_NYLON?.7:s.rough;
  if(stuff==OF_METAL||stuff==OF_POLISHED){
    s.metal=1.;
    s.albedo=max(s.albedo,vec3(.16))*(1.-.12*worn);
    rough+=.16*(scratch.x-.5)*fine;
  }else if(stuff==OF_LEATHER||stuff==OF_NYLON||stuff==OF_CANVAS){
    vec3 c=s.albedo;
    rough=min(rough,weave(s,c,vec3(seed),false,px).rough);
    s.albedo=c;
  }else if(stuff==OF_RUBBER||stuff==OF_PLASTIC)relief(s,grain3(local*1300.).yzw*.05*resolved(.0014,px));
  s.rough=clamp(rough+.08*(worn-.5)+(bump.b-.502)*.9,.04,1.);
  s.f0=stuff==OF_GLASS||stuff==OF_SCREEN?.06:.04;
}
// Spectacles show the eyes behind them: most of their pixels are left out and
// the temporal filter mixes the rest in. A visor that is pushed up over the
// forehead is smoked and scratched, or only its rim would be seen.
bool clearGlass(){
  if(stuff!=OF_GLASS)return false;
  float dense=local.y>1.735?.5:.24;
  return ign(gl_FragCoord.xy,frameIndex)>dense+.6*pow(1.-abs(dot(normalize(n),V)),3.);
}
`
