import {DOME,HIGH,LINER,SEGMENT,outline} from '../../game/areas/reactor-shapes.js'
import {POOL,POOL_WATER} from '../../game/areas/reactor-works.js'

// Surfaces of the reactors of Dynamo Flats. The number of a part (`seed`) of
// concrete picks one:
//   298           the water of the fuel pool, with the racks that glow below it
//   400+k+16*ring the wall and the dome of a reactor building, segment k of a ring
//   496+ring      the steel liner behind it, and the bars in the concrete
// Moving concrete adds 1024 to its number, see partParam in batches.js.
const {steps,rings,radius,thick,spring}=DOME,float=v=>Number(v).toFixed(4)
const middles=rings.map((_,i)=>float((outline(steps[i]).y+(i===rings.length-1?HIGH:outline(steps[i+1]).y))/2)).join(',')

export const reactorGLSL=`
const float domeMiddle[${rings.length}]=float[${rings.length}](${middles});
const float domeStep[${rings.length}]=float[${rings.length}](${rings.map(r=>float(2*Math.PI/r.n)).join(',')});
const float domeShift[${rings.length}]=float[${rings.length}](${rings.map(r=>float(r.shift)).join(',')});
const float DOME_R=${float(radius)},DOME_THICK=${float(thick)},DOME_SPRING=${float(spring)};
bool reactorPart(float code){return id==1.&&(code>=${SEGMENT}.&&code<512.||code==${POOL_WATER}.);}

// Where a point of the shell lies: metres round it, metres up along the outside,
// and how deep it is under the outer face.
vec3 onShell(vec3 p,float height,float angle){
  if(height<DOME_SPRING)return vec3(angle*DOME_R,height,DOME_R-length(p.xz));
  vec3 d=vec3(p.x,height-DOME_SPRING,p.z);
  float r=length(d),lean=asin(clamp(d.y/max(r,.01),0.,1.));
  return vec3(angle*DOME_R*cos(lean),DOME_SPRING+lean*DOME_R,DOME_R-r);
}
void domeSurface(inout Surface s,float code){
  float n=code-${SEGMENT}.,ringf=floor(n/16.);
  int ring=int(clamp(ringf,0.,${rings.length-1}.));
  float px=pixelSize(),height=domeMiddle[ring]+local.y,turnBy=(n-16.*ringf+domeShift[ring])*domeStep[ring];
  float angle=atan(local.x,local.z);
  // The face of the box turned back, so that the photo has no seam at the joints.
  float round=angle+turnBy;
  vec3 at=onShell(local,height,round);
  float r=max(length(local.xz),.05);
  vec3 radial=vec3(local.x,0.,local.z)/r,side=vec3(radial.z,0.,-radial.x),up=normalize(cross(side,face)+vec3(0.,1e-4,0.));
  if(up.y<0.)up=-up;
  if(at.z>.12){
    // A broken border: grey stones in pale mortar, darker towards the steel.
    vec4 rough=speck(local*5.3),fine=speck(local*27.);
    float stone=smoothstep(.52,.60,rough.y*.55+fine.x*.45);
    s.albedo=mix(vec3(.43,.405,.365),vec3(.25,.235,.225)*(.7+.6*fine.y),stone*.75)*(.60+.55*rough.x);
    s.rough=.95;
    relief(s,rough.yzw*.34+fine.yzw*.16*resolved(.05,px));
    s.ao*=.82;
    return;
  }
  // Cast in lifts of three metres, in forms of 1.2 by 3 with four holes of the ties each.
  float girth=max(1.,floor(6.2831853*DOME_R*cos(max(0.,(at.y-DOME_SPRING)/DOME_R))/2.4+.5));
  float panel=round/6.2831853*girth,lift=at.y/3.,day=floor(lift);
  vec2 cell=vec2(fract(panel),fract(lift)),metres=vec2(cell.x*2.4,cell.y*3.);
  float edgeUp=min(cell.y,1.-cell.y)*3.,edgeSide=min(cell.x,1.-cell.x)*2.4;
  float joint=lineAA(edgeUp,.024,px)*resolved(1.2,px)+.6*lineAA(edgeSide,.012,px)*resolved(.5,px);
  vec2 hole=abs(metres-vec2(1.2,1.5))-vec2(.72,.92);
  float tie=(1.-smoothstep(.028-px,.036+px,length(hole)))*resolved(.10,px);
  vec2 m=vec2(panel*2.4/3.,at.y/3.);
  vec2 dx=vec2(dot(side,dFdx(local)),dot(up,dFdx(local)))/3.,dy=vec2(dot(side,dFdy(local)),dot(up,dFdy(local)))/3.;
  vec3 c=textureGrad(pbrColor,vec3(m,float(CONCRETE)),dx,dy).rgb/max(pbrMean[CONCRETE].rgb,vec3(.01));
  vec4 d=textureGrad(pbrDetail,vec3(m,float(CONCRETE)),dx,dy);
  vec2 axis=vec2(sin(round),cos(round))*DOME_R;
  float broad=grain3(vec3(axis*.11,at.y*.07)).x,slow=grain3(vec3(axis*.55,at.y*.012+7.)).x;
  float run=slow*.36+grain3(vec3(axis*2.1,at.y*.03+3.)).x*.40+mix(.5,grain3(vec3(axis*6.7,at.y*.06)).x,resolved(.16,px))*.24;
  float pour=(hash12(vec2(day,3.))-.5)*.10+(hash12(vec2(day,floor(panel)))-.5)*.07*resolved(1.6,px);
  vec3 tone=base*mix(vec3(1.),c,.62)*(.86+.26*broad)*(1.+pour);
  // Rain runs off the dome over the cornice and leaves its tracks on the wall.
  float under=DOME_SPRING-at.y,below=under>0.?exp(-under/(5.+20.*slow*slow)):.55*smoothstep(0.,14.,-under);
  float streak=smoothstep(.45,.68,run)*(.10+.9*below);
  s.albedo=mix(tone,tone*vec3(.44,.42,.375),streak*.72);
  s.albedo=mix(s.albedo,s.albedo*vec3(.62,.66,.50),smoothstep(5.,.4,at.y)*smoothstep(.40,.62,broad*.5+run*.5)*.8);
  s.albedo*=1.-.30*clamp(joint,0.,1.);
  s.albedo*=1.-.55*tie;
  s.rough=clamp(d.b+.10,.5,1.);
  s.f0=.04;
  vec2 tilt=-(d.rg*2.-1.)*.5*resolved(.3,px);
  relief(s,side*tilt.x+up*tilt.y);
}
// The lamps on the inside of the wall, three rings of them, as light on whatever
// lies behind it: no lamp of the engine reaches into a closed dome.
float domeLamps(float round,float height){
  float sum=0.;
  for(int i=0;i<3;i++){
    float shift=i==1?.5:0.,at=i==0?7.2:i==1?18.6:26.4,a=(fract(round/.62831853-shift+.5)-.5)*.62831853*DOME_R,h=height-at;
    sum+=1./(1.+(a*a+h*h*(h>0.?.9:.35))*.22);
  }
  return sum;
}
void linerSurface(inout Surface s,float code){
  int ring=int(clamp(code-${LINER}.,0.,${rings.length-1}.));
  float px=pixelSize(),height=domeMiddle[ring]+local.y;
  vec3 at=onShell(local,height,atan(local.x,local.z));
  vec4 blot=speck(local*3.1),fine=speck(local*17.);
  if(at.z<DOME_THICK-.01){
    // A bar: brown rust, with the ribs of its rolling.
    s.albedo=vec3(.155,.082,.048)*(.55+.9*blot.x);
    s.metal=.3;
    s.rough=.82;
    return;
  }
  // Plates of 3 by 2.4 m, welded, in pale green paint that comes off along the seams.
  float girth=max(1.,floor(6.2831853*DOME_R*cos(max(0.,(at.y-DOME_SPRING)/DOME_R))/3.+.5)),u=(at.x/(6.2831853*DOME_R)+4.)*girth,v=at.y/2.4;
  u+=.5*mod(floor(v),2.);
  float seam=min(min(fract(u),1.-fract(u))*3.,min(fract(v),1.-fract(v))*2.4),weld=lineAA(seam,.022,px)*resolved(.4,px);
  float broad=speck(local*.43).x,sheet=hash12(vec2(floor(u),floor(v)));
  float worn=smoothstep(.64,.80,blot.x*.5+fine.x*.34+.18*smoothstep(.14,.0,seam)*smoothstep(.4,.6,broad));
  s.albedo=mix(base*(.84+.22*broad+.08*sheet),vec3(.18,.10,.062),worn*.8)*(1.-.22*weld);
  s.rough=mix(.42,.8,worn);
  s.f0=.05;
  relief(s,blot.yzw*.006+fine.yzw*.004*resolved(.06,px));
  // Only the side that looks into the building has the light of its lamps.
  vec3 toAxis=normalize(vec3(-local.x,height>DOME_SPRING?-(height-DOME_SPRING)*.8:0.,-local.z));
  float inwards=seed<1024.?smoothstep(-.1,.4,dot(turned(N),toAxis)):0.;
  float beneath=smoothstep(DOME_SPRING+12.,8.,height);
  s.emit=s.albedo*vec3(1.,.50,.18)*inwards*(7.*domeLamps(atan(local.x,local.z)+domeShift[ring]*domeStep[ring],height)+.5+1.3*beneath);
}

// The pool, ${POOL.deep} m of the clearest water. The view goes on below the surface and
// meets the racks, a wall or the floor. Old fuel makes the water shine blue.
void poolSurface(inout Surface s){
  vec4 wave=texture(turbulence,w.xz*.11+vec2(time*.012,-time*.009)),small=texture(turbulence,w.zx*.37-vec2(time*.02,time*.015));
  vec3 rip=vec3((wave.r-.5)*.05+(small.g-.5)*.035,0.,(wave.g-.5)*.05+(small.r-.5)*.035);
  s.normal=normalize(vec3(0.,1.,0.)+rip);
  s.albedo=vec3(.002,.006,.010);
  s.rough=.05;
  s.f0=.022;
  if(face.y<.5)return;
  vec3 d=refract(-V,s.normal,.75);
  if(dot(d,d)<.01)d=vec3(0.,-1.,0.);
  d.y=min(d.y,-.05);
  vec2 rim=size.xz*.5;
  vec3 from=vec3(local.x,0.,local.z),far=(vec3(d.x>0.?rim.x:-rim.x,-${POOL.deep}.,d.z>0.?rim.y:-rim.y)-from)/vec3(abs(d.x)<1e-4?1e-4:d.x,d.y,abs(d.z)<1e-4?1e-4:d.z);
  float reach=min(far.y,min(far.x>0.?far.x:1e3,far.z>0.?far.z:1e3));
  const float RACK=-7.4;
  // The tops of the racks, a field of cells with lanes between their blocks.
  float down=RACK/d.y;
  vec3 hit=from+d*reach,top=from+d*down;
  float glow=0.;
  vec3 seen;
  vec2 inside=rim-abs(top.xz)-vec2(.7,.9);
  if(down<reach&&min(inside.x,inside.y)>0.){
    vec2 block=abs(fract(top.xz/vec2(2.6,3.3)+.5)-.5)*vec2(2.6,3.3),cell=abs(fract(top.xz/.44)-.5)*.44;
    float lane=smoothstep(1.16,1.22,block.x)+smoothstep(1.50,1.56,block.y),px=pixelSize()*(1.+down/max(dist,.1));
    float frame=smoothstep(.045+px,.03-px,.22-max(cell.x,cell.y)),number=hash12(floor(top.xz/.44)+3.);
    float full=step(.16,number);
    seen=mix(mix(vec3(.02,.10,.30),vec3(.30,.85,1.6),full*(.35+.65*number)),vec3(.10,.17,.24),frame);
    seen=mix(seen,vec3(.06,.34,1.1),clamp(lane,0.,1.)*.85);
    reach=down;
    glow=1.;
  }else{
    // Steel sheets on the walls, lit from below.
    float depth=-hit.y,low=smoothstep(0.,${POOL.deep}.,depth);
    vec2 on=abs(hit.x)>rim.x-.02?hit.zy:abs(hit.z)>rim.y-.02?hit.xy:hit.xz;
    vec2 plate=abs(fract(on/vec2(1.5,2.))-.5)*vec2(1.5,2.);
    float seam=step(.735,plate.x)+step(.985,plate.y);
    seen=mix(vec3(.10,.17,.20),vec3(.05,.42,1.15),low*low)*(1.-.22*min(seam,1.));
  }
  // What the water swallows and what it adds on the way.
  vec3 clear=exp(-reach*vec3(.20,.045,.018));
  float mid=clamp((from.y+d.y*reach*.5)/-${POOL.deep}.,0.,1.);
  s.emit=(seen*clear+vec3(.012,.19,.62)*(1.-exp(-reach*.13))*(.35+1.1*mid))*(1.55+.16*sin(time*.7+w.x))*(.92+.16*wave.b);
}
void reactorSurface(inout Surface s,float code){
  if(code==${POOL_WATER}.)poolSurface(s);
  else if(code>=${LINER}.)linerSurface(s,code);
  else domeSurface(s,code);
}
`
