// Steel sheet of the harbour: two more ways of building for material 5, picked
// in skyline.js. 13 is one freight container around its own middle, the doors
// at -X. 14 is a wall or a roof of corrugated sheets with the ribs upright. Both
// carry the colour of the part, faded and with rust where the paint gave up.
// Everything is measured in part space: containers tumble. Needs metals.js.
export const cargoGLSL=`
// Trapezoid ribs along x: height 0 or 1 in x, slope towards +x in y.
vec2 ribs(float x,float pitch,float px){
  float t=abs(fract(x/pitch)-.5)*2.,high=smoothstep(.36,.60,t),on=resolved(pitch,px);
  float side=step(.36,t)*step(t,.60)*sign(fract(x/pitch)-.5);
  return vec2(mix(.5,high,on),side*on);
}
// Rust blooms at seams and scratches and runs down from there.
float rustBloom(vec2 at,float lot,float seam,float px){
  float cloud=grain3(vec3(at*vec2(.8,1.3),lot*57.)).x,run=grain3(vec3(at.x*6.5,at.y*.55,lot*91.)).x;
  float flake=mix(.5,grain3(vec3(at*31.,lot*13.)).x,resolved(.04,px));
  return smoothstep(.62,.80,cloud*.62+run*.30+seam*.16+(flake-.5)*.30+lot*.07);
}
void cargoBox(inout Surface s,float lot){
  float px=pixelSize();
  bool top=abs(face.y)>.5,end=abs(face.x)>.5;
  vec2 at=top?local.xz:vec2(end?local.z:local.x,local.y),span=top?size.xz:vec2(end?size.z:size.x,size.y);
  vec2 rim=span*.5-abs(at);
  float low=top?.06:at.y<0.?.17:.11,post=top?.06:end?.10:.15;
  float frame=max(1.-smoothstep(post-px*.5,post+px*.5,rim.x),1.-smoothstep(low-px*.5,low+px*.5,rim.y));
  float dirt=grain3(vec3(at*vec2(.5,.9),lot*33.)).x,seam=1.-smoothstep(.0,.45,rim.y);
  s.albedo=min(base,vec3(.7))*(.80+.34*dirt);
  s.rough=.5+.16*dirt;
  s.f0=.045;
  bool doors=end&&face.x<0.;
  vec3 east=end?vec3(0.,0.,1.):vec3(1.,0.,0.);
  if(!doors){
    vec2 r=ribs(at.x,top?.42:.28,px)*vec2(1.,1.-frame);
    relief(s,east*r.y*(top?.22:.62));
    s.ao*=mix(1.,.74+.26*r.x,1.-frame);
    s.albedo*=mix(1.,.86+.16*r.x,1.-frame);
  }else{
    // Two leaves on hinges, each with two locking bars and their handles.
    float gap=1.-smoothstep(.010,.010+px,abs(at.x)),bar=9.;
    for(int i=0;i<2;i++)bar=min(bar,abs(abs(at.x)-(i==0?.30:.86)));
    float rod=(1.-smoothstep(.022,.022+px,bar))*step(rim.y,span.y)*(1.-frame);
    float grip=(1.-smoothstep(.03,.03+px,abs(at.y+.32)))*step(abs(abs(at.x)-.58),.30);
    float swage=1.-smoothstep(.02,.02+px,abs(abs(at.y)-.52));
    s.albedo*=1.-.35*swage*(1.-rod);
    s.albedo=mix(s.albedo,vec3(.36,.36,.34),max(rod,grip)*.8);
    s.albedo*=1.-.85*gap*(1.-frame);
    seam=max(seam,.6*(1.-smoothstep(.02,.22,bar)));
  }
  s.albedo*=1.-.16*frame;
  // The eight cast corners by which cranes and lorries hold it.
  vec3 corner=size*.5-abs(local);
  float cast_=step(corner.x,.18)*step(corner.y,.12)*step(corner.z,.17);
  vec2 eye_=(vec2(top?corner.x:end?corner.z:corner.x,top?corner.z:corner.y)-vec2(.09,.062))/vec2(.052,.032);
  s.albedo=mix(s.albedo,vec3(.17,.155,.14),cast_*.7);
  s.albedo*=1.-.86*cast_*(1.-smoothstep(.75,1.15,length(eye_)))*resolved(.12,px);
  float rust=rustBloom(at,lot,max(seam,frame*.5),px);
  if(top)rust=max(rust,.5*smoothstep(.55,.8,dirt));
  rustOver(s,clamp(rust,0.,.92),at*.8);
  // Road dirt on the lower third, washed off by nobody.
  coat(s,vec3(.11,.095,.075),.85,(top?0.:.30*smoothstep(.1,-1.3,at.y)*(.5+dirt)));
}
void cargoSheet(inout Surface s,float lot){
  float px=pixelSize();
  bool top=abs(face.y)>.5;
  bool side=abs(face.x)>.5;
  // Roof sheets run down the short way.
  bool wide=size.x>=size.z;
  vec2 at=top?(wide?local.xz:local.zx):vec2(side?local.z:local.x,local.y);
  vec3 east=top?(wide?vec3(1.,0.,0.):vec3(0.,0.,1.)):side?vec3(0.,0.,1.):vec3(1.,0.,0.);
  vec2 r=ribs(at.x,.25,px);
  float sheet=floor(at.x/1.0+.5),lap=1.-smoothstep(.012,.012+px,abs(at.x-sheet)),near=resolved(.6,px);
  float own=mix(.5,hash12(vec2(sheet,lot*71.)),near),dirt=grain3(vec3(at*vec2(.45,.3),lot*19.)).x;
  relief(s,east*r.y*.42);
  s.albedo=min(base,vec3(.72))*(.82+.22*own*own+.20*(dirt-.4))*(.90+.12*r.x)*(1.-.45*lap*near);
  s.ao*=.80+.20*r.x;
  s.rough=.58+.12*dirt;
  s.f0=.045;
  // A row of screws at every rail.
  vec2 screw=vec2(fract(at.x/.25)-.5,fract(at.y/1.35)-.5)*vec2(.25,1.35);
  float head=1.-smoothstep(.012,.012+px,length(screw));
  s.albedo*=1.-.6*head*resolved(.05,px);
  float foot=top?0.:smoothstep(.9,.0,at.y+size.y*.5);
  rustOver(s,clamp(rustBloom(at,lot,max(foot*.9,lap*.7),px)*(own>.86?1.:.8),0.,.9),at*.7);
}
`
