import {KIND} from '../glsl.js'
import {wakesGLSL} from './wakes.js'
import {smallWakesGLSL} from './sealife.js'

// Harbour water, material 4. The surface is one flat box: everything here is
// the slope of a wave field that never repeats.
//
// WAVES short-crested waves run from ship swell (15 m) down to chop (80 cm).
// Their directions follow the golden ratio, so no two crests line up again.
// Below that, RIPPLES torn wave trains cover everything down to 5 cm.
// Each wave is filtered against the pixel it falls into. Slope that a pixel
// cannot resolve is not dropped: its variance widens the highlight, which
// stretches the sun path and calms the far water exactly as much as needed.
const WAVES=24
const STEP=1.13
const LONGEST=15.2
const RIPPLES=13
const RIPPLE_STEP=1.24

const seaGLSL=wakesGLSL+smallWakesGLSL+`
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
// Wind ripples, 70 cm down to 5 cm. A plain sum of short sines weaves a
// hatch. Here noise tears each train into short crests and bends them, so
// they appear, run a few lengths and dissolve.
void ripple(inout Sea sea,vec2 p,vec2 dx,vec2 dy,float wind,int count){
  float a=.31,k=8.98,steep=.0605*wind,variance=.5*steep*steep;
  vec3 spread=vec3(dx.x*dx.x+dy.x*dy.x,dx.y*dx.y+dy.y*dy.y,2.*(dx.x*dx.y+dy.x*dy.y));
  float narrow=.5*(spread.x+spread.y-sqrt(sq(spread.x-spread.y)+sq(spread.z)));
  for(int i=0;i<${RIPPLES};i++){
    a=fract(a+.61803399);
    if(i>=count||k*k*narrow>34.){sea.lost+=variance;k*=${RIPPLE_STEP};continue;}
    float heading=.42+(a*2.-1.)*1.15,omega=sqrt(9.81*k*(1.+k*k*7.3e-6));
    vec2 d=vec2(cos(heading),sin(heading)),c=vec2(-d.y,d.x);
    float seen=exp(-.13*k*k*(d.x*d.x*spread.x+d.y*d.y*spread.y+d.x*d.y*spread.z));
    // Groups travel at half the speed of their crests.
    vec2 along=vec2(dot(p,d)-.5*omega/k*time,dot(p,c)*.92);
    vec2 grain=textureLod(turbulence,along*k*.0046+a*7.3,2.6).ba;
    float group=1.62*smoothstep(.30,.80,grain.x);
    float phase=k*dot(p,d)-omega*time+a*47.1+7.*(grain.y-.5);
    float swing=cos(phase)*2.155*exp(sin(phase)-1.)*group*seen;
    sea.slope+=d*(steep*swing);
    sea.lost+=variance*(1.-seen*seen);
    p+=d*(1.6*steep/k*swing);
    k*=${RIPPLE_STEP};
  }
}

`
export const shoreGLSL=`
uniform sampler2D shoreMap;  // distance to the nearest wall, see shoreline.js
uniform vec4 shoreArea;      // centre xz, half extent, metres per unit
float wallDistance(sampler2D map,vec2 p){
  vec2 st=(p-shoreArea.xy)/(2.*shoreArea.z)+.5;
  if(shoreArea.z<=0.||any(greaterThan(abs(st-.5),vec2(.499))))return 99.;
  return texture(map,st).r*shoreArea.w;
}
`
// What the harbour and a flood have in common. `tilt` is the slope of a larger
// shape below the waves, `mud` what the water carries, `churn` how much air
// the front has beaten into it, `drift` how far foam has moved by now.
const bodyGLSL=`

// Strength of the wind on the water. Gusts darken moving patches, with paws
// of a few metres at their edges. Slicks are calm lanes that wind along the
// current.
float breeze(vec2 p,out float slick){
  const mat2 toWind=mat2(.913,-.408,.408,.913);
  vec2 q=toWind*p;
  vec2 bend=vec2(seaNoise(q*.0105+3.1),seaNoise(q*.0105+27.4))-.5;
  float gust=.62*texture(turbulence,q*vec2(.0021,.0032)-time*vec2(.0052,0.)).r
    +.38*texture(turbulence,(q.yx+bend*30.)*vec2(.0083,.0061)-time*vec2(0.,.011)+.37).g;
  float lane=texture(turbulence,(q+bend.yx*64.)*vec2(.0024,.0118)+vec2(time*.0006,.71)).r;
  slick=smoothstep(.60,.78,lane);
  return mix(.80,1.24,smoothstep(.32,.68,gust))*(1.-.42*slick)*(1.+.14*climate.y);
}

void waterBody(inout Surface s,float wall,vec2 tilt,float mud,float churn,vec2 drift){
  vec2 p=w.xz,dx=dFdx(w.xz),dy=dFdy(w.xz);
  float wide=max(length(dx),length(dy)),slick,wind=breeze(p,slick);
  // Walls shelter the chop close by and throw a little of it back.
  wind*=.72+.28*smoothstep(0.,14.,wall);
  vec2 bent=p+(vec2(seaNoise(p*.017),seaNoise(p*.017+31.7))-.5)*7.;
  Sea sea=seaState(bent,dx,dy,wind,quality<.5?15:${WAVES});
  ripple(sea,p+sea.slope*.8,dx,dy,wind,quality<.5?3:quality<1.5?8:${RIPPLES});

  vec2 at=p-drift;
  float scum=noise2(at*1.9+sea.slope*2.)*.5+noise2(at*4.7-sea.slope*3.)*.32+noise2(at*11.3)*.18,air=0.;
  scum=mix(scum,.5,smoothstep(.12,1.1,wide));
  float froth=splashes(p,sea.slope,air,scum);
  froth=max(froth,wakes(p,wide,sea.slope,air,scum));
  froth=max(froth,boiling(p,sea.slope,air,scum));
  froth=max(froth,paddling(p,wide,sea.slope,air,scum));

  // Foam gathers along walls and piers: a thin line that breathes with the
  // waves, and loose strands a little further out.
  float reach=wall+sea.height*1.6;
  float line=1.-smoothstep(.06,.34+.5*scum+wide*.6,reach);
  line*=smoothstep(.25,.62,scum+.22*(1.-smoothstep(0.,.3,wall)))*min(1.,.45/max(wide,.01)+.12);
  float strands=(1.-smoothstep(.6,5.5,wall))*smoothstep(.60,.76,scum*.62+.38*noise2(p*vec2(.8,.8)+7.));
  float foam=clamp(max(max(froth,tornFoam(churn,scum)),max(line*.85,strands*.34)),0.,1.);
  air=max(air,churn);

  // At grazing angles the far side of each wave is hidden. Fold resolved
  // slopes back into view. The lighting pass does the same for those that
  // are lost inside the pixel, see water-light.js.
  float lost=sea.lost+.0016+.0024*wind*wind;
  sea.slope+=tilt;
  vec2 flatV=V.xz;
  float run=max(length(flatV),1e-4),limit=-max(V.y,1e-3)/run;
  flatV/=run;
  float toEye=-dot(sea.slope,flatV);
  if(toEye<limit*.92)sea.slope-=flatV*(2.*(limit*.92-toEye));
  s.normal=normalize(vec3(-sea.slope.x,1.,-sea.slope.y));

  // Silty tidal water: a few percent of the light comes back, olive grey,
  // browner where the current stirs the bed, milky green with air in it.
  float silt=texture(turbulence,p*.0017+.43).g;
  vec3 body=mix(vec3(.0100,.0185,.0168),vec3(.0185,.0238,.0180),smoothstep(.3,.7,silt));
  body*=1.+clamp(sea.height*1.4,-.25,.5);
  body=mix(body,vec3(.098,.071,.044)*(.82+.5*silt+.5*(scum-.5)),mud);
  body+=mix(vec3(.030,.072,.064),vec3(.085,.070,.050),mud)*air*air;
  // Light that enters and leaves at a shallow angle is mostly turned back.
  float passed=1.-pow(1.-clamp(dot(s.normal,V),0.,1.),5.);
  body*=passed*passed;
  s.albedo=mix(body,mix(vec3(.50,.53,.52),vec3(.47,.43,.36),mud),foam*.92);
  fishBelow(s,p,foam);
  // The geometry pass widens highlights by the curvature between pixels.
  // This field already accounts for it: take the same amount off first.
  vec3 bx=dFdx(s.normal),by=dFdy(s.normal);
  float alpha=sqrt(clamp(lost,4e-4,.12)),added=min(.5*(dot(bx,bx)+dot(by,by)),.18);
  s.f0=.02*(1.-foam);
  s.metal=0.;
  s.rough=mix(sqrt(sqrt(max(alpha*alpha-added,1e-6))),.8,smoothstep(.45,.9,foam));
  // Half of the sky is behind the wall for water at its foot.
  s.ao=.42+.58*wall/sqrt(wall*wall+15.);
  s.kind=foam>.7?${KIND.SOLID}:${KIND.WATER};
}
`
// For the flood, which brings a wall distance of its own.
export const waterBodyGLSL=seaGLSL+shoreGLSL+bodyGLSL
export const waterGLSL=waterBodyGLSL+`
void waterSurface(inout Surface s){waterBody(s,wallDistance(shoreMap,w.xz),vec2(0.),0.,0.,vec2(0.));}
`
