// Plain versions of every material, replaced file by file.
export const standIns=`
void facadeSurface(inout Surface s){
  if(abs(face.z)<.8){s.albedo=vec3(.22);return;}
  float count=id==15.?4.:id==10.||id==13.?3.:2.;
  vec2 cell=fract(vec2(uv.x*count,uv.y)),aa=max(fwidth(vec2(uv.x*count,uv.y)),vec2(1e-4));
  vec2 box=smoothstep(vec2(.07,.2)-aa,vec2(.07,.2)+aa,cell)*(1.-smoothstep(vec2(.93,.9)-aa,vec2(.93,.9)+aa,cell));
  float glass=box.x*box.y;
  s.albedo=mix(base,vec3(.015),glass);
  s.rough=mix(.75,.06,glass);
  s.f0=mix(.04,.1,glass);
}
void roadSurface(inout Surface s){s.albedo=vec3(.055);pbr(s,ASPHALT,w.xz*.3,vec3(1.,0.,0.),vec3(0.,0.,-1.),1.);}
void pavingSurface(inout Surface s){s.albedo=vec3(.27);pbr(s,SIDEWALK,w.xz*.3,vec3(1.,0.,0.),vec3(0.,0.,-1.),1.);}
void markSurface(inout Surface s){s.rough=.7;}
void turfSurface(inout Surface s){s.rough=.95;}
void craterSurface(inout Surface s){s.albedo=vec3(.13,.1,.07);s.rough=.95;}
void structureSurface(inout Surface s){s.rough=.85;}
`
