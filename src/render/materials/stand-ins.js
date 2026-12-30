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
void paintSurface(inout Surface s){s.rough=.14;s.f0=.05;}
void tyreSurface(inout Surface s){s.albedo=vec3(.022);s.rough=.85;}
void glassSurface(inout Surface s){s.albedo=base*.1;s.rough=.05;s.f0=.06;}
void personSurface(inout Surface s){s.rough=seed==1.?.5:.8;s.kind=2;}
void metalSurface(inout Surface s){s.rough=.45;s.f0=.05;}
void glowSurface(inout Surface s){s.albedo=base*.3;s.emit=base*3.;}
void deviceSurface(inout Surface s){s.rough=.35;s.metal=1.;}
void signSurface(inout Surface s){s.rough=.6;}
void structureSurface(inout Surface s){s.rough=.85;}
`
