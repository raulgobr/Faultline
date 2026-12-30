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
  return mix(mix(day,gold,climate.x),rain,climate.y);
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
  return len*dot(h.xz,mean);
}
float forwardPeak(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(k*sqrt(k))*.25;}
// Light the haze sends towards the eye: the sky around it, and the sun.
vec3 hazeSky(vec3 dir){return envSpecular(normalize(vec3(dir.x,max(dir.y*.6,.05),dir.z)),.8);}
vec3 hazeSun(vec3 dir){
  float c=dot(dir,sun);
  return sunColor*sunOn*(.72*forwardPeak(c,.76)+.28*forwardPeak(c,.2))*mix(.8,1.35,climate.x);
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
