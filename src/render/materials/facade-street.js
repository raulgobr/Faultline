// The ground floor: shops with a door and a display, or the glazed lobby of
// an office house. The columns in front stand left of the middle of a bay,
// so a shop window spans from one column to the next.
export const facadeStreetGLSL=`
// Frames that were photographed with each shop, as shares of its width. The
// real mullions stand in the same places.
const vec4 SHOP_BARS[9]=vec4[9](
  vec4(.367,.379,.631,.643),vec4(.372,.414,.567,.603),vec4(.357,.369,.619,.639),
  vec4(.367,.395,.586,.611),vec4(.389,.420,.588,.623),vec4(.389,.418,.590,.613),
  vec4(.320,.330,.666,.676),vec4(.408,.424,.596,.627),vec4(.359,.371,.619,.643));
// Mirrors what is next to a photographed frame over the frame itself.
float withoutBar(float x,vec2 bar){
  float mid=.5*(bar.x+bar.y),reach=.5*(bar.y-bar.x)+.007,d=x-mid;
  return abs(d)<reach?mid+(d<0.?-1.:1.)*(2.*reach-abs(d)):x;
}
vec3 shopPaint(float dice){
  return dice<.24?vec3(.022,.05,.038):dice<.44?vec3(.018,.026,.05):dice<.64?vec3(.025,.025,.027):
    dice<.8?vec3(.12,.028,.022):vec3(.36,.33,.27);
}
// What a street door shows while its house is closed: a hall with plain walls,
// boards and a lamp, much like the real one that takes its place.
void streetHall(inout Surface s,Site a){
  vec3 size=vec3(a.width,3.6,4.6),p=vec3(fract(uv.x)*size.x,min(fract(uv.y)*4.,3.59),0.),d=a.ray,reach=max(abs(d),1e-4);
  vec3 t=vec3(d.x>0.?size.x-p.x:p.x,d.y>0.?size.y-p.y:p.y,size.z)/reach;
  float far=min(t.x,min(t.y,t.z)),px=(dist+far)*tanY*screen.w;
  bool rear=far==t.z,side=!rear&&far==t.x;
  p+=d*far;
  vec3 n=rear?vec3(0.,0.,-1.):side?vec3(-sign(d.x),0.,0.):vec3(0.,-sign(d.y),0.),paint=vec3(.66,.6,.5);
  if(rear||side){
    paint=mix(paint,vec3(.74,.72,.66),1.-over(p.y-.14,px));
    if(rear)paint=mix(paint,vec3(.24,.13,.065),band(p.x-size.x*.68,.47,px)*(1.-over(p.y-2.1,px)));
  }else if(d.y<0.)paint=mix(vec3(.27,.16,.08),vec3(.38,.24,.13),hash12(vec2(floor(p.x*7.),a.lot)));
  vec3 to=vec3(size.x*.5,3.1,1.9)-p;
  float r=dot(to,to),lit=.42+1.5*max(dot(n,to)/sqrt(r),0.)/(1.+.45*r);
  float power=a.released?.05:mix(.008,1.,mains(w.xz-N.xz*3.))*mix(1.,.6,nightTime());
  s.albedo=vec3(.012);
  s.rough=.9;
  s.f0=.02;
  s.normal=N;
  // Only where the front has glass: the joints of the stone beside it are open.
  float glazed=step(abs(fract(uv.x)-.5)*size.x,1.7)*step(fract(uv.y)*4.,3.42);
  s.emit=glazed*paint*(lit*vec3(0.68,0.54,0.39)*power+streetShade()*.06*exp(-p.z*.6));
}
void facadeStreet(inout Surface s,Site a){
  if(a.hall){streetHall(s,a);return;}
  float W=a.width,post=.5-2.02/W,u=uv.x-post,next=floor(u)-floor(uv.x),nv=clamp(dot(N,V),.02,1.);
  float number=a.bay+next*floor(dot(a.along.xz,vec2(6.,1.))+.5);
  vec2 dice=hash22(vec2(number*1.7,a.lot+.5)),hm=a.h*vec2(W,4.);
  bool shop=a.brick||mod(a.lot,3.)<.5,flipped=dice.y<.5;
  float cell=shop?floor(8.99*dice.x):dice.x<.55?4.:3.;
  float x=fract(u)*W-.5*W,y=fract(uv.y)*4.,hw=.5*W-.5,lintel=3.18,deepness=shop?.32:.5;
  vec2 slope=a.ray.xy/a.ray.z,shift=slope*deepness,rear=vec2(x,y)+shift;
  float near=1.-smoothstep(.05,.2,max(a.h.x,a.h.y)),turned=1.-smoothstep(.006,.02,max(a.h.x,a.h.y));

  float open=share(x/W,2.*hw/W,a.h.x),mouth=open*(1.-over(y-lintel,hm.y));
  float left=max(-hw,-hw-shift.x),right=min(hw,hw-shift.x);
  float back=min(mouth,share((x-.5*(left+right))/W,max(right-left,0.)/W,a.h.x)*(1.-over(rear.y-lintel,hm.y))*over(rear.y,hm.y));

  // Frames in the plane of the glass. q runs from 0 to 1 across the window.
  vec4 bars=shop?SHOP_BARS[int(cell)]:vec4(.25,.25,.75,.75);
  if(flipped)bars=1.-bars.wzyx;
  float across=2.*hw,q=(rear.x+hw)/across,hq=hm.x/across,b0=.5*(bars.x+bars.y),b1=.5*(bars.z+bars.w);
  bool door=q>b0&&q<b1;
  float frame=band(q-b0,.028/across,hq)+band(q-b1,.028/across,hq)+band(q,.06/across,hq)+band(q-1.,.06/across,hq);
  if(!shop)frame+=band(q-.5,.028/across,hq);
  if(door){
    float stile=min(q-b0,b1-q)*across;
    frame+=band(stile-.055,.035,hm.x)+(shop?0.:band(q-.5,.075/across,hq));
  }
  float transom=2.62;
  frame+=band(rear.y-transom,.035,hm.y)+band(rear.y-lintel,.06,hm.y);
  float riser=door||!shop?.2:.46,base_=1.-over(rear.y-riser,hm.y);
  frame=clamp(frame,0.,1.)*back*(1.-base_);
  base_*=back;
  float handle=door?band(min(abs(q-b0),abs(b1-q))*across-.13,.014,hm.x)*band(rear.y-1.12,.24,hm.y)*back:0.;
  float glass=max(back-frame-base_,0.),wall=1.-mouth,side=max(mouth-back,0.),fascia=max(open-mouth,0.);

  vec2 slant=a.light.xy/max(a.light.z,.05),beam=rear+slant*deepness;
  float sunny=over(hw-abs(beam.x),hm.x)*over(lintel-beam.y,hm.y);
  float cavity=mix(.55,1.,smoothstep(0.,.9,min(hw-abs(rear.x),lintel-rear.y)));

  begin();
  vec3 emit=vec3(0.),paint=shopPaint(hash12(vec2(number,a.lot+9.3)));
  Surface m=s;
  Site stone=a;
  if(a.brick)stone.family=BRICKWORK;
  bool granite=!a.brick&&(a.family==CURTAIN||a.family==STEEL||a.family==PIERS);
  if(wall-fascia*float(shop)+side>.002){
    if(granite){
      m.albedo=mix(vec3(.06,.055,.052),vec3(.2,.18,.165),a.luck.w);
      pbr(m,LIMESTONE,a.metres/1.3+a.luck.xy,a.along,a.up,.3);
      m.rough=.16;
      m.f0=.045;
      m.albedo*=1.-.55*band(fract(y/1.27)-.5,.003,hm.y/1.27);
    }else facadeWall(m,stone,facadeLayout(a),vec2(9.,y),vec2(99.,4.),hm);
    // Feet, salt and splashing rain wear the first half metre.
    m.albedo*=1.-.4*exp(-5.*y)*(.6+.8*texture(turbulence,a.metres*.7).r);
    put(wall-fascia*float(shop),m,0.,nv);
    if(side>.002){
      vec2 to=(vec2(hw,slope.y>0.?lintel:0.)*vec2(sign(slope.x),1.)-vec2(x,y))/max(abs(slope),1e-4)*vec2(sign(slope.x),sign(slope.y));
      bool jamb=to.x<to.y;
      float deep=clamp(jamb?to.x:to.y,0.,deepness);
      vec2 spot=vec2(x,y)+(slope+slant)*deep;
      m.normal=normalize(mix(N,jamb?-sign(slope.x)*a.along:-sign(slope.y)*a.up,turned*.96));
      if(!jamb&&slope.y<0.){m.albedo=vec3(.2);m.rough=.8;}
      else if(shop){m.albedo=paint;m.rough=.4;}
      m.ao=mix(.9,.5,deep/deepness);
      put(side,m,1.-over(hw+.002-abs(spot.x),hm.x)*over(lintel-spot.y,hm.y),nv);
    }
  }
  if(shop&&fascia>.002){
    m=s;
    m.albedo=paint*(1.+.25*runoff(a));
    m.rough=.38;
    float edge=min(y-lintel,3.77-y);
    m.albedo*=1.-.45*band(edge-.07,.012,hm.y);
    put(fascia,m,0.,nv);
  }
  if(base_+frame>.002){
    m=s;
    m.albedo=shop?paint:mix(vec3(.05,.048,.045),vec3(.3,.29,.27),step(.6,a.luck.z));
    m.rough=shop?.38:.3;
    m.f0=shop?.045:.12;
    m.ao=cavity;
    // Panels below the display windows.
    float panel=min(min(rear.y-.07,riser-.07-rear.y),min(abs(q-b0),abs(q-b1))*across-.1);
    if(!door)m.albedo*=1.-.4*band(panel,.012,hm.y)*step(rear.y,riser);
    m.albedo=mix(m.albedo,vec3(.42,.36,.24),clamp(handle*2.,0.,1.));
    put(base_+frame,m,1.-sunny,nv);
  }
  if(glass>.002){
    vec2 at=vec2(rear.x+hw,rear.y),size=vec2(across,lintel+.12);
    float level,deep;
    vec2 st=pictureAt(a,at,size,shop?4.4:5.4,shop?4.6:4.2,level,deep);
    if(flipped)st.x=1.-st.x;
    if(shop){
      vec4 own=SHOP_BARS[int(cell)];
      st=vec2(withoutBar(withoutBar(st.x,own.xy),own.zw),withoutBar(mix(.065,.97,st.y),vec2(.826,.874)));
    }
    float power=a.damage>.5||a.released?.05:mix(.008,1.,mains(w.xz-N.xz*3.))*mix(1.,.6,nightTime());
    vec3 inside=(shop?atlas(stores,cell,st,level)*1.05:atlas(interiors,cell,st,level)*1.35)*power;
    inside+=streetShade()*.035*exp(-deep*.8);
    vec2 pane=vec2(floor(q*4.)+number*4.,a.level),bow=(hash22(pane+.7)-.5)*.007;
    m=s;
    m.albedo=vec3(.012);
    m.f0=.052;
    m.rough=mix(.1,.03,near);
    m.normal=normalize(N+(a.along*bow.x+a.up*bow.y)*near);
    m.ao=cavity;
    Crack c=Crack(0.,0.,vec2(0.));
    float gap=breachDistance(a,vec2(fract(uv.x)*W,y));
    if(a.damage>.5||a.released)c=crackedPane(vec2((fract(q*3.)-.5)*across/3.,rear.y-1.6),vec2(across/3.,2.6),pane,a.released?.6:1.1-.2*gap,hm.x);
    m.albedo+=.3*c.line;
    m.normal=normalize(m.normal+a.along*c.bend.x+a.up*c.bend.y);
    float fres=m.f0+(1.-m.f0)*pow(1.-nv,5.),real=openOutside(a);
    if(real>0.){
      float stay=paneMirror(fres),through=glass*real*((1.-c.hole)*(1.-stay)+c.hole);
      if(ign(gl_FragCoord.xy,quality>.5?frameIndex:0.)<through)discard;
      sumLost=through;
      m.f0=mix(m.f0,min(1.,fres/stay),real);
      inside*=1.-real;
      glass-=through;
    }
    put(glass*(1.-c.hole),m,0.,nv);
    emit+=glass*inside*mix(.84*(1.-fres),1.,c.hole);
    if(c.hole>0.){
      m.albedo=vec3(.015);m.f0=.02;m.rough=.9;m.normal=N;
      put(glass*c.hole,m,0.,nv);
    }
  }
  finish(s,a,nv);
  s.emit=emit/max(1.-sumLost,.02);
}
`
