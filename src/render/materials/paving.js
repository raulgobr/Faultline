// Pavements: concrete flags, granite kerbs, ramps with tactile pads, tree
// pits, drains and ventilation gratings. Blocks repeat every 56 m, so places
// are measured from the block centre.
const flags=`
struct Walk{
  vec2 c;       // position from the block centre
  float across; // distance towards the closest kerb
  float along;  // position along that kerb
  float reach;  // inner face of the kerb stones
  vec2 side;    // address of this side of the block
};
Walk walkAt(vec2 p){
  Walk k;
  k.c=mod(p,56.)-28.;
  vec2 a=abs(k.c);
  bool x=a.x>a.y;
  k.across=max(a.x,a.y);
  k.along=x?k.c.y:k.c.x;
  k.reach=p.y< -490.?20.145:20.51;
  k.side=floor(p/56.)*2.+(x?vec2(step(0.,k.c.x),0.):vec2(step(0.,k.c.y),7.));
  return k;
}
// Fallen leaves: colour and coverage.
vec4 litter(vec2 p,float amount,float px){
  vec4 sum=vec4(0.);
  if(px>.07)return vec4(.13,.085,.03,amount*.1);
  for(int i=0;i<2;i++){
    vec2 k=(p+float(i)*vec2(.37,.71))/.13,cell=floor(k);
    vec4 h=hash42(cell+float(i)*41.);
    if(h.w>amount)continue;
    vec2 q=(k-cell-.25-.5*h.xy)*.13;
    float a=h.z*6.2831853;
    q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
    float reach=.022+.018*h.x,body=length(q*vec2(1.,1.75+h.y))-reach*(1.-.32*abs(sin(atan(q.y,q.x)*2.5)));
    float cover=inside(body,px);
    vec3 tone=h.y<.45?vec3(.31,.185,.035):h.y<.8?vec3(.17,.082,.027):vec3(.09,.052,.026);
    tone*=.75+.5*h.z-.35*stripe(q.y,.0015,px);
    sum=mix(sum,vec4(tone,1.),cover);
  }
  return sum;
}
// Steel bars over a dark shaft. The steeper the view, the deeper it goes.
// at runs across the bars in x, and along them in y.
void bars(inout Surface s,vec2 at,vec2 box,vec2 px,vec2 view,float pitch,float bar,float deep){
  float edge=min(px.x,px.y);
  vec2 e=box-abs(at);
  float frame=1.-inside(-(min(e.x,e.y)-.035),edge);
  float x=(fract(at.x/pitch)-.5)*pitch,rod=(fract(at.y/.1)-.5)*.1;
  float top=max(max(stripe(x,bar,px.x),stripe(rod,.0035,px.y)),frame);
  float share=mix(top,max(top,2.*bar/pitch),smoothstep(pitch*.3,pitch,px.x));
  float slope=abs(view.x)/max(V.y,.05),shaft=clamp(1.-deep*slope/(pitch-2.*bar),0.,1.);
  vec4 stain=texture(turbulence,w.xz*.31);
  vec3 steel=mix(vec3(.098,.095,.09),vec3(.082,.05,.033),smoothstep(.5,.75,stain.r)*.7);
  vec3 below=mix(steel*.32,vec3(.006),shaft);
  s.albedo=mix(below,steel*(.8+.5*stain.b),share);
  s.rough=mix(.9,.46,share);
  s.f0=mix(.03,.2,share);
  s.ao=mix(.35,1.,share);
  s.normal=N;
}
void pavingSurface(inout Surface s){
  vec2 p=w.xz;
  vec4 d=spread(p);
  if(N.y<.5){graniteKerb(s,true);return;}
  float px=max(length(d.xy),length(d.zw));
  vec2 pxy=max(vec2(length(d.xz),length(d.yw)),1e-4);
  Walk k=walkAt(p);
  float side=2.*k.reach/27.;
  vec2 q=(k.c+k.reach)/side,cell=floor(q),f=(q-cell-.5)*side,rim=.5*side-abs(f);
  vec4 h=hash42(cell+floor(p/56.)*37.);
  vec4 broad=texture(turbulence,mat2(.0193,.0071,-.0071,.0193)*p);
  vec4 mid=texture(turbulence,mat2(.107,-.061,.061,.107)*p);
  vec4 fine=texture(turbulence,mat2(.61,.23,-.23,.61)*p);
  Grain g=grain(SIDEWALK,p,2.4,2.1,d);
  float grit=luma(g.tone),near=1.-smoothstep(.003,.014,px);

  // Every flag was cast on its own day. A few are recent repairs.
  bool young=h.z>.945;
  vec3 cement=mix(vec3(.248,.234,.208),vec3(.207,.206,.2),h.x);
  float tone=mix(.76,1.12,h.y)*(young?1.34:1.);
  tone*=1.+.42*(broad.r-.5)+.36*(mid.r-.5)+.16*(fine.r-.5);
  s.albedo=cement*tone*mix(vec3(1.),g.tone,young?.35:.82);
  s.rough=clamp(g.rough-.02,.55,1.);
  vec2 slope=g.slope*(young?.35:.8)+(h.zw-.5)*.016;

  // The edge of each flag was drawn with a trowel, the joint with a tool.
  float edge=min(rim.x,rim.y);
  float border=inside(edge-.052,px)*(.4+.6*near);
  s.albedo*=1.+.07*border;
  s.rough-=.1*border;
  slope*=1.-.6*border;
  bool wideX=mod(cell.x,5.)<.5&&f.x<0.,wideY=mod(cell.y,5.)<.5&&f.y<0.;
  float groove=max(stripe(rim.x,wideX?.0095:.006,pxy.x),stripe(rim.y,wideY?.0095:.006,pxy.y));
  s.albedo*=1.-.24*(1.-smoothstep(.0,.03+px,edge))*(.5+mid.a);
  vec2 lip=(1.-smoothstep(.004,.017,rim))*sign(f);
  slope+=lip*.42*near*(1.-groove);
  vec3 filth=mix(vec3(.034,.031,.027),vec3(.042,.052,.024),smoothstep(.5,.7,mid.b));
  s.albedo=mix(s.albedo,filth,groove*.86);
  s.ao=mix(1.,.5,groove);
  s.rough=mix(s.rough,.95,groove);

  // Frost and lorries crack some of them.
  float low=2.4*(broad.g-.5)+1.7*(h.x-.5)+1.1*(mid.g-.5);
  if(h.w<.2){
    float a=h.z*3.3;
    vec2 dir=vec2(cos(a),sin(a));
    float bend=(texture(turbulence,p*.19+h.xy).r-.5)*.5+(fine.g-.5)*.07;
    float x=dot(f,dir)+(h.y-.5)*.55+bend;
    float crack=stripe(x,.0022+.002*fine.b,px);
    if(h.w<.07)crack=max(crack,stripe(dot(f,vec2(-dir.y,dir.x))+bend*1.4+.1,.002,px)*step(0.,x));
    s.albedo=mix(s.albedo,vec3(.03,.028,.025),crack*.85);
    s.ao*=1.-.5*crack;
    slope+=dir*.02*sign(x);
    low+=x>0.?.5:-.2;
  }

  // Stains: soaked-in drinks, tyre-black near the kerb, green shade.
  float stain=smoothstep(.55,.72,mid.g*.62+fine.a*.2+broad.b*.18);
  s.albedo*=1.-.3*stain;
  float verge=smoothstep(17.4,20.3,k.across);
  s.albedo*=mix(vec3(1.),vec3(.8,.785,.76),verge*(.4+.9*mid.a));
  float gum=0.;
  if(px<.05)for(int i=0;i<2;i++){
    float pitch=i==0?.37:.21;
    vec2 c=p/pitch+float(i)*.5,at=floor(c);
    vec4 e=hash42(at+float(i)*77.);
    float reach=(i==0?.009:.004)+.012*e.z*e.z*(i==0?1.:.4);
    vec2 to=(c-at-.18-.64*e.xy)*pitch;
    gum=max(gum,inside(length(to*vec2(1.,1.+.5*e.w))-reach,px)*step(e.w,.62)*(.55+.45*e.z));
  }else gum=.011;
  s.albedo=mix(s.albedo,vec3(.062,.06,.057),gum*.8);
  s.rough=mix(s.rough,.66,gum);
  slope*=1.-.8*gum;

  // Ramps to the crossings fall towards the road with flared sides.
  float beside=abs(abs(k.along)-18.95);
  if(k.across>18.2&&beside<1.95&&k.across<k.reach){
    vec2 out_=k.along==k.c.y?vec2(sign(k.c.x),0.):vec2(0.,sign(k.c.y));
    vec2 aside=k.along==k.c.y?vec2(0.,sign(k.c.y)):vec2(sign(k.c.x),0.);
    float flare=step(1.3,beside),start=k.across-18.55-.9*max(0.,beside-1.3);
    float ramp=step(0.,start);
    slope+=ramp*(out_*.083*(1.-flare)-aside*flare*.11*sign(abs(k.along)-18.95)+out_*.03*flare);
    bool mine=k.across-abs(k.along)>.02;
    s.albedo=mix(s.albedo,filth,stripe(start,.005,px)*.55*step(beside,1.3)*(mine?1.:0.));
    s.albedo*=1.+ramp*.06;
    float broom=sin((k.across+.004*fine.r)*900.)*near*(1.-smoothstep(.0008,.003,px));
    slope+=out_*broom*.1*ramp;
    low+=ramp*(k.across-19.3)*.9;
  }

  // Leaves gather around the trees and against the kerb.
  float row=min(min(abs(k.along),abs(k.along-10.)),abs(k.along+10.));
  float shed=smoothstep(3.4,.9,length(vec2(row,k.across-18.7)))*.4+.035*smoothstep(.5,.7,broad.a);
  vec4 leaf=litter(p,shed*smoothstep(.42,.62,mid.r*.6+broad.a*.4),px);
  s.albedo=mix(s.albedo,leaf.rgb,leaf.a);
  s.rough=mix(s.rough,.75,leaf.a);

  // Ventilation shafts of the subway open between the trees.
  float pick=hash12(k.side+3.7);
  vec2 vent=vec2(k.along-(pick>.76?5.:-5.),k.across-19.2);
  if(pick>.52&&abs(vent.x)<3.38&&abs(vent.y)<.78){
    float panel=(fract((vent.x+3.35)/1.675)-.5)*1.675;
    vec2 along=k.along==k.c.y?vec2(V.z,V.x):V.xz,size_=k.along==k.c.y?pxy.yx:pxy;
    s.f0=.04;
    if(abs(vent.x)<3.35&&abs(vent.y)<.75){bars(s,vec2(panel,vent.y),vec2(.8375,.75),size_,along,.034,.0045,.045);return;}
    s.albedo*=.8;
  }
  s.normal=normalize(N+EAST*slope.x+SOUTH*slope.y);
  float wet=max(climate.z,drenched(p));
  if(wet<=0.)return;
  float depth=low+1.6*wet-2.05-.12*(grit-1.)+.35*groove;
  float soak=max(smoothstep(.62,1.,wet),smoothstep(-1.3+.5*wet,-.1,depth));
  flood(s,depth,soak*min(1.,wet*3.),.56,.44);
}
`

const kerbs=`
// Granite, sawn on top and split in front, with the scrapes of car tyres.
// Stones are about two metres long. slab is the front of the pavement below.
void graniteKerb(inout Surface s,bool slab){
  bool x=slab?abs(N.x)>.5:box.x<box.z;
  float along=x?w.z:w.x,px=max(fwidth(along),fwidth(w.y)*.5);
  float stone=along/1.93,cell=floor(stone);
  float shift=(hash12(vec2(cell,floor(w.x/56.)+floor(w.z/56.)*9.))-.5)*.36;
  float along_=(stone-cell-.5+shift*.5)*1.93;
  float h=hash12(vec2(cell+step(.965,abs(along_)),floor(dot(w.xz,x?EAST.xz:SOUTH.xz)*.2)));
  bool top=N.y>.5;
  vec2 q=top?w.xz:vec2(along,w.y);
  vec4 speck=texture(turbulence,q*7.1),blotch=texture(turbulence,q*vec2(.21,.33)+h);
  float grain_=.5*(speck.a-.5)+.5*(speck.b-.5);
  s.albedo=mix(vec3(.29,.285,.275),vec3(.36,.345,.32),h)*(1.+1.15*grain_+.42*(blotch.r-.5));
  s.albedo=mix(s.albedo,vec3(.05,.05,.052),smoothstep(.62,.7,speck.a)*.5);
  s.rough=.8+.2*grain_;
  vec3 out_=x?vec3(sign(mod(w.x,56.)-28.),0.,0.):vec3(0.,0.,sign(mod(w.z,56.)-28.));
  vec3 run=x?SOUTH:EAST;
  float joint=stripe(abs(along_)-.965,.005,px);
  if(top){
    // The front edge is worn round and bright, the back is dirty.
    float e=.5*min(box.x,box.z)-dot(at,out_);
    float round_=1.-smoothstep(0.,.035,e);
    s.normal=normalize(N+out_*round_*.8);
    s.rough=mix(s.rough,.5,.5+.5*round_);
    s.albedo*=mix(vec3(.86,.85,.83),vec3(1.08),smoothstep(.3,0.,e));
    s.albedo*=1.-.3*smoothstep(.5,.75,blotch.g);
  }else{
    float high=clamp(w.y/.26,0.,1.);
    float scrape=smoothstep(.5,.72,texture(turbulence,vec2(along*.09+h,w.y*2.1)).g+.12*(blotch.b-.5))*smoothstep(.1,.35,high);
    s.albedo=mix(s.albedo,vec3(.035,.034,.033),scrape*.72);
    s.rough=mix(s.rough,.6,scrape);
    s.albedo*=mix(vec3(.34,.32,.29),vec3(1.),smoothstep(-.05,.62,high+.35*(blotch.a-.5)));
    vec2 chip=vec2(blotch.g-.5,speck.g-.5);
    s.normal=normalize(N+run*chip.x*.22+vec3(0.,1.,0.)*(chip.y*.3+.45*smoothstep(.93,1.,high)));
    s.ao=mix(.62,1.,smoothstep(0.,.45,high));
  }
  s.albedo=mix(s.albedo,vec3(.045,.042,.037),joint*.85);
  s.ao*=1.-.4*joint;
  float wet=max(climate.z,drenched(w.xz));
  if(wet<=0.)return;
  float soak=smoothstep(.5,1.,wet+.5*(blotch.g-.5));
  flood(s,-1.,max(soak,top?0.:wet*smoothstep(.6,.05,w.y/.26)),.6,.34);
}
`

const iron=`
// Granite setts around bare soil with leaves and weeds.
void treePit(inout Surface s,vec2 p,vec4 d,float px){
  vec2 e=.5*box.xz-abs(at.xz);
  float rim=min(e.x,e.y),along=e.x<e.y?at.z:at.x;
  vec4 mid=texture(turbulence,p*.13),fine=texture(turbulence,p*.83);
  if(rim<.125){
    float k=along/.21,cell=floor(k);
    vec2 f=vec2((k-cell-.5)*.21,rim-.0625),a=vec2(.105,.0625)-abs(f);
    float h=hash12(vec2(cell,step(e.x,e.y)+2.*step(0.,at.x)+4.*step(0.,at.z))),gap=min(a.x,a.y);
    float body=1.-inside(gap-.008,px);
    s.albedo=mix(vec3(.05,.043,.034),mix(vec3(.17,.165,.158),vec3(.27,.26,.245),h)*(.75+.5*fine.b),body);
    s.rough=mix(.95,.7,body);
    vec2 pillow=(1.-smoothstep(.0,.035,a))*sign(f)*(1.-smoothstep(.004,.02,px));
    vec3 across=e.x<e.y?EAST*sign(at.x):SOUTH*sign(at.z),run=e.x<e.y?SOUTH:EAST;
    s.normal=normalize(N+(run*pillow.x-across*pillow.y)*.7*body);
    s.ao=mix(.55,1.,body);
  }else{
    Grain g=grain(SOIL,p,1.3,1.6,d);
    s.albedo=vec3(.082,.063,.044)*(.7+.6*mid.r)*g.tone;
    s.rough=.96;
    s.normal=normalize(N+(EAST*g.slope.x+SOUTH*g.slope.y)*1.1);
    s.ao=clamp(.45+.6*luma(g.tone),.4,1.)*smoothstep(.09,.24,rim);
    float weed=smoothstep(.56,.66,mid.g*.7+fine.g*.3);
    s.albedo=mix(s.albedo,vec3(.055,.085,.022)*(.5+fine.a),weed*.8);
    vec4 leaf=litter(p,.5,px);
    s.albedo=mix(s.albedo,leaf.rgb,leaf.a);
  }
  if(climate.z>0.)flood(s,-1.,smoothstep(.2,1.,climate.z+.3*(mid.b-.5)),.5,.5);
}
// Raised domes that warn at the edge of a crossing.
void tactile(inout Surface s,vec2 p,float px){
  vec2 k=at.xz/.06,f=(fract(k)-.5)*.06;
  float r=length(f),near=1.-smoothstep(.014,.036,px);
  float dome=mix(.25,1.-smoothstep(.009,.0125,r),near);
  vec4 mid=texture(turbulence,p*.31),fine=texture(turbulence,p*1.3);
  float dirt=smoothstep(.3,.75,mid.r*.7+fine.g*.4-.24*dome);
  s.albedo=mix(vec3(luma(base))*.25+base*vec3(.46,.42,.5),vec3(.1,.088,.072),dirt*.7)*mix(.82,1.3,dome);
  s.rough=mix(.86,.62,dome);
  vec2 tilt=f/max(r,.001)*smoothstep(.005,.0105,r)*(1.-smoothstep(.0115,.014,r))*near;
  s.normal=normalize(N+EAST*tilt.x+SOUTH*tilt.y);
  vec2 e=.5*box.xz-abs(at.xz);
  float seam=max(stripe(min(e.x,e.y)-.012,.005,px),stripe((fract((box.x>box.z?at.x:at.z)/.61)-.5)*.61,.003,px));
  s.albedo*=1.-.7*seam;
  s.ao=mix(1.,.8,near*(1.-dome));
  if(climate.z>0.)flood(s,1.35*climate.z-1.2-.6*dome+1.4*(mid.g-.5),smoothstep(.2,1.,climate.z),.55,.4);
}
// Small parts that lie in the street and belong to its surface. Returns
// false for anything else, which keeps its own material.
bool groundPart(inout Surface s){
  vec2 p=w.xz;
  at=turnBy(local);
  box=abs(turnBy(size));
  if(id==1.){
    if(box.y>.3||max(box.x,box.z)<8.||min(box.x,box.z)>.5)return false;
    graniteKerb(s,false);
    return true;
  }
  vec4 d=spread(p);
  float px=max(length(d.xy),length(d.zw));
  if(id==0.){
    // The gutter collects what the rain washes along.
    if(box.y>.08||max(box.x,box.z)<8.||w.y>.1)return false;
    vec4 mid=texture(turbulence,p*.17),fine=texture(turbulence,p*1.1);
    s.albedo=mix(vec3(.05,.047,.042),vec3(.105,.095,.08),mid.r)*(.7+.6*fine.g);
    s.rough=.9;
    vec4 leaf=litter(p,.36*smoothstep(.4,.6,mid.g),px);
    s.albedo=mix(s.albedo,leaf.rgb,leaf.a);
    if(climate.z>0.)flood(s,1.5*climate.z+2.2*(mid.b-.5)-.35,smoothstep(.1,.7,climate.z),.5,.36);
    return true;
  }
  if(id!=19.&&id!=22.||N.y<.5)return false;
  float wide=min(box.x,box.z),long_=max(box.x,box.z);
  if(wide>1.2&&long_<2.4){treePit(s,p,d,px);return true;}
  if(tint.r>.6&&long_>1.8&&wide>.4){tactile(s,p,px);return true;}
  if(wide>.7&&long_<.95){
    Street r;
    r.mid=texture(turbulence,p*.4);r.albedo=vec3(.05);r.rough=.8;r.ao=1.;r.f0=.04;r.low=.2;r.grit=1.;r.fresh=0.;r.slope=vec2(0.);
    r.tyre=.55;
    ironCover(r,at.xz,.5*wide-.05,hash12(floor(p-at.xz+.5)),px,.4);
    s.albedo=r.albedo;s.rough=r.rough;s.f0=r.f0;s.ao=r.ao;
    s.normal=normalize(N+EAST*r.slope.x+SOUTH*r.slope.y);
    if(climate.z>0.)flood(s,1.5*climate.z-1.3+1.2*(r.mid.g-.5),climate.z,.6,.3);
    return true;
  }
  if(wide>.3&&long_<1.2){
    bool x=box.x<box.z;
    vec2 pxy=max(vec2(length(d.xz),length(d.yw)),1e-4);
    bars(s,x?at.zx:at.xz,.5*vec2(long_,wide),x?pxy.yx:pxy,x?V.zx:V.xz,.056,.012,.05);
    return true;
  }
  return false;
}
`
export const pavingGLSL=`
// Some parts lie on their side. at and box are the place on the part and its
// size along the world axes.
vec3 turnBy(vec3 p){return p+2.*cross(spin.xyz,cross(spin.xyz,p)+spin.w*p);}
vec3 at,box;
`+kerbs+flags+iron
