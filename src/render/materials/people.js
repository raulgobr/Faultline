import {KIND} from '../glsl.js'

// Skin, hair, cloth and shoes. Needs finish.js. The seed names the garment:
// 1 skin, 2 hair, 3 coat, 4 trousers and sleeves, 5 shoes, 0 anything else.
export const peopleGLSL=`
// Bare arms share the sleeve mesh, ears and noses have no seed of their own.
bool skinTone(vec3 c){
  return c.r>c.g*1.205&&c.r<c.g*1.68&&c.g>c.b*1.16&&c.g<c.b*1.52&&c.r>.36;
}
void skinSurface(inout Surface s,float px){
  // The authored tones are display colours. Real skin reflects between 4
  // and 55 percent, and dark skin keeps more red than its colour value says.
  vec3 c=vec3(.03,.022,.018)+base*vec3(.62,.60,.60);
  float blush=grain3(local*vec3(17.,13.,17.)+tint.rgb*40.).x,freckle=grain3(local*310.).x;
  c*=mix(vec3(1.03,.96,.94),vec3(.99,1.01,1.01),smoothstep(.3,.7,blush));
  c*=1.+(freckle-.5)*.16*resolved(.004,px);
  s.albedo=min(c,vec3(.58));
  // The middle of the face shines a little, cheeks and hands are drier.
  float oil=smoothstep(.5,.0,abs(face.x))*step(.2,face.z);
  s.rough=.55-.1*oil+.04*(blush-.5);
  s.f0=.028;
  relief(s,grain3(local*420.).yzw*.05*resolved(.0032,px)+grain3(local*60.).yzw*.02);
}
void hairSurface(inout Surface s,float px){
  // Locks fall along the head, every one a little lighter or darker.
  float a=atan(local.x,local.z);
  vec4 lock=grain3(vec3(a*13.,local.y*9.,2.)),strand=grain3(vec3(a*74.,local.y*13.,5.));
  float fine=resolved(.004,px),tip=clamp(.5-local.y/max(size.y,.01),0.,1.);
  s.albedo=max(base,vec3(.009))*(.42+.55*lock.x+(.5+.6*strand.x-.8)*fine)*mix(.6,1.2,tip);
  vec3 across=vec3(cos(a),0.,-sin(a));
  relief(s,across*((lock.y)*.22+(strand.y)*.2*fine));
  s.rough=.46;
  s.f0=.046;
  s.ao*=.65+.35*lock.x;
}
// Thread and folds. Weave is only visible within a few metres, folds carry
// the shape at any distance.
void clothSurface(inout Surface s,float px){
  float top=max(base.r,max(base.g,base.b)),along=clamp(local.y/max(size.y,.01)+.5,0.,1.);
  bool limb=seed==4.,blue=base.b>base.r*1.75&&base.b<.3&&base.b>.03;
  bool vivid=base.g>.35&&base.b<base.g*.45;
  vec3 who=tint.rgb*23.;
  if(limb){
    // Sleeves and trouser legs crease across the limb, most at the joints.
    float joint=smoothstep(.3,.0,min(along,1.-along))+.22;
    vec4 crease=grain3(vec3(local.x*9.,local.y*27.+local.x*11.,local.z*9.)+who);
    vec4 slack=grain3(vec3(local.x*13.,local.y*5.,local.z*13.)-who);
    relief(s,crease.yzw*vec3(.12,.34,.12)*joint+slack.yzw*vec3(.2,.05,.2));
    s.ao*=1.-.38*joint*smoothstep(.55,.2,crease.x);
    s.ao*=1.-.35*smoothstep(.86,1.,along);
  }else{
    vec4 drape=grain3(vec3(local.x*11.,local.y*3.6,local.z*11.)+who);
    vec4 pull=grain3(vec3(local.x*5.,local.y*13.,local.z*5.)-who);
    relief(s,drape.yzw*vec3(.26,.07,.26)+pull.yzw*vec3(.05,.16,.05));
    s.ao*=1.-.32*smoothstep(.5,.18,drape.x);
  }
  vec3 c=max(base,vec3(.012));
  float thread=resolved(.0028,px);
  if(limb&&blue){
    // Denim: a diagonal twill, worn pale on the thigh and the knee.
    float twill=fract((local.y+atan(local.x,local.z)*.07)*430.)-.5;
    c*=1.+twill*.5*thread;
    float worn=smoothstep(.0,.9,face.z)*smoothstep(.1,.5,along)*grain3(local*vec3(12.,7.,12.)).x;
    c=mix(c,c*1.7+vec3(.015,.02,.028),worn*.7);
    s.rough=.86;
  }else{
    // Wool and cotton scatter in fibres: slightly mottled, no highlight.
    vec4 yarn=grain3(local*vec3(330.,480.,330.));
    c*=1.+(yarn.x-.5)*.22*thread+(grain3(local*vec3(23.,17.,23.)-who).x-.5)*.14;
    relief(s,yarn.yzw*.045*thread);
    s.rough=.92;
  }
  if(vivid&&seed==3.){
    // High visibility vest: two silver bands around the chest.
    float band=abs(abs(local.y+size.y*.06)-size.y*.13);
    float tape=1.-smoothstep(.022-px,.022+px,band);
    c=mix(min(c*1.15,vec3(.9)),vec3(.52,.53,.55),tape);
    s.rough=mix(s.rough,.42,tape);
  }
  // A row of stitches along the hem, and a closed front on half of the coats.
  float hem=lineAA(abs(uv.y-.045)*size.y,.0013,px);
  if(seed==3.&&!vivid&&fract(dot(tint.rgb,vec3(17.,41.,29.)))>.5&&local.z>0.&&along<.86){
    hem=max(hem,lineAA(abs(local.x-.004),.0022,px));
    relief(s,vec3(smoothstep(.02,.0,local.x)*step(0.,local.x+.004)*.35,0.,0.)*resolved(.03,px));
  }
  c*=1.-.45*hem;
  s.ao*=1.-.3*hem;
  // Loose fibres catch light along the outline.
  float nv=clamp(dot(s.normal,V),0.,1.);
  s.albedo=min(c*(.92+.6*pow(1.-nv,3.)),vec3(.88));
  s.f0=.035;
}
void shoeSurface(inout Surface s,float px){
  float up=clamp(local.y/max(size.y,.01)+.5,0.,1.),sole=1.-smoothstep(.16-.04,.16+.04,up);
  bool sport=base.g>.25;
  s.albedo=mix(max(base,vec3(.014)),sport?vec3(.62):vec3(.02),sole);
  vec4 grain=grain3(local*vec3(90.,60.,90.));
  relief(s,grain.yzw*.05*resolved(.011,px)+grain3(local*vec3(20.,30.,42.)).yzw*.12);
  s.rough=mix(sport?.7:.4,.85,sole);
  coat(s,vec3(.12,.1,.085),.8,.3*smoothstep(.5,.0,up));
}
void personSurface(inout Surface s){
  float px=pixelSize();
  s.kind=${KIND.SKIN};
  if(seed==1.||seed!=2.&&skinTone(tint.rgb))skinSurface(s,px);
  else if(seed==2.)hairSurface(s,px);
  else if(seed==5.)shoeSurface(s,px);
  else if(seed>=3.)clothSurface(s,px);
  else{
    // Bags, belts, caps and furniture: leather, nylon and plastic.
    bool tape=base.g>.6&&base.b<.45;
    vec4 grain=grain3(local*vec3(46.,38.,46.));
    s.albedo=clamp(base,vec3(.013),vec3(.82));
    s.rough=tape?.4:.6;
    relief(s,grain.yzw*.05*resolved(.02,px));
    s.f0=.04;
  }
  dustOver(s,.55);
}
`
