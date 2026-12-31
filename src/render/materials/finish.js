// Tools shared by the finishes of cars, people, metal and the device. All
// patterns live in the space of the part, so they stay attached while it
// drives, falls or turns, and fade out before they get finer than a pixel.
// Powder and soot from collapses are added to every material by ground.js.
export const finishGLSL=`
// Part space to the space of the shading normal, and back.
vec3 turned(vec3 v){return v+2.*cross(spin.xyz,cross(spin.xyz,v)+spin.w*v);}
vec3 inPart(vec3 v){return v+2.*cross(spin.xyz,cross(spin.xyz,v)-spin.w*v);}
float hash13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
// Smooth noise from 0 to 1 in x, its exact slope in yzw.
vec4 grain3(vec3 p){
  vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.);
  vec2 o=vec2(0.,1.);
  float a=hash13(i),b=hash13(i+o.yxx),c=hash13(i+o.xyx),e=hash13(i+o.yyx),
    g=hash13(i+o.xxy),h=hash13(i+o.yxy),j=hash13(i+o.xyy),k=hash13(i+o.yyy);
  float x=b-a,y=c-a,z=g-a,xy=a-b-c+e,yz=a-c-g+j,zx=a-b-g+h,xyz=b+c+g-a-e-h-j+k;
  return vec4(a+x*u.x+y*u.y+z*u.z+xy*u.x*u.y+yz*u.y*u.z+zx*u.z*u.x+xyz*u.x*u.y*u.z,
    d*(vec3(x,y,z)+vec3(xy*u.y+zx*u.z,xy*u.x+yz*u.z,yz*u.y+zx*u.x)+xyz*u.yzx*u.zxy));
}
// The same on a tilted grid, so that no pattern shows the axes of a part.
const mat3 ASKEW=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);
vec4 speck(vec3 p){vec4 g=grain3(ASKEW*p);return vec4(g.x,g.yzw*ASKEW);}
// Metres of the part under one pixel.
float pixelSize(){return max(length(dFdx(local)),length(dFdy(local)));}
// 1 while a pattern of this period is several pixels wide, 0 before it aliases.
float resolved(float period,float px){return 1.-smoothstep(.16,.48,px/period);}
// Tilts the normal by a slope given in part space, metres per metre.
void relief(inout Surface s,vec3 slope){
  vec3 g=turned(slope);
  s.normal=normalize(s.normal-g+s.normal*dot(g,s.normal));
}
void coat(inout Surface s,vec3 colour,float rough,float amount){
  s.albedo=mix(s.albedo,colour,amount);
  s.rough=mix(s.rough,rough,amount);
}
`
