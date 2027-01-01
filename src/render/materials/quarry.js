// The floor of Greyrock Quarry. The number of a part of concrete picks it:
//   297   crushed stone: dust, damp places, and where trucks have crossed it in wide bends
//   299   a haul road, whose tracks follow the z axis of the part
export const quarryGLSL=`
bool quarryPart(float code){return id==1.&&(code==297.||code==299.);}

// Many curved lanes lie side by side like the lines of a map. Gives the metres from the
// middle of the closest one, and the way it runs.
vec3 quarryLane(vec2 p,bool other){
  if(other)p=vec2(p.y,-p.x)+47.;
  float a=p.y*.019+1.,b=p.x*.031+p.y*.023;
  vec2 slope=vec2(.037+.01705*cos(b),.0285*cos(a)+.01265*cos(b));
  float steep=length(slope),off=(fract(p.x*.037+1.5*sin(a)+.55*sin(b))-.5)/steep;
  vec2 along=vec2(-slope.y,slope.x)/steep;
  return vec3(off,other?vec2(-along.y,along.x):along);
}
// A truck went here: two tyres, a metre wide, with coarse lugs, and a low rim beside them.
//   press  how much the ground is rolled flat   lug  the prints   lean  slope of the rims
void quarryPass(float off,float run,vec2 across,float weight,inout float press,inout float lug,inout vec2 lean){
  float side=abs(off)-2.1,wide=abs(side),in1=smoothstep(.56,.44,wide)*weight;
  press=max(press,in1);
  lug=max(lug,in1*smoothstep(.17,.27,abs(fract(run/.66+wide*.5)-.5)));
  lean+=across*sign(off)*sign(side)*weight*smoothstep(.40,.54,wide)*smoothstep(.80,.60,wide);
}
void quarrySurface(inout Surface s,float code){
  if(face.y<.5)discard;
  // A slope is tipped gravel: nobody drives there and no water stays on it.
  bool road=code==299.,bank=s.normal.y<.93;
  vec2 p=w.xz,rim=size.xz*.5-abs(local.xz),lean=vec2(0.);
  vec4 d=spread(p),broad=texture(turbulence,p*.017),mid=texture(turbulence,p*.11),fine=texture(turbulence,p*.83);
  float edge=road?rim.x:min(rim.x,rim.y),px=pixelSize(),press=0.,lug=0.;
  // The dust of a haul road thins out towards its sides.
  if(edge<(road?2.3*(mid.a+.6*fine.g)-.95:1.5*mid.a+.5*fine.g-.75))discard;
  if(road){
    vec2 across=turned(vec3(1.,0.,0.)).xz;
    float wander=.34*sin(local.z*.083)+.20*sin(local.z*.21+2.);
    quarryPass(local.x+wander,local.z,across,1.,press,lug,lean);
    quarryPass(local.x-1.5*wander+.45,local.z+.3,across,.6,press,lug,lean);
  }else if(!bank){
    vec3 a=quarryLane(p,false),b=quarryLane(p,true);
    quarryPass(a.x,dot(p,a.yz),vec2(a.z,-a.y),smoothstep(.42,.56,broad.b),press,lug,lean);
    quarryPass(b.x,dot(p,b.yz),vec2(b.z,-b.y),.8*smoothstep(.55,.42,broad.b),press,lug,lean);
  }
  Grain g=grain(RUBBLE,p,road?.8:1.05,.7,d);
  float shade=luma(g.tone),clear=resolved(.3,px);
  // The wheels press the stones into the dust that they have made.
  s.albedo=base*mix(vec3(1.),g.tone,mix(.85,.35,press))*(.74+.38*broad.r+.22*(mid.g-.5));
  float dust=smoothstep(.44,.68,mid.b*.5+broad.g*.5);
  s.albedo=mix(s.albedo,base*vec3(1.14,1.11,1.05)*(.90+.18*fine.g),dust*(.55-.2*press));
  s.albedo*=(1.+.12*press)*(1.-.34*lug*clear);
  // From the air damp places are no more than a shade, or the pit looks spotted.
  float wet=broad.a*.6+mid.r*.4,damp=smoothstep(.53,.70,wet),pool=smoothstep(.02,.10,smoothstep(.55,.66,wet)*(.30+.70*press)-.70-.25*(fine.b-.5))*(bank?0.:clear);
  s.albedo*=mix(1.,mix(.86,.62,clear),damp);
  s.rough=mix(mix(.94,.60,damp),.06,pool);
  s.albedo=mix(s.albedo,vec3(.045,.041,.033),pool*.8);
  s.f0=.04;
  s.ao=clamp(.5+.5*shade,.45,1.)*(1.-.25*lug*clear);
  vec2 slope=g.slope*mix(.95,.45,press)+lean*.30*clear;
  s.normal=normalize(s.normal+(EAST*slope.x+SOUTH*slope.y)*(1.-pool)*(bank?1.5:1.));
  streetPart=true;
  if(climate.z>0.)flood(s,1.3*climate.z+2.*(mid.b-.5)-.55+.5*press,smoothstep(.1,.7,climate.z),.5,.36);
}
`
