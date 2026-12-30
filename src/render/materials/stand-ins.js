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
void waterSurface(inout Surface s){
  s.albedo=vec3(.012,.026,.028);s.f0=.02;s.rough=.09;s.kind=5;
  vec4 a=texture(turbulence,w.xz*.013+time*.004)-.5,b=texture(turbulence,w.zx*.041-time*.007)-.5;
  bump(s,(a.rg+b.gr)*.25,vec3(1.,0.,0.),vec3(0.,0.,1.));
}
void leafSurface(inout Surface s){
  vec4 leaf=texture(leaves,uv);
  if(leaf.a<.45)discard;
  s.albedo=toLinear(leaf.rgb)*base*2.2;s.rough=.6;s.kind=1;
}
void barkSurface(inout Surface s){s.rough=.9;}
void skylineSurface(inout Surface s){
  vec2 cell=fract(plane*vec2(.3,.26));
  float glass=step(.2,cell.x)*step(.35,cell.y)*step(abs(face.y),.5)*(1.-smoothstep(300.,900.,dist)*.6);
  s.albedo=mix(base,vec3(.03),glass*.8);s.rough=mix(.8,.2,glass);
}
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
