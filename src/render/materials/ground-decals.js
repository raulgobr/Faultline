// Soft contact shade and pools of light on the ground. Both are drawn over
// the lit image: shade takes away sky light, pools add light to the albedo.
// Needs frameBlock, mathGLSL, readGLSL and shadowGLSL.
export const groundDecalGLSL=`
in vec3 w;in vec2 uv;flat in vec4 tint;flat in float id;flat in vec3 size;
uniform float spill;
out vec4 color;
// Share of the sky, weighted by its angle, that one corner of a level plate
// at height h covers. Four corners make a rectangle.
float corner(vec2 a,float h){
  vec2 r=sqrt(a*a+h*h);
  return (a.x/r.x*atan(a.y/r.x)+a.y/r.y*atan(a.x/r.y))*.15915494;
}
float plate(vec2 p,vec2 reach,float h){
  return corner(reach-p,h)+corner(reach+p,h)+corner(vec2(reach.x-p.x,reach.y+p.y),h)+corner(vec2(reach.x+p.x,reach.y-p.y),h);
}
// Sky hidden by a car: its floor from below, its sides from the street.
float underCar(vec2 p){
  vec2 reach=.5*size.xy/vec2(1.54,1.26),out_=max(abs(p)-reach,0.);
  float d=length(out_),floor_=plate(p,reach-.06,.21);
  float sides=.5*(d/sqrt(d*d+.044)-d/sqrt(d*d+1.5));
  vec2 rim=abs(p)/(.5*size.xy);
  return (floor_+.55*sides)*(1.-smoothstep(.72,1.,max(rim.x,rim.y)));
}
float shade(){
  vec2 p=(uv-.5)*size.xy;
  if(id==34.)return underCar(p)*1.18;
  // Rubber on the road: two darker edges, worn at both ends.
  if(id==31.){
    float x=abs(uv.x*2.-1.);
    return (.62+.38*smoothstep(.2,.7,x))*(1.-smoothstep(.72,1.,x))*(1.-smoothstep(.48,1.,abs(uv.y*2.-1.)));
  }
  // Something small that touches the ground: dark at the contact, then the
  // slow falloff of a post seen from the side.
  float r=length(uv*2.-1.),x=max(1.-r,0.);
  return x*x*(.55+.45*x);
}
float pool(){
  vec2 q=uv*2.-1.;
  if(id==36.){
    // Dipped beam: starts below the bumper, widens and dims with distance.
    float far=uv.y,x=q.x/(.3+.72*far);
    float lobe=exp(-x*x*2.6)*smoothstep(.02,.2,far);
    return lobe/(1.+9.*far*far)*(1.-smoothstep(.55,1.,far))*1.9;
  }
  if(id==38.){
    // Light through a shop front: wide at the glass, gone after four metres.
    float x=abs(q.x)/(.62+.3*(1.-uv.y));
    return (1.-smoothstep(.35,1.,x))*uv.y*uv.y*smoothstep(1.02,.94,uv.y);
  }
  // Lamp overhead: inverse square law with both cosines.
  float r2=dot(q,q)*3.2;
  return max(0.,1./((1.+r2)*(1.+r2))-.0567)*1.06*step(dot(q,q),1.);
}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  float depth=texelFetch(gDepthMap,at,0).r;
  if(depth<gl_FragCoord.z)discard;
  float drop=w.y-worldAt(gl_FragCoord.xy*screen.zw,depth).y,held=1.-smoothstep(.3,.7,drop);
  vec4 ground=texelFetch(gNormalMap,at,0);
  float smooth_=1.-smoothstep(.08,.35,fract(ground.a));
  if(spill<.5){
    float a=clamp(tint.a*shade(),0.,.93)*held;
    if(a<.004)discard;
    // The sun is far stronger than the sky, and mirrors ignore both. A mark
    // on the road is just as dark in the sun.
    if(id!=31.)a*=mix(1.,.42,sunlightFast(w+vec3(0.,.05,0.))*clamp(climate.w,0.,1.));
    color=vec4(0.,0.,0.,a*(1.-.6*smooth_));
    return;
  }
  // Lamps matter once the day fades. Red tail lamps barely reach the road.
  float dusk=.05+1.25*climate.x+.8*climate.y;
  float red=step(tint.g*3.,tint.r);
  // At night the lamps are real lights, see lamp-field.js. What is left here
  // are the beams of the cars, brighter against the dark street than at dusk.
  if(id==35.)dusk*=mix(1.-hour.x,1.,red);
  else if(id==38.)dusk*=mix(1.,.45,hour.x)*mix(1.,mains(w.xz),step(.001,hour.x));
  dusk*=mix(1.,.6,nightTime());
  float light=tint.a*pool()*dusk*mix(1.7,.55,red)*held;
  if(light<.0008)discard;
  color=vec4(texelFetch(gAlbedoMap,at,0).rgb*toLinear(tint.rgb)*light,0.);
}
`
