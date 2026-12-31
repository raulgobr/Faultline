// What masons and metalworkers put on a wall: sills, lintels, courses, carved
// panels, ribs and sheets. It is drawn on the flat panel, but its slopes and
// its shadows follow the sun, and all of it melts into its mean before it
// gets finer than a pixel.
export const facadeTrimGLSL=`
// True on a modelled bay near the player: it carries the mark of close-bays.js,
// or lies behind the flat face of the panel. What it has for real is not drawn.
bool closeUp(){return mod(floor(seed/128.),8.)>5.5||face.z>.8&&local.z<.5*size.z-.02;}
float strip(float y,float low,float high,float h){return over(y-low,h)-over(y-high,h);}
// How dark a drawn shadow gets under this sky.
float shadeOf(bool lit){return mix(.62,.28,lit?climate.y:1.);}

// A stone course that stands a few centimetres proud: its top catches the
// sky, and it shades the wall below for as far as the sun is high.
void course(inout Surface m,Site a,float y,float low,float high,float part,float h){
  bool lit=a.light.z>.02&&a.light.y>0.;
  float reach=lit?clamp(.09*a.light.y/a.light.z,.04,.42):.1;
  float body=strip(y,low,high,h)*part,shade=(over(y-low+reach,h)-over(y-low,h))*part;
  m.albedo*=(1.+.14*body)*(1.-shadeOf(lit)*shade);
  m.normal=normalize(m.normal+a.up*(band(y-high+.025,.025,h)-.5*band(y-low-.02,.02,h))*part*.9);
}
// The same upright. x: metres from the middle of the strip.
void upright(inout Surface m,Site a,float x,float half_,float proud,float part,float h){
  bool lit=a.light.z>.02;
  float side=a.light.x>0.?-1.:1.,d=x*side-half_;
  float reach=lit?clamp(proud*abs(a.light.x)/a.light.z,.02,.5):.05;
  m.albedo*=1.-shadeOf(lit)*(over(d,h)-over(d-reach,h))*part;
  m.normal=normalize(m.normal+a.along*(band(x-half_+.02,.025,h)-band(x+half_-.02,.025,h))*.7*part);
}
// Square blocks in a row under a cornice, with dark gaps.
void dentils(inout Surface m,Site a,float x,float y,float low,float high,float pitch,float part,vec2 h){
  float body=strip(y,low,high,h.y)*part,block=share(x/pitch,.56,h.x/pitch);
  m.albedo*=1.-body*(1.-block)*.66;
  m.normal=normalize(m.normal+a.up*band(y-low-.02,.02,h.y)*block*part*-.4);
}
// A band of cast ornament: rosettes in rings, or upright leaves. at: metres
// along the wall and above the lower edge of the band.
void ornament(inout Surface m,Site a,vec2 at,float high,float kind,float part,vec2 h){
  if(part<.004)return;
  float fine=resolved(high*.45,2.*max(h.x,h.y))*part;
  m.albedo*=1.-.16*part;
  if(fine<=.01)return;
  vec2 q=vec2((fract(at.x/high)-.5)*high,at.y-.5*high)/high;
  if(kind<.55){
    float r=length(q),ring=r-.38;
    vec2 way=q/max(r,.02);
    float slope=(band(ring-.045,.04,.01)-band(ring+.045,.04,.01))+smoothstep(.05,.2,r)*(1.-smoothstep(.2,.26,r));
    float petal=abs(fract(atan(q.y,q.x)*.95493+.25)-.5)*2.;
    m.normal=normalize(m.normal+(a.along*way.x+a.up*way.y)*slope*.95*fine);
    m.albedo*=1.-fine*(.42*band(r-.29,.035,.02)+.30*(1.-smoothstep(.0,.35,petal))*step(r,.25)+.28*smoothstep(.45,.6,r));
  }else{
    float leaf=fract(q.x*4.)-.5,tip=.30+.16*cos(leaf*6.2832),body=1.-smoothstep(tip-.03,tip+.05,abs(q.y));
    m.normal=normalize(m.normal+(a.along*leaf*1.7+a.up*q.y*.5)*body*fine);
    m.albedo*=1.-fine*(.5*(1.-body)+.25*(1.-smoothstep(.02,.12,abs(leaf))));
  }
  // A bead above and below.
  m.normal=normalize(m.normal+a.up*(band(at.y-high,.03,h.y)-band(at.y,.03,h.y))*.6*fine);
}

// A rainwater pipe beside the line between two bays, d metres from it, with
// its brackets, its shadow and the stain that it leaves.
void downpipe(inout Surface m,Site a,float d,float y,vec2 h){
  float own=hash12(vec2(floor((a.metres.x-d)*4.+.5),a.lot*3.7)),x=d-.22;
  if(own>.34||abs(x)>.9)return;
  m.albedo*=1.-.42*exp(-abs(x)*3.6)*smoothstep(.32,.7,soil.fine);
  upright(m,a,x,.06,.16,1.,h.x);
  float pipe=over(.06-abs(x),h.x),clip=band((fract(y/2.)-.5)*2.,.03,h.y)*over(.10-abs(x),h.x);
  m.albedo=mix(m.albedo,own<.17?vec3(.075,.07,.065):vec3(.17,.19,.17),max(pipe,clip));
  m.normal=normalize(m.normal+a.along*clamp(x/.06,-1.,1.)*1.1*pipe*resolved(.12,2.*h.x));
}
// Sill and lintel run across both windows of a bay. boroughs.js sets the same
// stones in front of the wall as far as they can be told apart.
void brickTrim(inout Surface m,Site a,Layout l,vec2 p,float y,vec2 h){
  if(closeUp())return;
  float x=(fract(uv.x)-.5)*a.width,wide=over(2.23-abs(x),h.x),half_=.25*a.width-l.pier;
  vec3 stone=vec3(.56,.47,.34)*(1.+.5*soil.run+.2*soil.cloud);
  float sill=strip(y,.53,.69,h.y)*wide,head=strip(y,3.46,3.64,h.y)*wide;
  // Upright bricks carry the wall over each window, some with a keystone.
  float arch=strip(y,3.64,3.87,h.y)*over(half_+.16-abs(p.x),h.x);
  m.albedo*=mix(vec3(1.),vec3(.70,.64,.62),arch)*(1.-.25*arch*(share(p.x/.11,.8,h.x/.11)-.8));
  float key=a.luck.x>.45?strip(y,3.46,3.93,h.y)*over(.10+.05*(y-3.46)-abs(p.x),h.x):0.;
  m.albedo=mix(m.albedo,stone,max(max(sill,head),key));
  course(m,a,y,.53,.69,wide,h.y);
  course(m,a,y,3.46,3.64,wide,h.y);
  // Pilasters between the bays, and a corbelled course every few storeys.
  if(a.luck.y<.5)upright(m,a,x>0.?x-.5*a.width:x+.5*a.width,.27,.12,1.,h.x);
  float turn=mod(a.level+floor(a.luck.w*3.),3.);
  if(turn<.5){
    float low=over(y-3.90,h.y);
    m.albedo=mix(m.albedo,a.luck.z<.5?stone:m.albedo*.8,low);
    dentils(m,a,x,y,3.72,3.90,.26,1.,h);
  }else if(turn<1.5&&a.luck.z<.6){
    // Tiles of burnt clay under the windows of the storey above.
    float part=over(2.23-abs(x),h.x)*strip(y,.03,.50,h.y);
    m.albedo=mix(m.albedo,(a.luck.z<.3?vec3(.46,.20,.105):stone)*(1.+.3*soil.cloud),part*.9);
    ornament(m,a,vec2(x+9.4,y-.03),.47,a.luck.w,part,h);
  }
}
// The mould of a precast frame leaves a chamfer around each opening.
void splay(inout Surface m,Site a,Layout l,vec2 p,float y,vec2 cellSize,vec2 h){
  if(closeUp())return;
  vec2 half_=vec2(.5*cellSize.x-l.pier,.5*(l.head-l.sill)),d=abs(p)-half_;
  float px=max(h.x,h.y),beyond=max(d.x,d.y),soft=resolved(.13,2.*px);
  vec2 way=d.x>d.y?vec2(-sign(p.x),0.):vec2(0.,-sign(p.y));
  float rim=1.-over(beyond-.13,px);
  m.normal=normalize(m.normal+(a.along*way.x+a.up*way.y)*.8*rim*soft);
  // What faces the ground stays dark, what faces the sky gets the dirt.
  m.albedo*=1.-.20*rim*step(.5,way.y+.5)*(1.-soft)-.34*band(beyond-.14,.010,px);
  // Two bolt pockets per frame and the lines of the mould.
  float pocket=band(abs(p.x)-half_.x*.62,.05,h.x)*band(y-.2,.05,h.y);
  m.albedo*=1.-.5*pocket;
}
void stoneTrim(inout Surface m,Site a,Layout l,vec2 p,vec2 spot,vec2 cellSize,vec2 h){
  if(closeUp())return;
  float half_=.5*cellSize.x-l.pier,y=spot.y,x=abs(p.x)-half_,px=max(h.x,h.y);
  // A raised frame around the opening, with a keystone.
  float part=over(.17-x,h.x)*strip(y,l.sill,l.head+.2,h.y),edge=max(x,y-l.head)-.15;
  if(a.luck.x>.35){
    m.albedo*=1.+.13*part;
    m.normal=normalize(m.normal+(a.along*sign(p.x)*step(y-l.head,x)+a.up*step(x,y-l.head))*band(edge,.025,px)*.7*over(y-l.sill,h.y));
    m.albedo*=1.-.40*band(edge-.05,.022,px)*over(y-l.sill,h.y);
  }
  float key=over(.13+.10*(y-l.head)-abs(p.x),h.x)*strip(y,l.head,l.head+.34,h.y);
  m.albedo*=1.+.12*key;
  m.albedo*=1.-.45*band(abs(p.x)-.13-.10*(y-l.head),.010,h.x)*strip(y,l.head,l.head+.34,h.y);
  course(m,a,y,l.sill-.17,l.sill,over(.13-x,h.x),h.y);
  // Belt courses divide the shaft every few storeys, on a row of dentils. The
  // storey above has carved panels under its windows.
  float turn=mod(a.level,5.);
  if(turn==2.||a.level==1.){
    course(m,a,y,3.62,3.86,1.,h.y);
    dentils(m,a,uv.x*a.width,y,3.45,3.62,a.width/18.,1.,h);
  }
  if(turn==3.)ornament(m,a,vec2(p.x+half_*4.,y-.06),l.sill-.27,a.luck.z,over(-x,h.x)*strip(y,.04,l.sill-.19,h.y),h);
}
// Piers of a deco tower: flutes, and a carved block under every ledge.
void decoTrim(inout Surface m,Site a,Layout l,vec2 p,float y,vec2 h){
  if(closeUp())return;
  float x=.25*a.width-abs(p.x),flute=share((x-.09)/.17,.36,h.x/.17)*over(.3-x,h.x);
  float soft=resolved(.17,2.*h.x);
  m.albedo*=1.-.34*flute;
  m.normal=normalize(m.normal-a.along*sign(p.x)*clamp((fract((x-.09)/.17+.5)-.5)*6.,-1.,1.)*flute*soft*.7);
  float turn=mod(a.level,5.);
  if(turn<.5)ornament(m,a,vec2(x+.31,y-3.06),.62,.8*a.luck.z,strip(y,3.04,3.7,h.y)*over(.34-x,h.x),h);
  m.albedo*=1.+.08*band(x-l.pier+.05,.03,h.x);
}

// Panels between the windows of a glass tower, one kind per building.
void glassSpandrel(inout Surface m,Site a,Layout l,vec2 at,float up,float high,vec2 size,vec2 h,float tone){
  if(a.luck.z<.4){
    // Shadow box: the coated glass in front of a sheet that lies in its shade.
    float deep=smoothstep(0.,.3,high-up);
    m.albedo=(vec3(.03)+.12*glassTint(.7))*(1.+.6*tone)*mix(.45,1.15,deep);
    m.f0=l.f0;
    m.rough=.05;
    return;
  }
  if(a.luck.z<.7){
    // Glass with baked enamel. It is never quite the same shade twice.
    m.albedo=mix(vec3(.20,.21,.215),base*.55,.55)*(1.+.30*tone);
    m.f0=.055;
    m.rough=.08;
  }else{
    // Aluminium in shallow folds.
    float folds=.21,wave=fract(up/folds)-.5;
    m.albedo=mix(vec3(.31,.32,.33),base*.6,.3)*(1.+.24*tone+.35*soil.run);
    m.f0=.17;
    m.rough=.40;
    m.normal=normalize(m.normal+a.up*wave*.55*resolved(folds,2.*h.y));
    m.albedo*=1.-.45*(share(up/folds+.5,.16,h.y/folds)-.16);
  }
  // Where the floor lies behind it, two panels meet in a dark line.
  m.albedo*=(1.-.55*band(up-high*.52,.010,h.y))*mix(.62,1.,smoothstep(0.,.16,high-up));
}
// Cast panels of a deco tower: chevrons, flutes or a plain frame.
void castSpandrel(inout Surface m,Site a,vec2 at,float up,float high,vec2 size,vec2 h){
  vec3 metal=mix(vec3(.17,.135,.095),base*.55,step(.5,a.luck.w));
  float detail=1.-smoothstep(.02,.09,h.y),inset=min(min(up,high-up),.5*size.x-abs(at.x))-.09;
  float v=a.luck.y<.45?(up/high)*2.5-abs(at.x)/size.x*2.1:at.x/.17,wave=fract(v);
  float field=over(inset,h.y)*step(a.luck.y,.8),ridge=.5-.5*cos(6.2831853*wave);
  m.albedo=metal*(1.+.62*(ridge-.5)*detail*field-.45*band(inset,.018,h.y)+.6*soil.run+.35*soil.cloud);
  // Bronze turns green where the water stands.
  m.albedo=mix(m.albedo,vec3(.10,.16,.13),.5*smoothstep(.55,.85,soil.fine)*exp(-up*1.6)*step(a.luck.w,.5));
  m.rough=.46;
  float lean=sin(6.2831853*wave)*detail*field*.34;
  bump(m,a.luck.y<.45?vec2(-sign(at.x)*lean*.6,lean):vec2(lean,0.),a.along,a.up);
}

// Storeys that hold machines: louvres instead of windows.
bool plantStorey(Site a){
  return (a.family==CURTAIN||a.family==STEEL||a.family==PIERS)&&!a.plain&&a.level>4.5&&
    mod(a.level+floor(a.luck.w*11.),13.)<.5;
}
void louvres(inout Surface m,Site a,Layout l,float y,vec2 h){
  float pitch=.17,blade=share(y/pitch,.60,h.y/pitch),wave=fract(y/pitch)-.5;
  m.albedo=mix(vec3(.018),(a.family==CURTAIN?vec3(.27,.28,.285):base*.30+.05)*(1.+.4*soil.run),blade);
  m.normal=normalize(N+a.up*(.45-wave*.5)*resolved(pitch,2.*h.y));
  m.rough=.5;
  m.f0=.05+.05*blade;
}
`
