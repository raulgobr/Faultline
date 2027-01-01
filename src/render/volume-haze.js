import {CLEARED} from './visor.js'

// Air itself: thin and blue on a clear day, golden and streaked with light in
// the evening, a low mist after rain. All of it follows from the look
// (`climate`) and the sky, so every shader can use it without more uniforms.
// Needs frameBlock and environmentGLSL.
export const HAZE_REACH=280 // metres of air that the volume pass marches through

export const hazeGLSL=`
const float HAZE_REACH=${HAZE_REACH}.;
// Extinction per metre at the street and scale height, for a low and a high layer.
vec4 hazeLayers(){
  vec4 day=vec4(.00005,55.,.00016,950.),gold=vec4(.0017,42.,.0003,620.),rain=vec4(.0031,24.,.00095,380.);
  vec4 h=mix(mix(day,gold,climate.x),rain,climate.y);
  float dark=max(hour.x,hour.y);
  if(dark<=0.)return h;
  // Mist hangs low over the streets at night. A storm drives it everywhere.
  vec4 night=vec4(.0012,24.,.0002,480.),storm=vec4(.0013,48.,.00058,420.);
  return mix(h,mix(night,storm,hour.y),dark);
}
float hazeAt(float y){
  vec4 h=hazeLayers();
  y=max(y,0.);
  return h.x*exp(-y/h.y)+h.z*exp(-y/h.w);
}
// Optical depth of a straight path through both layers.
float hazeDepth(vec3 from,vec3 to){
  vec4 h=hazeLayers();
  float len=distance(from,to),a=max(from.y,0.),b=max(to.y,0.),rise=b-a;
  vec2 height=h.yw,near=exp(-a/height),far=exp(-b/height);
  vec2 mean=abs(rise)<1.?.5*(near+far):height*(near-far)/rise;
  // Beyond the land the open sea fades out before it ends.
  return len*dot(h.xz,mean)+sq(max(0.,len-2500.)*.00018);
}
float forwardPeak(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(k*sqrt(k))*.25;}
// Light the haze sends towards the eye: the sky around it, and the sun.
vec3 hazeSky(vec3 dir){return envSpecular(normalize(vec3(dir.x,max(dir.y*.6,.05),dir.z)),.8)*(1.-.4*hour.x*(1.-hour.y))*(1.-.3*hour.y)*(1.+2.6*hour.z);}
vec3 hazeSun(vec3 dir){
  float c=dot(dir,sun);
  return sunColor*sunOn*(.72*forwardPeak(c,.76)+.28*forwardPeak(c,.2))*mix(.8,1.35,climate.x);
}
// The lamps of the city light the air above it. Whoever looks at the island from
// the water or from high up sees a dome of light: a soft cloud of glow whose sum
// along a straight path has a closed form.
float errorCurve(float x){return sign(x)*sqrt(1.-exp(-x*x*1.2732));}
vec3 cityGlow(vec3 from,vec3 to){
  if(hour.x<=0.)return vec3(0.);
  const vec3 middle=vec3(0.,20.,-190.),wide=1./vec3(430.,120.,620.);
  vec3 a=(from-middle)*wide,b=(to-from)*wide;
  float len=distance(from,to),bb=max(dot(b,b),1e-8),k=sqrt(bb),near=dot(a,b)/k;
  float sum=exp(near*near-dot(a,a))*.8862*(errorCurve(k+near)-errorCurve(near))/k*len;
  return vec3(3.2e-5,2.1e-5,1.25e-5)*(sum*hour.x*(1.-.8*hour.y)*hour.w);
}
// Radiance after travelling through the air. The volume pass draws the first
// HAZE_REACH metres in front of the camera itself, with shafts of light, so
// paths that start at the eye skip that stretch unless quality is low.
vec3 throughAir(vec3 radiance,vec3 from,vec3 to){
  vec3 path=to-from;
  float len=length(path);
  if(len<.01)return radiance;
  vec3 dir=path/len;
  if(quality>.5&&distance(from,eye)<.01){
    if(len<=HAZE_REACH)return radiance;
    from+=dir*HAZE_REACH;
  }
  float clear=exp(-hazeDepth(from,to)*(1.-${CLEARED}*visor));
  return radiance*clear+(hazeSky(dir)+hazeSun(dir)*.55)*(1.-clear);
}
`
