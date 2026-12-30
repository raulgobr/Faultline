import {KIND} from '../glsl.js'
import {courses} from '../../game/boats.js'

// Harbour water, material 4. The surface is one flat box: everything here is
// the slope of a wave field that never repeats.
//
// WAVES short-crested waves run from ship swell (15 m) down to chop (80 cm).
// Their directions follow the golden ratio, so no two crests line up again.
// Below that, four octaves of drifting ripples cover everything down to 8 cm.
// Each layer is filtered against the pixel it falls into. Slope that a pixel
// cannot resolve is not dropped: its variance widens the highlight, which
// stretches the sun path and calms the far water exactly as much as needed.
const WAVES=24
const STEP=1.13
const LONGEST=15.2

// Vertex stage of a boat: place, heading and a slow roll in the swell.
export const boatSail=`
uniform vec4 boats[${courses.length}];   // x, z, velocity
void sail(){
  int i=int(-pigment.a-999.5);
  vec4 b=boats[i];
  vec2 bow=normalize(b.zw);
  float beat=time*.9+float(i)*2.1,roll=.018*sin(beat),pitch=.010*sin(beat*.83+1.);
  w.y+=roll*w.z+pitch*w.x+.09*sin(beat*.61);
  w.xz=b.xy+vec2(bow.x*w.x-bow.y*w.z,bow.y*w.x+bow.x*w.z);
  n.xz=vec2(bow.x*n.x-bow.y*n.z,bow.y*n.x+bow.x*n.z);
}
`

export const waterGLSL=`
uniform vec4 boats[${courses.length}];     // x, z, velocity
const vec2 hulls[${courses.length}]=vec2[${courses.length}](${courses.map(c=>`vec2(${c.half.map(v=>v.toFixed(1))})`)});
uniform vec4 ripples[8];     // splashes: x, z, age from 0 to 1, size
uniform sampler2D shoreMap;  // distance to the nearest wall, see shoreline.js
uniform vec4 shoreArea;      // centre xz, half extent, metres per unit

struct Sea{vec2 slope;float height,lost;};

float seaNoise(vec2 p){return noise2(p)*.62+noise2(mat2(1.63,1.21,-1.21,1.63)*p+17.3)*.38;}

// Steep crests and flat troughs come from exp(sin). The factors keep the
// slope variance of a plain sine. Each wave swells and fades along its own
// crest, and bends the shorter ones that ride on it.
Sea seaState(vec2 p,vec2 dx,vec2 dy,float wind,int count){
  Sea sea=Sea(vec2(0.),0.,0.);
  float a=.137,k=${(2*Math.PI/LONGEST).toFixed(5)};
  // Smallest footprint of the pixel on the water, in any direction.
  float trace=.5*(dot(dx,dx)+dot(dy,dy)),area=dx.x*dy.y-dx.y*dy.x;
  float narrow=sqrt(max(0.,trace-sqrt(max(0.,trace*trace-area*area))));
  for(int i=0;i<${WAVES};i++){
    a=fract(a+.61803399);
    float len=6.2831853/k,turn=a*2.-1.;
    float chop=smoothstep(5.2,1.7,len);
    // Ship wakes and their echoes from the walls cross in all directions.
    // Wind chop stays within a fan, with one wave in six coming back.
    float heading=mix(3.1*turn,.42+.95*turn+(i%6==5?3.14159:0.),chop);
    float steep=mix(.0145,.0385*wind,chop);
    float variance=.5*steep*steep;
    if(i>=count||k*narrow>6.){sea.lost+=variance;k*=${STEP};continue;}
    vec2 d=vec2(cos(heading),sin(heading));
    float fx=k*dot(d,dx),fy=k*dot(d,dy);
    float seen=exp(-.13*(fx*fx+fy*fy));
    float group=.845*(1.+.9*sin(k*.23*dot(vec2(-d.y,d.x),p)+k*.05*dot(d,p)-time*.7+a*91.));
    float phase=k*dot(d,p)-sqrt(9.81*k*(1.+k*k*7.3e-6))*time+a*47.1;
    float wave=2.155*exp(sin(phase)-1.),swing=cos(phase)*wave*group;
    sea.slope+=d*(steep*seen*swing);
    sea.height+=steep/k*seen*(wave-1.)*group;
    sea.lost+=variance*(1.-seen*seen);
    p+=d*(3.4*steep/k*swing);
    k*=${STEP};
  }
  return sea;
}
// Gradient of smooth value noise.
vec2 noiseSlope(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
  float a=hash12(i),b=hash12(i+vec2(1.,0.)),c=hash12(i+vec2(0.,1.)),d=hash12(i+1.);
  return du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx);
}
void ripple(inout Sea sea,vec2 p,vec2 dx,vec2 dy,float wind,int octaves){
  float cell=.40,rms=.058*wind;
  mat2 m=mat2(.913,-.408,.408,.913);
  vec2 long2=vec2(dx.x*dx.x+dy.x*dy.x,dx.y*dx.y+dy.y*dy.y);
  float reach=max(long2.x,long2.y);
  for(int i=0;i<4;i++){
    float k=3.1416/cell,blur=k*k*reach;
    if(i>=octaves||blur>40.){sea.lost+=2.*rms*rms;cell*=.47;continue;}
    vec2 seen=exp(-.13*k*k*long2);
    // Two sheets slide over each other, so crests appear and dissolve.
    vec2 q=m*p/cell*vec2(1.,.62);
    float speed=time*sqrt(9.81/k)/cell;
    vec2 g=noiseSlope(q-vec2(.80,.12)*speed)+noiseSlope(mat2(.80,.60,-.60,.80)*q*1.13+vec2(.45,-.31)*speed+41.)*mat2(.80,.60,-.60,.80);
    g=(g*vec2(1.,.62))*m;
    // Lean the crests forward: steep faces are narrow, backs are long.
    sea.slope+=g*(1.45*rms*(1.+.5*clamp(g.x,-1.,1.)))*seen;
    sea.lost+=rms*rms*(2.-dot(seen,seen));
    p+=g*cell*.22;
    m=mat2(.34,.94,-.94,.34)*m;
    cell*=.47;
  }
}

// Foam of a given strength, torn by the noise. Without a cause there is none.
float tornFoam(float strength,float froth){
  return smoothstep(froth-.10,froth+.25,strength*1.2-.1);
}

// Rings and froth of a splash. Returns the foam and adds to the slope.
float splashes(vec2 p,inout vec2 slope,float froth){
  float foam=0.;
  for(int i=0;i<8;i++){
    vec4 f=ripples[i];
    if(f.w<=0.)break;
    vec2 q=p-f.xy;
    float r=length(q),life=1.-f.z;
    float front=(.12+1.57*sqrt(f.z))*f.w+f.z*4.;
    if(r>front*1.5+4.)continue;
    vec2 away=q/max(r,.05);
    // A packet of rings: the longest wave leads, short ones trail inside.
    float behind=front-r,width=.55+.34*front;
    float packet=exp(-sq(behind-.45*width)/(width*width*.4));
    float k=6.2832/(.42+.17*f.w)*(1.+.55*clamp(behind/width,0.,1.5));
    slope+=away*(.42*life*sqrt(life)*packet*cos(behind*k));
    // Churned water: upwelling smooths the chop and leaves a torn sheet.
    float core=1.-smoothstep(.35,1.,r/max(front,.1));
    float sheet=life*core*(.55+.6*life);
    float ring=life*life*exp(-sq((r-front)/(.18+.12*f.w)));
    foam=max(foam,tornFoam(max(sheet,ring),froth));
  }
  return foam;
}

// Wake of a boat under way. Kelvin's pattern stands still in the frame of the
// boat: short crests stacked along two arms, long ones across the track.
// The churned lane behind the stern foams first and then lies smooth.
float wakes(vec2 p,float wide,inout vec2 slope,float froth){
  float foam=0.;
  for(int i=0;i<${courses.length};i++){
    vec4 b=boats[i];
    vec2 hull=hulls[i],q=p-b.xy;
    if(dot(q,q)>9e4)continue;
    float speed=max(length(b.zw),.3);
    vec2 bow=b.zw/speed,left=vec2(-bow.y,bow.x);
    float d=hull.x-dot(q,bow),side=dot(q,left),off=abs(side);
    if(d<-5.||d>250.||off>d*.40+12.)continue;
    vec2 outward=left*(side<0.?-1.:1.);
    float push=min(1.,speed/5.),k0=9.81/(speed*speed+4.);
    // Waves shorter than a pixel fade, and so does the end of the track.
    float shown=push*exp(-.4*wide)*(1.-smoothstep(170.,250.,d));
    // Arms
    float arm=off-hull.y*.5-max(d,0.)*.31,spread=1.3+max(d,0.)*.055;
    float crest=exp(-sq(arm/spread))*exp(-d/115.)*smoothstep(-4.,5.,d);
    slope+=(bow*.817+outward*.577)*(.30*shown*crest*cos(k0*1.5*(off*.577-d*.817)));
    // Long waves across the track
    float inside=1.-smoothstep(.2,.36,off/max(d,1.));
    slope+=bow*(.05*shown*inside*exp(-d/90.)*smoothstep(8.,30.,d)*cos(k0*d));
    // Bow wave, wash along the hull, churned lane
    float stern=max(0.,d-2.*hull.x),lane=1.-smoothstep(.5,1.,off/(hull.y*.8+stern*.035+.6));
    slope*=1.-.65*lane*exp(-stern/160.)*step(.01,stern)*(1.-smoothstep(170.,250.,d));
    float churn=lane*exp(-stern/(9.*speed))*smoothstep(-2.,3.,d-1.9*hull.x);
    float wash=exp(-sq((off-hull.y*sqrt(max(0.,1.-sq(d/hull.x-1.)))-.35)/.8))*step(d,2.*hull.x)*exp(-max(d,0.)/(hull.x*1.4));
    float curl=exp(-sq(arm/(.55+max(d,0.)*.02)))*exp(-max(d,0.)/24.)*smoothstep(-2.,2.,d);
    foam=max(foam,tornFoam(push*max(churn,max(wash,curl*.9)),froth));
  }
  return foam;
}

float shoreDistance(vec2 p){
  vec2 st=(p-shoreArea.xy)/(2.*shoreArea.z)+.5;
  if(shoreArea.z<=0.||any(greaterThan(abs(st-.5),vec2(.499))))return 99.;
  return texture(shoreMap,st).r*shoreArea.w;
}

void waterSurface(inout Surface s){
  vec2 p=w.xz,dx=dFdx(w.xz),dy=dFdy(w.xz);
  float wide=max(length(dx),length(dy));
  const mat2 toWind=mat2(.913,-.408,.408,.913);
  vec2 drift=toWind*p;
  // Gusts darken moving patches. Slicks are calm lanes along the current.
  float gust=seaNoise(drift*vec2(.0125,.021)-time*vec2(.034,.0));
  float lane=seaNoise(drift*vec2(.0042,.034)+vec2(time*.004,9.1));
  float slick=smoothstep(.56,.74,lane);
  float wind=mix(.62,1.32,smoothstep(.25,.78,gust))*(1.-.58*slick)*(1.+.16*climate.y);
  float wall=shoreDistance(p);
  // Walls shelter the chop close by and throw a little of it back.
  wind*=.72+.28*smoothstep(0.,14.,wall);
  vec2 bent=p+(vec2(seaNoise(p*.017),seaNoise(p*.017+31.7))-.5)*7.;
  Sea sea=seaState(bent,dx,dy,wind,quality<.5?15:${WAVES});
  ripple(sea,p+sea.slope*.8,dx,dy,wind,quality<.5?1:quality<1.5?3:4);

  float scum=noise2(p*1.9+sea.slope*2.)*.5+noise2(p*4.7-sea.slope*3.)*.32+noise2(p*11.3)*.18;
  scum=mix(scum,.5,smoothstep(.12,1.1,wide));
  float froth=max(splashes(p,sea.slope,scum),wakes(p,wide,sea.slope,scum));

  // Foam gathers along walls and piers: a thin line that breathes with the
  // waves, and loose strands a little further out.
  float reach=wall+sea.height*1.6;
  float line=1.-smoothstep(.06,.34+.5*scum+wide*.6,reach);
  line*=smoothstep(.25,.62,scum+.22*(1.-smoothstep(0.,.3,wall)))*min(1.,.45/max(wide,.01)+.12);
  float strands=(1.-smoothstep(.6,5.5,wall))*smoothstep(.60,.76,scum*.62+.38*noise2(p*vec2(.8,.8)+7.));
  float foam=clamp(max(froth,max(line*.85,strands*.34)),0.,1.);

  // Visible facets lean towards the eye: at grazing angles the far side of
  // each wave is hidden. Fold resolved slopes back into view and move the
  // mean of the unresolved ones (Gaussian slopes, projected area).
  float lost=sea.lost+.0035+.0065*wind*wind*(1.-.6*slick);
  vec2 flatV=V.xz;
  float run=max(length(flatV),1e-4),rise=max(V.y,1e-3);
  flatV/=run;
  float toEye=-dot(sea.slope,flatV),limit=-rise/run;
  if(toEye<limit*.92)sea.slope-=flatV*(2.*(limit*.92-toEye));
  float sigma=sqrt(.5*lost),x=rise/(run*sigma);
  float cdf=1./(1.+exp(-1.7*x)),pdf=.3989*exp(-.5*x*x);
  float lean=sigma*sigma*run*cdf/(rise*cdf+sigma*run*pdf);
  vec3 facet=normalize(vec3(-sea.slope.x+flatV.x*lean,1.,-sea.slope.y+flatV.y*lean));
  // A mirrored ray below the horizon would only find the water again.
  vec3 ray=reflect(-V,facet);
  // Rough water spreads the ray: lift it until most of the lobe is sky.
  ray.y=sqrt(ray.y*ray.y+1.3*lost);
  s.normal=normalize(normalize(ray)+V);

  // Silty tidal water: a few percent of the light comes back, green-grey,
  // browner where the current stirs the bed.
  float silt=seaNoise(p*.0061+4.7);
  vec3 body=mix(vec3(.0085,.0205,.0200),vec3(.0190,.0265,.0205),smoothstep(.3,.75,silt));
  body*=1.+clamp(sea.height*1.4,-.25,.5);
  // Light that enters and leaves at a shallow angle is mostly turned back.
  float passed=1.-pow(1.-clamp(dot(s.normal,V),0.,1.),5.);
  body*=passed*passed;
  s.albedo=mix(body,vec3(.50,.53,.52),foam*.92);
  // The geometry pass widens highlights by the curvature between pixels.
  // This field already accounts for it: take the same amount off first.
  vec3 bx=dFdx(s.normal),by=dFdy(s.normal);
  float alpha=max(sqrt(clamp(lost,2e-4,.09)),.012),added=min(.5*(dot(bx,bx)+dot(by,by)),.18);
  s.f0=.02;
  s.metal=0.;
  s.rough=mix(sqrt(sqrt(max(alpha*alpha-added,1e-6))),.75,foam);
  // Half of the sky is behind the wall for water at its foot.
  s.ao=.42+.58*wall/sqrt(wall*wall+15.);
  s.kind=${KIND.WATER};
}
`
