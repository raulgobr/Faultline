import {courses} from '../../game/boats.js'
import {BOILS} from '../../game/fleet-view.js'
import {FLEET,HALF} from '../../game/landing-model.js'

// Everything that stirs the harbour water: falling debris, boats and wrecks.

// Vertex stage of a boat: fleet-view.js hands over its place and attitude.
// The attitude is zero while the processor draws the boat itself.
export const boatSail=`
uniform vec4 boats[${courses.length}];     // x, z, heading times speed
uniform vec4 boatTurns[${courses.length}]; // attitude
uniform float boatRise[${courses.length}]; // height of the water line on the hull
void sail(){
  int i=int(-pigment.a-999.5);
  vec4 q=boatTurns[i];
  if(q==vec4(0.)){w=vec3(0.);return;}
  vec3 p=vec3(w.x,w.y+3.6,w.z);
  w=p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p)+vec3(boats[i].x,boatRise[i],boats[i].y);
  n=n+2.*cross(q.xyz,cross(q.xyz,n)+q.w*n);
}
`

export const wakesGLSL=`
uniform vec4 boats[${courses.length}];     // x, z, heading times speed
uniform float wakePower[${courses.length}]; // strength of the wake, 0 for an empty place
uniform vec4 boils[${BOILS}];   // foundering hulls: x, z, radius, strength
uniform vec4 craft[${FLEET}];     // the same two for landing craft, if there are any
uniform float craftPower[${FLEET}];
uniform int craftCount;
const vec2 hulls[${courses.length}]=vec2[${courses.length}](${courses.map(c=>`vec2(${c.half.map(v=>v.toFixed(1))})`)});
uniform vec4 ripples[8];     // splashes: x, z, age from 0 to 1, size

// Foam of a given strength, torn by the noise. Without a cause there is none.
float tornFoam(float strength,float froth){
  return smoothstep(froth-.10,froth+.25,strength*1.2-.1);
}

// Rings and froth of a splash. Returns the foam, adds to the slope and to the
// air that is beaten into the water.
float splashes(vec2 p,inout vec2 slope,inout float air,float froth){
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
    float core=1.-smoothstep(.35,1.,r/max(front,.1)+.5*(froth-.5));
    float sheet=life*core*(.55+.6*life);
    float ring=life*life*exp(-sq((r-front+(froth-.5)*.5*f.w)/(.18+.12*f.w)));
    foam=max(foam,tornFoam(max(sheet,ring*.9),froth));
    air=max(air,max(core*life,ring));
  }
  return foam;
}

// Wake of a boat under way. Kelvin's pattern stands still in the frame of the
// boat: short crests stacked along two arms, long ones across the track.
// The churned lane behind the stern foams first and then lies smooth.
float wakes(vec2 p,float wide,inout vec2 slope,inout float air,float froth){
  float foam=0.;
  for(int i=-craftCount;i<${courses.length};i++){
    int k=i<0?-1-i:i;
    float push=i<0?craftPower[k]:wakePower[k];
    if(push<=0.)continue;
    vec4 b=i<0?craft[k]:boats[k];
    vec2 hull=i<0?vec2(${HALF.map(v=>v.toFixed(1))}):hulls[k],q=p-b.xy;
    if(dot(q,q)>9e4)continue;
    float speed=max(length(b.zw),.3);
    vec2 bow=b.zw/speed,left=vec2(-bow.y,bow.x);
    float d=hull.x-dot(q,bow),side=dot(q,left),off=abs(side);
    if(d<-5.||d>250.||off>d*.40+12.)continue;
    vec2 outward=left*(side<0.?-1.:1.);
    float k0=9.81/(speed*speed+4.);
    // Waves shorter than a pixel fade, and so does the end of the track.
    float end=1.-smoothstep(170.,250.,d),shown=push*exp(-.4*wide)*end;
    // Arms
    float arm=off-hull.y*.5-max(d,0.)*.31,spread=1.3+max(d,0.)*.055;
    float crest=exp(-sq(arm/spread))*exp(-d/115.)*smoothstep(-4.,5.,d);
    slope+=(bow*.817+outward*.577)*(.30*shown*crest*cos(k0*1.5*(off*.577-d*.817)));
    // Long waves across the track
    float inside=1.-smoothstep(.2,.36,off/max(d,1.));
    slope+=bow*(.05*shown*inside*exp(-d/90.)*smoothstep(8.,30.,d)*cos(k0*d));
    // Bow wave, wash along the hull, churned lane with ragged edges
    float stern=max(0.,d-2.*hull.x),reach=hull.y*.8+stern*.035+.6;
    float lane=1.-smoothstep(.35,1.05,(off+(froth-.5)*(1.6+stern*.03))/reach);
    slope*=1.-.65*min(1.,push*2.)*lane*exp(-stern/160.)*step(.01,stern)*end;
    float churn=lane*exp(-stern/(8.*speed))*smoothstep(-2.,3.,d-1.9*hull.x);
    float wash=exp(-sq((off-hull.y*sqrt(max(0.,1.-sq(d/hull.x-1.)))-.35)/.8))*step(d,2.*hull.x)*exp(-max(d,0.)/(hull.x*1.4));
    float curl=exp(-sq(arm/(.55+max(d,0.)*.02)))*exp(-max(d,0.)/30.)*smoothstep(-2.,2.,d);
    float cause=max(churn,max(wash,curl*.9));
    foam=max(foam,tornFoam(push*cause,froth));
    air=max(air,push*max(cause,lane*exp(-stern/(14.*speed))*step(.01,stern)));
  }
  return foam;
}

// Air that breaks out of a hull on its way down: white domes that come and
// go, a torn edge, and flat milky water around them.
float boiling(vec2 p,inout vec2 slope,inout float air,float froth){
  float foam=0.;
  for(int i=0;i<${BOILS};i++){
    vec4 f=boils[i];
    if(f.w<=0.)break;
    vec2 q=p-f.xy;
    float r=length(q)/f.z;
    if(r>1.7)continue;
    float dome=noise2(p*.42+vec2(time*.31,-time*.24)+f.z)*.6+noise2(p*1.1-vec2(time*.5,time*.37))*.4;
    float core=1.-smoothstep(.45,1.25,r+.55*(froth-.5)+.7*(.5-dome));
    foam=max(foam,tornFoam(f.w*core*(.55+.75*dome),froth));
    air=max(air,f.w*(1.-smoothstep(.6,1.6,r)));
    slope=slope*(1.-.4*f.w*core)+q/max(length(q),.1)*(.10*f.w*core*cos(length(q)*3.1-time*5.+dome*9.));
  }
  return foam;
}
`
