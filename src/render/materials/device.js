// The tools in the player's hands. Needs finish.js. Finish codes come in the
// seed: 0 hard anodised, 1 bare metal, 2 painted, 3 barrels that get hot,
// 4 the dull steel and polymer of service weapons.
// Turned parts add 8, so machining marks follow the shaft.
export const deviceGLSL=`
// Flat coordinates in metres on the face of the part, and their directions.
void faceAxes(bool turnedPart,out vec2 at,out vec3 t,out vec3 b){
  vec3 a=abs(face);
  if(turnedPart&&a.y<.75){
    float r=max(length(local.xz),1e-3),angle=atan(local.x,local.z);
    at=vec2(local.y,angle*max(size.x,size.z)*.5);
    t=vec3(0.,1.,0.);b=vec3(local.z,0.,-local.x)/r;
  }else if(a.y>=a.x&&a.y>=a.z){at=local.zx;t=vec3(0.,0.,1.);b=vec3(1.,0.,0.);}
  else if(a.x>=a.z){at=local.zy;t=vec3(0.,0.,1.);b=vec3(0.,1.,0.);}
  else{at=local.xy;t=vec3(1.,0.,0.);b=vec3(0.,1.,0.);}
}
// Lacquered or anodised metal, worn to bright alloy where hands and cases rub.
void machined(inout Surface s,float finish,bool turnedPart,float px){
  vec2 at;vec3 t,b;
  faceAxes(turnedPart,at,t,b);
  bool cap=turnedPart&&abs(face.y)>=.75;
  // Fine lines run along the part, around a shaft, in circles on its end.
  float line=turnedPart?cap?length(local.xz):at.x:at.y;
  vec3 over=turnedPart?cap?vec3(local.x,0.,local.z)/max(length(local.xz),1e-3):t:b;
  float drift=turnedPart?cap?atan(local.x,local.z):at.y:at.x;
  vec4 brushed=grain3(vec3(line*1500.,drift*21.,finish*3.)),coarse=grain3(vec3(line*420.,drift*9.,finish*5.+9.));
  float fine=resolved(.0011,px);
  vec4 cloud=grain3(local*vec3(31.,27.,23.)+size*90.),speck=grain3(local*430.);
  // Rounded edges have normals between two axes. Paint chips off them in
  // flakes, anodising is polished to one fine line along the crest.
  vec3 a=abs(normalize(face));
  float corner=turnedPart?0.:smoothstep(.004,.09,1.-max(a.x,max(a.y,a.z)));
  vec2 inset=min(uv,1.-uv);
  if(turnedPart&&size.y>.008)corner=cap?smoothstep(.0035,.0,size.x*.5-length(local.xz)):smoothstep(.0025,.0,inset.y*size.y);
  if(finish==1.){
    s.metal=1.;
    float copper=smoothstep(1.7,2.6,base.r/max(base.b,.001));
    s.albedo=mix(clamp(base*1.35,vec3(.36,.365,.37),vec3(.62)),vec3(.76,.40,.24),copper);
    // Coils and barrels are blued by heat in places.
    s.albedo*=mix(vec3(1.),vec3(.86,.9,1.04),smoothstep(.45,.8,cloud.x)*(1.-copper));
    s.albedo*=.93+.14*brushed.x*fine+.06*coarse.x;
    s.rough=.27+.09*cloud.x+.07*coarse.x;
    relief(s,over*(brushed.y*.075*fine+coarse.y*.035));
  }else if(finish==2.){
    // Powder coat: satin, with the faint texture of baked paint.
    s.albedo=base*(.94+.1*cloud.x);
    s.rough=.42+.08*speck.x;
    s.f0=.045;
    relief(s,speck.yzw*.028*resolved(.003,px)+cloud.yzw*.008);
  }else if(finish==4.){
    s.albedo=max(base*.8,vec3(.014))*(.88+.24*cloud.x);
    s.rough=.6+.1*cloud.x;
    s.f0=.045;
    relief(s,speck.yzw*.03*resolved(.003,px));
  }else{
    s.albedo=max(base*.85,vec3(.016))*(.9+.2*cloud.x);
    s.rough=.40+.1*cloud.x;
    s.f0=.075;
    relief(s,over*(brushed.y*.03*fine+coarse.y*.018));
  }
  // Seam between two milled plates.
  vec2 span=abs(face.y)>.7?size.zx:abs(face.x)>.7?size.zy:size.xy;
  if(!turnedPart&&min(span.x,span.y)>.045&&size.y>.01){
    vec3 g=size*.5-abs(local);
    float rim=abs(face.y)>.7?min(g.x,g.z):abs(face.x)>.7?min(g.y,g.z):min(g.x,g.y);
    float seam=lineAA(abs(rim-.0085),.0006,px);
    s.ao*=1.-.75*seam;
    s.albedo*=1.-.6*seam;
  }
  // Oil and dirt settle in corners, hands polish the rest.
  s.ao*=mix(.62,1.,smoothstep(0.,min(.006,size.y*.3),turnedPart?inset.y*size.y:min(inset.x*span.x,inset.y*span.y)));
  float smudge=smoothstep(.56,.75,grain3(local*vec3(47.,61.,53.)+4.).x);
  s.rough=clamp(s.rough+.09*smudge,.16,.9);
  if(finish==1.)return;
  float worn=finish==2.?smoothstep(.38,.46,corner*smoothstep(.36,.6,cloud.x*.6+speck.x*.42)):
    smoothstep(.6,1.,corner)*(.12+.42*smoothstep(.35,.7,cloud.x))*(finish==4.?.3:1.);
  s.metal=worn;
  s.albedo=mix(s.albedo,vec3(.6,.595,.58)*(.8+.3*speck.x),worn);
  s.rough=mix(s.rough,.3,worn);
}
// Moulded rubber, cord and leather, by colour.
void gripSurface(inout Surface s,float px){
  bool hide=base.r>base.b*1.25;
  vec4 pebble=grain3(local*(hide?260.:410.)),cloud=grain3(local*29.);
  float near=resolved(hide?.0038:.0025,px);
  s.albedo=clamp(base*(hide?1.25:1.),vec3(.011),vec3(.6))*(.85+.3*cloud.x)*(1.-.25*near*(1.-pebble.x));
  s.rough=hide?.58:.74;
  s.f0=.04;
  relief(s,pebble.yzw*(hide?.16:.1)*near);
  if(size.x>.12&&size.y>.2)relief(s,grain3(vec3(local.x*20.,local.y*46.,local.z*20.)).yzw*vec3(.06,.2,.06));
  // Edges turn grey where they are touched most.
  vec3 a=abs(normalize(face));
  float corner=smoothstep(.01,.12,1.-max(a.x,max(a.y,a.z)));
  s.albedo+=vec3(.012)*corner*cloud.x;
  s.rough-=.1*corner;
}
// Charge windows: light behind smoked glass. The colour belongs to the tool.
void lampPanel(inout Surface s,float px){
  float kind=mod(seed,8.);
  vec2 inset=min(uv,1.-uv)*(size.x>size.z?size.xz:size.zx);
  float lens=kind==3.?1.:smoothstep(.0004,.0022,min(inset.x,inset.y));
  float hum=.94+.06*sin(time*37.+local.z*240.);
  float core=kind==3.?.8+.35*grain3(vec3(local.y*210.,time*3.,1.)).x:.62+.6*smoothstep(0.,.5,min(uv.x,1.-uv.x)*2.*min(1.,min(uv.y,1.-uv.y)*5.));
  float scan=kind==2.?1.-.28*resolved(.003,px)*step(.5,fract(local.x*430.)):1.;
  s.emit=mix(base,vec3(luma(base)),.12)*(kind==2.?5.2:kind==3.?3.6:4.4)*core*lens*hum*scan;
  s.albedo=mix(vec3(.02),base*.08,lens);
  s.rough=.12;
  s.f0=.05;
}
void stripeSurface(inout Surface s){
  float px=pixelSize(),across=device>.5?local.x+local.z*.45:abs(face.z)>.5?local.x+local.y:local.z+local.y;
  float pitch=device>.5?.021:max(.09,min(size.y*2.2,.3));
  float cell=abs(fract(across/pitch)-.5)*pitch;
  float band=mix(.5,1.-smoothstep(pitch*.25-px*.6,pitch*.25+px*.6,cell),resolved(pitch,px));
  s.albedo=mix(vec3(.018),base,band);
  s.rough=.42;
  s.f0=.045;
  vec4 worn=grain3(local*(device>.5?190.:34.));
  s.albedo*=.85+.25*worn.x;
  if(device>.5&&worn.x>.86){s.metal=1.;s.albedo=vec3(.55);s.rough=.32;}
}
void deviceSurface(inout Surface s){
  if(id==26.){stripeSurface(s);return;}
  float px=pixelSize(),finish=mod(floor(seed+.5),8.);
  if(id==25.){lampPanel(s,px);return;}
  if(id==24.){gripSurface(s,px);return;}
  machined(s,finish,seed>=8.,px);
  if(finish==3.){
    // Barrel steel straw-coloured, then red, then orange.
    float heat=clamp((base.r-base.b)*1.15,0.,1.);
    s.albedo=mix(s.albedo,vec3(.05,.03,.025),heat);
    s.emit=vec3(1.,.16+.25*heat,.02+.05*heat)*heat*heat*9.;
  }
}
`
