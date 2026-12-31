import {SKIN} from '../../game/fighter-paint.js'

// Painted skin of the jet and of what hangs under it: sheets with joints, rows
// of fasteners, access doors, streaks that the airflow draws out, soot and worn
// edges. Texture coordinates are metres on the drawing: uv.x runs from the nose
// to the tail, uv.y across. They may be stretched, all widths are measured on
// the real surface. A negative uv.x stands for the length of the part itself.
// Needs finish.js.
export const airframeGLSL=`
// How a texture coordinate changes for each metre of the part.
vec3 climbOf(vec3 dx,vec3 dy,vec3 up,vec2 d){
  float area=dot(up,cross(dx,dy));
  return (cross(dy,up)*d.x+cross(up,dx)*d.y)/(abs(area)<1e-12?1e-12:area);
}
// The joint before and the one after x, in a row of uneven sheets.
vec3 jointsAt(float x,float wide,float uneven,float key){
  float i=floor(x/wide),low=-1e9,high=1e9,cell=i;
  for(float k=-1.;k<=2.;k++){
    float at=(i+k+uneven*(hash12(vec2(i+k,key))-.5))*wide;
    if(at<=x&&at>low){low=at;cell=i+k;}
    if(at>x)high=min(high,at);
  }
  return vec3(x-low,high-x,cell);
}
float rowOf(float along,float across,float every,float r){
  return length(vec2(across,(fract(along/every)-.5)*every))-r;
}
void hotMetal(inout Surface s,float px){
  float t=clamp(local.z/size.z+.5,0.,1.),turn=atan(local.x,local.y);
  float streak=grain3(vec3(turn*19.,t*1.7,3.)).x,cloudy=grain3(local*vec3(7.,7.,4.)).x;
  float heat=clamp(t+.22*(streak-.5)+.16*(cloudy-.5),0.,1.);
  vec3 straw=vec3(.50,.40,.27),violet=vec3(.27,.23,.33),steel=vec3(.23,.27,.34),burnt=vec3(.17,.15,.135);
  vec3 c=mix(vec3(.46,.44,.41),straw,smoothstep(.0,.25,heat));
  c=mix(c,violet,smoothstep(.25,.48,heat));
  c=mix(c,steel,smoothstep(.45,.68,heat));
  c=mix(c,burnt,smoothstep(.66,1.,heat));
  s.metal=1.;
  s.albedo=c*(.72+.56*streak);
  s.rough=.36+.2*cloudy+.12*smoothstep(.6,1.,heat);
}
void airframeSurface(inout Surface s){
  float code=seed-${SKIN.CODE}.,region=mod(code,10.),px=pixelSize();
  bool camouflage=code>=10.;
  if(region==${SKIN.HOT}.){hotMetal(s,px);return;}
  vec3 up=normalize(cross(dFdx(local),dFdy(local)));
  if(dot(up,face)<0.)up=-up;
  // Turned and lofted bodies measure along themselves, the lifting surfaces along the chord.
  vec2 q=vec2(uv.x<-.5?local.z:uv.x,uv.y),dx=dFdx(q),dy=dFdy(q);
  vec3 lx=dFdx(local),ly=dFdy(local);
  vec3 gx=climbOf(lx,ly,up,vec2(dx.x,dy.x)),gy=climbOf(lx,ly,up,vec2(dx.y,dy.y));
  vec2 per=max(vec2(length(gx),length(gy)),vec2(1e-3));   // units in a metre
  vec3 ax=gx/per.x,ay=gy/per.y;
  bool body=region<=2.,store=region==${SKIN.STORE}.,dart=region==${SKIN.DART}.,radome=region==${SKIN.RADOME}.;
  vec3 paint=base;
  // Two tones with a soft edge, sprayed over all joints.
  float cloudy=grain3(local*vec3(.9,.9,.62)+vec3(7.3,2.1,4.4)).x*.72+grain3(local*vec3(2.3,2.3,1.5)+3.).x*.28;
  if(camouflage)paint*=mix(1.26,.70,smoothstep(.475,.515,cloudy));
  // Faded by the sun, patch by patch.
  vec4 fade=grain3(local*vec3(3.1,3.1,2.2)+11.);
  paint*=.93+.14*fade.x;
  s.rough=.56+.1*(fade.x-.5);
  s.f0=.042;
  if(radome){
    // One smooth shell, rubbed by rain at the tip.
    float worn=smoothstep(-.25,-.5,local.z/size.z)*smoothstep(.42,.7,grain3(local*vec3(31.,31.,9.)).x);
    s.albedo=mix(paint,paint*1.7+.03,worn*.6);
    s.rough+=.12*worn;
    return;
  }
  float wide=dart?.62:store?.94:.88,tall=dart?9.:store?.70:.47;
  vec3 a=jointsAt(q.x,wide,.52,region*3.7+1.);
  vec3 b=jointsAt(q.y,tall,.36,a.z*1.31+region);
  vec4 d=vec4(a.xy/per.x,b.xy/per.y);
  vec2 m=d.xz;   // metres from the corner of the sheet
  float cell=hash12(vec2(a.z*7.1+region,b.z*3.3)),other=hash12(vec2(b.z*5.7+2.,a.z*1.9+region));
  float du=min(d.x,d.y),dv=min(d.z,d.w),edge=min(du,dv);
  // Each sheet has taken the paint in its own way.
  float tone=(cell-.5)*(camouflage?.17:.13);
  paint*=1.+tone;
  s.rough+=(other-.5)*.12;
  float joint=max(lineAA(du,.0026,px),lineAA(dv,.0022,px));
  float every=other>.6?.064:.034,r=other>.6?.0058:.0036;
  float dots=min(rowOf(m.y,du-.017,every,r),rowOf(m.x,dv-.017,every,r));
  // Doors for the ground crew: a round-cornered plate with screws in it.
  float door=0.,lid=0.;
  if(!dart&&cell>.42&&d.x+d.y>.42&&d.z+d.w>.26){
    vec2 half_=vec2(.085+.09*other,.055+.05*fract(cell*17.)),span=vec2(d.x+d.y,d.z+d.w);
    vec2 at=vec2(d.x,d.z)-mix(half_+.045,span-half_-.045,vec2(fract(other*13.),fract(cell*29.)));
    vec2 e=abs(at)-half_+.024;
    float rim=length(max(e,0.))+min(max(e.x,e.y),0.)-.024;
    door=lineAA(abs(rim),.0024,px);
    lid=step(rim,0.);
    paint*=1.+lid*(fract(cell*43.)-.45)*.16;
    vec2 k=abs(at)-half_+.013;
    vec2 mid=vec2(abs(abs(at.x)-half_.x*.36),abs(at.y));
    dots=min(dots,min(length(k),length(vec2(mid.x,mid.y-half_.y+.013)))-.0052);
  }
  float seen=resolved(.034,px),head=(1.-smoothstep(-.0012,.0012+px*.35,dots))*seen;
  joint=max(joint,door);
  // Dirt sits in the joints and is dragged backwards from them.
  float fine=grain3(vec3(q*vec2(1.6,34.),region)).x,coarse=grain3(vec3(q*vec2(.9,7.),region+5.)).x;
  float drag=exp(-d.x/.26)*smoothstep(.42,.86,fine)*.42+exp(-d.x/.8)*smoothstep(.5,.85,coarse)*.24;
  float halo=exp(-edge/.014)*.26*(.5+fade.x)+exp(-max(dots,0.)/.004)*.16*seen;
  float dirt=clamp(drag+halo+.13*smoothstep(.55,.85,coarse),0.,.8);
  if(body){
    float station=local.z+(region==2.?9.375:${SKIN.MIDDLE}),height=local.y+(region==0.?2.7:region==1.?2.64:2.11);
    // Behind the nozzle joint, behind the muzzle of the cannon, under the belly.
    float hot=smoothstep(12.1,13.75,station)*(.34+.5*coarse)*step(abs(local.x),.85);
    float smoke=local.x<0.?exp(-sq((height-2.37)/.13))*smoothstep(4.84,5.05,station)*exp(-(station-5.)/1.15)*(.55+.6*fine):0.;
    float oil=region==1.?smoothstep(1.35,1.,height)*smoothstep(.35,.8,fine)*.45:0.;
    dirt=clamp(dirt+hot+smoke*1.25+oil,0.,.92);
  }
  s.albedo=mix(paint,vec3(.035,.032,.030)+paint*.22,dirt*.82);
  // Bare metal and primer, but only where edges and screws have been worked on.
  float flake=grain3(vec3(q*61.,2.)).x*.6+grain3(vec3(q*23.,4.)).x*.4;
  float near=resolved(.018,px),wear=exp(-min(edge,max(dots,0.))/.016),chip=smoothstep(.80,.83,flake*.75+wear*.32-.05*step(.7,cell))*near*step(.3,other);
  s.albedo=mix(s.albedo,mix(vec3(.42,.43,.43),vec3(.31,.33,.25),step(.7,fract(cell*7.))),chip*.7);
  s.rough=mix(s.rough,.36,chip*.6);
  s.albedo*=mix(1.,.24,joint)*mix(1.,.82,head);
  s.ao=mix(1.,.5,joint);
  s.rough=mix(s.rough,.85,max(joint,dirt*.5));
  // Heads stand a little proud, sheets are drawn in between their rivets.
  float ring=smoothstep(-.0035,-.0005,dots)*(1.-smoothstep(-.0005,.0028,dots))*seen;
  vec2 lean=du-.017<dv-.017?vec2(sign(d.y-d.x)*(du-.017),(fract(m.y/every)-.5)*every):vec2((fract(m.x/every)-.5)*every,sign(d.w-d.z)*(dv-.017));
  relief(s,(ax*lean.x+ay*lean.y)*ring*-70.*step(edge,.03));
  vec2 oilcan=(vec2(d.x,d.z)/max(vec2(d.x+d.y,d.z+d.w),vec2(.05))-.5)*(other-.4);
  relief(s,(ax*oilcan.x+ay*oilcan.y)*.035+(ax*(fade.y-.0)+ay*fade.z)*.003);
}
`
