import {SHELL} from '../../game/areas/power-shapes.js'

// Surfaces of the works on the shores: thin concrete that was cast ring by ring
// and washed by the rain of decades, bands of paint on a chimney, corrugated
// steel, wire mesh and solar cells. The number of a part (`seed`) picks one:
//   concrete 290 cast stack, 291 the same painted, 300+k+16*ring plate of a shell,
//            292 gravel and 296 a round patch of it, 294 and 295 the same of coal
//            dust, 293 loose coal
//   louver   100+storey corrugated sheet, 200+storey with a glass strip per bay,
//            110 wire mesh, 120 solar cells
// Moving concrete adds 1024 to its number, see partParam in batches.js.
const middles=SHELL.rings.slice(1).map((y,i)=>((y+SHELL.rings[i])/2).toFixed(1)).join(',')
const step=(2*Math.PI/SHELL.columns).toFixed(6),crown=SHELL.rings.at(-1).toFixed(1)

export const plantGLSL=`
const float shellMiddle[${SHELL.rings.length-1}]=float[${SHELL.rings.length-1}](${middles});
bool plantPart(float code){return id==1.&&code>=290.&&code<400.||id==19.&&code>=100.;}

// Concrete round an axis. Everything is measured round it and up it, in whole
// repeats, so that the streaks run on over the joints between two plates.
void castRound(inout Surface s,float code){
  float r=max(length(local.xz),.05),angle=atan(local.x,local.z),px=pixelSize();
  vec3 radial=vec3(local.x,0.,local.z)/r,round=vec3(radial.z,0.,-radial.x);
  bool shell=code>=300.,painted=code==291.;
  float wide=shell?18.:size.x*.5,height=(w-turned(local)).y+local.y,top=shell?${crown}:90.;
  if(shell){
    float n=code-300.,ring=floor(n/16.);
    height=shellMiddle[int(clamp(ring,0.,${SHELL.rings.length-2}.))]+local.y;
    angle+=(n-16.*ring+.5*mod(ring,2.))*${step};
  }
  float facing=dot(face,radial);
  // The underside of the lowest ring and the rim come out of the same forms as
  // the wall. Their photo lies along the radius.
  bool lying=shell&&abs(face.y)>.72&&(height<${SHELL.rings[0]+1}.||height>top-1.);
  if(abs(facing)<.72&&!lying){
    // The edge of a broken plate. Noise that is not askew would draw squares on it.
    vec4 rough=speck(local*7.3),fine=speck(local*31.);
    s.albedo=vec3(.40,.37,.33)*(.62+.5*rough.x+.3*fine.x*resolved(.04,px));
    s.rough=.93;
    relief(s,(rough.yzw*.22+fine.yzw*.12*resolved(.04,px)));
    return;
  }
  float turns=angle/6.2831853,girth=6.2831853*wide,photos=max(1.,floor(girth/3.+.5));
  // Its own slopes, or the photo would show a seam where the angle jumps.
  float along=photos/(6.2831853*r);
  vec3 rise=lying?radial:vec3(0.,1.,0.);
  vec2 m=vec2(turns*photos,(lying?r:height)/3.);
  vec2 dx=vec2(dot(round,dFdx(local))*along,dot(rise,dFdx(local))/3.),dy=vec2(dot(round,dFdy(local))*along,dot(rise,dFdy(local))/3.);
  vec3 c=textureGrad(pbrColor,vec3(m,float(CONCRETE)),dx,dy).rgb/max(pbrMean[CONCRETE].rgb,vec3(.01));
  vec4 d=textureGrad(pbrDetail,vec3(m,float(CONCRETE)),dx,dy);
  vec2 axis=vec2(sin(angle),cos(angle))*wide;
  float broad=grain3(vec3(axis*.12,height*.06)).x,slow=grain3(vec3(axis*.62,height*.011+7.)).x;
  float run=slow*.34+grain3(vec3(axis*2.3,height*.03+3.)).x*.40+mix(.5,grain3(vec3(axis*7.1,height*.07)).x,resolved(.16,px))*.26;
  // Rain washes the rim down the wall. Every streak ends somewhere else.
  float below=max(top-height,0.),reach=shell?7.+58.*slow*slow:5.+22.*slow*slow;
  float streak=smoothstep(.44,.66,run)*(.20+.80*exp(-below/reach));
  // One lift of the formwork a day, and the seams of its panels.
  float lift=height/1.5,day=floor(lift),edge=min(fract(lift),1.-fract(lift))*1.5,panel=turns*floor(girth/2.24+.5);
  float joint=lineAA(edge,.026,px)*resolved(1.1,px)+.55*lineAA(abs(fract(panel)-.5)*2.24,.012,px)*resolved(.5,px);
  float pour=(hash12(vec2(day,3.))-.5)*.15+(hash12(vec2(day,floor(panel+.5)))-.5)*.09*resolved(1.6,px);
  vec3 tone=base*mix(vec3(1.),c,.75)*(.84+.30*broad)*(1.+pour);
  s.rough=clamp(d.b+.12,.5,1.);
  if(painted){
    // Paint chalks, and comes off in small scales where the soot runs.
    float scale=grain3(vec3(axis*2.4,height*1.7)).x*.45+grain3(vec3(axis*8.,height*6.)).x*.40+slow*.15;
    tone=mix(base*(.80+.28*broad),vec3(.40,.37,.32)*c,smoothstep(.655,.69,scale)*.7);
    s.rough=.62;
  }
  s.albedo=mix(tone,tone*vec3(.36,.345,.31),streak*(painted?.55:.80));
  if(!shell)s.albedo*=mix(1.,.38,smoothstep(12.,0.,below)*(.6+.4*run));
  else s.albedo*=mix(1.,.62,smoothstep(3.2,0.,below)*(.5+.5*run));
  s.albedo*=1.-.34*clamp(joint,0.,1.);
  // Algae above the spray of the basin and on the wet side within.
  if(shell){
    float moss=smoothstep(17.,7.5,height)*smoothstep(.34,.60,broad*.6+run*.4);
    s.albedo=mix(s.albedo,vec3(.075,.090,.052),moss*.62);
    if(facing<0.){s.albedo*=vec3(.50,.52,.47);s.rough=.72;}
  }
  s.f0=.04;
  vec2 tilt=-(d.rg*2.-1.)*.55*resolved(.3,px);
  relief(s,round*tilt.x+rise*tilt.y);
}

// Stones laid over the yard, and the dust that the belts have lost. Its edge
// frays, and weeds grow where no wheel comes.
void strewnSurface(inout Surface s,float code){
  if(face.y<.5)discard;
  vec2 p=w.xz,here=local.xz/size.xz*2.,rim=size.xz*.5-abs(local.xz);
  vec4 d=spread(p),broad=texture(turbulence,p*.029),mid=texture(turbulence,p*.15),fine=texture(turbulence,p*.79);
  float edge=code>=295.?(1.-length(here))*min(size.x,size.z)*.5:min(rim.x,rim.y);
  if(edge<1.5*mid.a+.5*fine.g-.75)discard;
  bool coal=code<296.&&code>293.;
  Grain g=grain(RUBBLE,p,coal?1.3:.95,.7,d);
  float shade=luma(g.tone);
  if(coal){
    // Thick dust is black, between it the ground shows brown.
    float thick=smoothstep(.36,.60,broad.g*.5+mid.b*.5)*smoothstep(-.2,2.6,edge-1.5*mid.a);
    s.albedo=mix(vec3(.082,.073,.061),vec3(.0125,.0122,.0130),.35+.65*thick)*(.45+.6*shade);
    s.rough=.86;
  }else{
    s.albedo=base*mix(vec3(1.),g.tone,.85)*(.72+.42*broad.r+.18*(mid.g-.5));
    float weeds=smoothstep(.53,.66,mid.b*.6+broad.b*.4)*(.35+.65*smoothstep(7.,.5,edge));
    s.albedo=mix(s.albedo,vec3(.060,.074,.030)*(.5+.7*fine.r),weeds*.75);
    s.rough=.93;
  }
  s.f0=.04;
  s.ao=clamp(.45+.55*shade,.4,1.);
  s.normal=normalize(s.normal+(EAST*g.slope.x+SOUTH*g.slope.y)*.95);
  streetPart=true;
  if(climate.z>0.)flood(s,1.3*climate.z+2.*(mid.b-.5)-.55,smoothstep(.1,.7,climate.z),.5,.36);
}
// The heap: lumps in the hand's size, fresh ones that shine, runs of dust.
void coalSurface(inout Surface s){
  vec2 p=w.xz;
  vec4 d=spread(p),runs=texture(turbulence,vec2(p.y*.19,w.y*.021)),broad=texture(turbulence,p*.037);
  mat2 other=mat2(.8,.6,-.6,.8);
  Grain big=grain(RUBBLE,p,2.9,.7,d),small=still(RUBBLE,p*other,.83,spread(p*other));
  float shade=luma(big.tone)*.55+luma(small.tone)*.45,dust=smoothstep(.50,.72,runs.r*.62+broad.g*.38);
  s.albedo=mix(vec3(.0100,.0098,.0108),vec3(.030,.0275,.025),dust*.55)*(.28+.75*shade);
  float glint=hash12(floor(p*19.)+floor(w.y*13.));
  s.rough=mix(mix(.80,.34,step(.82,glint)),.9,dust);
  s.f0=.055;
  s.ao=clamp(.35+.62*shade,.3,1.);
  vec2 slope=big.slope*1.25+transpose(other)*small.slope*.8;
  s.normal=normalize(s.normal+EAST*slope.x+SOUTH*slope.y);
}

void meshSurface(inout Surface s,vec2 at,float px){
  // Rhombs of wire. Too far away for single wires they thin out as noise.
  vec2 g=vec2(at.x+at.y,at.x-at.y)/.092;
  float near=resolved(.065,px),wire=max(lineAA(abs(fract(g.x)-.5)*.065,.0032,px),lineAA(abs(fract(g.y)-.5)*.065,.0032,px));
  if(mix(.16,wire,near)<mix(ign(gl_FragCoord.xy,frameIndex),.5,near*.9))discard;
  s.albedo=base*.7;
  s.metal=1.;
  s.rough=.45;
}
void cellSurface(inout Surface s,float px){
  if(face.y<.9){s.rough=.5;return;}
  vec2 module=vec2(1.09,1.78),q=local.xz/module+vec2(.5*mod(floor(size.x/module.x+.5),2.),0.),f=(fract(q)-.5)*module;
  vec2 cell=abs(fract(f/.178)-.5)*.178;
  float frame=max(lineAA(module.x*.5-abs(f.x),.016,px),lineAA(module.y*.5-abs(f.y),.016,px));
  float line=max(lineAA(.089-cell.x,.0022,px),lineAA(.089-cell.y,.0022,px));
  s.albedo=mix(vec3(.010,.020,.052)*(.8+.5*hash12(floor(f/.178)+floor(q)*7.)),vec3(.30,.33,.36),line*.6);
  s.albedo=mix(s.albedo,vec3(.55),frame);
  s.rough=mix(.09,.4,frame);
  s.f0=mix(.075,.05,frame);
  // Dust gathers along the lower edge.
  s.albedo+=vec3(.05,.045,.036)*smoothstep(.3,1.,local.z/size.z+.5)*grain3(vec3(local.xz*3.,1.)).x;
}

// Trapezoid sheets, one metre wide, screwed on with a lap at every storey.
void sheetSurface(inout Surface s,float code){
  float px=pixelSize();
  bool side=abs(face.x)>.5,lying=abs(face.y)>.6,turnedRoof=size.z>size.x;
  vec2 span=lying?(turnedRoof?size.zx:size.xz):side?size.zy:size.xy,at=lying?(turnedRoof?local.zx:local.xz):side?local.zy:local.xy;
  if(code<111.&&code>=110.){meshSurface(s,at,px);return;}
  if(code<121.&&code>=120.){cellSurface(s,px);return;}
  vec3 along=lying?(turnedRoof?vec3(0.,0.,1.):vec3(1.,0.,0.)):side?vec3(0.,0.,1.):vec3(1.,0.,0.);
  const float PITCHES=.26;
  float t=fract(at.x/PITCHES),near=resolved(PITCHES,px),v=mod(at.y+span.y*.5,4.);
  // Crown, flank, trough, flank.
  float flank=smoothstep(.34,.36,t)*(1.-smoothstep(.50,.52,t))-smoothstep(.84,.86,t)*(1.-smoothstep(.985,1.,t));
  float trough=smoothstep(.36,.52,t)*(1.-smoothstep(.84,1.,t));
  float sheet=floor(at.x/1.04),tier=floor((at.y+span.y*.5)/4.);
  float tone=hash12(vec2(sheet,tier*3.+floor(code/100.))+size.xy),cloud=grain3(vec3(at*vec2(.7,.33),tier)).x;
  s.albedo=min(base,vec3(.8))*(.86+.13*tone+.16*(cloud-.5));
  s.rough=.44+.16*cloud;
  s.f0=.05;
  relief(s,along*flank*.62*near);
  s.ao*=mix(.93,1.-.26*trough,near);
  if(!lying){
    // Rain takes the dirt down from the laps, rust starts at the cut edges.
    float lap=v<2.?v:4.-v,streaks=grain3(vec3(at.x*5.3,at.y*.32,tier)).x;
    s.albedo*=1.-.34*lineAA(lap,.02,px)*step(4.2,span.y+v);
    s.albedo*=1.-.24*smoothstep(.5,.86,streaks)*smoothstep(4.,1.,v);
    float eaten=smoothstep(.62,.8,grain3(vec3(at.x*1.7,at.y*.5,tier*5.+1.)).x)*smoothstep(.55,.0,lap)*step(3.9,span.y);
    s.albedo=mix(s.albedo,vec3(.16,.066,.030)*(.7+.6*streaks),eaten*.75);
    s.rough=mix(s.rough,.85,eaten);
    s.albedo*=1.-.30*smoothstep(2.6,.2,w.y)*(.5+.5*cloud);
  }
  if(code<200.||lying)return;
  // A strip of wired glass in the middle of every bay, floor over floor.
  float bays=max(1.,floor(span.x/5.2+.5)),u=mod(at.x+bays*2.6,5.2)-2.6;
  if(abs(u)>1.62)return;
  float post=lineAA(abs(abs(u)-1.57),.05,px),bars=max(lineAA(abs(fract(u/.785+.5)-.5)*.785,.022,px),lineAA(abs(fract(v/1.)-.5)*1.,.022,px));
  vec2 pane=vec2(floor(u/.785+.5),floor(v+.5)+tier*4.+floor(at.x/5.2)*17.);
  float luck=hash12(pane+code*.37),steel=max(post,bars*resolved(.3,px));
  s.albedo=mix(vec3(.020,.027,.030)*(1.+.9*luck),vec3(.055,.06,.058),step(.86,luck));
  s.rough=mix(.07,.35,step(.86,luck));
  s.f0=.085;
  s.normal=normalize(turned(face)+turned(along)*(luck-.5)*.02);
  s.ao=1.;
  // The halls are lit as long as the station feeds itself.
  s.emit=vec3(1.,.72,.40)*(1.-steel)*(.04+1.5*max(climate.x,.7*nightTime()))*(.35+.65*hash12(pane+3.))*step(luck,.8)*mix(.01,1.,mains(w.xz-N.xz*3.));
  s.albedo=mix(s.albedo,vec3(.30,.33,.33),steel);
  s.rough=mix(s.rough,.5,steel);
}
void plantSurface(inout Surface s){
  float code=mod(seed,1024.);
  if(id!=1.)sheetSurface(s,code);
  else if(code==293.)coalSurface(s);
  else if(code==292.||code>293.&&code<297.)strewnSurface(s,code);
  else castRound(s,code);
}
`
